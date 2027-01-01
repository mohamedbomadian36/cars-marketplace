// Catalogue search, filtering and sorting (progressive enhancement; cards remain SEO-readable).
(function () {
  'use strict';
  var search = document.getElementById('catSearch'), grid = document.getElementById('catGrid');
  if (search && grid) {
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
  }
  var makeSelect=document.getElementById('vehicleMake');
  var yearSelect=document.getElementById('vehicleYear');
  var modelInput=document.getElementById('vehicleModel');
  var modelList=document.getElementById('vehicleModels');
  var modelStatus=document.getElementById('vehicleModelStatus');
  var modelRequest=0;
  function loadVehicleModels(){
    if(!makeSelect||!yearSelect||!modelInput||!modelList)return;
    var make=makeSelect.value, year=yearSelect.value, request=++modelRequest;
    modelList.innerHTML=''; modelInput.value='';
    if(!make||!year){if(modelStatus)modelStatus.textContent='Choose make and year to load available models.';return;}
    if(modelStatus)modelStatus.textContent='Loading model names from NHTSA vPIC…';
    var url='https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/'+encodeURIComponent(make)+'/modelyear/'+encodeURIComponent(year)+'?format=json';
    fetch(url,{headers:{Accept:'application/json'}}).then(function(response){
      if(!response.ok)throw new Error('Vehicle data service returned '+response.status);
      return response.json();
    }).then(function(data){
      if(request!==modelRequest)return;
      var results=Array.isArray(data.Results)?data.Results:[];
      var seen={};
      results.forEach(function(item){
        var name=String(item.Model_Name||'').trim();
        if(name&&!seen[name.toLowerCase()]){seen[name.toLowerCase()]=true;var option=document.createElement('option');option.value=name;modelList.appendChild(option);}
      });
      if(modelStatus)modelStatus.textContent=results.length
        ? modelList.children.length+' model names loaded from NHTSA vPIC. If your exact EU model is missing, type it manually.'
        : 'No models returned for this make/year. You can still type the exact model manually.';
    }).catch(function(){
      if(request!==modelRequest)return;
      if(modelStatus)modelStatus.textContent='Vehicle model data is temporarily unavailable. You can type the exact model manually.';
    });
  }
  if(makeSelect)makeSelect.addEventListener('change',loadVehicleModels);
  if(yearSelect)yearSelect.addEventListener('change',loadVehicleModels);

  // RDW open data kenteken lookup (opendata.rdw.nl, free, no key).
  // Fills make/model/year + shows fuel/engine facts. Never a fitment claim.
  var regInput=document.getElementById('vehicleReg'), rdwBtn=document.getElementById('rdwLookup');
  var rdwStatus=document.getElementById('rdwStatus'), rdwResult=document.getElementById('rdwResult');
  function rdwPlate(v){return String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}
  function rdwTitle(v){return String(v||'').toLowerCase().replace(/\b[a-z]/g,function(c){return c.toUpperCase();});}
  function rdwEsc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function rdwLookup(){
    if(!regInput)return;
    var plate=rdwPlate(regInput.value);
    if(plate.length<4||plate.length>8){if(rdwStatus)rdwStatus.textContent='Enter a valid Dutch registration plate first.';return;}
    regInput.value=plate;
    if(rdwStatus)rdwStatus.textContent='Looking up '+plate+' in RDW open data…';
    if(rdwResult)rdwResult.hidden=true;
    var base='https://opendata.rdw.nl/resource/';
    var q='?kenteken='+encodeURIComponent(plate);
    Promise.all([
      fetch(base+'m9d7-ebf2.json'+q,{headers:{Accept:'application/json'}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}),
      fetch(base+'8ys7-d773.json'+q,{headers:{Accept:'application/json'}}).then(function(r){return r.ok?r.json():[];}).catch(function(){return [];})
    ]).then(function(all){
      var v=(all[0]||[])[0], fuels=all[1]||[];
      if(!v){if(rdwStatus)rdwStatus.textContent='No RDW record found for '+plate+'. Check the plate or select the vehicle manually.';return;}
      var make=rdwTitle(v.merk), model=rdwTitle(String(v.handelsbenaming||'').replace(new RegExp('^'+String(v.merk||'')+'\\s+','i'),''));
      var year=String(v.datum_eerste_toelating||'').slice(0,4);
      if(makeSelect){for(var i=0;i<makeSelect.options.length;i++){if(makeSelect.options[i].value.toLowerCase()===make.toLowerCase()){makeSelect.value=makeSelect.options[i].value;break;}}}
      if(yearSelect&&/^\d{4}$/.test(year))yearSelect.value=year;
      if(modelInput&&model)modelInput.value=model;
      var f=fuels[0]||{};
      var facts=[['Make',make],['Model',model],['First registration',year],['Fuel',f.brandstof_omschrijving],
        ['Engine capacity',v.cilinderinhoud?v.cilinderinhoud+' cc':''],['Cylinders',v.aantal_cilinders],
        ['Power',f.nettomaximumvermogen?Math.round(parseFloat(f.nettomaximumvermogen))+' kW':''],
        ['Body',v.inrichting],['Colour',rdwTitle(v.eerste_kleur)],
        ['APK expiry',String(v.vervaldatum_apk||'').replace(/(\d{4})(\d{2})(\d{2})/,'$3-$2-$1')]];
      if(rdwResult){rdwResult.innerHTML='<strong>RDW: '+rdwEsc(plate)+'</strong><dl>'+
        facts.filter(function(x){return x[1];}).map(function(x){return '<div><dt>'+rdwEsc(x[0])+'</dt><dd>'+rdwEsc(x[1])+'</dd></div>';}).join('')+
        '</dl><p>Source: RDW open data. Engine code is not in RDW data — type it manually below. This does not confirm part fitment; always check the OE number.</p>';
        rdwResult.hidden=false;}
      if(rdwStatus)rdwStatus.textContent='RDW vehicle found — make, model and year filled in. Add the part name or OE number to search.';
      var part=document.getElementById('vehiclePart'); if(part)part.focus();
    }).catch(function(){
      if(rdwStatus)rdwStatus.textContent='RDW lookup is temporarily unavailable. Select the vehicle manually.';
    });
  }
  if(rdwBtn)rdwBtn.addEventListener('click',rdwLookup);
  if(regInput)regInput.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();rdwLookup();}});
  var fitment=document.getElementById('fitmentForm');
  if(fitment)fitment.addEventListener('submit',function(event){
    event.preventDefault();
    var values=new FormData(fitment), make=String(values.get('make')||'').trim();
    var model=String(values.get('model')||'').trim(), year=String(values.get('year')||'').trim();
    var engine=String(values.get('engine')||'').trim(), part=String(values.get('part')||'').trim();
    if(!make||!model||!/^\\d{4}$/.test(year)||!part)return;
    var query=[make,model,year,engine,part,'auto onderdeel','onderdeelnummer OE'].filter(Boolean).join(' ');
    var shop=String(values.get('shop')||'amazon');
    var url=shop==='aliexpress'?'https://www.aliexpress.com/wholesale?SearchText='+encodeURIComponent(query)
      :shop==='autodoc'?'https://www.autodoc.nl/'
      :'https://www.amazon.nl/s?k='+encodeURIComponent(query)+'&tag=mecanocarseu-21';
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