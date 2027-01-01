// Auth tests with an in-memory fake D1. Covers the Cloudflare Workers
// PBKDF2 iteration limit (<=100000) and email OTP expiry/attempts/single-use.
import { onRequestPost, onRequestGet, __test } from './functions/api/[[path]].js';

let pass = 0, fail = 0;
const t = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };

t('PBKDF2 iterations within Cloudflare limit', __test.PASSWORD_ITERATIONS <= 100000);
t('OTP ttl 10 minutes', __test.OTP_TTL_MINUTES === 10);
t('OTP max attempts 5', __test.OTP_MAX_ATTEMPTS === 5);
t('OTP code is 6 digits', /^\d{6}$/.test(__test.otpCode()));

function fakeDb() {
  const users = new Map(), sessions = new Map(), otps = [], twofa = new Map(), backups = [], challenges = new Map(), waitlist = new Map();
  const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  function stmt(sql) {
    return {
      sql, v: [],
      bind(...v) { this.v = v; return this; },
      async run() {
        const s = this.sql, v = this.v;
        if (s.startsWith('INSERT INTO users')) users.set(v[2], { id: v[0], name: v[1], email: v[2], account_type: v[3], password_salt: v[4], password_hash: v[5], email_verified_at: v[6] || null, created_at: now() });
        else if (s.includes('UPDATE users SET email_verified_at')) { const u=[...users.values()].find(x=>x.id===v[0]); if(u) u.email_verified_at=now(); }
        else if (s.startsWith('INSERT INTO sessions')) sessions.set(v[0], v[1]);
        else if (s.startsWith('INSERT INTO otp_codes')) otps.push({ id: v[0], email: v[1], code_hash: v[2], salt: v[3], purpose: v[4] || 'login', expires_at: new Date(Date.now() + 10 * 60000).toISOString().replace('T', ' ').slice(0, 19), attempts: 0, used_at: null, created_at: now() });
        else if (s.includes('UPDATE otp_codes SET used_at') && s.includes('WHERE email=?')) otps.forEach(o => { if (o.email === v[0] && o.purpose === v[1] && !o.used_at) o.used_at = now(); });
        else if (s.includes('UPDATE otp_codes SET used_at') && s.includes('WHERE id=?')) otps.forEach(o => { if (o.id === v[0]) o.used_at = now(); });
        else if (s.includes('UPDATE otp_codes SET attempts=attempts+1')) otps.forEach(o => { if (o.id === v[0]) o.attempts++; });
        else if (s.startsWith('INSERT INTO user_2fa')) { const cur = twofa.get(v[0]) || { user_id: v[0], secret: null, enabled: 0, last_step: -1 }; cur.pending_secret = v[1]; cur.enabled = 0; twofa.set(v[0], cur); }
        else if (s.includes('UPDATE user_2fa SET secret=pending_secret')) { const cur = twofa.get(v[1]); cur.secret = cur.pending_secret; cur.pending_secret = null; cur.enabled = 1; cur.last_step = v[0]; }
        else if (s.includes('UPDATE user_2fa SET last_step')) { twofa.get(v[1]).last_step = v[0]; }
        else if (s.startsWith('DELETE FROM user_2fa')) twofa.delete(v[0]);
        else if (s.startsWith('INSERT INTO backup_codes')) backups.push({ id: v[0], user_id: v[1], code_hash: v[2], salt: v[3], used_at: null });
        else if (s.startsWith('DELETE FROM backup_codes')) { for (let i = backups.length - 1; i >= 0; i--) if (backups[i].user_id === v[0]) backups.splice(i, 1); }
        else if (s.includes('UPDATE backup_codes SET used_at')) backups.forEach(b => { if (b.id === v[0]) b.used_at = now(); });
        else if (s.includes('INSERT OR IGNORE INTO waitlist')) { if (!waitlist.has(v[1])) waitlist.set(v[1], { id: v[0], email: v[1], account_type: v[2] }); }
        else if (s.startsWith('INSERT INTO auth_challenges')) challenges.set(v[0], { token_hash: v[0], user_id: v[1], attempts: 0, expires_at: new Date(Date.now() + 600000).toISOString().replace('T', ' ').slice(0, 19) });
        else if (s.includes('UPDATE auth_challenges SET attempts')) { const c = challenges.get(v[0]); if (c) c.attempts++; }
        else if (s.startsWith('DELETE FROM auth_challenges')) challenges.delete(v[0]);
        return { meta: { changes: 1 } };
      },
      async first() {
        const s = this.sql, v = this.v;
        if (s.includes('COUNT(*) AS n FROM auth_attempts')) return { n: 0 };
        if (s.includes('COUNT(*) AS n FROM otp_codes')) return { n: otps.filter(o => o.email === v[0]).length };
        if (s.includes('CASE WHEN ?<=datetime')) return { expired: v[0] <= now() ? 1 : 0 };
        if (s.includes('FROM otp_codes WHERE email=?')) return [...otps].reverse().find(o => o.email === v[0] && o.purpose === v[1] && !o.used_at) || null;
        if (s.includes('FROM users WHERE email=?')) return users.get(v[0]) || null;
        if (s.includes('FROM users WHERE id=?')) return [...users.values()].find(u => u.id === v[0]) || null;
        if (s.includes('FROM user_2fa WHERE user_id=?')) return twofa.get(v[0]) || null;
        if (s.includes('COUNT(*) AS n FROM backup_codes')) return { n: backups.filter(b => b.user_id === v[0] && !b.used_at).length };
        if (s.includes('FROM auth_challenges WHERE token_hash=?')) return challenges.get(v[0]) || null;
        if (s.includes('FROM sessions s JOIN users')) { const uid = sessions.get(v[0]); return uid ? [...users.values()].find(u => u.id === uid) || null : null; }
        return null;
      },
      async all() { const s=this.sql,v=this.v; if (s.includes('purpose<>?')) return { results: [...otps].reverse().filter(o => o.email === v[0] && o.purpose !== v[1] && !o.used_at).slice(0,3) }; if (s.includes('FROM backup_codes')) return { results: backups.filter(b => b.user_id === v[0] && !b.used_at) }; return { results: [{ name: 'city' }, { name: 'user_id' }, { name: 'purpose' }, { name: 'email_verified_at' }] }; }
    };
  }
  return { prepare: stmt, batch: async ss => { for (const x of ss) await x.run(); }, _users: users, _otps: otps, _twofa: twofa, _backups: backups, _challenges: challenges, _waitlist: waitlist };
}

