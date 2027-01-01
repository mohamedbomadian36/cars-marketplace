import fs from "node:fs";
import assert from "node:assert/strict";

const data = JSON.parse(fs.readFileSync("catalogue/products.json", "utf8"));
const html = fs.readFileSync("catalogue.html", "utf8");
const page = fs.readFileSync("catalogue.js", "utf8");
const api = fs.readFileSync("functions/api/catalogue.js", "utf8");

assert.equal(data.total_entries, 1942);
assert.equal(data.entries.length, 1942);
assert.deepEqual(data.counts_by_type, { product: 17, search: 1925 });
assert.deepEqual(data.counts_by_category, {
  "OBD2 Diagnostics": 244,
  "Mechanic Tools": 562,
  "Spare Parts": 692,
  "Car Accessories": 444
});

const ids = new Set();
const categories = new Set(Object.keys(data.counts_by_category));
for (const entry of data.entries) {
  assert.ok(entry.id && !ids.has(entry.id), "Entry IDs must be present and unique");
  ids.add(entry.id);
  assert.ok(categories.has(entry.category), "Every entry must use a known category");
  const url = new URL(entry.affiliate_url);
  assert.equal(url.protocol, "https:");
  assert.equal(url.hostname, "www.amazon.nl");
  assert.equal(url.searchParams.get("tag"), "mecanocarseu-21");
  if (entry.type === "product") {
    assert.match(entry.asin, /^[A-Z0-9]{10}$/);
    assert.equal(entry.verified, false, "Seed ASINs remain unverified until checked");
    assert.equal(entry.price, null, "Do not invent prices");
  } else {
    assert.equal(entry.type, "search");
    assert.equal(entry.asin, null);
  }
}

assert.ok(html.includes('src="catalogue.js"'));
assert.ok(html.includes('href="catalogue.css"'));
assert.ok(page.includes('catalogue/products.json'));
assert.ok(page.includes("ASIN candidate • not yet verified"));
assert.ok(page.includes("Live Amazon search results"));
assert.ok(html.includes('id="catalogueApiStatus"'));
assert.ok(page.includes("Official Amazon product details are unavailable"));
assert.ok(page.includes("asins.slice(0, 10)"));
assert.ok(page.includes("if (!response.ok)"));
assert.ok(api.includes("AMAZON_CREATORS_CLIENT_SECRET"));
assert.ok(api.includes('AMAZON_CREATORS_MOBILE_APPROVED !== "true"'));
assert.ok(api.includes('"cache-control": "no-store"'));
assert.ok(api.includes("Product prices and availability are accurate as of the date/time indicated"));
assert.ok(page.includes("fetchedAt || \"retrieval time\""));
assert.ok(api.includes('"images.primary.large"'));

console.log("Catalogue tests passed: 1,942 entries (17 ASIN candidates, 1,925 Amazon searches), affiliate tags, categories, and image/API safety gates.");
