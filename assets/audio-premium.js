/* Tartil — تجربة صوتية متكاملة: تبويبات المكتبة/المصحف، محرّك مصحف متزامن، ومشغّل عام واحد. */
(function () {
  'use strict';

  var lib = document.getElementById('lib');
  var panel = document.getElementById('qv-mushaf-panel');
  if (!lib || !panel) return;

  var content = document.getElementById('qv-mushaf-content');
  var surahTitle = document.getElementById('qv-mushaf-surah-title');
  var followBtn = document.getElementById('qv-follow-toggle');
  var incBtn = document.getElementById('qv-font-increase');
  var decBtn = document.getElementById('qv-font-decrease');
  var settingsBtn = document.getElementById('qv-mushaf-settings');

  var LS = 'qv-prem-set';
  var SET = { px: window.innerWidth <= 640 ? 22 : 28, follow: true, hl: true };
  try { var sv = JSON.parse(localStorage.getItem(LS) || '{}'); for (var k in sv) SET[k] = sv[k]; } catch (e) {}
  function saveSet() { try { localStorage.setItem(LS, JSON.stringify(SET)); } catch (e) {} }

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), q = s % 60; return m + ':' + (q < 10 ? '0' : '') + q; }

  /* ---------- تبويبات المكتبة/المصحف ---------- */
  var tabs = document.querySelectorAll('[data-audio-view]');
  function applyView(view, scroll) {
    tabs.forEach(function (b) { b.classList.toggle('active', b.dataset.audioView === view); });
    if (window.innerWidth <= 640) {
      lib.style.display = view === 'library' ? 'flex' : 'none';
      panel.style.display = view === 'mushaf' ? 'flex' : 'none';
    } else {
      lib.style.display = 'flex';
      panel.style.display = 'flex';
      if (scroll) {
        var target = view === 'library' ? lib : panel;
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    try { localStorage.setItem('qv-prem-view', view); } catch (e) {}
  }
  tabs.forEach(function (b) {
    b.addEventListener('click', function () { applyView(b.dataset.audioView, true); });
  });
  var startView = 'library';
  try { var sv2 = localStorage.getItem('qv-prem-view'); if (sv2 === 'mushaf') startView = 'mushaf'; } catch (e) {}
  applyView(startView, false);
  window.addEventListener('resize', function () {
    var active = document.querySelector('.qv-audio-tab.active');
    applyView(active ? active.dataset.audioView : 'library', false);
  });

  /* ---------- بيانات المصحف ---------- */
  var index = null, surahCache = {}, timingCache = {}, currentRec = null, ayahEls = [], curAyah = 0;
  var audio = null, suppress = 0;

  function loadJSON(u) { return fetch(u, { cache: 'force-cache' }).then(function (r) { return r.json(); }); }

  function emptyState(msg) {
    content.innerHTML = '';
    var box = el('div', 'qv-mushaf-empty');
    box.appendChild(el('span', null, msg));
    content.appendChild(box);
    ayahEls = [];
  }

  function applyType() {
    content.style.fontSize = SET.px + 'px';
    saveSet();
  }

  function paint() {
    ayahEls.forEach(function (e) {
      e.classList.toggle('qv-current-ayah', SET.hl && +e.dataset.a === curAyah);
    });
  }

  function renderAyahs(ayahs) {
    content.innerHTML = '';
    ayahEls = [];
    var flow = el('div', 'qv-mushaf-flow');
    var frag = document.createDocumentFragment();
    ayahs.forEach(function (t, i) {
      var n = i + 1;
      var s = el('span', 'qv-ayah');
      s.dataset.a = n;
      s.appendChild(document.createTextNode(t));
      var num = el('span', 'qv-num', String(n));
      s.appendChild(num);
      s.addEventListener('click', function () { seekAyah(n); });
      frag.appendChild(s);
      ayahEls.push(s);
    });
    flow.appendChild(frag);
    content.appendChild(flow);
  }

  function findAyah(t) {
    var list = timingCache[currentKey()];
    if (!list) return 0;
    var ms = t * 1000;
    for (var i = 0; i < list.length; i++) {
      if (ms >= list[i].start && ms < list[i].end) return list[i].a;
    }
    return 0;
  }
  function currentKey() { return currentRec ? currentRec.id + '-' + currentRec.s : ''; }

  function scrollToAyah(n, force) {
    if (!SET.follow && !force) return;
    var e = content.querySelector('[data-a="' + n + '"]');
    if (!e) return;
    var cr = content.getBoundingClientRect();
    var r = e.getBoundingClientRect();
    var top = r.top - cr.top;
    var h = content.clientHeight;
    if (top < 20 || top > h - 80) {
      content.scrollTo({ top: content.scrollTop + top - h * 0.35, behavior: 'smooth' });
    }
  }

  function seekAyah(n) {
    var list = timingCache[currentKey()];
    if (!list || !audio) return;
    var row = list.filter(function (x) { return x.a === n; })[0];
    if (!row) return;
    suppress = Date.now() + 700;
    try { audio.currentTime = row.start / 1000; } catch (e) {}
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    curAyah = n;
    paint();
    scrollToAyah(n, true);
  }

  function syncNow() {
    if (!audio) return;
    if (Date.now() < suppress) return;
    var n = findAyah(audio.currentTime);
    if (n && n !== curAyah) {
      curAyah = n;
      paint();
      scrollToAyah(n, false);
    }
  }

  function bindAudio(au) {
    if (audio === au) return;
    if (audio) {
      audio.removeEventListener('timeupdate', syncNow);
      audio.removeEventListener('seeked', syncNow);
      audio.removeEventListener('seeking', syncNow);
    }
    audio = au;
    audio.addEventListener('timeupdate', syncNow);
    audio.addEventListener('seeked', syncNow);
    audio.addEventListener('seeking', syncNow);
  }

  function openMushaf(rec) {
    currentRec = rec;
    surahTitle.textContent = 'سورة ' + (rec.name || rec.s || '');
    var slug = rec.slug;
    if (!slug && rec.id) {
      emptyState('تعذّر تحديد القارئ لهذه التلاوة.');
      return;
    }
    var surah = rec.s;
    var qKey = String(surah);
    function withSurah(q) {
      renderAyahs(q.ayahs);
      applyType();
      if (!rec.id) {
        note('اختر تلاوة من المكتبة ليتزامن تعليم الآية مع الصوت.');
        return;
      }
      var key = rec.id + '-' + surah;
      if (timingCache[key]) { note('التزامن: مستوى الآية. اضغط أي آية للانتقال إليها.'); return; }
      fetch('https://api.mp3quran.net/api/v3/ayat_timing?surah=' + surah + '&read=' + rec.id)
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var list = (Array.isArray(d) ? d : []).map(function (x) {
            return { a: +x.ayah, start: +x.start_time, end: +x.end_time };
          }).filter(function (x) { return x.a && !isNaN(x.start); });
          timingCache[key] = list;
          note(list.length ? 'التزامن: مستوى الآية. اضغط أي آية للانتقال إليها.'
            : 'لا توجد توقيتات آيات لهذه التلاوة — التشغيل متاح بدون قفز.');
        })
        .catch(function () { note('تعذّر تحميل التوقيتات الآن — التشغيل متاح بدون قفز.'); });
    }
    if (surahCache[qKey]) { withSurah(surahCache[qKey]); return; }
    loadJSON('data/quran/' + ('00' + surah).slice(-3) + '.json').then(function (q) {
      surahCache[qKey] = q;
      withSurah(q);
    }).catch(function () { emptyState('تعذّر تحميل نص السورة.'); });
  }

  function note(msg) {
    var n = content.parentNode.querySelector('.qv-mushaf-note');
    if (!n) {
      n = el('div', 'qv-mushaf-note');
      content.parentNode.insertBefore(n, content);
    }
    n.textContent = msg;
  }

  emptyState('اختار تلاوة من المكتبة، ويظهر هنا نص السورة مع تعليم الآية الجارية.');

  /* ---------- استقبال التشغيل من المكتبة ---------- */
  document.addEventListener('qv-play', function (ev) {
    var d = ev.detail || {};
    var rec = d.rec || {};
    if (!d.audio) return;
    bindAudio(d.audio);
    if (index) {
      var slugFromUrl = '';
      var m = String(rec.u || '').match(/\/([a-z0-9][a-z0-9-]*)\/r\d+\//i);
      if (m) slugFromUrl = m[1];
      var row = (slugFromUrl && index.filter(function (x) { return x.s === slugFromUrl; })[0]) ||
                (rec.n && index.filter(function (x) { return x.n === rec.n; })[0]) || null;
      rec.slug = row ? row.s : slugFromUrl;
      rec.id = row ? row.i : null;
    }
    rec.s = rec.s;
    openMushaf(rec);
    miniShow(d.audio, rec);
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
    mini.querySelector('.qv-mini-open').addEventListener('click', function () {
      applyView('mushaf', true);
      if (window.innerWidth <= 640) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  /* ---------- أدوات المصحف ---------- */
  if (incBtn) incBtn.addEventListener('click', function () { SET.px = Math.min(34, SET.px + 2); applyType(); });
  if (decBtn) decBtn.addEventListener('click', function () { SET.px = Math.max(16, SET.px - 2); applyType(); });
  if (followBtn) {
    function paintFollow() {
      followBtn.textContent = SET.follow ? 'متابعة' : 'متابعة موقوفة';
      followBtn.setAttribute('aria-pressed', SET.follow ? 'true' : 'false');
    }
    paintFollow();
    followBtn.addEventListener('click', function () { SET.follow = !SET.follow; saveSet(); paintFollow(); });
  }
  var backBtn = document.getElementById('qv-mushaf-back');
  if (backBtn) backBtn.addEventListener('click', function () { applyView('library', true); });
  if (settingsBtn) {
    settingsBtn.addEventListener('click', function () {
      SET.hl = !SET.hl; saveSet(); paint();
      settingsBtn.textContent = SET.hl ? 'إعدادات' : 'التعليم موقوف';
    });
  }

  /* فهرس القراء لربط الاسم بالمعرّف */
  loadJSON('data/mushaf_index.json').then(function (d) { index = d; }).catch(function () {});
  /* المصحف يفتح على الفاتحة قبل أي تشغيل */
  openMushaf({ s: 1, name: 'الفاتحة' });
})();