const db = fakeDb();
const env = { DB: db, PHOTOS: {}, RESEND_API_KEY: 'test-key' };
let sentBody = null;
globalThis.fetch = async (url, opts) => { sentBody = JSON.parse(opts.body); return { ok: true }; };
const post = async (path, body, cookieHdr = '') => {
  const r = await onRequestPost({ request: new Request('https://example.test/api/' + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(cookieHdr ? { cookie: cookieHdr } : {}) }, body: JSON.stringify(body) }), env });
  return { status: r.status, data: await r.json(), cookie: r.headers.get('set-cookie') || '' };
};
const cookiePair = c => c.split(';')[0];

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

// --- Optional TOTP 2FA ---
// Fresh login to get a session cookie for enrollment.
r = await post('auth/login', { email, password: 'correct-horse-12' });
const sessionCookie = cookiePair(r.cookie);
t('session cookie issued pre-2FA', sessionCookie.startsWith('mc_session='));
r = await post('auth/2fa/enroll', { password: 'wrong-password-1' }, sessionCookie);
t('2fa enroll requires correct password', r.status === 401);
r = await post('auth/2fa/enroll', { password: 'correct-horse-12' }, sessionCookie);
t('2fa enroll returns secret + otpauth uri once', r.status === 200 && /^[A-Z2-7]{32}$/.test(r.data.secret) && r.data.otpauthUri.startsWith('otpauth://totp/MecanoCars:'));
const secret = r.data.secret;
const stepNow = Math.floor(Date.now() / 30000);
const goodCode = await __test.totpAt(secret, stepNow);
const badCode = goodCode === '000000' ? '000001' : '000000';
r = await post('auth/2fa/activate', { code: badCode }, sessionCookie);
t('2fa activate rejects wrong code', r.status === 401);
r = await post('auth/2fa/activate', { code: goodCode }, sessionCookie);
t('2fa activate succeeds + 8 backup codes shown once', r.status === 200 && r.data.enabled && r.data.backupCodes.length === 8);
const backupCodes = r.data.backupCodes;
t('backup codes stored hashed only', db._backups.length === 8 && db._backups.every(b => b.code_hash.length === 64 && !backupCodes.includes(b.code_hash)));

