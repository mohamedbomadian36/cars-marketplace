import { createRequire } from 'node:module';
const core = createRequire(import.meta.url)('./core.js');
let pass = 0, fail = 0;
const t = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };
// Known-valid check digit VIN (NHTSA example structure)
t('vin ok format', core.validateVin('1HGCM82633A004352').ok === true);
t('vin checksum match', core.validateVin('1HGCM82633A004352').checksum.match === true);
t('vin rejects I/O/Q', core.validateVin('1HGCM82633A00435I').ok === false);
t('vin rejects short', core.validateVin('ABC123').ok === false);
t('commission 3000 -> 4% min', core.commission(3000).fee === 120);
t('commission 10000 -> 3%', core.commission(10000).fee === 300);
t('commission cap 999', core.commission(100000).fee === 999);
t('commission floor 99', core.commission(1000).fee === 99);
t('commission invalid', core.commission(0) === null);
const cars = [
  {make:'VW',model:'Golf',year:2018,price:12000,km:90000,country:'NL',fuel:'diesel',status:'active'},
  {make:'Renault',model:'Clio',year:2020,price:9000,km:50000,country:'FR',fuel:'petrol',status:'active'},
  {make:'VW',model:'Polo',year:2015,price:6000,km:140000,country:'NL',fuel:'petrol',status:'sold'}];
t('filter make', core.filterListings(cars,{make:'vw'}).length === 1);
t('filter country+price', core.filterListings(cars,{country:'NL',priceMax:20000}).length === 1);
t('filter km', core.filterListings(cars,{kmMax:60000}).length === 1);
t('listing needs photo', core.validateListing({make:'VW',model:'Golf',year:2018,price:1,km:1,country:'NL',photos:[]}).length === 1);
t('listing ok', core.validateListing({make:'VW',model:'Golf',year:2018,price:1,km:1,country:'NL',photos:['x']}).length === 0);
t('partners 12 verified', core.PARTNERS.length===12 && core.PARTNERS.every(p=>p.infoUrl.startsWith('https://')));
t('affiliate fallback info not earning', core.affiliateUrl('carvertical',{}).tracked===false);
t('affiliate saved link tracked', core.affiliateUrl('eurococ',{eurococ:'https://example.com/?a=1'}).tracked===true);
t('affiliate rejects javascript', core.affiliateUrl('eurococ',{eurococ:'javascript:alert(1)'}).tracked===false);
t('click earns zero', core.clickRecord('certifycar','listing',1,true).commissionEur===0);
t('commission needs confirmation ref', core.commissionRecord('eurococ',20,'')===null);
t('commission confirmed ok', core.commissionRecord('eurococ',20,'ORD-1').amountEur===20);
const tot=core.affiliateTotals([core.clickRecord('eurococ','x',null,true)], [core.commissionRecord('eurococ',20,'ORD-1')]);
t('totals clicks vs confirmed separate', tot.clicks===1 && tot.confirmedCommissionEur===20);
t('sort price asc', core.sortListings(cars,'price-asc')[0].model==='Polo');
t('sort price desc', core.sortListings(cars,'price-desc')[0].model==='Golf');
t('sort km asc', core.sortListings(cars,'km-asc')[0].model==='Clio');
t('sort does not mutate', cars[0].model==='Golf');
console.log(`${pass}/${pass+fail} tests passed`);
process.exit(fail ? 1 : 0);
