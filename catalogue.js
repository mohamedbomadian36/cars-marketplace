// Catalogue search, filtering and sorting (progressive enhancement; cards remain SEO-readable).
(function () {
  'use strict';
  var search = document.getElementById('catSearch'), grid = document.getElementById('catGrid');
  if (!search || !grid) return;
  var sub=document.getElementById('catSub'), kind=document.getElementById('catKind');
  var sort=document.getElementById('catSort'), clear=document.getElementById('catClear');
  var count=document.getElementById('catCount'), empty=document.getElementById('catEmpty');
  var cards=Array.prototype.slice.call(grid.querySelectorAll('.pcard')), total=cards.length;
  var normal=function(v){return String(v||'').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');};
  function apply(){
    var q=normal(search.value.trim()), s=sub?sub.value:'', k=kind?kind.value:'';
    var visible=cards.filter(function(card){
      var text=normal(card.dataset.search||card.textContent), direct=!!card.querySelector('a[href*="/dp/"]');
      var ok=(!q||text.indexOf(q)!==-1)&&(!s||card.dataset.sub===s)&&(!k||(k==='product'?direct:!direct));
      card.hidden=!ok; return ok;
    });
    if(sort&&sort.value){visible.sort(function(a,b){
      var at=(a.querySelector('h3')||a).textContent.trim(),bt=(b.querySelector('h3')||b).textContent.trim();
      return sort.value==='za'?bt.localeCompare(at):at.localeCompare(bt);
    });visible.forEach(function(card){grid.appendChild(card);});}
    if(count)count.textContent=visible.length.toLocaleString()+' van '+total.toLocaleString()+' resultaten';
    if(empty)empty.hidden=visible.length!==0;
    if(clear)clear.hidden=!(search.value||(sub&&sub.value)||(kind&&kind.value)||(sort&&sort.value));
  }
  search.addEventListener('input',apply);
  [sub,kind,sort].forEach(function(el){if(el)el.addEventListener('change',apply);});
  if(clear)clear.addEventListener('click',function(){
    search.value='';if(sub)sub.value='';if(kind)kind.value='';if(sort)sort.value='';apply();search.focus();
  });
  apply();
  var fitment=document.getElementById('fitmentForm');
  if(fitment)fitment.addEventListener('submit',function(event){
    event.preventDefault();
    var values=new FormData(fitment), make=String(values.get('make')||'').trim();
    var model=String(values.get('model')||'').trim(), year=String(values.get('year')||'').trim();
    var engine=String(values.get('engine')||'').trim(), part=String(values.get('part')||'').trim();
    if(!make||!model||!/^\\d{4}$/.test(year)||!part)return;
    var query=[make,model,year,engine,part,'auto onderdeel','onderdeelnummer OE'].filter(Boolean).join(' ');
    var url='https://www.amazon.nl/s?k='+encodeURIComponent(query)+'&tag=mecanocarseu-21';
    var status=document.getElementById('fitmentStatus');
    if(status)status.textContent='Search prepared. Check OE number and exact fitment before ordering.';
    window.open(url,'_blank','noopener,noreferrer');
  });
  document.querySelectorAll('[data-part]').forEach(function(button){
    button.addEventListener('click',function(){
      var input=document.getElementById('vehiclePart');
      if(input){input.value=button.dataset.part||'';input.focus();}
      var form=document.getElementById('fitmentForm');
      if(form)form.scrollIntoView({behavior:'smooth',block:'center'});
    });
  });
})();