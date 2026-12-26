
function qvSrc(x){
  var u=(x&&x.u)||'';
  try{var h=new URL(u,location.href);var host=h.hostname;var seg=h.pathname.split('/').filter(Boolean);
    if(host.indexOf('way2quran')>=0) return {l:'Way2Quran',u:'https://way2quran.com/ar/reciters/'+(seg[0]||'')};
    if(host.indexOf('mp3quran')>=0) return {l:'mp3quran.net',u:'https://mp3quran.net/'};
    if(host.indexOf('islamic.network')>=0) return {l:'alquran.cloud',u:'https://alquran.cloud/reciters'};
    if(host.indexOf('archive.org')>=0) return {l:'archive.org',u:'https://archive.org/'};
  }catch(e){}
  return null;
}
/* مكتبة التلاوات — فلتر بكارت + لوحات منبثقة + نتائج مباشرة. بدون أي خانة بحث عامة. */
(function () {
  'use strict';
  var host = document.getElementById('lib');
  var hasHost = !!host;
  var FAV_KEY = 'qv-fav';
  function readFav() {
    var urls = [], keys = [], scanned = 0, captured = [];
    function isAudio(v) { return typeof v === 'string' && /(mp3quran|\.mp3(\?|$)|cdn\.)/i.test(v); }
    function collect(v, out) {
      if (!v) return;
      if (typeof v === 'string') { if (isAudio(v)) out.push(v); return; }
      if (Array.isArray(v)) { v.forEach(function (x) { collect(x, out); }); return; }
      if (typeof v === 'object') {
        ['u', 'url', 'audio', 'src', 'link', 'href'].forEach(function (k) { if (isAudio(v[k])) out.push(v[k]); });
        Object.keys(v).forEach(function (k) { if (typeof v[k] === 'object') collect(v[k], out); });
      }
    }
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        scanned++;
        keys.push(k);
        var raw = localStorage.getItem(k), val = raw;
        try { val = JSON.parse(raw); } catch (e) { val = raw; }
        var got = [];
        collect(val, got);
        if (got.length) { captured.push(k + ':' + got.length); got.forEach(function (u) { if (urls.indexOf(u) < 0) urls.push(u); }); }
      }
    } catch (e) {}
    try { localStorage.setItem(FAV_KEY, JSON.stringify(urls.slice(-400))); } catch (e) {}
    return urls;
  }
  var AR = '0123456789';
  var PAGE = 20;
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',').replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { var m = Math.floor((s || 0) / 60), q = Math.floor((s || 0) % 60); return fmt(m) + ':' + (q < 10 ? '0' : '') + fmt(q); }
  function setT(el, v) { el.innerHTML = '<bdi>' + t2s(v) + '</bdi>'; }

  var st = { reciter: null, riwayah: null, kind: null, juz: null, surah: null, np: 1 };
  var flat = [], surahNames = [];
  var _init = window.QV_INIT || {};
  var LOCK = {}, DEF = {};
  ['reciter', 'riwayah', 'kind', 'surah', 'juz'].forEach(function (k) {
    var v = _init[k];
    if (v !== undefined && v !== null && v !== '') { st[k] = v; LOCK[k] = 1; DEF[k] = v; }
  });
  function resetAll() {
    st = { reciter: null, riwayah: null, kind: null, juz: null, surah: null, np: 1 };
    for (var k in DEF) st[k] = DEF[k];
    sync(); render();
  }
  var sp = new URL(location.href).searchParams;
  ['reciter', 'riwayah', 'kind'].forEach(function (k) {
    var v = sp.get(k);
    if (!v) return;
    st[k] = (v === 'unknown') ? '—' : v;
  });
  if (sp.get('juz')) st.juz = +sp.get('juz');
  if (sp.get('surah')) st.surah = +sp.get('surah');
  if (sp.get('np')) st.np = +sp.get('np') || 1;
  for (var lk in DEF) st[lk] = DEF[lk];

  function sync() {
    try {
      var u = new URL(location.href);
      ['reciter', 'riwayah', 'kind', 'juz', 'surah', 'np'].forEach(function (k) {
        if (st[k]) u.searchParams.set(k, (st[k] === '—' && (k === 'riwayah' || k === 'kind')) ? 'unknown' : st[k]);
        else u.searchParams.delete(k);
      });
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  }
  function match(x, skip) {
    if (skip !== 'reciter' && st.reciter && x.n !== st.reciter) return false;
    if (skip !== 'riwayah' && st.riwayah) {
      if (st.riwayah === '—') { if (x.rw) return false; }
      else if (x.rw !== st.riwayah) return false;
    }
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
      if (v == null) return;
      if (v === '') { if (field === 'rw') m['—'] = (m['—'] || 0) + 1; return; }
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
    out.sort(function (a, b) { return (a.v === '—') - (b.v === '—'); });
    return { items: out, total: pool.length };
  }
  function label(key, v) {
    if (v == null) return 'الكل';
    if (v === '—') return 'غير مصنف';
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
    /* سحب لتحت يقفل الشيت */
    (function () {
      var sy = null, dy = 0;
      inner.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        sy = e.touches[0].clientY; dy = 0; inner.style.transition = 'none';
      }, { passive: true });
      inner.addEventListener('touchmove', function (e) {
        if (sy === null) return;
        dy = Math.max(0, e.touches[0].clientY - sy);
        if (dy > 0) inner.style.transform = 'translateY(' + dy + 'px)';
      }, { passive: true });
      inner.addEventListener('touchend', function () {
        if (sy === null) return;
        inner.style.transition = 'transform .18s ease';
        inner.style.transform = '';
        if (dy > 90) closeSheet();
        sy = null; dy = 0;
      });
    })();

    if (key === 'reciter') {
      var sb = el('div', 'sheet-search');
      var inp = document.createElement('input');
      inp.type = 'search'; inp.className = 'sheet-input'; inp.placeholder = 'دوّر على اسم الشيخ';
      sb.appendChild(inp); inner.appendChild(sb);
      var names = vals.items.slice().sort(function (a, b) { return a.v.localeCompare(b.v, 'ar'); });
      var letters = el('div', 'sheet-letters');
      LETTERS.forEach(function (L) {
        var has = names.some(function (n) { return letterOf(n.v) === L; });
        var b = el('button', 'sheet-letter' + (has ? '' : ' dim'), L); b.type = 'button';
        b.setAttribute('aria-label', 'حرف ' + L);
        b.addEventListener('click', function () {
          [].forEach.call(letters.children, function (k) { k.classList.remove('on'); });
          b.classList.add('on');
          var t = list.querySelector('[data-l="' + L + '"]');
          if (t) t.scrollIntoView({ block: 'start' });
        });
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
    mute: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3l4-3.5v12l-4-3.5H4z"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg>'
  };
  var vol = 1, muted = false, playing = null;
  function applyVol(au) { try { au.volume = vol; au.muted = muted; } catch (e) {} }

  /* التشغيل التلقائي للتلاوة اللي بعدها لنفس القارئ */
  function advanceFrom(u, reciter, wrap) {
    var cards = [].slice.call(document.querySelectorAll('#lib .rcard'));
    var i = -1;
    for (var k = 0; k < cards.length; k++) { if (cards[k].dataset.u === u) { i = k; break; } }
    if (i < 0) return false;
    var order = [];
    for (var j = i + 1; j < cards.length; j++) order.push(cards[j]);
    if (wrap) { for (var w = 0; w <= i && w < cards.length; w++) order.push(cards[w]); }
    for (var o = 0; o < order.length; o++) {
      var cj = order[o];
      if (cj.dataset.n !== reciter) continue;
      var btn2 = cj.querySelector('.ap-play');
      if (!btn2) continue;
      try {
        cj.scrollIntoView({ block: 'center', behavior: 'smooth' });
        btn2.click();
        return true;
      } catch (e) { return false; }
    }
    return false;
  }


  function card(x) {
    var c = el('article', 'rcard');
    c.dataset.u = x.u; c.dataset.n = x.n; c.dataset.s = x.s; c.dataset.rw = x.rw || '';
    var body = el('div', 'rbody');
    var head = el('div', 'rhead');
    head.appendChild(el('h3', 'rtitle', surahNames[x.s - 1] || ('سورة ' + x.s)));
    if (!/media\.way2quran\.com/.test(x.u || '')) {
      var dl = document.createElement('a');
      dl.className = 'ap-dl'; dl.href = x.u; dl.setAttribute('download', '');
      dl.setAttribute('rel', 'noopener'); dl.setAttribute('aria-label', 'تنزيل التلاوة');
      dl.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/></svg>';
      head.appendChild(dl);
    }
    body.appendChild(head);
    body.appendChild(el('p','rsub', x.n + ' · ' + (x.rw || 'غير مصنف') + ' · ' + (x.k || '—') + ' · ' + ((x.j && x.j.length) ? ('الجزء ' + fmt(x.j[0])) : '')));
    var _rs = qvSrc(x);
    if (_rs) { var _q = el('p','rsrc'); _q.appendChild(document.createTextNode('المصدر: ')); var _a = document.createElement('a'); _a.href = _rs.u; _a.target = '_blank'; _a.rel = 'noopener nofollow'; _a.textContent = _rs.l; _q.appendChild(_a); body.appendChild(_q); }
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
    var rp = el('button', 'ap-btn', '↻'); rp.type = 'button';
    rp.setAttribute('aria-label', 'تكرار التلاوة'); rp.setAttribute('aria-pressed', 'false');
    var fv = el('button', 'ap-btn', '♥'); fv.type = 'button';
    fv.setAttribute('aria-label', 'إضافة إلى المفضلة');
    var sh = el('button', 'ap-btn', '⤴'); sh.type = 'button';
    sh.setAttribute('aria-label', 'مشاركة التلاوة');
    var mo = el('button', 'ap-btn', '⋯'); mo.type = 'button';
    mo.setAttribute('aria-label', 'خيارات إضافية');
    var moPop = el('div', 'ap-pop ap-pop-more');
    var cpL = el('button', 'ap-btn', 'نسخ الرابط'); cpL.type = 'button';
    var dnl = document.createElement('a');
    var w2q = /media\.way2quran\.com/.test(x.u || '');
    dnl.className = 'ap-btn'; dnl.href = x.u; dnl.setAttribute('download', ''); dnl.textContent = 'تنزيل';
    rp.textContent = 'تكرار'; sh.textContent = 'مشاركة'; mb.textContent = 'الصوت';
    dnl.textContent = 'تنزيل';
    moPop.appendChild(cpL); if (!w2q) moPop.appendChild(dnl); moPop.appendChild(sh); moPop.appendChild(rp); moPop.appendChild(mb);
    btns.appendChild(pb); btns.appendChild(b10); btns.appendChild(f10); btns.appendChild(fv); btns.appendChild(mo);
    function shareLink() { return location.origin + '/?reciter=' + encodeURIComponent(x.n) + '&surah=' + x.s; }
    rp.addEventListener('click', function () {
      au.loop = !au.loop; rp.classList.toggle('on', au.loop);
      rp.setAttribute('aria-pressed', au.loop ? 'true' : 'false');
    });
    function paintFav() {
      var fav = [];
      fav = readFav();
      fv.classList.toggle('on', fav.indexOf(x.u) >= 0);
    }
    paintFav();
    fv.addEventListener('click', function (ev) {
      if (ev) { ev.preventDefault(); ev.stopPropagation(); }
      var fav = readFav();
      var i = fav.indexOf(x.u);
      if (i >= 0) fav.splice(i, 1); else fav.push(x.u);
      var ok = true;
      try { localStorage.setItem(FAV_KEY, JSON.stringify(fav.slice(-400))); }
      catch (err) { ok = false; }
      fv.setAttribute('title', ok ? (i >= 0 ? 'اتشالت من المفضلة' : 'اتحفظت في المفضلة') : 'تعذّر الحفظ — التخزين مقفول في المتصفح');
      if (!ok) { fv.classList.add('fav-err'); fv.setAttribute('aria-label', 'تعذّر حفظ المفضلة — التخزين مقفول'); }
      paintFav();
      if (window.QV_FAV_BADGE) window.QV_FAV_BADGE();
      try { document.dispatchEvent(new CustomEvent('qv-fav-change')); } catch (e) {}
    });
    sh.addEventListener('click', function () {
      if (navigator.share) { navigator.share({ title: 'Tartil', url: shareLink() }).catch(function () {}); }
      else if (navigator.clipboard) { navigator.clipboard.writeText(shareLink()).catch(function () {}); }
    });
    mo.addEventListener('click', function () { c.classList.toggle('more-open'); });
    cpL.addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(shareLink()).catch(function () {});
      c.classList.remove('more-open');
    });

    var pop = el('div', 'ap-pop');
    var mute2 = el('button', 'ap-btn ap-mute2'); mute2.type = 'button'; mute2.innerHTML = IC.sound;
    mute2.setAttribute('aria-label', 'كتم الصوت');
    var vs = document.createElement('input');
    vs.type = 'range'; vs.min = '0'; vs.max = '1'; vs.step = '0.05'; vs.value = String(vol);
    vs.className = 'ap-vol'; vs.setAttribute('aria-label', 'مستوى الصوت');
    pop.appendChild(mute2); pop.appendChild(vs);

    pl.appendChild(bar); pl.appendChild(times); pl.appendChild(btns); pl.appendChild(pop); pl.appendChild(moPop);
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
        window.QV_AUDIO = au;
        try {
          document.dispatchEvent(new CustomEvent('qv-play', {
            detail: { audio: au, rec: { n: x.n, s: x.s, name: surahNames[x.s - 1] || x.s, u: x.u } }
          }));
        } catch (e) {}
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
    au.addEventListener('ended', function () {
      setPlaying(false); fill.style.width = '0'; setT(cur, 0);
      var mode = 'off';
      try { mode = localStorage.getItem('qv-repeat') || 'off'; } catch (e) {}
      if (mode === 'one') {
        try { au.currentTime = 0; var pr = au.play(); if (pr && pr.catch) pr.catch(function () {}); setPlaying(true); } catch (e) {}
        return;
      }
      advanceFrom(x.u, x.n, mode === 'all');
    });
    paintVol();
    return c;
  }

  var firstRender = true, renderedCount = -1;
  function render() {
    if (!firstRender && !window.QV_LIB_READY) {
      host.innerHTML = '<div class="lib-empty">جارٍ تحميل بقية المكتبة…</div>';
      whenReady(function () { render(); });
      return;
    }
    firstRender = false;
    host.innerHTML = '';
    var all = hits();
    renderedCount = all.length;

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
      var locked = !!LOCK[f[0]];
      var row = el(locked ? 'div' : 'button', 'frow' + (picked ? ' on' : '') + (locked ? ' locked' : ''));
      if (!locked) row.type = 'button';
      else { row.setAttribute('aria-disabled', 'true'); row.setAttribute('title', 'الحقل ده ثابت في الصفحة دي'); }
      row.appendChild(el('span', 'frow-l', f[1]));
      row.appendChild(el('span', 'frow-v' + (picked ? ' on' : ''), picked ? label(f[0], picked) : f[2]));
      row.appendChild(el('span', 'frow-c', window.QV_LIB_READY ? fmt(valuesOf(f[0]).items.length) : '…'));
      if (locked) {
        row.appendChild(el('span', 'frow-lock', 'مقفول'));
      } else if (picked) {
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
      if (!locked) row.addEventListener('click', function () { openSheet(f[0], f[1], valuesOf(f[0])); });
      fc.appendChild(row);
    });
    host.appendChild(fc);
    if (Object.keys(LOCK).length || st.reciter || st.surah) {
      var cta = el('button', 'fcard-cta', 'اعرض التلاوات');
      cta.type = 'button';
      cta.addEventListener('click', function () {
        closeSheet();
        var r = host.querySelector('.status') || host.querySelector('.rlist');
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
      clr.addEventListener('click', resetAll);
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

  /* تحميل على مراحل: الجزء الأول فورًا (أول رسم)، والبقية في وقت الخمول. */
  var pending = [];
  function whenReady(cb) { if (window.QV_LIB_READY) return cb(); pending.push(cb); }
  function flushReady() {
    var q = pending; pending = [];
    q.forEach(function (f) { try { f(); } catch (e) {} });
    try {
      if (renderedCount >= 0 && hits().length !== renderedCount) { render(); return; }
    } catch (e) {}
    try {
      var fields = ['reciter', 'riwayah', 'kind', 'juz', 'surah'];
      var rows = host.querySelectorAll('.frow');
      for (var i = 0; i < rows.length && i < fields.length; i++) {
        var cc = rows[i].querySelector('.frow-c');
        if (cc) cc.textContent = fmt(valuesOf(fields[i]).items.length);
      }
    } catch (e) {}
    try {
      var c = document.querySelector('.lib-count');
      if (c) {
        var pages = Math.ceil(hits().length / PAGE);
        if (st.np > pages) st.np = pages || 1;
        c.textContent = 'صفحة ' + fmt(st.np) + ' من ' + fmt(pages);
      }
    } catch (e) {}
  }
  function addPart(rec) {
    Object.keys(rec).forEach(function (nm) {
      rec[nm].forEach(function (r) { flat.push({ n: nm, s: r[0], rw: r[1] || '', k: r[2] || '', j: r[3] || [], u: r[4], b: r[5] }); });
    });
  }
  function loadFlat() {
    return fetch('/data/records-meta.json').then(function (r) { return r.json(); }).then(function (meta) {
      var parts = Math.max(1, meta.parts || 1);
      var grab = function (i) { return fetch('/data/records-' + i + '.json').then(function (r) { return r.json(); }); };
      return grab(1).then(function (rec) {
        addPart(rec);
        var i = 2;
        var idle = window.requestIdleCallback || function (f) { setTimeout(f, 120); };
        (function next() {
          if (i > parts) { window.QV_LIB_READY = true; flushReady(); return; }
          var cur = i++;
          idle(function () {
            grab(cur).then(function (r2) { addPart(r2); next(); })
                     .catch(function () { next(); });
          });
        })();
        return fetch('/data/filter.json').then(function (r) { return r.json(); }).then(function (d) {
          window.QV_FILTER = d;
          surahNames = (d.quran && d.quran.surahs ? d.quran.surahs : []).map(function (x) { return x.n; });
          d.flat = flat;
          return d;
        });
      });
    });
  }
  /* تحميل كامل لكل الأجزاء — تستخدمه صفحة المفضلة عشان تلاقي أي تلاوة محفوظة */
  function loadAll() {
    return fetch('/data/records-meta.json').then(function (r) { return r.json(); }).then(function (meta) {
      var ps = [];
      for (var i = 1; i <= Math.max(1, meta.parts || 1); i++) {
        ps.push(fetch('/data/records-' + i + '.json').then(function (r) { return r.json(); }));
      }
      return Promise.all(ps).then(function (list) {
        var all = [];
        list.forEach(function (rec) {
          Object.keys(rec).forEach(function (nm) {
            rec[nm].forEach(function (r) {
              all.push({ n: nm, s: r[0], rw: r[1] || '', k: r[2] || '', j: r[3] || [], u: r[4], b: r[5] });
            });
          });
        });
        return fetch('/data/filter.json').then(function (r) { return r.json(); }).then(function (d) {
          surahNames = ((d.quran && d.quran.surahs) || []).map(function (x) { return x.n; });
          return { flat: all, quran: d.quran };
        });
      });
    });
  }
  window.QV_FAV = { card: card, load: loadFlat, loadAll: loadAll, read: readFav, key: FAV_KEY };
  if (!hasHost) return;
  loadFlat().then(function (d) {
    surahNames = (d.quran.surahs || []).map(function (x) { return x.n; });
    /* التحقق من وجود القارئ يتم بعد اكتمال التحميل فقط — البيانات الجزئية مش دليل */
    whenReady(function () {
      var names = {};
      flat.forEach(function (x) { names[x.n] = 1; });
      if (st.reciter && !names[st.reciter]) { st.reciter = null; st.np = 1; sync(); render(); }
    });
    render();
  }).catch(function () { host.innerHTML = '<div class="lib-empty">تعذّر تحميل المكتبة، جرّب تحديث الصفحة.</div>'; });
})();
