/* مكتبة التلاوات — فلتر بكارت + لوحات منبثقة + نتائج مباشرة. بدون أي خانة بحث عامة. */
(function () {
  'use strict';
  var host = document.getElementById('lib');
  if (!host) return;
  var AR = '0123456789';
  var PAGE = 20;
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',').replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { var m = Math.floor((s || 0) / 60), q = Math.floor((s || 0) % 60); return fmt(m) + ':' + (q < 10 ? '0' : '') + fmt(q); }
  function setT(el, v) { el.innerHTML = '<bdi>' + t2s(v) + '</bdi>'; }

  var st = { reciter: null, riwayah: null, kind: null, juz: null, surah: null, np: 1 };
  var flat = [], surahNames = [];
  var sp = new URL(location.href).searchParams;
  ['reciter', 'riwayah', 'kind'].forEach(function (k) { if (sp.get(k)) st[k] = sp.get(k); });
  if (sp.get('juz')) st.juz = +sp.get('juz');
  if (sp.get('surah')) st.surah = +sp.get('surah');
  if (sp.get('np')) st.np = +sp.get('np') || 1;

  function sync() {
    try {
      var u = new URL(location.href);
      ['reciter', 'riwayah', 'kind', 'juz', 'surah', 'np'].forEach(function (k) {
        if (st[k]) u.searchParams.set(k, st[k]); else u.searchParams.delete(k);
      });
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  }
  function match(x, skip) {
    if (skip !== 'reciter' && st.reciter && x.n !== st.reciter) return false;
    if (skip !== 'riwayah' && st.riwayah && x.rw !== st.riwayah) return false;
    if (skip !== 'kind' && st.kind && x.k !== st.kind) return false;
    if (skip !== 'juz' && st.juz && x.j.indexOf(st.juz) < 0) return false;
    if (skip !== 'surah' && st.surah && x.s !== st.surah) return false;
    return true;
  }
  function hits(skip) { return flat.filter(function (x) { return match(x, skip); }); }
  function tally(rows, field) {
    var m = {};
    rows.forEach(function (x) {
      var v = x[field];
      if (field === 'j') { (v || []).forEach(function (j) { m[j] = (m[j] || 0) + 1; }); return; }
      if (v === '' || v == null) return;
      m[v] = (m[v] || 0) + 1;
    });
    return m;
  }
  var FIELDS = { reciter: 'n', riwayah: 'rw', kind: 'k', juz: 'j', surah: 's' };
  function valuesOf(key) {
    var pool = hits(key), m = tally(pool, FIELDS[key]);
    var out = Object.keys(m).map(function (k) { return { v: (key === 'juz' || key === 'surah') ? +k : k, c: m[k] }; });
    if (key === 'juz' || key === 'surah') out.sort(function (a, b) { return a.v - b.v; });
    else out.sort(function (a, b) { return b.c - a.c; });
    return { items: out, total: pool.length };
  }
  function label(key, v) {
    if (v == null) return 'الكل';
    if (key === 'juz') return 'الجزء ' + fmt(v);
    if (key === 'surah') return surahNames[v - 1] || ('سورة ' + v);
    return v;
  }

  var LETTERS = ['أ','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي'];
  function letterOf(n) { var c = (n || '').trim().charAt(0).replace(/[أإآٱ]/, 'أ').replace(/ة/, 'ه'); return LETTERS.indexOf(c) >= 0 ? c : '#'; }

  var sheet = null;
  function closeSheet() { if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet); sheet = null; document.body.classList.remove('sheet-open'); }
  function openSheet(key, title, vals) {
    closeSheet();
    sheet = el('div', 'sheet');
    var inner = el('div', 'sheet-in');
    var head = el('div', 'sheet-head');
    head.appendChild(el('strong', null, title));
    var x = el('button', 'sheet-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'إغلاق');
    x.addEventListener('click', closeSheet);
    head.appendChild(x);
    inner.appendChild(head);

    if (key === 'reciter') {
      var sb = el('div', 'sheet-search');
      var inp = document.createElement('input');
      inp.type = 'search'; inp.className = 'sheet-input'; inp.placeholder = 'دوّر على اسم الشيخ';
      sb.appendChild(inp); inner.appendChild(sb);
      var names = vals.items.slice().sort(function (a, b) { return a.v.localeCompare(b.v, 'ar'); });
      var letters = el('div', 'sheet-letters');
      LETTERS.forEach(function (L) {
        if (!names.some(function (n) { return letterOf(n.v) === L; })) return;
        var b = el('button', 'sheet-letter', L); b.type = 'button';
        b.addEventListener('click', function () { var t = list.querySelector('[data-l="' + L + '"]'); if (t) t.scrollIntoView({ block: 'nearest' }); });
        letters.appendChild(b);
      });
      inner.appendChild(letters);
      var list = el('div', 'sheet-list');
      function paint(f) {
        list.innerHTML = '';
        var shown = names.filter(function (n) { return !f || n.v.indexOf(f) >= 0; });
        var cur = '';
        shown.forEach(function (n) {
          var L = letterOf(n.v);
          if (L !== cur) { cur = L; var h = el('div', 'sheet-lh', L); h.setAttribute('data-l', L); list.appendChild(h); }
          list.appendChild(opt(n.v, n.c));
        });
        if (!shown.length) list.appendChild(el('div', 'sheet-empty', 'مفيش اسم مطابق'));
      }
      inp.addEventListener('input', function () { paint(inp.value.trim()); });
      paint('');
      inner.appendChild(list);
    } else {
      var list2 = el('div', 'sheet-list');
      var all = el('button', 'sheet-opt' + (!st[key] ? ' on' : ''));
      all.type = 'button';
      all.appendChild(el('span', null, 'الكل'));
      all.appendChild(el('i', null, fmt(vals.total)));
      all.addEventListener('click', function () { st[key] = null; st.np = 1; sync(); closeSheet(); render(); });
      list2.appendChild(all);
      vals.items.forEach(function (n) { list2.appendChild(opt(n.v, n.c, key)); });
      if (!vals.items.length) list2.appendChild(el('div', 'sheet-empty', 'مفيش قيم متاحة'));
      inner.appendChild(list2);
    }
    function opt(v, c, k) {
      var kk = k || key;
      var b = el('button', 'sheet-opt' + (st[kk] === v ? ' on' : ''));
      b.type = 'button';
      b.appendChild(el('span', null, label(kk, v)));
      b.appendChild(el('i', null, fmt(c)));
      b.addEventListener('click', function () { st[kk] = v; st.np = 1; sync(); closeSheet(); render(); });
      return b;
    }
    var veil = el('div', 'sheet-veil');
    veil.addEventListener('click', closeSheet);
    sheet.appendChild(veil);
    sheet.appendChild(inner);
    document.body.appendChild(sheet);
    document.body.classList.add('sheet-open');
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  var IC = {
    play: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="3.4" height="14" rx="1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1"/></svg>',
    sound: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/><path d="M15.5 8.5a4.5 4.5 0 0 1 0 7"/></svg>',
    mute: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3l3 3-3 3"/><path d="M20 6H8a4 4 0 0 0-4 4v1"/><path d="M7 21l-3-3 3-3"/><path d="M4 18h12a4 4 0 0 0 4-4v-1"/></svg>',
    heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.6-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7C19 15.4 12 20 12 20z"/></svg>',
    heartOn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.6-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7C19 15.4 12 20 12 20z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
    share: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="M8 8l4-4 4 4"/><path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5A2.5 2.5 0 0 1 4 20.5z"/></svg>'
  };
  var SLUG = {}, RATE = [1, 1.25, 1.5, 2, 0.5, 0.75], rate = 1;
  var vol = 1, muted = false, playing = null;
  function applyVol(au) { try { au.volume = vol; au.muted = muted; } catch (e) {} }

  function card(x) {
    var c = el('article', 'rcard');
    var body = el('div', 'rbody');
    var head = el('div', 'rhead');
    head.appendChild(el('h3', 'rtitle', surahNames[x.s - 1] || ('سورة ' + x.s)));
    var dl = document.createElement('a');
    dl.className = 'ap-dl'; dl.href = x.u; dl.setAttribute('download', '');
    dl.setAttribute('rel', 'noopener'); dl.setAttribute('aria-label', 'تنزيل التلاوة');
    dl.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/></svg>';
    head.appendChild(dl);
    body.appendChild(head);
    body.appendChild(el('p', 'rsub', x.n + ' · ' + (x.rw || '—') + ' · ' + (x.k || '—') + ' · الجزء ' + fmt((x.j || [0])[0])));
    c.appendChild(body);

    var side = el('div', 'rside');
    var pl = el('div', 'qv-audio');

    var bar = el('div', 'ap-bar');
    bar.setAttribute('role', 'slider');
    bar.setAttribute('tabindex', '0');
    bar.setAttribute('aria-label', 'موضع التشغيل');
    bar.setAttribute('aria-valuemin', '0');
    var fill = el('span', 'ap-fill');
    var knob = el('span', 'ap-knob');
    fill.appendChild(knob);
    bar.appendChild(fill);

    var times = el('div', 'ap-times');
    var cur = el('span', 'ap-cur', '0:00');
    var dur = el('span', 'ap-dur', '0:00');
    times.appendChild(cur); times.appendChild(dur);

    var btns = el('div', 'ap-btns');
    var pb = el('button', 'ap-btn ap-play'); pb.type = 'button'; pb.innerHTML = IC.play; pb.setAttribute('aria-label', 'تشغيل');
    var b10 = el('button', 'ap-btn', '−10'); b10.type = 'button'; b10.setAttribute('aria-label', 'رجوع عشر ثوانٍ');
    var f10 = el('button', 'ap-btn', '+10'); f10.type = 'button'; f10.setAttribute('aria-label', 'تقديم عشر ثوانٍ');
    var mb = el('button', 'ap-btn ap-mute'); mb.type = 'button'; mb.innerHTML = IC.sound;
    mb.setAttribute('aria-label', 'مستوى الصوت'); mb.setAttribute('aria-expanded', 'false');
    btns.appendChild(pb); btns.appendChild(b10); btns.appendChild(f10); btns.appendChild(mb);

    var pop = el('div', 'ap-pop');
    var mute2 = el('button', 'ap-btn ap-mute2'); mute2.type = 'button'; mute2.innerHTML = IC.sound;
    mute2.setAttribute('aria-label', 'كتم الصوت');
    var vs = document.createElement('input');
    vs.type = 'range'; vs.min = '0'; vs.max = '1'; vs.step = '0.05'; vs.value = String(vol);
    vs.className = 'ap-vol'; vs.setAttribute('aria-label', 'مستوى الصوت');
    pop.appendChild(mute2); pop.appendChild(vs);

    var spb = el('button', 'ap-btn ap-rate', '1×');
    spb.type = 'button'; spb.setAttribute('aria-label', 'سرعة التشغيل');
    var rpb = el('button', 'ap-btn', ''); rpb.type = 'button'; rpb.innerHTML = IC.repeat;
    rpb.setAttribute('aria-label', 'تكرار التلاوة'); rpb.setAttribute('aria-pressed', 'false');
    var fvb = el('button', 'ap-btn', ''); fvb.type = 'button';
    fvb.setAttribute('aria-label', 'إضافة إلى المفضلة');
    var cpb = el('button', 'ap-btn', ''); cpb.type = 'button'; cpb.innerHTML = IC.copy;
    cpb.setAttribute('aria-label', 'نسخ رابط التلاوة');
    var shb = el('button', 'ap-btn', ''); shb.type = 'button'; shb.innerHTML = IC.share;
    shb.setAttribute('aria-label', 'مشاركة التلاوة');
    var mkb = document.createElement('a');
    mkb.className = 'ap-btn ap-book'; mkb.innerHTML = IC.book;
    mkb.setAttribute('aria-label', 'افتح هذه السورة في المصحف');
    mkb.href = '/mushaf/?r=' + encodeURIComponent(SLUG[x.n] || '') + '&s=' + x.s;
    mkb.addEventListener('click', function () { saveState(true); });
    btns.appendChild(spb); btns.appendChild(rpb); btns.appendChild(fvb);
    btns.appendChild(cpb); btns.appendChild(shb); btns.appendChild(mkb);

    function favKey() { return 'qv-fav'; }
    function isFav() {
      try { return (JSON.parse(localStorage.getItem(favKey()) || '[]')).indexOf(x.u) >= 0; } catch (e) { return false; }
    }
    function paintFav() { fvb.innerHTML = isFav() ? IC.heartOn : IC.heart; fvb.classList.toggle('on', isFav()); }
    paintFav();
    fvb.addEventListener('click', function () {
      var list = [];
      try { list = JSON.parse(localStorage.getItem(favKey()) || '[]'); } catch (e) {}
      var i = list.indexOf(x.u);
      if (i >= 0) list.splice(i, 1); else list.push(x.u);
      try { localStorage.setItem(favKey(), JSON.stringify(list.slice(-200))); } catch (e) {}
      paintFav(); toast(i >= 0 ? 'تم الحذف من المفضلة' : 'تم الحفظ في المفضلة');
    });
    function shareUrl() { return location.origin + '/mushaf/?r=' + encodeURIComponent(SLUG[x.n] || '') + '&s=' + x.s; }
    cpb.addEventListener('click', function () {
      var u = shareUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(u).then(function () { toast('تم نسخ الرابط'); }, function () { toast(u); });
      } else { toast(u); }
    });
    shb.addEventListener('click', function () {
      if (navigator.share) { navigator.share({ title: 'Tartil', url: shareUrl() }).catch(function () {}); }
      else if (navigator.clipboard) { navigator.clipboard.writeText(shareUrl()).then(function () { toast('تم نسخ الرابط'); }, function () {}); }
    });
    spb.addEventListener('click', function () {
      var i = RATE.indexOf(rate);
      rate = RATE[(i + 1) % RATE.length];
      spb.textContent = (rate === 1 ? '1' : String(rate)) + '×';
      [].forEach.call(document.querySelectorAll('.qv-audio audio'), function (a) { try { a.playbackRate = rate; } catch (e) {} });
      try { au.playbackRate = rate; } catch (e) {}
      toast('سرعة التشغيل ' + spb.textContent);
    });
    rpb.addEventListener('click', function () {
      au.loop = !au.loop;
      rpb.classList.toggle('on', au.loop);
      rpb.setAttribute('aria-pressed', au.loop ? 'true' : 'false');
      toast(au.loop ? 'تكرار التلاوة مفعّل' : 'تكرار التلاوة متوقف');
    });

    pl.appendChild(bar); pl.appendChild(times); pl.appendChild(btns); pl.appendChild(pop);
    side.appendChild(pl);
    c.appendChild(side);

    var au = document.createElement('audio');
    au.preload = 'metadata';
    au.src = x.u;
    applyVol(au);
    pl.appendChild(au);

    function paint() {
      var d = au.duration;
      if (d && isFinite(d)) {
        var p = Math.max(0, Math.min(1, au.currentTime / d));
        fill.style.width = (p * 100) + '%';
        bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
        setT(dur, d > 0 ? d : 0);
      }
      setT(cur, au.currentTime || 0);
    }
    function setPlaying(on) {
      pb.innerHTML = on ? IC.pause : IC.play;
      pb.setAttribute('aria-label', on ? 'إيقاف مؤقت' : 'تشغيل');
      c.classList.toggle('playing', on);
    }
    function toggle() {
      if (au.paused) {
        if (playing && playing !== au) { try { playing.pause(); } catch (e) {} }
        playing = au;
        mini(x, au);
        var pr = au.play();
        if (pr && pr.catch) pr.catch(function () { setPlaying(false); });
        setPlaying(true);
      } else { au.pause(); setPlaying(false); }
    }
    function jump(sec) {
      if (!au.duration || !isFinite(au.duration)) return;
      au.currentTime = Math.max(0, Math.min(au.duration, au.currentTime + sec));
      paint();
    }
    function paintVol() {
      var off = muted || vol === 0;
      var icon = off ? IC.mute : IC.sound;
      mb.innerHTML = icon; mute2.innerHTML = icon;
      mb.setAttribute('aria-label', off ? 'الصوت مكتوم — افتح مستوى الصوت' : 'مستوى الصوت');
      mute2.setAttribute('aria-label', off ? 'تشغيل الصوت' : 'كتم الصوت');
      vs.value = String(off ? 0 : vol);
      vs.style.setProperty('--v', ((off ? 0 : vol) * 100) + '%');
    }
    function allVol() { [].forEach.call(document.querySelectorAll('.qv-audio audio'), applyVol); }

    pb.addEventListener('click', toggle);
    b10.addEventListener('click', function () { jump(-10); });
    f10.addEventListener('click', function () { jump(10); });
    mb.addEventListener('click', function () {
      var open = c.classList.toggle('vol-open');
      mb.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    mute2.addEventListener('click', function () {
      if (muted || vol === 0) { muted = false; if (vol === 0) vol = 0.6; } else { muted = true; }
      allVol(); paintVol();
      [].forEach.call(document.querySelectorAll('.ap-vol'), function (v) {
        v.value = String(muted ? 0 : vol); v.style.setProperty('--v', ((muted ? 0 : vol) * 100) + '%');
      });
      [].forEach.call(document.querySelectorAll('.ap-mute,.ap-mute2'), function (b) { b.innerHTML = (muted || vol === 0) ? IC.mute : IC.sound; });
    });
    vs.addEventListener('input', function () {
      vol = parseFloat(vs.value) || 0;
      muted = vol === 0;
      vs.style.setProperty('--v', (vol * 100) + '%');
      allVol();
      [].forEach.call(document.querySelectorAll('.ap-mute,.ap-mute2'), function (b) { b.innerHTML = (muted || vol === 0) ? IC.mute : IC.sound; });
    });

    var dragging = false;
    function seekTo(clientX) {
      if (!au.duration || !isFinite(au.duration)) return;
      var r = bar.getBoundingClientRect();
      var rtl = getComputedStyle(document.documentElement).direction === 'rtl';
      var ratio = Math.max(0, Math.min(1, (rtl ? (r.right - clientX) : (clientX - r.left)) / r.width));
      fill.style.width = (ratio * 100) + '%';
      setT(cur, ratio * au.duration);
      au.currentTime = ratio * au.duration;
    }
    bar.addEventListener('pointerdown', function (e) {
      dragging = true;
      try { bar.setPointerCapture(e.pointerId); } catch (err) {}
      seekTo(e.clientX); e.preventDefault();
    });
    bar.addEventListener('pointermove', function (e) { if (dragging) { seekTo(e.clientX); e.preventDefault(); } });
    function endDrag(e) { dragging = false; try { bar.releasePointerCapture(e.pointerId); } catch (err) {} }
    bar.addEventListener('pointerup', endDrag);
    bar.addEventListener('pointercancel', endDrag);
    bar.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { jump(5); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { jump(-5); e.preventDefault(); }
    });

    au.addEventListener('loadedmetadata', function () { paint(); paintVol(); });
    au.addEventListener('timeupdate', paint);
    au.addEventListener('play', function () { setPlaying(true); });
    au.addEventListener('pause', function () { if (playing === au) playing = null; setPlaying(false); });
    au.addEventListener('ended', function () { setPlaying(false); fill.style.width = '0'; setT(cur, 0); });
    paintVol();
    return c;
  }

  var MINI = null, MINI_AU = null, MINI_X = null;
  function saveState(force) {
    if (!MINI_X || !MINI_AU) return;
    try {
      sessionStorage.setItem('qv-play', JSON.stringify({
        r: SLUG[MINI_X.n] || '', s: MINI_X.s, u: MINI_X.u, t: MINI_AU.currentTime || 0,
        playing: !MINI_AU.paused, name: MINI_X.n, rate: rate
      }));
    } catch (e) {}
  }
  function fmtT(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), q = s % 60; return m + ':' + (q < 10 ? '0' : '') + q; }
  function toast(msg) {
    var t = document.getElementById('qv-toast');
    if (!t) {
      t = el('div', 'qv-toast'); t.id = 'qv-toast'; t.setAttribute('role', 'status');
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }
  function mini(x, au) {
    MINI_X = x; MINI_AU = au;
    if (!MINI) {
      MINI = el('div', 'qv-mini');
      MINI.innerHTML = '<button class="qv-mini-p" type="button" aria-label="تشغيل/إيقاف"></button>'
        + '<div class="qv-mini-t"><b></b><span></span></div>'
        + '<div class="qv-mini-bar"><i></i></div>'
        + '<a class="qv-mini-open" href="#">المصحف</a>'
        + '<button class="qv-mini-x" type="button" aria-label="إغلاق المشغّل">×</button>';
      document.body.appendChild(MINI);
      MINI.querySelector('.qv-mini-p').addEventListener('click', function () {
        if (!MINI_AU) return;
        if (MINI_AU.paused) MINI_AU.play().catch(function () {}); else MINI_AU.pause();
      });
      MINI.querySelector('.qv-mini-x').addEventListener('click', function () {
        if (MINI_AU) { try { MINI_AU.pause(); } catch (e) {} }
        MINI.classList.remove('on');
      });
    }
    MINI.querySelector('.qv-mini-t b').textContent = 'سورة ' + (surahNames[x.s - 1] || x.s);
    MINI.querySelector('.qv-mini-t span').textContent = x.n;
    MINI.querySelector('.qv-mini-open').href = '/mushaf/?r=' + encodeURIComponent(SLUG[x.n] || '') + '&s=' + x.s;
    MINI.classList.add('on');
    document.body.classList.add('qv-has-mini');
    paintMini();
  }
  function paintMini() {
    if (!MINI || !MINI_AU) return;
    var p = MINI_AU.duration ? (MINI_AU.currentTime / MINI_AU.duration) * 100 : 0;
    MINI.querySelector('.qv-mini-bar i').style.width = Math.min(100, p) + '%';
    MINI.querySelector('.qv-mini-p').innerHTML = MINI_AU.paused ? IC.play : IC.pause;
  }
  setInterval(function () { if (MINI && MINI.classList.contains('on')) { paintMini(); saveState(); } }, 1000);

  function render() {
    host.innerHTML = '';
    var all = hits();

    /* كارت الفلتر */
    var fc = el('div', 'fcard');
    var fh = el('div', 'fcard-h');
    fh.appendChild(el('b', 'fcard-t', 'صفّي المكتبة'));
    fh.appendChild(el('span', 'fcard-s', 'اختار الشيخ أو السورة'));
    fc.appendChild(fh);
    [['reciter', 'القارئ', 'كل القراء'], ['riwayah', 'الرواية', 'كل الروايات'],
     ['kind', 'نوع التلاوة', 'كل الأنواع'], ['juz', 'الجزء', 'كل الأجزاء'],
     ['surah', 'السورة', 'كل السور']].forEach(function (f) {
      var picked = st[f[0]];
      var row = el('button', 'frow' + (picked ? ' on' : ''));
      row.type = 'button';
      row.appendChild(el('span', 'frow-l', f[1]));
      row.appendChild(el('span', 'frow-v' + (picked ? ' on' : ''), picked ? label(f[0], picked) : f[2]));
      row.appendChild(el('span', 'frow-c', fmt(valuesOf(f[0]).items.length)));
      if (picked) {
        var x = el('span', 'frow-x', '×');
        x.setAttribute('role', 'button');
        x.setAttribute('tabindex', '0');
        x.setAttribute('aria-label', 'مسح ' + f[1]);
        x.addEventListener('click', function (ev) { ev.stopPropagation(); st[f[0]] = null; st.np = 1; sync(); render(); });
        x.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); st[f[0]] = null; st.np = 1; sync(); render(); } });
        row.appendChild(x);
      } else {
        row.appendChild(el('span', 'frow-a', '‹'));
      }
      row.addEventListener('click', function () { openSheet(f[0], f[1], valuesOf(f[0])); });
      fc.appendChild(row);
    });
    host.appendChild(fc);
    if (st.reciter || st.surah) {
      var cta = el('button', 'fcard-cta', 'اعرض التلاوات');
      cta.type = 'button';
      cta.addEventListener('click', function () {
        var r = host.querySelector('.rlist') || host.querySelector('.status');
        if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      host.appendChild(cta);
    }

    /* سطر الحالة */
    var stline = el('div', 'status');
    var parts = [];
    ['reciter', 'riwayah', 'kind', 'juz', 'surah'].forEach(function (k) { if (st[k]) parts.push(label(k, st[k])); });
    var txt = fmt(all.length) + ' تلاوة' + (parts.length ? ' · ' + parts.join(' · ') : '');
    stline.appendChild(el('span', 'status-t', txt));
    if (parts.length) {
      var clr = el('button', 'status-clear', 'امسح الكل');
      clr.type = 'button';
      clr.addEventListener('click', function () { st = { reciter: null, riwayah: null, kind: null, juz: null, surah: null, np: 1 }; sync(); render(); });
      stline.appendChild(clr);
    }
    host.appendChild(stline);

    /* النتايج */
    if (!all.length) {
      host.appendChild(el('div', 'lib-empty', 'مفيش تلاوات بالاختيارات دي — امسح آخر اختيار أو اضغط «امسح الكل».'));
      return;
    }
    var pages = Math.ceil(all.length / PAGE);
    if (st.np > pages) st.np = pages;
    var list = el('div', 'rlist');
    all.slice((st.np - 1) * PAGE, st.np * PAGE).forEach(function (x) { list.appendChild(card(x)); });
    host.appendChild(list);
    if (pages > 1) {
      var pg = el('div', 'lib-pager');
      pg.appendChild(el('span', 'lib-count', 'صفحة ' + fmt(st.np) + ' من ' + fmt(pages)));
      function go(k) { st.np = k; sync(); render(); host.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      if (st.np > 1) { var pv = el('button', 'qv-chip', 'السابق'); pv.type = 'button'; pv.addEventListener('click', function () { go(st.np - 1); }); pg.appendChild(pv); }
      if (st.np < pages) { var nx = el('button', 'qv-chip', 'التالي'); nx.type = 'button'; nx.addEventListener('click', function () { go(st.np + 1); }); pg.appendChild(nx); }
      host.appendChild(pg);
    }
  }

  fetch('/data/records.json').then(function (r) { return r.json(); }).then(function (rec) {
    Object.keys(rec).forEach(function (nm) {
      rec[nm].forEach(function (r) { flat.push({ n: nm, s: r[0], rw: r[1] || '', k: r[2] || '', j: r[3] || [], u: r[4], b: r[5] }); });
    });
    return fetch('/data/filter.json').then(function (r) { return r.json(); });
  }).then(function (d) {
    surahNames = (d.quran.surahs || []).map(function (x) { return x.n; });
    (d.quran.reciters || []).forEach(function (r) {
      var u = (r.u || '').split('/');
      if (u.length > 1 && u[1]) SLUG[r.n] = u[1];
    });
    var names = {};
    flat.forEach(function (x) { names[x.n] = 1; });
    if (st.reciter && !names[st.reciter]) { st.reciter = null; st.np = 1; sync(); }
    render();
  }).catch(function () { host.innerHTML = '<div class="lib-empty">تعذّر تحميل المكتبة، جرّب تحديث الصفحة.</div>'; });
})();
