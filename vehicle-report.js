(() => {
  'use strict';
  // Data model: null = no provider connected. Panels render honest empty
  // states. EXAMPLE is invented sample data for layout preview only and is
  // always watermarked; it is never presented as a real vehicle result.
  const REPORT = null;
  const EXAMPLE = {
    example: true,
    title: 'Example vehicle (sample)',
    alerts: [
      { level: 'warn', title: 'Mileage discrepancy found', sub: 'Sample alert' },
      { level: 'ok', title: 'No record of being stolen', sub: 'Sample result' },
      { level: 'info', title: 'Last known mileage 127,000 km', sub: 'Sample reading' },
    ],
    co2: 146,
    identity: [['Make & model', 'Sample hatchback'], ['First registration', '2019'], ['Engine & fuel', '1.5 petrol'], ['Gearbox', 'Manual'], ['Country records', 'NL · DE']],
    mileage: [[2019, 12000], [2020, 34000], [2021, 61000], [2022, 89000], [2023, 108000], [2024, 127000]],
    damage: [
      { date: '01/2024', country: 'Romania', severity: 'Damage', sides: ['Left side', 'Front'], cost: '€3,001 – €5,000', cause: 'Unknown', groups: ['Exterior body parts', 'External lighting', 'Steering system', 'Structural elements'] },
      { date: '02/2024', country: 'Romania', severity: 'Damage', sides: ['Rear'], cost: '€0 – €500', cause: 'Unknown', groups: ['Exterior body parts'] },
      { date: '12/2023', country: 'Hungary', severity: 'Assessment', sides: ['Front', 'Rear'], cost: '€15,001 – €20,000', cause: 'Unknown', groups: ['Cooling and air conditioning', 'Structural elements'] },
    ],
    theft: [['Currently wanted', 'No record (sample)'], ['Stolen in the past', 'No record (sample)'], ['Recovered', 'Not applicable (sample)']],
    legal: [['Registration status', 'Active (sample)'], ['Finance / lien', 'No record (sample)'], ['Written off', 'No record (sample)']],
    market: { low: 8200, average: 10400, high: 12900 },
  };

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  function renderAlerts(data) {
    const box = $('summaryAlerts'); box.replaceChildren();
    const rows = data ? data.alerts : [
      { level: 'neutral', title: 'Mileage discrepancy check', sub: 'Not checked yet — provider data required' },
      { level: 'neutral', title: 'Theft check', sub: 'Not checked yet — no result received' },
      { level: 'neutral', title: 'Last recorded mileage', sub: 'Not available from connected sources' },
    ];
    for (const a of rows) {
      const row = el('div', 'vr-alert vr-alert-' + a.level);
      row.append(el('b', null, a.level === 'warn' ? '!' : a.level === 'ok' ? '✓' : a.level === 'info' ? 'i' : '?'));
      const d = el('div'); d.append(el('strong', null, a.title), el('small', null, a.sub)); row.append(d); box.append(row);
    }
  }

  const CO2_BANDS = [[0, 100], [101, 120], [121, 140], [141, 165], [166, 185], [186, 225], [226, Infinity]];
  function renderCo2(data) {
    const box = $('co2Panel'); box.replaceChildren();
    const scale = el('div', 'vr-emissions');
    const labels = el('div', 'vr-emission-scale'); const bars = el('div', 'vr-emission-bars');
    CO2_BANDS.forEach(([lo, hi], i) => {
      labels.append(el('span', null, hi === Infinity ? lo + '+' : lo + '–' + hi));
      const bar = el('i'); if (data && data.co2 >= lo && data.co2 <= hi) bar.className = 'active'; bars.append(bar);
    });
    scale.append(labels, bars); box.append(scale);
    box.append(el('div', 'vr-no-value', data ? data.co2 + ' g/km (example)' : 'Vehicle value unavailable — not rated'));
  }

  function renderIdentity(data) {
    const dl = $('identityList'); dl.replaceChildren();
    const rows = data ? data.identity : [['Make & model', 'Not decoded'], ['First registration', '—'], ['Engine & fuel', '—'], ['Gearbox', '—'], ['Country records', '—']];
    for (const [k, v] of rows) { const d = el('div'); d.append(el('dt', null, k), el('dd', null, v)); dl.append(d); }
  }

  function renderMileage(data) {
    const box = $('mileageChart'); box.replaceChildren();
    const W = 620, H = 210, P = 34;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'vr-chart'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', data ? 'Example mileage chart' : 'Mileage chart awaiting verified readings');
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (t, attrs, text) => { const n = document.createElementNS(NS, t); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text) n.textContent = text; svg.append(n); return n; };
    for (let i = 0; i <= 4; i++) { const y = P + (H - 2 * P) * i / 4; mk('path', { d: `M${P} ${y}H${W - 10}`, class: 'vr-chart-grid' }); }
    if (!data) {
      mk('path', { d: `M${P} ${H - P}H${W - 10}`, class: 'vr-chart-line flat' });
      mk('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'vr-chart-placeholder' }, 'Mileage readings appear after a verified report');
      $('mileageFoot').textContent = 'No readings loaded';
    } else {
      const pts = data.mileage, maxKm = Math.max(...pts.map(p => p[1])) * 1.15;
      const x = (i) => P + (W - P - 16) * i / (pts.length - 1);
      const y = (km) => H - P - (H - 2 * P) * km / maxKm;
      mk('path', { d: pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p[1])}`).join(' '), class: 'vr-chart-line' });
      pts.forEach((p, i) => {
        mk('circle', { cx: x(i), cy: y(p[1]), r: 4, class: 'vr-chart-dot' });
        mk('text', { x: x(i), y: H - 8, 'text-anchor': 'middle', class: 'vr-chart-axis' }, String(p[0]));
        mk('text', { x: x(i), y: y(p[1]) - 10, 'text-anchor': 'middle', class: 'vr-chart-axis' }, Math.round(p[1] / 1000) + 'k');
      });
      $('mileageFoot').textContent = 'Example readings — not this vehicle';
    }
    box.append(svg);
  }

  // Top-view car diagram with side markers + side-view silhouette.
  function renderDamage(data) {
    const box = $('damageDiagram'); box.replaceChildren();
    const sides = { Front: 0, Rear: 0, 'Left side': 0, 'Right side': 0, Other: 0 };
    if (data) for (const r of data.damage) for (const s of r.sides) if (s in sides) sides[s]++;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 660 300'); svg.setAttribute('class', 'vr-car-svg'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', data ? 'Example damage map' : 'Damage map awaiting source records');
    const mk = (t, attrs, text) => { const n = document.createElementNS(NS, t); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text) n.textContent = text; svg.append(n); return n; };
    // top view
    mk('ellipse', { cx: 330, cy: 105, rx: 265, ry: 88, class: 'vr-topview-ring' });
    mk('rect', { x: 170, y: 52, width: 320, height: 106, rx: 48, class: 'vr-topview-body' });
    mk('rect', { x: 255, y: 66, width: 150, height: 78, rx: 26, class: 'vr-topview-cabin' });
    mk('path', { d: 'M330 66V144', class: 'vr-topview-line' });
    const marker = (x, y, label, count, anchor) => {
      if (count) { mk('circle', { cx: x, cy: y, r: 13, class: 'vr-marker' }); mk('text', { x, y: y + 4, 'text-anchor': 'middle', class: 'vr-marker-num' }, String(count)); }
      mk('text', { x, y: y - 20, 'text-anchor': anchor || 'middle', class: 'vr-side-label' + (count ? ' hit' : '') }, (count ? '⚠ ' : '') + label);
    };
    marker(330, 22, 'Left side', sides['Left side']);
    marker(330, 205, 'Right side', sides['Right side']);
    marker(612, 105, 'Front', sides.Front);
    marker(48, 105, 'Rear', sides.Rear);
    if (sides.Other) marker(330, 105, 'Other', sides.Other);
    // side view
    mk('path', { d: 'M120 272 L150 252 Q190 244 235 240 L285 218 Q305 208 345 208 L430 209 Q460 210 488 228 L528 246 Q552 252 558 262 L556 272 Z', class: 'vr-sideview-body' });
    mk('circle', { cx: 205, cy: 272, r: 17, class: 'vr-wheel' }); mk('circle', { cx: 478, cy: 272, r: 17, class: 'vr-wheel' });
    mk('text', { x: 330, y: 296, 'text-anchor': 'middle', class: 'vr-car-caption' }, data ? 'Example damage map — not this vehicle' : 'Damage map · awaiting source records');
    box.append(svg);

    const car = $('damageCarousel'); car.replaceChildren();
    if (!data) {
      const card = el('article', 'vr-damage-card empty');
      card.append(el('strong', null, 'No verified damage records loaded'),
        el('small', null, 'Record cards (date, country, severity, repair-cost range, damage groups) appear here from a connected provider.'));
      car.append(card); $('damageCount').textContent = 'No records'; return;
    }
    data.damage.forEach((r) => {
      const card = el('article', 'vr-damage-card');
      const head = el('div', 'vr-damage-head'); head.append(el('span', null, r.date), el('span', null, r.country)); card.append(head);
      card.append(el('span', 'vr-severity' + (/severe/i.test(r.severity) ? ' severe' : ''), r.severity));
      const sidesRow = el('div', 'vr-chip-row'); r.sides.forEach(s => sidesRow.append(el('span', 'vr-chip warn', s))); card.append(sidesRow);
      card.append(el('small', null, 'Estimated repair cost'), el('strong', 'vr-cost', r.cost),
        el('small', null, 'Possible cause: ' + r.cause));
      const groups = el('div', 'vr-chip-row'); r.groups.forEach(g => groups.append(el('span', 'vr-chip', g))); card.append(groups);
      car.append(card);
    });
    $('damageCount').textContent = data.damage.length + ' example records';
  }

  function renderChecks(id, data, rows, emptyRows) {
    const box = $(id); box.replaceChildren();
    for (const [title, sub] of (data ? rows(data) : emptyRows)) {
      const row = el('div', 'vr-check');
      row.append(el('span', 'vr-check-symbol', data ? 'i' : '?'));
      const d = el('div'); d.append(el('strong', null, title), el('small', null, sub),
        el('span', 'vr-mini neutral', data ? 'EXAMPLE' : 'NOT CHECKED YET'));
      row.append(d); box.append(row);
    }
  }

  function renderMarket(data) {
    const box = $('marketPanel'); box.replaceChildren();
    if (!data) {
      const s = el('div', 'vr-price-state');
      s.append(el('span', 'vr-price-dash', '—'), el('strong', null, 'Valuation unavailable'),
        el('small', null, 'Verified vehicle details and market data required.'));
      box.append(s);
    } else {
      const m = data.market, fmt = (n) => '€' + n.toLocaleString('en-GB');
      const s = el('div', 'vr-price-state');
      s.append(el('strong', 'vr-price-avg', fmt(m.average)), el('small', null, 'Average (example)')); box.append(s);
      const scale = el('div', 'vr-market-scale');
      const pct = Math.round((m.average - m.low) / (m.high - m.low) * 100);
      scale.innerHTML = '';
      const track = el('div', 'vr-market-track'); const pin = el('i'); pin.style.left = pct + '%'; track.append(pin); scale.append(track);
      const labels = el('div', 'vr-market-labels');
      labels.append(el('span', null, 'Low ' + fmt(m.low)), el('span', null, 'Average'), el('span', null, 'High ' + fmt(m.high)));
      scale.append(labels); box.append(scale);
    }
    const foot = el('div', 'vr-price-scale'); foot.append(el('span', null, 'Low'), el('span', null, 'Average'), el('span', null, 'High'));
    if (!data) box.append(foot);
  }

  function render(data) {
    $('reportTitle').textContent = data ? data.title : 'Vehicle overview';
    $('reportStatus').textContent = data ? 'Example preview — sample values only' : 'No data provider connected yet';
    $('exampleWatermark').hidden = !data;
    renderAlerts(data); renderCo2(data); renderIdentity(data); renderMileage(data); renderDamage(data);
    renderChecks('theftPanel', data, d => d.theft,
      [['Currently wanted', 'Check not performed'], ['Stolen in the past', 'No provider result'], ['Recovered', 'Unknown']]);
    renderChecks('legalPanel', data, d => d.legal,
      [['Registration status', 'Not checked yet'], ['Finance / lien', 'Not checked yet'], ['Written off', 'Not checked yet']]);
    renderMarket(data);
  }
  render(REPORT);

  let exampleOn = false;
  $('exampleToggle').addEventListener('click', () => {
    exampleOn = !exampleOn;
    $('exampleToggle').setAttribute('aria-pressed', String(exampleOn));
    $('exampleToggle').textContent = exampleOn ? 'Hide example' : 'Preview example layout';
    render(exampleOn ? EXAMPLE : REPORT);
  });
  const scrollCards = (dir) => $('damageCarousel').scrollBy({ left: dir * 280, behavior: 'smooth' });
  $('damagePrev').addEventListener('click', () => scrollCards(-1));
  $('damageNext').addEventListener('click', () => scrollCards(1));

  // VIN form: validate, copy, hand off to Automano (no documented VIN param).
  const form = $('vinForm'), input = $('reportVin'), message = $('vinMessage');
  const clean = (v) => String(v || '').toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '').slice(0, 17);
  const valid = (vin) => /^[A-HJ-NPR-Z0-9]{17}$/.test(vin);
  const fromQuery = clean(new URLSearchParams(window.location.search).get('vin'));
  if (fromQuery) {
    input.value = fromQuery;
    message.textContent = valid(fromQuery)
      ? 'VIN loaded from the listing. Press Check VIN to continue to the provider.'
      : 'The VIN in the link is incomplete. Check it before continuing.';
  }
  input.addEventListener('input', () => {
    input.value = clean(input.value);
    const left = 17 - input.value.length;
    message.textContent = left > 0 ? `${input.value.length} of 17 characters · ${left} to go.` : 'VIN complete. Press Check VIN to continue.';
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const vin = clean(input.value); input.value = vin;
    if (!valid(vin)) { message.textContent = 'Enter a valid 17-character VIN. The letters I, O and Q are not used.'; input.focus(); return; }
    let copied = false;
    try { await navigator.clipboard.writeText(vin); copied = true; } catch (_) { /* manual copy */ }
    const opened = window.open('https://automano.com/en-gb/car-history-check?aff=cars-marketplace-pages-dev', '_blank', 'noopener');
    message.textContent = !opened
      ? 'VIN format is valid' + (copied ? ' and copied' : '') + '. Your browser blocked the new tab — use the Automano button below.'
      : 'VIN format is valid' + (copied ? ' and copied — paste it on Automano.' : '. Enter it on Automano.') + ' No history data has been generated by MecanoCars.';
  });
})();
