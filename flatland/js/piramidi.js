/* Piramidi in ogni dimensione.
   Dal vertice nell'origine si costruisce una piramide su ogni faccia che non lo contiene:
   il quadrato si divide in 2 triangoli, il cubo in 3 piramidi uguali. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('piramidi');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=sep]');
  var readout = root.querySelector('.readout');
  var n = 3;
  var cam = { yaw: -0.75, pitch: 0.45, dist: 10, minPitch: -1.35, maxPitch: 1.35 };

  // Piramide i: apice nell'origine, base = faccia x_i = 1 del cubo [0,1]^n.
  function pyramid(i) {
    var faces = [], base = [];
    if (n === 2) {
      var o = i === 0 ? [[1, 0], [1, 1]] : [[0, 1], [1, 1]];
      return { faces: [[[0, 0], o[0], o[1]]], i: i };
    }
    // base quadrata nella faccia x_i = 1
    var j = (i + 1) % 3, k = (i + 2) % 3;
    [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(function (c) {
      var p = [0, 0, 0]; p[i] = 1; p[j] = c[0]; p[k] = c[1]; base.push(p);
    });
    faces.push(base);
    for (var t = 0; t < 4; t++) faces.push([[0, 0, 0], base[t], base[(t + 1) % 4]]);
    return { faces: faces, i: i };
  }

  var LIGHT = (function () { var L = [0.35, -0.55, 0.75], l = Math.sqrt(G.dot(L, L)); return L.map(function (x) { return x / l; }); })();
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  // Cubo: tre piramidi solide e leggermente trasparenti. Si disegna prima la piu' lontana;
  // di ognuna prima le facce dietro (tratteggiate), poi quelle davanti.
  function drawSolid(ctx, W, H, s, sep) {
    var cp = G.rot(G.rot([0, -cam.dist, 0], 1, 2, -cam.pitch), 0, 1, -cam.yaw); // camera nel mondo
    var pyrs = [0, 1, 2].map(function (i) {
      var P = pyramid(i);
      var faces = P.faces.map(function (face) {
        return face.map(function (p) { var q = [p[0] - 0.5, p[1] - 0.5, p[2] - 0.5]; q[i] += sep * 0.9; return q; });
      });
      var cen = [0, 0, 0], cnt = 0;
      faces.forEach(function (fc) { fc.forEach(function (q) { cen[0] += q[0]; cen[1] += q[1]; cen[2] += q[2]; cnt++; }); });
      cen = cen.map(function (x) { return x / cnt; });
      var dc = sub(cen, cp);
      return { i: i, faces: faces, cen: cen, d: G.dot(dc, dc) };
    });
    pyrs.sort(function (a, b) { return b.d - a.d; });
    ctx.lineJoin = 'round';
    pyrs.forEach(function (py) {
      var col = C[G.AXES[py.i]];
      var list = py.faces.map(function (fc) {
        var nr = cross(sub(fc[1], fc[0]), sub(fc[2], fc[0]));
        var fcen = [0, 0, 0];
        fc.forEach(function (q) { fcen[0] += q[0] / fc.length; fcen[1] += q[1] / fc.length; fcen[2] += q[2] / fc.length; });
        if (G.dot(nr, sub(fcen, py.cen)) < 0) nr = nr.map(function (x) { return -x; }); // normale verso fuori
        var nl = Math.sqrt(G.dot(nr, nr)) || 1;
        return {
          fc: fc, front: G.dot(nr, sub(cp, fcen)) > 0,
          lam: Math.abs(G.dot(nr, LIGHT)) / nl,
          S: fc.map(function (q) { return G.project(cam, q, W, H, s); })
        };
      });
      function path(S) {
        ctx.beginPath();
        S.forEach(function (p, k) { if (k) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.closePath();
      }
      // Leggermente trasparenti: prima le facce dietro (si intravedono), poi quelle davanti, un po' velate.
      list.forEach(function (f) {
        if (f.front) return;
        path(f.S);
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = G.mix('#fbf8f1', col, f.fc.length === 4 ? 0.55 : 0.4, 0.6 + 0.2 * f.lam);
        ctx.fill();
        ctx.globalAlpha = 0.45;
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
      });
      list.forEach(function (f) {
        if (!f.front) return;
        path(f.S);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = G.mix('#fbf8f1', col, f.fc.length === 4 ? 0.55 : 0.4, 0.72 + 0.32 * f.lam);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4;
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    });
  }

  function draw() {
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / 3.4;
    var sep = +slider.value / 100;
    var c2d = n === 2 ? { yaw: 0, pitch: Math.PI / 2 - 0.0001, dist: 1e6 } : cam;
    function pr(p) {
      var q = [p[0] - 0.5, p[1] - 0.5, (p.length > 2 ? p[2] : 0) - (n === 3 ? 0.5 : 0)];
      return G.project(c2d, q, W, H, s);
    }
    if (n === 3) { drawSolid(ctx, W, H, s, sep); }
    else {
      var polys = [];
      for (var i = 0; i < n; i++) {
        var P = pyramid(i);
        P.faces.forEach(function (face) {
          var moved = face.map(function (p) { var q = p.slice(); q[i] += sep * 0.9; return q; });
          var S = moved.map(pr);
          var d = S.reduce(function (a, b) { return a + b.d; }, 0) / S.length;
          polys.push({ S: S, d: d, i: i });
        });
      }
      polys.sort(function (a, b) { return b.d - a.d; });
      polys.forEach(function (pl) {
        ctx.beginPath();
        pl.S.forEach(function (p, k) { if (k) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.closePath();
        ctx.fillStyle = G.hexA(C[G.AXES[pl.i]], 0.22);
        ctx.fill();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
        ctx.stroke();
      });
    }
    // l'apice comune
    for (var a = 0; a < n; a++) {
      var ap = [0, 0, 0].slice(0, n); ap[a] += sep * 0.9;
      var q = pr(ap);
      ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
    }
    readout.innerHTML = n === 2
      ? 'Il quadrato si divide in <b>2</b> triangoli uguali: area = base &times; altezza / <b>2</b>'
      : 'Il cubo si divide in <b>3</b> piramidi uguali: volume = area di base &times; altezza / <b>3</b>';
  }
  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-n', function (v) { n = +v; request(); });
  request();
})();
