/* Tartil — المشغّل الصوتي: شريط أخضر مصغّر + مشغّل كامل (قرص دوّار + حلقة تقديم + خيارات). */
(function () {
  'use strict';

  var lib = document.getElementById('lib');
  if (!lib) return;

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), q = s % 60; return m + ':' + (q < 10 ? '0' : '') + q; }

  var mini = null, audio = null, rec = null, rate = 1;
  var RATES = [1, 1.25, 1.5, 2, 0.5, 0.75];
  var REPEAT_KEY = 'qv-repeat';
  var RING_R = 46, RING_C = 2 * Math.PI * RING_R;
  var abA = null, abB = null, sleepUntil = 0, sleepTimer = null, metaCache = null, metaLoading = false;

  var IC = {
    play: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="3.4" height="14" rx="1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="17" y="5" width="2.4" height="14" rx="1.2"/><path d="M6 5.5v13L15 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="4.6" y="5" width="2.4" height="14" rx="1.2"/><path d="M18 5.5v13L9 12z"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 6l6 6-6 6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.7 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.7 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.7a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 15 4.7a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.3 9v.03A1.7 1.7 0 0 0 20.86 10H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    rep: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3l3 3-3 3"/><path d="M20 6H8a4 4 0 0 0-4 4v1"/><path d="M7 21l-3-3 3-3"/><path d="M4 18h12a4 4 0 0 0 4-4v-1"/></svg>',
    rep1: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3l3 3-3 3"/><path d="M20 6H8a4 4 0 0 0-4 4v1"/><path d="M7 21l-3-3 3-3"/><path d="M4 18h12a4 4 0 0 0 4-4v-1"/><text x="12" y="15" font-size="7" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none">1</text></svg>',
    heart: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2A4.1 4.1 0 0 1 12 7.6 4.1 4.1 0 0 1 19 10.8C19 15.6 12 20 12 20z"/></svg>',
    heartOn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2A4.1 4.1 0 0 1 12 7.6 4.1 4.1 0 0 1 19 10.8C19 15.6 12 20 12 20z"/></svg>',
    speed: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 12l4-4"/></svg>',
    timer: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.6"/><path d="M9 2.5h6"/></svg>',
    ab: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h6M4 17h6"/><path d="M7 7v10"/><circle cx="17" cy="9" r="2.2"/><circle cx="17" cy="15" r="2.2"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3h-6A3.5 3.5 0 0 0 3 6.5v6A2.5 2.5 0 0 0 5.5 15"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg>'
  };

  function getRepeat() {
    var v = 'off';
    try { v = localStorage.getItem(REPEAT_KEY) || 'off'; } catch (e) {}
    return ['off', 'one', 'all'].indexOf(v) >= 0 ? v : 'off';
  }
  function setRepeat(v) {
    try { localStorage.setItem(REPEAT_KEY, v); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('qv-repeat-change', { detail: { mode: v } })); } catch (e) {}
  }
  var REPEAT_LABEL = { off: 'بدون تكرار', one: 'تكرار التلاوة', all: 'تكرار القائمة' };

  /* ---------- قائمة التلاوات: السابق والتالي لنفس الشيخ ---------- */
  function cards() { return [].slice.call(document.querySelectorAll('#lib .rcard')); }
  function cardFor(u) {
    var list = cards();
    for (var i = 0; i < list.length; i++) { if (list[i].dataset.u === u) return list[i]; }
    return null;
  }
  function neighbors() {
    var out = { prev: null, next: null };
    if (!rec || !rec.u) return out;
    var list = cards(), i = -1, k;
    for (k = 0; k < list.length; k++) { if (list[k].dataset.u === rec.u) { i = k; break; } }
    if (i < 0) return out;
    for (k = i - 1; k >= 0; k--) { if (list[k].dataset.n === rec.n) { out.prev = list[k]; break; } }
    for (k = i + 1; k < list.length; k++) { if (list[k].dataset.n === rec.n) { out.next = list[k]; break; } }
    return out;
  }
  function cName(c) { if (!c) return ''; var t = c.querySelector('.rtitle'); return t ? t.textContent.trim() : ''; }
  function cSub(c) { if (!c) return ''; var t = c.querySelector('.rsub'); return t ? t.textContent.trim() : ''; }
  function playCard(c) { if (!c) return; var b = c.querySelector('.ap-play'); if (b) { try { b.click(); } catch (e) {} } }
  function goPrev() { var n = neighbors(); if (n.prev) playCard(n.prev); }
  function goNext() { var n = neighbors(); if (n.next) playCard(n.next); }

  /* ---------- بيانات السورة (اسم لاتيني، عدد الآيات، مكية/مدنية) ---------- */
  function loadMeta(cb) {
    if (metaCache) { cb(metaCache); return; }
    if (metaLoading) return;
    metaLoading = true;
    fetch('/data/surah_meta.json').then(function (r) { return r.json(); }).then(function (d) {
      metaCache = d || {}; metaLoading = false; cb(metaCache);
    }).catch(function () { metaLoading = false; });
  }

  function build() {
    mini = el('div', 'qv-mini');
    mini.setAttribute('role', 'region');
    mini.setAttribute('aria-label', 'المشغّل الصوتي');
    mini.innerHTML =
      '<div class="qv-mini-inner">' +
        '<button class="qv-mini-t" type="button" aria-label="فتح المشغّل الكامل">' +
          '<b class="qv-mini-title"></b><span class="qv-mini-time" dir="ltr">0:00 / 0:00</span>' +
        '</button>' +
        '<input class="qv-mini-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="موضع التشغيل">' +
        '<div class="qv-mini-ctrls">' +
          '<button class="qv-mini-prev" type="button" aria-label="التلاوة السابقة">' + IC.prev + '</button>' +
          '<button class="qv-mini-p" type="button" aria-label="تشغيل/إيقاف"></button>' +
          '<button class="qv-mini-next" type="button" aria-label="التلاوة التالية">' + IC.next + '</button>' +
          '<button class="qv-mini-rep" type="button" aria-label="التكرار">↺</button>' +
          '<button class="qv-mini-rate" type="button" aria-label="سرعة التشغيل">1×</button>' +
          '<button class="qv-mini-exp" type="button" aria-label="تكبير المشغّل" aria-expanded="false">' + IC.up + '</button>' +
          '<button class="qv-mini-x" type="button" aria-label="إغلاق المشغّل">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="qv-full" role="dialog" aria-label="المشغّل الكامل" aria-hidden="true">' +
        '<div class="qv-head">' +
          '<button class="qv-head-btn qv-back" type="button" aria-label="رجوع">' + IC.back + '</button>' +
          '<div class="qv-head-pill"><b class="qv-head-riw">المشغّل</b><span class="qv-head-cnt"></span></div>' +
          '<button class="qv-head-btn qv-gear" type="button" aria-label="خيارات المشغّل">' + IC.gear + '</button>' +
        '</div>' +
        '<div class="qv-hero">' +
          '<svg class="qv-ring" viewBox="0 0 100 100" aria-hidden="true">' +
            '<circle class="qv-ring-track" cx="50" cy="50" r="' + RING_R + '"/>' +
            '<circle class="qv-ring-fill" cx="50" cy="50" r="' + RING_R + '"/>' +
            '<circle class="qv-ring-knob" cx="50" cy="4" r="2.8"/>' +
          '</svg>' +
          '<div class="qv-disc"><div class="qv-disc-ring"></div><div class="qv-disc-label">' +
            '<span class="qv-disc-1"></span><span class="qv-disc-2"></span><span class="qv-disc-3"></span>' +
          '</div></div>' +
        '</div>' +
        '<div class="qv-info">' +
          '<div class="qv-info-latin"></div>' +
          '<div class="qv-info-sub"></div>' +
          '<div class="qv-info-chips"></div>' +
          '<div class="qv-info-rows"></div>' +
        '</div>' +
        '<div class="qv-bar">' +
          '<div class="qv-bar-top"><div class="qv-bar-title"></div><span class="qv-bar-state off">متوقف</span></div>' +
          '<div class="qv-bar-times">' +
            '<span class="qv-t qv-t-cur" dir="ltr">0:00</span>' +
            '<input class="qv-full-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="موضع التشغيل">' +
            '<span class="qv-t qv-t-dur" dir="ltr">0:00</span>' +
          '</div>' +
          '<div class="qv-bar-ctrls">' +
            '<button class="qv-cbtn qv-full-rep" type="button" aria-label="التكرار">' + IC.rep + '</button>' +
            '<button class="qv-cbtn qv-full-prev" type="button" aria-label="التلاوة السابقة">' + IC.prev + '</button>' +
            '<button class="qv-cbtn qv-big qv-full-p" type="button" aria-label="تشغيل/إيقاف"></button>' +
            '<button class="qv-cbtn qv-full-next" type="button" aria-label="التلاوة التالية">' + IC.next + '</button>' +
            '<button class="qv-cbtn qv-full-fav" type="button" aria-label="المفضلة">' + IC.heart + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="qv-nextrow">' +
          '<span class="qv-q-k">التالي</span><span class="qv-q-t">—</span>' +
          '<button class="qv-q-go" type="button">تشغيل</button>' +
        '</div>' +
        '<div class="qv-sheet">' +
          '<div class="qv-sheet-bd"></div>' +
          '<div class="qv-sheet-panel">' +
            '<div class="qv-sheet-h"><b>خيارات المشغّل</b><span class="qv-sheet-sub"></span></div>' +
            '<button class="qv-row" type="button" data-act="fav"><span class="qv-row-ic">' + IC.heart + '</span>' +
              '<span class="qv-row-b"><b>إضافة للمفضلة</b><span class="qv-row-s">حفظ التلاوة الحالية في المفضلة</span></span>' +
              '<span class="qv-row-chev">' + IC.chev + '</span></button>' +
            '<button class="qv-row" type="button" data-act="ab"><span class="qv-row-ic">' + IC.ab + '</span>' +
              '<span class="qv-row-b"><b>تكرار A-B</b><span class="qv-row-s">غير مفعل</span></span>' +
              '<span class="qv-row-chev">' + IC.chev + '</span></button>' +
            '<button class="qv-row" type="button" data-act="rate"><span class="qv-row-ic">' + IC.speed + '</span>' +
              '<span class="qv-row-b"><b>سرعة التشغيل</b><span class="qv-row-s">1×</span></span>' +
              '<span class="qv-row-chev">' + IC.chev + '</span></button>' +
            '<button class="qv-row" type="button" data-act="sleep"><span class="qv-row-ic">' + IC.timer + '</span>' +
              '<span class="qv-row-b"><b>مؤقت النوم</b><span class="qv-row-s">غير مفعل</span></span>' +
              '<span class="qv-row-chev">' + IC.chev + '</span></button>' +
            '<button class="qv-row" type="button" data-act="copy"><span class="qv-row-ic">' + IC.copy + '</span>' +
              '<span class="qv-row-b"><b>نسخ رابط التلاوة</b><span class="qv-row-s">انسخ رابط الصفحة للمشاركة</span></span>' +
              '<span class="qv-row-chev">' + IC.chev + '</span></button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mini);

    var ringFill = mini.querySelector('.qv-ring-fill');
    ringFill.setAttribute('stroke-dasharray', RING_C.toFixed(2));
    ringFill.setAttribute('stroke-dashoffset', RING_C.toFixed(2));

    mini.querySelector('.qv-mini-p').addEventListener('click', togglePlay);
    mini.querySelector('.qv-full-p').addEventListener('click', togglePlay);
    mini.querySelector('.qv-mini-x').addEventListener('click', hide);
    mini.querySelector('.qv-mini-exp').addEventListener('click', function () { setExpanded(!mini.classList.contains('expanded')); });
    mini.querySelector('.qv-mini-t').addEventListener('click', function () { setExpanded(true); });
    mini.querySelector('.qv-back').addEventListener('click', function () { setExpanded(false); });
    mini.querySelector('.qv-gear').addEventListener('click', openSheet);
    mini.querySelector('.qv-sheet-bd').addEventListener('click', closeSheet);
    mini.querySelector('.qv-mini-prev').addEventListener('click', goPrev);
    mini.querySelector('.qv-full-prev').addEventListener('click', goPrev);
    mini.querySelector('.qv-mini-next').addEventListener('click', goNext);
    mini.querySelector('.qv-full-next').addEventListener('click', goNext);
    mini.querySelector('.qv-q-go').addEventListener('click', goNext);

    function bumpRate() {
      var i = RATES.indexOf(rate);
      rate = RATES[(i + 1) % RATES.length];
      if (audio) { try { audio.playbackRate = rate; } catch (e) {} }
      var label = (rate === 1 ? '1' : String(rate)) + '×';
      mini.querySelector('.qv-mini-rate').textContent = label;
      setRowSub('rate', label);
      try { localStorage.setItem('qv-prem-rate', String(rate)); } catch (e) {}
    }
    mini.querySelector('.qv-mini-rate').addEventListener('click', bumpRate);

    ['.qv-mini-rep', '.qv-full-rep'].forEach(function (sel) {
      mini.querySelector(sel).addEventListener('click', function () {
        var order = ['off', 'one', 'all'];
        setRepeat(order[(order.indexOf(getRepeat()) + 1) % 3]);
        paintRepeat();
      });
    });

    mini.querySelector('.qv-full-seek').addEventListener('input', function () { seekTo(this.value / 1000); });
    mini.querySelector('.qv-mini-seek').addEventListener('input', function () { seekTo(this.value / 1000); });
    mini.querySelector('.qv-full-fav').addEventListener('click', toggleFav);

    mini.querySelectorAll('.qv-sheet .qv-row').forEach(function (row) {
      row.addEventListener('click', function () {
        var act = row.dataset.act;
        if (act === 'fav') toggleFav();
        else if (act === 'ab') cycleAB();
        else if (act === 'rate') bumpRate();
        else if (act === 'sleep') cycleSleep();
        else if (act === 'copy') copyLink();
      });
    });

    bindHero();
    paintRepeat();
  }

  /* ---------- الحلقة والقرص: سحب = تقديم/تأخير ---------- */
  function bindHero() {
    var hero = mini.querySelector('.qv-hero');
    if (!hero) return;
    var dragging = false, wasPlaying = false;
    hero.setAttribute('role', 'slider');
    hero.setAttribute('aria-label', 'موضع التشغيل — اسحب الحلقة');
    hero.setAttribute('tabindex', '0');
    function fracAt(ev) {
      var r = hero.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var a = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI;
      var f = (a + 90) / 360;
      while (f < 0) f += 1;
      return f % 1;
    }
    hero.addEventListener('pointerdown', function (e) {
      if (!audio || !isFinite(audio.duration) || !audio.duration) return;
      dragging = true; wasPlaying = !audio.paused;
      mini.classList.add('dragging');
      try { hero.setPointerCapture(e.pointerId); } catch (err) {}
      seekTo(fracAt(e));
      e.preventDefault();
    });
    hero.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      seekTo(fracAt(e));
      e.preventDefault();
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      mini.classList.remove('dragging');
      if (wasPlaying && audio) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    }
    hero.addEventListener('pointerup', endDrag);
    hero.addEventListener('pointercancel', endDrag);
    hero.addEventListener('lostpointercapture', endDrag);
    hero.addEventListener('keydown', function (e) {
      if (!audio) return;
      var step = e.shiftKey ? 30 : 5;
      if (e.key === 'ArrowRight') { jump(step); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { jump(-step); e.preventDefault(); }
    });
  }

  function paintRepeat() {
    var m = getRepeat();
    var b1 = mini.querySelector('.qv-mini-rep'), b2 = mini.querySelector('.qv-full-rep');
    if (b1) { b1.textContent = m === 'off' ? '↺' : (m === 'one' ? '1' : '∞'); b1.classList.toggle('on', m !== 'off'); b1.title = REPEAT_LABEL[m]; }
    if (b2) { b2.innerHTML = m === 'one' ? IC.rep1 : IC.rep; b2.classList.toggle('on', m !== 'off'); b2.setAttribute('aria-label', REPEAT_LABEL[m]); b2.title = REPEAT_LABEL[m]; }
  }

  function paintQueue() {
    var n = neighbors();
    var nextT = mini.querySelector('.qv-q-t');
    var go = mini.querySelector('.qv-q-go');
    if (nextT) {
      nextT.textContent = n.next
        ? cName(n.next) + (n.next.dataset.n ? ' · ' + n.next.dataset.n : '')
        : 'آخر تلاوة للشيخ في القائمة';
    }
    if (go) go.disabled = !n.next;
    [['.qv-mini-prev', n.prev], ['.qv-full-prev', n.prev], ['.qv-mini-next', n.next], ['.qv-full-next', n.next]].forEach(function (p) {
      var b = mini.querySelector(p[0]);
      if (b) b.disabled = !p[1];
    });
  }

  function setRowSub(act, text) {
    var r = mini.querySelector('.qv-row[data-act="' + act + '"] .qv-row-s');
    if (r) r.textContent = text;
  }

  function openSheet() { var s = mini.querySelector('.qv-sheet'); if (s) s.classList.add('open'); paintSheet(); }
  function closeSheet() { var s = mini.querySelector('.qv-sheet'); if (s) s.classList.remove('open'); }

  function paintSheet() {
    var sub = mini.querySelector('.qv-sheet-sub');
    if (sub) sub.textContent = mini.querySelector('.qv-bar-title').textContent;
    var fav = readFav();
    var on = rec && rec.u && fav.indexOf(rec.u) >= 0;
    setRowSub('fav', on ? 'التلاوة محفوظة — اضغط للإزالة' : 'حفظ التلاوة الحالية في المفضلة');
    setRowSub('rate', (rate === 1 ? '1' : String(rate)) + '×');
    setRowSub('ab', abA == null ? 'غير مفعل' : (abB == null ? 'من ' + t2s(abA) + ' — اضغط لتحديد B' : 'من ' + t2s(abA) + ' إلى ' + t2s(abB)));
    setRowSub('sleep', sleepUntil ? 'يوقف التشغيل بعد ' + t2s(Math.max(0, (sleepUntil - Date.now()) / 1000)) : 'غير مفعل');
  }

  function readFav() {
    var fav = [];
    try { fav = JSON.parse(localStorage.getItem('qv-fav') || '[]'); } catch (e) { fav = []; }
    return fav;
  }
  function toggleFav() {
    if (!rec || !rec.u) return;
    var fav = readFav();
    var i = fav.indexOf(rec.u);
    if (i >= 0) fav.splice(i, 1); else fav.push(rec.u);
    try { localStorage.setItem('qv-fav', JSON.stringify(fav.slice(-400))); } catch (e) {}
    if (window.QV_FAV_BADGE) window.QV_FAV_BADGE();
    try { document.dispatchEvent(new CustomEvent('qv-fav-change')); } catch (e) {}
    paint(); paintSheet();
  }

  function cycleAB() {
    if (!audio) return;
    if (abA == null) { abA = audio.currentTime; abB = null; }
    else if (abB == null) { abB = audio.currentTime; if (abB <= abA) { var t = abA; abA = abB; abB = t; } }
    else { abA = null; abB = null; }
    paintSheet();
  }

  function cycleSleep() {
    var opts = [15, 30, 45, 60];
    if (!sleepUntil) { sleepUntil = Date.now() + opts[0] * 60000; }
    else {
      var leftMin = Math.round((sleepUntil - Date.now()) / 60000);
      var idx = -1;
      for (var i = 0; i < opts.length; i++) { if (leftMin <= opts[i]) { idx = i; break; } }
      if (idx < 0 || idx === opts.length - 1) sleepUntil = 0;
      else sleepUntil = Date.now() + opts[idx + 1] * 60000;
    }
    if (sleepTimer) { clearInterval(sleepTimer); sleepTimer = null; }
    if (sleepUntil) {
      sleepTimer = setInterval(function () {
        if (sleepUntil && Date.now() >= sleepUntil) {
          if (audio) { try { audio.pause(); } catch (e) {} }
          sleepUntil = 0;
          clearInterval(sleepTimer); sleepTimer = null;
        }
        paintSheet();
      }, 1000);
    }
    paintSheet();
  }

  function copyLink() {
    var url = location.origin + location.pathname + '?surah=' + ((rec && rec.s) || '') + '&reciter=' + encodeURIComponent((rec && rec.n) || '');
    var done = function () { setRowSub('copy', 'تم نسخ الرابط'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { setRowSub('copy', 'تعذّر النسخ من المتصفح'); });
    } else { setRowSub('copy', 'تعذّر النسخ من المتصفح'); }
  }

  function setExpanded(on) {
    if (!mini) return;
    mini.classList.toggle('expanded', on);
    document.body.classList.toggle('qv-mini-expanded', on);
    var e = mini.querySelector('.qv-mini-exp');
    if (e) e.setAttribute('aria-expanded', on ? 'true' : 'false');
    var f = mini.querySelector('.qv-full');
    if (f) f.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (!on) closeSheet();
    if (on) {
      paintQueue();
      var box = mini.querySelector('.qv-full');
      if (box) box.scrollTop = 0;
      paintMeta();
      paintInfoRows();
    }
    paint();
  }

  function paintMeta() {
    if (!rec) return;
    var s = rec.s;
    var latin = mini.querySelector('.qv-info-latin');
    var chips = mini.querySelector('.qv-info-chips');
    if (!latin || !chips) return;
    function apply(meta) {
      var row = meta && s ? meta[String(s)] : null;
      latin.textContent = row && row[0] ? row[0] : (mini.querySelector('.qv-bar-title').textContent || '');
      chips.innerHTML = '';
      if (!row) return;
      if (row[2]) {
        var c1 = el('span', 'qv-chip2');
        c1.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V9l8-5 8 5v11"/><path d="M9.5 20v-5h5v5"/></svg>';
        c1.appendChild(el('span', '', row[2]));
        chips.appendChild(c1);
      }
      if (row[1]) {
        var c2 = el('span', 'qv-chip2');
        c2.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 5h14v14H5z"/><path d="M9 9h6M9 13h6"/></svg>';
        c2.appendChild(el('span', '', row[1] + ' آيات'));
        chips.appendChild(c2);
      }
    }
    if (metaCache) apply(metaCache);
    else { latin.textContent = mini.querySelector('.qv-bar-title').textContent || ''; loadMeta(apply); }
    paintInfoRows();
  }

  /* بطاقة السورة: صفوف بيانات حقيقية فقط — أي حقل ناقص مايظهرش */
  function reciterEntry(name) {
    var f = window.QV_FILTER;
    var list = f && f.quran && f.quran.reciters ? f.quran.reciters : null;
    if (!list || !name) return null;
    for (var i = 0; i < list.length; i++) { if (list[i].n === name) return list[i]; }
    return null;
  }
  function paintInfoRows() {
    var box = mini.querySelector('.qv-info-rows');
    if (!box) return;
    box.innerHTML = '';
    if (!rec) return;
    var card = rec.u ? cardFor(rec.u) : null;
    var reciter = (card && card.dataset.n) || rec.n || '';
    var rw = (card && card.dataset.rw) || '';
    var entry = reciterEntry(reciter);
    var meta = metaCache && rec.s ? metaCache[String(rec.s)] : null;
    var rows = [];
    if (reciter) rows.push(['الشيخ', reciter]);
    if (rw) rows.push(['الرواية', rw]);
    if (entry && entry.t) rows.push(['تلاوات الشيخ في الموقع', entry.t + ' تلاوة']);
    if (entry && entry.s && rec.s && entry.s[String(rec.s)]) {
      rows.push(['تلاوات هذه السورة', entry.s[String(rec.s)] + ' تلاوة']);
    }
    rows.forEach(function (r) {
      var cell = el('div', 'qv-irow');
      cell.appendChild(el('span', 'qv-ik', r[0]));
      cell.appendChild(el('b', 'qv-iv', String(r[1])));
      box.appendChild(cell);
    });
  }

  function togglePlay() {
    if (!audio) return;
    if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    else audio.pause();
  }
  function jump(sec) {
    if (!audio || !isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + sec));
    paint();
  }
  function seekTo(f) {
    if (!audio || !isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, audio.duration * f));
    paint();
  }

  function hide() {
    if (!mini) return;
    mini.classList.remove('on', 'expanded');
    document.body.classList.remove('qv-has-mini', 'qv-mini-expanded');
    closeSheet();
    if (audio) { try { audio.pause(); } catch (e) {} }
  }

  function fillSeek(input, frac) {
    if (!input) return;
    var pct = Math.max(0, Math.min(100, frac * 100));
    input.style.background = 'linear-gradient(to left, #9fe6c5 0 ' + pct + '%, rgba(255,255,255,.26) ' + pct + '% 100%)';
  }

  function paintRing(frac) {
    var fill = mini.querySelector('.qv-ring-fill'), knob = mini.querySelector('.qv-ring-knob');
    if (!fill || !knob) return;
    var f = Math.max(0, Math.min(1, frac || 0));
    fill.setAttribute('stroke-dashoffset', (RING_C * (1 - f)).toFixed(2));
    var ang = (-90 + f * 360) * Math.PI / 180;
    knob.setAttribute('cx', (50 + RING_R * Math.cos(ang)).toFixed(2));
    knob.setAttribute('cy', (50 + RING_R * Math.sin(ang)).toFixed(2));
  }

  function paint() {
    if (!mini || !audio) return;
    var playing = !audio.paused;
    var frac = audio.duration ? (audio.currentTime / audio.duration) : 0;
    mini.querySelector('.qv-mini-p').innerHTML = playing ? IC.pause : IC.play;
    mini.querySelector('.qv-full-p').innerHTML = playing ? IC.pause : IC.play;
    var ms = mini.querySelector('.qv-mini-seek'), fs = mini.querySelector('.qv-full-seek');
    ms.value = String(Math.round(frac * 1000));
    fs.value = String(Math.round(frac * 1000));
    fillSeek(ms, frac); fillSeek(fs, frac);
    mini.querySelector('.qv-mini-time').textContent = t2s(audio.currentTime) + ' / ' + t2s(audio.duration || 0);
    var cur = mini.querySelector('.qv-t-cur'), dur = mini.querySelector('.qv-t-dur');
    if (cur) cur.textContent = t2s(audio.currentTime);
    if (dur) dur.textContent = t2s(audio.duration || 0);
    var st = mini.querySelector('.qv-bar-state');
    if (st) { st.textContent = playing ? 'قيد التشغيل' : 'متوقف'; st.classList.toggle('off', !playing); }
    mini.classList.toggle('playing', playing);
    paintRing(frac);
    var fav = readFav();
    var fb = mini.querySelector('.qv-full-fav');
    if (fb && rec && rec.u) {
      var on = fav.indexOf(rec.u) >= 0;
      fb.classList.toggle('on', on);
      fb.innerHTML = on ? IC.heartOn : IC.heart;
    }
  }

  function bind(au) {
    if (audio === au) return;
    if (audio) {
      ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended'].forEach(function (ev) { audio.removeEventListener(ev, paint); });
      audio.removeEventListener('timeupdate', abLoop);
    }
    audio = au;
    ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended'].forEach(function (ev) { audio.addEventListener(ev, paint); });
    audio.addEventListener('timeupdate', abLoop);
  }

  function abLoop() {
    if (!audio || abA == null || abB == null) return;
    if (audio.currentTime >= abB) { try { audio.currentTime = abA; } catch (e) {} }
  }

  function show(au, r) {
    if (!mini) build();
    bind(au);
    rec = r || {};
    var surah = rec.name || (rec.s ? 'سورة ' + rec.s : '');
    var card = rec.u ? cardFor(rec.u) : null;
    var reciter = (card && card.dataset.n) || rec.n || '';
    var rw = (card && card.dataset.rw) || '';
    var count = 0;
    if (card) { cards().forEach(function (c) { if (c.dataset.n === card.dataset.n) count++; }); }

    mini.querySelector('.qv-mini-title').textContent = (reciter ? reciter + ' · ' : '') + surah;
    mini.querySelector('.qv-bar-title').textContent = surah;
    var hw = mini.querySelector('.qv-head-riw');
    if (hw) hw.textContent = rw ? 'برواية ' + rw : (reciter || 'المشغّل');
    var hc = mini.querySelector('.qv-head-cnt');
    if (hc) hc.textContent = count ? 'عدد العناصر ' + count : (reciter || '');
    var isub = mini.querySelector('.qv-info-sub');
    if (isub) isub.textContent = reciter + (rw ? ' · رواية ' + rw : '');

    var d1 = mini.querySelector('.qv-disc-1'), d2 = mini.querySelector('.qv-disc-2'), d3 = mini.querySelector('.qv-disc-3');
    if (d1) d1.textContent = surah || 'تلاوة';
    if (d2) d2.textContent = reciter || '';
    if (d3) d3.textContent = 'Tartil';
    var lab = mini.querySelector('.qv-disc-label');
    if (lab) {
      lab.classList.remove('has-photo');
      lab.style.backgroundImage = '';
      if (rec.photo) { lab.style.backgroundImage = 'url("' + rec.photo + '")'; lab.classList.add('has-photo'); }
    }
    mini.classList.add('on');
    document.body.classList.add('qv-has-mini');
    var saved = 1;
    try { saved = parseFloat(localStorage.getItem('qv-prem-rate') || '1') || 1; } catch (e) {}
    rate = RATES.indexOf(saved) >= 0 ? saved : 1;
    try { audio.playbackRate = rate; } catch (e) {}
    mini.querySelector('.qv-mini-rate').textContent = (rate === 1 ? '1' : String(rate)) + '×';
    abA = null; abB = null;
    paintRepeat();
    paintQueue();
    paintMeta();
    paint();
  }

  document.addEventListener('qv-play', function (ev) {
    var d = ev.detail || {};
    if (!d.audio) return;
    show(d.audio, d.rec || {});
  });
  document.addEventListener('qv-repeat-change', paintRepeat);
  document.addEventListener('qv-fav-change', function () { paint(); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !mini) return;
    var sheet = mini.querySelector('.qv-sheet');
    if (sheet && sheet.classList.contains('open')) { closeSheet(); return; }
    if (mini.classList.contains('expanded')) setExpanded(false);
  });
  setInterval(function () {
    if (!mini || !mini.classList.contains('on')) return;
    paint();
    if (mini.querySelector('.qv-sheet.open')) paintSheet();
    if (mini.classList.contains('expanded')) paintInfoRows();
  }, 500);
})();
