-- Listing abuse reports. Existing reports are created automatically by the API.
CREATE TABLE IF NOT EXISTS listing_reports (
 id TEXT PRIMARY KEY,
 listing_id TEXT NOT NULL REFERENCES listings(id),
 reporter_id TEXT NOT NULL REFERENCES users(id),
 reason TEXT NOT NULL,
 details TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','dismissed')),
 created_at TEXT NOT NULL DEFAULT(datetime('now')),
 UNIQUE(listing_id,reporter_id)
);
CREATE INDEX IF NOT EXISTS idx_listing_reports_status ON listing_reports(status,created_at);
