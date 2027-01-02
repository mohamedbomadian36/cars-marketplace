import {isOwnerAdmin,auditAdmin,ensureAuditSchema} from "../../_lib/owner-admin.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const fail=(error,status=400)=>json({ok:false,error},status);
const clean=(v,n=180)=>String(v??"").trim().slice(0,n);
const categories=new Set(["parts","tyres_wheels","diagnostics_electronics","tools_equipment","accessories"]);
const conditions=new Set(["new","used","refurbished","remanufactured","for_parts"]);
const uuid=()=>crypto.randomUUID();
let schemaReady=null;
async function ensureProductsSchema(env){
 if(!schemaReady)schemaReady=(async()=>{
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS marketplace_products (id TEXT PRIMARY KEY,seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,category TEXT NOT NULL CHECK(category IN ('parts','tyres_wheels','diagnostics_electronics','tools_equipment','accessories')),title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',brand TEXT NOT NULL DEFAULT '',part_number TEXT NOT NULL DEFAULT '',condition TEXT NOT NULL CHECK(condition IN ('new','used','refurbished','remanufactured','for_parts')),price_cents INTEGER NOT NULL CHECK(price_cents>0),currency TEXT NOT NULL DEFAULT 'EUR' CHECK(currency='EUR'),stock INTEGER NOT NULL DEFAULT 1 CHECK(stock>=0),make TEXT NOT NULL DEFAULT '',model TEXT NOT NULL DEFAULT '',year_from INTEGER,year_to INTEGER,engine_code TEXT NOT NULL DEFAULT '',oe_reference TEXT NOT NULL DEFAULT '',fitment_status TEXT NOT NULL DEFAULT 'seller_supplied_unverified' CHECK(fitment_status IN ('seller_supplied_unverified','provider_verified')),image_url TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','paused','rejected','removed','sold_out')),created_at TEXT NOT NULL DEFAULT(datetime('now')),updated_at TEXT NOT NULL DEFAULT(datetime('now')),reviewed_at TEXT)").run();
  await env.DB.batch([
   env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_marketplace_products_public ON marketplace_products(status,category,created_at DESC)"),
   env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_marketplace_products_seller ON marketplace_products(seller_id,created_at DESC)"),
   env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_marketplace_products_part_number ON marketplace_products(part_number)")
  ]);
 })().catch(e=>{schemaReady=null;throw e;});
 return schemaReady;
}
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,"0")).join("");
function cookie(req){const raw=req.headers.get("cookie")||"";for(const item of raw.split(";")){const i=item.trim().indexOf("=");if(i>0&&item.trim().slice(0,i)==="mc_session")return item.trim().slice(i+1);}return "";}
async function userFor(req,env){const token=cookie(req);if(!token)return null;return env.DB.prepare("SELECT u.id,u.email,u.account_type FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now')").bind(await digest(token)).first();}
async function isAdmin(req,env){return isOwnerAdmin(req,env,await userFor(req,env));}
function product(r){return {id:r.id,category:r.category,title:r.title,description:r.description,brand:r.brand,partNumber:r.part_number,condition:r.condition,priceCents:r.price_cents,currency:r.currency,stock:r.stock,make:r.make,model:r.model,yearFrom:r.year_from,yearTo:r.year_to,engineCode:r.engine_code,oeReference:r.oe_reference,fitmentStatus:r.fitment_status,imageUrl:r.image_url,status:r.status,createdAt:r.created_at};}
export async function onRequestGet({request,env}){try{
 await ensureProductsSchema(env);
 const url=new URL(request.url),mine=url.searchParams.get("mine")==="1",category=clean(url.searchParams.get("category"),40);
 const limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit"))||60)),offset=Math.max(0,Number(url.searchParams.get("offset"))||0);
 if(category&&!categories.has(category))return fail("Unknown category.");
 let rows;
 if(url.searchParams.get("admin")==="audit"){if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);await ensureAuditSchema(env);const rows=await env.DB.prepare("SELECT id,actor_email,action,target_type,target_id,details_json,created_at FROM admin_audit_log ORDER BY created_at DESC LIMIT 100").all();return json({ok:true,audit:rows.results||[]});}
 if(url.searchParams.get("admin")==="all"){if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);rows=await env.DB.prepare("SELECT * FROM marketplace_products ORDER BY created_at DESC LIMIT ? OFFSET ?").bind(limit+1,offset).all();const all=rows.results||[];return json({ok:true,products:all.slice(0,limit).map(product),limit,offset,hasMore:all.length>limit,nextOffset:offset+Math.min(limit,all.length)});}
 if(url.searchParams.get("admin")==="pending"){if(!await isAdmin(request,env))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);rows=await env.DB.prepare("SELECT * FROM marketplace_products WHERE status='pending' ORDER BY created_at ASC LIMIT ? OFFSET ?").bind(limit+1,offset).all();const all=rows.results||[];return json({ok:true,products:all.slice(0,limit).map(product),limit,offset,hasMore:all.length>limit,nextOffset:offset+Math.min(limit,all.length)});}
 if(mine){const user=await userFor(request,env);if(!user)return fail("Sign in to view your products.",401);if(!["private","dealer"].includes(user.account_type))return fail("Seller account required.",403);
 rows=await env.DB.prepare("SELECT * FROM marketplace_products WHERE seller_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?").bind(user.id,limit+1,offset).all();
 }else{
 const q=clean(url.searchParams.get("q"),100),like="%"+q.replace(/[\\%_]/g,"\\$&")+"%";
 let sql="SELECT * FROM marketplace_products WHERE status='active' AND stock>0",args=[];
 if(category){sql+=" AND category=?";args.push(category);}
 if(q){sql+=" AND (title LIKE ? ESCAPE '\\' OR brand LIKE ? ESCAPE '\\' OR part_number LIKE ? ESCAPE '\\' OR oe_reference LIKE ? ESCAPE '\\')";args.push(like,like,like,like);}
 sql+=" ORDER BY created_at DESC LIMIT ? OFFSET ?";rows=await env.DB.prepare(sql).bind(...args,limit+1,offset).all();
 }
 const all=rows.results||[];return json({ok:true,products:all.slice(0,limit).map(product),limit,offset,hasMore:all.length>limit,nextOffset:offset+Math.min(limit,all.length)});
 }catch(e){return fail("Could not load products.",500);}}
