-- Native MecanoCars product marketplace foundation.
-- No card data is stored here. Payment provider tokens/IDs are stored only after
-- a provider is approved and configured; raw card details must never enter D1.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS store_products (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 3 AND 160),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 5000),
  category TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  sku TEXT NOT NULL DEFAULT '',
  oe_reference TEXT NOT NULL DEFAULT '',
  make TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  year_from INTEGER,
  year_to INTEGER,
  engine_code TEXT NOT NULL DEFAULT '',
  price_cents INTEGER NOT NULL CHECK(price_cents > 0),
  currency TEXT NOT NULL DEFAULT 'EUR' CHECK(currency = 'EUR'),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK(stock_quantity >= 0),
  images_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','paused','removed')),
  created_at TEXT NOT NULL DEFAULT(datetime('now')),
  updated_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_store_products_public
  ON store_products(status, category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_products_seller
  ON store_products(seller_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_products_fitment
  ON store_products(make, model, year_from, year_to, engine_code);

CREATE TABLE IF NOT EXISTS store_orders (
  id TEXT PRIMARY KEY,
  buyer_id TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EUR' CHECK(currency = 'EUR'),
  subtotal_cents INTEGER NOT NULL CHECK(subtotal_cents >= 0),
  shipping_cents INTEGER NOT NULL DEFAULT 0 CHECK(shipping_cents >= 0),
  total_cents INTEGER NOT NULL CHECK(total_cents >= 0),
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK(status IN ('pending_payment','payment_processing','paid','fulfilment','shipped','completed','cancelled','refunded')),
  payment_status TEXT NOT NULL DEFAULT 'not_started'
    CHECK(payment_status IN ('not_started','requires_action','processing','succeeded','failed','cancelled','refunded')),
  payment_provider TEXT NOT NULL DEFAULT '',
  provider_session_id TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL UNIQUE,
  shipping_address_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT(datetime('now')),
  updated_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_store_orders_buyer
  ON store_orders(buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_orders_status
  ON store_orders(status, payment_status, created_at DESC);

CREATE TABLE IF NOT EXISTS store_order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES store_orders(id),
  product_id TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  title_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 50),
  unit_price_cents INTEGER NOT NULL CHECK(unit_price_cents > 0),
  line_total_cents INTEGER NOT NULL CHECK(line_total_cents > 0),
  created_at TEXT NOT NULL DEFAULT(datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_store_order_items_order
  ON store_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_store_order_items_seller
  ON store_order_items(seller_id, created_at DESC);

CREATE TABLE IF NOT EXISTS store_payment_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL,
  order_id TEXT NOT NULL REFERENCES store_orders(id),
  event_type TEXT NOT NULL,
  payload_digest TEXT NOT NULL,
  processed_at TEXT NOT NULL DEFAULT(datetime('now')),
  UNIQUE(provider, provider_event_id)
);
CREATE INDEX IF NOT EXISTS idx_store_payment_events_order
  ON store_payment_events(order_id, processed_at DESC);
