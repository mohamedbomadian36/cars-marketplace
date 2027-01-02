import fs from 'node:fs'; let p=0,f=0; const ok=(c,n)=>{c?p++:(f++,console.log('FAIL',n))};
const d=JSON.parse(fs.readFileSync('catalogue/products.json'));
ok(d.total_entries===1989&&d.entries.length===1989,'1989 entries');
ok(d.entries.every(e=>!e.price&&!e.rating&&!e.stock&&!e.image),'no fake price/rating/stock');
const ph=d.entries.filter(e=>e.image_url); ok(ph.length===1989&&ph.every(e=>e.image_source.includes('commons.wikimedia.org')&&e.image_licence&&e.image_attribution),'licensed Wikimedia photos with attribution');
ok(ph.filter(e=>e.image_kind==='type').length>=900,'type photos labelled not exact model');
ok(d.entries.every(e=>e.affiliate_url.includes('tag=mecanocarseu-21')),'affiliate tag all');
ok(d.entries.filter(e=>e.asin).length===17,'17 ASIN');
const autel45=d.entries.filter(e=>e.brand_or_topic==='Autel'); ok(autel45.length===45&&autel45.every(e=>e.affiliate_url.startsWith('https://www.amazon.nl/')&&e.affiliate_url.includes('tag=mecanocarseu-21')),'45 Autel Amazon affiliate links');
const api=fs.readFileSync('functions/api/[[path]].js','utf8');
for(const s of ['favourites','saved_searches','listing_views','moderation','messages']) ok(api.includes(s),s);
const orders=fs.readFileSync('functions/api/marketplace/orders.js','utf8');
ok(orders.includes('pay_on_arrangement')&&!orders.toLowerCase().includes('stripe'),'payments disabled');
ok(fs.readFileSync('wrangler.toml','utf8').includes('onboarding@resend.dev'),'owner-only OTP documented');
const cat=['catalogue.html','catalogue-obd2.html','catalogue-tools.html','catalogue-spare-parts.html','catalogue-accessories.html'].map(f=>fs.readFileSync(f,'utf8')).join('');
ok((cat.match(/Type photo — not exact model/g)||[]).length>=900&&(cat.match(/Genuine photo/g)||[]).length>=12&&cat.includes('CC BY 3.0')&&cat.toLowerCase().includes('public domain'),'genuine photos labelled in all category pages');
ok((cat.match(/Related type photo — not exact product\/model/g)||[]).length>=1003,'related photos labelled');
ok(!cat.includes('Illustration — not the actual product · Photo on Amazon'),'no illustration cards remain');
ok(cat.includes('id="ill-brake"'),'original SVG sprite retained');
ok(!/images-amazon|m\.media-amazon|ssl-images-amazon/.test(cat),'no copied Amazon images');


const autelAudit=d.entries.filter(e=>e.brand_or_topic==='Autel');
ok(autelAudit.length===45,'autel 45');
ok(new Set(autelAudit.map(e=>e.affiliate_url)).size===45,'autel unique urls, 0 duplicates');
ok(autelAudit.every(e=>e.affiliate_url.includes('tag=mecanocarseu-21')),'autel tag 45/45');
ok(autelAudit.every(e=>e.model&&e.reference&&e.description&&!e.price&&e.image_kind==='type'),'autel model/ref/desc, no price, type photo');
console.log(`test-audit ${p}/${p+f}`); if(f)process.exit(1);
