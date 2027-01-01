'use strict';
const $ = id => document.getElementById(id);
const core = window.MecanoCarsCore;
const COUNTRIES = ['NL','BE','DE','FR','ES','IT','PT','PL','AT','CH','DK','SE','NO','FI','IE','CZ','SK','HU','RO','BG','HR','SI','LT','LV','EE','LU','MT','CY','GR'];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('mecanocars-' + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('mecanocars-' + k, JSON.stringify(v)); }
};
let listings = store.get('listings', []), txns = store.get('txns', []),
    reports = store.get('reports', []), msgs = store.get('msgs', []), photos = [];
for (const id of ['pCountry','cCountry','fCountry'])
  for (const c of COUNTRIES) { const o = document.createElement('option'); o.value = o.textContent = c; $(id).append(o); }
const I18N = {en:{profile:'My profile',search:'Search cars',sell:'Sell your car',mine:'My listings, messages & sales',save:'Save profile',searchBtn:'Search',publish:'Publish listing'},
 nl:{profile:'Mijn profiel',search:'Auto zoeken',sell:'Verkoop je auto',mine:'Mijn advertenties, berichten & verkopen',save:'Profiel opslaan',searchBtn:'Zoeken',publish:'Advertentie plaatsen'},
 fr:{profile:'Mon profil',search:'Rechercher une voiture',sell:'Vendre votre voiture',mine:'Mes annonces, messages & ventes',save:'Enregistrer',searchBtn:'Rechercher',publish:'Publier'},
 es:{profile:'Mi perfil',search:'Buscar coches',sell:'Vende tu coche',mine:'Mis anuncios, mensajes y ventas',save:'Guardar perfil',searchBtn:'Buscar',publish:'Publicar anuncio'},
 de:{profile:'Mein Profil',search:'Autos suchen',sell:'Auto verkaufen',mine:'Meine Inserate, Nachrichten & Verkäufe',save:'Profil speichern',searchBtn:'Suchen',publish:'Inserat veröffentlichen'}};
$('lang').onchange = () => { const d = I18N[$('lang').value];
  document.querySelectorAll('[data-i]').forEach(el => { if (d[el.dataset.i]) el.textContent = d[el.dataset.i]; }); };
$('saveProfile').onclick = () => {
  const p = {name:$('pName').value.trim(), type:$('pType').value, country:$('pCountry').value, email:$('pEmail').value.trim()};
  if (!p.name || !p.email.includes('@')) { $('profileMsg').textContent = 'Name + valid email required.'; return; }
  store.set('profile', p); $('profileMsg').textContent = 'Saved on this device: ' + p.name + ' (' + p.type + ', ' + p.country + ')';
};
const prof = store.get('profile', null);
if (prof) { $('pName').value = prof.name; $('pType').value = prof.type; $('pCountry').value = prof.country; $('pEmail').value = prof.email; }
$('cVin').oninput = () => { const v = $('cVin').value.trim(); if (!v) { $('vinMsg').textContent=''; return; }
  const r = core.validateVin(v);
  $('vinMsg').textContent = r.ok ? 'VIN format OK. Check digit ' + (r.checksum.match ? 'matches' : 'does not match (normal for many EU VINs)') + '.'
    : 'VIN invalid: ' + r.reason; };
$('cPrice').oninput = () => { const c = core.commission(Number($('cPrice').value));
  $('commissionOut').textContent = c ? `If sold at €${c.price}: proposed commission €${c.fee} (${c.rate*100}%), you receive €${c.sellerReceives}.` : ''; };
$('cPhotos').onchange = () => { photos = []; $('photoPrev').replaceChildren();
  for (const f of [...$('cPhotos').files].slice(0, 8)) { const r = new FileReader();
    r.onload = () => { photos.push(r.result); const i = document.createElement('img');
      i.src = r.result; i.style.width = '100%'; $('photoPrev').append(i); };
    r.readAsDataURL(f); } };
$('rdwBtn').onclick = async () => { const plate = $('cPlate').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!plate) { $('rdwOut').textContent = 'Enter an NL plate first.'; return; }
  $('rdwOut').textContent = 'Checking RDW…';
  try { const ctl = new AbortController(); setTimeout(() => ctl.abort(), 12000);
    const res = await fetch('https://opendata.rdw.nl/resource/m9d7-ebf2.json?kenteken=' + encodeURIComponent(plate), {signal: ctl.signal});
    const rows = await res.json();
    $('rdwOut').textContent = rows.length
      ? 'RDW (official NL register, CC0, retrieved ' + new Date().toISOString().slice(0,10) + '):\n' +
        JSON.stringify(rows[0], null, 1).slice(0, 1500)
      : 'RDW: no vehicle found for this plate.';
  } catch (e) { $('rdwOut').textContent = 'RDW check failed (network): ' + e.message; } };
