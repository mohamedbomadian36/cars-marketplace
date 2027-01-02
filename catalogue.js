// Catalogue search/filter (progressive enhancement; cards are static HTML for SEO)
(function(){var grid=document.getElementById('catGrid');if(!grid)return;
var els={search:document.getElementById('catSearch'),sub:document.getElementById('catSub'),kind:document.getElementById('catKind'),brand:document.getElementById('catBrand'),series:document.getElementById('catSeries'),sort:document.getElementById('catSort')};
var count=document.getElementById('catCount'),empty=document.getElementById('catEmpty'),clear=document.getElementById('catClear');
var cards=Array.prototype.slice.call(grid.querySelectorAll('.pcard'));
function apply(){var q=els.search?els.search.value.trim().toLowerCase():'',shown=0;
cards.forEach(function(c){var ok=(!q||c.dataset.search.indexOf(q)!==-1)&&(!els.sub||!els.sub.value||c.dataset.sub===els.sub.value)&&(!els.kind||!els.kind.value||c.dataset.kind===els.kind.value)&&(!els.brand||!els.brand.value||c.dataset.brand===els.brand.value)&&(!els.series||!els.series.value||c.dataset.series===els.series.value);c.hidden=!ok;if(ok)shown++;});
if(els.sort&&els.sort.value){cards.slice().sort(function(a,b){return els.sort.value==='az'?a.dataset.search.localeCompare(b.dataset.search):b.dataset.search.localeCompare(a.dataset.search)}).forEach(function(c){grid.appendChild(c)});}
if(count)count.textContent=shown+' resultaten';if(empty)empty.hidden=shown!==0;
if(clear)clear.hidden=!(q||(els.sub&&els.sub.value)||(els.kind&&els.kind.value)||(els.brand&&els.brand.value)||(els.series&&els.series.value));}
var q0=new URLSearchParams(location.search).get('q');if(q0&&els.search)els.search.value=q0;
Object.keys(els).forEach(function(k){if(els[k])els[k].addEventListener(k==='search'?'input':'change',apply)});
if(clear)clear.addEventListener('click',function(){Object.keys(els).forEach(function(k){if(els[k])els[k].value=''});apply()});
apply();})();
