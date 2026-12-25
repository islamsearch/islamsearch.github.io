/* المصحف مع التزامن الصوتي — مستوى الآية فقط (لا كلمة ولا حرف: غير متاح في المصدر). */
(function () {
  'use strict';
  var host = document.getElementById('mushaf');
  if (!host) return;

  var sp = new URLSearchParams(location.search);
  var slug = sp.get('r') || '';
  var surah = parseInt(sp.get('s') || '1', 10);
  var API = 'https://api.mp3quran.net/api/v3/ayat_timing';
  var LS_SET = 'qv-mh-set', LS_POS = 'qv-mh-pos', LS_BM = 'qv-mh-bm';

  var S = { follow: true, hl: true, px: window.innerWidth <= 640 ? 22 : 30, lh: 2.15 };
  try { var sv = JSON.parse(localStorage.getItem(LS_SET) || '{}'); for (var k in sv) S[k] = sv[k]; } catch (e) {}
  if (window.innerWidth > 900 && (!S.px || S.px < 26)) S.px = 30;
  if (window.innerWidth <= 900 && (!S.px || S.px > 26)) S.px = 22;
  function saveSet() { try { localStorage.setItem(LS_SET, JSON.stringify(S)); } catch (e) {} }

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function t2s(s) {
    s = Math.max(0, Math.floor(s || 0));
    var m = Math.floor(s / 60), q = s % 60;
    return m + ':' + (q < 10 ? '0' : '') + q;
  }

  /* ---------- الهيكل ---------- */
  var wrap = el('div', 'mh-wrap');
  var bar = el('div', 'mh-bar');
  var title = el('div', 'mh-title');
  var h1 = el('h1', null, 'المصحف');
  var sub = el('p', 'mh-sub', '');
  title.appendChild(h1); title.appendChild(sub);

  var tools = el('div', 'mh-tools');
  function tbtn(label, aria, on, fn) {
    var b = el('button', 'mh-tbtn' + (on ? ' on' : ''), label);
    b.type = 'button';
    b.setAttribute('aria-label', aria);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.addEventListener('click', function () { fn(b); });
    return b;
  }
  var bMinus = tbtn('أ−', 'تصغير خط المصحف', false, function () { S.px = Math.max(18, S.px - 2); applyType(); });
  var bPlus = tbtn('أ+', 'تكبير خط المصحف', false, function () { S.px = Math.min(34, S.px + 2); applyType(); });
  var bLh = tbtn('تباعد', 'زيادة تباعد الأسطر', false, function (b) { S.lh = S.lh > 2.2 ? 1.9 : +(S.lh + 0.15).toFixed(2); applyType(); b.classList.toggle('on', S.lh > 2.2); });
  var bHl = tbtn('تعليم الآية', 'تشغيل أو إيقاف تعليم الآية', S.hl, function (b) { S.hl = !S.hl; b.classList.toggle('on', S.hl); b.setAttribute('aria-pressed', S.hl ? 'true' : 'false'); saveSet(); paint(); });
  var bFollow = tbtn('متابعة تلقائية', 'تشغيل أو إيقاف متابعة الآية التي تُتلى', S.follow, function (b) {
    S.follow = !S.follow;
    b.textContent = S.follow ? 'متابعة تلقائية' : 'المتابعة موقوفة';
    b.classList.toggle('on', S.follow);
    b.setAttribute('aria-pressed', S.follow ? 'true' : 'false');
    saveSet();
  });
  var bBookmark = tbtn('علامة', 'حفظ علامة عند الآية الحالية', false, function () { addBookmark(); });
  [bMinus, bPlus, bLh, bHl, bFollow, bBookmark].forEach(function (b) { tools.appendChild(b); });

  var note = el('div', 'mh-note', '');
  var text = el('div', 'mh-text');
  text.setAttribute('dir', 'rtl');

  var side = el('aside', 'mh-side');
  var player = el('div', 'mh-player');
  var pTitle = el('div', 'mh-ptitle', '');
  var pSub = el('div', 'mh-psub', '');
  var seek = el('div', 'mh-seek');
  var seekFill = el('span', 'mh-fill');
  seek.appendChild(seekFill);
  var times = el('div', 'mh-times');
  var tCur = el('span', null, '0:00');
  var tDur = el('span', null, '0:00');
  times.appendChild(tCur); times.appendChild(tDur);
  var ctrls = el('div', 'mh-ctrls');
  var bPlay = el('button', 'mh-play', '');
  bPlay.type = 'button';
  bPlay.setAttribute('aria-label', 'تشغيل');
  bPlay.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var bBack = el('button', 'mh-skip', '−10');
  bBack.type = 'button'; bBack.setAttribute('aria-label', 'رجوع عشر ثوان');
  var bFwd = el('button', 'mh-skip', '+10');
  bFwd.type = 'button'; bFwd.setAttribute('aria-label', 'تقديم عشر ثوان');
  ctrls.appendChild(bBack); ctrls.appendChild(bPlay); ctrls.appendChild(bFwd);
  player.appendChild(pTitle); player.appendChild(pSub); player.appendChild(seek); player.appendChild(times); player.appendChild(ctrls);

  var bmBox = el('div', 'mh-bm');
  side.appendChild(player);
  side.appendChild(bmBox);

  var back = el('a', 'mh-back', '‹ رجوع إلى المكتبة');
  back.href = '../../';
  wrap.appendChild(back);
  wrap.appendChild(bar);
  bar.appendChild(title);
  bar.appendChild(tools);
  wrap.appendChild(note);
  wrap.appendChild(text);
  wrap.appendChild(side);
  host.appendChild(wrap);

  var audio = new Audio();
  audio.preload = 'metadata';

  /* ---------- البيانات ---------- */
  var timings = null;   // [{a,start,end}]
  var ayahEls = [];
  var curAyah = 0;

  function loadJSON(u) {
    return fetch(u, { cache: 'force-cache' }).then(function (r) { return r.json(); });
  }

  function applyType() {
    text.style.fontSize = S.px + 'px';
    text.style.lineHeight = S.lh.toFixed(2);
    saveSet();
  }
  applyType();

  function paint() {
    ayahEls.forEach(function (e) {
      e.classList.toggle('on', S.hl && +e.getAttribute('data-a') === curAyah);
    });
  }

  function renderAyahs(ayahs) {
    text.innerHTML = '';
    ayahEls = [];
    ayahs.forEach(function (t, i) {
      var n = i + 1;
      var s = el('span', 'mh-ayah');
      s.setAttribute('data-a', n);
      s.appendChild(document.createTextNode(t));
      var num = el('span', 'mh-num', String(n));
      s.appendChild(num);
      s.addEventListener('click', function () { jumpTo(n); });
      text.appendChild(s);
      ayahEls.push(s);
    });
  }

  function markNoTimings(msg) {
    note.textContent = msg;
    note.className = 'mh-note warn';
    text.classList.add('no-sync');
  }

  function setTimings(list) {
    timings = list;
    if (list && list.length) {
      note.textContent = 'التزامن المتاح لهذه التلاوة: مستوى الآية. الدوس على أي آية يبدأ الصوت منها.';
      note.className = 'mh-note ok';
    } else {
      markNoTimings('لا توجد توقيتات آيات لهذه التلاوة في المصدر — التشغيل متاح لكن القفز بين الآيات غير متاح.');
    }
  }

  function findAyah(t) {
    if (!timings) return 0;
    for (var i = 0; i < timings.length; i++) {
      if (t >= timings[i].start && t < timings[i].end) return timings[i].a;
    }
    return 0;
  }

  var suppressUntil = 0;
  function jumpTo(n) {
    if (!timings) return;
    var row = timings.filter(function (x) { return x.a === n; })[0];
    if (!row) return;
    suppressUntil = Date.now() + 700;
    audio.currentTime = row.start / 1000;
    if (audio.paused) audio.play().catch(function () {});
    curAyah = n;
    paint();
    scrollToAyah(n, true);
  }

  function scrollToAyah(n, force) {
    if (!S.follow && !force) return;
    var e = text.querySelector('[data-a="' + n + '"]');
    if (!e) return;
    var r = e.getBoundingClientRect();
    var mid = window.innerHeight * 0.45;
    if (r.top < 80 || r.bottom > window.innerHeight - 140) {
      window.scrollTo({ top: window.scrollY + r.top - mid, behavior: 'smooth' });
    }
  }

  audio.addEventListener('timeupdate', function () {
    tCur.textContent = t2s(audio.currentTime);
    if (audio.duration) {
      seekFill.style.width = Math.min(100, (audio.currentTime / audio.duration) * 100) + '%';
    }
    if (Date.now() < suppressUntil) return;
    var n = findAyah(audio.currentTime);
    if (n && n !== curAyah) {
      curAyah = n;
      paint();
      scrollToAyah(n, false);
      savePos();
    }
  });
  function syncNow() {
    tCur.textContent = t2s(audio.currentTime);
    var n = findAyah(audio.currentTime);
    if (n && n !== curAyah) { curAyah = n; paint(); }
    if (n) scrollToAyah(n, false);
  }
  audio.addEventListener('seeking', syncNow);
  audio.addEventListener('seeked', syncNow);
  audio.addEventListener('loadedmetadata', function () {
    tDur.textContent = t2s(audio.duration);
  });
  audio.addEventListener('play', function () {
    bPlay.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="3.4" height="14" rx="1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1"/></svg>';
    bPlay.setAttribute('aria-label', 'إيقاف مؤقت');
  });
  audio.addEventListener('pause', function () {
    bPlay.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
    bPlay.setAttribute('aria-label', 'تشغيل');
  });
  bPlay.addEventListener('click', function () {
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  });
  bBack.addEventListener('click', function () { audio.currentTime = Math.max(0, audio.currentTime - 10); });
  bFwd.addEventListener('click', function () { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10); });
  seek.addEventListener('click', function (ev) {
    var r = seek.getBoundingClientRect();
    var p = (ev.clientX - r.left) / r.width;
    if (audio.duration) audio.currentTime = Math.max(0, Math.min(audio.duration, p * audio.duration));
  });

  function savePos() {
    try {
      localStorage.setItem(LS_POS, JSON.stringify({ r: slug, s: surah, a: curAyah, t: audio.currentTime }));
    } catch (e) {}
  }
  function addBookmark() {
    if (!curAyah) return;
    var list = [];
    try { list = JSON.parse(localStorage.getItem(LS_BM) || '[]'); } catch (e) {}
    list = list.filter(function (x) { return !(x.r === slug && x.s === surah && x.a === curAyah); });
    list.unshift({ r: slug, s: surah, a: curAyah, name: (window.QV_MH_NAME || ''), at: Date.now() });
    list = list.slice(0, 20);
    try { localStorage.setItem(LS_BM, JSON.stringify(list)); } catch (e) {}
    paintBookmarks();
  }
  function paintBookmarks() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(LS_BM) || '[]'); } catch (e) {}
    bmBox.innerHTML = '';
    if (!list.length) { bmBox.style.display = 'none'; return; }
    bmBox.style.display = '';
    bmBox.appendChild(el('div', 'mh-bmh', 'العلامات (محفوظة على جهازك)'));
    list.slice(0, 6).forEach(function (x) {
      var b = el('button', 'mh-bmi', 'سورة ' + x.s + ' · آية ' + x.a);
      b.type = 'button';
      b.addEventListener('click', function () { location.href = '?r=' + encodeURIComponent(x.r) + '&s=' + x.s; });
      bmBox.appendChild(b);
    });
  }

  /* ---------- التشغيل ---------- */
  function toastSaved(t) {
    var b = el('div', 'mh-resume', 'تم استئناف الاستماع من ' + t2s(t));
    note.parentNode.insertBefore(b, note.nextSibling);
    setTimeout(function () { b.classList.add('fade'); }, 3200);
  }

  function boot() {
    if (!slug) {
      note.textContent = 'اختار قارئًا من المكتبة أولًا.';
      note.className = 'mh-note warn';
      return;
    }
    Promise.all([
      loadJSON('../../data/mushaf/' + slug + '.json').catch(function () { return loadJSON('../data/mushaf/' + slug + '.json'); }),
      loadJSON('../../data/quran/' + String(surah).padStart(3, '0') + '.json').catch(function () { return loadJSON('../data/quran/' + String(surah).padStart(3, '0') + '.json'); })
    ]).then(function (res) {
      var rec = res[0], q = res[1];
      window.QV_MH_NAME = rec.n;
      var row = rec.rows[String(surah)];
      h1.textContent = 'سورة ' + (q.n || surah);
      sub.textContent = rec.n + (row ? ' · ' + row[1] + ' · ' + (row[2] === 'murattal' ? 'مرتّل' : row[2] === 'mujawwad' ? 'مجوّد' : row[2] || '') : '');
      pTitle.textContent = 'سورة ' + (q.n || surah);
      pSub.textContent = rec.n;
      renderAyahs(q.ayahs);
      if (!row) {
        markNoTimings('لا توجد تلاوة لهذا القارئ في هذه السورة.');
        return;
      }
      audio.src = row[0];
      var saved = null;
      try { saved = JSON.parse(sessionStorage.getItem('qv-play') || 'null'); } catch (e) {}
      if (saved && saved.r === slug && saved.s === surah && saved.t > 3) {
        audio.addEventListener('loadedmetadata', function once() {
          audio.removeEventListener('loadedmetadata', once);
          try { audio.currentTime = saved.t; } catch (e) {}
          if (saved.rate && saved.rate !== 1) { try { audio.playbackRate = saved.rate; } catch (e) {} }
          if (saved.playing) audio.play().catch(function () {});
          toastSaved(saved.t);
        });
      }
      var key = 'qv-tm-' + rec.id + '-' + surah;
      var cached = null;
      try { cached = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch (e) {}
      if (cached) { setTimings(cached); return; }
      fetch(API + '?surah=' + surah + '&read=' + rec.id)
        .then(function (r) { return r.json(); })
        .then(function (d) {
          var list = (Array.isArray(d) ? d : []).map(function (x) {
            return { a: +x.ayah, start: +x.start_time, end: +x.end_time };
          }).filter(function (x) { return x.a && !isNaN(x.start); });
          try { sessionStorage.setItem(key, JSON.stringify(list)); } catch (e) {}
          setTimings(list);
        })
        .catch(function () { markNoTimings('تعذّر تحميل توقيتات الآيات الآن — التشغيل متاح بدون قفز.'); });
    }).catch(function () {
      note.textContent = 'تعذّر تحميل بيانات المصحف.';
      note.className = 'mh-note warn';
    });
    paintBookmarks();
  }

  boot();
})();
