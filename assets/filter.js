/* فلتر البحث — شجرة فروع مقفولة تحت مربع البحث */
(function () {
  'use strict';
  var box = document.getElementById('sbox');
  var GLOBAL = false;
  if (!box) {
    GLOBAL = true;
    box = document.createElement('div');
    box.className = 'qv-sbox qv-sbox-global';
    box.id = 'sbox';
    box.innerHTML = '<button type="button" class="qv-ficon" id="fbtn" aria-label="الفلتر" aria-expanded="false" aria-controls="spanel">'
      + '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6">'
      + '<path d="M4 7h10M18 7h2M4 12h4M12 12h8M4 17h10M18 17h2"/>'
      + '<circle cx="16" cy="7" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="16" cy="17" r="2"/></svg>'
      + '<span class="qv-ficon-t">فلتر</span></button>'
      + '<div class="qv-panel" id="spanel" hidden></div><div class="qv-schips" id="schips"></div>';
    document.body.appendChild(box);
  }
  var btn = document.getElementById('fbtn');
  var panel = document.getElementById('spanel');
  var chips = document.getElementById('schips');
  var form = document.getElementById('sform');
  var input = document.getElementById('q');
  var data = null, hidx = null, hloading = false, loading = false;
  var st = { topic: null, type: null, reciter: null, riwayah: null, surah: null, juz: null,
             kind: null, book: null, page: null, qtext: '' };
  /* الحالة بتيجي من الرابط في أي صفحة */
  try {
    var us = new URL(location.href).searchParams;
    ['topic', 'type', 'reciter', 'riwayah', 'kind', 'book'].forEach(function (k) { var v = us.get(k); if (v) st[k] = v; });
    if (us.get('surah')) st.surah = parseInt(us.get('surah'), 10) || null;
    if (us.get('juz')) st.juz = parseInt(us.get('juz'), 10) || null;
    if (us.get('page')) st.page = us.get('page');
  } catch (e) {}
  /* في صفحة سورة/تلاوة: نستنتج السورة من الرابط لو مفيش بارام */
  if (!st.surah && /\/surahs\//.test(location.pathname)) {
    var sq = (location.pathname.match(/\/surahs\/([a-z-]+)\//) || [])[1];
    if (sq) st.surahSlug = sq;
  }
  var ui = { br: null, q: {} };
  var subs = [];
  var AR = '0123456789';

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',').replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  function norm(s) {
    return String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim();
  }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function load(cb) {
    if (data) { cb(); return; }
    if (loading) return;
    loading = true;
    panel.innerHTML = '<div class="qv-panel-load">جارٍ التحميل…</div>';
    fetch('/data/filter.json?v=' + (window.QV_V && QV_V.filter || '')).then(function (r) { return r.json(); }).then(function (d) {
      data = d; loading = false; cb();
    }).catch(function () {
      loading = false;
      panel.innerHTML = '<div class="qv-panel-load">تعذّر تحميل الفلتر. جرّب تحديث الصفحة.</div>';
    });
  }
  function loadHidx(cb) {
    if (hidx) { cb(); return; }
    if (hloading) return;
    hloading = true;
    fetch('data/hadith_index.json').then(function (r) { return r.json(); }).then(function (d) {
      hidx = d; hloading = false; cb();
    }).catch(function () { hloading = false; cb(); });
  }

  /* ---------- الحساب ---------- */
  function pool() {
    var q = data.quran;
    return q.reciters.filter(function (r) {
      if (st.riwayah && (r.rr || [r.r]).indexOf(st.riwayah) < 0) return false;
      if (st.kind && (r.k || []).indexOf(st.kind) < 0) return false;
      if (st.surah && !r.s[st.surah]) return false;
      if (st.juz && !r.j[st.juz]) return false;
      return true;
    });
  }
  function recCount(r) {
    if (st.surah) return r.s[st.surah] || 0;
    if (st.juz) return r.j[st.juz] || 0;
    return r.t;
  }

  /* ---------- عناصر ---------- */
  function opt(label, count, active, onclick) {
    var b = el('button', 'qv-opt' + (active ? ' on' : ''));
    b.type = 'button';
    b.appendChild(el('span', 'qv-opt-n', label));
    if (count != null) b.appendChild(el('i', 'qv-opt-c', fmt(count)));
    b.addEventListener('click', onclick);
    return b;
  }

  /* سطر فرع: اسمه + القيمة المختارة + مسح صغير، ويفتح خانة بحث وقايمة */
  var ALL_LABEL = {'القارئ': 'كل القراء', 'الرواية': 'كل الروايات', 'النوع': 'كل الأنواع',
    'نوع التلاوة': 'كل الأنواع', 'الجزء': 'كل الأجزاء', 'السورة': 'كل السور'};
  function branch(k, title, value, opts, onpick, onclear, searchable) {
    var open = ui.br === k;
    var row = el('div', 'qv-br' + (open ? ' open' : ''));
    var head = el('button', 'qv-brh');
    head.type = 'button';
    head.appendChild(el('span', 'qv-brn', title));
    head.appendChild(el('span', 'qv-brv' + (value ? ' on' : ''), value || (ALL_LABEL[title] || 'كل')));
    var avail = opts.filter(function (o) { return (o.c || 0) > 0; }).length || opts.length;
    head.appendChild(el('span', 'qv-brc', fmt(avail)));
    if (value) {
      var x = el('button', 'qv-brx', '×');
      x.type = 'button';
      x.setAttribute('role', 'button');
      x.setAttribute('aria-label', 'مسح ' + title);
      x.addEventListener('click', function (ev) { ev.stopPropagation(); onclear(); });
      head.appendChild(x);
    }
    head.addEventListener('click', function () { ui.br = open ? null : k; render(); });
    row.appendChild(head);

    if (open) {
      var body = el('div', 'qv-brb');
      var q = ui.q[k] || '';
      if (searchable) {
        var inp = el('input', 'qv-brs');
        inp.type = 'search';
        inp.placeholder = 'اكتب للبحث…';
        inp.value = q;
        inp.setAttribute('aria-label', 'بحث في ' + title);
        inp.addEventListener('input', function () {
          ui.q[k] = inp.value;
          fill(list, opts, inp.value, onpick);
        });
        body.appendChild(inp);
      }
      var list = el('div', 'qv-brl');
      fill(list, opts, q, onpick);
      body.appendChild(list);
      row.appendChild(body);
      setTimeout(function () {
        var f = row.querySelector('.qv-brs');
        /* ممنوع فتح الكيبورد تلقائيًا */
      }, 30);
    }
    return row;
  }
  function fill(list, opts, q, onpick) {
    list.innerHTML = '';
    var nq = norm(q);
    var shown = 0;
    opts.forEach(function (o) {
      if (nq && norm(o.n).indexOf(nq) < 0) return;
      if (!nq && o.c === 0 && !o.v0) return;
      shown++;
      if (shown > 200) return;
      list.appendChild(opt(o.n, o.c, o.on, function () { onpick(o.v); }));
    });
    if (!shown) list.appendChild(el('div', 'qv-panel-load', 'مفيش نتايج بالاسم ده.'));
  }

  /* ---------- الرسم ---------- */
  function render() {
    panel.innerHTML = '';
    if (!st.topic) renderTopics();
    else if (st.topic === 'quran') renderQuran();
    else renderHadith();
    paint();
    subs.forEach(function (f) { try { f(); } catch (e) {} });
  }

  function renderTopics() {
    panel.appendChild(el('div', 'qv-panel-h', 'اختر التوبيك'));
    var wrap = el('div', 'qv-topics');
    data.topics.forEach(function (t) {
      var b = el('button', 'qv-topic');
      b.type = 'button';
      b.appendChild(el('b', null, t.n));
      b.appendChild(el('span', null, fmt(t.c) + ' مادة'));
      b.addEventListener('click', function () { st.topic = t.k; ui.br = null; render(); });
      wrap.appendChild(b);
    });
    panel.appendChild(wrap);
    panel.appendChild(foot());
  }

  function head(title) {
    var h = el('div', 'qv-panel-h');
    var back = el('button', 'qv-back', '‹ كل التوبيكس');
    back.type = 'button';
    back.addEventListener('click', function () { st.topic = null; ui.br = null; render(); });
    h.appendChild(back);
    h.appendChild(el('span', null, title));
    return h;
  }

  function renderQuran() {
    panel.appendChild(head('القرآن'));
    panel.appendChild(el('div', 'qv-ftitle', 'صفّي المكتبة — اختار الشيخ أو السورة'));
    var tree = el('div', 'qv-tree');
    var isVideo = st.type === 'video';
    var pl = isVideo ? [] : pool();
    var vmap = data.quran.vmap || {};

    /* 1) النوع */
    var vids = data.quran.vreciters || [];
    var hasVideo = !st.reciter || vids.some(function (v) { return v.n === st.reciter; });
    var typeOpts = data.quran.types.filter(function (t) { return t.k !== 'video' || hasVideo; })
      .map(function (t) { return { n: t.n, c: t.c, v: t.k, on: st.type === t.k }; });
    if (typeOpts.length > 1) tree.appendChild(branch('type', 'النوع', isVideo ? 'مصوّر' : (st.type === 'audio' ? 'صوتي' : 'الكل'), typeOpts,
      function (v) { st.type = v; if (v === 'video') { st.riwayah = null; } ui.br = null; render(); },
      function () { st.type = 'audio'; ui.br = null; render(); }, false));

    /* 2) القارئ */
    var recOpts;
    if (isVideo) {
      recOpts = Object.keys(vmap).map(function (n) {
        var c = 0, m = vmap[n];
        Object.keys(m).forEach(function (k) { c += m[k]; });
        return { n: n, c: c, v: n, on: st.reciter === n };
      }).sort(function (a, b) { return b.c - a.c; });
      if (st.surah) recOpts = recOpts.filter(function (o) { return vmap[o.v][st.surah]; });
    } else {
      recOpts = pl.map(function (r) { return { n: r.n, c: recCount(r), v: r.n, on: st.reciter === r.n }; });
    }
    tree.appendChild(branch('reciter', 'القارئ', st.reciter, recOpts,
      function (v) { st.reciter = v; ui.br = null; render(); },
      function () { st.reciter = null; ui.br = null; render(); }, true));

    /* 3) الرواية (للصوتي فقط) */
    var pl2 = st.reciter ? pl.filter(function (r) { return r.n === st.reciter; }) : pl;
    if (!isVideo) {
      var rw = {};
      pl2.forEach(function (r) {
        var list = (r.rr && r.rr.length) ? r.rr : (r.r ? [r.r] : []);
        list.forEach(function (x) { rw[x] = (rw[x] || 0) + r.t; });
      });
      tree.appendChild(branch('riwayah', 'الرواية', st.riwayah,
        data.quran.riwayahs.map(function (x) { return { n: x.n, c: rw[x.n] || 0, v: x.n, on: st.riwayah === x.n }; }),
        function (v) { st.riwayah = v; ui.br = null; render(); },
        function () { st.riwayah = null; ui.br = null; render(); }, true));
    }

    /* 3أ) الرواية + نوع التلاوة للفيديو — نفس فروع الصوتي */
    if (isVideo) {
      var vd = data.quran.vdet || {};
      var vpool = [];
      Object.keys(vd).forEach(function (n) {
        if (st.reciter && n !== st.reciter) return;
        vd[n].forEach(function (x) { if (!st.surah || x.s === +st.surah) vpool.push(x); });
      });
      var vrw = {};
      vpool.forEach(function (x) { if (x.r) vrw[x.r] = (vrw[x.r] || 0) + 1; });
      var vrwOpts = Object.keys(vrw).map(function (n) { return { n: n, c: vrw[n], v: n, on: st.riwayah === n }; });
      if (vrwOpts.length > 1) {
        tree.appendChild(branch('riwayah', 'الرواية', st.riwayah, vrwOpts,
          function (v) { st.riwayah = v; ui.br = null; render(); },
          function () { st.riwayah = null; ui.br = null; render(); }, true));
      }
      var vkk = {};
      vpool.forEach(function (x) { if (!st.riwayah || x.r === st.riwayah) vkk[x.k] = (vkk[x.k] || 0) + 1; });
      var vkOpts = ['مرتّل', 'مجوّد'].map(function (x) { return { n: x, c: vkk[x] || 0, v: x, on: st.kind === x }; });
      if (vkOpts.filter(function (o) { return o.c > 0; }).length > 1) {
        tree.appendChild(branch('kind', 'نوع التلاوة', st.kind, vkOpts,
          function (v) { st.kind = v; ui.br = null; render(); },
          function () { st.kind = null; ui.br = null; render(); }, false));
      }
    }
    /* 3ب) نوع التلاوة (مرتّل/مجوّد) — يظهر بس لو القارئ عنده الاتنين */
    if (!isVideo) {
      var kk = {};
      pl2.forEach(function (r) { (r.k || []).forEach(function (x) { kk[x] = (kk[x] || 0) + r.t; }); });
      var kOpts = (data.quran.kinds || ['مرتّل', 'مجوّد'])
        .map(function (x) { return { n: x, c: kk[x] || 0, v: x, on: st.kind === x }; });
      if (kOpts.filter(function (o) { return o.c > 0; }).length > 1) {
        tree.appendChild(branch('kind', 'نوع التلاوة', st.kind, kOpts,
          function (v) { st.kind = v; ui.br = null; render(); },
          function () { st.kind = null; ui.br = null; render(); }, false));
      }
    }

    /* 4) الجزء — مقفول لو سورة مختارة */
    var jm = {};
    if (!isVideo) {
      pl2.forEach(function (r) { Object.keys(r.j).forEach(function (k) { jm[k] = (jm[k] || 0) + r.j[k]; }); });
    } else {
      Object.keys(vmap).forEach(function (n) {
        if (st.reciter && n !== st.reciter) return;
        var m = vmap[n];
        Object.keys(m).forEach(function (sn) {
          var jz = (data.quran.surah_juzs || {})[sn] || [];
          jz.forEach(function (j) { jm[j] = (jm[j] || 0) + m[sn]; });
        });
      });
    }
    /* الجزء والسورة بيتكاملوا: جزء → سور الجزء، سورة → أجزاء السورة */
    var juzOpts = data.quran.juzs.map(function (x, i) {
      return { n: x.n, c: jm[i + 1] || 0, v: i + 1, on: st.juz === i + 1 };
    });
    if (st.surah) {
      var sJuzs = (data.quran.surah_juzs || {})[String(st.surah)] || [];
      juzOpts = juzOpts.filter(function (o) { return sJuzs.indexOf(o.v) >= 0; });
    }
    tree.appendChild(branch('juz', 'الجزء', st.juz ? data.quran.juzs[st.juz - 1].n : '', juzOpts,
      function (v) { st.juz = v; ui.br = null; render(); },
      function () { st.juz = null; ui.br = null; render(); }, true));

    /* 5) السورة — لو جزء مختار، سور الجزء بس */
    var sm = {}, surOpts;
    if (!isVideo) {
      pl2.forEach(function (r) { Object.keys(r.s).forEach(function (k) { sm[k] = (sm[k] || 0) + r.s[k]; }); });
      surOpts = data.quran.surahs.map(function (x, i) { return { n: x.n, c: sm[i + 1] || 0, v: i + 1, on: st.surah === i + 1 }; });
    } else {
      var vm = {};
      Object.keys(vmap).forEach(function (n) {
        if (st.reciter && n !== st.reciter) return;
        Object.keys(vmap[n]).forEach(function (sn) { vm[sn] = (vm[sn] || 0) + vmap[n][sn]; });
      });
      surOpts = data.quran.surahs.map(function (x, i) { return { n: x.n, c: vm[i + 1] || 0, v: i + 1, on: st.surah === i + 1 }; });
    }
    if (st.juz) {
      var inJuz = (data.quran.juz_surahs || {})[String(st.juz)] || [];
      surOpts = surOpts.filter(function (o) { return inJuz.indexOf(o.v) >= 0; });
    }
    tree.appendChild(branch('surah', 'السورة', st.surah ? data.quran.surahs[st.surah - 1].n : '', surOpts,
      function (v) { st.surah = v; ui.br = null; render(); },
      function () { st.surah = null; ui.br = null; render(); }, true));

    if (st.reciter || st.surah) {
      var cta = el('button', 'qv-cta', 'اعرض التلاوات');
      cta.type = 'button';
      cta.addEventListener('click', function () {
        ui.br = null; render();
        var r = document.querySelector('.rcard') || document.getElementById('lib');
        if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      tree.appendChild(cta);
    }
    panel.appendChild(tree);
    panel.appendChild(foot());
  }

  function renderHadith() {
    panel.appendChild(head('الحديث'));
    var tree = el('div', 'qv-tree');
    var books = data.hadith.books;

    tree.appendChild(branch('book', 'الكتاب', st.book,
      books.map(function (b) { return { n: b.n, c: b.c, v: b.n, on: st.book === b.n }; }),
      function (v) { st.book = v; st.page = null; ui.br = null; render(); },
      function () { st.book = null; st.page = null; ui.br = null; render(); }, true));

    var bk = books.filter(function (b) { return b.n === st.book; })[0];
    if (bk) {
      tree.appendChild(branch('page', 'الصفحة', st.page ? 'صفحة ' + st.page : '',
        bk.p.map(function (p) { return { n: 'صفحة ' + p.n, c: p.c, v: p.n, on: st.page === p.n }; }),
        function (v) { st.page = v; ui.br = null; render(); },
        function () { st.page = null; ui.br = null; render(); }, true));
    }

    /* بحث في النص: نتايج حقيقية من فهرس الأحاديث */
    var openT = ui.br === 'text';
    var row = el('div', 'qv-br' + (openT ? ' open' : ''));
    var h = el('button', 'qv-brh');
    h.type = 'button';
    h.appendChild(el('span', 'qv-brn', 'بحث في النص'));
    h.appendChild(el('span', 'qv-brv' + (st.qtext ? ' on' : ''), st.qtext || 'اكتب كلمة'));
    h.addEventListener('click', function () { ui.br = openT ? null : 'text'; render(); });
    row.appendChild(h);
    if (openT) {
      var body = el('div', 'qv-brb');
      var tin = el('input', 'qv-brs');
      tin.type = 'search';
      tin.placeholder = 'اكتب كلمة من الحديث…';
      tin.value = st.qtext;
      var res = el('div', 'qv-hres');
      body.appendChild(tin); body.appendChild(res);
      row.appendChild(body);
      var timer = null;
      function run() {
        var q = norm(st.qtext);
        res.innerHTML = '';
        if (q.length < 2) { res.appendChild(el('div', 'qv-panel-load', 'اكتب حرفين على الأقل.')); return; }
        if (!hidx) { res.appendChild(el('div', 'qv-panel-load', 'جارٍ التحميل…')); loadHidx(run); return; }
        var out = 0;
        hidx.items.forEach(function (it) {
          if (out >= 25) return;
          var b = hidx.books[it[0]];
          if (st.book && b.n !== st.book) return;
          if (st.page && it[1] !== st.page) return;
          if (norm(it[3]).indexOf(q) < 0) return;
          out++;
          var a = el('a');
          a.href = 'hadith/' + b.s + '/p' + it[1] + '/';
          a.appendChild(el('b', null, b.n + ' · صفحة ' + it[1] + ' · حديث ' + it[2]));
          a.appendChild(el('span', null, it[3].slice(0, 150) + (it[3].length > 150 ? '…' : '')));
          res.appendChild(a);
        });
        if (!out) res.appendChild(el('div', 'qv-panel-load', 'مفيش حديث فيه الكلمة دي.'));
      }
      tin.addEventListener('input', function () {
        st.qtext = tin.value;
        clearTimeout(timer); timer = setTimeout(run, 220);
      });
      setTimeout(function () { run(); }, 30);
    }
    tree.appendChild(row);

    panel.appendChild(tree);
    panel.appendChild(foot());
  }

  function foot() {
    var f = el('div', 'qv-panel-f');
    var clear = el('button', 'qv-btn-clear', 'مسح');
    clear.type = 'button';
    clear.addEventListener('click', function () {
      st = { topic: st.topic, type: null, reciter: null, riwayah: null, surah: null, juz: null,
             kind: null, book: null, page: null, qtext: '' };
      ui = { br: null, q: {} };
      render();
    });
    var done = el('button', 'qv-btn-done', 'تم');
    done.type = 'button';
    done.addEventListener('click', function () { close(); var u = target(); if (u) location.href = u; });
    f.appendChild(clear);
    f.appendChild(done);
    return f;
  }

  function target() {
    var qp = [];
    if (st.topic) qp.push('topic=' + st.topic);
    if (st.topic === 'quran') {
      if (st.type) qp.push('type=' + (st.type === 'video' ? 'video' : 'audio'));
      if (st.type === 'video' && st.riwayah) qp.push('riwayah=' + encodeURIComponent(st.riwayah));
      if (st.type === 'video' && st.kind) qp.push('kind=' + encodeURIComponent(st.kind));
      if (st.reciter) qp.push('reciter=' + encodeURIComponent(st.reciter));
      if (st.riwayah) qp.push('riwayah=' + encodeURIComponent(st.riwayah));
      if (st.surah) qp.push('surah=' + st.surah);
      if (st.juz) qp.push('juz=' + st.juz);
      if (st.kind) qp.push('kind=' + encodeURIComponent(st.kind));
    }
    if (st.topic === 'hadith') {
      if (st.book) qp.push('book=' + encodeURIComponent(st.book));
      if (st.page) qp.push('page=' + st.page);
      if (st.qtext) qp.push('q=' + encodeURIComponent(st.qtext));
    }
    if (!qp.length) return '/search/';
    return '/search/?' + qp.join('&');
  }

  /* ---------- الوسوم داخل المربع ---------- */
  function paint() {
    chips.innerHTML = '';
    function chip(label, clearFn) {
      var c = el('span', 'qv-chip-s');
      c.appendChild(el('span', null, label));
      var x = el('button', 'qv-chip-x', '×');
      x.type = 'button';
      x.setAttribute('aria-label', 'إزالة ' + label);
      x.addEventListener('click', function () { clearFn(); render(); });
      c.appendChild(x);
      chips.appendChild(c);
    }
    if (st.topic) {
      var t = data.topics.filter(function (x) { return x.k === st.topic; })[0];
      if (t) chip(t.n, function () { st.topic = null; ui.br = null; });
    }
    if (st.topic === 'quran') {
      if (st.type === 'video') chip('مصوّر', function () { st.type = null; });
      if (st.type === 'audio') chip('صوتي', function () { st.type = null; });
      if (st.reciter) chip(st.reciter, function () { st.reciter = null; });
      if (st.riwayah) chip(st.riwayah, function () { st.riwayah = null; });
      if (st.kind) chip(st.kind, function () { st.kind = null; });
      if (st.surah) chip(data.quran.surahs[st.surah - 1].n, function () { st.surah = null; });
      if (st.juz) chip(data.quran.juzs[st.juz - 1].n, function () { st.juz = null; });
    }
    if (st.topic === 'hadith') {
      if (st.book) chip(st.book, function () { st.book = null; st.page = null; });
      if (st.page) chip('صفحة ' + st.page, function () { st.page = null; });
    }
    box.classList.toggle('has-chips', chips.children.length > 0);
  }

  /* ---------- الفتح والإغلاق ---------- */
  function open() {
    box.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    panel.hidden = false;
    load(function () { render(); });
  }
  function close() {
    box.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    panel.hidden = true;
  }
  btn.addEventListener('click', function () {
    if (box.classList.contains('open')) close(); else open();
  });
  document.addEventListener('click', function (e) {
    if (!box.classList.contains('open')) return;
    if (!document.contains(e.target)) return;
    if (box.contains(e.target)) return;
    close();
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && box.classList.contains('open')) close();
  });
  if (form) form.addEventListener('submit', function (e) {
    if (input && !input.value.trim()) {
      e.preventDefault();
      if (st.topic) { close(); location.href = target(); } else { open(); }
    }
  });
  window.QVFilter = {
    get: function () { return { topic: st.topic, type: st.type, reciter: st.reciter, riwayah: st.riwayah,
                                surah: st.surah, juz: st.juz, kind: st.kind, book: st.book, page: st.page }; },
    clear: function (k) {
      if (k === 'topic') { st.topic = null; } else { st[k] = null; if (k === 'book') st.page = null; if (k === 'surah') { /* الجزء يرجع */ } }
      ui.br = null; render();
    },
    subscribe: function (fn) { subs.push(fn); }
  };
  load(function () { paint(); });
})();
