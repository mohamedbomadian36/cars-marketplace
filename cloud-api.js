(() => {
 const api={
 async me(){const r=await fetch('/api/me');const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Could not load account');return d.user;},
 async list(f={}){const p=new URLSearchParams();for(const [k,v] of Object.entries(f))if(v!==''&&v!=null&&v!==undefined)p.set(k,v);const r=await fetch('/api/listings?'+p);const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Could not load listings');return d.listings||[];},
 async submit(car){const r=await fetch('/api/listings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(car)});const d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||'Could not submit listing');return d;}
 };
 window.MecanoCarsAPI=api;const $=id=>document.getElementById(id);
 async function homeCars(){const root=$('homeCars');if(!root)return;try{const cars=await api.list();root.replaceChildren();if(!cars.length){root.innerHTML='<div class="empty" style="grid-column:1/-1"><strong>No approved cars yet</strong>The first genuine listings will appear here after moderation.</div>';return;}for(const c of cars.slice(0,3)){const card=document.createElement('article');card.className='carcard';if(c.photos?.[0]){const im=document.createElement('img');im.className='carphoto';im.src=c.photos[0];im.alt=c.make+' '+c.model;card.append(im);}else{const ph=document.createElement('div');ph.className='no-photo';ph.textContent='🚘';card.append(ph);}const b=document.createElement('div');b.className='carbody';const h=document.createElement('h3');h.textContent=c.make+' '+c.model;b.append(h);const price=document.createElement('div');price.className='price';price.textContent='€'+Number(c.price).toLocaleString('en-IE');b.append(price);const specs=document.createElement('div');specs.className='specrow';specs.textContent=c.year+' · '+Number(c.km).toLocaleString()+' km · '+c.fuel;b.append(specs);const loc=document.createElement('div');loc.className='location';loc.textContent='⌖ '+c.city+', '+c.country;b.append(loc);card.append(b);card.addEventListener('click',()=>location.href='listings.html?make='+encodeURIComponent(c.make));root.append(card);}}catch(e){root.textContent='Marketplace connection unavailable: '+e.message;}}
 homeCars();

 async function photoDataUrl(file){
  const plan=window.MecanoCarsCore?window.MecanoCarsCore.photoPlan(file):{ok:true,action:'keep'};
  if(!plan.ok)throw Error(plan.reason);
  const read=()=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Could not read photo'));r.readAsDataURL(file);});
  if(plan.action!=='compress')return read();
  try{
   const bitmap=await createImageBitmap(file);
   const dims=window.MecanoCarsCore.scaledDimensions(bitmap.width,bitmap.height,1600);
   const canvas=document.createElement('canvas');canvas.width=dims.width;canvas.height=dims.height;
   canvas.getContext('2d').drawImage(bitmap,0,0,dims.width,dims.height);
   if(bitmap.close)bitmap.close();
   let quality=0.82,dataUrl=canvas.toDataURL('image/jpeg',quality);
   while(dataUrl.length>1.4*1024*1024&&quality>0.45){quality-=0.12;dataUrl=canvas.toDataURL('image/jpeg',quality);}
   return dataUrl;
  }catch(e){
   if(file.size<=4*1024*1024)return read();
   throw Error('Could not resize that photo on this device. Choose a JPG photo under 4 MB.');
  }
 }
 const form=$('sellFormElement'),button=$('publish');
 if(form&&button)button.addEventListener('click',async e=>{e.preventDefault();if(!form.reportValidity())return;const account=await api.me().catch(()=>null);if(!account){location.href='account.html?next=sell';return;}if(!['private','dealer'].includes(account.accountType)){$('sellMsg').textContent='Your account is a buyer account. Create a private seller or dealer account to publish cars.';return;}const files=[...$('cPhotos').files];if(!files.length||files.length>8){$('sellMsg').textContent='Add between 1 and 8 genuine car photos.';return;}button.disabled=true;$('sellMsg').textContent='Uploading photos and submitting your listing…';try{const photos=[];for(const [i,file] of files.entries()){$('sellMsg').textContent='Preparing photo '+(i+1)+' of '+files.length+'…';photos.push(await photoDataUrl(file));}$('sellMsg').textContent='Uploading photos and submitting your listing…';const data={make:$('cMake').value,model:$('cModel').value,year:$('cYear').value,price:$('cPrice').value,km:$('cKm').value,country:$('cCountry').value,city:$('cCity').value,fuel:$('cFuel').value,gear:$('cGear').value,vin:$('cVin').value,description:$('cDesc').value,photos};const result=await api.submit(data);$('sellMsg').textContent='Submitted successfully ✅ Your listing is pending moderation review and is not public yet. It appears in search after approval. Reference: '+result.id;form.reset();$('photoPrev').replaceChildren();}catch(err){$('sellMsg').textContent=err.message;}finally{button.disabled=false;}});
})();