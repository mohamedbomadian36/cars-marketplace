// European marketplace core — no seller fees or sale commissions.
(function (root) {
  'use strict';
  var EUROPE_COUNTRIES = ["AL","AD","AT","BY","BE","BA","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IS","IE","IT","LV","LI","LT","LU","MT","MD","MC","ME","NL","MK","NO","PL","PT","RO","SM","RS","SK","SI","ES","SE","CH","UA","GB","VA"];
  var TRANS = {A:1,B:2,C:3,D:4,E:5,F:6,G:7,H:8,J:1,K:2,L:3,M:4,N:5,P:7,R:9,S:2,T:3,U:4,V:5,W:6,X:7,Y:8,Z:9,
    '0':0,'1':1,'2':2,'3':3,'4':4,'5':5,'6':6,'7':7,'8':8,'9':9};
  var WEIGHTS = [8,7,6,5,4,3,2,10,0,9,8,7,6,5,4,3,2];
  function validateVin(vin) {
    var v = String(vin || '').toUpperCase().replace(/[\\s-]/g, '');
    if (v.length !== 17) return {ok:false, vin:v, reason:'length', checksum:null};
    if (/[IOQ]/.test(v) || !/^[A-HJ-NPR-Z0-9]{17}$/.test(v))
      return {ok:false, vin:v, reason:'characters', checksum:null};
    var sum = 0;
    for (var i = 0; i < 17; i++) sum += TRANS[v[i]] * WEIGHTS[i];
    var rem = sum % 11, expected = rem === 10 ? 'X' : String(rem);
    return {ok:true, vin:v, reason:null, checksum:{expected:expected, actual:v[8],
      match:expected === v[8], note:'Advisory only: EU VINs may not carry a check digit.'}};
  }
  function isEuropeanCountry(code) { return EUROPE_COUNTRIES.indexOf(String(code || '').toUpperCase()) !== -1; }
  function filterListings(list, f) {
    f = f || {};
    return (list || []).filter(function (c) {
      if (c.status !== 'active' && !f.includeAll) return false;
      if (!isEuropeanCountry(c.country)) return false;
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
      newest: function(a,b){ return String(b.created||'').localeCompare(String(a.created||'')); },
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
    if (!isEuropeanCountry(c.country)) errs.push('country: Europe only');
    if (!c.photos || !c.photos.length) errs.push('photos: at least one genuine photo required');
    if (c.vin && !validateVin(c.vin).ok) errs.push('vin format');
    return errs;
  }

  var MAX_PHOTO_BYTES = 4 * 1024 * 1024;
  var MAX_ORIGINAL_PHOTO_BYTES = 30 * 1024 * 1024;
  var PHOTO_TYPES = ['image/jpeg','image/png','image/webp'];
  function photoPlan(file) {
    var type = String((file && file.type) || '').toLowerCase();
    var size = Number(file && file.size) || 0;
    if (PHOTO_TYPES.indexOf(type) === -1)
      return {ok:false, action:'reject', reason:'Only JPG, PNG or WebP photos are accepted. If your phone saved HEIC, export or screenshot it as JPG first.'};
    if (!size) return {ok:false, action:'reject', reason:'That photo file is empty.'};
    if (size > MAX_ORIGINAL_PHOTO_BYTES)
      return {ok:false, action:'reject', reason:'That photo is over 30 MB. Choose a smaller copy.'};
    return {ok:true, action: size > 900 * 1024 ? 'compress' : 'keep', reason:null};
  }
  function scaledDimensions(width, height, maxSide) {
    var w = Number(width) || 0, h = Number(height) || 0, m = Number(maxSide) || 1600;
    if (!w || !h) return {width:0, height:0};
    var scale = Math.min(1, m / Math.max(w, h));
    return {width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale))};
  }
  function listingShareUrl(origin, id) {
    return String(origin || '').replace(/\/$/, '') + '/listings.html?listing=' + encodeURIComponent(String(id || ''));
  }
  function listingShareText(c, url) {
    var title = [c && c.year, c && c.make, c && c.model].filter(Boolean).join(' ');
    var price = c && c.price ? ' — \u20ac' + Number(c.price).toLocaleString('en-IE') : '';
    var place = c && c.city ? ' in ' + c.city + (c.country ? ', ' + c.country : '') : '';
    return title + price + place + ' on MecanoCars: ' + url;
  }
  var api = {EUROPE_COUNTRIES:EUROPE_COUNTRIES, isEuropeanCountry:isEuropeanCountry,
    validateVin:validateVin, filterListings:filterListings, sortListings:sortListings,
    validateListing:validateListing, photoPlan:photoPlan, scaledDimensions:scaledDimensions,
    listingShareUrl:listingShareUrl, listingShareText:listingShareText,
    MAX_PHOTO_BYTES:MAX_PHOTO_BYTES, MAX_ORIGINAL_PHOTO_BYTES:MAX_ORIGINAL_PHOTO_BYTES};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MecanoCarsCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
