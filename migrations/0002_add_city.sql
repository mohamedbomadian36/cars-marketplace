-- Add the city-level location used by the European marketplace search and map.
ALTER TABLE listings ADD COLUMN city TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_listings_city_country ON listings(country, city);
