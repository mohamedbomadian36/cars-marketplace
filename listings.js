'use strict';
// Cars-for-sale listings page. Reads the same device store as index.html
// (mecanocars-listings). No fake listings: empty marketplace shows empty state.
const $ = id => document.getElementById(id);
const core = window.MecanoCarsCore;
const COUNTRIES = ['NL','BE','DE','FR','ES','IT','PT','PL','AT','CH','DK','SE','NO','FI','IE','CZ','SK','HU','RO','BG','HR','SI','LT','LV','EE','LU','MT','CY','GR'];
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('mecanocars-' + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('mecanocars-' + k, JSON.stringify(v)); }
};
let listings = store.get('listings', []);
let msgs = store.get('msgs', []), reports = store.get('reports', []);
let affLinks = Object.assign({automano:'https://automano.com/en-gb/vin-decoder?aff=cars-marketplace-pages-dev'}, store.get('affLinks', {})), affClicks = store.get('affClicks', []);
for (const c of COUNTRIES) { const o = document.createElement('option'); o.value = o.textContent = c; $('fCountry').append(o); }

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

function partnerButton(partnerId, listingId) {
  const r = core.affiliateUrl(partnerId, affLinks);
  const a = el('a', 'partnerBtn', (r.tracked ? '🤝 ' : 'ℹ️ ') + r.partner.service + ' — ' + r.partner.name +
    (r.tracked ? ' (partner link)' : ' (programme info — not yet earning)'));
  a.href = r.url; a.target = '_blank';
  a.rel = r.tracked ? 'sponsored noopener noreferrer' : 'noopener noreferrer';
  a.onclick = () => { const rec = core.clickRecord(partnerId, 'listings-page', listingId, r.tracked);
    if (rec) { affClicks.unshift(rec); affClicks = affClicks.slice(0, 500); store.set('affClicks', affClicks); } };
  return a;
}

function card(car) {
  const d = el('article', 'card');
  const photos = car.photos || [];
  if (photos.length) {
    const main = el('img', 'main'); main.src = photos[0]; main.alt = car.make + ' ' + car.model;
    d.append(main);
    if (photos.length > 1) {
      const thumbs = el('div', 'thumbs');
      for (const ph of photos) { const t = el('img'); t.src = ph; t.alt = ''; t.onclick = () => { main.src = ph; }; thumbs.append(t); }
      d.append(thumbs);
    }
  }
  d.append(el('h3', null, car.make + ' ' + car.model));
  d.append(el('div', 'price', '€' + Number(car.price).toLocaleString()));
  d.append(el('p', 'specs',
    car.year + ' · ' + Number(car.km).toLocaleString() + ' km · ' + car.fuel + ' · ' + car.gear + ' · 📍 ' + car.country));
  d.append(el('p', 'specs',
    (car.seller && car.seller.type === 'dealer' ? '🏢 Dealer: ' : '👤 Private seller: ') +
    (car.seller ? car.seller.name : 'unknown') +
    (car.vin ? ' · VIN ' + car.vin.slice(0, 8) + '…' : ' · VIN not provided') +
    (car.created ? ' · listed ' + String(car.created).slice(0, 10) : '')));

  const detail = el('div', 'detail'); detail.hidden = true;
  if (car.desc) detail.append(el('p', null, car.desc));
  detail.append(el('p', 'specs', 'Status: ' + car.status + ' · Data: seller-declared unless RDW-verified. ' +
    'Always inspect the car and papers before paying.'));
  detail.append(el('p', null, '🤝 Partner services for this car:'));
  for (const pid of ['automano', 'carvertical', 'eurococ', 'certifycar', 'eurocarparts']) detail.append(partnerButton(pid, car.id));
  d.append(detail);

  const toggle = el('button', 'ghost', 'View details');
  toggle.onclick = () => { detail.hidden = !detail.hidden; toggle.textContent = detail.hidden ? 'View details' : 'Hide details'; };
  d.append(toggle);

  const msg = el('button', null, '✉️ Message seller');
  msg.onclick = () => { const text = prompt('Message to seller (stored on this device until the backend is approved):');
    if (text) { msgs.unshift({carId: car.id, text, at: new Date().toISOString()}); store.set('msgs', msgs); alert('Message saved ✓'); } };
  d.append(msg);

  const rep = el('button', 'alt', '🚩 Report fraud');
  rep.onclick = () => { const why = prompt('Why is this listing suspicious?');
    if (why) { reports.unshift({carId: car.id, why, at: new Date().toISOString()}); store.set('reports', reports); alert('Report saved ✓'); } };
  d.append(rep);
  return d;
}

function render() {
  if (window.MecanoCarsAPI) return; // shared cloud listings render instead of local device listings
  const f = {make: $('fMake').value, model: $('fModel').value, country: $('fCountry').value,
    fuel: $('fFuel').value, yearMin: Number($('fYearMin').value) || 0,
    priceMax: Number($('fPriceMax').value) || 0, kmMax: Number($('fKmMax').value) || 0};
  const active = core.filterListings(listings, {});           // active only
  const found = core.sortListings(core.filterListings(listings, f), $('fSort').value);
  $('count').textContent = found.length + ' car' + (found.length === 1 ? '' : 's') + ' for sale' +
    (found.length !== active.length ? ' (of ' + active.length + ' listed)' : '');
  $('grid').replaceChildren(...found.map(card));
  $('empty').hidden = found.length > 0;
  if (!found.length && active.length) {
    $('empty').querySelector('h2').textContent = 'No cars match these filters';
    $('empty').querySelector('p').textContent = active.length + ' car(s) are listed — widen the filters or reset them.';
  }
}
$('apply').onclick = render;
for (const id of ['fMake','fModel','fCountry','fFuel','fYearMin','fPriceMax','fKmMax','fSort'])
  $(id).addEventListener('input', render);
$('reset').onclick = () => {
  for (const id of ['fMake','fModel','fYearMin','fPriceMax','fKmMax']) $(id).value = '';
  $('fCountry').value = ''; $('fFuel').value = ''; $('fSort').value = 'newest'; render();
};
render();
