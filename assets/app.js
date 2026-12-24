/* قُرّاء القرآن — تفاعل بسيط بلا مكتبات */
(function () {
  'use strict';
  var nav = document.querySelector('.qv-nav');
  var toggle = document.querySelector('.qv-nav-toggle');
  if (nav && toggle) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('qv-open');
      document.body.classList.toggle('qv-nav-lock', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  var search = document.querySelector('.qv-search');
  if (search) {
    search.addEventListener('submit', function (e) {
      var q = search.querySelector('input[name="q"]');
      if (q && !q.value.trim()) { e.preventDefault(); q.focus(); }
    });
  }
})();
