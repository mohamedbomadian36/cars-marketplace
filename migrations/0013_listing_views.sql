CREATE TABLE IF NOT EXISTS listing_views (
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  viewer_hash TEXT NOT NULL,
  view_day TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (listing_id, viewer_hash, view_day)
);
CREATE INDEX IF NOT EXISTS idx_listing_views_listing ON listing_views(listing_id, created_at DESC);