// Login now requires second factor; activation code is replay-blocked.
r = await post('auth/login', { email, password: 'correct-horse-12' });
t('login with 2FA returns challenge, no session', r.status === 200 && r.data.requires2fa === true && r.cookie.startsWith('mc_2fa='));
const challengeCookie = cookiePair(r.cookie);
r = await post('auth/2fa/verify', { code: goodCode }, challengeCookie);
t('replayed activation TOTP rejected', r.status === 401);
const nextCode = await __test.totpAt(secret, stepNow + 1);
r = await post('auth/2fa/verify', { code: nextCode }, challengeCookie);
t('fresh TOTP passes second factor', r.status === 200 && r.cookie.includes('mc_session=') && r.cookie.includes('HttpOnly'));

// Backup code: single-use.
r = await post('auth/login', { email, password: 'correct-horse-12' });
const ch2 = cookiePair(r.cookie);
r = await post('auth/2fa/verify', { code: backupCodes[0] }, ch2);
t('backup code passes second factor', r.status === 200);
r = await post('auth/login', { email, password: 'correct-horse-12' });
const ch3 = cookiePair(r.cookie);
r = await post('auth/2fa/verify', { code: backupCodes[0] }, ch3);
t('backup code single-use', r.status === 401);

// Email OTP first factor also gates on 2FA. (clear earlier codes: hourly cap already used)
db._otps.length = 0;
await post('auth/otp/request', { email });
const otpNow = (sentBody.text.match(/\b(\d{6})\b/) || [])[1];
r = await post('auth/otp/verify', { email, code: otpNow });
t('email OTP login also requires 2FA', r.status === 200 && r.data.requires2fa === true);

// Disable requires password + code; then login is direct again.
r = await post('auth/login', { email, password: 'correct-horse-12' });
const ch4 = cookiePair(r.cookie);
r = await post('auth/2fa/verify', { code: backupCodes[1] }, ch4);
const session2 = cookiePair(r.cookie);
r = await post('auth/2fa/disable', { password: 'correct-horse-12', code: '000000' === backupCodes[2] ? '111111' : '000000' }, session2);
t('2fa disable rejects wrong code', r.status === 401);
r = await post('auth/2fa/disable', { password: 'correct-horse-12', code: backupCodes[2] }, session2);
t('2fa disable with password + backup code', r.status === 200 && r.data.enabled === false);
r = await post('auth/login', { email, password: 'correct-horse-12' });
t('login direct again after 2FA off', r.status === 200 && !!r.data.user && r.cookie.startsWith('mc_session='));

// --- Integrated Send code in registration ---
const email2 = 'test-register-code@example.com';
r = await post('auth/otp/request', { email: email2, purpose: 'register' });
t('register-purpose code request ok', r.status === 200 && r.data.ok);
const regCode = (sentBody.text.match(/\b(\d{6})\b/) || [])[1];
t('register code emailed, not in response', /^\d{6}$/.test(regCode || '') && !JSON.stringify(r.data).includes(regCode));
// A register code must not work as a login code (purpose separation).
r = await post('auth/otp/verify', { email: email2, code: regCode });
t('register code rejected for login', r.status === 401);
const wrongReg = regCode === '000000' ? '000001' : '000000';
r = await post('auth/register', { name: 'Reg Code', email: email2, password: 'correct-horse-12', accountType: 'private', code: wrongReg });
t('register with wrong code rejected, no account', r.status === 401 && !db._users.has(email2));
r = await post('auth/register', { name: 'Reg Code', email: email2, password: 'correct-horse-12', accountType: 'private', code: regCode });
t('register with correct code creates verified account', r.status === 201 && r.data.user.emailVerified === true && !!db._users.get(email2).email_verified_at);
// Registration without code still works (delivery not configured must not block).
const email3 = 'test-register-nocode@example.com';
r = await post('auth/register', { name: 'No Code', email: email3, password: 'correct-horse-12', accountType: 'buyer' });
t('register without code allowed only while delivery unconfigured, mandatory-pending notice', r.status === 201 && r.data.user.emailVerified === false && /mandatory and still pending/.test(r.data.notice));
const email3Session = cookiePair(r.cookie);
// Login-purpose request for unknown email: clear error, nothing sent.
sentBody = null;
r = await post('auth/otp/request', { email: 'nobody@example.com', purpose: 'login' });
t('login code request unknown email clear 404, nothing sent', r.status === 404 && /No account/.test(r.data.error) && sentBody === null);
// Register-purpose request for existing email: clear sign-in direction, nothing sent.
sentBody = null;
r = await post('auth/otp/request', { email: email3, purpose: 'register' });
t('register code request existing email clear 409 sign-in', r.status === 409 && /already exists/.test(r.data.error) && /Sign in/.test(r.data.error) && sentBody === null);


