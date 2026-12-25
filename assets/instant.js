/* بحث فوري: تابات فوق النتايج، تنويع الأنواع، والفلتر بضيّق مش بيتلغي */
(function () {
  'use strict';
  var box = document.getElementById('sbox');
  if (!box) return;
  var form = document.getElementById('sform');
  var input = document.getElementById('q');
  if (!form || !input) return;

  var idx = null, loading = false, pending = null;
  var hidx = null, hloading = false, hpending = null;
  var qidx = null, qloading = false, qpending = null;
  var tlist = null, tcache = {}, tloading = false, tpending = null;
  var rdata = null, rloading = false, rpending = null, rflat = null;
  function flatR() {
    if (rflat || !rdata) return rflat || [];
    rflat = [];
    for (var nm in rdata) {
      var arr = rdata[nm];
      for (var i = 0; i < arr.length; i++) {
        var x = arr[i];
        rflat.push({ n: nm, s: x[0], rw: x[1], k: x[2], j: x[3] || [], u: x[4], b: x[5] });
      }
    }
    return rflat;
  }
  function loadR(cb) {
    if (rdata) { cb(); return; }
    rpending = cb;
    if (rloading) return;
    rloading = true;
    fetch('/data/records.json?v=' + (window.QV_V && QV_V.records || '')).then(function (r) { return r.json(); })
      .then(function (d) { rdata = d; rloading = false; var f = rpending; rpending = null; if (f) f(); })
      .catch(function () { rloading = false; });
  }
  function loadT(cb) {
    if (tlist) { cb(); return; }
    tpending = cb;
    if (tloading) return;
    tloading = true;
    fetch('/data/types_index.json?v=' + (window.QV_V && QV_V.types_index || '')).then(function (r) { return r.json(); })
      .then(function (d) {
        tlist = d.types || [];
        var left = tlist.length;
        if (!left) { tloading = false; var f0 = tpending; tpending = null; if (f0) f0(); return; }
        tlist.forEach(function (ty) {
          fetch('/data/types/' + ty.k + '.json?v=' + (window.QV_V && QV_V.types_index || '')).then(function (r) { return r.json(); })
            .then(function (x) { tcache[ty.k] = (x.items || []); })
            .catch(function () { tcache[ty.k] = []; })
            .then(function () { if (--left === 0) { tloading = false; var f = tpending; tpending = null; if (f) f(); } });
        });
      }).catch(function () { tloading = false; });
  }
  var page = document.getElementById('qvpage');   /* وضع صفحة النتايج */
  var res = document.createElement('div');
  res.className = 'qv-res';
  res.hidden = true;
  if (!page) form.parentNode.insertBefore(res, form.nextSibling);

  var AR = '0123456789', MAXG = 8, DEB = 200, active = -1, tab = 'all';
  var TYPES = [['records', 'تلاوات'], ['reciters', 'قرّاء'], ['surahs', 'سور'],
               ['juzs', 'أجزاء'], ['riwayahs', 'روايات']];

  function fmt(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',').replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  var STOP = ['ما هي', 'ما هو', 'ايه', 'إيه', 'ممكن', 'عايز', 'اريد', 'أريد', 'دلوقتي', 'من فضلك', 'لو سمحت',
    'عندك', 'فين', 'ازاي', 'إزاي', 'بصوت', 'اسمع', 'أسمع', 'ابحث', 'دور', 'عن',
    'للشيخ', 'للقارئ', 'للشيخه', 'بروايه', 'بتلاوه', 'تلاوه', 'بصوت', 'صوت'];
  var NUMW = { 'واحد': '1', 'اثنين': '2', 'اثنان': '2', 'ثلاثه': '3', 'ثلاثة': '3', 'اربعه': '4', 'أربعة': '4',
    'خمسه': '5', 'خمسة': '5', 'سته': '6', 'ستة': '6', 'سبعه': '7', 'سبعة': '7', 'ثمانيه': '8', 'ثمانية': '8',
    'تسعه': '9', 'تسعة': '9', 'عشره': '10', 'عشرة': '10' };
  var SYN = {
    'صوت': 'صوتي', 'صوتيات': 'صوتي', 'مرئي': 'فيديو', 'مرئيه': 'فيديو', 'مصور': 'فيديو',
    'مصوره': 'فيديو', 'فيديوهات': 'فيديو', 'اجزاء': 'جزء', 'سور': 'سوره', 'قراء': 'قارئ',
    'قراءه': 'روايه', 'روايات': 'روايه', 'شيخ': 'قارئ', 'الشيخ': 'قارئ', 'mp3': 'صوتي',
    'تلاوه': 'صوتي', 'سمعي': 'صوتي', 'مقرئ': 'قارئ', 'سنه': 'حديث', 'احاديث': 'حديث', 'دعاء': 'ذكر'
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
      .replace(/[0-9]/g, function (d) { return String(AR.indexOf(d)); })
      .replace(/\s+/g, ' ').trim();
    t = t.replace(/عبدال/g, 'عبد ال');
    t = t.split(' ').map(function (w) { return NUMW[w] || SYN[w] || w; }).join(' ');
    STOP.forEach(function (w) { t = t.split(' ').filter(function (x) { return x !== w; }).join(' '); });
    return t.replace(/\s+/g, ' ').trim();
  }
  function normLoose(s) { return norm(s).split(' ').map(stem).join(' '); }
  function ed1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    var i = 0, j = 0, d = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++d > 1) return 2;
      if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
    }
    return d + (i < a.length || j < b.length ? 1 : 0);
  }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function load(cb) {
    if (idx) { cb(); return; }
    pending = cb;
    if (loading) return;
    loading = true;
    fetch('/data/search.json?v=' + (window.QV_V && QV_V.search || '')).then(function (r) { return r.json(); }).then(function (d) {
      idx = d; loading = false;
      var f = pending; pending = null;
      if (f) f(); else cb();
    }).catch(function () { loading = false; });
  }
  function loadH(cb) {
    if (hidx) { cb(); return; }
    hpending = cb;
    if (hloading) return;
    hloading = true;
    fetch('/data/hadith_index.json?v=' + (window.QV_V && QV_V.hadith_index || '')).then(function (r) { return r.json(); }).then(function (d) {
      hidx = d; hloading = false;
      var f = hpending; hpending = null; if (f) f();
    }).catch(function () { hloading = false; });
  }
  function loadQ(cb) {
    if (qidx) { cb(); return; }
    qpending = cb;
    if (qloading) return;
    qloading = true;
    fetch('/data/quran_index.json?v=' + (window.QV_V && QV_V.quran_index || '')).then(function (r) { return r.json(); }).then(function (d) {
      qidx = d; qloading = false;
      var f = qpending; qpending = null; if (f) f();
    }).catch(function () { qloading = false; });
  }

  function rank(name, q) {
    var n = norm(name), qq = norm(q);
    if (n === qq) return 0;
    if (qq && n.replace(/ /g, '').indexOf(qq.replace(/ /g, '')) >= 0) return 2;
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

  var WORDS = ['', 'الاول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
    'الحادي عشر', 'الثاني عشر', 'الثالث عشر', 'الرابع عشر', 'الخامس عشر', 'السادس عشر', 'السابع عشر', 'الثامن عشر',
    'التاسع عشر', 'العشرون', 'الحادي والعشرون', 'الثاني والعشرون', 'الثالث والعشرون', 'الرابع والعشرون',
    'الخامس والعشرون', 'السادس والعشرون', 'السابع والعشرون', 'الثامن والعشرون', 'التاسع والعشرون', 'الثلاثون'];

  function parse(raw) {
    var q = norm(raw), out = { juz: 0, surah: 0, surahName: '', riwayah: '', type: '', rest: q, kursi: false };
    /* آية الكرسي: نتحقق من النص الخام قبل شيل كلمات السؤال */
    var keep = String(raw || '').replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
    if (/ايه\s*الكرسي/.test(keep)) out.kursi = true;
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
    var mR = q.match(/روايه\s+([^\s]+(?:\s+(?:عن|بن)\s+[^\s]+)*)/);
    if (mR) { out.riwayah = mR[1]; out.rest = out.rest.replace(/روايه\s+[^\s]+(?:\s+(?:عن|بن)\s+[^\s]+)*/, ' '); }
    var mK = q.match(/(?:^|\s)(مجود|مرتل|مصحف|معلم)(?:\s|$)/);
    if (mK) {
      out.kind = { 'مجود': 'مجوّد', 'مرتل': 'مرتّل', 'مصحف': 'مصحف', 'معلم': 'معلم' }[mK[1]];
      out.rest = out.rest.replace(/(^|\s)(مجود|مرتل|مصحف|معلم)(\s|$)/g, ' ');
    }
    out.rest = out.rest.replace(/(^|\s)(للشيخ|الشيخ|للقاري|القاري|للقارئ|القارئ|بصوت|صوت|تلاوه|تلاوة)(\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    if (/(^|\s)(صوتي|فيديو)(\s|$)/.test(q)) out.type = q.indexOf('فيديو') >= 0 ? 'فيديو' : 'صوتي';
    /* كلمات عامة بتتحول لنوع/توبيك مش نص */
    if (/^(قران|القران|مصحف|المصحف|قرآن)$/.test(q)) out.mode = 'quran';
    if (/^(صوتي|صوت|تلاوه|تلاوات|سمعي)$/.test(q)) out.mode = 'audio';
    if (/^(فيديو|مرئي|مصور|فيديوهات)$/.test(q)) out.mode = 'video';
    if (/^(حديث|احاديث|سنه)$/.test(q)) out.mode = 'hadith';
    out.rest = out.rest.replace(/(^|\s)(صوتي|فيديو)(\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
    return out;
  }

  /* فلتر جاي من الرابط (صفحة النتايج) */
  var UF = {};
  try {
    var usp = new URL(location.href).searchParams;
    ['topic', 'type', 'reciter', 'riwayah', 'book', 'page'].forEach(function (k) {
      var v = usp.get(k); if (v) UF[k] = v;
    });
    if (usp.get('surah')) UF.surah = parseInt(usp.get('surah'), 10) || 0;
    if (usp.get('juz')) UF.juz = parseInt(usp.get('juz'), 10) || 0;
  } catch (e) {}
  function F() {
    var f = (window.QVFilter && window.QVFilter.get) ? window.QVFilter.get() : {};
    Object.keys(UF).forEach(function (k) { f[k] = UF[k]; });
    return f;
  }
  function allTokens(text, q) {
    var t = ' ' + norm(text).replace(/[^\u0600-\u06FF0-9 ]+/g, ' ') + ' ';
    var toks = q.split(' ').filter(function (x) { return x.length > 1; });
    if (!toks.length) return false;
    for (var i = 0; i < toks.length; i++) {
      if (t.indexOf(' ' + toks[i]) < 0) return false;   /* لازم تبدأ كلمة، مش وسط كلمة */
    }
    return true;
  }

  function collect(raw) {
    var p = parse(raw), f = F();
    var q = norm(p.rest || raw), base = q || norm(raw);
    var G = { ayat: [], hadith: [], reciters: [], surahs: [], juzs: [], riwayahs: [], videos: [] };
    var CNT = {};

    /* الفلتر المختار جزء من الاستعلام */
    var topic = f.topic || null;
    var fType = f.type === 'video' ? 'video' : (f.type === 'audio' ? 'audio' : '');
    var fRec = f.reciter || null, fRiw = f.riwayah || null, fSur = f.surah || 0, fJuz = f.juz || 0;
    if (p.type === 'فيديو') fType = 'video';

    var recPool = idx.reciters.slice();
    if (fRiw) {
    var fr = norm(fRiw).replace(/^بروايه\s+/, '');
    recPool = recPool.filter(function (r) {
      return r.r.some(function (x) { var nx = norm(x).replace(/^بروايه\s+/, ''); return nx.indexOf(fr) >= 0 || fr.indexOf(nx) >= 0; });
    });
  }
    if (fSur) recPool = recPool.filter(function (r) { return r.s.indexOf(fSur) >= 0; });
    if (fRec) recPool = recPool.filter(function (r) { return r.n === fRec; });
    if (fType === 'video') recPool = recPool.filter(function (r) { return r.v > 0; });

    var mode = p.mode || '', rwHit = null;
    var allowQuran = topic !== 'hadith' && mode !== 'hadith';
    var allowHadith = topic !== 'quran' && fType !== 'audio' && mode !== 'quran' && mode !== 'audio' && mode !== 'video';
    var textOK = mode !== 'quran' && mode !== 'audio' && mode !== 'video' && mode !== 'hadith';

    /* سورة/جزء مذكورين في نص البحث */
    var srHit = null;
    if (p.surah) srHit = idx.surahs.filter(function (x) { return x.i === p.surah; })[0] || null;
    if (!srHit && p.surahName) {
      srHit = idx.surahs.map(function (x) { return { x: x, k: rank(x.n, p.surahName) }; })
        .filter(function (o) { return o.k < 9; }).sort(function (a, b) { return a.k - b.k; })[0];
      if (srHit) srHit = srHit.x;
    }
    if (!srHit && q) {
      var bestS = null;
      q.split(' ').forEach(function (t) {
        if (t.length < 3) return;
        var o = idx.surahs.map(function (x) { return { x: x, k: rank(x.n, t) }; })
          .filter(function (o2) { return o2.k < 9; }).sort(function (a, b) { return a.k - b.k; })[0];
        if (o && (!bestS || o.k < bestS.k)) bestS = o;
      });
      if (bestS) srHit = bestS.x;
    }
    if (srHit) {
      base = base.split(' ').filter(function (t) { return norm(srHit.n).indexOf(t) < 0 && t !== 'سوره'; }).join(' ').trim();
      if (!base) base = q || norm(raw);
    }
    var juzHit = p.juz || 0;
    /* كلمة نوع عامة: نعرض القسم كله بالأهمية بدل مطابقة نصية */
    if (mode) base = '';

    var quranAll = mode === 'quran' || !mode;
    /* أي مجموعة فلاتر (بدون قارئ كمان) → التسجيلات المطابقة نفسها */
    var narrow = !!(fRec || fSur || fJuz || fRiw || f.kind) && fType !== 'video';
    if (narrow && rdata) {
      var all = flatR(), hits = [];
      for (var ri2 = 0; ri2 < all.length; ri2++) {
        var x = all[ri2];
        if (fRec && x.n !== fRec) continue;
        if (fSur && x.s !== fSur) continue;
        if (fJuz && x.j.indexOf(fJuz) < 0) continue;
        if (fRiw && norm(x.rw).indexOf(norm(fRiw)) < 0) continue;
        if (f.kind && x.k !== f.kind) continue;
        hits.push(x);
      }
      CNT.records = hits.length;
      var rcnt = {};
      hits.forEach(function (h) { rcnt[h.n] = (rcnt[h.n] || 0) + 1; });
      hits.sort(function (a, b) { return (rcnt[b.n] - rcnt[a.n]) || (a.s - b.s); });
      G.records = [];
      hits.slice(0, 500).forEach(function (x) {
        var sn = idx.surahs[x.s - 1];
        G.records.push({ t: 'records', n: (sn ? sn.n : 'سورة ' + x.s),
                         sub: x.n + ' · ' + x.rw + ' · ' + x.k + ' · الجزء ' + fmt((x.j || [0])[0]) + ' · ' + Math.round(x.b / 1048576) + ' م.ب',
                         u: '#', a: x.u, r: 0 });
      });
      /* كمّل بحثك: الحقول المفتوحة بالقيم الحقيقية */
      var facets = [];
      if (!fRec) { facets.push({ k: 'reciter', t: 'بصوت مين؟', vals: topVals(hits, 'n', 6) }); }
      if (!fRiw) { facets.push({ k: 'riwayah', t: 'أنهي رواية؟', vals: topVals(hits, 'rw', 5) }); }
      if (!f.kind) { facets.push({ k: 'kind', t: 'مرتّل ولا مجوّد؟', vals: topVals(hits, 'k', 3) }); }
      if (!fSur && !fJuz) { facets.push({ k: 'surah', t: 'أنهي سورة؟', vals: topVals(hits, 's', 6) }); }
      G.facets = facets.filter(function (f2) { return f2.vals.length > 1; }).slice(0, 3);
    }
    /* قرّاء */
    if (!narrow && allowQuran && fType !== 'video' && mode !== 'video' && mode !== 'hadith' && (quranAll || mode === 'audio')) {
      G.reciters = recPool.map(function (r) { return { r: r, k: rankAll(r.n, base) }; })
        .filter(function (x) { return x.k < 9; })
        .sort(function (a, b) { return a.k - b.k || b.r.c - a.r.c; })
        .map(function (x) {
          return { t: 'reciters', n: x.r.n, r: x.k,
                   s: fmt(x.r.c) + ' تلاوة' + (x.r.v ? ' · ' + fmt(x.r.v) + ' فيديو' : '') +
                      (x.r.r.length ? ' · ' + x.r.r.join('، ') : ''),
                   u: x.r.u };
        });
    }

    /* سور */
    if (!narrow && allowQuran && (quranAll)) {
      var surPool = idx.surahs;
      if (fSur) surPool = surPool.filter(function (x) { return x.i === fSur; });
      if (fJuz) {
        var inJuz = (idx.juz_surahs || {})[String(fJuz)] || [];
        surPool = surPool.filter(function (x) { return inJuz.indexOf(x.i) >= 0; });
      }
      if (srHit) surPool = surPool.filter(function (x) { return x.i === srHit.i; });
      if (fRec) {
        var rf = idx.reciters.filter(function (r) { return r.n === fRec; })[0];
        if (rf) surPool = surPool.filter(function (x) { return rf.s.indexOf(x.i) >= 0; });
      }
      if (fType === 'video') surPool = [];
      G.surahs = surPool.map(function (x) { return { x: x, k: srHit ? 0 : rank(x.n, base) }; })
        .filter(function (o) { return o.k < 9; })
        .sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; })
        .map(function (o) {
          return { t: 'surahs', n: o.x.n, r: o.k,
                   s: 'السورة رقم ' + fmt(o.x.i) + ' · ' + fmt(o.x.c) + ' قارئًا', u: o.x.u };
        });
      if (fSur && !G.surahs.length) {
        var sx = idx.surahs.filter(function (x) { return x.i === fSur; })[0];
        if (sx) G.surahs.push({ t: 'surahs', n: sx.n, r: 0, s: 'السورة رقم ' + fmt(sx.i), u: sx.u });
      }
    }

    /* أجزاء */
    if (!narrow && allowQuran && quranAll && !fSur && fType !== 'video') {
      var jzPool = idx.juzs;
      if (fJuz) jzPool = jzPool.filter(function (x) { return x.i === fJuz; });
      if (juzHit) jzPool = jzPool.filter(function (x) { return x.i === juzHit; });
      G.juzs = jzPool.map(function (x) { return { x: x, k: juzHit ? 0 : rank('الجزء ' + x.i, base) }; })
        .filter(function (o) { return o.k < 9; })
        .sort(function (a, b) { return a.k - b.k; })
        .map(function (o) { return { t: 'juzs', n: 'الجزء ' + fmt(o.x.i), r: o.k, s: fmt(o.x.c) + ' تسجيلًا', u: o.x.u }; });
    }

    /* روايات */
    if (!narrow && allowQuran && quranAll && !fType) {
      var riPool = idx.riwayahs;
      if (fRiw) riPool = riPool.filter(function (x) { return x.n === fRiw; });
      G.riwayahs = riPool.map(function (x) { return { x: x, k: rank(x.n, base) }; })
        .filter(function (o) { return o.k < 9; })
        .sort(function (a, b) { return a.k - b.k || b.x.c - a.x.c; })
        .map(function (o) { return { t: 'riwayahs', n: o.x.n, r: o.k, s: fmt(o.x.c) + ' تسجيلًا', u: o.x.u }; });
      if (G.riwayahs.length && G.riwayahs[0].r <= 1) {
        rwHit = idx.riwayahs.filter(function (x) { return x.n === G.riwayahs[0].n; })[0] || null;
      }
    }

    /* فيديو */
    if (allowQuran && fType !== 'audio' && (quranAll || mode === 'video')) {
      var vPool = idx.videos;
      if (fRec) vPool = vPool.filter(function (v) { return v.r === fRec; });
      if (fRiw) vPool = vPool.filter(function (v) { return norm(v.rw || '').indexOf(norm(fRiw)) >= 0 || norm(fRiw).indexOf(norm(v.rw || 'x')) >= 0; });
      if (f.kind) vPool = vPool.filter(function (v) { return v.k === f.kind; });
      if (fSur) vPool = vPool.filter(function (v) { return v.s === fSur; });
      G.videos = vPool.map(function (v) { return { v: v, k: fType === 'video' ? 0 : rank(v.r || v.t, base) }; })
        .filter(function (o) { return o.k < 9; })
        .sort(function (a, b) { return a.k - b.k; })
        .slice(0, 60)
        .map(function (o) { return { t: 'videos', n: o.v.t || o.v.r, r: o.k, s: o.v.r, u: 'search/quran/video/' }; });
    }

    /* آية الكرسي = البقرة 255 */
    if (allowQuran && p.kursi) {
      var bq = idx.surahs.filter(function (x) { return x.i === 2; })[0];
      if (bq) {
        G.ayat.unshift({ t: 'ayat', n: 'آية الكرسي — البقرة 255', r: 0,
                         s: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ', u: bq.u + '#a255' });
        G.surahs.unshift({ t: 'surahs', n: 'البقرة', r: 0, s: 'السورة رقم 2 · فيها آية الكرسي', u: bq.u });
      }
    }
    /* آيات */
    if (allowQuran && textOK && qidx && q.length >= 2) {
      CNT.ayat = 0;
      for (var i = 0; i < qidx.items.length; i++) {
        var it = qidx.items[i];
        if (fSur && it[0] !== fSur) continue;
        if (fJuz && it[2] !== fJuz) continue;
        if (fRec) {
          var rr = idx.reciters.filter(function (r) { return r.n === fRec; })[0];
          if (rr && rr.s.indexOf(it[0]) < 0) continue;
        }
        if (!allTokens(it[4], q)) continue;
        CNT.ayat++;
        if (G.ayat.length >= 500) continue;
        var sn = idx.surahs[it[0] - 1];
        G.ayat.push({ t: 'ayat', n: (sn ? sn.n : 'سورة ' + it[0]) + ' · الآية ' + fmt(it[1]), r: 3,
                      s: excerpt(it[4], q), u: (sn ? sn.u : 'surahs/') + '#a' + it[1] });
      }
    }

    /* أحاديث */
    if (allowHadith && textOK && hidx && q.length >= 2) {
      CNT.hadith = 0;
      var HG = [];
      for (var j = 0; j < hidx.items.length; j++) {
        var h = hidx.items[j], bk = hidx.books[h[0]];
        if (f.book && bk.n !== f.book) continue;
        if (f.page && h[1] !== f.page) continue;
        if (!allTokens(h[3], q)) continue;
        var key = norm(h[3]).slice(0, 140);
        var grp = null;
        for (var gi = 0; gi < HG.length; gi++) { if (sim(HG[gi].k, key) >= 0.72) { grp = HG[gi]; break; } }
        if (grp) { grp.n++; grp.su.push(bk.n + ' · ص ' + h[1] + ' · ' + h[2]); continue; }
        HG.push({ k: key, n: 1, t: h[3], b: bk, p: h[1], r: h[2], su: [] });
      }
      CNT.hadith = HG.length;
      for (var gk = 0; gk < HG.length && G.hadith.length < 500; gk++) {
        var g = HG[gk];
        G.hadith.push({ t: 'hadith', n: excerpt(g.t, q), r: 3,
                        s: g.b.n + (g.n > 1 ? ' · ' + fmt(g.n) + ' مواضع' : ' · حديث ' + g.r),
                        u: 'hadith/' + g.b.s + '/p' + g.p + '/' });
      }
    }
    /* نتيجة مباشرة: سورة + قارئ في نفس الاستعلام */
    var cand = idx.reciters.map(function (r) { return { r: r, k: rankAll(r.n, base) }; })
      .filter(function (x) { return x.k < 9; })
      .sort(function (a, b) { return a.k - b.k || b.r.c - a.r.c; });
    var strongRec = !!(cand.length && cand[0].k <= 1);
    if (srHit && rwHit && !strongRec) {
      G.direct = { t: 'surahs', r: 0, n: 'سورة ' + srHit.n + ' برواية ' + rwHit.n,
                   s: 'افتح السورة مفلترة على الرواية', u: srHit.u + '?r=' + encodeURIComponent(rwHit.n) };
    } else if (srHit && cand.length && cand[0].k <= 3) {
      if (cand[0].r.s.indexOf(srHit.i) >= 0) {
        var slug = (srHit.u || '').replace(/^surahs\//, '').replace(/\/$/, '');
        var dq = ['s=' + srHit.i];
        if (p.riwayah) dq.push('r=' + encodeURIComponent(p.riwayah));
        G.direct = { t: 'surahs', r: 0,
                     n: 'سورة ' + srHit.n + ' عند ' + cand[0].r.n + (p.riwayah ? ' برواية ' + p.riwayah : '') + (p.kind ? ' · ' + p.kind : ''),
                     s: 'افتح التلاوة والتشغيل · ' + fmt(cand[0].r.c) + ' تلاوة عند القارئ',
                     u: cand[0].r.u + '?' + dq.join('&') };
      } else {
        G.notice = 'مفيش تلاوة لسورة ' + srHit.n + ' عند ' + cand[0].r.n +
                   ' — جرّب نفس السورة عند قرّاء تانيين أو سور تانية لنفس القارئ.';
      }
    } else if (srHit && rwHit) {
      /* سورة + رواية → صفحة السورة مفلترة على الرواية */
      G.direct = { t: 'surahs', r: 0, n: 'سورة ' + srHit.n + ' برواية ' + rwHit.n,
                   s: 'افتح السورة مفلترة على الرواية', u: srHit.u + '?r=' + encodeURIComponent(rwHit.n) };
    }
    /* أنواع محتوى إضافية (تفسير/ترجمات/…) — تظهر تلقائيًا من types_index.json */
    if (tlist && tlist.length && q.length >= 2 && textOK) {
      tlist.forEach(function (ty) {
        var items = tcache[ty.k] || [];
        if (!items.length) return;
        var arr = G[ty.k] = G[ty.k] || [];
        var cnt = 0;
        for (var i2 = 0; i2 < items.length; i2++) {
          var it = items[i2];
          if (!allTokens((it.t || '') + ' ' + (it.b || ''), q)) continue;
          cnt++;
          if (arr.length < 200) arr.push({ t: ty.k, n: it.t || excerpt(it.b || '', q), r: 3, s: ty.n, u: it.u });
        }
        if (cnt) CNT[ty.k] = cnt; else delete G[ty.k];
      });
    }
    if (fType === 'video' && !G.videos.length) {
      G.notice = 'مفيش فيديو' + (fRec ? ' للقارئ ده' : '') + (fSur ? ' للسورة دي' : '');
      var au = '/search/?topic=quran&type=audio';
      if (fRec) au += '&reciter=' + encodeURIComponent(fRec);
      if (fSur) au += '&surah=' + fSur;
      G.altLink = { t: fRec ? 'اسمع السورة صوتي عند ' + fRec : 'اسمع التسجيلات الصوتية', u: au };
    }
    G.counts = CNT;
    return G;
  }

  /* خريطة فهارس: النص المنظّم ← النص الأصلي (عشان التظليل والمقتطف يقعوا على الحروف الصح) */
  function stripMap(s) {
    var out = '', map = [];
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (/[\u064B-\u0652\u0670\u0640]/.test(ch)) continue;
      if ('أإآٱ'.indexOf(ch) >= 0) ch = 'ا';
      else if (ch === 'ى') ch = 'ي';
      else if (ch === 'ة') ch = 'ه';
      else if (ch === 'ؤ') ch = 'و';
      else if (ch === 'ئ') ch = 'ي';
      else ch = ch.toLowerCase();
      out += ch; map.push(i);
    }
    return { t: out, map: map };
  }
  function findIn(text, q) {
    var sm = stripMap(text), i = sm.t.indexOf(q);
    if (i < 0) {
      var toks = String(q || '').split(' ').filter(function (t) { return t.length > 2; })
        .sort(function (a, b) { return b.length - a.length; });
      for (var ti = 0; ti < toks.length; ti++) { i = sm.t.indexOf(toks[ti]); if (i >= 0) { q = toks[ti]; break; } }
    }
    if (i < 0) return null;
    return { s: sm.map[i], e: (i + q.length - 1 < sm.map.length ? sm.map[i + q.length - 1] + 1 : text.length) };
  }
  function excerpt(text, q) {
    var hit = findIn(text, q);
    if (!hit) return text.slice(0, 110) + (text.length > 110 ? '…' : '');
    var start = Math.max(0, hit.s - 45), end = Math.min(text.length, hit.e + 75);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }
  function mark(text, q) {
    var frag = document.createDocumentFragment();
    var hit = q ? findIn(text, q) : null;
    if (!hit) { frag.appendChild(document.createTextNode(text)); return frag; }
    frag.appendChild(document.createTextNode(text.slice(0, hit.s)));
    frag.appendChild(el('mark', null, text.slice(hit.s, hit.e)));
    frag.appendChild(document.createTextNode(text.slice(hit.e)));
    return frag;
  }
  function card(o, q) {
    if (o.t === 'records') {
      var wrap = el('div', 'qv-res-r t-records');
      var head = el('div', 'qv-rec-head');
      head.appendChild(el('b', null, o.n));
      head.appendChild(el('span', 'qv-rec-sub', o.sub));
      wrap.appendChild(head);
      var pl = el('div', 'qv-audio');
      var pb = el('button', 'qv-ap-play'); pb.type = 'button'; pb.setAttribute('aria-label', 'تشغيل');
      pb.textContent = '▶';
      var bar = el('div', 'qv-ap-bar'); var fill = el('span', 'qv-ap-fill'); bar.appendChild(fill);
      var tm = el('span', 'qv-ap-time', '—');
      var dl = document.createElement('a'); dl.className = 'qv-ap-dl'; dl.href = o.a; dl.textContent = 'تنزيل';
      dl.setAttribute('download', '');
      var au = document.createElement('audio'); au.preload = 'metadata'; au.src = o.a;
      pl.appendChild(pb); pl.appendChild(bar); pl.appendChild(tm); pl.appendChild(dl); pl.appendChild(au);
      wrap.appendChild(pl);
      function t2s(x) { var m = Math.floor((x || 0) / 60), sec = Math.floor((x || 0) % 60); return fmt(m) + ':' + (sec < 10 ? '0' : '') + fmt(sec); }
      pb.addEventListener('click', function () {
        if (au.paused) { au.play(); pb.textContent = '❚❚'; } else { au.pause(); pb.textContent = '▶'; }
      });
      au.addEventListener('loadedmetadata', function () { tm.textContent = t2s(au.duration); });
      au.addEventListener('timeupdate', function () {
        if (au.duration) fill.style.width = (au.currentTime / au.duration * 100) + '%';
        tm.textContent = t2s(au.currentTime) + ' / ' + (au.duration ? t2s(au.duration) : '—');
      });
      au.addEventListener('ended', function () { pb.textContent = '▶'; fill.style.width = '0'; });
      bar.addEventListener('click', function (e) {
        if (!au.duration) return;
        var r = bar.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width;
        au.currentTime = Math.max(0, Math.min(1, x)) * au.duration;
      });
      return wrap;
    }
    var a = el('a', 'qv-res-r t-' + o.t);
    a.href = (page && String(o.u).charAt(0) !== '/' ? '/' : '') + o.u;
    var b = el('b');
    b.appendChild(mark(o.n, q || ''));
    a.appendChild(b);
    if (o.s) a.appendChild(el('span', null, o.s));
    return a;
  }

  function topVals(hits, key, n) {
    var m = {};
    hits.forEach(function (h) {
      var v = h[key];
      if (key === 's') v = idx.surahs[v - 1] ? idx.surahs[v - 1].n : String(v);
      if (!v) return;
      m[v] = (m[v] || 0) + 1;
    });
    return Object.keys(m).map(function (k2) { return { v: k2, c: m[k2] }; })
      .sort(function (a, b) { return b.c - a.c; }).slice(0, n);
  }
  function sim(a, b) {
    if (!a || !b) return 0;
    var A = a.split(' '), B = b.split(' '), m = {};
    for (var i = 0; i < A.length; i++) m[A[i]] = 1;
    var hit = 0;
    for (var j = 0; j < B.length; j++) if (m[B[j]]) hit++;
    return (2 * hit) / (A.length + B.length || 1);
  }
  var LAST = null;
  function paintAll(raw) {
    var G = collect(raw), q = norm(raw);
    LAST = { G: G, q: q };
    var host = page || res;
    host.innerHTML = '';
    active = -1;
    var total = 0;
    function gcount(k) {
      if (k === 'ayat') return (G.counts && G.counts.ayat) || 0;
      if (k === 'hadith') return (G.counts && G.counts.hadith) || 0;
      if (k === 'records') return (G.counts && G.counts.records) || 0;
      return (G[k] || []).length;
    }
    var tl = TYPES.slice(); if (tlist) tlist.forEach(function (ty) { tl.push([ty.k, ty.n]); });
    tl.forEach(function (tp) { total += gcount(tp[0]); });
    if (!total) {
      host.appendChild(el('div', 'qv-res-empty', 'مفيش نتايج عن «' + raw + '»، جرّب كلمة تانية.'));
      var sug = suggestions(q);
      if (sug.length) {
        var sg = el('div', 'qv-res-g');
        sg.appendChild(el('h5', null, 'اقتراحات'));
        sug.forEach(function (w) { sg.appendChild(card(w, '')); });
        host.appendChild(sg);
      }
      if (!page) res.hidden = false;
      return;
    }
    if (G.notice) host.appendChild(el('div', 'qv-res-notice', G.notice));
    if (G.altLink) {
      var al = el('a', 'qv-btn qv-alt');
      al.href = G.altLink.u;
      al.textContent = G.altLink.t;
      host.appendChild(al);
    }
    /* لو النتايج تسجيلات كتير، التاب الافتراضي يبقى التسجيلات عشان الترقيم يبان */
    if (tab === 'all' && G.records && G.records.length > 12) tab = 'records';
    /* شريط التابات */
    var bar = el('div', 'qv-tabs');
    var allBtn = el('button', 'qv-tab' + (tab === 'all' ? ' on' : ''), 'الكل (' + fmt(total) + ')');
    allBtn.type = 'button';
    allBtn.addEventListener('click', function () { setTab('all'); });
    bar.appendChild(allBtn);
    var allT = TYPES.slice();
    if (tlist) tlist.forEach(function (ty) { allT.push([ty.k, ty.n]); });
    allT.forEach(function (tp) {
      var n = gcount(tp[0]);
      if (!n) return;
      var b = el('button', 'qv-tab' + (tab === tp[0] ? ' on' : ''), tp[1] + ' (' + fmt(n) + ')');
      b.type = 'button';
      b.addEventListener('click', function () { setTab(tp[0]); });
      bar.appendChild(b);
    });
    host.appendChild(bar);
    if (page) {
      var sum = el('div', 'qv-res-count');
      sum.appendChild(el('span', null, 'حوالي ' + fmt(total) + ' نتيجة'));
      host.appendChild(sum);
    }
    if (G.facets && G.facets.length) {
      var fx = el('div', 'qv-facets');
      fx.appendChild(el('h5', null, 'كمّل بحثك'));
      G.facets.forEach(function (fc) {
        var row = el('div', 'qv-facet-row');
        row.appendChild(el('span', 'qv-facet-l', fc.t));
        fc.vals.forEach(function (v) {
          var b2 = el('button', 'qv-chip', v.v + ' (' + fmt(v.c) + ')');
          b2.type = 'button';
          b2.addEventListener('click', function () {
            try {
              var u2 = new URL(location.href);
              u2.searchParams.set(fc.k, v.v);
              u2.searchParams.delete('np');
              location.href = u2.toString();
            } catch (e) {}
          });
          row.appendChild(b2);
        });
        fx.appendChild(row);
      });
      host.appendChild(fx);
    }
    if (G.direct && (tab === 'all' || tab === G.direct.t)) {
      var dg = el('div', 'qv-res-g');
      dg.appendChild(el('h5', null, 'مباشر'));
      dg.appendChild(card(G.direct, q));
      host.appendChild(dg);
    }

    var PGSZ = 25, np = 1;
    try { np = parseInt(new URL(location.href).searchParams.get('np'), 10) || 1; } catch (e) {}
    if (np < 1) np = 1;
    function pager(arr) {
      var pages = Math.ceil(arr.length / PGSZ);
      if (pages < 2) return null;
      if (np > pages) np = pages;
      var p = el('div', 'qv-pager');
      p.appendChild(el('span', 'qv-count', 'صفحة ' + fmt(np) + ' من ' + fmt(pages) + ' · ' + fmt(arr.length) + ' نتيجة'));
      function go(k) {
        np = k;
        try {
          var u = new URL(location.href);
          if (k > 1) u.searchParams.set('np', k); else u.searchParams.delete('np');
          history.replaceState(null, '', u.toString());
        } catch (e) {}
        if (LAST) paintAll(input.value);
      }
      if (np > 1) { var pr = el('button', 'qv-chip', 'السابق'); pr.type = 'button'; pr.addEventListener('click', function () { go(np - 1); }); p.appendChild(pr); }
      if (np < pages) { var nx = el('button', 'qv-chip', 'التالي'); nx.type = 'button'; nx.addEventListener('click', function () { go(np + 1); }); p.appendChild(nx); }
      return p;
    }
    if (tab !== 'all' && G[tab] && G[tab].length) {
      var g = el('div', 'qv-res-g');
      var arrT = G[tab];
      var pg2 = pager(arrT);
      arrT.slice((np - 1) * PGSZ, (np - 1) * PGSZ + PGSZ).forEach(function (o) { g.appendChild(card(o, q)); });
      host.appendChild(g);
      if (pg2) host.appendChild(pg2);
    } else {
      /* الكل: تنويع — ناخد من كل نوع بالتناوب */
      var PRI = { surahs: 0, reciters: 0, riwayahs: 0, juzs: 0, ayat: 1, hadith: 1, videos: 2 };
      var order = TYPES.map(function (tp) { return tp[0]; })
        .filter(function (k) { return (G[k] || []).length; })
        .sort(function (a, b) {
          var da = (G[a][0].r || 0) + (PRI[a] || 0), db = (G[b][0].r || 0) + (PRI[b] || 0);
          return da - db;
        });
      var mix = el('div', 'qv-res-g');
      var round = 0, added = 0;
      while (added < 12 && round < 3) {
        for (var i = 0; i < order.length && added < 12; i++) {
          var arr = G[order[i]];
          if (arr[round]) { mix.appendChild(card(arr[round], q)); added++; }
        }
        round++;
      }
      host.appendChild(mix);
    }
    if (!page) res.hidden = false;
  }
  function setTab(t) {
    tab = t;
    try {
      var u = new URL(location.href);
      if (t && t !== 'all') u.searchParams.set('t', t); else u.searchParams.delete('t');
      history.replaceState(null, '', u.toString());
    } catch (e) {}
    if (LAST) paintAll(input.value);
  }

  function suggestions(q) {
    var out = [], seen = {};
    function push(n, u) { if (!seen[n] && out.length < 3) { seen[n] = 1; out.push({ t: 'reciters', n: n, s: 'اقتراح', u: u }); } }
    idx.reciters.forEach(function (r) {
      if (out.length >= 3) return;
      var w = norm(r.n).split(' ');
      for (var i = 0; i < w.length; i++) if (w[i].length > 3 && ed1(w[i], q) <= 1) { push(r.n, r.u); break; }
    });
    if (out.length < 3) idx.surahs.forEach(function (x) { if (ed1(norm(x.n), q) <= 1) push(x.n, x.u); });
    return out;
  }

  function run() {
    var raw = input.value;
    var hasFilter = !!(UF.topic || UF.type || UF.reciter || UF.surah || UF.juz || UF.book || UF.page);
    if (!norm(raw).length) {
      if (page) {
        if (hasFilter) {
          load(function () {
            var ff1 = (window.QVFilter && QVFilter.get) ? QVFilter.get() : {};
            var rr1 = UF.reciter || ff1.reciter, ss1 = UF.surah || ff1.surah, jj1 = UF.juz || ff1.juz;
            var rw1 = UF.riwayah || ff1.riwayah, kd1 = UF.kind || ff1.kind;
            var go1 = function () { try { paintAll(''); } catch (e) {} };
            if (rr1 || ss1 || jj1 || rw1 || kd1) loadR(go1); else go1();
          });
        } else { page.innerHTML = ''; }
      }
      else { res.hidden = true; }
      return;
    }
    load(function () {
      try { paintAll(raw); } catch (err) {
        res.hidden = false;
        res.innerHTML = '<div class="qv-res-empty">تعذّر عرض النتائج، جرّب تحديث الصفحة.</div>';
      }
      var ff0 = (window.QVFilter && QVFilter.get) ? QVFilter.get() : {};
      var rr0 = UF.reciter || ff0.reciter, ss0 = UF.surah || ff0.surah, jj0 = UF.juz || ff0.juz;
      var rw0 = UF.riwayah || ff0.riwayah, kd0 = UF.kind || ff0.kind;
      if (rr0 || ss0 || jj0 || rw0 || kd0) loadR(function () { if (norm(input.value) === norm(raw)) paintAll(raw); });
      var q = norm(parse(raw).rest || raw);
      if (q.length >= 2) {
        loadT(function () { if (norm(input.value) === norm(raw)) paintAll(raw); });
      }
    });
  }

  var timer = null;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    var v = input.value;
    timer = setTimeout(function () {
      run();
      try {
        var u = new URL(location.href);
        if (v.trim()) u.searchParams.set('q', v.trim()); else u.searchParams.delete('q');
        history.replaceState(null, '', u.toString());
      } catch (e) {}
    }, DEB);
  });
  input.addEventListener('focus', function () { if (input.value.trim()) run(); });
  document.addEventListener('click', function (e) {
    if (page) return;
    if (!document.contains(e.target)) return;
    if (box.contains(e.target)) return;
    res.hidden = true;
  });
  document.addEventListener('keydown', function (e) {
    if (!page && res.hidden) return;
    var rows = [].slice.call((page || res).querySelectorAll('a.qv-res-r'));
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
    var v = input.value.trim();
    if (!v) return;
    if (page) return;                    /* إحنا في صفحة النتايج أصلًا */
    e.preventDefault();
    location.href = 'search/?q=' + encodeURIComponent(v) + '&t=' + (tab || 'all');
  });

  /* الفلتر بيغيّر النتايج من غير ما يمسح الكلام */
  if (window.QVFilter && window.QVFilter.subscribe) {
    window.QVFilter.subscribe(function () { if (input.value.trim()) run(); });
  }

  try {
    var sp = new URL(location.href).searchParams;
    var qp = sp.get('q'), tp = sp.get('t');
    if (tp && tp !== 'all') tab = tp;
    if (qp) { input.value = qp; run(); }
    else if (page && (UF.topic || UF.reciter || UF.surah || UF.juz)) { run(); }
  } catch (e) {}
})();
