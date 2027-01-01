'use strict';
const $=id=>document.getElementById(id);
const COUNTRIES={
 AL:'Albania',AD:'Andorra',AT:'Austria',BY:'Belarus',BE:'Belgium',BA:'Bosnia and Herzegovina',BG:'Bulgaria',HR:'Croatia',CY:'Cyprus',CZ:'Czechia',DK:'Denmark',EE:'Estonia',FI:'Finland',FR:'France',DE:'Germany',GR:'Greece',HU:'Hungary',IS:'Iceland',IE:'Ireland',IT:'Italy',LV:'Latvia',LI:'Liechtenstein',LT:'Lithuania',LU:'Luxembourg',MT:'Malta',MD:'Moldova',MC:'Monaco',ME:'Montenegro',NL:'Netherlands',MK:'North Macedonia',NO:'Norway',PL:'Poland',PT:'Portugal',RO:'Romania',SM:'San Marino',RS:'Serbia',SK:'Slovakia',SI:'Slovenia',ES:'Spain',SE:'Sweden',CH:'Switzerland',UA:'Ukraine',GB:'United Kingdom',VA:'Vatican City'
};
const codes=window.MecanoCarsCore.EUROPE_COUNTRIES;
for(const id of ['qCountry','cCountry']){const el=$(id);if(!el)continue;for(const code of codes){const o=document.createElement('option');o.value=code;o.textContent=COUNTRIES[code]+' ('+code+')';el.append(o);}}
const form=$('sellFormElement');
if(form)form.addEventListener('submit',e=>{e.preventDefault();$('publish').click();});
const vin=$('cVin');if(vin)vin.addEventListener('input',()=>{vin.value=vin.value.toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g,'').slice(0,17);});
const photos=$('cPhotos');if(photos)photos.addEventListener('change',()=>{const out=$('photoPrev');out.replaceChildren();const fs=[...photos.files];if(fs.length>8){$('sellMsg').textContent='Maximum 8 photos. Please select fewer images.';return;}for(const f of fs){const plan=window.MecanoCarsCore?window.MecanoCarsCore.photoPlan(f):{ok:true};if(!plan.ok){$('sellMsg').textContent=plan.reason;return;}if(plan.action==='compress')$('sellMsg').textContent='Large phone photos will be resized automatically before upload.';const img=document.createElement('img');img.src=URL.createObjectURL(f);img.alt='Selected vehicle photo';img.style='width:90px;height:65px;object-fit:cover;border-radius:8px';out.append(img);}});
const search=$('homeSearch');if(search)search.addEventListener('click',()=>{const p=new URLSearchParams();for(const [id,key] of [['qMake','make'],['qModel','model'],['qCountry','country'],['qCity','city'],['qPrice','priceMax'],['qYear','yearMin']]){const v=$(id).value.trim();if(v)p.set(key,v);}location.href='listings.html?'+p.toString();});
