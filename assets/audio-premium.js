/* Tartil — المشغّل الصوتي العام: شريط مصغّر + مشغّل كامل بقرص دوّار وتكرار. */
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
    up: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'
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

  function build() {
    mini = el('div', 'qv-mini');
    mini.setAttribute('role', 'region');
    mini.setAttribute('aria-label', 'المشغّل الصوتي');
    mini.innerHTML =
      '<div class="qv-mini-inner">' +
        '<button class="qv-mini-t" type="button" aria-label="فتح المشغّل الكامل">' +
          '<b class="qv-mini-title"></b><span class="qv-mini-time" dir="ltr"></span>' +
        '</button>' +
        '<input class="qv-mini-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="موضع التشغيل">' +
        '<div class="qv-mini-ctrls">' +
          '<button class="qv-mini-p" type="button" aria-label="تشغيل/إيقاف"></button>' +
          '<button class="qv-mini-rate" type="button" aria-label="سرعة التشغيل">1×</button>' +
          '<button class="qv-mini-rep" type="button" aria-label="التكرار"></button>' +
          '<button class="qv-mini-exp" type="button" aria-label="تكبير المشغّل" aria-expanded="false">' + IC.up + '</button>' +
          '<button class="qv-mini-x" type="button" aria-label="إغلاق المشغّل">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="qv-full" role="dialog" aria-label="المشغّل الكامل" aria-hidden="true">' +
        '<button class="qv-full-close" type="button" aria-label="تصغير المشغّل">✕</button>' +
        '<div class="qv-full-inner">' +
        '<div class="qv-disc"><div class="qv-disc-ring"></div><div class="qv-disc-label">' +
          '<span class="qv-disc-1"></span><span class="qv-disc-2"></span><span class="qv-disc-3"></span>' +
        '</div></div>' +
        '<div class="qv-full-title"></div>' +
        '<div class="qv-full-time" dir="ltr">0:00 / 0:00</div>' +
        '<input class="qv-full-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="موضع التشغيل">' +
        '<div class="qv-full-ctrls">' +
          '<button class="qv-fb qv-full-s" type="button" aria-label="رجوع عشر ثوان">−10</button>' +
          '<button class="qv-fb qv-full-p" type="button" aria-label="تشغيل/إيقاف"></button>' +
          '<button class="qv-fb qv-full-s2" type="button" aria-label="تقديم عشر ثوان">+10</button>' +
          '<button class="qv-fb qv-full-rep" type="button" aria-label="التكرار"></button>' +
          '<button class="qv-fb qv-full-fav" type="button" aria-label="المفضلة">♥</button>' +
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

    mini.querySelector('.qv-mini-rate').addEventListener('click', function () {
      var i = RATES.indexOf(rate);
      rate = RATES[(i + 1) % RATES.length];
      if (audio) { try { audio.playbackRate = rate; } catch (e) {} }
      this.textContent = (rate === 1 ? '1' : String(rate)) + '×';
      try { localStorage.setItem('qv-prem-rate', String(rate)); } catch (e) {}
    });

    ['.qv-mini-rep', '.qv-full-rep'].forEach(function (sel) {
      mini.querySelector(sel).addEventListener('click', function () {
        var order = ['off', 'one', 'all'];
        var next = order[(order.indexOf(getRepeat()) + 1) % 3];
        setRepeat(next);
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
    if (b1) { b1.textContent = m === 'one' ? '1' : (m === 'all' ? '∞' : '↺'); b1.classList.toggle('on', m !== 'off'); b1.setAttribute('aria-label', REPEAT_LABEL[m]); b1.title = REPEAT_LABEL[m]; }
    if (b2) { b2.textContent = m === 'one' ? '1' : (m === 'all' ? '∞' : '↺'); b2.classList.toggle('on', m !== 'off'); b2.setAttribute('aria-label', REPEAT_LABEL[m]); b2.title = REPEAT_LABEL[m]; }
  }

  function setExpanded(on) {
    if (!mini) return;
    mini.classList.toggle('expanded', on);
    document.body.classList.toggle('qv-mini-expanded', on);
    var e = mini.querySelector('.qv-mini-exp');
    if (e) e.setAttribute('aria-expanded', on ? 'true' : 'false');
    var f = mini.querySelector('.qv-full');
    if (f) f.setAttribute('aria-hidden', on ? 'false' : 'true');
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

  function paint() {
    if (!mini || !audio) return;
    var playing = !audio.paused;
    var p = audio.duration ? (audio.currentTime / audio.duration) * 1000 : 0;
    mini.querySelector('.qv-mini-p').innerHTML = playing ? IC.pause : IC.play;
    mini.querySelector('.qv-full-p').innerHTML = playing ? IC.pause : IC.play;
    mini.querySelector('.qv-mini-seek').value = String(Math.round(p));
    mini.querySelector('.qv-full-seek').value = String(Math.round(p));
    var times = t2s(audio.currentTime) + ' / ' + t2s(audio.duration || 0);
    mini.querySelector('.qv-mini-time').textContent = times;
    mini.querySelector('.qv-full-time').textContent = times;
    mini.classList.toggle('playing', playing);
    var fav = [];
    try { fav = JSON.parse(localStorage.getItem('qv-fav') || '[]'); } catch (e) {}
    var fb = mini.querySelector('.qv-full-fav');
    if (fb && rec && rec.u) fb.classList.toggle('on', fav.indexOf(rec.u) >= 0);
  }

  function bind(au) {
    if (audio === au) return;
    if (audio) {
      audio.removeEventListener('timeupdate', paint);
      audio.removeEventListener('loadedmetadata', paint);
      audio.removeEventListener('play', paint);
      audio.removeEventListener('pause', paint);
      audio.removeEventListener('ended', paint);
    }
    audio = au;
    audio.addEventListener('timeupdate', paint);
    audio.addEventListener('loadedmetadata', paint);
    audio.addEventListener('play', paint);
    audio.addEventListener('pause', paint);
    audio.addEventListener('ended', paint);
  }

  function show(au, r) {
    if (!mini) build();
    bind(au);
    rec = r || {};
    var surah = rec.name || (rec.s ? 'سورة ' + rec.s : '');
    mini.querySelector('.qv-mini-title').textContent = surah;
    mini.querySelector('.qv-full-title').textContent = (rec.n ? rec.n + ' — ' : '') + surah;
    var d1 = mini.querySelector('.qv-disc-1'), d2 = mini.querySelector('.qv-disc-2'), d3 = mini.querySelector('.qv-disc-3');
    if (d1) d1.textContent = rec.n || 'تلاوة';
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
    mini.querySelector('.qv-mini-rate').textContent = (rate === 1 ? '1' : String(rate)) + '×';
    paintRepeat();
    paint();
  }

  document.addEventListener('qv-play', function (ev) {
    var d = ev.detail || {};
    if (!d.audio) return;
    show(d.audio, d.rec || {});
  });
  document.addEventListener('qv-repeat-change', paintRepeat);
  setInterval(function () { if (mini && mini.classList.contains('on')) paint(); }, 500);
})();
