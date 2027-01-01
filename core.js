// MecanoCars core logic — pure, testable, no fake data.
(function (root) {
  'use strict';
  // ISO 3779 VIN: 17 chars, no I/O/Q. Check digit (pos 9) is mandatory in
  // North America; many EU VINs do not use it, so checksum is ADVISORY only.
  var TRANS = {A:1,B:2,C:3,D:4,E:5,F:6,G:7,H:8,J:1,K:2,L:3,M:4,N:5,P:7,R:9,S:2,T:3,U:4,V:5,W:6,X:7,Y:8,Z:9,
    '0':0,'1':1,'2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9};
  var WEIGHTS = [8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
  function validateVin(vin) {
    var v = String(vin || '').toUpperCase().replace(/[\s-]/g, '');
    if (v.length !== 17) return {ok:false, vin:v, reason:'length', checksum:null};
    if (/[IOQ]/.test(v) || !/^[A-HJ-NPR-Z0-9]{17}$/.test(v))
      return {ok:false, vin:v, reason:'characters', checksum:null};
    var sum = 0;
    for (var i = 0; i < 17; i++) sum += TRANS[v[i]] * WEIGHTS[i];
    var rem = sum % 11, expected = rem === 10 ? 'X' : String(rem);
    return {ok:true, vin:v, reason:null,
      checksum:{expected:expected, actual:v[8], match:expected === v[8],
        note:'Advisory only: EU VINs may not carry a check digit.'}};
  }
  // PROPOSED commission — not agreed pricing. Transparent tiers.
  function commission(priceEur) {
    var p = Number(priceEur);
    if (!isFinite(p) || p <= 0) return null;
    var rate = p < 5000 ? 0.04 : p < 20000 ? 0.03 : 0.02;
    var fee = Math.round(Math.min(999, Math.max(99, p * rate)) * 100) / 100;
    return {price:p, rate:rate, fee:fee, sellerReceives:Math.round((p - fee) * 100) / 100,
      label:'PROPOSED — final commission to be confirmed by owner'};
  }
  function filterListings(list, f) {
    f = f || {};
    return (list || []).filter(function (c) {
      if (c.status !== 'active' && !f.includeAll) return false;
      if (f.make && String(c.make||'').toLowerCase().indexOf(f.make.toLowerCase()) < 0) return false;
      if (f.model && String(c.model||'').toLowerCase().indexOf(f.model.toLowerCase()) < 0) return false;
      if (f.country && c.country !== f.country) return false;
      if (f.fuel && c.fuel !== f.fuel) return false;
      if (f.yearMin && c.year < f.yearMin) return false;
      if (f.yearMax && c.year > f.yearMax) return false;
      if (f.priceMax && c.price > f.priceMax) return false;
      if (f.kmMax && c.km > f.kmMax) return false;
      return true;
    });
  }
  function sortListings(list, mode) {
    var out = (list || []).slice();
    var by = {
      'newest': function(a,b){ return String(b.created||'').localeCompare(String(a.created||'')); },
      'price-asc': function(a,b){ return a.price - b.price; },
      'price-desc': function(a,b){ return b.price - a.price; },
      'year-desc': function(a,b){ return b.year - a.year; },
      'km-asc': function(a,b){ return a.km - b.km; }
    };
    return out.sort(by[mode] || by.newest);
  }
  function validateListing(c) {
    var errs = [];
    if (!c.make) errs.push('make');
    if (!c.model) errs.push('model');
    if (!(c.year >= 1950 && c.year <= new Date().getFullYear() + 1)) errs.push('year');
    if (!(c.price > 0)) errs.push('price');
    if (!(c.km >= 0)) errs.push('km');
    if (!c.country) errs.push('country');
    if (!c.photos || !c.photos.length) errs.push('photos: at least one genuine photo required');
    if (c.vin && !validateVin(c.vin).ok) errs.push('vin format');
    return errs;
  }
  // Partner services — terms verified on each partner's official affiliate
  // page 2027-01-01. Automano approved 2027-01-01 (aff link in app.js);
  // EUROCOC/carVertical/CertifyCar/VehicleScore/Motorscan applications
  // pending review; others not yet joined. infoUrl is the
  // official programme page; a commission is only possible after the owner
  // joins and saves his own tracking link, and only counted when the partner
  // confirms a completed purchase (never on click).
  var PARTNERS = [
    {id:'carvertical', name:'carVertical', service:'Check vehicle history',
     category:'history', infoUrl:'https://www.carvertical.com/affiliate-program',
     terms:'Commission per report bought via your link; rate agreed on joining; 90-day cookie; monthly payout bank/PayPal from €50. Free to join.'},
    {id:'eurococ', name:'EUROCOC', service:'Order Certificate of Conformity (COC)',
     category:'coc', infoUrl:'https://www.eurococ.eu/en/affiliate/',
     terms:'Up to €20 per completed purchase; 60-day cookie; free to join; paid by the 15th for previous month, minimum payout €100.'},
    {id:'certifycar', name:'CertifyCar', service:'Book an independent inspection',
     category:'inspection', infoUrl:'https://certifycar.eu/en/affiliate-partners/',
     terms:'Commission per order via partner code in link (?partner=YOURCODE, no cookies); amount/payout agreed on activation.'},
    {id:'wijkopenautos', name:'wijkopenautos.nl', service:'Sell your car to a buyer (NL)',
     category:'sell-to-buyer', infoUrl:'https://www.wijkopenautos.nl/affiliate-en/',
     terms:'€100 per valid booking on Awin listing (customer completes appointment and sells car); 30-day cookie. Direct partner page also offers custom terms.'},
    {id:'webuyanycar', name:'webuyanycar (UK)', service:'Sell your car to a buyer (UK)',
     category:'sell-to-buyer', infoUrl:'https://www.webuyanycar.com/we-buy-any-car-uk-affiliate-programme/',
     terms:'CPA commission when a referred customer sells their car; programme via Rakuten; brand-term bidding prohibited.'},
    {id:'eurocarparts', name:'Euro Car Parts (UK)', service:'Find parts for this car',
     category:'parts', infoUrl:'https://www.eurocarparts.com/affiliate-program',
     terms:'Commission on every sale via tracking links; free to join via Affiliate Window (Awin); approval required.'},
    {id:'vinpie', name:'VINpie', service:'Check vehicle history',
     category:'history', infoUrl:'https://www.vinpie.com/partner-program',
     terms:'50% per report sale; cookie up to 90 days; monthly payout from €30; free registration; relevant automotive audience accepted.'},
    {id:'automano', name:'Automano', service:'Check cross-border vehicle history',
     category:'history', infoUrl:'https://automano.com/en-gb/affiliate',
     terms:'40% per sale; 60-day last-touch cookie; monthly bank transfer; no traffic or payout minimum; EU, UK and US markets; marketplace/listing sites explicitly welcome.'},
    {id:'carverified', name:'CarVerified (UK)', service:'Check UK vehicle history',
     category:'history', infoUrl:'https://carverified.co.uk/affiliate',
     terms:'20% launch commission for partners approved before 18 April 2027; 10% first-report discount for new customers; 90-day attribution; payout from £100; manual approval.'},
    {id:'motorscan', name:'Motorscan (UK)', service:'Check UK tax, MOT and vehicle history',
     category:'history', infoUrl:'https://motorscan.co.uk/affiliate-programme',
     terms:'Up to 40% commission; 90-day cookie; £30 minimum withdrawal; UK-focused; successful paid referrals only.'},
    {id:'vehiclescore', name:'VehicleScore (UK)', service:'Check UK vehicle history',
     category:'history', infoUrl:'https://vehiclescore.co.uk/affiliate-programme',
     terms:'Current official programme page says commission rate and attribution terms are not yet publicly live; applications reviewed manually. Treat as enquiry only until written terms are issued.'},
    {id:'carvx', name:'CAR VX (Japan-focused)', service:'Check Japan vehicle history',
     category:'history', infoUrl:'https://carvx.jp/affiliate-program',
     terms:'Free affiliate programme and commission per report sale; official page describes a Japan-focused vehicle-history service. Not prioritised for European vehicle coverage.'},
  ];
  function partnerById(id){ for (var i=0;i<PARTNERS.length;i++) if(PARTNERS[i].id===id) return PARTNERS[i]; return null; }
  // Owner-saved tracking link wins; otherwise official programme page.
  // Only https links are accepted (blocks javascript:/data: injection).
  function affiliateUrl(partnerId, savedLinks) {
    var p = partnerById(partnerId); if (!p) return null;
    var saved = savedLinks && savedLinks[partnerId];
    if (saved && /^https:\/\/[^\s]+$/.test(String(saved).trim()))
      return {url:String(saved).trim(), tracked:true, partner:p};
    return {url:p.infoUrl, tracked:false, partner:p};
  }
  // A click is a click — it never creates commission.
  function clickRecord(partnerId, placement, listingId, tracked, at) {
    if (!partnerById(partnerId)) return null;
    return {partner:partnerId, placement:String(placement||'general'),
      listingId:listingId||null, tracked:!!tracked,
      at:at||new Date().toISOString(), commissionEur:0, status:'click-only'};
  }
  // Commission enters the ledger ONLY with a partner confirmation reference.
  function commissionRecord(partnerId, amountEur, confirmationRef, at) {
    var a = Number(amountEur);
    if (!partnerById(partnerId) || !isFinite(a) || a <= 0) return null;
    if (!confirmationRef || !String(confirmationRef).trim()) return null;
    return {partner:partnerId, amountEur:Math.round(a*100)/100,
      confirmationRef:String(confirmationRef).trim(), status:'confirmed-by-partner',
      at:at||new Date().toISOString()};
  }
  function affiliateTotals(clicks, commissions) {
    var byPartner = {};
    (clicks||[]).forEach(function(c){ byPartner[c.partner]=(byPartner[c.partner]||0)+1; });
    var confirmed = (commissions||[]).filter(function(c){return c.status==='confirmed-by-partner';})
      .reduce(function(s,c){return s+c.amountEur;},0);
    return {clicks:(clicks||[]).length, clicksByPartner:byPartner,
      confirmedCommissionEur:Math.round(confirmed*100)/100,
      note:'Clicks earn €0. Only partner-confirmed purchases count.'};
  }
  var api = {validateVin:validateVin, commission:commission,
    filterListings:filterListings, sortListings:sortListings, validateListing:validateListing,
    PARTNERS:PARTNERS, partnerById:partnerById, affiliateUrl:affiliateUrl,
    clickRecord:clickRecord, commissionRecord:commissionRecord,
    affiliateTotals:affiliateTotals};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MecanoCarsCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
