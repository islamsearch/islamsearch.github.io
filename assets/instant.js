/* بحث فوري زي جوجل تحت مربع البحث — نتايج مجموعة بالنوع، مع عدّادات وحالة في الـURL */
(function () {
  'use strict';
  var box = document.getElementById('sbox');
  if (!box) return;
  var form = document.getElementById('sform');
  var input = document.getElementById('q');
  if (!form || !input) return;

  var idx = null, loading = false;
  var hidx = null, hloading = false;
  var qidx = null, qloading = false;
  var res = document.createElement('div');
  res.className = 'qv-res';
  res.hidden = true;
  form.parentNode.insertBefore(res, form.nextSibling);

  var AR = '٠١٢٣٤٥٦٧٨٩';
  var MAXG = 8, DEB = 200;
  var active = -1;

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  var SYN = {
    'صوت': 'صوتي', 'صوتيات': 'صوتي', 'مرئي': 'فيديو', 'مرئيه': 'فيديو', 'مصور': 'فيديو',
    'مصوره': 'فيديو', 'فيديوهات': 'فيديو', 'اجزاء': 'جزء', 'سور': 'سوره', 'قراء': 'قارئ',
    'قراءه': 'روايه', 'روايات': 'روايه', 'شيخ': 'قارئ', 'الشيخ': 'قارئ', 'mp3': 'صوتي'
  };
  function stem(w) {
    var x = w;
    if (x.length > 4 && x.indexOf('ال') === 0) x = x.slice(2);
    if (x.length > 3) x = x.replace(/^(وال|بال|كال|فال|لل)/, '');
    if (x.length > 4) x = x.replace(/(ات|ون|ين|ها|هم|كما|هما|ية)$/, '');
    return x;
  }
  function norm(s) {
    var t = String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/\s+/g, ' ').trim();
    t = t.replace(/عبدال/g, 'عبد ال');
    t = t.split(' ').map(function (w) { return SYN[w] || w; }).join(' ');
    return t;
  }
  function normLoose(s) {
    return norm(s).split(' ').map(stem).join(' ');
  }
  function ed1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    var i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++d > 1) return 2;
      if (a.length > b.length) i++;
      else if (a.length < b.length) j++;
      else { i++; j++; }
    }
    return d + (i < a.length || j < b.length ? 1 : 0);
  }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  var pending = null;
  function load(cb) {
    if (idx) { cb(); return; }
    pending = cb;
    if (loading) return;
    loading = true;
    fetch('data/search.json').then(function (r) { return r.json(); }).then(function (d) {
      idx = d; loading = false;
      var f = pending; pending = null;
      if (f) f(); else cb();
    }).catch(function () { loading = false; });
  }
  function loadQ(cb) {
    if (qidx) { cb(); return; }
    if (qloading) return;
    qloading = true;
    fetch('data/quran_index.json').then(function (r) { return r.json(); })
      .then(function (d) { qidx = d; qloading = false; cb(); })
      .catch(function () { qloading = false; });
  }
  function loadH(cb) {
    if (hidx) { cb(); return; }
    if (hloading) return;
    hloading = true;
    fetch('data/hadith_index.json').then(function (r) { return r.json(); }).then(function (d) { hidx = d; hloading = false; cb(); })
      .catch(function () { hloading = false; });
  }

  /* ترتيب: تطابق تام ٠ ← يبدأ بالكلمة ١ ← كلمة كاملة ٢ ← جزئي ٣ ← جذور ٤ ← خطأ حرف ٥ */
  function rank(name, q) {
    var n = norm(name), qq = norm(q);
    if (n === qq) return 0;
    if (n.indexOf(qq) === 0) return 1;
    var w = n.split(' ');
    for (var i = 0; i < w.length; i++) if (w[i] === qq) return 2;
    for (var k = 0; k < w.length; k++) if (w[k].indexOf(qq) === 0) return 3;
    if (qq.length <= 3) return 9;
    if (n.indexOf(qq) > 0) return 4;
    if (normLoose(name).indexOf(normLoose(qq)) >= 0) return 5;
    if (qq.length >= 5) {
      for (var j = 0; j < w.length; j++) {
        if (w[j].length >= 5 && w[j][0] === qq[0] && ed1(w[j], qq) <= 1) return 6;
      }
    }
    return 9;
  }

  var WORDS = ['', 'الاول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر',
    'التاسع عشر', 'العشرون', 'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون',
    'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

  function parse(raw) {
    var q = norm(raw), out = { juz: 0, surah: 0, riwayah: '', type: '', rest: q };
    var mJ = q.match(/(?:ال)?جزء\s*([0-9]+)/);
    if (!mJ) {
      for (var i = 1; i < WORDS.length; i++) {
        if (WORDS[i] && q.indexOf('جزء ' + WORDS[i]) >= 0) { mJ = [null, String(i)]; break; }
      }
    }
    if (mJ) { out.juz = parseInt(mJ[1], 10); out.rest = out.rest.replace(/(?:ال)?جزء\s*\S+(?:\s\S+)?/, ' '); }
    var mS = q.match(/سوره\s+([^\s]+)/);
    if (mS) { out.surahName = mS[1]; out.rest = out.rest.replace(/سوره\s+[^\s]+/, ' '); }
    var mSN = q.match(/سوره\s*([0-9]+)/);
    if (mSN) { out.surah = parseInt(mSN[1], 10); out.rest = out.rest.replace(/سوره\s*[0-9]+/, ' '); }
    var mR = q.match(/روايه\s+([^\s]+)/);
    if (mR) { out.riwayah = mR[1]; out.rest = out.rest.replace(/روايه\s+[^\s]+/, ' '); }
    if (/(^|\s)(صوتي|فيديو)(\s|$)/.test(q)) out.type = q.indexOf('فيديو') >= 0 ? 'فيديو' : 'صوتي';
    out.rest = out.rest.replace(/(^|\s)(صوتي|فيديو)(\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    return out;
  }

  function search(raw) {
    var p = parse(raw);
    var q = norm(p.rest || raw);
    if (!norm(raw).length) { res.hidden = true; return; }
    load(function () {
      var groups = [];
      function add(title, rows) { if (rows && rows.length) groups.push({ t: title, rows: rows.slice(0, MAXG), n: rows.length }); }

      /* الجزء */
      var jz = null;
      if (p.juz) jz = idx.juzs.filter(function (x) { return x.i === p.juz; })[0];
      else if (q) {
        jz = idx.juzs.map(function (x) { return { x: x, k: rank('الجزء ' + x.i, q) }; })
          .filter(function (o) { return o.k < 9; }).sort(function (a, b) { return a.k - b.k; })[0];
        if (jz) jz = jz.x;
      }
      if (jz) add('أجزاء', [{ n: 'الجزء ' + fmt(jz.i), s: fmt(jz.c) + ' تسجيلًا', u: jz.u }]);

      /* السورة */
      var sr = null;
      if (p.surah) sr = idx.surahs.filter(function (x) { return x.i === p.surah; })[0];
      if (!sr && p.surahName) {
        sr = idx.surahs.map(function (x) { return { x: x, k: rank(x.n, p.surahName) }; })
          .filter(function (o) { return o.k < 9; }).sort(function (a, b) { return a.k - b.k; })[0];
        if (sr) sr = sr.x;
      }
      if (!sr && q) {
        var toksS = q.split(' ').filter(function (t) { return t.length > 1; });
        var bestS = null;
        toksS.forEach(function (t) {
          var o = idx.surahs.map(function (x) { return { x: x, k: rank(x.n, t) }; })
            .filter(function (o2) { return o2.k < 9; }).sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; })[0];
          if (o && (!bestS || o.k < bestS.k)) bestS = o;
        });
        if (bestS) sr = bestS.x;
      }
      /* «٢٥٥» أو «الآية ٢٥٥» → البقرة */
      if (!sr && /(^|\s)(255)(\s|$)/.test(norm(raw))) {
        sr = idx.surahs.filter(function (x) { return x.i === 2; })[0];
      }
      if (sr) add('سور', [{ n: sr.n, s: 'السورة رقم ' + fmt(sr.i) + ' · ' + fmt(sr.c) + ' قارئًا', u: sr.u }]);

      /* آية الكرسي → البقرة */
      if (/ايه الكرسي/.test(norm(raw))) {
        var bq = idx.surahs.filter(function (x) { return x.i === 2; })[0];
        if (bq) add('بالآية', [{ n: 'آية الكرسي في سورة البقرة', s: 'سورة البقرة · الآية ٢٥٥', u: bq.u }]);
      }

      /* الرواية */
      var rw = null;
      if (p.riwayah) {
        rw = idx.riwayahs.map(function (x) { return { x: x, k: rank(x.n, p.riwayah) }; })
          .filter(function (o) { return o.k < 9; }).sort(function (a, b) { return a.k - b.k; })[0];
        if (rw) rw = rw.x;
      }
      if (!rw && q) {
        rw = idx.riwayahs.map(function (x) { return { x: x, k: rank(x.n, q) }; })
          .filter(function (o) { return o.k < 9; }).sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; })[0];
        if (rw) rw = rw.x;
      }
      if (rw) add('روايات', [{ n: rw.n, s: fmt(rw.c) + ' تسجيلًا', u: rw.u }]);

      /* اسم القارئ في البحث: نشيل منه اسم السورة والرواية والجزء اللي اتعرّفوا */
      var base = q || norm(raw);
      if (sr) base = base.replace(norm(sr.n), ' ').replace(/سوره/g, ' ').replace(/\s+/g, ' ').trim();
      if (rw) base = base.replace(norm(rw.n), ' ').replace(/روايه/g, ' ').replace(/\s+/g, ' ').trim();
      if (p.juz) base = base.replace(/(?:ال)?جزء\s*\S+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!base) base = q || norm(raw);

      /* قرّاء: كل كلمة في البحث لازم تتحقق، والنتيجة بأسوأ ترتيب بينهم */
      function rankAll(name, query) {
        var toks = norm(query).split(' ').filter(function (t) { return t.length > 1; });
        if (!toks.length) return rank(name, query);
        var worst = 0;
        for (var i = 0; i < toks.length; i++) {
          var k = rank(name, toks[i]);
          if (k >= 9) return 9;
          if (k > worst) worst = k;
        }
        return worst;
      }
      var recs = idx.reciters.map(function (r) { return { r: r, k: rankAll(r.n, base) }; })
        .filter(function (x) { return x.k < 9; })
        .sort(function (a, b) { return a.k - b.k || b.r.c - a.r.c; });
      add('قرّاء', recs.map(function (x) {
        var r = x.r;
        return { n: r.n, s: fmt(r.c) + ' تلاوة' + (r.v ? ' · ' + fmt(r.v) + ' فيديو' : '') +
                 (r.r.length ? ' · ' + r.r.join('، ') : ''), u: r.u,
                 alt: r.v ? { t: 'فيديو', u: 'search/quran/video/' } : null };
      }));

      /* سور لو مفيش سورة محددة */
      if (!sr) {
        var srows = idx.surahs.map(function (x) { return { x: x, k: rank(x.n, base) }; })
          .filter(function (o) { return o.k < 9; })
          .sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; });
        add('سور', srows.map(function (o) {
          return { n: o.x.n, s: 'السورة رقم ' + fmt(o.x.i) + ' · ' + fmt(o.x.c) + ' قارئًا', u: o.x.u };
        }));
      }
      if (!rw) {
        var rrows = idx.riwayahs.map(function (x) { return { x: x, k: rank(x.n, base) }; })
          .filter(function (o) { return o.k < 9; }).sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; });
        add('روايات', rrows.map(function (o) { return { n: o.x.n, s: fmt(o.x.c) + ' تسجيلًا', u: o.x.u }; }));
      }
      /* فيديو */
      var vrows = p.type === 'فيديو' ? idx.videos.slice(0, 60)
        : idx.videos.filter(function (v) { return rank(v.r || v.t, base) < 9; });
      add('فيديو', vrows.map(function (v) { return { n: v.t || v.r, s: v.r, u: 'search/quran/video/' }; }));

      /* قارئ + سورة → نتيجة مباشرة */
      var direct = null;
      var fullQ = q || norm(raw);
      var recsStrict = idx.reciters.map(function (r) { return { r: r, k: rankAll(r.n, fullQ) }; })
        .filter(function (x) { return x.k < 9; })
        .sort(function (a, b) { return a.k - b.k || b.r.c - a.r.c; });
      var strongSurah = !!(p.surah || p.surahName);
      if (!strongSurah && sr) strongSurah = norm(raw).split(' ').indexOf(norm(sr.n)) >= 0 && norm(sr.n).length > 3;
      var dRec = (recsStrict[0] && recsStrict[0].k <= 2) ? recsStrict[0] : (recs[0] && recs[0].k <= 2 ? recs[0] : null);
      if (dRec && sr && strongSurah && dRec.r.s.indexOf(sr.i) >= 0) {
        direct = { n: 'سورة ' + sr.n + ' عند ' + dRec.r.n, s: 'افتح التلاوة على طول',
                   u: dRec.r.u + '?s=' + sr.i };
      }
      if (direct) groups.unshift({ t: 'مباشر', rows: [direct], n: 1 });

      paint(groups, raw);
      /* آيات القرآن: بحث في نص الآية نفسه */
      if (q.length >= 2) {
        loadQ(function () {
          if (!qidx || norm(input.value) !== norm(raw)) return;
          var ay = [];
          for (var i = 0; i < qidx.items.length && ay.length < MAXG; i++) {
            var it = qidx.items[i];
            if (norm(it[4]).indexOf(q) < 0) continue;
            var sn = idx.surahs[it[0] - 1];
            ay.push({ n: (sn ? sn.n : 'سورة ' + it[0]) + ' · الآية ' + fmt(it[1]),
                      s: it[4].slice(0, 120) + (it[4].length > 120 ? '…' : ''),
                      u: (sn ? sn.u : 'surahs/') + '#a' + it[1] });
          }
          if (ay.length) {
            var g2 = el('div', 'qv-res-g');
            g2.appendChild(el('h5', null, 'آيات (' + fmt(ay.length) + ')'));
            ay.forEach(function (o) { g2.appendChild(row(o, q)); });
            res.insertBefore(g2, res.firstChild ? res.firstChild.nextSibling : null);
          }
        });
        loadH(function () {
          if (!hidx || norm(input.value) !== norm(raw)) return;
          var hits = [];
          for (var i = 0; i < hidx.items.length && hits.length < MAXG; i++) {
            var it = hidx.items[i];
            if (norm(it[3]).indexOf(q) < 0) continue;
            var b = hidx.books[it[0]];
            hits.push({ n: it[3].slice(0, 110) + (it[3].length > 110 ? '…' : ''),
                        s: b.n + ' · صفحة ' + it[1] + ' · حديث ' + it[2],
                        u: 'hadith/' + b.s + '/p' + it[1] + '/' });
          }
          if (hits.length) {
            var g = el('div', 'qv-res-g');
            g.appendChild(el('h5', null, 'أحاديث (' + fmt(hits.length) + ')'));
            hits.forEach(function (h) { g.appendChild(row(h, q)); });
            res.appendChild(g);
          }
        });
      }
    });
  }

  function mark(text, q) {
    var frag = document.createDocumentFragment();
    var nt = norm(text);
    var i = nt.indexOf(q);
    if (!q || i < 0) { frag.appendChild(document.createTextNode(text)); return frag; }
    frag.appendChild(document.createTextNode(text.slice(0, i)));
    var m = el('mark', null, text.slice(i, i + q.length));
    frag.appendChild(m);
    frag.appendChild(document.createTextNode(text.slice(i + q.length)));
    return frag;
  }
  function row(o, q) {
    var a = el('a', 'qv-res-r');
    a.href = o.u;
    var b = el('b');
    b.appendChild(mark(o.n, q || ''));
    a.appendChild(b);
    if (o.s) a.appendChild(el('span', null, o.s));
    if (o.alt) a.appendChild(el('i', 'qv-res-alt', o.alt.t));
    return a;
  }
  function paint(groups, raw) {
    res.innerHTML = '';
    active = -1;
    if (!groups.length) {
      res.appendChild(el('div', 'qv-res-empty', 'مفيش نتايج عن «' + raw + '»، جرّب كلمة تانية.'));
      var sug = suggestions(norm(raw));
      if (sug.length) {
        var s = el('div', 'qv-res-g');
        s.appendChild(el('h5', null, 'اقتراحات'));
        sug.forEach(function (w) { s.appendChild(row(w, '')); });
        res.appendChild(s);
      }
      res.hidden = false;
      return;
    }
    var q = norm(raw);
    groups.forEach(function (g) {
      var b = el('div', 'qv-res-g');
      b.appendChild(el('h5', null, g.t + ' (' + fmt(g.n) + ')'));
      g.rows.forEach(function (o) { b.appendChild(row(o, q)); });
      res.appendChild(b);
    });
    res.hidden = false;
  }
  /* اقتراحات عند صفر نتايج: أقرب أسماء من الفهرس بمسافة حرف واحد */
  function suggestions(q) {
    var out = [], seen = {};
    function push(n, u) { if (!seen[n] && out.length < 3) { seen[n] = 1; out.push({ n: n, s: 'اقتراح', u: u }); } }
    idx.reciters.forEach(function (r) {
      if (out.length >= 3) return;
      var w = norm(r.n).split(' ');
      for (var i = 0; i < w.length; i++) if (w[i].length > 3 && ed1(w[i], q) <= 1) { push(r.n, r.u); break; }
    });
    if (out.length < 3) idx.surahs.forEach(function (x) { if (ed1(norm(x.n), q) <= 1) push(x.n, x.u); });
    return out;
  }

  /* حفظ الحالة في الـURL */
  function pushUrl(v) {
    try {
      var u = new URL(location.href);
      if (v.trim()) u.searchParams.set('q', v.trim()); else u.searchParams.delete('q');
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  }

  var timer = null;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    var v = input.value;
    timer = setTimeout(function () { search(v); pushUrl(v); }, DEB);
  });
  input.addEventListener('focus', function () { if (input.value.trim()) search(input.value); });
  document.addEventListener('click', function (e) {
    if (!document.contains(e.target)) return;
    if (box.contains(e.target)) return;
    res.hidden = true;
  });
  document.addEventListener('keydown', function (e) {
    if (res.hidden) { if (e.key === 'Escape') return; return; }
    var rows = [].slice.call(res.querySelectorAll('a.qv-res-r'));
    if (e.key === 'Escape') { res.hidden = true; return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!rows.length) return;
      active = e.key === 'ArrowDown' ? Math.min(active + 1, rows.length - 1) : Math.max(active - 1, 0);
      rows.forEach(function (r) { r.classList.remove('on'); });
      rows[active].classList.add('on');
      rows[active].scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && active >= 0 && rows[active]) { e.preventDefault(); location.href = rows[active].getAttribute('href'); }
  });
  form.addEventListener('submit', function (e) {
    if (!input.value.trim()) return;
    var first = res.querySelector('a.qv-res-r');
    if (first) { e.preventDefault(); location.href = first.getAttribute('href'); }
  });

  /* استرجاع البحث من الرابط */
  try {
    var qp = new URL(location.href).searchParams.get('q');
    if (qp) { input.value = qp; search(qp); }
  } catch (e) {}
})();