export async function onRequestPost({request,env}){try{
 await ensureProductsSchema(env);
 let b;try{b=await request.json();}catch{return fail("Invalid JSON.");}
 if(b.sellerAction){const owner=await userFor(request,env);if(!owner)return fail("Sign in first.",401);if(!["private","dealer"].includes(owner.account_type))return fail("Seller account required.",403);const transitions={pause:["active","paused"],resume:["paused","active"],remove:["pending,active,paused","removed"]};const t=transitions[b.sellerAction];if(!t)return fail("Invalid seller action.");const from=t[0].split(",");const placeholders=from.map(()=>"?").join(",");const result=await env.DB.prepare("UPDATE marketplace_products SET status=?,updated_at=datetime('now') WHERE id=? AND seller_id=? AND status IN ("+placeholders+")").bind(t[1],clean(b.productId,64),owner.id,...from).run();if(!result.meta?.changes)return fail("Product not found or status transition not allowed.",404);return json({ok:true,status:t[1]});}
 if(b.adminAction){const adminUser=await userFor(request,env);if(!isOwnerAdmin(request,env,adminUser))return fail("Unauthorized. Sign in with the owner account and provide the admin token.",401);
  if(b.adminAction==="update"){const id=clean(b.productId,64);const cur=await env.DB.prepare("SELECT * FROM marketplace_products WHERE id=?").bind(id).first();if(!cur)return fail("Product not found.",404);
   const title=b.title==null?cur.title:clean(b.title,120),description=b.description==null?cur.description:clean(b.description,3000),brand=b.brand==null?cur.brand:clean(b.brand,80),partNumber=b.partNumber==null?cur.part_number:clean(b.partNumber,80),imageUrl=b.imageUrl==null?cur.image_url:clean(b.imageUrl,1000),oe=b.oeReference==null?cur.oe_reference:clean(b.oeReference,80);
   if(title.length<3)return fail("Enter a product title.");
   if(imageUrl&&!/^(https:\/\/|\/api\/marketplace\/product-images\?)/.test(imageUrl))return fail("Image must be an https URL or uploaded product photo.");
   await env.DB.prepare("UPDATE marketplace_products SET title=?,description=?,brand=?,part_number=?,image_url=?,oe_reference=?,updated_at=datetime('now') WHERE id=?").bind(title,description,brand,partNumber,imageUrl,oe,id).run();
   await auditAdmin(env,adminUser,"product.update","marketplace_product",id,{title,brand,partNumber,imageUrl,oeReference:oe});
   const updated=await env.DB.prepare("SELECT * FROM marketplace_products WHERE id=?").bind(id).first();return json({ok:true,product:product(updated)});}
  if(!["approve","reject"].includes(b.adminAction))return fail("Invalid moderation action.");const status=b.adminAction==="approve"?"active":"rejected";const r=await env.DB.prepare("UPDATE marketplace_products SET status=?,reviewed_at=datetime('now'),updated_at=datetime('now') WHERE id=? AND status='pending'").bind(status,clean(b.productId,64)).run();if(!r.meta?.changes)return fail("Pending product not found.",404);await auditAdmin(env,adminUser,"product."+status,"marketplace_product",clean(b.productId,64));return json({ok:true,status});}
 const user=await userFor(request,env);if(!user)return fail("Sign in with a seller account first.",401);
 if(!["private","dealer"].includes(user.account_type))return fail("Only private sellers and dealers can publish products.",403);
 const category=clean(b.category,40),title=clean(b.title,120),description=clean(b.description,3000),brand=clean(b.brand,80),partNumber=clean(b.partNumber,80),condition=clean(b.condition,30),price=Number(b.priceCents),stock=Number(b.stock),make=clean(b.make,60),model=clean(b.model,60),yearFrom=b.yearFrom==null?null:Number(b.yearFrom),yearTo=b.yearTo==null?null:Number(b.yearTo),engineCode=clean(b.engineCode,40),oeReference=clean(b.oeReference,80),imageUrl=clean(b.imageUrl,1000);
 if(!categories.has(category)||!conditions.has(condition)||title.length<3)return fail("Choose a valid category and condition and enter a product title.");
 if(!Number.isSafeInteger(price)||price<1||price>100000000||!Number.isInteger(stock)||stock<0||stock>100000)return fail("Enter a valid price in cents and stock quantity.");
 if((yearFrom!==null&&(!Number.isInteger(yearFrom)||yearFrom<1950||yearFrom>2100))||(yearTo!==null&&(!Number.isInteger(yearTo)||yearTo<1950||yearTo>2100))||(yearFrom!==null&&yearTo!==null&&yearFrom>yearTo))return fail("Check the compatible vehicle year range.");
 if(imageUrl){let key="";try{const u=new URL(imageUrl,"https://cars-marketplace.invalid");if(u.origin!=="https://cars-marketplace.invalid"||u.pathname!=="/api/marketplace/product-images")return fail("Upload the product photo using the secure image uploader.");key=u.searchParams.get("key")||"";}catch{return fail("Upload a valid product photo.");}const parts=key.split("/");if(parts.length!==3||parts[0]!=="product-images"||!/^[a-f0-9-]{36}$/.test(parts[1])||!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(parts[2]))return fail("Invalid product photo reference.");const owned=await env.DB.prepare("SELECT object_key FROM marketplace_product_images WHERE object_key=? AND seller_id=? AND used_at IS NULL").bind(key,user.id).first();if(!owned)return fail("This photo was not uploaded by your seller account.",403);}
 const id=uuid();
 await env.DB.prepare("INSERT INTO marketplace_products(id,seller_id,category,title,description,brand,part_number,condition,price_cents,stock,make,model,year_from,year_to,engine_code,oe_reference,image_url,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending')").bind(id,user.id,category,title,description,brand,partNumber,condition,price,stock,make,model,yearFrom,yearTo,engineCode,oeReference,imageUrl).run();
 if(imageUrl){const key=new URL(imageUrl,"https://cars-marketplace.invalid").searchParams.get("key");await env.DB.prepare("UPDATE marketplace_product_images SET used_at=datetime('now') WHERE object_key=? AND seller_id=? AND used_at IS NULL").bind(key,user.id).run();}
 return json({ok:true,id,status:"pending",message:"Product submitted for review. It will appear publicly only after approval."},201);
 }catch(e){return fail("Could not submit product.",500);}}