$('publish').onclick = () => { const p = store.get('profile', null);
  if (!p) { $('sellMsg').textContent = 'Save your profile first.'; return; }
  const car = {id: Date.now(), make:$('cMake').value.trim(), model:$('cModel').value.trim(),
    year:Number($('cYear').value), price:Number($('cPrice').value), km:Number($('cKm').value),
    country:$('cCountry').value, fuel:$('cFuel').value, gear:$('cGear').value,
    vin:$('cVin').value.trim().toUpperCase(), plate:$('cPlate').value.trim().toUpperCase(),
    desc:$('cDesc').value.trim(), photos, seller:p, status:'active', created:new Date().toISOString()};
  const errs = core.validateListing(car);
  if (errs.length) { $('sellMsg').textContent = 'Fix: ' + errs.join(', '); return; }
  listings.unshift(car); store.set('listings', listings);
  $('sellMsg').textContent = 'Published locally ✓ ' + car.make + ' ' + car.model; render(); };
function card(car, mine) { const d = document.createElement('div'); d.className = 'card';
  const h = document.createElement('div');
  h.textContent = `${car.make} ${car.model} · ${car.year} · ${car.km.toLocaleString()} km · ${car.country} · ${car.fuel} · ${car.gear}`;
  const pr = document.createElement('div'); pr.className = 'price'; pr.textContent = '€' + car.price.toLocaleString();
  const s = document.createElement('p');
  s.textContent = `${car.seller.type === 'dealer' ? '🏢 Dealer' : '👤 Private'}: ${car.seller.name}` +
    (car.vin ? ' · VIN ' + car.vin.slice(0, 8) + '…' : ' · VIN not provided') + ' · ' + car.status;
  d.append(h, pr, s);
  for (const ph of car.photos || []) { const i = document.createElement('img'); i.src = ph; d.append(i); }
  if (car.desc) { const p = document.createElement('p'); p.textContent = car.desc; d.append(p); }
  const mk = (label, fn, alt) => { const b = document.createElement('button');
    b.textContent = label; if (alt) b.className = 'alt'; b.onclick = fn; d.append(b); };
  if (!mine) { mk('✉️ Message seller', () => { const text = prompt('Message to seller (stored locally in this deliverable):');
      if (text) { msgs.unshift({carId:car.id, text, at:new Date().toISOString()}); store.set('msgs', msgs); render(); } });
    mk('🚩 Report fraud', () => { const why = prompt('Why is this listing suspicious?');
      if (why) { reports.unshift({carId:car.id, why, at:new Date().toISOString()}); store.set('reports', reports); render(); } }, true); }
  if (mine && car.status === 'active') mk('✅ Mark sold & record commission', () => {
    const c = core.commission(car.price); car.status = 'sold';
    txns.unshift({carId:car.id, car:car.make + ' ' + car.model, ...c, at:new Date().toISOString()});
    store.set('listings', listings); store.set('txns', txns); render(); });
  if (mine) mk('🗑 Delete listing', () => { listings = listings.filter(x => x.id !== car.id);
    store.set('listings', listings); render(); }, true);
  return d; }
function render() { const f = {make:$('fMake').value, model:$('fModel').value, country:$('fCountry').value,
    fuel:$('fFuel').value, yearMin:Number($('fYearMin').value) || 0,
    priceMax:Number($('fPriceMax').value) || 0, kmMax:Number($('fKmMax').value) || 0};
  const found = core.filterListings(listings, f);
  $('results').replaceChildren(...(found.length ? found.map(c => card(c, false))
    : [Object.assign(document.createElement('p'), {textContent:'No cars yet — no fake listings. Be the first real seller below.'})]));
  $('mine').replaceChildren(...listings.map(c => card(c, true)));
  $('txns').textContent = txns.length ? txns.map(t =>
    `${t.at.slice(0,10)} ${t.car}: sold €${t.price}, commission €${t.fee}, seller €${t.sellerReceives}`).join('\n') : 'No sales recorded yet.';
  $('reports').textContent = reports.length ? reports.map(r => `${r.at.slice(0,10)} listing ${r.carId}: ${r.why}`).join('\n') : 'No reports.';
  if (msgs.length) $('mine').append(Object.assign(document.createElement('pre'),
    {textContent:'Messages:\n' + msgs.map(m => m.at.slice(0,10) + ' listing ' + m.carId + ': ' + m.text).join('\n')})); }

// Partner application click log: local to this browser only.
// This is NOT affiliate conversion tracking and does not record sales or commissions.
const partnerEvents = store.get('partnerEvents', []);
document.querySelectorAll('#partnerServices a[data-partner]').forEach(link => {
  link.addEventListener('click', () => {
    partnerEvents.unshift({partner:link.dataset.partner, event:'application_page_opened', at:new Date().toISOString()});
    store.set('partnerEvents', partnerEvents.slice(0, 100));
    renderPartnerActivity();
  });
});
function renderPartnerActivity() {
  const box = $('partnerActivity');
  if (!box) return;
  const events = store.get('partnerEvents', []);
  box.textContent = events.length
    ? events.slice(0, 20).map(e => e.at.slice(0, 10) + ' · ' + e.partner + ' · ' + e.event).join('\\n')
    : 'No partner application clicks recorded on this device.';
}
renderPartnerActivity();

$('doSearch').onclick = render;
render();
