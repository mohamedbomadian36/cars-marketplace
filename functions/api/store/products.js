const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
});

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "Store database is unavailable." }, 503);
  const url = new URL(request.url);
  const category = (url.searchParams.get("category") || "").trim().slice(0, 80);
  const query = (url.searchParams.get("q") || "").trim().slice(0, 100);
  const limit = Math.min(60, Math.max(1, Number(url.searchParams.get("limit")) || 24));
  try {
    let sql = "SELECT id,title,description,category,brand,sku,oe_reference,make,model,year_from,year_to,engine_code,price_cents,currency,stock_quantity,images_json,created_at FROM store_products WHERE status='active' AND stock_quantity>0";
    const args = [];
    if (category) { sql += " AND category=?"; args.push(category); }
    if (query) {
      sql += " AND (title LIKE ? OR brand LIKE ? OR sku LIKE ? OR oe_reference LIKE ? OR make LIKE ? OR model LIKE ?)";
      const term = "%" + query.replace(/[\\%_]/g, c => "\\" + c) + "%";
      args.push(term, term, term, term, term, term);
    }
    sql += " ORDER BY created_at DESC LIMIT ?";
    args.push(limit);
    const result = await env.DB.prepare(sql).bind(...args).all();
    const products = (result.results || []).map(row => {
      let images = [];
      try { images = JSON.parse(row.images_json || "[]"); } catch { images = []; }
      return { ...row, images: Array.isArray(images) ? images.filter(x => typeof x === "string" && /^https:\/\//i.test(x)).slice(0, 8) : [] };
    });
    return json({ ok: true, products });
  } catch {
    return json({ ok: false, error: "Could not load native store products." }, 500);
  }
}
