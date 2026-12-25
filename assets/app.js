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

/* شارة المفضلة في الهيدر */
(function () {
  'use strict';
  function count() {
    var n = 0;
    try {
      var seen = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i), raw = localStorage.getItem(k), v = raw;
        try { v = JSON.parse(raw); } catch (e) { v = raw; }
        (function walk(x) {
          if (!x) return;
          if (typeof x === 'string') { if (/(mp3quran|\.mp3(\?|$)|cdn\.)/i.test(x) && seen.indexOf(x) < 0) { seen.push(x); n++; } return; }
          if (Array.isArray(x)) { x.forEach(walk); return; }
          if (typeof x === 'object') { ['u', 'url', 'audio', 'src', 'link', 'href'].forEach(function (f) { walk(x[f]); }); }
        })(v);
      }
    } catch (e) {}
    return n;
  }
  window.QV_FAV_BADGE = function () {
    var b = document.querySelector('.qv-fav-badge');
    if (!b) return;
    var n = count();
    b.textContent = String(n);
    b.hidden = n === 0;
    b.classList.toggle('on', n > 0);
  };
  window.QV_FAV_BADGE();
  document.addEventListener('qv-fav-change', window.QV_FAV_BADGE);
  window.addEventListener('storage', window.QV_FAV_BADGE);
  document.addEventListener('visibilitychange', window.QV_FAV_BADGE);
})();

/* تسجيل الـservice worker + تحديث أوتوماتيك */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var reloading = false;
  function audioBusy() {
    var a = document.querySelectorAll('audio');
    for (var i = 0; i < a.length; i++) { if (!a[i].paused) return true; }
    return false;
  }
  function reloadWhenQuiet() {
    if (reloading) return;
    if (audioBusy()) { setTimeout(reloadWhenQuiet, 4000); return; }
    reloading = true;
    location.reload();
  }
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(function (reg) {
    reg.update().catch(function () {});
    setInterval(function () { reg.update().catch(function () {}); }, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') reg.update().catch(function () {});
    });
    reg.addEventListener('updatefound', function () {
      var nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', function () {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) reloadWhenQuiet();
      });
    });
  }).catch(function () {});
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (navigator.serviceWorker.controller) reloadWhenQuiet();
  });
})();

/* ===== صوت واحد فقط في أي وقت + زر الرجوع للرئيسية ===== */
(function () {
  'use strict';
  /* 1) أي تشغيل لصوت/فيديو يوقف كل الباقي */
  function solo(e) {
    var t = e.target;
    if (!t || (t.tagName !== 'AUDIO' && t.tagName !== 'VIDEO')) return;
    var all = document.querySelectorAll('audio, video');
    for (var i = 0; i < all.length; i++) {
      var o = all[i];
      if (o !== t && !o.paused) { try { o.pause(); } catch (x) {} }
    }
  }
  document.addEventListener('play', solo, true);
  try { window.QV_SOLO_AUDIO = solo; } catch (e) {}

  /* 2) زر الرجوع في المتصفح/التطبيق يوصل للرئيسية */
  try {
    var home = '/';
    if (location.pathname !== home) {
      history.replaceState({ qv: 'page' }, '', location.href);
      history.pushState({ qv: 'home' }, '', location.href);
      window.addEventListener('popstate', function () {
        location.replace(home);
      });
    }
  } catch (e) {}
})();
