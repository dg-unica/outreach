/* Aprire un cubo e un ipercubo.
   Cubo [0,1]^n: la faccia x_{n-1} = 0 resta ferma; le facce x_i = 0/1 ruotano di 90 gradi
   attorno al bordo in comune (nel piano delle coordinate i e n-1); la faccia opposta
   x_{n-1} = 1 e' attaccata alla faccia x_{n-2} = 0 e ruota insieme a lei.
   Per n = 3 si ottiene la croce di 6 quadrati, per n = 4 la croce di 8 cubi (Dali').
   Colori: ogni faccia (n = 3) o cubo (n = 4) ha il colore della direzione perpendicolare a lei,
   cosi' durante l'apertura si riconosce da dove viene. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('sviluppi');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=open]');
  var readout = root.querySelector('.readout');
  var n = 3;
  var cam = { yaw: -0.6, pitch: 0.5, dist: 14, minPitch: -1.35, maxPitch: 1.35 };
  var DW = 4.2;

  function R(p, i, j, ci, cj, a) { // rotazione nel piano (i,j) attorno al punto (ci,cj)
    var q = p.slice(), x = p[i] - ci, y = p[j] - cj, c = Math.cos(a), s = Math.sin(a);
    q[i] = ci + c * x - s * y; q[j] = cj + s * x + c * y;
    return q;
  }

  // Le facce (celle) del cubo n-dimensionale con i loro spigoli e la trasformazione di apertura.
  function facets() {
    var last = n - 1, list = [];
    function edgesOf(i, b) {
      var E = [];
      for (var m = 0; m < (1 << n); m++) {
        if (((m >> i) & 1) !== b) continue;
        for (var k = 0; k < n; k++) {
          if (k === i) continue;
          var m2 = m | (1 << k);
          if (m2 === m) continue;
          var p = [], q = [];
          for (var c = 0; c < n; c++) { p.push((m >> c) & 1); q.push((m2 >> c) & 1); }
          E.push([p, q, k]);
        }
      }
      return E;
    }
    // I quadrati che formano la cella perpendicolare alla direzione i (per n = 3: la cella stessa).
    function squaresOf(i, b) {
      var others = [], Q = [], k, l;
      for (k = 0; k < n; k++) if (k !== i) others.push(k);
      for (var x = 0; x < others.length; x++) for (var y = x + 1; y < others.length; y++) {
        k = others[x]; l = others[y];
        var rest = others.filter(function (o) { return o !== k && o !== l; });
        for (var m = 0; m < (1 << rest.length); m++) {
          var base = [];
          for (var c = 0; c < n; c++) base.push(0);
          base[i] = b;
          rest.forEach(function (o, r) { base[o] = (m >> r) & 1; });
          Q.push([[0, 0], [1, 0], [1, 1], [0, 1]].map(function (uv) {
            var p = base.slice(); p[k] = uv[0]; p[l] = uv[1]; return p;
          }));
        }
      }
      return Q;
    }
    list.push({ E: edgesOf(last, 0), Q: squaresOf(last, 0), axis: last, T: function (p) { return p; } }); // la base resta ferma
    for (var i = 0; i < last; i++) {
      [0, 1].forEach(function (b) {
        var ii = i;
        list.push({
          E: edgesOf(ii, b), Q: squaresOf(ii, b), axis: ii,
          T: function (p, a) { return R(p, ii, last, b, 0, b ? -a : a); }
        });
      });
    }
    var j = n - 2;
    list.push({
      E: edgesOf(last, 1), Q: squaresOf(last, 1), axis: last,
      T: function (p, a) { return R(R(p, j, last, 0, 1, a), j, last, 0, 0, a); }
    });
    return list;
  }

  // Ombra del cubo su un piano orizzontale, con una luce lontana (come il sole) che arriva dall'alto.
  var Z0 = -1.25, LUCE = [0.22, 0.3, -1];
  function onGround(p) { var k = (Z0 - p[2]) / LUCE[2]; return [p[0] + k * LUCE[0], p[1] + k * LUCE[1], Z0]; }
  function drawShadow(ctx, W, H, s, a, place) {
    var cp = G.rot(G.rot([0, -cam.dist, 0], 1, 2, -cam.pitch), 0, 1, -cam.yaw); // camera nel mondo
    if (cp[2] < Z0) return; // visto da sotto il piano: niente ombra
    function pr(p) { return G.project(cam, p, W, H, s); }
    // il piano
    var X = 2.7, Y0 = -3.1, Y1 = 2.3;
    var G4 = [[-X, Y0, Z0], [X, Y0, Z0], [X, Y1, Z0], [-X, Y1, Z0]].map(pr);
    ctx.save();
    ctx.beginPath();
    G4.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
    ctx.fillStyle = '#ece5d6'; ctx.fill();
    ctx.strokeStyle = 'rgba(29,37,51,0.25)'; ctx.lineWidth = 1; ctx.stroke();
    // l'ombra: unione delle ombre delle facce (tutte con lo stesso verso, cosi' le sovrapposizioni non si scuriscono)
    ctx.beginPath();
    facets().forEach(function (F) {
      F.Q.forEach(function (sq) {
        var S = sq.map(function (p) { return pr(onGround(place(F.T(p, a)))); });
        var ar = 0;
        for (var i = 0; i < 4; i++) { var u = S[i], v = S[(i + 1) % 4]; ar += u.x * v.y - v.x * u.y; }
        if (ar < 0) S.reverse();
        S.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
        ctx.closePath();
      });
    });
    ctx.fillStyle = 'rgba(29,37,51,0.32)'; ctx.fill('nonzero');
    ctx.restore();
  }

  function draw() {
    var t = +slider.value / 100, a = t * Math.PI / 2;
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / (n === 3 ? 6.4 : 6.6);
    function place(p) {
      var q = p.slice();
      q[0] -= 0.5; q[1] -= n === 3 ? 0.5 * (1 - t) : 0.5;
      if (n === 4) { q[2] -= 0.5 * (1 - t); q[3] -= 0.5 * (1 - t); }
      if (n === 4) { var k = DW / (DW - q[3]); return [q[0] * k, q[1] * k, q[2] * k]; }
      return q;
    }
    // Cubo: sotto di lui un piano, su cui una luce dall'alto proietta la sua ombra.
    if (n === 3) drawShadow(ctx, W, H, s, a, place);

    // Facce piene e spigoli, ordinati insieme dal piu' lontano al piu' vicino (algoritmo del pittore).
    var items = [], L = [0.35, -0.55, 0.75], Ll = Math.hypot(L[0], L[1], L[2]);
    facets().forEach(function (F, fi) {
      var col = C[G.AXES[F.axis]];
      F.Q.forEach(function (sq) {
        var P3 = sq.map(function (p) { return place(F.T(p, a)); });
        var S = P3.map(function (p) { return G.project(cam, p, W, H, s); });
        var u = [P3[1][0] - P3[0][0], P3[1][1] - P3[0][1], P3[1][2] - P3[0][2]];
        var v = [P3[3][0] - P3[0][0], P3[3][1] - P3[0][1], P3[3][2] - P3[0][2]];
        var nr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        var lam = Math.abs(G.dot(nr, L)) / ((Math.hypot(nr[0], nr[1], nr[2]) || 1) * Ll);
        items.push({ face: true, S: S, d: (S[0].d + S[1].d + S[2].d + S[3].d) / 4,
          fill: G.mix('#fbf8f1', col, n === 3 ? 0.42 : 0.48, 0.72 + 0.33 * lam) });
      });
      F.E.forEach(function (e) {
        var A = G.project(cam, place(F.T(e[0], a)), W, H, s), B = G.project(cam, place(F.T(e[1], a)), W, H, s);
        // gli spigoli stanno un filo davanti alle facce a cui appartengono
        items.push({ A: A, B: B, k: e[2], d: (A.d + B.d) / 2 - 0.02, base: fi === 0 });
      });
    });
    items.sort(function (x, y) { return y.d - x.d; });
    // ipercubo: quasi trasparente da chiuso (si vedono i cubi interni), pieno quando si apre
    var faceAlpha = n === 3 ? 0.78 : 0.22 + 0.5 * Math.min(1, t / 0.6);
    items.forEach(function (it) {
      if (it.face) {
        ctx.save();
        ctx.globalAlpha = faceAlpha;
        ctx.beginPath();
        it.S.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.closePath();
        ctx.fillStyle = it.fill; ctx.fill();
        ctx.restore();
      } else {
        G.seg(ctx, it.A, it.B, C[G.AXES[it.k]], it.base ? 3 : 2.2, 1, null);
      }
    });
    if (n === 3) {
      readout.innerHTML = t > 0.99 ? 'Lo sviluppo del cubo: <b>6 quadrati</b> nel piano'
        : 'Il cubo si apre: le facce ruotano attorno ai loro spigoli';
    } else {
      readout.innerHTML = t > 0.99 ? 'Lo sviluppo dell’ipercubo: <b>8 cubi</b> nello spazio — la croce di Dalí'
        : 'L’ipercubo si apre: i cubi ruotano attorno alle loro facce, nella quarta direzione <small>(ne vediamo solo l’ombra nel nostro spazio)</small>';
    }
  }
  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-n', function (v) { n = +v; request(); });
  G.animator(slider, root.querySelector('.play'), 0.25, draw, ['▶ Apri', '❚❚ Pausa']);
  request();
})();
