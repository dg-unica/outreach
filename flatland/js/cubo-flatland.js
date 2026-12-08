/* Visite dalla terza dimensione: una Sfera o un cubo attraversano Flatland.
   Il piano z = 0 e' Flatland; l'oggetto scende attraverso il piano.
   A sinistra la vista dallo spazio, a destra la sezione: cio' che vede il Quadrato. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('cubo');
  if (!root) return;

  var cv3 = root.querySelector('.view3d');
  var cv2 = root.querySelector('.view2d');
  var slider = root.querySelector('input[name=pos]');
  var readout = root.querySelector('.readout');

  var cam = { yaw: -0.65, pitch: 0.42, dist: 9, minPitch: 0.08, maxPitch: 1.35 };
  var cube = G.hypercube(3);
  var obj = 'sfera';
  var RS = 1.45; // raggio della Sfera

  var ORI = {
    faccia: function (v) { return v; },
    spigolo: function (v) { return G.rot(v, 1, 2, Math.PI / 4); },
    vertice: function (v) { return G.rot(G.rot(v, 0, 1, Math.PI / 4), 1, 2, Math.atan(Math.SQRT2)); }
  };

  // u = 0: l'oggetto tocca Flatland dall'alto; u = 1: l'ha appena attraversata.
  function u() { return -0.12 + 1.24 * slider.value / 1000; }

  // La Sfera disegnata come una rete di paralleli e meridiani.
  function sphereState() {
    var shift = -(-RS + u() * 2 * RS);
    var segs = [], N = 36, i, j;
    function P(th, ph) { return [RS * Math.sin(th) * Math.cos(ph), RS * Math.sin(th) * Math.sin(ph), RS * Math.cos(th) + shift]; }
    for (i = 1; i < 8; i++) for (j = 0; j < N; j++) {
      var th = i * Math.PI / 8;
      segs.push([P(th, 2 * Math.PI * j / N), P(th, 2 * Math.PI * (j + 1) / N), C.ink]);
    }
    for (j = 0; j < 8; j++) for (i = 0; i < N / 2; i++) {
      var ph = j * Math.PI / 4;
      segs.push([P(Math.PI * i / (N / 2), ph), P(Math.PI * (i + 1) / (N / 2), ph), C.ink]);
    }
    var h = -shift; // altezza del piano rispetto al centro della Sfera
    var pts = [];
    if (Math.abs(h) <= RS + 1e-6) {
      var r = Math.sqrt(Math.max(0, RS * RS - h * h));
      if (r < 0.08) pts.push({ p: [0, 0, 0], k: null }); // la Sfera tocca Flatland in un solo punto
      else for (i = 0; i < 72; i++) pts.push({ p: [r * Math.cos(i * Math.PI / 36), r * Math.sin(i * Math.PI / 36), 0], k: null });
    }
    var name = null;
    if (pts.length) {
      var rr = Math.sqrt(Math.max(0, RS * RS - h * h));
      name = rr < 0.08 ? 'un punto' : (h < -0.03 ? 'un cerchio che si allarga' : (h > 0.03 ? 'un cerchio che si restringe' : 'il cerchio più grande'));
    }
    return { segs: segs, pts: pts, dots: false, name: name, thin: true };
  }

  function cubeState() {
    var P = cube.V.map(ORI[obj]);
    var zmin = Infinity, zmax = -Infinity;
    P.forEach(function (p) { zmin = Math.min(zmin, p[2]); zmax = Math.max(zmax, p[2]); });
    var shift = -(zmin + u() * (zmax - zmin));
    var Q = P.map(function (p) { return [p[0], p[1], p[2] + shift]; });
    var segs = cube.E.map(function (e) { return [Q[e[0]], Q[e[1]], C[G.AXES[e[2]]]]; });

    var pts = [];
    function add(p, k) {
      for (var i = 0; i < pts.length; i++)
        if (Math.hypot(pts[i].p[0] - p[0], pts[i].p[1] - p[1]) < 1e-6) return;
      pts.push({ p: p, k: k });
    }
    cube.E.forEach(function (e) {
      var A = Q[e[0]], B = Q[e[1]];
      if ((A[2] < 0 && B[2] > 0) || (A[2] > 0 && B[2] < 0)) add(G.lerp(A, B, A[2] / (A[2] - B[2])), e[2]);
      else {
        if (Math.abs(A[2]) < 1e-9) add(A, null);
        if (Math.abs(B[2]) < 1e-9) add(B, null);
      }
    });
    if (pts.length > 2) {
      var cx = 0, cy = 0;
      pts.forEach(function (o) { cx += o.p[0]; cy += o.p[1]; });
      cx /= pts.length; cy /= pts.length;
      pts.sort(function (a, b) { return Math.atan2(a.p[1] - cy, a.p[0] - cx) - Math.atan2(b.p[1] - cy, b.p[0] - cx); });
    }
    return { segs: segs, pts: pts, dots: true, name: polyName(pts) };
  }

  // Che figura vede il Quadrato?
  function polyName(pts) {
    var P = pts.map(function (o) { return o.p; }), n = P.length;
    if (n === 0) return null;
    if (n === 1) return 'un punto';
    if (n === 2) return 'un segmento';
    var L = P.map(function (p, i) { var q = P[(i + 1) % n]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
    var eq = L.every(function (l) { return Math.abs(l - L[0]) < 2e-3 * L[0]; });
    if (n === 3) return eq ? 'un triangolo equilatero' : 'un triangolo';
    if (n === 4) {
      var right = P.every(function (p, i) {
        var a = P[(i + n - 1) % n], b = P[(i + 1) % n];
        return Math.abs((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) < 1e-3;
      });
      return right ? (eq ? 'un quadrato' : 'un rettangolo') : (eq ? 'un rombo' : 'un quadrilatero');
    }
    if (n === 5) return 'un pentagono';
    if (n === 6) return eq ? 'un esagono regolare' : 'un esagono';
    return 'un poligono con ' + n + ' lati';
  }

  function polygon(ctx, pts, pr) {
    ctx.beginPath();
    pts.forEach(function (o, i) { var q = pr(o.p); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
  }
  function dots(ctx, st, pr, r) {
    if (!st.dots) return;
    st.pts.forEach(function (o) {
      var q = pr(o.p);
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 2 * Math.PI);
      ctx.fillStyle = o.k === null ? C.ink : C[G.AXES[o.k]];
      ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    });
  }

  function draw3d(st) {
    var f = G.fitCanvas(cv3), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / 5.6;
    function pr(p) { return G.project(cam, p, W, H, s); }

    var below = [], above = [];
    st.segs.forEach(function (sg) {
      var A = sg[0], B = sg[1], col = sg[2];
      if (A[2] >= 0 && B[2] >= 0) above.push([A, B, col]);
      else if (A[2] <= 0 && B[2] <= 0) below.push([A, B, col]);
      else {
        var M = G.lerp(A, B, A[2] / (A[2] - B[2]));
        if (A[2] > 0) { above.push([A, M, col]); below.push([M, B, col]); }
        else { below.push([A, M, col]); above.push([M, B, col]); }
      }
    });
    var lw = st.thin ? 1.1 : 3;
    function strokeAll(list, alpha, dash) {
      list.forEach(function (sg) { sg.d = pr(sg[0]).d + pr(sg[1]).d; });
      list.sort(function (a, b) { return b.d - a.d; });
      list.forEach(function (sg) { G.seg(ctx, pr(sg[0]), pr(sg[1]), sg[2], lw, alpha, dash); });
    }
    strokeAll(below, st.thin ? 0.25 : 0.45, st.thin ? null : [5, 5]);

    // Il foglio di Flatland.
    var R = 2.45, corners = [[-R, -R, 0], [R, -R, 0], [R, R, 0], [-R, R, 0]].map(pr);
    ctx.beginPath();
    corners.forEach(function (c, i) { if (i) ctx.lineTo(c.x, c.y); else ctx.moveTo(c.x, c.y); });
    ctx.closePath();
    ctx.fillStyle = G.hexA('#f3ecdc', 0.84);
    ctx.fill();
    ctx.strokeStyle = G.hexA(C.ink, 0.35); ctx.lineWidth = 1; ctx.stroke();
    ctx.save();
    ctx.strokeStyle = G.hexA(C.ink, 0.07);
    for (var g = -R + 0.7; g < R; g += 0.7) {
      var a = pr([g, -R, 0]), b = pr([g, R, 0]), c = pr([-R, g, 0]), d = pr([R, g, 0]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    ctx.restore();
    var lab = pr([-R + 0.15, -R + 0.15, 0]);
    ctx.font = 'italic 15px ' + G.serif();
    ctx.fillStyle = G.hexA(C.ink, 0.55);
    ctx.fillText('Flatland', lab.x + 4, lab.y - 6);

    if (st.pts.length > 1) {
      polygon(ctx, st.pts, pr);
      ctx.fillStyle = G.hexA(C.ink, 0.16); ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
    } else if (st.pts.length === 1 || (st.pts.length && !st.dots)) {
      var q = pr(st.pts[0].p);
      ctx.beginPath(); ctx.arc(q.x, q.y, 4.5, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
    }

    strokeAll(above, st.thin ? 0.75 : 1, null);
    dots(ctx, st, pr, 4.5);
  }

  // Vista dall'alto, orientata come la vista 3D.
  function draw2d(st) {
    var f = G.fitCanvas(cv2), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / 5.6;
    function pr(p) { var q = G.rot(p, 0, 1, cam.yaw); return { x: W / 2 + q[0] * s, y: H / 2 - q[1] * s }; }
    ctx.save();
    ctx.strokeStyle = G.hexA(C.ink, 0.07);
    for (var g = -3.5; g <= 3.5; g += 0.7) {
      var a = pr([g, -3.5]), b = pr([g, 3.5]), c = pr([-3.5, g]), d = pr([3.5, g]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.moveTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    ctx.restore();
    if (st.pts.length === 0) {
      ctx.fillStyle = G.hexA(C.ink, 0.45);
      ctx.font = 'italic 15px ' + G.serif();
      ctx.textAlign = 'center';
      ctx.fillText('nessuna traccia', W / 2, H / 2);
      return;
    }
    if (st.pts.length === 1) {
      var q = pr(st.pts[0].p);
      ctx.beginPath(); ctx.arc(q.x, q.y, 6, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
    } else {
      polygon(ctx, st.pts, pr);
      ctx.fillStyle = G.hexA(C.ink, 0.14); ctx.fill();
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    }
    dots(ctx, st, pr, 5);
  }

  var lastName;
  function draw() {
    var st = obj === 'sfera' ? sphereState() : cubeState();
    draw3d(st);
    draw2d(st);
    var who = obj === 'sfera' ? 'La Sfera' : 'Il cubo';
    var html = st.name ? 'Il Quadrato vede <b>' + st.name + '</b>'
      : who + ' non tocca Flatland: il Quadrato <b>non vede nulla</b>';
    if (html !== lastName) { lastName = html; readout.innerHTML = html; }
  }
  var request = G.redrawer(draw, [cv3, cv2]);

  G.orbit(cv3, cam, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-ori', function (v) { obj = v; request(); });
  // Nell'animazione della Sfera ci fermiamo un attimo quando tocca Flatland in un solo punto:
  // all'entrata (u = 0) e all'uscita (u = 1).
  function sliderAt(uu) { return (uu + 0.12) / 1.24 * 1000; }
  G.animator(slider, root.querySelector('.play'), 0.16, draw, null, function () {
    return obj === 'sfera' ? [[sliderAt(0), 900], [sliderAt(1), 1500]] : [];
  });
  request();
})();
