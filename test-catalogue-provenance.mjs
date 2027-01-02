import fs from 'node:fs';
import assert from 'node:assert/strict';

const data = JSON.parse(fs.readFileSync('catalogue/products.json', 'utf8'));
const entries = data.entries;
assert.ok(Array.isArray(entries), 'catalogue entries must be an array');
assert.equal(data.total_entries, entries.length, 'declared total must match actual entries');

const countsByType = entries.reduce((out, item) => {
  out[item.type] = (out[item.type] || 0) + 1;
  return out;
}, {});
assert.deepEqual(countsByType, data.counts_by_type, 'type counts must match actual entries');

const countsByCategory = entries.reduce((out, item) => {
  out[item.category] = (out[item.category] || 0) + 1;
  return out;
}, {});
assert.deepEqual(countsByCategory, data.counts_by_category, 'category counts must match actual entries');

for (const item of entries) {
  if (item.image_url) {
    assert.ok(item.image_source, `image source missing for ${item.id}`);
    assert.ok(item.image_licence, `image licence missing for ${item.id}`);
    assert.ok(item.image_attribution, `image attribution missing for ${item.id}`);
    assert.notEqual(item.image_kind, 'placeholder', `placeholder must not have a real image URL: ${item.id}`);
  }
  if (item.type === 'product' && item.asin) {
    assert.match(item.asin, /^[A-Z0-9]{10}$/, `invalid ASIN format for ${item.id}`);
    assert.ok(item.affiliate_url.includes(`/dp/${item.asin}`), `product URL/ASIN mismatch for ${item.id}`);
    assert.ok(item.affiliate_url.includes(`tag=${data.tracking_id}`), `affiliate tag missing for ${item.id}`);
    if (item.verified !== true) {
      assert.equal(item.price ?? null, null, `unverified price must stay empty for ${item.id}`);
      assert.equal(item.rating ?? null, null, `unverified rating must stay empty for ${item.id}`);
      assert.equal(item.stock ?? null, null, `unverified stock must stay empty for ${item.id}`);
    } else {
      assert.ok(item.verified_at || item.verification_date, `verified ASIN needs a verification date: ${item.id}`);
    }
  }
}

const autel = entries.filter(item =>
  String(item.brand_or_topic || '').toLowerCase() === 'autel' ||
  String(item.id || '').startsWith('autel-')
);
const autelImageUrls = autel.map(item => item.image_url).filter(Boolean);
assert.equal(new Set(autelImageUrls).size, autelImageUrls.length, 'Autel photos must not be reused across entries');
for (const item of autel) {
  if (item.image_url) {
    assert.ok(item.image_source && item.image_licence && item.image_attribution,
      `Autel image must have exact source/licence/attribution: ${item.id}`);
    assert.notEqual(item.image_kind, 'placeholder', `Autel placeholder cannot masquerade as a product photo: ${item.id}`);
  }
}

console.log(`test-catalogue-provenance passed: ${entries.length} entries, ${autel.length} Autel entries, ${entries.filter(x => x.image_url).length} licensed-image records checked`);
