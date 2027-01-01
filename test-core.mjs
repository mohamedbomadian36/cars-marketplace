import { createRequire } from 'node:module';
const core = createRequire(import.meta.url)('./core.js');
let pass = 0, fail = 0;
const t = (name, cond) => { cond ? pass++ : (fail++, console.log('FAIL', name)); };
t('EU VIN format', core.validateVin('1HGCM82633A004352').ok === true);
t('VIN checksum advisory match', core.validateVin('1HGCM82633A004352').checksum.match === true);
t('VIN rejects I/O/Q', core.validateVin('1HGCM82633A00435I').ok === false);
t('VIN rejects short', core.validateVin('ABC123').ok === false);
t('Netherlands allowed', core.isEuropeanCountry('NL'));
t('Spain allowed', core.isEuropeanCountry('ES'));
t('United Kingdom allowed', core.isEuropeanCountry('GB'));
t('United States rejected', !core.isEuropeanCountry('US'));
const cars = [
 {make:'VW',model:'Golf',year:2018,price:12000,km:90000,country:'NL',fuel:'diesel',status:'active'},
 {make:'Renault',model:'Clio',year:2020,price:9000,km:50000,country:'FR',fuel:'petrol',status:'active'},
 {make:'Toyota',model:'Camry',year:2021,price:18000,km:40000,country:'US',fuel:'hybrid',status:'active'}
];
t('filter make', core.filterListings(cars,{make:'vw'}).length === 1);
t('filter country and price', core.filterListings(cars,{country:'NL',priceMax:20000}).length === 1);
t('non-European listing excluded', core.filterListings(cars,{}).length === 2);
t('filter mileage', core.filterListings(cars,{kmMax:60000}).length === 1);
t('listing needs genuine photo', core.validateListing({make:'VW',model:'Golf',year:2018,price:1,km:1,country:'NL',photos:[]}).length === 1);
t('listing rejects non-European country', core.validateListing({make:'VW',model:'Golf',year:2018,price:1,km:1,country:'US',photos:['x']}).includes('country: Europe only'));
t('European listing valid', core.validateListing({make:'VW',model:'Golf',year:2018,price:1,km:1,country:'NL',photos:['x']}).length === 0);
t('sort price asc', core.sortListings(cars,'price-asc')[0].model==='Clio');
t('sort price desc', core.sortListings(cars,'price-desc')[0].model==='Camry');
t('sort km asc', core.sortListings(cars,'km-asc')[0].model==='Camry');
console.log(`${pass}/${pass+fail} tests passed`);
process.exit(fail ? 1 : 0);
