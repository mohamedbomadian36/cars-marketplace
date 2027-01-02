const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
});
const clean = (value, max = 160) => String(value ?? "").trim().slice(0, max);
const parseCookies = request => Object.fromEntries((request.headers.get("cookie") || "").split(";").map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf("="); return [x.slice(0, i), x.slice(i + 1)]; }));
const digest = async value => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))].map(x => x.toString(16).padStart(2, "0")).join("");
async function ensureStore(env) {
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS store_products (id TEXT PRIMARY KEY,seller_id TEXT NOT NULL,title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 160),description TEXT NOT NULL DEFAULT '',category TEXT NOT NULL,brand TEXT NOT NULL DEFAULT '',sku TEXT NOT NULL DEFAULT '',oe_reference TEXT NOT NULL DEFAULT '',make TEXT NOT NULL DEFAULT '',model TEXT NOT NULL DEFAULT '',year_from INTEGER,year_to INTEGER,engine_code TEXT NOT NULL DEFAULT '',price_cents INTEGER NOT NULL CHECK(price_cents>0),currency TEXT NOT NULL DEFAULT 'EUR' CHECK(currency='EUR'),stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK(stock_quantity>=0),images_json TEXT NOT NULL DEFAULT '[]',status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','paused','removed')),created_at TEXT NOT NULL DEFAULT(datetime('now')),updated_at TEXT NOT NULL DEFAULT(datetime('now')))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_store_products_public ON store_products(status,category,created_at DESC)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_store_products_seller ON store_products(seller_id,status,updated_at DESC)")
  ]);
}
function isAdmin(request, env) {
  const expected = env.ADMIN_TOKEN ? "Bearer " + env.ADMIN_TOKEN : "";
  const actual = request.headers.get("authorization") || "";
  if (!expected || actual.length !== expected.length) return false;
  let diff = 0; for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  return diff === 0;
}
async function currentUser(request, env) {
  const token = parseCookies(request).mc_session;
  if (!token) return null;
  return env.DB.prepare("SELECT u.id,u.name,u.email,u.account_type FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>datetime('now')").bind(await digest(token)).first();
}
export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Store database is unavailable." }, 503);
  try {
    await ensureStore(env);
    const url = new URL(request.url);
    if (url.searchParams.get("admin") === "pending") {
      if (!isAdmin(request, env)) return json({ ok: false, error: "Unauthorized." }, 401);
      const rows = await env.DB.prepare("SELECT id,title,category,brand,sku,oe_reference,make,model,year_from,year_to,engine_code,price_cents,stock_quantity,seller_id,created_at FROM store_products WHERE status='draft' ORDER BY created_at ASC LIMIT 100").all();
      return json({ ok: true, products: rows.results || [] });
    }
    if (url.searchParams.get("mine") === "1") {
      const user = await currentUser(request, env);
      if (!user) return json({ ok: false, error: "Sign in to view your products." }, 401);
      const rows = await env.DB.prepare("SELECT id,title,description,category,brand,sku,oe_reference,make,model,year_from,year_to,engine_code,price_cents,stock_quantity,images_json,status,created_at,updated_at FROM store_products WHERE seller_id=? AND status!='removed' ORDER BY updated_at DESC LIMIT 100").bind(user.id).all();
      const products = (rows.results || []).map(row => { let images=[]; try { images=JSON.parse(row.images_json||"[]"); } catch {} return {...row,image_url:Array.isArray(images)?images[0]||"":""}; });
      return json({ ok: true, products });
    }
    const vin = clean(url.searchParams.get("vin"), 32).toUpperCase();
    if (vin) {
      if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return json({ ok: false, code: "invalid_vin", error: "VIN must contain exactly 17 valid characters." }, 400);
      return json({ ok: false, code: "vin_decoder_unavailable", error: "VIN decoding is not connected yet. No vehicle or compatibility result has been assumed. Search using the vehicle details or OE number instead." }, 422);
    }
    const category = clean(url.searchParams.get("category"), 80);
    const query = clean(url.searchParams.get("q"), 100);
    const make = clean(url.searchParams.get("make"), 60);
    const model = clean(url.searchParams.get("model"), 60);
    const engine = clean(url.searchParams.get("engineCode"), 60);
    const oe = clean(url.searchParams.get("oeReference"), 100);
    const yearRaw = clean(url.searchParams.get("year"), 4);
    const year = yearRaw ? Number(yearRaw) : null;
    if (yearRaw && (!/^[0-9]{4}$/.test(yearRaw) || !Number.isInteger(year) || year < 1950 || year > 2100)) return json({ ok: false, code: "invalid_year", error: "Enter a valid model year between 1950 and 2100." }, 400);
    const limit = Math.min(60, Math.max(1, Number(url.searchParams.get("limit")) || 24));
    const requestedIdsRaw = url.searchParams.get("ids");
    const requestedIds = requestedIdsRaw ? [...new Set(requestedIdsRaw.split(",").map(x => x.trim()).filter(Boolean))] : [];
    if (requestedIds.length > 60 || requestedIds.some(id => !/^[a-f0-9-]{36}$/i.test(id))) return json({ ok: false, code: "invalid_product_ids", error: "Provide up to 60 valid product IDs." }, 400);
    let sql = "SELECT id,title,description,category,brand,sku,oe_reference,make,model,year_from,year_to,engine_code,price_cents,currency,stock_quantity,images_json,created_at FROM store_products WHERE status='active' AND stock_quantity>0";
    const args = [];
    if (requestedIds.length) { sql += " AND id IN (" + requestedIds.map(() => "?").join(",") + ")"; args.push(...requestedIds); }
    if (category) { sql += " AND category=?"; args.push(category); }
    if (query) {
      sql += " AND (title LIKE ? OR brand LIKE ? OR sku LIKE ? OR oe_reference LIKE ? OR make LIKE ? OR model LIKE ?)";
      const term = "%" + query.replace(/[\\%_]/g, c => "\\" + c) + "%";
      args.push(term, term, term, term, term, term);
    }
    if (make) { sql += " AND lower(make)=lower(?)"; args.push(make); }
    if (model) { sql += " AND lower(model)=lower(?)"; args.push(model); }
    if (year !== null) { sql += " AND year_from IS NOT NULL AND year_to IS NOT NULL AND year_from<=? AND year_to>=?"; args.push(year, year); }
    if (engine) { sql += " AND lower(engine_code)=lower(?)"; args.push(engine); }
    if (oe) { sql += " AND upper(replace(replace(oe_reference,' ',''),'-',''))=upper(replace(replace(?,' ',''),'-',''))"; args.push(oe); }
    sql += " ORDER BY created_at DESC LIMIT ?";
    args.push(limit);
    const result = await env.DB.prepare(sql).bind(...args).all();
    const products = (result.results || []).map(row => {
      let images = [];
      try { images = JSON.parse(row.images_json || "[]"); } catch { images = []; }
      return { ...row, images: Array.isArray(images) ? images.filter(x => typeof x === "string" && /^https:\/\//i.test(x)).slice(0, 8) : [] };
    });
    return json({ ok: true, products, fitment: (make || model || year !== null || engine || oe) ? "seller_supplied_match_unverified" : null });
  } catch {
    return json({ ok: false, error: "Could not load native store products. Check the Cloudflare D1 binding." }, 500);
  }
}
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Store database is unavailable." }, 503);
  try {
    await ensureStore(env);
    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid product details." }, 400); }
    if (body.adminAction) {
      if (!isAdmin(request, env)) return json({ ok: false, error: "Unauthorized." }, 401);
      const action = body.adminAction;
      if (!["approve", "reject"].includes(action) || !/^[a-f0-9-]{36}$/i.test(String(body.productId || ""))) return json({ ok: false, error: "Invalid moderation action." }, 400);
      const status = action === "approve" ? "active" : "removed";
      const result = await env.DB.prepare("UPDATE store_products SET status=?,updated_at=datetime('now') WHERE id=? AND status='draft'").bind(status, body.productId).run();
      if (!result.meta?.changes) return json({ ok: false, error: "Pending product not found." }, 404);
      return json({ ok: true, id: body.productId, status });
    }
    const user = await currentUser(request, env);
    if (!user) return json({ ok: false, error: "Sign in to manage products." }, 401);
    if (body.sellerAction) {
      if (!["private", "dealer"].includes(user.account_type)) return json({ ok: false, error: "A seller or dealer account is required." }, 403);
      const action = body.sellerAction, productId = String(body.productId || "");
      if (!["pause", "resume", "withdraw"].includes(action) || !/^[a-f0-9-]{36}$/i.test(productId)) return json({ ok: false, error: "Invalid product action." }, 400);
      const transitions = { pause: { from: ["active"], to: "paused" }, resume: { from: ["paused"], to: "active" }, withdraw: { from: ["draft", "active", "paused"], to: "removed" } };
      const transition = transitions[action];
      const result = await env.DB.prepare("UPDATE store_products SET status=?,updated_at=datetime('now') WHERE id=? AND seller_id=? AND status IN (" + transition.from.map(() => "?").join(",") + ")")
        .bind(transition.to, productId, user.id, ...transition.from).run();
      if (!result.meta?.changes) return json({ ok: false, error: "Product not found or its status no longer allows this action." }, 409);
      return json({ ok: true, id: productId, status: transition.to });
    }
    if (!["private", "dealer"].includes(user.account_type)) return json({ ok: false, error: "A seller or dealer account is required." }, 403);
    const title = clean(body.title, 160), description = clean(body.description, 5000);
    const category = clean(body.category, 80), brand = clean(body.brand, 100);
    const sku = clean(body.sku, 80), oe = clean(body.oeReference, 100);
    const make = clean(body.make, 60), model = clean(body.model, 60), engine = clean(body.engineCode, 60);
    const price = Number(body.price), stock = Number(body.stock);
    const yearFrom = body.yearFrom ? Number(body.yearFrom) : null, yearTo = body.yearTo ? Number(body.yearTo) : null;
    const image = clean(body.imageUrl, 500);
    if (title.length < 3 || !["Diagnostics", "Mechanic tools", "Spare parts", "Accessories"].includes(category)) return json({ ok: false, error: "Enter a product title and a valid category." }, 400);
    if (!Number.isFinite(price) || price <= 0 || price > 1000000 || !Number.isInteger(stock) || stock < 0 || stock > 100000) return json({ ok: false, error: "Enter a valid EUR price and stock quantity." }, 400);
    if (yearFrom && (!Number.isInteger(yearFrom) || yearFrom < 1950 || yearFrom > 2100)) return json({ ok: false, error: "Invalid first model year." }, 400);
    if (yearTo && (!Number.isInteger(yearTo) || yearTo < 1950 || yearTo > 2100 || (yearFrom && yearTo < yearFrom))) return json({ ok: false, error: "Invalid last model year." }, 400);
    if (image && !/^https:\/\//i.test(image)) return json({ ok: false, error: "Product image must use HTTPS." }, 400);
    const id = crypto.randomUUID();
    await env.DB.prepare("INSERT INTO store_products(id,seller_id,title,description,category,brand,sku,oe_reference,make,model,year_from,year_to,engine_code,price_cents,currency,stock_quantity,images_json,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'EUR',?,?,'draft')")
      .bind(id, user.id, title, description, category, brand, sku, oe, make, model, yearFrom, yearTo, engine, Math.round(price * 100), stock, JSON.stringify(image ? [image] : [])).run();
    return json({ ok: true, id, status: "pending_review", message: "Product submitted. It will appear in the store after moderation approval." }, 201);
  } catch {
    return json({ ok: false, error: "Could not publish product. Please try again." }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Store database is unavailable." }, 503);
  try {
    await ensureStore(env);
    const user = await currentUser(request, env);
    if (!user) return json({ ok: false, error: "Sign in to edit products." }, 401);
    if (!["private", "dealer"].includes(user.account_type)) return json({ ok: false, error: "A seller or dealer account is required." }, 403);
    const url = new URL(request.url);
    const id = clean(url.searchParams.get("id"), 64);
    if (!/^[a-f0-9-]{36}$/i.test(id)) return json({ ok: false, error: "Invalid product ID." }, 400);
    const existing = await env.DB.prepare("SELECT id,status FROM store_products WHERE id=? AND seller_id=?").bind(id, user.id).first();
    if (!existing || existing.status === "removed") return json({ ok: false, error: "Product not found." }, 404);
    let body;
    try { body = await request.json(); } catch { return json({ ok: false, error: "Invalid product details." }, 400); }
    const title=clean(body.title,160),description=clean(body.description,5000),category=clean(body.category,80),brand=clean(body.brand,100),sku=clean(body.sku,80),oe=clean(body.oeReference,100),make=clean(body.make,60),model=clean(body.model,60),engine=clean(body.engineCode,60);
    const price=Number(body.price),stock=Number(body.stock),yearFrom=body.yearFrom?Number(body.yearFrom):null,yearTo=body.yearTo?Number(body.yearTo):null,image=clean(body.imageUrl,500);
    if(title.length<3||!["Diagnostics","Mechanic tools","Spare parts","Accessories"].includes(category))return json({ok:false,error:"Enter a product title and valid category."},400);
    if(!Number.isFinite(price)||price<=0||price>1000000||!Number.isInteger(stock)||stock<0||stock>100000)return json({ok:false,error:"Enter a valid EUR price and stock quantity."},400);
    if(yearFrom&&(!Number.isInteger(yearFrom)||yearFrom<1950||yearFrom>2100))return json({ok:false,error:"Invalid first model year."},400);
    if(yearTo&&(!Number.isInteger(yearTo)||yearTo<1950||yearTo>2100||(yearFrom&&yearTo<yearFrom)))return json({ok:false,error:"Invalid last model year."},400);
    if(image&&!/^https:\/\//i.test(image))return json({ok:false,error:"Product image must use HTTPS."},400);
    await env.DB.prepare("UPDATE store_products SET title=?,description=?,category=?,brand=?,sku=?,oe_reference=?,make=?,model=?,year_from=?,year_to=?,engine_code=?,price_cents=?,stock_quantity=?,images_json=?,status='draft',updated_at=datetime('now') WHERE id=? AND seller_id=?")
      .bind(title,description,category,brand,sku,oe,make,model,yearFrom,yearTo,engine,Math.round(price*100),stock,JSON.stringify(image?[image]:[]),id,user.id).run();
    return json({ok:true,id,status:"pending_review",message:"Changes saved and sent for moderation again."});
  } catch { return json({ok:false,error:"Could not update product. Please try again."},500); }
}
