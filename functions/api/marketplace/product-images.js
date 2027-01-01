const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const fail=(error,status=400)=>json({ok:false,error},status);
const clean=(v,n=180)=>String(v??"").trim().slice(0,n);
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,"0")).join("");
function cookie(req){for(const item of (req.headers.get("cookie")||"").split(";")){const p=item.trim(),i=p.indexOf("=");if(i>0&&p.slice(0,i)==="mc_session")return p.slice(i+1);}return "";}
async function userFor(req,env){const token=cookie(req);if(!token)return null;return env.DB.prepare("SELECT u.id,u.account_type FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now')").bind(await digest(token)).first();}
async function ensureImageSchema(env){await env.DB.prepare("CREATE TABLE IF NOT EXISTS marketplace_product_images (object_key TEXT PRIMARY KEY,seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,content_type TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')),used_at TEXT)").run();await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_marketplace_product_images_seller ON marketplace_product_images(seller_id,created_at DESC)").run();}
function imageType(bytes){if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return "image/jpeg";if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))return "image/png";if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP")return "image/webp";return "";}
export async function onRequestPost({request,env}){try{
 const user=await userFor(request,env);if(!user)return fail("Sign in with a seller account first.",401);
 if(!["private","dealer"].includes(user.account_type))return fail("Seller account required.",403);
 if(!env.PHOTOS)return fail("Product image storage is not configured.",503);
 await ensureImageSchema(env);
 const form=await request.formData(),file=form.get("image");
 if(!file||typeof file.arrayBuffer!=="function")return fail("Choose one product photo.");
 if(file.size<1||file.size>4*1024*1024)return fail("Product photo must be between 1 byte and 4 MB.");
 const bytes=new Uint8Array(await file.arrayBuffer()),type=imageType(bytes);
 if(!type)return fail("Only genuine JPEG, PNG or WebP image files are accepted.");
 const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM marketplace_product_images WHERE seller_id=? AND created_at>=datetime('now','-1 hour')").bind(user.id).first();
 if((recent?.n||0)>=20)return fail("Upload limit reached. Try again later.",429);
 const ext=type==="image/jpeg"?"jpg":type==="image/png"?"png":"webp",key="product-images/"+user.id+"/"+crypto.randomUUID()+"."+ext;
 await env.PHOTOS.put(key,bytes,{httpMetadata:{contentType:type,cacheControl:"public, max-age=86400"},customMetadata:{sellerId:user.id}});
 try{await env.DB.prepare("INSERT INTO marketplace_product_images(object_key,seller_id,content_type) VALUES(?,?,?)").bind(key,user.id,type).run();}
 catch(e){await env.PHOTOS.delete(key);throw e;}
 return json({ok:true,imageUrl:"/api/marketplace/product-images?key="+encodeURIComponent(key),message:"Photo uploaded. It will be shown only after the product is approved."},201);
 }catch(e){return fail("Could not upload product photo.",500);}}
export async function onRequestGet({request,env}){try{
 const key=clean(new URL(request.url).searchParams.get("key"),220);
 if(!/^product-images\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(key))return fail("Image not found.",404);
 const row=await env.DB.prepare("SELECT object_key,content_type FROM marketplace_product_images i JOIN marketplace_products p ON p.image_url=? AND p.status='active' AND p.stock>0 WHERE i.object_key=? LIMIT 1").bind("/api/marketplace/product-images?key="+encodeURIComponent(key),key).first();
 if(!row)return fail("Image not found.",404);
 const object=await env.PHOTOS.get(key);if(!object)return fail("Image not found.",404);
 return new Response(object.body,{headers:{"content-type":row.content_type,"cache-control":"public, max-age=3600","x-content-type-options":"nosniff"}});
 }catch(e){return fail("Could not load product image.",500);}}
