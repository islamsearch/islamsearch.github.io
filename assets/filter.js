/* فلتر البحث — لوحة واحدة تحت مربع البحث */
(function () {
  'use strict';
  var box = document.getElementById('sbox');
  if (!box) return;
  var btn = document.getElementById('fbtn');
  var panel = document.getElementById('spanel');
  var chips = document.getElementById('schips');
  var form = document.getElementById('sform');
  var input = document.getElementById('q');
  var data = null, loading = false;
  var st = { topic: null, type: 'audio', reciter: null, riwayah: null, surah: null, juz: null,
             book: null, page: null };
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/[0-9]/g, function (d) { return AR[+d]; });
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
    fetch('data/filter.json').then(function (r) { return r.json(); }).then(function (d) {
      data = d; loading = false; cb();
    }).catch(function () {
      loading = false;
      panel.innerHTML = '<div class="qv-panel-load">تعذّر تحميل الفلتر. جرّب تحديث الصفحة.</div>';
    });
  }

  /* ---------- الحساب ---------- */
  function pool() {
    var q = data.quran;
    if (st.type === 'video') return [];
    return q.reciters.filter(function (r) {
      if (st.riwayah && r.r !== st.riwayah) return false;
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
  function sumBy(key, field) {
    var out = {};
    pool().forEach(function (r) {
      var v = field === 'riwayah' ? r.r : (field === 'surah' ? r.s[key] : r.j[key]);
      if (field === 'riwayah') { if (v) out[v] = (out[v] || 0) + r.t; }
      else if (v) out[key] = (out[key] || 0) + v;
    });
    return out;
  }

  /* ---------- الرسم ---------- */
  function opt(label, count, active, onclick) {
    var b = el('button', 'qv-opt' + (active ? ' on' : ''));
    b.type = 'button';
    b.appendChild(el('span', 'qv-opt-n', label));
    b.appendChild(el('i', 'qv-opt-c', fmt(count)));
    b.addEventListener('click', onclick);
    return b;
  }
  function group(title, nodes) {
    var g = el('div', 'qv-grp');
    g.appendChild(el('h4', null, title));
    var wrap = el('div', 'qv-opts');
    nodes.forEach(function (n) { wrap.appendChild(n); });
    g.appendChild(wrap);
    return g;
  }

  function render() {
    panel.innerHTML = '';
    if (!st.topic) renderTopics();
    else if (st.topic === 'quran') renderQuran();
    else renderHadith();
    paint();
  }

  function renderTopics() {
    panel.appendChild(el('div', 'qv-panel-h', 'اختر التوبيك'));
    var wrap = el('div', 'qv-topics');
    data.topics.forEach(function (t) {
      var b = el('button', 'qv-topic');
      b.type = 'button';
      b.appendChild(el('b', null, t.n));
      b.appendChild(el('span', null, fmt(t.c) + ' مادة'));
      b.addEventListener('click', function () { st.topic = t.k; render(); });
      wrap.appendChild(b);
    });
    panel.appendChild(wrap);
    panel.appendChild(foot());
  }

  function renderQuran() {
    var head = el('div', 'qv-panel-h');
    var back = el('button', 'qv-back', '‹ كل التوبيكس');
    back.type = 'button';
    back.addEventListener('click', function () { st.topic = null; render(); });
    head.appendChild(back);
    head.appendChild(el('span', null, 'القرآن'));
    panel.appendChild(head);

    panel.appendChild(group('النوع', data.quran.types.map(function (t) {
      return opt(t.n, t.c, st.type === t.k, function () {
        st.type = t.k;
        if (t.k === 'video') { st.reciter = null; st.riwayah = null; }
        render();
      });
    })));

    if (st.type === 'audio') {
      var pl = pool();
      panel.appendChild(group('القارئ', pl.slice(0, 400).map(function (r) {
        return opt(r.n, recCount(r), st.reciter === r.n, function () {
          st.reciter = st.reciter === r.n ? null : r.n;
          render();
        });
      })));
      var rw = sumBy(null, 'riwayah');
      panel.appendChild(group('الرواية', data.quran.riwayahs.map(function (x) {
        var c = rw[x.n] || 0;
        return opt(x.n, c, st.riwayah === x.n, function () {
          st.riwayah = st.riwayah === x.n ? null : x.n; render();
        });
      })));
      var sm = {};
      pl.forEach(function (r) { Object.keys(r.s).forEach(function (k) { sm[k] = (sm[k] || 0) + r.s[k]; }); });
      panel.appendChild(group('السورة', data.quran.surahs.map(function (x, i) {
        var c = sm[i + 1] || 0;
        return opt(x.n, c, st.surah === i + 1, function () {
          st.surah = st.surah === i + 1 ? null : i + 1; render();
        });
      })));
      var jm = {};
      pl.forEach(function (r) { Object.keys(r.j).forEach(function (k) { jm[k] = (jm[k] || 0) + r.j[k]; }); });
      panel.appendChild(group('الجزء', data.quran.juzs.map(function (x, i) {
        var c = jm[i + 1] || 0;
        return opt(x.n, c, st.juz === i + 1, function () {
          st.juz = st.juz === i + 1 ? null : i + 1; render();
        });
      })));
    } else {
      panel.appendChild(group('القارئ', data.quran.vreciters.map(function (r) {
        return opt(r.n, r.c, st.reciter === r.n, function () {
          st.reciter = st.reciter === r.n ? null : r.n; render();
        });
      })));
      panel.appendChild(group('السورة', data.quran.vsurahs.map(function (x, i) {
        return opt(x.n, x.c, st.surah === i + 1, function () {
          st.surah = st.surah === i + 1 ? null : i + 1; render();
        });
      })));
    }
    panel.appendChild(foot());
  }

  function renderHadith() {
    var head = el('div', 'qv-panel-h');
    var back = el('button', 'qv-back', '‹ كل التوبيكس');
    back.type = 'button';
    back.addEventListener('click', function () { st.topic = null; render(); });
    head.appendChild(back);
    head.appendChild(el('span', null, 'الحديث'));
    panel.appendChild(head);
    panel.appendChild(group('الكتاب', data.hadith.books.map(function (b) {
      return opt(b.n, b.c, st.book === b.n, function () {
        st.book = st.book === b.n ? null : b.n; st.page = null; render();
      });
    })));
    if (st.book) {
      var bk = data.hadith.books.filter(function (b) { return b.n === st.book; })[0];
      if (bk) panel.appendChild(group('الصفحة', bk.p.map(function (p) {
        return opt('صفحة ' + p.n, p.c, st.page === p.n, function () {
          st.page = st.page === p.n ? null : p.n; render();
        });
      })));
    }
    var tg = el('div', 'qv-grp');
    tg.appendChild(el('h4', null, 'بحث في النص'));
    var inp = el('input', 'qv-ptext');
    inp.type = 'search';
    inp.placeholder = 'اكتب كلمة من الحديث…';
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { location.href = 'search/?q=' + encodeURIComponent(inp.value); }
    });
    tg.appendChild(inp);
    panel.appendChild(tg);
    panel.appendChild(foot());
  }

  function foot() {
    var f = el('div', 'qv-panel-f');
    var clear = el('button', 'qv-btn-clear', 'مسح');
    clear.type = 'button';
    clear.addEventListener('click', function () {
      st = { topic: st.topic, type: 'audio', reciter: null, riwayah: null, surah: null, juz: null,
             book: null, page: null };
      render(); paint();
    });
    var done = el('button', 'qv-btn-done', 'تم');
    done.type = 'button';
    done.addEventListener('click', function () { close(); var u = target(); if (u) location.href = u; });
    f.appendChild(clear);
    f.appendChild(done);
    return f;
  }

  function target() {
    if (!st.topic) return '';
    if (st.topic === 'hadith') {
      var bk = data.hadith.books.filter(function (b) { return b.n === st.book; })[0];
      if (bk && st.page) {
        var pg = bk.p.filter(function (p) { return p.n === st.page; })[0];
        if (pg) return pg.u;
      }
      if (bk) return bk.u;
      return 'hadith/';
    }
    if (st.type === 'video') return 'videos/';
    var r = data.quran.reciters.filter(function (x) { return x.n === st.reciter; })[0];
    if (r && st.surah) return r.u + '?s=' + st.surah;
    if (r) return r.u;
    if (st.surah) return data.quran.surahs[st.surah - 1].u;
    if (st.juz) return data.quran.juzs[st.juz - 1].u;
    if (st.riwayah) {
      var rw = data.quran.riwayahs.filter(function (x) { return x.n === st.riwayah; })[0];
      if (rw) return rw.u;
    }
    return 'search/quran/';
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
      x.addEventListener('click', function () { clearFn(); render(); paint(); });
      c.appendChild(x);
      chips.appendChild(c);
    }
    if (st.topic) {
      var t = data.topics.filter(function (x) { return x.k === st.topic; })[0];
      if (t) chip(t.n, function () { st.topic = null; });
    }
    if (st.topic === 'quran') {
      if (st.type === 'video') chip('مصوّر', function () { st.type = 'audio'; });
      if (st.reciter) chip(st.reciter, function () { st.reciter = null; });
      if (st.riwayah) chip(st.riwayah, function () { st.riwayah = null; });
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
    load(function () { render(); paint(); });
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
    if (!document.contains(e.target)) return;   /* عنصر اتشال بعد إعادة الرسم */
    if (box.contains(e.target)) return;
    close();
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Esc') && box.classList.contains('open')) close();
  });
  form.addEventListener('submit', function (e) {
    if (input && !input.value.trim()) {
      e.preventDefault();
      if (st.topic) { close(); location.href = target(); } else { open(); }
    }
  });
  load(function () { paint(); });
})();
