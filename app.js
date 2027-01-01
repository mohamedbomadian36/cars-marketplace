'use strict';
const $ = id => document.getElementById(id);
const core = window.MecanoCarsCore;
const COUNTRY_NAMES = {
 AL:'Albania',AD:'Andorra',AT:'Austria',BY:'Belarus',BE:'Belgium',BA:'Bosnia and Herzegovina',
 BG:'Bulgaria',HR:'Croatia',CY:'Cyprus',CZ:'Czechia',DK:'Denmark',EE:'Estonia',FI:'Finland',
 FR:'France',DE:'Germany',GR:'Greece',HU:'Hungary',IS:'Iceland',IE:'Ireland',IT:'Italy',
 LV:'Latvia',LI:'Liechtenstein',LT:'Lithuania',LU:'Luxembourg',MT:'Malta',MD:'Moldova',
 MC:'Monaco',ME:'Montenegro',NL:'Netherlands',MK:'North Macedonia',NO:'Norway',PL:'Poland',
 PT:'Portugal',RO:'Romania',SM:'San Marino',RS:'Serbia',SK:'Slovakia',SI:'Slovenia',
 ES:'Spain',SE:'Sweden',CH:'Switzerland',UA:'Ukraine',GB:'United Kingdom',VA:'Vatican City'
};
const COUNTRIES = core.EUROPE_COUNTRIES;
const store = {
 get(k,d){try{return JSON.parse(localStorage.getItem('mecanocars-'+k))??d;}catch{return d;}},
 set(k,v){localStorage.setItem('mecanocars-'+k,JSON.stringify(v));}
};
for (const id of ['pCountry','cCountry','fCountry']) {
 for (const code of COUNTRIES) {
  const o=document.createElement('option');
  o.value=code;
  o.textContent=(COUNTRY_NAMES[code]||code)+' ('+code+')';
  $(id).append(o);
 }
}
const I18N={
 en:{profile:'My profile',search:'Search cars',sell:'Sell your car',save:'Save profile',searchBtn:'Search',publish:'Publish listing'},
 nl:{profile:'Mijn profiel',search:'Auto zoeken',sell:'Verkoop je auto',save:'Profiel opslaan',searchBtn:'Zoeken',publish:'Advertentie plaatsen'},
 fr:{profile:'Mon profil',search:'Rechercher une voiture',sell:'Vendre votre voiture',save:'Enregistrer',searchBtn:'Rechercher',publish:'Publier'},
 es:{profile:'Mi perfil',search:'Buscar coches',sell:'Vende tu coche',save:'Guardar perfil',searchBtn:'Buscar',publish:'Publicar anuncio'},
 de:{profile:'Mein Profil',search:'Autos suchen',sell:'Auto verkaufen',save:'Profil speichern',searchBtn:'Suchen',publish:'Inserat veröffentlichen'}
};
$('lang').onchange=()=>{
 const d=I18N[$('lang').value];
 document.querySelectorAll('[data-i]').forEach(el=>{if(d[el.dataset.i])el.textContent=d[el.dataset.i];});
};
$('saveProfile').onclick=()=>{
 const p={name:$('pName').value.trim(),type:$('pType').value,country:$('pCountry').value,email:$('pEmail').value.trim()};
 if(!p.name||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)){
  $('profileMsg').textContent='Name and valid email required.';return;
 }
 if(!core.isEuropeanCountry(p.country)){
  $('profileMsg').textContent='Choose a European country.';return;
 }
 store.set('profile',p);
 $('profileMsg').textContent='Profile saved on this device: '+p.name+' ('+p.country+').';
};
const prof=store.get('profile',null);
if(prof){
 $('pName').value=prof.name;
 $('pType').value=prof.type;
 $('pCountry').value=prof.country;
 $('pEmail').value=prof.email;
}
$('cVin').oninput=()=>{
 const v=$('cVin').value.trim();
 if(!v){$('vinMsg').textContent='';return;}
 const r=core.validateVin(v);
 $('vinMsg').textContent=r.ok?'VIN format OK. Check digit is advisory for European vehicles.':'VIN invalid: '+r.reason;
};
$('cPhotos').onchange=()=>{
 $('photoPrev').replaceChildren();
 for(const f of [...$('cPhotos').files].slice(0,8)){
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>4194304){
   $('sellMsg').textContent='Use JPG, PNG or WebP photos up to 4 MB each.';continue;
  }
  const r=new FileReader();
  r.onload=()=>{
   const i=document.createElement('img');
   i.src=r.result;i.alt='Selected car photo preview';$('photoPrev').append(i);
  };
  r.readAsDataURL(f);
 }
};
$('rdwBtn').onclick=async()=>{
 const plate=$('cPlate').value.toUpperCase().replace(/[^A-Z0-9]/g,'');
 if(!plate){$('rdwOut').textContent='Enter an NL plate first.';return;}
 $('rdwOut').textContent='Checking RDW…';
 try{
  const ctl=new AbortController();setTimeout(()=>ctl.abort(),12000);
  const res=await fetch('https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken='+encodeURIComponent(plate),{signal:ctl.signal});
  const rows=await res.json();
  $('rdwOut').textContent=rows.length
   ?'RDW official Dutch register (CC0), retrieved '+new Date().toISOString().slice(0,10)+':\n'+JSON.stringify(rows[0],null,1).slice(0,1500)
   :'RDW: no vehicle found for this plate.';
 }catch(e){$('rdwOut').textContent='RDW check failed: '+e.message;}
};
