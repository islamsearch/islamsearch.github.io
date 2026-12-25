/* بحث فوري زي جوجل تحت مربع البحث — نتايج مجموعة بالنوع */
(function () {
  'use strict';
  var box = document.getElementById('sbox');
  if (!box) return;
  var form = document.getElementById('sform');
  var input = document.getElementById('q');
  if (!form || !input) return;

  var idx = null, loading = false;
  var hidx = null, hloading = false;
  var res = document.createElement('div');
  res.className = 'qv-res';
  res.hidden = true;
  form.parentNode.insertBefore(res, form.nextSibling);

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  var SYN = {
    'صوت': 'صوتي', 'صوتيات': 'صوتي', 'مرئي': 'فيديو', 'مرئيه': 'فيديو', 'مصور': 'فيديو',
    'مصوره': 'فيديو', 'فيديوهات': 'فيديو', 'اجزاء': 'جزء', 'سور': 'سوره', 'قراء': 'قارئ',
    'قراءه': 'روايه', 'روايات': 'روايه', 'شيخ': 'قارئ', 'الشيخ': 'قارئ'
  };
  function stem(w) {
    var x = w;
    if (x.length > 4 && x.indexOf('ال') === 0) x = x.slice(2);
    if (x.length > 3 && /^(وال|بال|كال|فال|لل)/.test(x)) x = x.replace(/^(وال|بال|كال|فال|لل)/, '');
    if (x.length > 4) x = x.replace(/(ات|ون|ين|ها|هم|كما|هما|ية)$/, '');
    return x;
  }
  function norm(s) {
    var t = String(s || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '')
      .replace(/[٠-٩]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/\s+/g, ' ').trim();
    /* «عبدالرحمن» = «عبد الرحمن» */
    t = t.replace(/عبدال/g, 'عبد ال');
    t = t.split(' ').map(function (w) { return SYN[w] || w; }).join(' ');
    return t;
  }
  function normLoose(s) {
    return norm(s).split(' ').map(stem).join(' ');
  }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function load(cb) {
    if (idx) { cb(); return; }
    if (loading) return;
    loading = true;
    fetch('data/search.json').then(function (r) { return r.json(); }).then(function (d) { idx = d; loading = false; cb(); })
      .catch(function () { loading = false; });
  }
  function loadH(cb) {
    if (hidx) { cb(); return; }
    if (hloading) return;
    hloading = true;
    fetch('data/hadith_index.json').then(function (r) { return r.json(); }).then(function (d) { hidx = d; hloading = false; cb(); })
      .catch(function () { hloading = false; });
  }

  /* ترتيب: تطابق تام ٠، يبدأ بالكلمة ١، يحتوي ٢ */
  function rank(name, q) {
    var n = norm(name);
    if (n === q) return 0;
    if (n.indexOf(q) === 0) return 1;
    var w = n.split(' ');
    for (var i = 0; i < w.length; i++) if (w[i].indexOf(q) === 0) return 2;
    if (q.length <= 3) return 9;
    if (n.indexOf(q) > 0) return 3;
    if (normLoose(name).indexOf(normLoose(q)) >= 0) return 4;
    return 9;
  }

  function search(raw) {
    var q = norm(raw);
    if (q.length < 1) { res.hidden = true; return; }
    load(function () {
      var groups = [];
      var mJuz = q.match(/(?:ال)?جزء\s*(\d+)/);
      var mSur = q.match(/سوره\s+(.+)$/);
      var mRi = q.match(/روايه\s+(.+)$/);
      var rest = q.replace(/(?:ال)?جزء\s*\d+/g, ' ').replace(/سوره\s+\S+/g, ' ')
                   .replace(/روايه\s+\S+/g, ' ').replace(/\b(صوتي|فيديو|مصور|مصوره)\b/g, ' ')
                   .replace(/\s+/g, ' ').trim();

      /* جزء */
      if (mJuz) {
        var jn = parseInt(mJuz[1], 10);
        var jz = idx.juzs.filter(function (x) { return x.i === jn; })[0];
        if (jz) groups.push({ t: 'أجزاء', rows: [{ n: 'الجزء ' + jn, s: fmt(jz.c) + ' تسجيلًا', u: jz.u }] });
      }
      /* سورة */
      if (mSur) {
        var sq = norm(mSur[1]);
        var sr = idx.surahs.filter(function (x) { return rank(x.n, sq) < 9; })
          .sort(function (a, b) { return rank(a.n, sq) - rank(b.n, sq); }).slice(0, 3);
        if (sr.length) groups.push({ t: 'سور', rows: sr.map(function (x) {
          return { n: x.n, s: 'السورة رقم ' + fmt(x.i) + ' · ' + fmt(x.c) + ' قارئًا', u: x.u };
        }) });
      }
      /* رواية */
      if (mRi) {
        var rq = norm(mRi[1]);
        var rr = idx.riwayahs.filter(function (x) { return rank(x.n, rq) < 9; }).slice(0, 3);
        if (rr.length) groups.push({ t: 'روايات', rows: rr.map(function (x) {
          return { n: x.n, s: fmt(x.c) + ' تسجيلًا', u: x.u };
        }) });
      }

      var base = rest || q;
      /* قرّاء */
      var recs = idx.reciters.map(function (r) { return { r: r, k: rank(r.n, base) }; })
        .filter(function (x) { return x.k < 9; })
        .sort(function (a, b) { return a.k - b.k || b.r.c - a.r.c; }).slice(0, 8);
      if (recs.length) groups.push({ t: 'قرّاء', rows: recs.map(function (x) {
        var r = x.r;
        return { n: r.n, s: fmt(r.c) + ' تلاوة' + (r.v ? ' · ' + fmt(r.v) + ' فيديو' : '') +
                 (r.r.length ? ' · ' + r.r.join('، ') : ''), u: r.u,
                 alt: r.v ? { t: 'فيديو', u: 'videos/' } : null };
      }) });

      /* سور بالاسم لو مفيش «سورة» في النص */
      if (!mSur) {
        var srows = idx.surahs.map(function (x) { return { x: x, k: rank(x.n, base) }; })
          .filter(function (o) { return o.k < 9; })
          .sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; }).slice(0, 6);
        if (srows.length) groups.push({ t: 'سور', rows: srows.map(function (o) {
          return { n: o.x.n, s: 'السورة رقم ' + fmt(o.x.i) + ' · ' + fmt(o.x.c) + ' قارئًا', u: o.x.u };
        }) });
      }
      if (!mRi) {
        var rrows = idx.riwayahs.map(function (x) { return { x: x, k: rank(x.n, base) }; })
          .filter(function (o) { return o.k < 9; })
          .sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; }).slice(0, 4);
        if (rrows.length) groups.push({ t: 'روايات', rows: rrows.map(function (o) {
          return { n: o.x.n, s: fmt(o.x.c) + ' تسجيلًا', u: o.x.u };
        }) });
      }
      if (!mJuz) {
        var jrows = idx.juzs.map(function (x) { return { x: x, k: rank('الجزء ' + x.i, base) }; })
          .filter(function (o) { return o.k < 9; }).slice(0, 3);
        if (jrows.length) groups.push({ t: 'أجزاء', rows: jrows.map(function (o) {
          return { n: 'الجزء ' + fmt(o.x.i), s: fmt(o.x.c) + ' تسجيلًا', u: o.x.u };
        }) });
      }
      /* فيديو */
      var vrows = idx.videos.filter(function (v) { return rank(v.r || v.t, base) < 9; }).slice(0, 6);
      if (vrows.length) groups.push({ t: 'فيديو', rows: vrows.map(function (v) {
        return { n: v.t || v.r, s: v.r, u: 'videos/' };
      }) });

      /* قارئ + سورة مع بعض → يروح لصفحة القارئ على السورة دي */
      var direct = null;
      if (recs.length && !mSur) {
        var sInQ = idx.surahs.filter(function (x) { return norm(base).indexOf(norm(x.n)) >= 0; })[0];
        if (sInQ && recs[0].r.s.indexOf(sInQ.i) >= 0) {
          direct = { n: 'سورة ' + sInQ.n + ' عند ' + recs[0].r.n,
                     s: 'افتح التلاوة على طول', u: recs[0].r.u + '?s=' + sInQ.i };
        }
      }
      if (direct) groups.unshift({ t: 'مباشر', rows: [direct] });

      paint(groups, q);
      /* الأحاديث: الفهرس يتحمّل أول بحث */
      if (q.length >= 2) {
        loadH(function () {
          if (!hidx || norm(input.value) !== q) return;
          var hits = [];
          for (var i = 0; i < hidx.items.length && hits.length < 6; i++) {
            var it = hidx.items[i];
            if (norm(it[3]).indexOf(q) < 0) continue;
            var b = hidx.books[it[0]];
            hits.push({ n: it[3].slice(0, 110) + (it[3].length > 110 ? '…' : ''),
                        s: b.n + ' · صفحة ' + it[1] + ' · حديث ' + it[2],
                        u: 'hadith/' + b.s + '/p' + it[1] + '/' });
          }
          if (hits.length) {
            var g = el('div', 'qv-res-g');
            g.appendChild(el('h5', null, 'أحاديث'));
            hits.forEach(function (h) { g.appendChild(row(h)); });
            res.appendChild(g);
          }
        });
      }
    });
  }

  function row(o) {
    var a = el('a', 'qv-res-r');
    a.href = o.u;
    a.appendChild(el('b', null, o.n));
    if (o.s) a.appendChild(el('span', null, o.s));
    if (o.alt) {
      var b2 = el('i', 'qv-res-alt', o.alt.t);
      a.appendChild(b2);
    }
    return a;
  }
  function paint(groups, q) {
    res.innerHTML = '';
    if (!groups.length) {
      res.appendChild(el('div', 'qv-res-empty', 'مفيش نتايج لـ «' + q + '». جرّب اسم قارئ أو سورة أو جزء.'));
      res.hidden = false;
      return;
    }
    groups.forEach(function (g) {
      var box2 = el('div', 'qv-res-g');
      box2.appendChild(el('h5', null, g.t));
      g.rows.forEach(function (o) { box2.appendChild(row(o)); });
      res.appendChild(box2);
    });
    res.hidden = false;
  }

  var timer = null;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    var v = input.value;
    timer = setTimeout(function () { search(v); }, 140);
  });
  input.addEventListener('focus', function () { if (input.value.trim()) search(input.value); });
  document.addEventListener('click', function (e) {
    if (!document.contains(e.target)) return;
    if (box.contains(e.target)) return;
    res.hidden = true;
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') res.hidden = true; });
  form.addEventListener('submit', function (e) {
    if (!input.value.trim()) return;
    var first = res.querySelector('a.qv-res-r');
    if (first) { e.preventDefault(); location.href = first.getAttribute('href'); }
  });
})();
