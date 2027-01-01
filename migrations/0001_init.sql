PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS listings (
 id TEXT PRIMARY KEY, make TEXT NOT NULL, model TEXT NOT NULL,
 year INTEGER NOT NULL, price REAL NOT NULL CHECK(price>0),
 km INTEGER NOT NULL CHECK(km>=0), country TEXT NOT NULL CHECK(country IN ('AL','AD','AT','BY','BE','BA','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IS','IE','IT','LV','LI','LT','LU','MT','MD','MC','ME','NL','MK','NO','PL','PT','RO','SM','RS','SK','SI','ES','SE','CH','UA','GB','VA')),
 fuel TEXT NOT NULL, gear TEXT NOT NULL, vin TEXT, description TEXT NOT NULL DEFAULT '',
 seller_name TEXT NOT NULL, seller_type TEXT NOT NULL CHECK(seller_type IN ('private','dealer')),
 seller_email TEXT NOT NULL, photos_json TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','sold')),
 ip_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT(datetime('now')), reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_listings_public ON listings(status,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_listings_filters ON listings(country,make,model,fuel,price);
CREATE INDEX IF NOT EXISTS idx_listings_rate_limit ON listings(ip_hash,created_at);
