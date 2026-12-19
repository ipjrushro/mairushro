/* =====================================================================
   MAI · POLIȚIA ROMÂNĂ × DIICOT — EFECTE 3D
   Scenă canvas (grilă 3D, girofare, particule, poliedre), înclinare 3D
   a cardurilor, parallax hero, bandă tape, radar. Nu atinge logica
   aplicației: doar adaugă elemente decorative cu pointer-events:none.
   ===================================================================== */
(function () {
  'use strict';
  if (window.__maiFx) return;
  window.__maiFx = true;

  var d = document;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;

  function ready(fn) {
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  ready(function () { try { init(); } catch (e) { console.warn('[MAI FX]', e); } });

  function init() {
    var isDash = !!d.querySelector('.command-app');
    var body = d.body;
    body.classList.add('mai3d', isDash ? 'mai-dash' : 'mai-home');
    d.documentElement.classList.add('mai-root');

    buildScene(isDash);
    initTilt();
    initEnter();
    if (isDash) initRadar(); else { initHeroParallax(); initTape(); }
  }

  /* ------------------------------------------------------------------
     SCENA: canvas + vignetă + siren bar + spot cursor
     ------------------------------------------------------------------ */
  function buildScene(isDash) {
    var body = d.body;
    var scene = d.createElement('div');
    scene.id = 'maiScene';
    scene.innerHTML = '<canvas id="maiCanvas"></canvas><div class="mai-scanline"></div><div class="mai-vignette"></div>';
    body.insertBefore(scene, body.firstChild);

    var bar = d.createElement('div'); bar.className = 'mai-sirenbar'; body.appendChild(bar);
    var spot = d.createElement('div'); spot.id = 'maiSpot'; body.appendChild(spot);

    var cv = d.getElementById('maiCanvas');
    var ctx = cv.getContext('2d');
    if (!ctx) return;
    var ctxB = ctx, cvF = null;
    if (!isDash) {
      // pagina principală: stratul din față (girofare, particule, poliedre) peste imaginile hero
      var front = d.createElement('div'); front.id = 'maiFront';
      cvF = d.createElement('canvas'); front.appendChild(cvF);
      body.appendChild(front);
      ctx = cvF.getContext('2d');
    }

    var W = 0, H = 0, DPR = 1;
    var mx = 0, my = 0, tmx = 0, tmy = 0;
    var lite = false, running = true;
    var cores = navigator.hardwareConcurrency || 4;
    if (cores <= 4) lite = false; // pornim complet, scădem automat dacă e lent

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.5);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      ctxB.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (cvF) { cvF.width = cv.width; cvF.height = cv.height; ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    }
    resize();
    window.addEventListener('resize', function () { resize(); if (reduce) frame(2.2); });

    window.addEventListener('pointermove', function (e) {
      tmx = (e.clientX / W) * 2 - 1;
      tmy = (e.clientY / H) * 2 - 1;
      if (fine) {
        spot.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
        spot.classList.add('on');
      }
    }, { passive: true });
    d.addEventListener('pointerleave', function () { spot.classList.remove('on'); });

    /* ---- particule 3D ---- */
    var PN = isDash ? 55 : 95;
    var parts = [];
    function mkPart(far) {
      var r = Math.random();
      return {
        x: (Math.random() - .5) * 18,
        y: (Math.random() - .5) * 9,
        z: far ? 9 + Math.random() * 3 : .6 + Math.random() * 11,
        v: .35 + Math.random() * .9,
        c: r < .58 ? '56,214,255' : (r < .8 ? '255,45,85' : (r < .93 ? '47,140,255' : '242,183,29'))
      };
    }
    for (var i = 0; i < PN; i++) parts.push(mkPart(false));

    /* ---- poliedru (icosaedru) + glob ---- */
    var t0 = (1 + Math.sqrt(5)) / 2;
    var ico = [[-1, t0, 0], [1, t0, 0], [-1, -t0, 0], [1, -t0, 0], [0, -1, t0], [0, 1, t0], [0, -1, -t0], [0, 1, -t0], [t0, 0, -1], [t0, 0, 1], [-t0, 0, -1], [-t0, 0, 1]];
    var icoE = [];
    (function () {
      var minD = 1e9, i, j;
      function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
      for (i = 0; i < 12; i++) for (j = i + 1; j < 12; j++) minD = Math.min(minD, dist(ico[i], ico[j]));
      for (i = 0; i < 12; i++) for (j = i + 1; j < 12; j++) if (dist(ico[i], ico[j]) < minD + .01) icoE.push([i, j]);
    })();

    function rot(p, ax, ay) {
      var x = p[0], y = p[1], z = p[2], c, s, t;
      c = Math.cos(ay); s = Math.sin(ay); t = x * c + z * s; z = -x * s + z * c; x = t;
      c = Math.cos(ax); s = Math.sin(ax); t = y * c - z * s; z = y * s + z * c; y = t;
      return [x, y, z];
    }
    function drawIco(cx, cy, R, t, rgb, a, tint) {
      var ax = t * .21, ay = t * .33, pts = [], i, p, k = 4.2;
      for (i = 0; i < 12; i++) {
        p = rot(ico[i], ax, ay);
        var sc = k / (k - p[2] * .5);
        pts.push([cx + p[0] * R * .5 * sc, cy + p[1] * R * .5 * sc, p[2]]);
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(' + rgb + ',' + (a * .16) + ')';
      ctx.beginPath(); icoE.forEach(function (e) { ctx.moveTo(pts[e[0]][0], pts[e[0]][1]); ctx.lineTo(pts[e[1]][0], pts[e[1]][1]); }); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(' + rgb + ',' + a + ')';
      ctx.beginPath(); icoE.forEach(function (e) { ctx.moveTo(pts[e[0]][0], pts[e[0]][1]); ctx.lineTo(pts[e[1]][0], pts[e[1]][1]); }); ctx.stroke();
      var blink = .5 + .5 * Math.sin(t * 5);
      pts.forEach(function (q, idx) {
        var red = idx % 3 === 0;
        ctx.fillStyle = red ? 'rgba(255,45,85,' + (.35 + .6 * blink) * a * 2 + ')' : 'rgba(' + tint + ',' + a * 2.2 + ')';
        ctx.beginPath(); ctx.arc(q[0], q[1], 2.1 + (q[2] > 0 ? 1 : 0), 0, 6.283); ctx.fill();
      });
    }
    function drawGlobe(cx, cy, R, t, rgb, a) {
      var ay = t * .35, tilt = .42, i, j, N = 44;
      ctx.lineWidth = 1;
      function proj(x, y, z) {
        var c = Math.cos(ay), s = Math.sin(ay), tx = x * c + z * s, tz = -x * s + z * c;
        var c2 = Math.cos(tilt), s2 = Math.sin(tilt), ty = y * c2 - tz * s2; tz = y * s2 + tz * c2;
        return [cx + tx * R, cy + ty * R, tz];
      }
      function ring(fn) {
        var prev = null;
        for (var n = 0; n <= N; n++) {
          var u = n / N * 6.2832, p = fn(u);
          if (prev) {
            var front = (p[2] + prev[2]) / 2 > 0;
            ctx.strokeStyle = 'rgba(' + rgb + ',' + (front ? a : a * .28) + ')';
            ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
          }
          prev = p;
        }
      }
      for (i = -2; i <= 2; i++) { (function (lat) { var yy = Math.sin(lat * .5), rr = Math.cos(lat * .5); ring(function (u) { return proj(Math.cos(u) * rr, yy, Math.sin(u) * rr); }); })(i * .55); }
      for (j = 0; j < 6; j++) { (function (lon) { ring(function (u) { return proj(Math.cos(u) * Math.cos(lon), Math.sin(u), Math.cos(u) * Math.sin(lon)); }); })(j * Math.PI / 6); }
      var o = proj(0, 0, 0);
      ctx.strokeStyle = 'rgba(' + rgb + ',' + a * 1.4 + ')'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(o[0], o[1], R, 0, 6.283); ctx.stroke();
    }

    /* ---- grilă 3D pe „podea” ---- */
    function drawFloor(t, hor, fl, alpha) {
      var ctx = ctxB;
      var cx = W / 2 - mx * 60, f = H * .95, camH = 1.15;
      var near = .45, far = 15, step = 1.1, off = (t * .55) % step, k, z, y, x, a;
      var shift = mx * 40;
      ctx.lineWidth = 1;
      // linii transversale (se apropie)
      for (k = 0; k < 15; k++) {
        z = near + k * step - off + step;
        if (z < near || z > far) continue;
        y = hor + camH * f / z + my * -6;
        if (y > H + 2) continue;
        a = Math.pow(1 - z / far, 1.5) * alpha;
        ctx.strokeStyle = 'rgba(' + fl + ',' + a + ')';
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      // linii radiale
      for (x = -14; x <= 14; x++) {
        var wx = x * 1.25;
        var x1 = cx + shift + wx * f / near, y1 = hor + camH * f / near;
        var x2 = cx + shift + wx * f / far, y2 = hor + camH * f / far;
        a = alpha * (Math.abs(x) % 4 === 0 ? 1 : .55);
        ctx.strokeStyle = 'rgba(' + fl + ',' + a + ')';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      // fade spre orizont
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      var g = ctx.createLinearGradient(0, hor, 0, hor + H * .24);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, hor - 2, W, H * .26);
      ctx.restore();
    }

    /* ---- raze de girofar ---- */
    function beam(sx, sy, ang, len, half, rgb, a) {
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(ang);
      var g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
      g.addColorStop(.55, 'rgba(' + rgb + ',' + a * .32 + ')');
      g.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(len, -Math.tan(half) * len); ctx.lineTo(len, Math.tan(half) * len);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    var last = 0, ema = 16, slow = 0, startT = performance.now();
    function frame(tt) {
      var t = tt;
      mx += (tmx - mx) * .06; my += (tmy - my) * .06;
      ctx.clearRect(0, 0, W, H);
      if (cvF) ctxB.clearRect(0, 0, W, H);
      var hor = H * (isDash ? .66 : .6);
      var gAlpha = isDash ? .26 : .42;
      var pulse = .5 + .5 * Math.sin(t * 2.2);
      var fl = pulse > .5 ? '56,150,255' : '120,150,255';

      drawFloor(t, hor, fl, gAlpha);

      ctx.globalCompositeOperation = 'lighter';

      // girofare (două surse sus: roșu stânga, albastru dreapta)
      if (!lite) {
        var ba = isDash ? .10 : .17, len = Math.max(W, H) * 1.05;
        var flashR = Math.max(0, Math.sin(t * 4.8)), flashB = Math.max(0, Math.sin(t * 4.8 + Math.PI));
        beam(W * .08, -10, t * 1.9, len, .17, '255,45,85', ba);
        beam(W * .08, -10, t * 1.9 + Math.PI, len, .17, '255,45,85', ba);
        beam(W * .92, -10, -t * 1.9 + 1.4, len, .17, '47,140,255', ba * 1.15);
        beam(W * .92, -10, -t * 1.9 + 1.4 + Math.PI, len, .17, '47,140,255', ba * 1.15);
        var rg = ctx.createRadialGradient(W * .08, 0, 0, W * .08, 0, 360);
        rg.addColorStop(0, 'rgba(255,45,85,' + (.05 + .22 * flashR) * (isDash ? .55 : 1) + ')'); rg.addColorStop(1, 'rgba(255,45,85,0)');
        ctx.fillStyle = rg; ctx.fillRect(0, 0, 520, 420);
        var bg = ctx.createRadialGradient(W * .92, 0, 0, W * .92, 0, 360);
        bg.addColorStop(0, 'rgba(47,140,255,' + (.05 + .24 * flashB) * (isDash ? .55 : 1) + ')'); bg.addColorStop(1, 'rgba(47,140,255,0)');
        ctx.fillStyle = bg; ctx.fillRect(W - 520, 0, 520, 420);
      }

      // poliedre / glob
      var pa = isDash ? .16 : .34;
      if (isDash) {
        drawIco(W * .93, H * .86, Math.min(H * .3, 240), t, '56,214,255', pa, '120,200,255');
      } else {
        var R = Math.min(H * .27, 240);
        drawIco(W * .08 - mx * 18, H * .38 - my * 12, R, t, '56,170,255', pa, '120,200,255');
        drawGlobe(W * .92 - mx * 18, H * .38 - my * 12, R * .5, t, '242,183,29', pa * 1.25);
      }

      // particule
      var f = H * .9, cx = W / 2, cy = H * .48, n = lite ? (PN >> 1) : PN;
      for (var i = 0; i < n; i++) {
        var p = parts[i];
        if (!reduce) p.z -= p.v * .012;
        if (p.z < .45) { parts[i] = p = mkPart(true); }
        var sx = cx + (p.x - mx * 1.4) * f / p.z, sy = cy + (p.y - my * 1.0) * f / p.z;
        if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) { if (!reduce) p.z -= .02; continue; }
        var al = Math.min(1, (1 - p.z / 12) * 1.25) * (isDash ? .55 : .85);
        var r = Math.max(.5, 1.7 * 3 / p.z);
        var sx2 = cx + (p.x - mx * 1.4) * f / (p.z + .35), sy2 = cy + (p.y - my) * f / (p.z + .35);
        ctx.strokeStyle = 'rgba(' + p.c + ',' + al * .5 + ')'; ctx.lineWidth = r * .8;
        ctx.beginPath(); ctx.moveTo(sx2, sy2); ctx.lineTo(sx, sy); ctx.stroke();
        ctx.fillStyle = 'rgba(' + p.c + ',' + al + ')';
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.fill();
        if (r > 2.2 && !lite) {
          ctx.fillStyle = 'rgba(' + p.c + ',' + al * .14 + ')';
          ctx.beginPath(); ctx.arc(sx, sy, r * 4.2, 0, 6.283); ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    function loop(now) {
      if (!running) return;
      requestAnimationFrame(loop);
      var dt = now - last;
      if (dt < 14) return; // plafon ~60 fps
      last = now;
      ema = ema * .93 + dt * .07;
      if (!lite && now - startT > 2500) {
        slow = ema > 27 ? slow + 1 : Math.max(0, slow - 1);
        if (slow > 90) { lite = true; resize(); }
      }
      frame((now - startT) / 1000);
    }

    if (reduce) { frame(2.2); }
    else { requestAnimationFrame(loop); }
    d.addEventListener('visibilitychange', function () {
      if (reduce) return;
      if (d.hidden) running = false;
      else if (!running) { running = true; last = 0; requestAnimationFrame(loop); }
    });
  }

  /* ------------------------------------------------------------------
     ÎNCLINARE 3D + REFLEXIE
     ------------------------------------------------------------------ */
  var TILT = [
    '.module', '.notice', '.member', '.penalArticle', '.regCard', '.respCard', '.appsReviewCard', '.stat', '.sideCard', '.deptCard', '.moduleCard',
    '.home-action-card', '.stat-card', '.v5-stat-card', '.personnel-card', '.report-card', '.event-card', '.profile-card',
    '.admin-home-card', '.leave-balance-card', '.nexus-metric', '.guide-step', '.report-type-option',
    '.dashboard-panel', '.v4-panel', '.nexus-profile-panel', '.nexus-quick-panel', '.nexus-system-panel'
  ].join(',');

  function initTilt() {
    if (!fine || reduce) return;
    var glare = d.createElement('div'); glare.id = 'maiGlare'; d.body.appendChild(glare);
    var cur = null, rect = null, raf = 0, px = 0, py = 0, restT = 0;

    function leave() {
      if (!cur) return;
      var el = cur; cur = null;
      el.classList.remove('mai-tilting');
      el.classList.add('mai-tilt-rest');
      el.style.removeProperty('--mai-rx'); el.style.removeProperty('--mai-ry');
      setTimeout(function () { el.classList.remove('mai-tilt-rest'); }, 650);
      glare.classList.remove('on');
    }
    function enter(el) {
      var r = el.getBoundingClientRect();
      if (r.width > 660 || r.height > 500 || r.width < 90 || r.height < 50) return false;
      cur = el; rect = r;
      el.classList.remove('mai-tilt-rest');
      el.classList.add('mai-tilting');
      glare.style.borderRadius = getComputedStyle(el).borderRadius;
      glare.style.width = r.width + 'px'; glare.style.height = r.height + 'px';
      glare.style.transform = 'translate3d(' + r.left + 'px,' + r.top + 'px,0)';
      glare.classList.add('on');
      return true;
    }
    function apply() {
      raf = 0;
      if (!cur) return;
      var r = rect;
      var nx = (px - r.left) / r.width - .5, ny = (py - r.top) / r.height - .5;
      var max = Math.max(3.5, Math.min(11, 12 - r.width / 90));
      cur.style.setProperty('--mai-rx', (-ny * max).toFixed(2) + 'deg');
      cur.style.setProperty('--mai-ry', (nx * max * 1.15).toFixed(2) + 'deg');
      glare.style.setProperty('--gx', ((nx + .5) * 100).toFixed(1) + '%');
      glare.style.setProperty('--gy', ((ny + .5) * 100).toFixed(1) + '%');
    }
    d.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      px = e.clientX; py = e.clientY;
      var t = e.target && e.target.closest ? e.target.closest(TILT) : null;
      if (t && t.closest('.modal')) t = null;
      if (t !== cur) {
        leave();
        if (t && !enter(t)) { /* prea mare: ignorăm */ }
      }
      if (cur && !raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    d.addEventListener('pointerleave', leave);
    window.addEventListener('scroll', function () { if (cur) { rect = cur.getBoundingClientRect(); glare.style.transform = 'translate3d(' + rect.left + 'px,' + rect.top + 'px,0)'; } }, { passive: true, capture: true });
    window.addEventListener('blur', leave);
  }

  /* ------------------------------------------------------------------
     INTRARE ANIMATĂ pentru carduri apărute (inclusiv cele dinamice)
     ------------------------------------------------------------------ */
  function initEnter() {
    if (reduce) return;
    var ENTER = TILT + ',.penalCat,.regNavBtn,.respGroup';
    var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        play(en.target);
      });
    }, { threshold: .08 }) : null;
    var seen = new WeakSet();

    function play(el) {
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      el.style.setProperty('--i', Math.min(sib, 12));
      el.classList.add('mai-enter');
      el.addEventListener('animationend', function h(ev) {
        if (ev.animationName !== 'maiRise') return;
        el.classList.remove('mai-enter'); el.removeEventListener('animationend', h);
      });
    }
    function reg(el) {
      if (seen.has(el)) return; seen.add(el);
      if (io) io.observe(el);
    }
    function scan(root) {
      if (root.nodeType !== 1) return;
      if (root.matches && root.matches(ENTER)) reg(root);
      var list = root.querySelectorAll ? root.querySelectorAll(ENTER) : [];
      for (var i = 0; i < list.length && i < 80; i++) reg(list[i]);
    }
    scan(d.body);
    var queue = [], sched = false;
    new MutationObserver(function (ms) {
      ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && n.id !== 'maiGlare') queue.push(n); }); });
      if (!sched && queue.length) {
        sched = true;
        requestAnimationFrame(function () {
          var q = queue.splice(0, 60); sched = false;
          q.forEach(scan);
          if (queue.length) { sched = true; requestAnimationFrame(function () { sched = false; queue.splice(0).forEach(scan); }); }
        });
      }
    }).observe(d.body, { childList: true, subtree: true });
  }

  /* ------------------------------------------------------------------
     INDEX: parallax hero + bandă tape
     ------------------------------------------------------------------ */
  function initHeroParallax() {
    if (!fine || reduce) return;
    d.querySelectorAll('.hero .agency').forEach(function (ag) {
      ag.addEventListener('pointermove', function (e) {
        var r = ag.getBoundingClientRect();
        ag.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5).toFixed(3));
        ag.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5).toFixed(3));
      }, { passive: true });
      ag.addEventListener('pointerleave', function () {
        ag.style.setProperty('--px', 0); ag.style.setProperty('--py', 0);
      });
    });
  }

  function initTape() {
    var hero = d.getElementById('hero');
    if (!hero || d.querySelector('.mai-tape')) return;
    var seg = '<b>POLIȚIA ROMÂNĂ</b><i>◆</i><span>LEGEA NU IARTĂ</span><i>◆</i><b>D.I.I.C.O.T.</b><i>◆</i><span>INTEGRITATE · INVESTIGAȚII · REZULTATE</span><i>◆</i><span>CENTRU OPERAȚIONAL MAI</span><i>◆</i>';
    var tape = d.createElement('div');
    tape.className = 'mai-tape';
    tape.setAttribute('aria-hidden', 'true');
    tape.innerHTML = '<div class="mai-tape-in"><div class="mai-tape-track">' + seg + seg + seg + seg + '</div></div>';
    hero.parentNode.insertBefore(tape, hero.nextSibling);
  }

  /* ------------------------------------------------------------------
     DASHBOARD: radar peste harta tactică
     ------------------------------------------------------------------ */
  function initRadar() {
    var stage = d.querySelector('.nexus-map-stage');
    if (!stage || stage.querySelector('.mai-radar')) return;
    var r = d.createElement('div'); r.className = 'mai-radar'; r.setAttribute('aria-hidden', 'true');
    stage.appendChild(r);
  }
})();
