-- Private ownership records for seller-uploaded product photos in R2.
CREATE TABLE IF NOT EXISTS marketplace_product_images (
  object_key TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK(content_type IN ('image/jpeg','image/png','image/webp')),
  created_at TEXT NOT NULL DEFAULT(datetime('now')),
  used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_marketplace_product_images_seller
  ON marketplace_product_images(seller_id,created_at DESC);
