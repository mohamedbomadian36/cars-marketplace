// Catalogue search/filter (progressive enhancement; cards are static HTML for SEO)
(function () {
  var search = document.getElementById('catSearch');
  var sub = document.getElementById('catSub');
  var grid = document.getElementById('catGrid');
  if (!search || !grid) return;
  var count = document.getElementById('catCount');
  var empty = document.getElementById('catEmpty');
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.pcard'));
  function apply() {
    var q = search.value.trim().toLowerCase();
    var s = sub ? sub.value : '';
    var shown = 0;
    cards.forEach(function (c) {
      var ok = (!q || c.dataset.search.indexOf(q) !== -1) && (!s || c.dataset.sub === s);
      c.hidden = !ok;
      if (ok) shown++;
    });
    if (count) count.textContent = shown + ' resultaten';
    if (empty) empty.hidden = shown !== 0;
  }
  var q0=new URLSearchParams(location.search).get('q'); if(q0){search.value=q0; apply();}
  search.addEventListener('input', apply);
  if (sub) sub.addEventListener('change', apply);
})();
