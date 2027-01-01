const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const fail=(error,status=400)=>json({ok:false,error},status);
const MAX_PHOTOS=8, MAX_IMAGE_BYTES=4*1024*1024;
const ALLOWED_TYPES=new Set(["image/jpeg","image/png","image/webp"]);
const EUROPE_COUNTRIES=new Set(["AL","AD","AT","BY","BE","BA","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IS","IE","IT","LV","LI","LT","LU","MT","MD","MC","ME","NL","MK","NO","PL","PT","RO","SM","RS","SK","SI","ES","SE","CH","UA","GB","VA"]);
const clean=(v,n=180)=>String(v??"").trim().slice(0,n);
const validVin=v=>{v=String(v||"").toUpperCase().replace(/[\s-]/g,"");return !v||/^[A-HJ-NPR-Z0-9]{17}$/.test(v);};
const safe=row=>({id:row.id,make:row.make,model:row.model,year:row.year,price:row.price,km:row.km,country:row.country,city:row.city||'',fuel:row.fuel,gear:row.gear,description:row.description,sellerName:row.seller_name,sellerType:row.seller_type,created:row.created_at,photos:JSON.parse(row.photos_json||"[]").map(k=>"/api/media/"+encodeURIComponent(k))});
async function ipHash(req){const ip=req.headers.get("CF-Connecting-IP")||"unknown";const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ip));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}
const isAdmin=(req,env)=>{if(!env.ADMIN_TOKEN)return false;const got=req.headers.get("authorization")||"",want="Bearer "+env.ADMIN_TOKEN;if(got.length!==want.length)return false;let diff=0;for(let i=0;i<want.length;i++)diff|=got.charCodeAt(i)^want.charCodeAt(i);return diff===0;};
let schemaReady=null;
async function ensureSchema(env){if(!schemaReady)schemaReady=(async()=>{
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS listings (id TEXT PRIMARY KEY, make TEXT NOT NULL, model TEXT NOT NULL, year INTEGER NOT NULL, price REAL NOT NULL CHECK(price>0), km INTEGER NOT NULL CHECK(km>=0), country TEXT NOT NULL CHECK(length(country)=2), city TEXT NOT NULL DEFAULT '', fuel TEXT NOT NULL, gear TEXT NOT NULL, vin TEXT, description TEXT NOT NULL DEFAULT '', seller_name TEXT NOT NULL, seller_type TEXT NOT NULL CHECK(seller_type IN ('private','dealer')), seller_email TEXT NOT NULL, photos_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','sold')), ip_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(datetime('now')), reviewed_at TEXT)").run();
 const info=await env.DB.prepare("PRAGMA table_info(listings)").all();
 if(!(info.results||[]).some(c=>c.name==='city'))await env.DB.prepare("ALTER TABLE listings ADD COLUMN city TEXT NOT NULL DEFAULT ''").run();
 await env.DB.batch([
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_listings_public ON listings(status,created_at DESC)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_listings_filters ON listings(country,make,model,fuel,price)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_listings_rate_limit ON listings(ip_hash,created_at)"),
  env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_listings_city_country ON listings(country,city)")
 ]);
})().catch(e=>{schemaReady=null;throw e;});return schemaReady;}
async function handler({request,env}){
 const url=new URL(request.url),path=url.pathname.replace(/^\/api\/?/,"");
 if(!env.DB||!env.PHOTOS)return fail("Backend not configured: add D1 binding DB and R2 binding PHOTOS in Cloudflare Pages settings.",503);
 await ensureSchema(env);
 if(request.method==="GET"&&path==="listings"){
  const w=["status='approved'"],v=[];
  const make=clean(url.searchParams.get("make"),60),model=clean(url.searchParams.get("model"),60),country=clean(url.searchParams.get("country"),2).toUpperCase(),city=clean(url.searchParams.get("city"),80),fuel=clean(url.searchParams.get("fuel"),20);
  const max=Number(url.searchParams.get("priceMax")||0),year=Number(url.searchParams.get("yearMin")||0),km=Number(url.searchParams.get("kmMax")||0);
  if(make){w.push("LOWER(make) LIKE ?");v.push("%"+make.toLowerCase()+"%");}
  if(model){w.push("LOWER(model) LIKE ?");v.push("%"+model.toLowerCase()+"%");}
  if(country){w.push("country=?");v.push(country);}
  if(city){w.push("LOWER(city) LIKE ?");v.push("%"+city.toLowerCase()+"%");}
  if(fuel){w.push("fuel=?");v.push(fuel);}
  if(max>0){w.push("price<=?");v.push(max);}
  if(year>0){w.push("year>=?");v.push(year);}
  if(km>0){w.push("km<=?");v.push(km);}
  const rows=await env.DB.prepare("SELECT id,make,model,year,price,km,country,city,fuel,gear,description,seller_name,seller_type,created_at,photos_json FROM listings WHERE "+w.join(" AND ")+" ORDER BY created_at DESC LIMIT 100").bind(...v).all();
  return json({ok:true,listings:(rows.results||[]).map(safe)},200,{"cache-control":"public, max-age=30"});
 }
 if(request.method==="POST"&&path==="listings"){
  let b;try{b=await request.json();}catch{return fail("Invalid JSON body.");}
  const make=clean(b.make,60),model=clean(b.model,60),year=Number(b.year),price=Number(b.price),km=Number(b.km),country=clean(b.country,2).toUpperCase(),city=clean(b.city,80),fuel=clean(b.fuel,20).toLowerCase(),gear=clean(b.gear,20).toLowerCase(),name=clean(b.seller?.name,100),type=b.seller?.type==="dealer"?"dealer":"private",email=clean(b.seller?.email,254).toLowerCase(),vin=clean(b.vin,17).toUpperCase(),description=clean(b.description,2500),photos=Array.isArray(b.photos)?b.photos:[];
  if(!make||!model||!city||!name||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))return fail("Make, model, city, seller name and valid seller email are required.");
  if(!Number.isInteger(year)||year<1950||year>new Date().getUTCFullYear()+1||!Number.isFinite(price)||price<=0||!Number.isFinite(km)||km<0)return fail("Check year, price and mileage.");
  if(!EUROPE_COUNTRIES.has(country)||!["petrol","diesel","hybrid","electric","lpg"].includes(fuel)||!["manual","automatic"].includes(gear))return fail("Choose a supported European country and valid fuel/gearbox.");
  if(!validVin(vin))return fail("VIN must contain 17 valid characters; I, O and Q are not allowed.");
  if(!photos.length||photos.length>MAX_PHOTOS)return fail("Upload between 1 and 8 genuine car photos.");
  const hash=await ipHash(request),recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM listings WHERE ip_hash=? AND created_at>=datetime('now','-1 hour')").bind(hash).first();
  if((recent?.n||0)>=5)return fail("Submission limit reached. Try again later.",429);
  const id=crypto.randomUUID(),keys=[];
  try{
   for(const [i,item] of photos.entries()){
    const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(item));
    if(!m||!ALLOWED_TYPES.has(m[1]))throw new Error("Photo "+(i+1)+" must be JPG, PNG or WebP.");
    const bin=atob(m[2]);if(bin.length>MAX_IMAGE_BYTES)throw new Error("Each photo must be 4 MB or smaller.");
    const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0)),ext=m[1].split("/")[1].replace("jpeg","jpg"),key=id+"-"+crypto.randomUUID()+"."+ext;
    await env.PHOTOS.put(key,bytes,{httpMetadata:{contentType:m[1]}});keys.push(key);
   }
   await env.DB.prepare("INSERT INTO listings(id,make,model,year,price,km,country,city,fuel,gear,vin,description,seller_name,seller_type,seller_email,photos_json,status,ip_hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',?)").bind(id,make,model,year,price,km,country,city,fuel,gear,vin||null,description,name,type,email,JSON.stringify(keys),hash).run();
  }catch(e){await Promise.all(keys.map(k=>env.PHOTOS.delete(k)));return fail(e.message||"Could not save listing.");}
  return json({ok:true,id,status:"pending",message:"Submitted and waiting for moderation."},201);
 }
 if(path.startsWith("media/")&&request.method==="GET"){
  const key=decodeURIComponent(path.slice(6));if(!key||key.includes("..")||key.startsWith("/"))return fail("Invalid image key.",404);
  const obj=await env.PHOTOS.get(key);if(!obj)return fail("Image not found.",404);
  const h=new Headers();obj.writeHttpMetadata(h);h.set("etag",obj.httpEtag);h.set("cache-control","public, max-age=86400");h.set("x-content-type-options","nosniff");return new Response(obj.body,{headers:h});
 }
 if(path==="admin/pending"&&request.method==="GET"){
  if(!isAdmin(request,env))return fail("Unauthorized.",401);
  const rows=await env.DB.prepare("SELECT id,make,model,year,price,km,country,city,fuel,gear,description,seller_name,seller_type,seller_email,created_at,photos_json FROM listings WHERE status='pending' ORDER BY created_at LIMIT 100").all();return json({ok:true,listings:(rows.results||[]).map(r=>({...r,photos:JSON.parse(r.photos_json||'[]').map(k=>'/api/media/'+encodeURIComponent(k)),photos_json:undefined}))});
 }
 const approval=/^admin\/listings\/([a-f0-9-]+)\/(approve|reject)$/.exec(path);
 if(approval&&request.method==="POST"){
  if(!isAdmin(request,env))return fail("Unauthorized.",401);
  const next=approval[2]==='approve'?'approved':'rejected';const r=await env.DB.prepare("UPDATE listings SET status=?,reviewed_at=datetime('now') WHERE id=? AND status='pending'").bind(next,approval[1]).run();
  if(!r.meta?.changes)return fail("Pending listing not found.",404);return json({ok:true,id:approval[1],status:next});
 }
 return fail("Not found.",404);
}
const guarded=async ctx=>{try{return await handler(ctx);}catch(e){return fail("Server error: "+(e&&e.message?e.message:"unknown"),500);}};
export const onRequestGet=guarded;
export const onRequestPost=guarded;
