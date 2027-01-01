import {readFileSync} from 'node:fs';
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:(fail++,console.log('FAIL',m))};
const i18n=readFileSync('i18n.js','utf8');
new Function(i18n.replace('window.MecanoI18n','globalThis.MecanoI18n'));
ok(i18n.includes('"Sell your car":"Ven el teu cotxe"'),'ca sell');
ok(i18n.includes('"Sign in":"Inicia sessió"'),'ca signin');
ok(i18n.includes('"Cars for sale across Europe":"Cotxes en venda a tot Europa"'),'ca listings');
ok(i18n.includes('"Spare Parts":"Peces de recanvi"'),'ca catalogue');
ok((i18n.match(/":"/g)||[]).length>150,'dictionary size');
for(const f of ['index.html','sell.html','listings.html','account.html','catalogue.html'])
  ok(readFileSync(f,'utf8').includes('i18n.js'),f+' loads i18n');
console.log(`test-i18n ${pass}/${pass+fail}`);process.exit(fail?1:0);
