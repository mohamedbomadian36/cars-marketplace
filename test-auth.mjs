// Auth tests with an in-memory fake D1. Covers the Cloudflare Workers
// PBKDF2 iteration limit (<=100000) and email OTP expiry/attempts/single-use.
import { onRequestPost, __test } from './functions/api/[[path]].js';

let pass = 0, fail = 0;
const t = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };

t('PBKDF2 iterations within Cloudflare limit', __test.PASSWORD_ITERATIONS <= 100000);
t('OTP ttl 10 minutes', __test.OTP_TTL_MINUTES === 10);
t('OTP max attempts 5', __test.OTP_MAX_ATTEMPTS === 5);
t('OTP code is 6 digits', /^\d{6}$/.test(__test.otpCode()));

function fakeDb() {
  const users = new Map(), sessions = new Map(), otps = [];
  const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  function stmt(sql) {
    return {
      sql, v: [],
      bind(...v) { this.v = v; return this; },
      async run() {
        const s = this.sql, v = this.v;
        if (s.startsWith('INSERT INTO users')) users.set(v[2], { id: v[0], name: v[1], email: v[2], account_type: v[3], password_salt: v[4], password_hash: v[5], created_at: now() });
        else if (s.startsWith('INSERT INTO sessions')) sessions.set(v[0], v[1]);
        else if (s.startsWith('INSERT INTO otp_codes')) otps.push({ id: v[0], email: v[1], code_hash: v[2], salt: v[3], expires_at: new Date(Date.now() + 10 * 60000).toISOString().replace('T', ' ').slice(0, 19), attempts: 0, used_at: null, created_at: now() });
        else if (s.includes('UPDATE otp_codes SET used_at') && s.includes('WHERE email=?')) otps.forEach(o => { if (o.email === v[0] && !o.used_at) o.used_at = now(); });
        else if (s.includes('UPDATE otp_codes SET used_at') && s.includes('WHERE id=?')) otps.forEach(o => { if (o.id === v[0]) o.used_at = now(); });
        else if (s.includes('UPDATE otp_codes SET attempts=attempts+1')) otps.forEach(o => { if (o.id === v[0]) o.attempts++; });
        return { meta: { changes: 1 } };
      },
      async first() {
        const s = this.sql, v = this.v;
        if (s.includes('COUNT(*) AS n FROM auth_attempts')) return { n: 0 };
        if (s.includes('COUNT(*) AS n FROM otp_codes')) return { n: otps.filter(o => o.email === v[0]).length };
        if (s.includes('CASE WHEN ?<=datetime')) return { expired: v[0] <= now() ? 1 : 0 };
        if (s.includes('FROM otp_codes WHERE email=?')) return [...otps].reverse().find(o => o.email === v[0] && !o.used_at) || null;
        if (s.includes('FROM users WHERE email=?')) return users.get(v[0]) || null;
        return null;
      },
      async all() { return { results: [{ name: 'city' }, { name: 'user_id' }] }; }
    };
  }
  return { prepare: stmt, batch: async ss => { for (const x of ss) await x.run(); }, _users: users, _otps: otps };
}

const db = fakeDb();
const env = { DB: db, PHOTOS: {}, RESEND_API_KEY: 'test-key' };
let sentBody = null;
globalThis.fetch = async (url, opts) => { sentBody = JSON.parse(opts.body); return { ok: true }; };
const post = async (path, body) => {
  const r = await onRequestPost({ request: new Request('https://example.test/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), env });
  return { status: r.status, data: await r.json(), cookie: r.headers.get('set-cookie') || '' };
};

const email = 'test-otp@example.com';
let r = await post('auth/register', { name: 'Test User', email, password: 'correct-horse-12', accountType: 'buyer' });
t('register succeeds (PBKDF2 fix)', r.status === 201 && r.data.ok);
t('register sets HttpOnly cookie', r.cookie.includes('HttpOnly'));
r = await post('auth/login', { email, password: 'correct-horse-12' });
t('password login succeeds', r.status === 200 && r.data.user.email === email);
r = await post('auth/login', { email, password: 'wrong-password-1' });
t('wrong password rejected', r.status === 401);

r = await post('auth/otp/request', { email });
t('otp request ok', r.status === 200 && r.data.ok);
const code = (sentBody.text.match(/\b(\d{6})\b/) || [])[1];
t('otp code emailed', /^\d{6}$/.test(code || ''));
t('otp code not in API response', !JSON.stringify(r.data).includes(code));
t('otp stored hashed only', db._otps[0].code_hash.length === 64 && db._otps[0].code_hash !== code);

const wrong = code === '000000' ? '000001' : '000000';
r = await post('auth/otp/verify', { email, code: wrong });
t('wrong otp rejected + attempt counted', r.status === 401 && db._otps[0].attempts === 1);
r = await post('auth/otp/verify', { email, code });
t('correct otp signs in with cookie', r.status === 200 && r.cookie.includes('HttpOnly'));
r = await post('auth/otp/verify', { email, code });
t('otp single-use', r.status === 401);

// Expiry: request a new code, force it expired, verify must fail.
await post('auth/otp/request', { email });
const code2 = (sentBody.text.match(/\b(\d{6})\b/) || [])[1];
db._otps[db._otps.length - 1].expires_at = '2000-01-01 00:00:00';
r = await post('auth/otp/verify', { email, code: code2 });
t('expired otp rejected', r.status === 401);

// Attempts: request a new code, exhaust attempts, correct code must fail.
await post('auth/otp/request', { email });
const code3 = (sentBody.text.match(/\b(\d{6})\b/) || [])[1];
const wrong3 = code3 === '000000' ? '000001' : '000000';
for (let i = 0; i < 5; i++) await post('auth/otp/verify', { email, code: wrong3 });
r = await post('auth/otp/verify', { email, code: code3 });
t('otp locked after 5 attempts', r.status === 429 || r.status === 401);

// No email infrastructure: plain 503, no code issued.
const envNoMail = { DB: fakeDb(), PHOTOS: {} };
const r2 = await onRequestPost({ request: new Request('https://example.test/api/auth/otp/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) }), env: envNoMail });
t('otp without email config returns 503', r2.status === 503);

console.log(`${pass}/${pass + fail} auth tests passed`);
process.exit(fail ? 1 : 0);