// --- Mandatory email verification once delivery is configured ---
env.OTP_FROM_EMAIL = 'MecanoCars <noreply@example.test>';
const email4 = 'test-mandatory@example.com';
r = await post('auth/register', { name: 'Mandatory', email: email4, password: 'correct-horse-12', accountType: 'buyer' });
t('register without code REJECTED when delivery configured', r.status === 422 && /mandatory/i.test(r.data.error) && !db._users.has(email4));
await post('auth/otp/request', { email: email4, purpose: 'register' });
const mandCode = (sentBody.text.match(/\b(\d{6})\b/) || [])[1];
const wrongMand = mandCode === '000000' ? '000001' : '000000';
r = await post('auth/register', { name: 'Mandatory', email: email4, password: 'correct-horse-12', accountType: 'buyer', code: wrongMand });
t('mandatory register wrong code, no account', r.status === 401 && !db._users.has(email4));
r = await post('auth/register', { name: 'Mandatory', email: email4, password: 'correct-horse-12', accountType: 'buyer', code: mandCode });
t('mandatory register correct code creates verified account', r.status === 201 && r.data.user.emailVerified === true);
// Existing unverified user verifies from dashboard (not locked out).
db._otps.length = 0;
r = await post('auth/otp/request', { email: email3, purpose: 'verify' });
t('verify-purpose code request for existing unverified user', r.status === 200 && r.data.ok);
const verifyCode = (sentBody.text.match(/\b(\d{6})\b/) || [])[1];
r = await post('auth/verify-email', { code: verifyCode }, email3Session);
t('existing user verifies email from dashboard', r.status === 200 && r.data.emailVerified === true && !!db._users.get(email3).email_verified_at);

// --- Verified-domain readiness: owner-only delivery must not dead-end registration ---
env.OTP_FROM_EMAIL = 'onboarding@resend.dev';
let gr = await onRequestGet({ request: new Request('https://example.test/api/auth/email-status'), env });
let gd = await gr.json();
t('email-status reports owner-only, mandatory not yet enforceable', gr.status === 200 && gd.mode === 'owner-only' && gd.mandatoryVerification === false);
const email5 = 'test-owner-only@example.com';
r = await post('auth/register', { name: 'Owner Only', email: email5, password: 'correct-horse-12', accountType: 'dealer' });
t('register without code allowed in owner-only mode, pending notice', r.status === 201 && r.data.user.emailVerified === false && /mandatory and still pending/.test(r.data.notice));
r = await post('waitlist', { email: 'wait@example.com', accountType: 'private' });
t('waitlist join ok', r.status === 201 && db._waitlist.has('wait@example.com'));
r = await post('waitlist', { email: 'wait@example.com', accountType: 'dealer' });
t('waitlist dedupe keeps one row', r.status === 201 && db._waitlist.size === 1);
r = await post('waitlist', { email: 'not-an-email' });
t('waitlist invalid email rejected', r.status === 400);
env.OTP_FROM_EMAIL = 'MecanoCars <noreply@example.test>';
gr = await onRequestGet({ request: new Request('https://example.test/api/auth/email-status'), env });
gd = await gr.json();
t('email-status reports verified-domain, mandatory enforceable', gd.mode === 'verified-domain' && gd.mandatoryVerification === true);

console.log(`${pass}/${pass + fail} auth tests passed`);
process.exit(fail ? 1 : 0);
