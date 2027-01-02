import fs from 'node:fs';
let pass=0,fail=0; const ok=(c,m)=>{c?pass++:(fail++,console.log('FAIL',m))};
const pages=['index.html','listings.html','marketplace.html','marketplace-products.html','sell.html','services.html','vehicle-report.html','account.html','autel-vs-launch.html','catalogue.html'];
for(const p of pages){const s=fs.readFileSync(p,'utf8');
 ok(/<html lang=/.test(s),p+' lang'); ok(s.includes('class="skip-link" href="#main"'),p+' skip link');
 ok(/<main id="main" tabindex="-1"/.test(s),p+' main landmark'); ok(s.includes('aria-label="Primary"'),p+' nav label');
 ok((s.match(/<h1[\s>]/g)||[]).length===1,p+' single h1');
 ok(!/<img(?![^>]*\balt=)/.test(s),p+' img alt');}
const css=fs.readFileSync('marketplace.css','utf8');
ok(css.includes('.skip-link:focus'),'skip link visible on focus');
ok(css.includes(':focus-visible'),'focus-visible styles');
ok(css.includes('prefers-reduced-motion'),'reduced motion');
const gen=fs.readFileSync('catalogue/build-pages.py','utf8');
ok(gen.includes('skip-link')&&gen.includes('id="main"'),'catalogue generator keeps a11y');
console.log(`accessibility ${pass}/${pass+fail}`); if(fail)process.exit(1);
