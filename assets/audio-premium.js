/* Tartil — المشغّل الصوتي: شريط أخضر مصغّر + مشغّل كامل بقرص دوّار وتكرار وتالي/سابق. */
(function () {
  'use strict';

  var lib = document.getElementById('lib');
  if (!lib) return;

  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function t2s(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), q = s % 60; return m + ':' + (q < 10 ? '0' : '') + q; }

  var mini = null, audio = null, rec = null, rate = 1;
  var RATES = [1, 1.25, 1.5, 2, 0.5, 0.75];
  var REPEAT_KEY = 'qv-repeat';
  var IC = {
    play: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><rect x="7" y="5" width="3.4" height="14" rx="1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="17" y="5" width="2.4" height="14" rx="1.2"/><path d="M6 5.5v13L15 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="4.6" y="5" width="2.4" height="14" rx="1.2"/><path d="M18 5.5v13L9 12z"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>'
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
  var REPEAT_ICON = { off: '↺', one: '1', all: '∞' };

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
  function cName(c) {
    if (!c) return '';
    var t = c.querySelector('.rtitle');
    return t ? t.textContent.trim() : '';
  }
  function cSub(c) {
    if (!c) return '';
    var t = c.querySelector('.rsub');
    return t ? t.textContent.trim() : '';
  }
  function playCard(c) {
    if (!c) return;
    var b = c.querySelector('.ap-play');
    if (b) { try { b.click(); } catch (e) {} }
  }
  function goPrev() { var n = neighbors(); if (n.prev) playCard(n.prev); }
  function goNext() { var n = neighbors(); if (n.next) playCard(n.next); }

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
        '<div class="qv-full-inner">' +
          '<button class="qv-full-close" type="button" aria-label="تصغير المشغّل">✕</button>' +
          '<div class="qv-full-kicker">المشغّل</div>' +
          '<div class="qv-disc"><div class="qv-disc-ring"></div><div class="qv-disc-label">' +
            '<span class="qv-disc-1"></span><span class="qv-disc-2"></span><span class="qv-disc-3"></span>' +
          '</div></div>' +
          '<div class="qv-full-title"></div>' +
          '<div class="qv-full-sub"></div>' +
          '<div class="qv-full-time" dir="ltr">0:00 / 0:00</div>' +
          '<input class="qv-full-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="موضع التشغيل">' +
          '<div class="qv-full-ctrls">' +
            '<button class="qv-fb qv-full-prev" type="button" aria-label="التلاوة السابقة">' + IC.prev + '</button>' +
            '<button class="qv-fb qv-full-s" type="button" aria-label="رجوع عشر ثوان">−10</button>' +
            '<button class="qv-fb qv-full-p" type="button" aria-label="تشغيل/إيقاف"></button>' +
            '<button class="qv-fb qv-full-s2" type="button" aria-label="تقديم عشر ثوان">+10</button>' +
            '<button class="qv-fb qv-full-next" type="button" aria-label="التلاوة التالية">' + IC.next + '</button>' +
          '</div>' +
          '<div class="qv-full-opts">' +
            '<button class="qv-chip qv-full-rep" type="button" aria-label="التكرار">↺ بدون تكرار</button>' +
            '<button class="qv-chip qv-full-rate" type="button" aria-label="سرعة التشغيل">1×</button>' +
            '<button class="qv-chip qv-full-fav" type="button" aria-label="المفضلة">♥ المفضلة</button>' +
          '</div>' +
          '<div class="qv-queue">' +
            '<div class="qv-queue-row qv-q-next">' +
              '<span class="qv-q-k">التالي</span>' +
              '<span class="qv-q-t">—</span>' +
              '<button class="qv-q-go" type="button">تشغيل</button>' +
            '</div>' +
            '<div class="qv-queue-row qv-q-prev">' +
              '<span class="qv-q-k">السابق</span>' +
              '<span class="qv-q-t">—</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(mini);

    mini.querySelector('.qv-mini-p').addEventListener('click', togglePlay);
    mini.querySelector('.qv-full-p').addEventListener('click', togglePlay);
    mini.querySelector('.qv-mini-x').addEventListener('click', hide);
    mini.querySelector('.qv-mini-exp').addEventListener('click', function () { setExpanded(!mini.classList.contains('expanded')); });
    mini.querySelector('.qv-full-close').addEventListener('click', function () { setExpanded(false); });
    mini.querySelector('.qv-mini-t').addEventListener('click', function () { setExpanded(true); });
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
      mini.querySelector('.qv-full-rate').textContent = label;
      try { localStorage.setItem('qv-prem-rate', String(rate)); } catch (e) {}
    }
    mini.querySelector('.qv-mini-rate').addEventListener('click', bumpRate);
    mini.querySelector('.qv-full-rate').addEventListener('click', bumpRate);

    ['.qv-mini-rep', '.qv-full-rep'].forEach(function (sel) {
      mini.querySelector(sel).addEventListener('click', function () {
        var order = ['off', 'one', 'all'];
        setRepeat(order[(order.indexOf(getRepeat()) + 1) % 3]);
        paintRepeat();
      });
    });

    mini.querySelector('.qv-full-s').addEventListener('click', function () { jump(-10); });
    mini.querySelector('.qv-full-s2').addEventListener('click', function () { jump(10); });
    mini.querySelector('.qv-mini-seek').addEventListener('input', function () { seekTo(this.value / 1000); });
    mini.querySelector('.qv-full-seek').addEventListener('input', function () { seekTo(this.value / 1000); });
    mini.querySelector('.qv-full-fav').addEventListener('click', function () {
      if (!rec || !rec.u) return;
      var fav = [];
      try { fav = JSON.parse(localStorage.getItem('qv-fav') || '[]'); } catch (e) { fav = []; }
      var i = fav.indexOf(rec.u);
      if (i >= 0) fav.splice(i, 1); else fav.push(rec.u);
      try { localStorage.setItem('qv-fav', JSON.stringify(fav.slice(-400))); } catch (e) {}
      this.classList.toggle('on', i < 0);
      if (window.QV_FAV_BADGE) window.QV_FAV_BADGE();
      try { document.dispatchEvent(new CustomEvent('qv-fav-change')); } catch (e) {}
    });
    bindDisc();
    paintRepeat();
  }

  /* القرص: سحب بالإصبع أو الماوس = تقديم/تأخير في الوقت */
  function bindDisc() {
    var disc = mini.querySelector('.qv-disc');
    if (!disc) return;
    var dragging = false, lastAngle = 0, wasPlaying = false;
    disc.setAttribute('role', 'slider');
    disc.setAttribute('aria-label', 'موضع التشغيل — اسحب القرص');
    function angleAt(ev) {
      var r = disc.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI;
    }
    disc.addEventListener('pointerdown', function (e) {
      if (!audio || !isFinite(audio.duration) || !audio.duration) return;
      dragging = true; wasPlaying = !audio.paused;
      lastAngle = angleAt(e);
      mini.classList.add('dragging');
      try { disc.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    disc.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var a = angleAt(e), d = a - lastAngle;
      while (d > 180) d -= 360;
      while (d < -180) d += 360;
      lastAngle = a;
      var t = audio.currentTime + (d / 360) * audio.duration;
      audio.currentTime = Math.max(0, Math.min(audio.duration, t));
      paint();
      e.preventDefault();
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      mini.classList.remove('dragging');
      if (wasPlaying && audio) { var p = audio.play(); if (p && p.catch) p.catch(function () {}); }
    }
    disc.addEventListener('pointerup', endDrag);
    disc.addEventListener('pointercancel', endDrag);
    disc.addEventListener('lostpointercapture', endDrag);
    disc.addEventListener('keydown', function (e) {
      if (!audio) return;
      var step = e.shiftKey ? 30 : 5;
      if (e.key === 'ArrowRight') { jump(step); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { jump(-step); e.preventDefault(); }
    });
  }

  function paintRepeat() {
    var m = getRepeat();
    var b1 = mini.querySelector('.qv-mini-rep'), b2 = mini.querySelector('.qv-full-rep');
    if (b1) { b1.textContent = REPEAT_ICON[m]; b1.classList.toggle('on', m !== 'off'); b1.setAttribute('aria-label', REPEAT_LABEL[m]); b1.title = REPEAT_LABEL[m]; }
    if (b2) { b2.textContent = REPEAT_ICON[m] + ' ' + REPEAT_LABEL[m]; b2.classList.toggle('on', m !== 'off'); b2.setAttribute('aria-label', REPEAT_LABEL[m]); b2.title = REPEAT_LABEL[m]; }
  }

  function paintQueue() {
    var n = neighbors();
    var nextT = mini.querySelector('.qv-q-next .qv-q-t');
    var prevT = mini.querySelector('.qv-q-prev .qv-q-t');
    var go = mini.querySelector('.qv-q-go');
    if (nextT) nextT.textContent = n.next ? cName(n.next) : 'آخر تلاوة للشيخ في القائمة';
    if (prevT) prevT.textContent = n.prev ? cName(n.prev) : 'أول تلاوة للشيخ في القائمة';
    if (go) { go.disabled = !n.next; go.setAttribute('aria-label', n.next ? 'تشغيل ' + cName(n.next) : 'لا يوجد تالٍ'); }
    var mp = mini.querySelector('.qv-mini-prev'), mn = mini.querySelector('.qv-mini-next');
    var fp = mini.querySelector('.qv-full-prev'), fn = mini.querySelector('.qv-full-next');
    if (mp) mp.disabled = !n.prev;
    if (mn) mn.disabled = !n.next;
    if (fp) fp.disabled = !n.prev;
    if (fn) fn.disabled = !n.next;
  }

  function setExpanded(on) {
    if (!mini) return;
    mini.classList.toggle('expanded', on);
    document.body.classList.toggle('qv-mini-expanded', on);
    var e = mini.querySelector('.qv-mini-exp');
    if (e) e.setAttribute('aria-expanded', on ? 'true' : 'false');
    var f = mini.querySelector('.qv-full');
    if (f) f.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (on) { paintQueue(); var box = mini.querySelector('.qv-full'); if (box) box.scrollTop = 0; }
    paint();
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
    if (audio) { try { audio.pause(); } catch (e) {} }
  }

  function fillSeek(input, frac) {
    if (!input) return;
    var pct = Math.max(0, Math.min(100, frac * 100));
    input.style.background = 'linear-gradient(to left, #9fe6c5 0 ' + pct + '%, rgba(255,255,255,.26) ' + pct + '% 100%)';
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
    var times = t2s(audio.currentTime) + ' / ' + t2s(audio.duration || 0);
    mini.querySelector('.qv-mini-time').textContent = times;
    mini.querySelector('.qv-full-time').textContent = times;
    mini.classList.toggle('playing', playing);
    var fav = [];
    try { fav = JSON.parse(localStorage.getItem('qv-fav') || '[]'); } catch (e) {}
    var fb = mini.querySelector('.qv-full-fav');
    if (fb && rec && rec.u) {
      var on = fav.indexOf(rec.u) >= 0;
      fb.classList.toggle('on', on);
      fb.textContent = on ? '♥ في المفضلة' : '♥ المفضلة';
    }
  }

  function bind(au) {
    if (audio === au) return;
    if (audio) {
      ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended'].forEach(function (ev) {
        audio.removeEventListener(ev, paint);
      });
    }
    audio = au;
    ['timeupdate', 'loadedmetadata', 'play', 'pause', 'ended'].forEach(function (ev) {
      audio.addEventListener(ev, paint);
    });
  }

  function show(au, r) {
    if (!mini) build();
    bind(au);
    rec = r || {};
    var surah = rec.name || (rec.s ? 'سورة ' + rec.s : '');
    var card = rec.u ? cardFor(rec.u) : null;
    var reciter = (card && card.dataset.n) || rec.n || '';
    mini.querySelector('.qv-mini-title').textContent = (reciter ? reciter + ' · ' : '') + surah;
    mini.querySelector('.qv-full-title').textContent = surah;
    var sub = mini.querySelector('.qv-full-sub');
    if (sub) sub.textContent = cSub(card) || reciter;
    var d1 = mini.querySelector('.qv-disc-1'), d2 = mini.querySelector('.qv-disc-2'), d3 = mini.querySelector('.qv-disc-3');
    if (d1) d1.textContent = reciter || 'تلاوة';
    if (d2) d2.textContent = surah || '';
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
    var label = (rate === 1 ? '1' : String(rate)) + '×';
    mini.querySelector('.qv-mini-rate').textContent = label;
    mini.querySelector('.qv-full-rate').textContent = label;
    paintRepeat();
    paintQueue();
    paint();
  }

  document.addEventListener('qv-play', function (ev) {
    var d = ev.detail || {};
    if (!d.audio) return;
    show(d.audio, d.rec || {});
  });
  document.addEventListener('qv-repeat-change', paintRepeat);
  document.addEventListener('qv-fav-change', paint);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mini && mini.classList.contains('expanded')) setExpanded(false);
  });
  setInterval(function () {
    if (!mini || !mini.classList.contains('on')) return;
    paint();
    if (mini.classList.contains('expanded')) paintQueue();
  }, 500);
})();
