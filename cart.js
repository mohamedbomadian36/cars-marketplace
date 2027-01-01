(() => {
 const KEY="mecanocars-native-cart-v1", $=id=>document.getElementById(id);
 const money=cents=>new Intl.NumberFormat("en-NL",{style:"currency",currency:"EUR"}).format(cents/100);
 const read=()=>{try{const x=JSON.parse(localStorage.getItem(KEY)||"[]");return Array.isArray(x)?x:[]}catch{return[]}};
 const save=x=>localStorage.setItem(KEY,JSON.stringify(x));
 let products=[];
 async function render(){
  const cart=read(),root=$("cartItems");root.replaceChildren();
  if(!cart.length){root.innerHTML='<div class="empty"><strong>Your cart is empty.</strong>Browse the native MecanoCars store to add products.</div>';$("cartSubtotal").textContent=money(0);$("cartTotal").textContent="To be confirmed";return;}
  try{
   const ids=cart.map(x=>x.productId);const r=await fetch("/api/store/products?limit=60");const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||"Could not verify cart products.");
   products=(d.products||[]).filter(p=>ids.includes(p.id));
   let subtotal=0;
   for(const item of cart){
    const p=products.find(x=>x.id===item.productId);if(!p)continue;
    const qty=Math.max(1,Math.min(50,Number(item.quantity)||1)),line=p.price_cents*qty;subtotal+=line;
    const row=document.createElement("article");row.className="cart-line";
    if(p.images?.[0]){const img=document.createElement("img");img.src=p.images[0];img.alt=p.title;row.append(img)}else{const ph=document.createElement("div");ph.className="cart-placeholder";ph.textContent="⚙";row.append(ph)}
    const info=document.createElement("div"),title=document.createElement("h2"),price=document.createElement("p");title.textContent=p.title;price.textContent=money(p.price_cents)+" each";info.append(title,price);row.append(info);
    const actions=document.createElement("div");actions.className="cart-line-actions";const input=document.createElement("input");input.type="number";input.min="1";input.max=String(Math.max(1,p.stock_quantity));input.value=String(qty);input.setAttribute("aria-label","Quantity for "+p.title);input.addEventListener("change",()=>{const latest=read();const found=latest.find(x=>x.productId===p.id);if(found)found.quantity=Math.max(1,Math.min(p.stock_quantity,Number(input.value)||1));save(latest);render()});
    const amount=document.createElement("strong");amount.textContent=money(line);const remove=document.createElement("button");remove.className="cart-remove";remove.type="button";remove.textContent="Remove";remove.addEventListener("click",()=>{save(read().filter(x=>x.productId!==p.id));render()});actions.append(input,amount,remove);row.append(actions);root.append(row);
   }
   $("cartSubtotal").textContent=money(subtotal);$("cartTotal").textContent="Shipping and final total pending";
   $("cartStatus").textContent=products.length===cart.length?"Product prices and stock refreshed from MecanoCars.":"Some cart items are no longer available and have been excluded.";
  }catch(e){$("cartStatus").textContent=e.message}
 }
 $("checkoutButton").addEventListener("click",async()=>{const cart=read();if(!cart.length){$("cartStatus").textContent="Your cart is empty.";return;}const button=$("checkoutButton");button.disabled=true;$("cartStatus").textContent="Checking secure payment availability…";try{const response=await fetch("/api/checkout/session",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({items:cart})});const data=await response.json();$("cartStatus").textContent=data.message||"Secure checkout is not available yet. No payment was taken.";}catch{$("cartStatus").textContent="Could not reach checkout. No payment was taken."}finally{button.disabled=false}});
 render();
})();
