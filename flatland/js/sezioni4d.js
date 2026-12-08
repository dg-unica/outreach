/* Un ipercubo (o un'ipersfera) attraversa il nostro spazio.
   Il nostro spazio e' l'iperpiano w = 0: noi vediamo solo la sezione 3D, istante per istante,
   proprio come il Quadrato vedeva solo le sezioni del cubo. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('sezioni');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=pos]');
  var readout = root.querySelector('.readout');
  var obj = 'cella';
  var cam = { yaw: -0.6, pitch: 0.42, dist: 11, minPitch: -1.35, maxPitch: 1.35 };
  var T = G.hypercube(4);
  var RS = 1.6;

  // Direzione con cui l'ipercubo entra nel nostro spazio.
  var DIR = {
    cella: [0, 0, 0, 1],      // per un cubo (una sua "faccia" 3D)
    faccia: [0, 0, 1, 1],     // per un quadrato
    spigolo: [0, 1, 1, 1],    // per uno spigolo
    vertice: [1, 1, 1, 1]     // per un vertice
  };

  // I 24 quadrati del tesseract: ogni quadrato tagliato dal nostro spazio da' un segmento.
  var SQUARES = [];
  (function () {
    for (var i = 0; i < 4; i++) for (var j = i + 1; j < 4; j++)
      for (var m = 0; m < 16; m++) {
        if ((m >> i) & 1 || (m >> j) & 1) continue;
        var a = m, b = m | (1 << i), c = m | (1 << i) | (1 << j), d = m | (1 << j);
        SQUARES.push([[a, b, i], [b, c, j], [d, c, i], [a, d, j]]);
      }
  })();

  function u() { return -0.1 + 1.2 * slider.value / 1000; }

  function cubeSection() {
    var align = G.alignToLast(DIR[obj]);
    var P = T.V.map(align);
    var wmin = Infinity, wmax = -Infinity;
    P.forEach(function (p) { wmin = Math.min(wmin, p[3]); wmax = Math.max(wmax, p[3]); });
    var h = wmin + u() * (wmax - wmin);
    P = P.map(function (p) { return [p[0], p[1], p[2], p[3] - h]; });

    var cache = {};
    function cut(a, b, k) { // punto in cui lo spigolo a-b attraversa w = 0
      var key = a < b ? a + '-' + b : b + '-' + a;
      if (key in cache) return cache[key];
      var A = P[a], B = P[b], r = null;
      if ((A[3] < 0 && B[3] > 0) || (A[3] > 0 && B[3] < 0)) {
        var t = A[3] / (A[3] - B[3]);
        r = { p: [A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1]), A[2] + t * (B[2] - A[2])], k: k };
      } else if (Math.abs(A[3]) < 1e-9) r = { p: A.slice(0, 3), k: null };
      else if (Math.abs(B[3]) < 1e-9) r = { p: B.slice(0, 3), k: null };
      cache[key] = r;
      return r;
    }
    var segs = [];
    SQUARES.forEach(function (sq) {
      var pts = [];
      sq.forEach(function (e) {
        var c = cut(e[0], e[1], e[2]);
        if (c && !pts.some(function (o) { return Math.hypot(o.p[0] - c.p[0], o.p[1] - c.p[1], o.p[2] - c.p[2]) < 1e-6; })) pts.push(c);
      });
      if (pts.length === 2) segs.push([pts[0].p, pts[1].p]);
    });
    // vertici e facce della sezione
    var V = [];
    Object.keys(cache).forEach(function (k) {
      var c = cache[k];
      if (c && !V.some(function (o) { return Math.hypot(o.p[0] - c.p[0], o.p[1] - c.p[1], o.p[2] - c.p[2]) < 1e-6; })) V.push(c);
    });
    var F = 0, sizes = [], polys = [];
    for (var i = 0; i < 4; i++) for (var b = 0; b < 2; b++) {
      var n = 0, seen = [];
      T.E.forEach(function (e) {
        if (e[2] === i || ((e[0] >> i) & 1) !== b) return;
        var c = cut(e[0], e[1], e[2]);
        if (c && !seen.some(function (q) { return Math.hypot(q[0] - c.p[0], q[1] - c.p[1], q[2] - c.p[2]) < 1e-6; })) { seen.push(c.p); n++; }
      });
      if (n >= 3) { F++; sizes.push(n); polys.push({ pts: seen, axis: i }); }
    }
    return { segs: segs, V: V, F: F, sizes: sizes, polys: polys };
  }

  function solidName(V, F, segs, sizes) {
    var nv = V.length;
    if (nv === 0) return null;
    if (nv === 1) return 'un punto';
    if (nv === 2) return 'un segmento';
    if (F <= 2 && nv >= 3) return 'una figura piatta';
    var L = segs.map(function (s) { return Math.hypot(s[0][0] - s[1][0], s[0][1] - s[1][1], s[0][2] - s[1][2]); });
    var eq = L.every(function (l) { return Math.abs(l - L[0]) < 2e-3 * L[0]; });
    if (nv === 4 && F === 4) return eq ? 'un tetraedro regolare' : 'un tetraedro';
    if (nv === 8 && F === 6) return eq ? 'un cubo' : 'un parallelepipedo';
    if (nv === 6 && F === 8) return eq ? 'un ottaedro regolare' : 'un ottaedro';
    if (nv === 6 && F === 5) return 'un prisma triangolare';
    if (nv === 12 && F === 8) {
      var hex = sizes.filter(function (k) { return k === 6; }).length;
      return hex === 2 ? 'un prisma esagonale' : 'un tetraedro troncato';
    }
    return 'un poliedro';
  }

  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function mean(P) {
    var c = [0, 0, 0];
    P.forEach(function (p) { c[0] += p[0] / P.length; c[1] += p[1] / P.length; c[2] += p[2] / P.length; });
    return c;
  }
  var LIGHT = (function () { var L = [0.35, -0.55, 0.75], l = Math.sqrt(G.dot(L, L)); return L.map(function (x) { return x / l; }); })();

  // Ordina i vertici di una faccia (convessa e piana) girando attorno al suo centro; restituisce anche la normale.
  function orderFace(P) {
    var c = mean(P), nr = [0, 0, 0], best = 0;
    for (var a = 0; a < P.length; a++) for (var b = a + 1; b < P.length; b++) {
      var x = cross(sub(P[a], c), sub(P[b], c)), l = G.dot(x, x);
      if (l > best) { best = l; nr = x; }
    }
    if (best < 1e-12) return null;
    var e1 = sub(P[0], c), l1 = Math.sqrt(G.dot(e1, e1)) || 1; e1 = e1.map(function (v) { return v / l1; });
    var nl = Math.sqrt(best); nr = nr.map(function (v) { return v / nl; });
    var e2 = cross(nr, e1);
    var pts = P.slice().sort(function (p, q) {
      var dp = sub(p, c), dq = sub(q, c);
      return Math.atan2(G.dot(dp, e2), G.dot(dp, e1)) - Math.atan2(G.dot(dq, e2), G.dot(dq, e1));
    });
    return { pts: pts, c: c, n: nr };
  }

  // La sezione disegnata come un solido: facce piene (colore della direzione perpendicolare
  // alla cella da cui vengono), spigoli nascosti tratteggiati e leggeri.
  function drawSolid(ctx, st, pr) {
    var cp = G.rot(G.rot([0, -cam.dist, 0], 1, 2, -cam.pitch), 0, 1, -cam.yaw); // camera nel mondo
    var allP = []; st.polys.forEach(function (pl) { allP = allP.concat(pl.pts); });
    var cen = mean(allP);
    var faces = st.polys.map(function (pl) { var f = orderFace(pl.pts); if (f) f.axis = pl.axis; return f; }).filter(Boolean);
    // figura piatta? (tutti i punti nel piano della prima faccia)
    var flat = !faces.length || allP.every(function (p) { return Math.abs(G.dot(sub(p, faces[0].c), faces[0].n)) < 1e-6; });
    faces.forEach(function (f) {
      if (G.dot(f.n, sub(f.c, cen)) < 0) f.n = f.n.map(function (v) { return -v; });
      f.front = flat || G.dot(f.n, sub(cp, f.c)) > 0;
      f.S = f.pts.map(pr);
    });
    function path(f) {
      ctx.beginPath();
      f.S.forEach(function (q, k) { if (k) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath();
    }
    ctx.lineJoin = 'round';
    // spigoli nascosti
    faces.forEach(function (f) {
      if (f.front) return;
      path(f); ctx.save(); ctx.globalAlpha = 0.35; ctx.setLineDash([5, 5]);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.stroke(); ctx.restore();
    });
    // facce visibili
    faces.forEach(function (f) {
      if (!f.front) return;
      var lam = Math.abs(G.dot(f.n, LIGHT));
      path(f); ctx.save(); ctx.globalAlpha = flat ? 0.6 : 0.9;
      ctx.fillStyle = G.mix('#fbf8f1', C[G.AXES[f.axis]], 0.42, 0.74 + 0.3 * lam);
      ctx.fill(); ctx.restore();
    });
    faces.forEach(function (f) {
      if (!f.front) return;
      path(f); ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.stroke();
    });
    // vertici: pieni se visibili, leggeri se nascosti
    var vis = [];
    faces.forEach(function (f) { if (f.front) vis = vis.concat(f.pts); });
    st.V.forEach(function (o) {
      var seen = vis.some(function (p) { return Math.hypot(p[0] - o.p[0], p[1] - o.p[1], p[2] - o.p[2]) < 1e-6; });
      var q = pr(o.p);
      ctx.save(); ctx.globalAlpha = seen ? 1 : 0.35;
      ctx.beginPath(); ctx.arc(q.x, q.y, 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = o.k === null ? C.ink : C[G.AXES[o.k]];
      ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    });
  }

  function draw() {
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / 5.4;
    function pr(p) { return G.project(cam, p, W, H, s); }

    if (obj === 'ipersfera') {
      var h = -RS + u() * 2 * RS;
      if (Math.abs(h) >= RS) { readout.innerHTML = 'L’ipersfera non tocca il nostro spazio: <b>non vediamo nulla</b>'; return; }
      var r = Math.sqrt(RS * RS - h * h);
      var segs = [], N = 36, i, j;
      function P(th, ph) { return [r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th)]; }
      for (i = 1; i < 8; i++) for (j = 0; j < N; j++) segs.push([P(i * Math.PI / 8, 2 * Math.PI * j / N), P(i * Math.PI / 8, 2 * Math.PI * (j + 1) / N)]);
      for (j = 0; j < 8; j++) for (i = 0; i < N / 2; i++) segs.push([P(Math.PI * i / (N / 2), j * Math.PI / 4), P(Math.PI * (i + 1) / (N / 2), j * Math.PI / 4)]);
      var it = segs.map(function (sg) { var A = pr(sg[0]), B = pr(sg[1]); return { A: A, B: B, d: A.d + B.d }; });
      var dmin = Math.min.apply(null, it.map(function (x) { return x.d; })), dmax = Math.max.apply(null, it.map(function (x) { return x.d; }));
      it.sort(function (a, b) { return b.d - a.d; });
      it.forEach(function (x) { G.seg(ctx, x.A, x.B, C.ink, 1.3, 0.2 + 0.7 * (dmax - x.d) / (dmax - dmin || 1), null); });
      readout.innerHTML = 'Vediamo <b>' + (r < 0.08 ? 'un punto' : (h < -0.03 ? 'una sfera che si gonfia' : (h > 0.03 ? 'una sfera che si sgonfia' : 'la sfera più grande'))) + '</b>';
      return;
    }

    var st = cubeSection();
    if (st.polys.length) drawSolid(ctx, st, pr);
    else {
      // un punto o un segmento
      st.segs.forEach(function (sg) { G.seg(ctx, pr(sg[0]), pr(sg[1]), C.ink, 2.6, 1, null); });
      st.V.forEach(function (o) {
        var q = pr(o.p);
        ctx.beginPath(); ctx.arc(q.x, q.y, 4.5, 0, 2 * Math.PI);
        ctx.fillStyle = o.k === null ? C.ink : C[G.AXES[o.k]];
        ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      });
    }
    var nm = solidName(st.V, st.F, st.segs, st.sizes);
    readout.innerHTML = nm ? 'Vediamo <b>' + nm + '</b>' + (st.V.length > 3 ? ' <small>(' + st.V.length + ' vertici, ' + st.F + ' facce)</small>' : '')
      : 'L’ipercubo non tocca il nostro spazio: <b>non vediamo nulla</b>';
  }
  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-ori', function (v) { obj = v; request(); });
  G.animator(slider, root.querySelector('.play'), 0.14, draw);
  request();
})();
