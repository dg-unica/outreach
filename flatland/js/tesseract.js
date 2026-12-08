/* Elemento 2: il tesseract che ruota.
   Le rotazioni nei piani XW, YW, ZW coinvolgono la quarta direzione;
   l'ombra (o la prospettiva) in 3D viene poi mostrata sullo schermo. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var sec = document.getElementById('tesseract');
  if (!sec) return;
  // nella sezione c'e' anche il cubo con la sua ombra (ombra-cubo.js): qui si usa solo la scheda del tesseract
  var root = sec.querySelector('.card[data-tess]') || sec;

  var cv = root.querySelector('canvas');
  var sliders = {};
  ['xw', 'yw', 'zw'].forEach(function (k) { sliders[k] = root.querySelector('input[name=' + k + ']'); });
  var playBtn = root.querySelector('.play');
  var resetBtn = root.querySelector('.reset');
  var projBtns = root.querySelectorAll('[data-proj]');
  var hl = root.querySelector('input[name=hl]');

  var cam = { yaw: -0.55, pitch: 0.38, dist: 11, minPitch: -1.35, maxPitch: 1.35 };
  var T = G.hypercube(4);
  var proj = 'prospettiva';
  var DW = 3.4; // distanza dell'"occhio" nella quarta direzione

  // I 24 quadrati del tesseract: due coordinate variano (i, j), le altre due sono fisse a +-1.
  var SQ = [];
  (function () {
    for (var i = 0; i < 4; i++) for (var j = i + 1; j < 4; j++)
      for (var m = 0; m < 16; m++) {
        if (m & ((1 << i) | (1 << j))) continue;
        var bi = 1 << i, bj = 1 << j;
        SQ.push({ v: [m, m | bi, m | bi | bj, m | bj], cubeW: i !== 3 && j !== 3 && (m & 8) !== 0 });
      }
  })();
  var LIGHT = (function () { var L = [0.35, -0.55, 0.75], l = Math.sqrt(G.dot(L, L)); return L.map(function (x) { return x / l; }); })();

  function rad(k) { return sliders[k].value * Math.PI / 180; }

  function draw() {
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / 6.4;
    var axw = rad('xw'), ayw = rad('yw'), azw = rad('zw');

    // 4D -> 3D
    var P3 = T.V.map(function (v) {
      var p = G.rot(v, 0, 3, axw);
      p = G.rot(p, 1, 3, ayw);
      p = G.rot(p, 2, 3, azw);
      var k = proj === 'prospettiva' ? DW / (DW - p[3]) : 1;
      return { p: [p[0] * k, p[1] * k, p[2] * k], k: k };
    });
    // 3D -> schermo
    var S = P3.map(function (o) { var q = G.project(cam, o.p, W, H, s); q.k4 = o.k; return q; });

    var dmin = Infinity, dmax = -Infinity;
    S.forEach(function (q) { dmin = Math.min(dmin, q.d); dmax = Math.max(dmax, q.d); });
    function near(q) { return dmax > dmin ? 1 - (q.d - dmin) / (dmax - dmin) : 1; }

    // Facce quadrate (24) e spigoli (32), ordinati insieme dal piu' lontano al piu' vicino:
    // le facce piene rendono i cubi del tesseract piu' solidi.
    var items = [];
    SQ.forEach(function (sq) {
      var d = 0; sq.v.forEach(function (i) { d += S[i].d; }); d /= 4;
      var a = P3[sq.v[0]].p, b = P3[sq.v[1]].p, c = P3[sq.v[3]].p;
      var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      var nr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      var nl = Math.sqrt(G.dot(nr, nr)) || 1;
      var lam = Math.abs(G.dot(nr, LIGHT)) / nl;
      items.push({ sq: sq, d: d + 0.03, lam: lam });
    });
    T.E.forEach(function (e) { items.push({ e: e, d: (S[e[0]].d + S[e[1]].d) / 2 }); });
    items.sort(function (a, b) { return b.d - a.d; });
    items.forEach(function (it) {
      if (it.sq) {
        var sq = it.sq, inHl = sq.cubeW;
        var col = hl.checked && inHl ? G.mix('#fbf8f1', C.w, 0.45, 0.78 + 0.28 * it.lam)
                                     : G.mix('#fbf8f1', '#5d6a80', 0.32, 0.8 + 0.25 * it.lam);
        ctx.save();
        ctx.globalAlpha = hl.checked ? (inHl ? 0.6 : 0.08) : 0.3;
        ctx.fillStyle = col;
        ctx.beginPath();
        sq.v.forEach(function (i, k) { if (k) ctx.lineTo(S[i].x, S[i].y); else ctx.moveTo(S[i].x, S[i].y); });
        ctx.closePath(); ctx.fill();
        ctx.restore();
        return;
      }
      var e = it.e, A = S[e[0]], B = S[e[1]], dir = e[2];
      var alpha = 0.45 + 0.55 * (near(A) + near(B)) / 2;
      // "Evidenzia un cubo": quello con w = +1 (prima delle rotazioni)
      if (hl.checked && !(T.V[e[0]][3] === 1 && T.V[e[1]][3] === 1)) alpha *= 0.22;
      var width = 1.6 + 1.6 * (A.k4 + B.k4) / 2;
      G.seg(ctx, A, B, C[G.AXES[dir]], width, alpha, null);
    });

    S.forEach(function (q, i) {
      var faded = hl.checked && T.V[i][3] !== 1;
      ctx.save();
      ctx.globalAlpha = faded ? 0.2 : 0.5 + 0.5 * near(q);
      ctx.beginPath();
      ctx.arc(q.x, q.y, 2 + 2.2 * q.k4, 0, 2 * Math.PI);
      ctx.fillStyle = C.ink;
      ctx.fill();
      ctx.restore();
    });
  }
  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);

  Object.keys(sliders).forEach(function (k) { sliders[k].addEventListener('input', request); });
  hl.addEventListener('change', request);
  Array.prototype.forEach.call(projBtns, function (b) {
    b.addEventListener('click', function () {
      proj = b.getAttribute('data-proj');
      Array.prototype.forEach.call(projBtns, function (o) {
        o.classList.toggle('on', o === b);
        o.setAttribute('aria-pressed', o === b ? 'true' : 'false');
      });
      request();
    });
  });

  // Animazione: rotazione continua soprattutto nel piano XW.
  var playing = false, last = 0;
  function wrap(v) { return ((v + 180) % 360 + 360) % 360 - 180; }
  function tick(t) {
    if (!playing) return;
    var dt = last ? t - last : 0; last = t;
    sliders.xw.value = wrap(+sliders.xw.value + dt * 0.03);
    sliders.yw.value = wrap(+sliders.yw.value + dt * 0.011);
    draw();
    requestAnimationFrame(tick);
  }
  function setPlaying(on) {
    playing = on; last = 0;
    playBtn.textContent = on ? '❚❚ Pausa' : '▶ Ruota da solo';
    playBtn.classList.toggle('on', on);
    if (on) requestAnimationFrame(tick);
  }
  playBtn.addEventListener('click', function () { setPlaying(!playing); });
  resetBtn.addEventListener('click', function () {
    setPlaying(false);
    Object.keys(sliders).forEach(function (k) { sliders[k].value = 0; });
    cam.yaw = -0.55; cam.pitch = 0.38;
    request();
  });

  request();
})();
