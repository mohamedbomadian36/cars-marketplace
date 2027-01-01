import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const source = fs.readFileSync("affiliate-products.js", "utf8");
const sandbox = { window: {} };
vm.runInNewContext(source, sandbox, { timeout: 1000 });
const products = sandbox.window.MECANO_AFFILIATE_PRODUCTS;

assert.ok(Array.isArray(products), "MECANO_AFFILIATE_PRODUCTS must be an array");

const categories = new Set(["diagnostics", "tools", "parts", "accessories"]);
const ids = new Set();

for (const [index, product] of products.entries()) {
  const prefix = `Product at index ${index}`;
  assert.ok(product && typeof product === "object", `${prefix} must be an object`);
  assert.ok(typeof product.id === "string" && product.id.trim(), `${prefix}: id is required`);
  assert.ok(!ids.has(product.id), `${prefix}: duplicate id ${product.id}`);
  ids.add(product.id);

  assert.ok(categories.has(product.category), `${prefix}: invalid category`);
  assert.ok(typeof product.title === "string" && product.title.trim(), `${prefix}: exact title is required`);
  assert.ok(typeof product.brand === "string" && product.brand.trim(), `${prefix}: brand is required`);
  assert.equal(product.verified, true, `${prefix}: only verified products belong in the public data file`);

  for (const field of ["image", "productUrl"]) {
    let url;
    try { url = new URL(product[field]); } catch { assert.fail(`${prefix}: valid ${field} URL is required`); }
    assert.equal(url.protocol, "https:", `${prefix}: ${field} must use HTTPS`);
  }

  const productUrl = new URL(product.productUrl);
  assert.ok(["amazon.nl", "www.amazon.nl"].includes(productUrl.hostname), `${prefix}: product link must target Amazon.nl`);
  const asinFromUrl = productUrl.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:\/|$)/i)?.[1];
  assert.ok(asinFromUrl, `${prefix}: Amazon URL must contain a 10-character ASIN`);
  assert.equal(product.asin, asinFromUrl, `${prefix}: explicit ASIN must match the Amazon URL`);
  assert.equal(productUrl.searchParams.get("tag"), "mecanocarseu-21", `${prefix}: Amazon.nl affiliate tag is missing or incorrect`);

  if (product.price !== undefined) {
    assert.ok(typeof product.price === "string" && product.price.trim(), `${prefix}: price must be a non-empty display string`);
    assert.match(product.priceVerifiedAt || "", /^20\d{2}-\d{2}-\d{2}$/, `${prefix}: priceVerifiedAt date is required`);
  }
  if (product.availability !== undefined) {
    assert.ok(typeof product.availability === "string" && product.availability.trim(), `${prefix}: availability must be text`);
    assert.match(product.availabilityVerifiedAt || "", /^20\d{2}-\d{2}-\d{2}$/, `${prefix}: availabilityVerifiedAt date is required`);
  }
  if (product.rating !== undefined) {
    assert.ok(Number.isFinite(product.rating) && product.rating >= 0 && product.rating <= 5, `${prefix}: rating must be between 0 and 5`);
    assert.ok(Number.isInteger(product.reviewCount) && product.reviewCount > 0, `${prefix}: a positive reviewCount is required with a rating`);
  }
}
const html = fs.readFileSync("products.html", "utf8");
const renderer = fs.readFileSync("products.js", "utf8");
for (const controlId of ["productSearch", "productCategoryFilter", "clearProductFilters"]) {
  assert.ok(html.includes(`id="${controlId}"`), `Catalogue control ${controlId} must exist in products.html`);
}
assert.ok(renderer.includes('addEventListener("input", renderCatalogue)'), "Search input must update the catalogue");
assert.ok(renderer.includes('addEventListener("change", renderCatalogue)'), "Category filter must update the catalogue");
assert.ok(renderer.includes("No matching verified products"), "Empty search results must be explained");
console.log(`Catalogue checks passed: ${products.length} verified products; search and category filters are present.`);
