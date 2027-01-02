import {isOwnerAdmin,auditAdmin,ensureAuditSchema} from "../_lib/owner-admin.js";
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const fail=(error,status=400)=>json({ok:false,error},status);
const MAX_PHOTOS=8,MAX_IMAGE_BYTES=4*1024*1024,PASSWORD_ITERATIONS=100000;
const ALLOWED_TYPES=new Set(["image/jpeg","image/png","image/webp"]);
const EUROPE_COUNTRIES=new Set(["AL","AD","AT","BY","BE","BA","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IS","IE","IT","LV","LI","LT","LU","MT","MD","MC","ME","NL","MK","NO","PL","PT","RO","SM","RS","SK","SI","ES","SE","CH","UA","GB","VA"]);
const clean=(v,n=180)=>String(v??"").trim().slice(0,n);
const validVin=v=>{v=String(v||"").toUpperCase().replace(/[\s-]/g,"");return !v||/^[A-HJ-NPR-Z0-9]{17}$/.test(v);};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(s+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));};
const randomToken=()=>{const a=crypto.getRandomValues(new Uint8Array(32));return b64(a);};
const digest=async s=>hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const OTP_TTL_MINUTES=10,OTP_MAX_ATTEMPTS=5,OTP_MAX_PER_HOUR=3;
const otpCode=()=>{let n;do{n=crypto.getRandomValues(new Uint32Array(1))[0];}while(n>=4294000000);return String(n%1000000).padStart(6,"0");};
const otpHash=async(email,code,salt)=>digest(salt+":"+email+":"+code);
const B32="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const base32Encode=bytes=>{let bits=0,val=0,out="";for(const b of bytes){val=(val<<8)|b;bits+=8;while(bits>=5){out+=B32[(val>>>(bits-5))&31];bits-=5;}}if(bits>0)out+=B32[(val<<(5-bits))&31];return out;};
const base32Decode=str=>{let bits=0,val=0;const out=[];for(const c of str.toUpperCase().replace(/=+$/,"")){const i=B32.indexOf(c);if(i<0)continue;val=(val<<5)|i;bits+=5;if(bits>=8){out.push((val>>>(bits-8))&255);bits-=8;}}return new Uint8Array(out);};
async function totpAt(secretB32,step){const key=await crypto.subtle.importKey("raw",base32Decode(secretB32),{name:"HMAC",hash:"SHA-1"},false,["sign"]);const buf=new ArrayBuffer(8);new DataView(buf).setBigUint64(0,BigInt(step));const sig=new Uint8Array(await crypto.subtle.sign("HMAC",key,buf));const o=sig[19]&15;const n=((sig[o]&127)<<24)|((sig[o+1]&255)<<16)|((sig[o+2]&255)<<8)|(sig[o+3]&255);return String(n%1000000).padStart(6,"0");}
async function verifyTotp(secretB32,code,lastStep){const step=Math.floor(Date.now()/30000);for(const d of[0,-1,1]){const st=step+d;if(st<=(lastStep??-1))continue;if(timingSafeEqual(await totpAt(secretB32,st),code))return st;}return -1;}
const backupCodePlain=()=>{const a=crypto.getRandomValues(new Uint8Array(8));return hex(a).toUpperCase().replace(/(.{4})(?=.)/g,"$1-");};
const timingSafeEqual=(a,b)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;};
async function sendOtpEmail(env,email,code,purpose="login"){
 if(!env.RESEND_API_KEY)return false;
 const from=env.OTP_FROM_EMAIL||"MecanoCars <onboarding@resend.dev>";
 const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{authorization:"Bearer "+env.RESEND_API_KEY,"content-type":"application/json"},body:JSON.stringify({from,to:[email],subject:"Your MecanoCars verification code",text:"Your MecanoCars "+(purpose==="register"?"account verification":"sign-in")+" code is "+code+". It expires in "+OTP_TTL_MINUTES+" minutes. If you did not request it, ignore this email."})});
 return r.ok;
}
async function passwordHash(password,salt){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:PASSWORD_ITERATIONS,hash:"SHA-256"},key,256);return b64(bits);}
async function makePassword(password){const salt=crypto.getRandomValues(new Uint8Array(16));return {salt:b64(salt),hash:await passwordHash(password,salt)};}
async function verifyPassword(password,salt,expected){const got=await passwordHash(password,unb64(salt));if(got.length!==expected.length)return false;let diff=0;for(let i=0;i<got.length;i++)diff|=got.charCodeAt(i)^expected.charCodeAt(i);return diff===0;}
const parseCookies=req=>Object.fromEntries((req.headers.get("cookie")||"").split(";").map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf("=");return [x.slice(0,i),x.slice(i+1)];}));
const cookie=(token,maxAge)=>"mc_session="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;
const isAdmin=async(req,env)=>isOwnerAdmin(req,env,await getUser(req,env));
const publicUser=u=>({id:u.id,name:u.name,email:u.email,accountType:u.account_type,createdAt:u.created_at,emailVerified:!!u.email_verified_at});
const emailDeliveryConfigured=env=>!!(env.RESEND_API_KEY&&env.OTP_FROM_EMAIL);
// onboarding@resend.dev only delivers to the Resend account owner; a verified-domain sender delivers to everyone.
const emailDeliveryMode=env=>!emailDeliveryConfigured(env)?"not-configured":String(env.OTP_FROM_EMAIL).includes("onboarding@resend.dev")?"owner-only":"verified-domain";
const safe=row=>({id:row.id,make:row.make,model:row.model,year:row.year,price:row.price,km:row.km,country:row.country,city:row.city||"",fuel:row.fuel,gear:row.gear,description:row.description,sellerName:row.seller_name,sellerType:row.seller_type,hasMessaging:!!row.user_id,created:row.created_at,photos:JSON.parse(row.photos_json||"[]").map(k=>"/api/media/"+encodeURIComponent(k))});
async function ipHash(req){const ip=req.headers.get("CF-Connecting-IP")||"unknown";return digest(ip);}
let schemaReady=null;
async function ensureSchema(env){if(!schemaReady)schemaReady=(async()=>{
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS listings (id TEXT PRIMARY KEY, make TEXT NOT NULL, model TEXT NOT NULL, year INTEGER NOT NULL, price REAL NOT NULL CHECK(price>0), km INTEGER NOT NULL CHECK(km>=0), country TEXT NOT NULL CHECK(length(country)=2), city TEXT NOT NULL DEFAULT '', user_id TEXT, fuel TEXT NOT NULL, gear TEXT NOT NULL, vin TEXT, description TEXT NOT NULL DEFAULT '', seller_name TEXT NOT NULL, seller_type TEXT NOT NULL CHECK(seller_type IN ('private','dealer')), seller_email TEXT NOT NULL, photos_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','sold')), ip_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(datetime('now')), reviewed_at TEXT)").run();
 const info=await env.DB.prepare("PRAGMA table_info(listings)").all();
 if(!(info.results||[]).some(c=>c.name==="city"))await env.DB.prepare("ALTER TABLE listings ADD COLUMN city TEXT NOT NULL DEFAULT ''").run();
 if(!(info.results||[]).some(c=>c.name==="user_id"))await env.DB.prepare("ALTER TABLE listings ADD COLUMN user_id TEXT").run();
 await env.DB.batch([
  env.DB.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL COLLATE NOCASE UNIQUE,account_type TEXT NOT NULL CHECK(account_type IN ('buyer','private','dealer')),password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY,listing_id TEXT NOT NULL REFERENCES listings(id),buyer_id TEXT NOT NULL REFERENCES users(id),seller_id TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL DEFAULT(datetime('now')),UNIQUE(listing_id,buyer_id,seller_id),CHECK(buyer_id<>seller_id))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_conversations_buyer ON conversations(buyer_id,created_at DESC)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_conversations_seller ON conversations(seller_id,created_at DESC)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY,conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,sender_id TEXT NOT NULL REFERENCES users(id),body TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id,created_at)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS auth_attempts (ip_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_auth_attempts_time ON auth_attempts(ip_hash,created_at)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS listing_reports (id TEXT PRIMARY KEY,listing_id TEXT NOT NULL REFERENCES listings(id),reporter_id TEXT NOT NULL REFERENCES users(id),reason TEXT NOT NULL,details TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','dismissed')),created_at TEXT NOT NULL DEFAULT(datetime('now')),UNIQUE(listing_id,reporter_id))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_listing_reports_status ON listing_reports(status,created_at)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS otp_codes (id TEXT PRIMARY KEY,email TEXT NOT NULL COLLATE NOCASE,code_hash TEXT NOT NULL,salt TEXT NOT NULL,expires_at TEXT NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,used_at TEXT,created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_otp_email ON otp_codes(email,created_at)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS user_2fa (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,secret TEXT,pending_secret TEXT,enabled INTEGER NOT NULL DEFAULT 0,last_step INTEGER NOT NULL DEFAULT -1,created_at TEXT NOT NULL DEFAULT(datetime('now')),updated_at TEXT)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS backup_codes (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,code_hash TEXT NOT NULL,salt TEXT NOT NULL,used_at TEXT,created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_backup_user ON backup_codes(user_id,used_at)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS waitlist (id TEXT PRIMARY KEY,email TEXT NOT NULL COLLATE NOCASE UNIQUE,account_type TEXT NOT NULL DEFAULT 'buyer',ip_hash TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS favourites (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,price_at_save REAL NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')),PRIMARY KEY(user_id,listing_id))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_favourites_user ON favourites(user_id,created_at DESC)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS listing_views (listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,viewer_hash TEXT NOT NULL,view_day TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')),PRIMARY KEY(listing_id,viewer_hash,view_day))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_listing_views_listing ON listing_views(listing_id,created_at DESC)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS saved_searches (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,filters_json TEXT NOT NULL,last_seen_at TEXT NOT NULL DEFAULT(datetime('now')),created_at TEXT NOT NULL DEFAULT(datetime('now')))"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_saved_searches_user ON saved_searches(user_id,created_at DESC)"),
  env.DB.prepare("CREATE TABLE IF NOT EXISTS auth_challenges (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,attempts INTEGER NOT NULL DEFAULT 0,expires_at TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')))")
 ]);
 const otpInfo=await env.DB.prepare("PRAGMA table_info(otp_codes)").all();
 if(!(otpInfo.results||[]).some(c=>c.name==="purpose"))await env.DB.prepare("ALTER TABLE otp_codes ADD COLUMN purpose TEXT NOT NULL DEFAULT 'login'").run();
 const userInfo=await env.DB.prepare("PRAGMA table_info(users)").all();
 if(!(userInfo.results||[]).some(c=>c.name==="email_verified_at"))await env.DB.prepare("ALTER TABLE users ADD COLUMN email_verified_at TEXT").run();
})().catch(e=>{schemaReady=null;throw e;});return schemaReady;}
async function getUser(req,env){const token=parseCookies(req).mc_session;if(!token)return null;const row=await env.DB.prepare("SELECT u.id,u.name,u.email,u.account_type,u.created_at,u.email_verified_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now')").bind(await digest(token)).first();return row||null;}
async function newSession(userId,env){const token=randomToken(),hash=await digest(token);await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,datetime('now','+30 days'))").bind(hash,userId).run();return token;}
const challengeCookie=(token,maxAge)=>"mc_2fa="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;
async function finishLogin(user,env){const t=await env.DB.prepare("SELECT enabled FROM user_2fa WHERE user_id=?").bind(user.id).first();if(t&&t.enabled){const token=randomToken();await env.DB.prepare("INSERT INTO auth_challenges(token_hash,user_id,expires_at) VALUES(?,?,datetime('now','+10 minutes'))").bind(await digest(token),user.id).run();return json({ok:true,requires2fa:true,message:"Enter the 6-digit code from your authenticator app, or a backup code."},200,{"set-cookie":challengeCookie(token,600)});}const token=await newSession(user.id,env);return json({ok:true,user:publicUser(user)},200,{"set-cookie":cookie(token,2592000)});}
async function checkSecondFactor(env,userId,code){const t=await env.DB.prepare("SELECT secret,enabled,last_step FROM user_2fa WHERE user_id=?").bind(userId).first();if(!t||!t.enabled||!t.secret)return false;const cleanCode=String(code||"").trim().toUpperCase();if(/^\d{6}$/.test(cleanCode)){const st=await verifyTotp(t.secret,cleanCode,t.last_step);if(st>=0){await env.DB.prepare("UPDATE user_2fa SET last_step=? WHERE user_id=?").bind(st,userId).run();return true;}return false;}const rows=await env.DB.prepare("SELECT id,code_hash,salt FROM backup_codes WHERE user_id=? AND used_at IS NULL").bind(userId).all();for(const r of rows.results||[]){if(timingSafeEqual(await digest(r.salt+":"+userId+":"+cleanCode),r.code_hash)){await env.DB.prepare("UPDATE backup_codes SET used_at=datetime('now') WHERE id=?").bind(r.id).run();return true;}}return false;}
async function checkAuthRate(req,env){const hash=await ipHash(req);const r=await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_attempts WHERE ip_hash=? AND created_at>=datetime('now','-1 hour')").bind(hash).first();if((r?.n||0)>=12)return false;await env.DB.prepare("INSERT INTO auth_attempts(ip_hash) VALUES(?)").bind(hash).run();return true;}
async function consumeOtp(env,email,code,purpose){
 if(!/^\d{6}$/.test(code))return {ok:false,error:"Enter the 6-digit code from your email.",status:400};
 const row=await env.DB.prepare("SELECT id,code_hash,salt,expires_at,attempts FROM otp_codes WHERE email=? AND purpose=? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(email,purpose).first();
 if(!row){const other=await env.DB.prepare("SELECT code_hash,salt,purpose FROM otp_codes WHERE email=? AND purpose<>? AND used_at IS NULL ORDER BY created_at DESC LIMIT 3").bind(email,purpose).all();for(const o of other.results||[]){if(timingSafeEqual(await otpHash(email,code,o.salt),o.code_hash))return {ok:false,error:"This code was sent for "+(o.purpose==="register"?"creating an account":o.purpose==="verify"?"email verification":"signing in")+", not for this form. Press Send code in this form and use the newest code.",status:401};}return {ok:false,error:"No active code for this form. Press Send code here and enter the newest code from your email.",status:401};}
 if(row.attempts>=OTP_MAX_ATTEMPTS){await env.DB.prepare("UPDATE otp_codes SET used_at=datetime('now') WHERE id=?").bind(row.id).run();return {ok:false,error:"Too many incorrect attempts. Request a new code.",status:429};}
 const expired=await env.DB.prepare("SELECT CASE WHEN ?<=datetime('now') THEN 1 ELSE 0 END AS expired").bind(row.expires_at).first();
 if(expired?.expired){await env.DB.prepare("UPDATE otp_codes SET used_at=datetime('now') WHERE id=?").bind(row.id).run();return {ok:false,error:"Code has expired. Request a new code.",status:401};}
 if(!timingSafeEqual(await otpHash(email,code,row.salt),row.code_hash)){await env.DB.prepare("UPDATE otp_codes SET attempts=attempts+1 WHERE id=?").bind(row.id).run();return {ok:false,error:"Code is incorrect or has expired. Request a new code.",status:401};}
 await env.DB.prepare("UPDATE otp_codes SET used_at=datetime('now') WHERE id=?").bind(row.id).run();
 return {ok:true};
}
async function handler({request,env}){
 const url=new URL(request.url),path=url.pathname.replace(/^\/api\/?/,"");
 if(!env.DB||!env.PHOTOS)return fail("Backend not configured: add D1 binding DB and R2 binding PHOTOS in Cloudflare Pages settings.",503);
 await ensureSchema(env);
 if(request.method==="GET"&&path==="listings"){
  const w=["l.status='approved'"],v=[];
  const make=clean(url.searchParams.get("make"),60),model=clean(url.searchParams.get("model"),60),country=clean(url.searchParams.get("country"),2).toUpperCase(),city=clean(url.searchParams.get("city"),80),fuel=clean(url.searchParams.get("fuel"),20);
  const max=Number(url.searchParams.get("priceMax")||0),year=Number(url.searchParams.get("yearMin")||0),km=Number(url.searchParams.get("kmMax")||0);
  if(make){w.push("LOWER(l.make) LIKE ?");v.push("%"+make.toLowerCase()+"%");}if(model){w.push("LOWER(l.model) LIKE ?");v.push("%"+model.toLowerCase()+"%");}if(country){w.push("l.country=?");v.push(country);}if(city){w.push("LOWER(l.city) LIKE ?");v.push("%"+city.toLowerCase()+"%");}if(fuel){w.push("l.fuel=?");v.push(fuel);}if(max>0){w.push("l.price<=?");v.push(max);}if(year>0){w.push("l.year>=?");v.push(year);}if(km>0){w.push("l.km<=?");v.push(km);}
  const rows=await env.DB.prepare("SELECT l.id,l.make,l.model,l.year,l.price,l.km,l.country,l.city,l.user_id,l.fuel,l.gear,l.description,l.seller_name,l.seller_type,l.created_at,l.photos_json FROM listings l WHERE "+w.join(" AND ")+" ORDER BY l.created_at DESC LIMIT 100").bind(...v).all();
  return json({ok:true,listings:(rows.results||[]).map(safe)},200,{"cache-control":"public, max-age=30"});
 }
 if(path==="auth/email-status"&&request.method==="GET"){
  const mode=emailDeliveryMode(env);
  return json({ok:true,mode,mandatoryVerification:mode==="verified-domain",message:mode==="verified-domain"?"Email verification codes are delivered to all addresses.":mode==="owner-only"?"Email verification is mandatory, but codes can currently only be delivered to the site owner's email. You can still create your account now and verify from your dashboard when delivery opens, or join the waitlist.":"Email verification is mandatory and activates as soon as email sending is configured."});
 }
 if(path==="waitlist"&&request.method==="POST"){
  if(!await checkAuthRate(request,env))return fail("Too many attempts. Try again in an hour.",429);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const email=clean(b.email,254).toLowerCase(),type=["buyer","private","dealer"].includes(b.accountType)?b.accountType:"buyer";
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return fail("Enter a valid email address.");
  await env.DB.prepare("INSERT OR IGNORE INTO waitlist(id,email,account_type,ip_hash) VALUES(?,?,?,?)").bind(crypto.randomUUID(),email,type,await ipHash(request)).run();
  return json({ok:true,message:"You are on the waitlist. We will email you when registration verification opens for everyone."},201);
 }
 if(path==="auth/register"&&request.method==="POST"){
  if(!await checkAuthRate(request,env))return fail("Too many account attempts. Try again in an hour.",429);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const name=clean(b.name,80),email=clean(b.email,254).toLowerCase(),password=String(b.password||""),type=clean(b.accountType,20);
  if(name.length<2||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return fail("Enter a name and valid email address.");
  if(password.length<12||password.length>128)return fail("Password must be 12–128 characters.");
  if(!["buyer","private","dealer"].includes(type))return fail("Choose buyer, private seller or dealer account.");
  const existing=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();if(existing)return fail("An account already exists for this email. Please sign in.",409);
  const regCode=clean(b.code,6);let emailVerified=false;
  if(emailDeliveryMode(env)==="verified-domain"&&!regCode)return fail("Email verification is mandatory. Press Send code in the registration form and enter the 6-digit code from your email.",422);
  if(regCode){const v=await consumeOtp(env,email,regCode,"register");if(!v.ok)return fail(v.error,v.status);emailVerified=true;}
  const pw=await makePassword(password),id=crypto.randomUUID();
  try{await env.DB.prepare("INSERT INTO users(id,name,email,account_type,password_salt,password_hash,email_verified_at) VALUES(?,?,?,?,?,?,?)").bind(id,name,email,type,pw.salt,pw.hash,emailVerified?new Date().toISOString().replace("T"," ").slice(0,19):null).run();}catch(e){return fail("Could not create account. Please try signing in.",409);}
  const token=await newSession(id,env);return json({ok:true,user:{id,name,email,accountType:type,emailVerified},notice:emailVerified?"Account created and email verified with your code.":"Account created. Email verification is mandatory and still pending: verification codes cannot be delivered to your email yet, so verify from your dashboard as soon as email delivery opens."},201,{"set-cookie":cookie(token,2592000)});
 }
 if(path==="auth/login"&&request.method==="POST"){
  if(!await checkAuthRate(request,env))return fail("Too many account attempts. Try again in an hour.",429);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const email=clean(b.email,254).toLowerCase(),password=String(b.password||"");
  const user=await env.DB.prepare("SELECT id,name,email,account_type,created_at,email_verified_at,password_salt,password_hash FROM users WHERE email=?").bind(email).first();
  const valid=user?await verifyPassword(password,user.password_salt,user.password_hash):false;
  if(!valid)return fail("Email or password is incorrect.",401);
  return finishLogin(user,env);
 }
 if(path==="auth/otp/request"&&request.method==="POST"){
  if(!env.RESEND_API_KEY)return fail("Email code sign-in is not available yet: no verified sending domain is configured. Please sign in with your password.",503);
  if(!await checkAuthRate(request,env))return fail("Too many account attempts. Try again in an hour.",429);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const email=clean(b.email,254).toLowerCase(),purpose=["register","verify"].includes(b.purpose)?b.purpose:"login";
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return fail("Enter a valid email address.");
  const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM otp_codes WHERE email=? AND created_at>=datetime('now','-1 hour')").bind(email).first();
  if((recent?.n||0)>=OTP_MAX_PER_HOUR)return fail("Too many codes requested. Try again in an hour.",429);
  const user=await env.DB.prepare("SELECT id,email_verified_at FROM users WHERE email=?").bind(email).first();
  if(purpose==="register"&&user)return fail("An account already exists for this email. Use the Sign in form above, then press Send code there.",409);
  if(purpose==="login"&&!user)return fail("No account exists for this email yet. Use Create account first.",404);
  if(purpose==="verify"&&(!user||user.email_verified_at))return fail(user?"Your email is already verified.":"No account exists for this email yet.",409);
  const eligible=true;
  if(eligible){
   const code=otpCode(),salt=randomToken();
   await env.DB.prepare("UPDATE otp_codes SET used_at=datetime('now') WHERE email=? AND purpose=? AND used_at IS NULL").bind(email,purpose).run();
   await env.DB.prepare("INSERT INTO otp_codes(id,email,code_hash,salt,expires_at,purpose) VALUES(?,?,?,?,datetime('now','+"+OTP_TTL_MINUTES+" minutes'),?)").bind(crypto.randomUUID(),email,await otpHash(email,code,salt),salt,purpose).run();
   const sent=await sendOtpEmail(env,email,code,purpose);
   if(!sent)return fail("Could not send the email code. Please use your password instead.",502);
  }
  return json({ok:true,message:"Code sent to "+email+". Enter the newest 6-digit code below. It expires in "+OTP_TTL_MINUTES+" minutes."});
 }
 if(path==="auth/verify-email"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in first.",401);
  if(user.email_verified_at)return json({ok:true,emailVerified:true,message:"Your email is already verified."});
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const v=await consumeOtp(env,user.email,clean(b.code,6),"verify");if(!v.ok)return fail(v.error,v.status);
  await env.DB.prepare("UPDATE users SET email_verified_at=datetime('now') WHERE id=?").bind(user.id).run();
  return json({ok:true,emailVerified:true,message:"Email verified. Thank you."});
 }
 if(path==="auth/otp/verify"&&request.method==="POST"){
  if(!await checkAuthRate(request,env))return fail("Too many account attempts. Try again in an hour.",429);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const email=clean(b.email,254).toLowerCase(),code=clean(b.code,6);
  const v=await consumeOtp(env,email,code,"login");if(!v.ok)return fail(v.error,v.status);
  const user=await env.DB.prepare("SELECT id,name,email,account_type,created_at,email_verified_at FROM users WHERE email=?").bind(email).first();
  if(!user)return fail("Code is incorrect or has expired. Request a new code.",401);
  return finishLogin(user,env);
 }
 if(path==="auth/2fa/verify"&&request.method==="POST"){
  if(!await checkAuthRate(request,env))return fail("Too many account attempts. Try again in an hour.",429);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const token=parseCookies(request).mc_2fa;if(!token)return fail("Sign in first, then enter your authenticator code.",401);
  const ch=await env.DB.prepare("SELECT token_hash,user_id,attempts,expires_at FROM auth_challenges WHERE token_hash=?").bind(await digest(token)).first();
  if(!ch)return fail("Sign in first, then enter your authenticator code.",401);
  const expired=await env.DB.prepare("SELECT CASE WHEN ?<=datetime('now') THEN 1 ELSE 0 END AS expired").bind(ch.expires_at).first();
  if(expired?.expired||ch.attempts>=5){await env.DB.prepare("DELETE FROM auth_challenges WHERE token_hash=?").bind(ch.token_hash).run();return fail("Too many attempts or challenge expired. Sign in again.",429);}
  const ok=await checkSecondFactor(env,ch.user_id,b.code);
  if(!ok){await env.DB.prepare("UPDATE auth_challenges SET attempts=attempts+1 WHERE token_hash=?").bind(ch.token_hash).run();return fail("Authenticator or backup code is incorrect.",401);}
  await env.DB.prepare("DELETE FROM auth_challenges WHERE token_hash=?").bind(ch.token_hash).run();
  const user=await env.DB.prepare("SELECT id,name,email,account_type,created_at FROM users WHERE id=?").bind(ch.user_id).first();if(!user)return fail("Account not found.",401);
  const session=await newSession(user.id,env);return json({ok:true,user:publicUser(user)},200,{"set-cookie":cookie(session,2592000)});
 }
 if(path==="auth/2fa/status"&&request.method==="GET"){
  const user=await getUser(request,env);if(!user)return fail("Sign in first.",401);
  const t=await env.DB.prepare("SELECT enabled FROM user_2fa WHERE user_id=?").bind(user.id).first();
  const bc=await env.DB.prepare("SELECT COUNT(*) AS n FROM backup_codes WHERE user_id=? AND used_at IS NULL").bind(user.id).first();
  return json({ok:true,enabled:!!(t&&t.enabled),backupCodesRemaining:bc?.n||0});
 }
 if(path==="auth/2fa/enroll"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in first.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const row=await env.DB.prepare("SELECT password_salt,password_hash,email FROM users WHERE id=?").bind(user.id).first();
  if(!row||!await verifyPassword(String(b.password||""),row.password_salt,row.password_hash))return fail("Password is incorrect.",401);
  const t=await env.DB.prepare("SELECT enabled FROM user_2fa WHERE user_id=?").bind(user.id).first();if(t&&t.enabled)return fail("Two-factor authentication is already enabled. Disable it first to re-enroll.",409);
  const secret=base32Encode(crypto.getRandomValues(new Uint8Array(20)));
  await env.DB.prepare("INSERT INTO user_2fa(user_id,pending_secret,enabled) VALUES(?,?,0) ON CONFLICT(user_id) DO UPDATE SET pending_secret=excluded.pending_secret,enabled=0").bind(user.id,secret).run();
  const uri="otpauth://totp/MecanoCars:"+encodeURIComponent(row.email)+"?secret="+secret+"&issuer=MecanoCars&digits=6&period=30";
  return json({ok:true,secret,otpauthUri:uri,message:"Add this secret to your authenticator app (shown once), then enter a code to activate."});
 }
 if(path==="auth/2fa/activate"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in first.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const code=clean(b.code,6);if(!/^\d{6}$/.test(code))return fail("Enter the 6-digit authenticator code.");
  const t=await env.DB.prepare("SELECT pending_secret,last_step FROM user_2fa WHERE user_id=?").bind(user.id).first();
  if(!t||!t.pending_secret)return fail("Start 2FA enrollment first.",400);
  const st=await verifyTotp(t.pending_secret,code,-1);if(st<0)return fail("Authenticator code is incorrect.",401);
  await env.DB.prepare("UPDATE user_2fa SET secret=pending_secret,pending_secret=NULL,enabled=1,last_step=?,updated_at=datetime('now') WHERE user_id=?").bind(st,user.id).run();
  await env.DB.prepare("DELETE FROM backup_codes WHERE user_id=?").bind(user.id).run();
  const codes=[];for(let i=0;i<8;i++){const plain=backupCodePlain(),salt=randomToken();codes.push(plain);await env.DB.prepare("INSERT INTO backup_codes(id,user_id,code_hash,salt) VALUES(?,?,?,?)").bind(crypto.randomUUID(),user.id,await digest(salt+":"+user.id+":"+plain),salt).run();}
  return json({ok:true,enabled:true,backupCodes:codes,message:"Two-factor authentication is on. Save these backup codes now; they are shown once and each works once."});
 }
 if(path==="auth/2fa/disable"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in first.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const row=await env.DB.prepare("SELECT password_salt,password_hash FROM users WHERE id=?").bind(user.id).first();
  if(!row||!await verifyPassword(String(b.password||""),row.password_salt,row.password_hash))return fail("Password is incorrect.",401);
  if(!await checkSecondFactor(env,user.id,b.code))return fail("Authenticator or backup code is incorrect.",401);
  await env.DB.prepare("DELETE FROM user_2fa WHERE user_id=?").bind(user.id).run();
  await env.DB.prepare("DELETE FROM backup_codes WHERE user_id=?").bind(user.id).run();
  return json({ok:true,enabled:false,message:"Two-factor authentication is off."});
 }
 if(path==="auth/logout"&&request.method==="POST"){
  const token=parseCookies(request).mc_session;if(token)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(token)).run();
  return json({ok:true},200,{"set-cookie":cookie("",0)});
 }
 if(path==="me"&&request.method==="GET"){const user=await getUser(request,env);return json({ok:true,user:user?publicUser(user):null});}
 if(path==="listings"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Create a seller account or sign in before publishing a car.",401);
  if(!["private","dealer"].includes(user.account_type))return fail("A buyer account cannot publish listings. Create a private seller or dealer account.",403);
  let b;try{b=await request.json();}catch{return fail("Invalid JSON body.");}
  const make=clean(b.make,60),model=clean(b.model,60),year=Number(b.year),price=Number(b.price),km=Number(b.km),country=clean(b.country,2).toUpperCase(),city=clean(b.city,80),fuel=clean(b.fuel,20).toLowerCase(),gear=clean(b.gear,20).toLowerCase(),vin=clean(b.vin,17).toUpperCase(),description=clean(b.description,2500),photos=Array.isArray(b.photos)?b.photos:[];
  if(!make||!model||!city)return fail("Make, model and city are required.");if(!Number.isInteger(year)||year<1950||year>new Date().getUTCFullYear()+1||!Number.isFinite(price)||price<=0||!Number.isFinite(km)||km<0)return fail("Check year, price and mileage.");
  if(!EUROPE_COUNTRIES.has(country)||!["petrol","diesel","hybrid","electric","lpg"].includes(fuel)||!["manual","automatic"].includes(gear))return fail("Choose a supported European country and valid fuel/gearbox.");if(!validVin(vin))return fail("VIN must contain 17 valid characters; I, O and Q are not allowed.");
  if(!photos.length||photos.length>MAX_PHOTOS)return fail("Upload between 1 and 8 genuine car photos.");
  const hash=await ipHash(request),recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM listings WHERE ip_hash=? AND created_at>=datetime('now','-1 hour')").bind(hash).first();if((recent?.n||0)>=5)return fail("Submission limit reached. Try again later.",429);
  const id=crypto.randomUUID(),keys=[];
  try{for(const [i,item] of photos.entries()){const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(item));if(!m||!ALLOWED_TYPES.has(m[1]))throw new Error("Photo "+(i+1)+" must be JPG, PNG or WebP.");const bin=atob(m[2]);if(bin.length>MAX_IMAGE_BYTES)throw new Error("Each photo must be 4 MB or smaller.");const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0)),ext=m[1].split("/")[1].replace("jpeg","jpg"),key=id+"-"+crypto.randomUUID()+"."+ext;await env.PHOTOS.put(key,bytes,{httpMetadata:{contentType:m[1]}});keys.push(key);}
   await env.DB.prepare("INSERT INTO listings(id,make,model,year,price,km,country,city,user_id,fuel,gear,vin,description,seller_name,seller_type,seller_email,photos_json,status,ip_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?)").bind(id,make,model,year,price,km,country,city,user.id,fuel,gear,vin||null,description,user.name,user.account_type,user.email,JSON.stringify(keys),hash).run();
  }catch(e){await Promise.all(keys.map(k=>env.PHOTOS.delete(k)));return fail(e.message||"Could not save listing.");}
  return json({ok:true,id,status:"pending",message:"Submitted and waiting for moderation."},201);
 }

 if(path==="favourites"&&request.method==="GET"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to view your favourites.",401);
  const rows=await env.DB.prepare("SELECT f.listing_id,f.price_at_save,f.created_at AS saved_at,l.make,l.model,l.year,l.price,l.km,l.country,l.city,l.fuel,l.gear,l.status,l.photos_json FROM favourites f JOIN listings l ON l.id=f.listing_id WHERE f.user_id=? ORDER BY f.created_at DESC LIMIT 100").bind(user.id).all();
  return json({ok:true,favourites:(rows.results||[]).map(r=>({listingId:r.listing_id,make:r.make,model:r.model,year:r.year,price:r.price,priceAtSave:r.price_at_save,priceDrop:r.price<r.price_at_save?Math.round((r.price_at_save-r.price)*100)/100:0,km:r.km,country:r.country,city:r.city,fuel:r.fuel,gear:r.gear,status:r.status,savedAt:r.saved_at,photo:(JSON.parse(r.photos_json||"[]")[0]?"/api/media/"+encodeURIComponent(JSON.parse(r.photos_json||"[]")[0]):null)}))});
 }
 if(path==="favourites"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to save favourites.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const listingId=clean(b.listingId,64);
  const listing=await env.DB.prepare("SELECT id,price,user_id FROM listings WHERE id=? AND status='approved'").bind(listingId).first();
  if(!listing)return fail("Listing not found.",404);if(listing.user_id===user.id)return fail("You cannot favourite your own listing.");
  const prior=await env.DB.prepare("SELECT listing_id FROM favourites WHERE user_id=? AND listing_id=?").bind(user.id,listingId).first();
  if(prior){await env.DB.prepare("DELETE FROM favourites WHERE user_id=? AND listing_id=?").bind(user.id,listingId).run();return json({ok:true,saved:false,message:"Removed from favourites."});}
  await env.DB.prepare("INSERT INTO favourites(user_id,listing_id,price_at_save) VALUES(?,?,?)").bind(user.id,listingId,listing.price).run();
  return json({ok:true,saved:true,priceAtSave:listing.price,message:"Saved to favourites. We will show a price-drop badge here if the price falls."},201);
 }

 if(path==="saved-searches"&&request.method==="GET"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to view saved searches.",401);
  const rows=await env.DB.prepare("SELECT id,name,filters_json,last_seen_at,created_at FROM saved_searches WHERE user_id=? ORDER BY created_at DESC LIMIT 50").bind(user.id).all();
  const searches=[];
  for(const r of rows.results||[]){let f={};try{f=JSON.parse(r.filters_json||"{}");}catch{}
   const w=["status='approved'"],v=[];
   if(f.make){w.push("LOWER(make) LIKE ?");v.push("%"+String(f.make).toLowerCase()+"%");}
   if(f.model){w.push("LOWER(model) LIKE ?");v.push("%"+String(f.model).toLowerCase()+"%");}
   if(f.country){w.push("country=?");v.push(f.country);}
   if(f.city){w.push("LOWER(city) LIKE ?");v.push("%"+String(f.city).toLowerCase()+"%");}
   if(f.fuel){w.push("fuel=?");v.push(f.fuel);}
   if(Number(f.priceMax)>0){w.push("price<=?");v.push(Number(f.priceMax));}
   if(Number(f.yearMin)>0){w.push("year>=?");v.push(Number(f.yearMin));}
   if(Number(f.kmMax)>0){w.push("km<=?");v.push(Number(f.kmMax));}
   const total=await env.DB.prepare("SELECT COUNT(*) AS n FROM listings WHERE "+w.join(" AND ")).bind(...v).first();
   const fresh=await env.DB.prepare("SELECT COUNT(*) AS n FROM listings WHERE "+w.join(" AND ")+" AND created_at>?").bind(...v,r.last_seen_at).first();
   searches.push({id:r.id,name:r.name,filters:f,matches:total?.n||0,newMatches:fresh?.n||0,createdAt:r.created_at});}
  return json({ok:true,searches});
 }
 if(path==="saved-searches"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to save searches.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const f=b.filters&&typeof b.filters==="object"?b.filters:{};
  const filters={make:clean(f.make,60),model:clean(f.model,60),country:EUROPE_COUNTRIES.has(clean(f.country,2).toUpperCase())?clean(f.country,2).toUpperCase():"",city:clean(f.city,80),fuel:["petrol","diesel","hybrid","electric","lpg"].includes(clean(f.fuel,20))?clean(f.fuel,20):"",priceMax:Number(f.priceMax)>0?Number(f.priceMax):"",yearMin:Number(f.yearMin)>=1950?Number(f.yearMin):"",kmMax:Number(f.kmMax)>0?Number(f.kmMax):""};
  if(!Object.values(filters).some(x=>x!==""))return fail("Choose at least one filter to save this search.");
  const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM saved_searches WHERE user_id=?").bind(user.id).first();
  if((count?.n||0)>=20)return fail("Saved search limit reached (20). Delete one first.",409);
  const label=clean(b.name,80)||[filters.make,filters.model,filters.city,filters.country].filter(Boolean).join(" ")||"Saved search";
  const id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO saved_searches(id,user_id,name,filters_json) VALUES(?,?,?,?)").bind(id,user.id,label,JSON.stringify(filters)).run();
  return json({ok:true,id,name:label,filters,message:"Search saved. New matching cars will be highlighted in your account."},201);
 }
 const savedSearchAction=/^saved-searches\/([a-f0-9-]+)\/(seen|delete)$/.exec(path);
 if(savedSearchAction&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in first.",401);
  const sql=savedSearchAction[2]==="delete"?"DELETE FROM saved_searches WHERE id=? AND user_id=?":"UPDATE saved_searches SET last_seen_at=datetime('now') WHERE id=? AND user_id=?";
  const r=await env.DB.prepare(sql).bind(savedSearchAction[1],user.id).run();
  if(!r.meta?.changes)return fail("Saved search not found.",404);
  return json({ok:true,id:savedSearchAction[1],action:savedSearchAction[2]});
 }
 if(path==="reports"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to report a listing.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const listingId=clean(b.listingId,64),reason=clean(b.reason,40),details=clean(b.details,1200);
  if(!["suspected-scam","incorrect-details","duplicate","prohibited-content","other"].includes(reason))return fail("Choose a valid report reason.");
  const listing=await env.DB.prepare("SELECT id,user_id FROM listings WHERE id=? AND status='approved'").bind(listingId).first();
  if(!listing)return fail("Listing not found.",404);if(listing.user_id===user.id)return fail("You cannot report your own listing.");
  const prior=await env.DB.prepare("SELECT id FROM listing_reports WHERE listing_id=? AND reporter_id=?").bind(listingId,user.id).first();if(prior)return fail("You have already reported this listing.",409);
  await env.DB.prepare("INSERT INTO listing_reports(id,listing_id,reporter_id,reason,details) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(),listingId,user.id,reason,details).run();
  return json({ok:true,message:"Thank you. Your report has been sent to the moderation team."},201);
 }
 const reportAction=/^admin\/reports\/([a-f0-9-]+)\/(reviewed|dismissed)$/.exec(path);
 if(reportAction&&request.method==="POST"){
  if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);
  const status=reportAction[2];
  const r=await env.DB.prepare("UPDATE listing_reports SET status=? WHERE id=? AND status='open'").bind(status,reportAction[1]).run();
  if(!r.meta?.changes)return fail("Open report not found.",404);
  await auditAdmin(env,await getUser(request,env),"report."+status,"listing_report",reportAction[1]);
  return json({ok:true,id:reportAction[1],status});
 }
 if(path==="admin/reports"&&request.method==="GET"){
  if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);
  const rows=await env.DB.prepare("SELECT r.id,r.listing_id,r.reason,r.details,r.status,r.created_at,u.name AS reporter_name,u.email AS reporter_email,l.make,l.model,l.country,l.city FROM listing_reports r JOIN users u ON u.id=r.reporter_id JOIN listings l ON l.id=r.listing_id WHERE r.status='open' ORDER BY r.created_at ASC LIMIT 100").all();
  return json({ok:true,reports:rows.results||[]});
 }
 const viewMatch=/^listings\/([a-f0-9-]+)\/view$/.exec(path);
 if(viewMatch&&request.method==="POST"){
  const listing=await env.DB.prepare("SELECT id,user_id FROM listings WHERE id=? AND status='approved'").bind(viewMatch[1]).first();
  if(!listing)return fail("Listing not found.",404);
  const viewer=await getUser(request,env);
  if(viewer&&listing.user_id===viewer.id)return json({ok:true,counted:false,reason:"own-listing"});
  const viewerHash=await ipHash(request);
  const r=await env.DB.prepare("INSERT OR IGNORE INTO listing_views(listing_id,viewer_hash,view_day) VALUES(?,?,date('now'))").bind(viewMatch[1],viewerHash).run();
  return json({ok:true,counted:!!r.meta?.changes});
 }
 if(path==="my-listings"&&request.method==="GET"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to view your listings.",401);
  if(!["private","dealer"].includes(user.account_type))return json({ok:true,listings:[]});
  const rows=await env.DB.prepare("SELECT l.id,l.make,l.model,l.year,l.price,l.km,l.country,l.city,l.fuel,l.gear,l.description,l.status,l.created_at,l.photos_json,(SELECT COUNT(*) FROM listing_views v WHERE v.listing_id=l.id) AS views,(SELECT COUNT(*) FROM favourites f WHERE f.listing_id=l.id) AS favourites_count,(SELECT COUNT(*) FROM conversations c WHERE c.listing_id=l.id) AS conversations_count FROM listings l WHERE l.user_id=? ORDER BY l.created_at DESC LIMIT 100").bind(user.id).all();
  return json({ok:true,listings:(rows.results||[]).map(r=>({...r,photos:JSON.parse(r.photos_json||"[]").map(k=>"/api/media/"+encodeURIComponent(k)),photos_json:undefined}))});
 }
 const ownerAction=/^listings\/([a-f0-9-]+)\/sold$/.exec(path);
 if(ownerAction&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to manage your listings.",401);
  const r=await env.DB.prepare("UPDATE listings SET status='sold',reviewed_at=datetime('now') WHERE id=? AND user_id=? AND status='approved'").bind(ownerAction[1],user.id).run();
  if(!r.meta?.changes)return fail("This listing is not available to mark as sold.",404);
  return json({ok:true,id:ownerAction[1],status:"sold"});
 }
 if(path==="inbox"&&request.method==="GET"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to view your messages.",401);
  const rows=await env.DB.prepare("SELECT c.id,c.listing_id,c.created_at,l.make,l.model,l.year,l.photos_json,CASE WHEN c.buyer_id=? THEN s.name ELSE b.name END AS other_name,CASE WHEN c.buyer_id=? THEN 'seller' ELSE 'buyer' END AS other_role,(SELECT body FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,(SELECT created_at FROM messages m WHERE m.conversation_id=c.id ORDER BY m.created_at DESC LIMIT 1) AS last_at FROM conversations c JOIN listings l ON l.id=c.listing_id JOIN users b ON b.id=c.buyer_id JOIN users s ON s.id=c.seller_id WHERE c.buyer_id=? OR c.seller_id=? ORDER BY COALESCE(last_at,c.created_at) DESC LIMIT 100").bind(user.id,user.id,user.id,user.id).all();
  return json({ok:true,conversations:rows.results||[]});
 }
 if(path==="conversations"&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to contact the seller.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const listingId=clean(b.listingId,64),body=clean(b.body,4000);if(!listingId||body.length<1)return fail("Write a message first.");
  const listing=await env.DB.prepare("SELECT id,user_id,status FROM listings WHERE id=?").bind(listingId).first();
  if(!listing||listing.status!=="approved"||!listing.user_id)return fail("This seller is not yet available for secure messaging.",404);
  if(listing.user_id===user.id)return fail("You cannot message yourself about your own listing.",400);
  let conv=await env.DB.prepare("SELECT id FROM conversations WHERE listing_id=? AND buyer_id=? AND seller_id=?").bind(listingId,user.id,listing.user_id).first();
  if(!conv){const id=crypto.randomUUID();try{await env.DB.prepare("INSERT INTO conversations(id,listing_id,buyer_id,seller_id) VALUES(?,?,?,?)").bind(id,listingId,user.id,listing.user_id).run();conv={id};}catch(e){conv=await env.DB.prepare("SELECT id FROM conversations WHERE listing_id=? AND buyer_id=? AND seller_id=?").bind(listingId,user.id,listing.user_id).first();if(!conv)throw e;}}
  const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM messages WHERE sender_id=? AND created_at>=datetime('now','-10 minutes')").bind(user.id).first();if((count?.n||0)>=30)return fail("Message limit reached. Please try again later.",429);
  await env.DB.prepare("INSERT INTO messages(id,conversation_id,sender_id,body) VALUES(?,?,?,?)").bind(crypto.randomUUID(),conv.id,user.id,body).run();
  return json({ok:true,conversationId:conv.id},201);
 }
 const convoMatch=/^conversations\/([a-f0-9-]+)\/messages$/.exec(path);
 if(convoMatch&&request.method==="GET"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to view messages.",401);
  const conv=await env.DB.prepare("SELECT id FROM conversations WHERE id=? AND (buyer_id=? OR seller_id=?)").bind(convoMatch[1],user.id,user.id).first();if(!conv)return fail("Conversation not found.",404);
  const rows=await env.DB.prepare("SELECT m.id,m.body,m.created_at,m.sender_id,u.name AS sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.conversation_id=? ORDER BY m.created_at ASC LIMIT 300").bind(conv.id).all();return json({ok:true,messages:rows.results||[]});
 }
 if(convoMatch&&request.method==="POST"){
  const user=await getUser(request,env);if(!user)return fail("Sign in to send messages.",401);
  let b;try{b=await request.json();}catch{return fail("Invalid request.");}
  const body=clean(b.body,4000);if(!body)return fail("Message cannot be empty.");
  const conv=await env.DB.prepare("SELECT id FROM conversations WHERE id=? AND (buyer_id=? OR seller_id=?)").bind(convoMatch[1],user.id,user.id).first();if(!conv)return fail("Conversation not found.",404);
  const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM messages WHERE sender_id=? AND created_at>=datetime('now','-10 minutes')").bind(user.id).first();if((count?.n||0)>=30)return fail("Message limit reached. Please try again later.",429);
  await env.DB.prepare("INSERT INTO messages(id,conversation_id,sender_id,body) VALUES(?,?,?,?)").bind(crypto.randomUUID(),conv.id,user.id,body).run();return json({ok:true});
 }
 if(path.startsWith("media/")&&request.method==="GET"){
  const key=decodeURIComponent(path.slice(6));if(!key||key.includes("..")||key.startsWith("/"))return fail("Invalid image key.",404);const obj=await env.PHOTOS.get(key);if(!obj)return fail("Image not found.",404);const h=new Headers();obj.writeHttpMetadata(h);h.set("etag",obj.httpEtag);h.set("cache-control","public, max-age=86400");h.set("x-content-type-options","nosniff");return new Response(obj.body,{headers:h});
 }
 if(path==="admin/audit"&&request.method==="GET"){
  if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);await ensureAuditSchema(env);const rows=await env.DB.prepare("SELECT id,actor_email,action,target_type,target_id,details_json,created_at FROM admin_audit_log ORDER BY created_at DESC LIMIT 100").all();return json({ok:true,audit:rows.results||[]});
 }
 if(path==="admin/pending"&&request.method==="GET"){
  if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);const rows=await env.DB.prepare("SELECT id,make,model,year,price,km,country,city,fuel,gear,description,seller_name,seller_type,seller_email,created_at,photos_json FROM listings WHERE status='pending' ORDER BY created_at LIMIT 100").all();return json({ok:true,listings:(rows.results||[]).map(r=>({...r,photos:JSON.parse(r.photos_json||"[]").map(k=>"/api/media/"+encodeURIComponent(k)),photos_json:undefined}))});
 }
 const approval=/^admin\/listings\/([a-f0-9-]+)\/(approve|reject)$/.exec(path);
 if(approval&&request.method==="POST"){if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);const next=approval[2]==="approve"?"approved":"rejected";const r=await env.DB.prepare("UPDATE listings SET status=?,reviewed_at=datetime('now') WHERE id=? AND status='pending'").bind(next,approval[1]).run();if(!r.meta?.changes)return fail("Pending listing not found.",404);await auditAdmin(env,await getUser(request,env),"listing."+next,"listing",approval[1]);return json({ok:true,id:approval[1],status:next});}
 return fail("Not found.",404);
}
const guarded=async ctx=>{try{return await handler(ctx);}catch(e){return fail("Server error: "+(e&&e.message?e.message:"unknown"),500);}};
export const __test={PASSWORD_ITERATIONS,OTP_TTL_MINUTES,OTP_MAX_ATTEMPTS,OTP_MAX_PER_HOUR,otpCode,totpAt,base32Encode,base32Decode};
export const onRequestGet=guarded;
export const onRequestPost=guarded;
