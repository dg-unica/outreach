/* Cosa vuol dire dimensione: N = R^D.
   Una figura di lato 1 riempita con copie di lato 1/R: servono R^D copie. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('dimensione');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=R]');
  var readout = root.querySelector('.readout');
  var D = 2;
  var cam = { yaw: -0.6, pitch: 0.5, dist: 10, minPitch: -1.35, maxPitch: 1.35 };

  // Reticolo n-dimensionale: tutte le linee della suddivisione in R parti.
  function lattice(n, R) {
    var segs = [], k, idx, others, m, total = Math.pow(R + 1, n - 1);
    for (k = 0; k < n; k++) {
      for (m = 0; m < total; m++) {
        var base = [], mm = m;
        for (idx = 0; idx < n; idx++) {
          if (idx === k) { base.push(0); continue; }
          base.push((mm % (R + 1)) / R * 2 - 1); mm = Math.floor(mm / (R + 1));
        }
        var a = base.slice(), b = base.slice();
        a[k] = -1; b[k] = 1;
        segs.push([a, b, k]);
      }
    }
    return segs;
  }

  function to3(p) { return [p[0] || 0, p[1] || 0, p[2] || 0]; }

  // Cubo: R^3 cubetti pieni, un po' staccati tra loro. Ogni faccia ha il colore
  // della direzione perpendicolare; gli spigoli il colore della loro direzione.
  var LIGHT = (function () { var L = [0.35, -0.55, 0.75], l = Math.sqrt(G.dot(L, L)); return L.map(function (x) { return x / l; }); })();
  function drawCubes(ctx, W, H, s, R) {
    var gap = R > 3 ? 0.14 : 0.11, h = (1 - gap) / R;
    // posizione della camera nel mondo (per capire quali facce si vedono)
    var cp = G.rot(G.rot([0, -cam.dist, 0], 1, 2, -cam.pitch), 0, 1, -cam.yaw);
    var cubes = [], i, j, k;
    for (i = 0; i < R; i++) for (j = 0; j < R; j++) for (k = 0; k < R; k++) {
      var c = [-1 + (2 * i + 1) / R, -1 + (2 * j + 1) / R, -1 + (2 * k + 1) / R];
      var dd = (c[0] - cp[0]) * (c[0] - cp[0]) + (c[1] - cp[1]) * (c[1] - cp[1]) + (c[2] - cp[2]) * (c[2] - cp[2]);
      cubes.push({ c: c, d: dd });
    }
    cubes.sort(function (a, b) { return b.d - a.d; });
    var fills = [0, 1, 2].map(function (ax) {
      var lam = Math.abs(LIGHT[ax]);
      return G.mix('#fbf8f1', C[G.AXES[ax]], 0.45, 0.74 + 0.3 * lam);
    });
    ctx.lineJoin = 'round';
    cubes.forEach(function (cb) {
      var c = cb.c;
      for (var ax = 0; ax < 3; ax++) for (var sg = -1; sg <= 1; sg += 2) {
        var fc = c.slice(); fc[ax] += sg * h;
        if ((cp[ax] - fc[ax]) * sg <= 0) continue; // faccia girata dall'altra parte
        var u = (ax + 1) % 3, v = (ax + 2) % 3, P = [];
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (e) {
          var q = fc.slice(); q[u] += e[0] * h; q[v] += e[1] * h;
          P.push(G.project(cam, q, W, H, s));
        });
        ctx.beginPath();
        ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(P[1].x, P[1].y); ctx.lineTo(P[2].x, P[2].y); ctx.lineTo(P[3].x, P[3].y);
        ctx.closePath();
        ctx.fillStyle = fills[ax]; ctx.fill();
        // spigoli: P0-P1 e P3-P2 lungo u, P1-P2 e P0-P3 lungo v
        ctx.lineWidth = R > 3 ? 1 : 1.4;
        ctx.strokeStyle = C[G.AXES[u]];
        ctx.beginPath(); ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(P[1].x, P[1].y);
        ctx.moveTo(P[3].x, P[3].y); ctx.lineTo(P[2].x, P[2].y); ctx.stroke();
        ctx.strokeStyle = C[G.AXES[v]];
        ctx.beginPath(); ctx.moveTo(P[1].x, P[1].y); ctx.lineTo(P[2].x, P[2].y);
        ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(P[3].x, P[3].y); ctx.stroke();
      }
    });
  }

  function draw() {
    var R = Math.round(+slider.value);
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / (D === 3 ? 3.8 : 3.0);
    var segs = D === 3 ? [] : lattice(D, R);
    if (D === 3) drawCubes(ctx, W, H, s, R);
    var items = segs.map(function (sg) {
      var A = G.project(cam, to3(sg[0]), W, H, s), B = G.project(cam, to3(sg[1]), W, H, s);
      var outer = sg[0].every(function (x, i) { return i === sg[2] || Math.abs(Math.abs(x) - 1) < 1e-9; });
      return { A: A, B: B, k: sg[2], d: A.d + B.d, outer: outer };
    });
    items.sort(function (a, b) { return b.d - a.d; });
    var many = segs.length > 150;
    items.forEach(function (it) {
      var w = it.outer ? 2.6 : (many ? 0.9 : 1.4);
      var alpha = it.outer ? 1 : (many ? 0.35 : 0.6);
      G.seg(ctx, it.A, it.B, C[G.AXES[it.k]], w, alpha, null);
    });
    if (D === 1) {
      for (var j = 0; j <= R; j++) {
        var q = G.project(cam, [-1 + 2 * j / R, 0, 0], W, H, s);
        ctx.beginPath(); ctx.arc(q.x, q.y, 5, 0, 2 * Math.PI);
        ctx.fillStyle = C.ink; ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      }
    }
    var N = Math.pow(R, D);
    var names = ['', 'segmento', 'quadrato', 'cubo'];
    var pieces = ['', 'segmenti', 'quadrati', 'cubetti'];
    readout.innerHTML = 'Un ' + names[D] + ' di lato 1 si riempie con <b>' + N + '</b> ' + pieces[D] +
      ' di lato 1/' + R + ' &nbsp;&middot;&nbsp; <span class="formula">N = R<sup>D</sup> = ' + R + '<sup>' + D + '</sup> = ' + N + '</span>';
  }
  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-d', function (v) { D = +v; request(); });
  request();
})();

/* Dimensioni con la virgola: insieme di Cantor, curva di Koch, triangolo di Sierpinski. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('frattali');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=liv]');
  var readout = root.querySelector('.readout');
  var kind = 'cantor';

  function sierp(ctx, a, b, c, n) {
    if (n === 0) {
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath();
      return;
    }
    var ab = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], bc = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], ca = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2];
    sierp(ctx, a, ab, ca, n - 1); sierp(ctx, ab, b, bc, n - 1); sierp(ctx, ca, bc, c, n - 1);
  }
  function koch(pts, a, b, n) {
    if (n === 0) { pts.push(b); return; }
    var dx = (b[0] - a[0]) / 3, dy = (b[1] - a[1]) / 3;
    var p1 = [a[0] + dx, a[1] + dy], p3 = [a[0] + 2 * dx, a[1] + 2 * dy];
    var c = Math.cos(-Math.PI / 3), s = Math.sin(-Math.PI / 3);
    var p2 = [p1[0] + dx * c - dy * s, p1[1] + dx * s + dy * c];
    koch(pts, a, p1, n - 1); koch(pts, p1, p2, n - 1); koch(pts, p2, p3, n - 1); koch(pts, p3, b, n - 1);
  }

  // breve spiegazione di che cosa si fa a ogni passo
  function descr(n, start, rule) {
    return '<span class="fr-descr">' + (n === 0
      ? 'Partiamo da ' + start + '. A ogni passo ' + rule + '. Sposta il cursore per costruire i passi.'
      : 'Passo ' + n + ': ' + rule + '.') + '</span>';
  }

  function draw() {
    var n = Math.round(+slider.value);
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    ctx.fillStyle = C.ink; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round';
    if (kind === 'sierpinski') {
      var side = Math.min(W * 0.86, (H * 0.86) / (Math.sqrt(3) / 2));
      var x0 = (W - side) / 2, y0 = H / 2 + side * Math.sqrt(3) / 4;
      ctx.beginPath();
      sierp(ctx, [x0, y0], [x0 + side, y0], [x0 + side / 2, y0 - side * Math.sqrt(3) / 2], n);
      ctx.fill();
      readout.innerHTML = descr(n, 'un <b>triangolo pieno</b>',
        'in ogni triangolo nero uniamo i punti medi dei lati e <b>togliamo il triangolo centrale</b>: ' +
        'restano 3 triangoli con il lato dimezzato') +
        'Ogni passo: <b>3</b> copie, ridotte di <b>1/2</b> &nbsp;&middot;&nbsp; ' +
        '<span class="formula">3 = 2<sup>D</sup> &rArr; D = log 3 / log 2 &asymp; 1,585</span>' +
        '<br><small>' + (n ? 'Al passo ' + n + ': ' + Math.pow(3, n) + ' triangoli di lato 1/' + Math.pow(2, n) : 'All\u2019inizio: 1 triangolo di lato 1') + '</small>';
    } else if (kind === 'cantor') {
      // Tutti i passi, uno sotto l'altro: da ogni segmento si toglie il terzo centrale.
      var Lc = W * 0.86, xc = (W - Lc) / 2, rows = 6;
      var gap = H * 0.86 / rows, th = Math.min(gap * 0.42, 16), yc = (H - gap * (n + 1)) / 2 + gap * 0.3;
      var segs = [[0, 1]];
      for (var k = 0; k <= n; k++) {
        segs.forEach(function (sg) {
          var x1 = xc + sg[0] * Lc, w = Math.max((sg[1] - sg[0]) * Lc, 1);
          ctx.fillRect(x1, yc + k * gap, w, th);
        });
        var next = [];
        segs.forEach(function (sg) { var t = (sg[1] - sg[0]) / 3; next.push([sg[0], sg[0] + t], [sg[1] - t, sg[1]]); });
        segs = next;
      }
      readout.innerHTML = descr(n, 'un <b>segmento</b>',
        'dividiamo ogni segmento in tre parti uguali e <b>togliamo quella centrale</b>: restano 2 pezzi lunghi 1/3. ' +
        'Ogni riga del disegno è un passo') +
        'Ogni passo: <b>2</b> copie, ridotte di <b>1/3</b> &nbsp;&middot;&nbsp; ' +
        '<span class="formula">2 = 3<sup>D</sup> &rArr; D = log 2 / log 3 &asymp; 0,631</span>' +
        '<br><small>' + (n ? 'Al passo ' + n + ': ' + Math.pow(2, n) + ' segmenti di lunghezza 1/' + Math.pow(3, n) : 'All\u2019inizio: 1 segmento di lunghezza 1') + '</small>';
    } else {
      var L = Math.min(W * 0.84, H * 1.5);
      var a = [(W - L) / 2, H * 0.68], b = [(W + L) / 2, H * 0.68];
      var pts = [a];
      koch(pts, a, b, n);
      ctx.beginPath();
      pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
      ctx.lineWidth = n > 4 ? 1.2 : 2;
      ctx.stroke();
      readout.innerHTML = descr(n, 'un <b>segmento</b>',
        'dividiamo ogni segmento in tre parti uguali e al posto di quella centrale mettiamo una <b>punta</b>: ' +
        'due lati di un triangolo equilatero. Da ogni segmento ne nascono 4, lunghi 1/3') +
        'Ogni passo: <b>4</b> copie, ridotte di <b>1/3</b> &nbsp;&middot;&nbsp; ' +
        '<span class="formula">4 = 3<sup>D</sup> &rArr; D = log 4 / log 3 &asymp; 1,262</span>' +
        '<br><small>' + (n ? 'Al passo ' + n + ': ' + Math.pow(4, n) + ' segmenti di lunghezza 1/' + Math.pow(3, n) : 'All\u2019inizio: 1 segmento di lunghezza 1') + '</small>';
    }
  }
  var request = G.redrawer(draw, [cv]);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-fr', function (v) {
    kind = v;
    slider.max = v === 'sierpinski' ? 8 : (v === 'koch' ? 6 : 5);
    slider.value = 0;   // cambiando frattale si riparte dall'inizio
    request();
  });
  request();
})();
