import { onRequestGet, onRequestPost } from './functions/api/marketplace/products.js';
let pass=0,fail=0;
const t=(name,ok)=>{if(ok)pass++;else{fail++;console.log('FAIL',name);}};
const db={
 prepare(sql){return {sql,args:[],bind(...args){this.args=args;return this;},async run(){return {meta:{changes:1}};},async all(){return {results:[]};},async first(){if(sql.includes('FROM sessions s JOIN users'))return {id:'seller-1',account_type:'private'};return null;}};},
 async batch(){return [];}
};
const env={DB:db,ADMIN_TOKEN:'test-admin-secret'};
const req=(url,method='GET',body=null,headers={})=>new Request('https://example.test'+url,{method,headers:{...(body?{'content-type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
let r=await onRequestGet({request:req('/api/marketplace/products'),env});
let d=await r.json();t('public catalogue returns empty genuine catalogue',r.status===200&&d.ok&&d.products.length===0);
r=await onRequestGet({request:req('/api/marketplace/products?category=not-real'),env});t('unknown category rejected',r.status===400);
r=await onRequestPost({request:req('/api/marketplace/products','POST',{title:'Bosch alternator',category:'parts',condition:'new',priceCents:12000,stock:1}),env});t('anonymous seller cannot publish',r.status===401);
r=await onRequestPost({request:req('/api/marketplace/products','POST',{title:'Bosch alternator',category:'parts',condition:'new',priceCents:12000,stock:1},{cookie:'mc_session=test-session'}),env});d=await r.json();t('authenticated seller submission is pending',r.status===201&&d.ok&&d.status==='pending');
r=await onRequestPost({request:req('/api/marketplace/products','POST',{title:'Bad product',category:'parts',condition:'new',priceCents:-1,stock:1},{cookie:'mc_session=test-session'}),env});t('invalid price rejected',r.status===400);
r=await onRequestGet({request:req('/api/marketplace/products?admin=pending'),env});t('admin moderation requires token',r.status===401);
r=await onRequestPost({request:req('/api/marketplace/products','POST',{adminAction:'approve',productId:'prod-1'},{authorization:'Bearer test-admin-secret'}),env});d=await r.json();t('valid admin moderation action accepted',r.status===200&&d.status==='active');
console.log(`${pass}/${pass+fail} marketplace API tests passed`);
process.exit(fail?1:0);
