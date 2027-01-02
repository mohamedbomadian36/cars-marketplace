import assert from 'node:assert';
import { onRequestGet, onRequestPost } from './functions/api/marketplace/orders.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
let user={id:'buyer1',account_type:'buyer'};
const product={id:'p1',seller_id:'seller1',title:'Alternator',price_cents:7500,stock:2,status:'active'};
const orders=[];
const db={prepare(sql){let args=[];const st={bind(...a){args=a;return st;},
 async run(){ if(sql.startsWith('UPDATE marketplace_products')){if(sql.includes('stock=stock-')){if(product.stock<args[2]||product.seller_id===args[3])return{meta:{changes:0}};product.stock-=args[0];return{meta:{changes:1}};}product.stock+=args[0];return{meta:{changes:1}};}
  if(sql.startsWith('INSERT INTO marketplace_orders')){orders.push({id:args[0],buyer_id:args[1],seller_id:args[2],product_id:args[3],quantity:args[4],unit_price_cents:args[5],total_cents:args[6],status:'payment_pending',payment_method:'pay_on_arrangement',buyer_note:args[7],currency:'EUR',created_at:'2027-01-02'});return{meta:{changes:1}};}
  if(sql.startsWith('UPDATE marketplace_orders')){const isCancel=sql.includes("status='cancelled'");const id=isCancel?args[0]:args[1];const o=orders.find(x=>x.id===id);if(!o)return{meta:{changes:0}};if(isCancel){if(o.buyer_id!==args[1]||o.status!=='payment_pending')return{meta:{changes:0}};o.status='cancelled';}else{if(o.seller_id!==args[2]||o.status!==args[3])return{meta:{changes:0}};o.status=args[0];}return{meta:{changes:1}};}
  return{meta:{changes:0}};},
 async first(){ if(sql.includes('FROM sessions'))return user; if(sql.includes('FROM marketplace_orders WHERE id')){const o=orders.find(x=>x.id===args[0]&&x.buyer_id===args[1]&&x.status==='payment_pending');return o||null;} if(sql.includes('marketplace_products'))return args[0]==='p1'?product:null; return null;},
 async all(){ return{results:orders.filter(o=>o.buyer_id===args[0]||o.seller_id===args[0]).map(o=>({...o,product_title:product.title,role:o.buyer_id===args[0]?'buyer':'seller'}))};}};
 return st;}, async batch(){return[];}};
const env={DB:db};
const req=(m,body)=>new Request('https://x/api/marketplace/orders',{method:m,headers:{'content-type':'application/json',cookie:'mc_session=t'},body:body?JSON.stringify(body):undefined});
let r=await onRequestPost({request:req('POST',{productId:'p1',quantity:2}),env}); let d=await r.json();
ok(r.status===201&&d.status==='payment_pending'&&d.totalCents===15000,'order created payment_pending total');
const id=d.id;
r=await onRequestPost({request:req('POST',{productId:'p1',quantity:3}),env}); ok(r.status===400,'stock guard');
user={id:'seller1',account_type:'dealer'};
r=await onRequestPost({request:req('POST',{productId:'p1',quantity:1}),env}); ok(r.status===400,'own product guard');
r=await onRequestGet({request:req('GET'),env}); d=await r.json(); ok(d.orders.length===1&&d.orders[0].role==='seller','seller sees order');
r=await onRequestPost({request:req('POST',{action:'confirm',orderId:id}),env}); ok(r.status===200,'seller confirms');
user={id:'buyer1',account_type:'buyer'};
r=await onRequestGet({request:req('GET'),env}); d=await r.json(); ok(d.orders[0].status==='confirmed'&&d.paymentNotice.includes('No online payment'),'buyer sees confirmed, no fake payment');
ok(product.stock===0,'stock reserved on order, quantity capped by current stock');
r=await onRequestPost({request:req('POST',{productId:'p1',quantity:1}),env});ok(r.status===400,'no oversell after reservation');
console.log(`test-orders ${n}/${n} passed`);
