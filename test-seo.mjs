import fs from 'node:fs';let n=0,f=0;const ok=(c,m)=>{n++;if(!c){f++;console.log('FAIL',m)}};
for(const p of ['index.html','listings.html','catalogue.html','marketplace.html','marketplace-products.html','vehicle-report.html','services.html','sell.html','autel-vs-launch.html']){const s=fs.readFileSync(p,'utf8');ok(/rel="canonical"/.test(s),p+' canonical');ok(/name="description"/.test(s),p+' description');ok(/name="viewport"/.test(s),p+' viewport')}
for(const p of ['account.html','admin.html','admin-catalogue-audit.html']){ok(/noindex/.test(fs.readFileSync(p,'utf8')),p+' noindex')}
const sm=fs.readFileSync('sitemap.xml','utf8');ok(!/account|admin/.test(sm),'sitemap no private');ok(/autel-vs-launch/.test(sm),'sitemap autel');
console.log(`seo ${n-f}/${n}`);process.exit(f?1:0)
