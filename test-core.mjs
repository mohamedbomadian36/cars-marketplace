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

t('small photo kept as-is', core.photoPlan({type:'image/jpeg',size:500000}).action==='keep');
t('large phone photo compressed, not rejected', core.photoPlan({type:'image/jpeg',size:8*1024*1024}).action==='compress');
t('HEIC rejected with guidance', core.photoPlan({type:'image/heic',size:1000}).ok===false);
t('oversized original rejected', core.photoPlan({type:'image/png',size:31*1024*1024}).ok===false);
t('scaled dimensions cap longest side', JSON.stringify(core.scaledDimensions(4000,3000,1600))===JSON.stringify({width:1600,height:1200}));
t('scaled dimensions never upscale', JSON.stringify(core.scaledDimensions(800,600,1600))===JSON.stringify({width:800,height:600}));
t('share url carries listing id', core.listingShareUrl('https://cars-marketplace.pages.dev/','abc 1')==='https://cars-marketplace.pages.dev/listings.html?listing=abc%201');
t('share text has car and link', core.listingShareText({year:2019,make:'VW',model:'Golf',price:12000,city:'Rotterdam',country:'NL'},'https://x.test/l').includes('2019 VW Golf'));
console.log(`${pass}/${pass+fail} tests passed`);
process.exit(fail ? 1 : 0);
