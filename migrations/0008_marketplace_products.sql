-- Native automotive marketplace inventory. Products remain pending until moderated.
CREATE TABLE IF NOT EXISTS marketplace_products (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK(category IN ('parts','tyres_wheels','diagnostics_electronics','tools_equipment','accessories')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  part_number TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL CHECK(condition IN ('new','used','refurbished','remanufactured','for_parts')),
  price_cents INTEGER NOT NULL CHECK(price_cents > 0),
  currency TEXT NOT NULL DEFAULT 'EUR' CHECK(currency = 'EUR'),
  stock INTEGER NOT NULL DEFAULT 1 CHECK(stock >= 0),
  make TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  year_from INTEGER,
  year_to INTEGER,
  engine_code TEXT NOT NULL DEFAULT '',
  oe_reference TEXT NOT NULL DEFAULT '',
  fitment_status TEXT NOT NULL DEFAULT 'seller_supplied_unverified' CHECK(fitment_status IN ('seller_supplied_unverified','provider_verified')),
  image_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','paused','rejected','removed','sold_out')),
  created_at TEXT NOT NULL DEFAULT(datetime('now')),
  updated_at TEXT NOT NULL DEFAULT(datetime('now')),
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_marketplace_products_public ON marketplace_products(status,category,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_products_seller ON marketplace_products(seller_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_products_part_number ON marketplace_products(part_number);
