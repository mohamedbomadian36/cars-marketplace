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
      if (f.make && c.make.toLowerCase().indexOf(f.make.toLowerCase()) < 0) return false;
      if (f.model && c.model.toLowerCase().indexOf(f.model.toLowerCase()) < 0) return false;
      if (f.country && c.country !== f.country) return false;
      if (f.fuel && c.fuel !== f.fuel) return false;
      if (f.yearMin && c.year < f.yearMin) return false;
      if (f.yearMax && c.year > f.yearMax) return false;
      if (f.priceMax && c.price > f.priceMax) return false;
      if (f.kmMax && c.km > f.kmMax) return false;
      return true;
    });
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
  var api = {validateVin:validateVin, commission:commission,
    filterListings:filterListings, validateListing:validateListing};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MecanoCarsCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
