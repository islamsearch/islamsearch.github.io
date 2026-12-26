/* بحث فوري داخل الصفحة — بدون أي تنقّل. يقرأ /data/index.json مرة واحدة. */
(function () {
  'use strict';
  var out = document.getElementById('qvpage');
  var input = document.getElementById('q');
  var form = document.getElementById('sform');
  if (!out || !input) return;

  var ALL = null, RIW = window.QV_RIW || [], timer = null;

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }
  function ar(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u066C').replace(/[0-9]/g, function (d) {
      return '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'[+d];
    });
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function row(href, title, sub) {
    return '<a class="qv-res-r" href="' + esc(href) + '"><b>' + esc(title) + '</b>' +
      (sub ? '<span>' + esc(sub) + '</span>' : '') + '</a>';
  }
  function group(title, count, html) {
    if (!count) return '';
    return '<section class="qv-res-g"><h2 class="qv-res-h">' + esc(title) +
      ' <span class="qv-res-c">' + ar(count) + '</span></h2>' + html + '</section>';
  }

  function paint() {
    var q = norm(input.value);
    if (!q) {
      out.innerHTML = '<p class="qv-res-empty">اكتب اسم قارئ أو سورة أو رواية — النتايج بتظهر هنا فورًا.</p>';
      return;
    }
    if (!ALL) {
      out.innerHTML = '<p class="qv-res-empty">جارٍ تحميل الفهرس…</p>';
      return;
    }
    var rec = [], sur = [], riw = [], i, it, n;
    for (i = 0; i < ALL.length; i++) {
      it = ALL[i];
      n = norm(it.n);
      if (n.indexOf(q) < 0) continue;
      var kind = (it.k || '').split(' · ')[0];
      if (kind === 'قارئ') rec.push(it);
      else if (kind === 'سورة') sur.push(it);
    }
    for (i = 0; i < RIW.length; i++) {
      if (norm(RIW[i].n).indexOf(q) >= 0) riw.push(RIW[i]);
    }
    var total = rec.length + sur.length + riw.length;
    if (!total) {
      out.innerHTML = '<p class="qv-res-empty">مفيش نتايج لـ«' + esc(input.value.trim()) +
        '». جرّب اسم تاني أو جزء من الاسم.</p>';
      return;
    }
    var html = '';
    html += group('قراء', rec.length, rec.slice(0, 12).map(function (x) {
      return row(x.u, x.n, x.k);
    }).join(''));
    html += group('سور', sur.length, sur.slice(0, 10).map(function (x) {
      return row(x.u, x.n, x.k);
    }).join(''));
    html += group('روايات', riw.length, riw.slice(0, 10).map(function (x) {
      return row('/riwayat/' + x.s + '/', x.n, (x.c ? ar(x.c) + ' تلاوة' : ''));
    }).join(''));
    if (rec.length > 12) html += '<p class="qv-res-more">وفيه ' + ar(rec.length - 12) + ' قارئ كمان — كمّل الاسم.</p>';
    out.innerHTML = html;
  }

  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(paint, 60);
  });
  input.addEventListener('search', paint);
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); paint(); input.focus(); });

  fetch('/data/index.json', { cache: 'force-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) { ALL = d; paint(); })
    .catch(function () {
      out.innerHTML = '<p class="qv-res-empty">تعذّر تحميل الفهرس، جرّب تحديث الصفحة.</p>';
    });
})();
