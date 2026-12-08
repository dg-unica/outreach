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
  var light = 'lampada';   // 'lampada' (luce da un punto) o 'sole' (raggi paralleli)
  var ZL = 3.3;            // altezza della lampada sopra il cubo
  var ZOFF = 0.55;         // la scena del cubo e' abbassata un poco, per far posto alla lampada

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

  // Ombra del cubo su un piano orizzontale: con il sole (raggi paralleli, un po' inclinati)
  // o con una lampada sopra il cubo (raggi che partono da un punto).
  var Z0 = -0.7, LUCE = [0.22, 0.3, -1], LAMP = [0, 0, ZL];
  function onGround(p) {
    if (light === 'lampada') {
      var k = (LAMP[2] - Z0) / (LAMP[2] - p[2]);
      return [LAMP[0] + (p[0] - LAMP[0]) * k, LAMP[1] + (p[1] - LAMP[1]) * k, Z0];
    }
    var k2 = (Z0 - p[2]) / LUCE[2]; return [p[0] + k2 * LUCE[0], p[1] + k2 * LUCE[1], Z0];
  }
  function drawShadow(ctx, W, H, s, a, place, pr) {
    var cp = G.rot(G.rot([0, -cam.dist, 0], 1, 2, -cam.pitch), 0, 1, -cam.yaw); // camera nel mondo
    var below = cp[2] + ZOFF < Z0; // visto da sotto il piano: niente piano e niente ombra
    // il piano: abbastanza grande da contenere l'ombra del cubo chiuso e di quello aperto
    var X0 = 0, X1 = 0, Y0 = 0, Y1 = 0;
    [0, Math.PI / 2].forEach(function (aa) {
      facets().forEach(function (F) { F.Q.forEach(function (sq) { sq.forEach(function (p) {
        var g = onGround(place(F.T(p, aa)));
        X0 = Math.min(X0, g[0] - 0.45); X1 = Math.max(X1, g[0] + 0.45);
        Y0 = Math.min(Y0, g[1] - 0.45); Y1 = Math.max(Y1, g[1] + 0.45);
      }); }); });
    });
    if (!below) {
      var G4 = [[X0, Y0, Z0], [X1, Y0, Z0], [X1, Y1, Z0], [X0, Y1, Z0]].map(pr);
      ctx.save();
      ctx.beginPath();
      G4.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
      ctx.closePath();
      ctx.fillStyle = '#ece3cf'; ctx.fill();
      ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 1; ctx.stroke();
      ctx.clip();
      // una trama leggera, per far capire che e' un piano
      ctx.strokeStyle = 'rgba(29,37,51,0.06)';
      for (var gx = Math.ceil(X0); gx <= X1; gx++) { var p1 = pr([gx, Y0, Z0]), p2 = pr([gx, Y1, Z0]); ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke(); }
      for (var gy = Math.ceil(Y0); gy <= Y1; gy++) { var p3 = pr([X0, gy, Z0]), p4 = pr([X1, gy, Z0]); ctx.beginPath(); ctx.moveTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y); ctx.stroke(); }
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
      ctx.fillStyle = 'rgba(29,37,51,0.18)'; ctx.fill('nonzero');
      // gli spigoli dell'ombra, con il colore della loro direzione
      facets().forEach(function (F) {
        F.E.forEach(function (e) {
          G.seg(ctx, pr(onGround(place(F.T(e[0], a)))), pr(onGround(place(F.T(e[1], a)))), C[G.AXES[e[2]]], 1.6, 0.85, null);
        });
      });
      ctx.restore();
      // la scritta fuori dal ritaglio del piano, cosi' non viene tagliata
      var lab = pr([X1 - 0.25, Y0 + 0.45, Z0]);
      ctx.save();
      ctx.font = 'italic 13px ' + G.serif(); ctx.fillStyle = 'rgba(29,37,51,0.55)'; ctx.textAlign = 'right';
      ctx.fillText('Flatland', lab.x, lab.y);
      ctx.restore();
    }

    // i raggi di luce, dalla lampada (o dall'alto) fino all'ombra, passando per i vertici del cubo
    var seen = {};
    facets().forEach(function (F) { F.Q.forEach(function (sq) { sq.forEach(function (p) {
      var q = place(F.T(p, a)), key = q.map(function (x) { return x.toFixed(3); }).join(',');
      if (seen[key]) return; seen[key] = 1;
      var g = onGround(q);
      var from = light === 'lampada' ? LAMP : [g[0] - LUCE[0] * (ZL - Z0) / -LUCE[2], g[1] - LUCE[1] * (ZL - Z0) / -LUCE[2], ZL];
      G.seg(ctx, pr(from), pr(below ? q : g), '#d99a1e', 1, 0.2, [3, 4]);
    }); }); });
    if (light === 'lampada') {
      var L = pr(LAMP);
      var grd = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 22);
      grd.addColorStop(0, 'rgba(255,214,120,0.9)'); grd.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(L.x, L.y, 22, 0, 2 * Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(L.x, L.y, 5, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
    }
  }

  function draw() {
    var t = +slider.value / 100, a = t * Math.PI / 2;
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / (n === 3 ? 7.4 : 6.6);
    var zoff = n === 3 ? ZOFF : 0;
    function pr(p) { return G.project(cam, [p[0], p[1], p[2] - zoff], W, H, s); }
    function place(p) {
      var q = p.slice();
      q[0] -= 0.5; q[1] -= n === 3 ? 0.5 * (1 - t) : 0.5;
      if (n === 4) { q[2] -= 0.5 * (1 - t); q[3] -= 0.5 * (1 - t); }
      if (n === 4) { var k = light === 'lampada' ? DW / (DW - q[3]) : 1; return [q[0] * k, q[1] * k, q[2] * k]; }
      return q;
    }
    // Cubo: sotto di lui un piano, su cui una luce dall'alto proietta la sua ombra.
    if (n === 3) drawShadow(ctx, W, H, s, a, place, pr);

    // Facce piene e spigoli, ordinati insieme dal piu' lontano al piu' vicino (algoritmo del pittore).
    var items = [], L = [0.35, -0.55, 0.75], Ll = Math.hypot(L[0], L[1], L[2]);
    facets().forEach(function (F, fi) {
      var col = C[G.AXES[F.axis]];
      F.Q.forEach(function (sq) {
        var P3 = sq.map(function (p) { return place(F.T(p, a)); });
        var S = P3.map(pr);
        var u = [P3[1][0] - P3[0][0], P3[1][1] - P3[0][1], P3[1][2] - P3[0][2]];
        var v = [P3[3][0] - P3[0][0], P3[3][1] - P3[0][1], P3[3][2] - P3[0][2]];
        var nr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        var lam = Math.abs(G.dot(nr, L)) / ((Math.hypot(nr[0], nr[1], nr[2]) || 1) * Ll);
        items.push({ face: true, S: S, d: (S[0].d + S[1].d + S[2].d + S[3].d) / 4,
          fill: G.mix('#fbf8f1', col, n === 3 ? 0.42 : 0.48, 0.72 + 0.33 * lam) });
      });
      F.E.forEach(function (e) {
        var A = pr(place(F.T(e[0], a))), B = pr(place(F.T(e[1], a)));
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
  G.segmented(root, 'data-luce', function (v) { light = v; request(); });
  G.animator(slider, root.querySelector('.play'), 0.25, draw, ['▶ Apri', '❚❚ Pausa']);
  request();
})();
