import fs from "node:fs";
import assert from "node:assert/strict";

const migration = fs.readFileSync("migrations/0005_native_store.sql", "utf8");
const productsApi = fs.readFileSync("functions/api/store/products.js", "utf8");
const checkoutApi = fs.readFileSync("functions/api/checkout/session.js", "utf8");
const storePage = fs.readFileSync("store.html", "utf8");
const storeJs = fs.readFileSync("store.js", "utf8");
const cartPage = fs.readFileSync("cart.html", "utf8");
const cartJs = fs.readFileSync("cart.js", "utf8");

for (const table of ["store_products", "store_orders", "store_order_items", "store_payment_events"]) {
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table), "Missing " + table);
}
assert.ok(migration.includes("UNIQUE(provider, provider_event_id)"), "Payment webhook events must be idempotent");
assert.ok(migration.includes("idempotency_key TEXT NOT NULL UNIQUE"), "Orders require idempotency keys");
assert.ok(migration.includes("price_cents INTEGER NOT NULL CHECK(price_cents > 0)"), "Prices must be integer cents");
assert.ok(migration.includes("CHECK(currency = 'EUR')"), "Currency must be explicit");
assert.ok(productsApi.includes("WHERE status='active' AND stock_quantity>0"), "Only active in-stock products may be public");
assert.ok(productsApi.includes('"cache-control": "no-store"'), "Product data should not be cached");
assert.ok(checkoutApi.includes('env.MARKETPLACE_PAYMENTS_ENABLED !== "true"'), "Payments must fail closed");
assert.ok(checkoutApi.includes("No payment was taken"), "Disabled checkout must explain no charge occurred");
assert.ok(storePage.includes('id="storeGrid"') && storePage.includes('href="cart.html"'));
assert.ok(storeJs.includes("mecanocars-native-cart-v1"));
assert.ok(productsApi.includes("vin_decoder_unavailable"), "VIN must never return fabricated decoded vehicle data");
assert.ok(productsApi.includes("seller_supplied_match_unverified"), "Vehicle fitment matches must be labelled unverified");
assert.ok(productsApi.includes("lower(engine_code)=lower(?)"), "Engine-code filtering must be exact");
assert.ok(productsApi.includes("year_from<=? AND year_to>=?"), "Year filtering must respect the seller-supplied range");
assert.ok(productsApi.includes("upper(replace(replace(oe_reference"), "OE reference filtering must normalize spaces and hyphens");
assert.ok(storePage.includes("id=\"fitVin\"") && storePage.includes("id=\"fitOe\""), "Fitment search must expose VIN and OE fields");
assert.ok(productsApi.includes("WHERE status='draft' ORDER BY created_at ASC"), "Admin queue must show pending products only");
assert.ok(productsApi.includes("body.adminAction"), "Product moderation actions must be supported");
assert.ok(productsApi.includes('url.searchParams.get("mine") === "1"'), "Seller inventory endpoint must be available");
assert.ok(productsApi.includes("export async function onRequestPut"), "Seller product editing must be supported");
assert.ok(productsApi.includes("WHERE id=? AND seller_id=?"), "Seller edits must be restricted to the product owner");
assert.ok(productsApi.includes("status='draft',updated_at=datetime('now')"), "Edited products must return to moderation");
assert.ok(fs.readFileSync("account.html", "utf8").includes('id="myStoreProducts"'), "Seller account must show store products");
assert.ok(fs.readFileSync("account.js", "utf8").includes("method:'PUT'"), "Seller account must submit product edits");
assert.ok(productsApi.includes('status: "pending_review"'), "Seller submission must wait for moderation");
assert.ok(fs.readFileSync("store-admin.html", "utf8").includes("RESTRICTED ADMIN TOOL"), "Moderation page must be clearly restricted");
assert.ok(!fs.readFileSync("store-admin.js", "utf8").includes("localStorage"), "Admin token must not be persisted in browser storage");
assert.ok(cartPage.includes('id="checkoutButton"'));
assert.ok(cartJs.includes("/api/checkout/session"));
assert.ok(cartJs.includes("ids:ids.join(\",\")"), "Cart must request its exact product IDs");
assert.ok(cartJs.includes("Math.min(stock,Number.isFinite(requested)"), "Cart quantity must be clamped to live stock");
assert.ok(cartJs.includes("if(corrected)save(cart)"), "Corrected stock quantities must persist");
assert.ok(!cartJs.includes("window.location.href = 'https://"), "Cart must not redirect to an external seller");
console.log("Native store tests passed: product visibility, integer EUR pricing, order idempotency, webhook deduplication, and disabled-payment safety gate.");

assert.ok(productsApi.includes("body.sellerAction"), "Seller pause, resume and withdraw actions must be supported");
assert.ok(productsApi.includes("seller_id=? AND status IN"), "Seller product actions must enforce ownership and valid status transitions");
assert.ok(fs.readFileSync("account.js", "utf8").includes("Pause listing"), "Seller inventory must expose product pause controls");
