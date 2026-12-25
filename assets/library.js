/* مكتبة التلاوات: فلتر دائم + نتائج مباشرة — بدون أي خانة بحث */
(function () {
  'use strict';
  var host = document.getElementById('lib');
  if (!host) return;
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { var m = Math.floor((s || 0) / 60), q = Math.floor((s || 0) % 60); return fmt(m) + ':' + (q < 10 ? '٠' : '') + fmt(q); }

  var st = { reciter: null, riwayah: null, kind: null, juz: null, surah: null, np: 1 };
  var PAGE = 25, data = null, flat = [], surahNames = [];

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


  var LETTERS = ['أ','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص','ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي'];
  function letterOf(n) {
    var c = (n || '').trim().charAt(0);
    c = c.replace(/[أإآٱ]/, 'أ').replace(/[ة]/, 'ه');
    return LETTERS.indexOf(c) >= 0 ? c : '#';
  }
  function reciterPicker() {
    var wrap = el('div', 'lib-branch lib-picker');
    var head = el('div', 'lib-bhead');
    head.appendChild(el('strong', null, 'القارئ'));
    head.appendChild(el('span', 'lib-bval', st.reciter || 'الكل'));
    wrap.appendChild(head);

    var pool = hits('reciter');
    var cnt = {};
    pool.forEach(function (x) { cnt[x.n] = (cnt[x.n] || 0) + 1; });
    var names = Object.keys(cnt).sort(function (a, b) { return a.localeCompare(b, 'ar'); });

    /* المشهورون */
    var featured = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).slice(0, 18);
    var fw = el('div', 'lib-feat');
    fw.appendChild(el('span', 'lib-feat-t', 'الأكثر تلاوة'));
    featured.forEach(function (n) {
      var b = el('button', 'lib-opt' + (st.reciter === n ? ' on' : ''));
      b.type = 'button';
      b.appendChild(el('span', null, n));
      b.appendChild(el('i', null, fmt(cnt[n])));
      b.addEventListener('click', function () { st.reciter = n; st.np = 1; sync(); render(); });
      fw.appendChild(b);
    });
    wrap.appendChild(fw);

    /* صندوق البحث داخل القايمة */
    var sbox = el('div', 'lib-psearch-box');
    var inp = document.createElement('input');
    inp.type = 'search'; inp.className = 'lib-psearch'; inp.placeholder = 'دوّر على اسم الشيخ';
    inp.setAttribute('aria-label', 'دوّر على اسم الشيخ');
    sbox.appendChild(inp);
    wrap.appendChild(sbox);

    /* شريط الحروف */
    var letters = el('div', 'lib-letters');
    LETTERS.forEach(function (L) {
      var has = names.some(function (n) { return letterOf(n) === L; });
      if (!has) return;
      var b = el('button', 'lib-letter', L);
      b.type = 'button';
      b.addEventListener('click', function () {
        var t = wrap.querySelector('[data-l="' + L + '"]');
        if (t) t.scrollIntoView({ block: 'nearest' });
      });
      letters.appendChild(b);
    });
    wrap.appendChild(letters);

    var list = el('div', 'lib-plist');
    function paint(filter) {
      list.innerHTML = '';
      var f = (filter || '').trim();
      var shown = names.filter(function (n) { return !f || n.indexOf(f) >= 0; });
      var cur = '';
      shown.forEach(function (n) {
        var L = letterOf(n);
        if (L !== cur) { cur = L; var h = el('div', 'lib-lhead', L); h.setAttribute('data-l', L); list.appendChild(h); }
        var row = el('button', 'lib-prow' + (st.reciter === n ? ' on' : ''));
        row.type = 'button';
        row.appendChild(el('span', 'lib-pname', n));
        row.appendChild(el('i', null, fmt(cnt[n])));
        row.addEventListener('click', function () { st.reciter = n; st.np = 1; sync(); render(); });
        list.appendChild(row);
      });
      if (!shown.length) list.appendChild(el('div', 'lib-empty', 'مفيش اسم مطابق'));
    }
    paint('');
    inp.addEventListener('input', function () { paint(inp.value); });
    wrap.appendChild(list);

    var clr2 = el('button', 'lib-clear', st.reciter ? 'اعرض كل القراء' : 'الكل');
    clr2.type = 'button';
    clr2.addEventListener('click', function () { st.reciter = null; st.np = 1; sync(); render(); });
    wrap.appendChild(clr2);
    return wrap;
  }

  function render() {
    host.innerHTML = '';
    var all = hits();
    /* الفلتر */
    var box = el('div', 'lib-filter');
    function branch(key, title, vals, label) {
      var b = el('div', 'lib-branch');
      var head = el('div', 'lib-bhead');
      head.appendChild(el('strong', null, title));
      head.appendChild(el('span', 'lib-bval', st[key] ? label(st[key]) : 'الكل'));
      b.appendChild(head);
      var list = el('div', 'lib-blist');
      var none = el('button', 'lib-opt' + (!st[key] ? ' on' : ''), 'الكل (' + fmt(vals.total) + ')');
      none.type = 'button';
      none.addEventListener('click', function () { st[key] = null; st.np = 1; sync(); render(); });
      list.appendChild(none);
      vals.items.forEach(function (v) {
        var o = el('button', 'lib-opt' + (st[key] === v.v ? ' on' : ''));
        o.type = 'button';
        o.appendChild(el('span', null, v.n));
        o.appendChild(el('i', null, fmt(v.c)));
        o.addEventListener('click', function () { st[key] = v.v; st.np = 1; sync(); render(); });
        list.appendChild(o);
      });
      if (!vals.items.length) list.appendChild(el('div', 'lib-empty', 'مفيش قيم متاحة'));
      b.appendChild(list);
      return b;
    }
    function tally(rows, key) {
      var m = {};
      rows.forEach(function (x) {
        var v = x[key];
        if (key === 'juz') { (v || []).forEach(function (j) { m[j] = (m[j] || 0) + 1; }); return; }
        if (v === '' || v == null) return;
        m[v] = (m[v] || 0) + 1;
      });
      return m;
    }
    function opts(key, order, name) {
      var field = { reciter: 'n', riwayah: 'rw', kind: 'k', juz: 'j', surah: 's' }[key];
      var pool = hits(key), m = tally(pool, field);
      var items = Object.keys(m).map(function (k) { return { v: (key === 'juz' || key === 'surah') ? +k : k, c: m[k], n: name(k) }; });
      items.sort(order);
      return { items: items, total: pool.length };
    }
    box.appendChild(el('h2', 'lib-ftitle', 'اختار من الفلتر'));
    box.appendChild(reciterPicker());
    box.appendChild(branch('riwayah', 'الرواية', opts('riwayah', function (a, b) { return b.c - a.c; }, function (k) { return k; }), function (k) { return k; }));
    box.appendChild(branch('kind', 'نوع التلاوة', opts('kind', function (a, b) { return b.c - a.c; }, function (k) { return k; }), function (k) { return k; }));
    box.appendChild(branch('juz', 'الجزء', opts('juz', function (a, b) { return a.v - b.v; }, function (k) { return 'الجزء ' + fmt(k); }), function (k) { return 'الجزء ' + fmt(k); }));
    box.appendChild(branch('surah', 'السورة', opts('surah', function (a, b) { return a.v - b.v; }, function (k) { return surahNames[k - 1] || ('سورة ' + k); }), function (k) { return surahNames[k - 1] || ('سورة ' + k); }));
    var clr = el('button', 'lib-clear', 'امسح كل الاختيارات');
    clr.type = 'button';
    clr.addEventListener('click', function () { st = { reciter: null, riwayah: null, kind: null, juz: null, surah: null, np: 1 }; sync(); render(); });
    box.appendChild(clr);
    host.appendChild(box);

    /* النتايج */
    var res = el('div', 'lib-res');
    var head = el('div', 'lib-rhead');
    head.appendChild(el('strong', null, 'التلاوات المطابقة'));
    head.appendChild(el('span', 'lib-rcount', fmt(all.length) + ' تلاوة'));
    res.appendChild(head);
    if (!all.length) {
      res.appendChild(el('div', 'lib-empty', 'مفيش تلاوات بالاختيارات دي — امسح آخر اختيار أو اضغط «امسح كل الاختيارات».'));
    } else {
      var pages = Math.ceil(all.length / PAGE);
      if (st.np > pages) st.np = pages;
      var slice = all.slice((st.np - 1) * PAGE, st.np * PAGE);
      var list = el('div', 'lib-list');
      slice.forEach(function (x) { list.appendChild(card(x)); });
      res.appendChild(list);
      if (pages > 1) {
        var pg = el('div', 'lib-pager');
        pg.appendChild(el('span', 'lib-count', 'صفحة ' + fmt(st.np) + ' من ' + fmt(pages) + ' · ' + fmt(all.length) + ' تلاوة'));
        function go(k) { st.np = k; sync(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        if (st.np > 1) { var pv = el('button', 'qv-chip', 'السابق'); pv.type = 'button'; pv.addEventListener('click', function () { go(st.np - 1); }); pg.appendChild(pv); }
        if (st.np < pages) { var nx = el('button', 'qv-chip', 'التالي'); nx.type = 'button'; nx.addEventListener('click', function () { go(st.np + 1); }); pg.appendChild(nx); }
        res.appendChild(pg);
      }
    }
    host.appendChild(res);
  }

  function card(x) {
    var c = el('div', 'lib-card');
    var h = el('div', 'lib-chead');
    h.appendChild(el('b', null, surahNames[x.s - 1] || ('سورة ' + x.s)));
    h.appendChild(el('span', 'lib-csub', x.n + ' · ' + (x.rw || '—') + ' · ' + (x.k || '—') + ' · الجزء ' + fmt((x.j || [0])[0])));
    c.appendChild(h);
    var pl = el('div', 'qv-audio');
    var pb = el('button', 'qv-ap-play'); pb.type = 'button'; pb.setAttribute('aria-label', 'تشغيل'); pb.textContent = '▶';
    var bar = el('div', 'qv-ap-bar'); var fill = el('span', 'qv-ap-fill'); bar.appendChild(fill);
    var tm = el('span', 'qv-ap-time', '—');
    var dl = document.createElement('a'); dl.className = 'qv-ap-dl'; dl.href = x.u; dl.textContent = 'تنزيل'; dl.setAttribute('download', '');
    var au = document.createElement('audio'); au.preload = 'metadata'; au.src = x.u;
    pl.appendChild(pb); pl.appendChild(bar); pl.appendChild(tm); pl.appendChild(dl); pl.appendChild(au);
    c.appendChild(pl);
    pb.addEventListener('click', function () { if (au.paused) { au.play(); pb.textContent = '❚❚'; } else { au.pause(); pb.textContent = '▶'; } });
    au.addEventListener('loadedmetadata', function () { tm.textContent = t2s(au.duration); });
    au.addEventListener('timeupdate', function () { if (au.duration) fill.style.width = (au.currentTime / au.duration * 100) + '%'; tm.textContent = t2s(au.currentTime) + ' / ' + (au.duration ? t2s(au.duration) : '—'); });
    au.addEventListener('ended', function () { pb.textContent = '▶'; fill.style.width = '0'; });
    bar.addEventListener('click', function (e) {
      if (!au.duration) return;
      var r = bar.getBoundingClientRect();
      au.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * au.duration;
    });
    return c;
  }

  Promise.all([
    fetch('/data/filter.json').then(function (r) { return r.json(); }),
    fetch('/data/records.json').then(function (r) { return r.json(); })
  ]).then(function (out) {
    data = out[0];
    surahNames = (data.quran.surahs || []).map(function (x) { return x.n; });
    var rec = out[1];
    Object.keys(rec).forEach(function (nm) {
      rec[nm].forEach(function (r) {
        flat.push({ n: nm, s: r[0], rw: r[1] || '', k: r[2] || '', j: r[3] || [], u: r[4], b: r[5] });
      });
    });
    render();
  }).catch(function () { host.innerHTML = '<div class="lib-empty">تعذّر تحميل المكتبة، جرّب تحديث الصفحة.</div>'; });
})();
