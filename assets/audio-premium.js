/* Tartil — المشغّل الصوتي العام (بدون مصحف) */
(function () {
  'use strict';

  var lib = document.getElementById('lib');
  if (!lib) return;

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), q = s % 60; return m + ':' + (q < 10 ? '0' : '') + q; }

  /* استقبال التشغيل من المكتبة */
  document.addEventListener('qv-play', function (ev) {
    var d = ev.detail || {};
    if (!d.audio) return;
    miniShow(d.audio, d.rec || {});
  });


  /* ---------- المشغّل العام ---------- */
  var mini = null, miniAudio = null, miniRec = null, rate = 1;
  var RATES = [1, 1.25, 1.5, 2, 0.5, 0.75];
  var IC = {
    play: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="3.4" height="14" rx="1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1"/></svg>'
  };

  function buildMini() {
    mini = el('div', 'qv-mini');
    mini.setAttribute('role', 'region');
    mini.setAttribute('aria-label', 'المشغّل الصوتي');
    mini.innerHTML =
      '<div class="qv-mini-inner">' +
      '<div class="qv-mini-t"><b></b><span></span></div>' +
      '<div class="qv-mini-mid">' +
        '<div class="qv-mini-bar"><i></i></div>' +
        '<input class="qv-mini-seek" type="range" min="0" max="100" step="1" value="0" aria-label="موضع التشغيل">' +
        '<div class="qv-mini-exp-t"></div>' +
      '</div>' +
      '<div class="qv-mini-ctrls">' +
        '<button class="qv-mini-s" type="button" aria-label="رجوع عشر ثوان">−10</button>' +
        '<button class="qv-mini-p" type="button" aria-label="تشغيل/إيقاف"></button>' +
        '<button class="qv-mini-s2" type="button" aria-label="تقديم عشر ثوان">+10</button>' +
        '<button class="qv-mini-rate" type="button" aria-label="سرعة التشغيل">1×</button>' +
        '<button class="qv-mini-fav" type="button" aria-label="المفضلة">♥</button>' +
        '<button class="qv-mini-exp" type="button" aria-label="تكبير المشغّل" aria-expanded="false">⤢</button>' +
        '<div class="qv-mini-volwrap"><input class="qv-mini-vol" type="range" min="0" max="1" step="0.05" value="1" aria-label="مستوى الصوت"></div>' +
        '<button class="qv-mini-open" type="button">المصحف</button>' +
        '<button class="qv-mini-x" type="button" aria-label="إغلاق المشغّل">×</button>' +
      '</div>' +
      '</div>';
    document.body.appendChild(mini);

    mini.querySelector('.qv-mini-p').addEventListener('click', function () {
      if (!miniAudio) return;
      if (miniAudio.paused) { var p = miniAudio.play(); if (p && p.catch) p.catch(function () {}); }
      else miniAudio.pause();
    });
    [['.qv-mini-s', -10], ['.qv-mini-s2', 10]].forEach(function (pair) {
      var b = mini.querySelector(pair[0]);
      if (!b) return;
      b.addEventListener('click', function () {
        if (!miniAudio) return;
        miniAudio.currentTime = Math.max(0, Math.min(miniAudio.duration || 0, miniAudio.currentTime + pair[1]));
        miniPaint();
      });
    });
    mini.querySelector('.qv-mini-rate').addEventListener('click', function () {
      var i = RATES.indexOf(rate);
      rate = RATES[(i + 1) % RATES.length];
      if (miniAudio) { try { miniAudio.playbackRate = rate; } catch (e) {} }
      this.textContent = (rate === 1 ? '1' : String(rate)) + '×';
      try { localStorage.setItem('qv-prem-rate', String(rate)); } catch (e) {}
    });
    mini.querySelector('.qv-mini-seek').addEventListener('input', function () {
      if (!miniAudio || !miniAudio.duration) return;
      miniAudio.currentTime = (parseFloat(this.value) / 100) * miniAudio.duration;
    });
    mini.querySelector('.qv-mini-vol').addEventListener('input', function () {
      if (miniAudio) { try { miniAudio.volume = parseFloat(this.value); miniAudio.muted = false; } catch (e) {} }
    });
    mini.querySelector('.qv-mini-fav').addEventListener('click', function () {
      if (!miniRec) return;
      var list = [];
      try { list = JSON.parse(localStorage.getItem('qv-fav') || '[]'); } catch (e) {}
      var i = list.indexOf(miniRec.u);
      if (i >= 0) list.splice(i, 1); else list.push(miniRec.u);
      try { localStorage.setItem('qv-fav', JSON.stringify(list.slice(-200))); } catch (e) {}
      this.classList.toggle('on', i < 0);
    });
    mini.querySelector('.qv-mini-exp').addEventListener('click', function () {
      var on = mini.classList.toggle('expanded');
      this.setAttribute('aria-expanded', on ? 'true' : 'false');
      miniPaint();
    });
    mini.querySelector('.qv-mini-x').addEventListener('click', function () {
      if (miniAudio) { try { miniAudio.pause(); } catch (e) {} }
      mini.classList.remove('on');
      document.body.classList.remove('qv-has-mini');
    });
    try { var r0 = parseFloat(localStorage.getItem('qv-prem-rate') || '1'); if (r0) rate = r0; } catch (e) {}
  }

  function miniShow(au, rec) {
    if (!mini) buildMini();
    miniAudio = au; miniRec = rec;
    mini.querySelector('.qv-mini-t b').textContent = 'سورة ' + (rec.name || rec.s || '');
    mini.querySelector('.qv-mini-t span').textContent = rec.n || '';
    mini.querySelector('.qv-mini-rate').textContent = (rate === 1 ? '1' : String(rate)) + '×';
    try { au.playbackRate = rate; } catch (e) {}
    var fav = [];
    try { fav = JSON.parse(localStorage.getItem('qv-fav') || '[]'); } catch (e) {}
    mini.querySelector('.qv-mini-fav').classList.toggle('on', fav.indexOf(rec.u) >= 0);
    mini.classList.add('on');
    document.body.classList.add('qv-has-mini');
    miniPaint();
  }

  function miniPaint() {
    if (!mini || !miniAudio) return;
    mini.querySelector('.qv-mini-p').innerHTML = miniAudio.paused ? IC.play : IC.pause;
    var p = miniAudio.duration ? (miniAudio.currentTime / miniAudio.duration) * 100 : 0;
    mini.querySelector('.qv-mini-bar i').style.width = Math.min(100, p) + '%';
    var times = t2s(miniAudio.currentTime) + ' / ' + t2s(miniAudio.duration || 0);
    mini.querySelector('.qv-mini-t span').textContent = (miniRec && miniRec.n ? miniRec.n + ' · ' : '') + times;
    var exp = mini.querySelector('.qv-mini-exp-t');
    if (exp) exp.textContent = times;
    var bar = mini.querySelector('.qv-mini-seek');
    if (bar && miniAudio.duration) bar.value = String(Math.round(p));
  }
  setInterval(function () { if (mini && mini.classList.contains('on')) miniPaint(); }, 500);

  })();
