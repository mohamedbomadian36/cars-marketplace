import assert from 'node:assert';
import { onRequestGet, onRequestPost } from './functions/api/marketplace/products.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
// Minimal D1 mock: schema no-op, session lookup, insert/update/select by SQL shape
const rows=[]; let user={id:'u1',account_type:'dealer'};
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const db={prepare(sql){let args=[];const st={bind(...a){args=a;return st;},
 async run(){ if(sql.startsWith('INSERT INTO marketplace_products')){rows.push({id:args[0],seller_id:args[1],category:args[2],title:args[3],description:args[4],brand:args[5],part_number:args[6],condition:args[7],price_cents:args[8],currency:'EUR',stock:args[9],make:args[10],model:args[11],year_from:args[12],year_to:args[13],engine_code:args[14],oe_reference:args[15],image_url:args[16],status:'pending',fitment_status:'seller_supplied_unverified',created_at:'2027-01-01'});return{meta:{changes:1}};}
  if(sql.startsWith('UPDATE marketplace_products')){const r=rows.find(x=>x.id===args[1]); if(!r)return{meta:{changes:0}}; const from=sql.includes('seller_id')?args.slice(3):['pending']; if(sql.includes('seller_id')&&r.seller_id!==args[2])return{meta:{changes:0}}; if(!from.includes(r.status))return{meta:{changes:0}}; r.status=args[0]; return{meta:{changes:1}};}
  return{meta:{changes:0}};},
 async first(){ return sql.includes('FROM sessions')?user:null;},
 async all(){ let out=rows; if(sql.includes("status='pending'"))out=out.filter(r=>r.status==='pending'); else if(sql.includes('seller_id=?'))out=out.filter(r=>r.seller_id===args[0]); else out=out.filter(r=>r.status==='active'&&r.stock>0); return{results:out};}};
 return st;}, async batch(){return[];}};
const env={DB:db,ADMIN_TOKEN:'test-admin-token'};
const req=(method,url,body,headers={})=>new Request(url,{method,headers:{'content-type':'application/json',cookie:'mc_session=tok',...headers},body:body?JSON.stringify(body):undefined});
let r=await onRequestGet({request:req('GET','https://x/api/marketplace/products'),env}); ok(r.status===200,'public list 200');
r=await onRequestPost({request:req('POST','https://x/api/marketplace/products',{category:'parts',title:'Bosch alternator',condition:'used',priceCents:7500,stock:1}),env});
let d=await r.json(); ok(r.status===201&&d.status==='pending','seller submit pending'); const id=d.id;
r=await onRequestGet({request:req('GET','https://x/api/marketplace/products'),env}); d=await r.json(); ok(d.products.length===0,'pending not public');
r=await onRequestPost({request:req('POST','https://x/api/marketplace/products',{adminAction:'approve',productId:id}),env}); ok(r.status===401,'admin needs token');
r=await onRequestPost({request:req('POST','https://x/api/marketplace/products',{adminAction:'approve',productId:id},{authorization:'Bearer test-admin-token'}),env}); ok(r.status===200,'admin approve');
r=await onRequestGet({request:req('GET','https://x/api/marketplace/products'),env}); d=await r.json(); ok(d.products.length===1&&d.products[0].fitmentStatus==='seller_supplied_unverified','approved public, fitment unverified');
user={id:'u2',account_type:'buyer'};
r=await onRequestPost({request:req('POST','https://x/api/marketplace/products',{category:'parts',title:'Buyer product',condition:'new',priceCents:100,stock:1}),env}); ok(r.status===403,'buyer cannot publish');
console.log(`test-products ${n}/${n} passed`);
