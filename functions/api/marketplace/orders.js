const json=(d,s=200)=>new Response(JSON.stringify(d),{status:s,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const fail=(e,s=400)=>json({ok:false,error:e},s);
const clean=(v,n=180)=>String(v??"").trim().slice(0,n);
let ready=null;
async function ensure(env){if(!ready)ready=(async()=>{
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS marketplace_orders (id TEXT PRIMARY KEY,buyer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,product_id TEXT NOT NULL REFERENCES marketplace_products(id),quantity INTEGER NOT NULL CHECK(quantity>0),unit_price_cents INTEGER NOT NULL,total_cents INTEGER NOT NULL,currency TEXT NOT NULL DEFAULT 'EUR',status TEXT NOT NULL DEFAULT 'payment_pending' CHECK(status IN ('payment_pending','confirmed','cancelled','completed')),payment_method TEXT NOT NULL DEFAULT 'pay_on_arrangement',buyer_note TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL DEFAULT(datetime('now')),updated_at TEXT NOT NULL DEFAULT(datetime('now')))").run();
 await env.DB.batch([env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_orders_buyer ON marketplace_orders(buyer_id,created_at DESC)"),env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_orders_seller ON marketplace_orders(seller_id,created_at DESC)")]);
})().catch(e=>{ready=null;throw e;});return ready;}
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,"0")).join("");
function cookie(req){const raw=req.headers.get("cookie")||"";for(const i of raw.split(";")){const j=i.trim().indexOf("=");if(j>0&&i.trim().slice(0,j)==="mc_session")return i.trim().slice(j+1);}return "";}
async function userFor(req,env){const t=cookie(req);if(!t)return null;return env.DB.prepare("SELECT u.id,u.account_type FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now')").bind(await digest(t)).first();}
const view=r=>({id:r.id,productId:r.product_id,productTitle:r.product_title||"",quantity:r.quantity,unitPriceCents:r.unit_price_cents,totalCents:r.total_cents,currency:r.currency,status:r.status,paymentMethod:r.payment_method,buyerNote:r.buyer_note,createdAt:r.created_at,role:r.role});
export async function onRequestGet({request,env}){try{await ensure(env);const user=await userFor(request,env);if(!user)return fail("Sign in to view orders.",401);
 const url=new URL(request.url),limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit"))||60)),offset=Math.max(0,Number(url.searchParams.get("offset"))||0);
 const rows=await env.DB.prepare("SELECT o.*,p.title AS product_title,CASE WHEN o.buyer_id=? THEN 'buyer' ELSE 'seller' END AS role FROM marketplace_orders o LEFT JOIN marketplace_products p ON p.id=o.product_id WHERE o.buyer_id=? OR o.seller_id=? ORDER BY o.created_at DESC LIMIT ? OFFSET ?").bind(user.id,user.id,user.id,limit+1,offset).all();
 const all=rows.results||[];return json({ok:true,orders:all.slice(0,limit).map(view),limit,offset,hasMore:all.length>limit,nextOffset:offset+Math.min(limit,all.length),paymentNotice:"No online payment is taken yet. Pay on arrangement directly with the seller after confirmation."});}catch(e){return fail("Could not load orders.",500);}}
export async function onRequestPost({request,env}){try{await ensure(env);const user=await userFor(request,env);if(!user)return fail("Sign in to place an order.",401);
 let b;try{b=await request.json();}catch{return fail("Invalid JSON.");}
 if(b.action){const id=clean(b.orderId,64);
  if(b.action==="cancel"){const o=await env.DB.prepare("SELECT product_id,quantity FROM marketplace_orders WHERE id=? AND buyer_id=? AND status='payment_pending'").bind(id,user.id).first();if(!o)return fail("Order not found or cannot be cancelled.",404);const r=await env.DB.prepare("UPDATE marketplace_orders SET status='cancelled',updated_at=datetime('now') WHERE id=? AND buyer_id=? AND status='payment_pending'").bind(id,user.id).run();if(!r.meta?.changes)return fail("Order not found or cannot be cancelled.",404);await env.DB.prepare("UPDATE marketplace_products SET stock=stock+?,updated_at=datetime('now') WHERE id=?").bind(o.quantity,o.product_id).run();return json({ok:true,status:"cancelled"});}
  if(b.action==="confirm"||b.action==="complete"){const from=b.action==="confirm"?"payment_pending":"confirmed",to=b.action==="confirm"?"confirmed":"completed";const r=await env.DB.prepare("UPDATE marketplace_orders SET status=?,updated_at=datetime('now') WHERE id=? AND seller_id=? AND status=?").bind(to,id,user.id,from).run();if(!r.meta?.changes)return fail("Order not found or status transition not allowed.",404);return json({ok:true,status:to});}
  return fail("Invalid order action.");}
 const productId=clean(b.productId,64),qty=Number(b.quantity??1),note=clean(b.buyerNote,500);
 if(!productId||!Number.isInteger(qty)||qty<1||qty>100)return fail("Choose a product and a valid quantity.");
 const p=await env.DB.prepare("SELECT * FROM marketplace_products WHERE id=? AND status='active'").bind(productId).first();
 if(!p)return fail("Product not available.",404);
 if(p.seller_id===user.id)return fail("You cannot order your own product.");
 if(p.stock<qty)return fail("Not enough stock. Only "+p.stock+" available.");
 const reserve=await env.DB.prepare("UPDATE marketplace_products SET stock=stock-?,updated_at=datetime('now') WHERE id=? AND status='active' AND stock>=? AND seller_id<>?").bind(qty,productId,qty,user.id).run();
 if(!reserve.meta?.changes)return fail("Not enough stock. Refresh to see current availability.");
 const id=crypto.randomUUID(),total=p.price_cents*qty;
 await env.DB.prepare("INSERT INTO marketplace_orders(id,buyer_id,seller_id,product_id,quantity,unit_price_cents,total_cents,status,payment_method,buyer_note) VALUES(?,?,?,?,?,?,?,'payment_pending','pay_on_arrangement',?)").bind(id,user.id,p.seller_id,productId,qty,p.price_cents,total,note).run();
 return json({ok:true,id,status:"payment_pending",totalCents:total,currency:"EUR",message:"Order placed. No online payment taken — contact the seller and pay on arrangement after confirmation."},201);
}catch(e){return fail("Could not place order.",500);}}
