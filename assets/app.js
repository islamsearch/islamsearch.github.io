/* قُرّاء القرآن — تفاعل بسيط بلا مكتبات */
(function () {
  'use strict';
  var drawer = document.querySelector('.qv-drawer');
  var overlay = document.querySelector('.qv-overlay');
  var toggle = document.querySelector('.qv-nav-toggle');
  var closeBtn = document.querySelector('.qv-drawer-close');

  function place() {
    if (!drawer || !toggle) return;
    var r = toggle.getBoundingClientRect();
    var w = Math.min(320, window.innerWidth - 16);
    var left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
    drawer.style.width = w + 'px';
    drawer.style.left = left + 'px';
    drawer.style.right = 'auto';
    drawer.style.top = Math.round(r.bottom + 6) + 'px';
  }
  function setOpen(open) {
    if (!drawer) return;
    if (open) place();
    drawer.classList.toggle('qv-open', open);
    if (overlay) overlay.classList.toggle('qv-open', open);
    drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (toggle) toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var f = drawer.querySelector('a, button');
      if (f) f.focus();
    } else if (toggle) {
      toggle.focus();
    }
  }
  if (drawer && toggle) {
    toggle.addEventListener('click', function () {
      setOpen(!drawer.classList.contains('qv-open'));
    });
  }
  if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
  window.addEventListener('resize', function () {
    if (drawer && drawer.classList.contains('qv-open')) place();
  });
  window.addEventListener('scroll', function () {
    if (drawer && drawer.classList.contains('qv-open')) setOpen(false);
  }, { passive: true });
  if (overlay) overlay.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && drawer && drawer.classList.contains('qv-open')) setOpen(false);
  });

  var search = document.querySelector('.qv-search');
  if (search) {
    search.addEventListener('submit', function (e) {
      var q = search.querySelector('input[name="q"]');
      if (q && !q.value.trim()) { e.preventDefault(); q.focus(); }
    });
  }
})();

/* تبديل الوضع الليلي/النهاري */
(function () {
  var btn = document.querySelector('.qv-mode');
  if (!btn) return;
  function paint(m) { btn.textContent = m === 'dark' ? '☀' : '☾'; btn.setAttribute('aria-pressed', m === 'light' ? 'true' : 'false'); }
  paint(document.documentElement.getAttribute('data-mode') || 'dark');
  btn.addEventListener('click', function () {
    var m = document.documentElement.getAttribute('data-mode') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-mode', m);
    try { localStorage.setItem('qv-mode', m); } catch (e) {}
    paint(m);
  });
})();
