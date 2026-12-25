/* مكتبة التلاوات — فلتر بكارت + لوحات منبثقة + نتائج مباشرة. بدون أي خانة بحث عامة. */
(function () {
  'use strict';
  var host = document.getElementById('lib');
  if (!host) return;
  var AR = '٠١٢٣٤٥٦٧٨٩';
  var PAGE = 20;
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { var m = Math.floor((s || 0) / 60), q = Math.floor((s || 0) % 60); return fmt(m) + ':' + (q < 10 ? '٠' : '') + fmt(q); }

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

  function card(x) {
    var c = el('article', 'rcard');
    var body = el('div', 'rbody');
    body.appendChild(el('h3', 'rtitle', surahNames[x.s - 1] || ('سورة ' + x.s)));
    body.appendChild(el('p', 'rsub', x.n + ' · ' + (x.rw || '—') + ' · ' + (x.k || '—') + ' · الجزء ' + fmt((x.j || [0])[0])));
    c.appendChild(body);
    var side = el('div', 'rside');
    var pl = el('div', 'qv-audio');
    var pb = el('button', 'qv-ap-play'); pb.type = 'button'; pb.setAttribute('aria-label', 'تشغيل'); pb.textContent = '▶';
    var bar = el('div', 'qv-ap-bar'); var fill = el('span', 'qv-ap-fill'); bar.appendChild(fill);
    var tm = el('span', 'qv-ap-time', '—');
    var dl = document.createElement('a'); dl.className = 'qv-ap-dl'; dl.href = x.u; dl.textContent = 'تنزيل'; dl.setAttribute('download', '');
    var au = document.createElement('audio'); au.preload = 'metadata'; au.src = x.u;
    pl.appendChild(pb); pl.appendChild(bar); pl.appendChild(tm); pl.appendChild(dl); pl.appendChild(au);
    side.appendChild(pl);
    c.appendChild(side);
    pb.addEventListener('click', function () { if (au.paused) { au.play(); pb.textContent = '❚❚'; } else { au.pause(); pb.textContent = '▶'; } });
    au.addEventListener('loadedmetadata', function () { tm.textContent = t2s(au.duration); });
    au.addEventListener('timeupdate', function () {
      if (au.duration) fill.style.width = (au.currentTime / au.duration * 100) + '%';
      tm.textContent = t2s(au.currentTime) + ' / ' + (au.duration ? t2s(au.duration) : '—');
    });
    au.addEventListener('ended', function () { pb.textContent = '▶'; fill.style.width = '0'; });
    bar.addEventListener('click', function (e) {
      if (!au.duration) return;
      var r = bar.getBoundingClientRect();
      au.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * au.duration;
    });
    return c;
  }

  function render() {
    host.innerHTML = '';
    var all = hits();

    /* كارت الفلتر */
    var fc = el('div', 'fcard');
    [['reciter', 'القارئ'], ['riwayah', 'الرواية'], ['kind', 'نوع التلاوة'], ['juz', 'الجزء'], ['surah', 'السورة']].forEach(function (f) {
      var row = el('button', 'frow' + (st[f[0]] ? ' on' : ''));
      row.type = 'button';
      row.appendChild(el('span', 'frow-l', f[1]));
      row.appendChild(el('span', 'frow-v', label(f[0], st[f[0]])));
      row.appendChild(el('span', 'frow-a', '‹'));
      row.addEventListener('click', function () { openSheet(f[0], f[1], valuesOf(f[0])); });
      fc.appendChild(row);
    });
    host.appendChild(fc);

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
    var names = {};
    flat.forEach(function (x) { names[x.n] = 1; });
    if (st.reciter && !names[st.reciter]) { st.reciter = null; st.np = 1; sync(); }
    render();
  }).catch(function () { host.innerHTML = '<div class="lib-empty">تعذّر تحميل المكتبة، جرّب تحديث الصفحة.</div>'; });
})();
