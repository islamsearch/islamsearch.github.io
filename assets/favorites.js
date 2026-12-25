/* صفحة المفضلة — تقرأ نفس مفتاح localStorage الذي يكتبه القلب في المكتبة. */
(function () {
  'use strict';
  var list = document.getElementById('fav-list');
  var empty = document.getElementById('fav-empty');
  var count = document.getElementById('fav-count');
  if (!list || !window.QV_FAV) return;

  function paint() {
    var urls = window.QV_FAV.read().slice().reverse();
    window.QV_FAV.load().then(function (d) {
      var flat = (d && d.flat) || [];
      var map = {};
      flat.forEach(function (x) { map[x.u] = x; });
      list.innerHTML = '';
      var n = 0;
      urls.forEach(function (u) {
        if (!map[u]) return;
        list.appendChild(window.QV_FAV.card(map[u]));
        n++;
      });
      list.hidden = n === 0;
      empty.hidden = n > 0;
      if (count) count.textContent = String(n);
      var dg = document.getElementById('fav-diag');
      if (dg && window.QV_FAV_DIAG) {
        dg.textContent = 'تشخيص: اتفحص ' + window.QV_FAV_DIAG.scanned + ' مفتاح — اتلقط ' +
          window.QV_FAV_DIAG.captured.length + ' (' + (window.QV_FAV_DIAG.captured.join(', ') || 'مفيش') +
          ') — روابط: ' + window.QV_FAV_DIAG.urls;
      }
    }).catch(function () {
      empty.hidden = false;
    });
  }
  document.addEventListener('qv-fav-change', paint);
  paint();
})();
