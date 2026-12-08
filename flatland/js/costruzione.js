/* Dal punto all'ipercubo: un D-cubo si ottiene trascinando un (D-1)-cubo
   in una direzione nuova. Ogni vertice, trascinato, traccia uno spigolo nuovo. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('costruzione');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=t]');
  var readout = root.querySelector('.readout');
  var table = root.querySelector('table');
  var D = 1;
  var cam = { yaw: -0.55, pitch: 0.4, dist: 11, minPitch: -1.35, maxPitch: 1.35 };
  var DW = 3.4;

  function binom(n, k) { var r = 1; for (var i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }
  // k = 0 vertici, 1 spigoli, 'f' facce: le parti di dimensione D - 1 che formano il bordo (2D)
  function count(d, k) {
    if (k === 'f') return d === 0 ? 0 : 2 * d;
    return k > d ? 0 : binom(d, k) * Math.pow(2, d - k);
  }

  // il numero con il nome dei pezzi: vertici = punti, spigoli = segmenti, facce = (D-1)-cubi
  var PIECES = [['punto', 'punti'], ['segmento', 'segmenti'], ['quadrato', 'quadrati'], ['cubo', 'cubi']];
  function label(d, k) {
    var n = count(d, k);
    if (n === 0) return '0';
    var dim = k === 'f' ? d - 1 : k;
    return n + ' ' + PIECES[dim][n === 1 ? 0 : 1];
  }

  function to3(p) {
    var q = [p[0] || 0, p[1] || 0, p[2] || 0];
    if (p.length === 4) { var k = DW / (DW - p[3]); q = q.map(function (x) { return x * k; }); }
    return q;
  }

  function draw() {
    var t = +slider.value / 100;
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / 6;
    var hc = G.hypercube(Math.max(D, 1));
    // l'ultima coordinata va da -1 a -1 + 2t: la copia viene trascinata
    var V = hc.V.map(function (v) {
      var p = v.slice();
      if (D >= 1) { var last = p.length - 1; p[last] = p[last] < 0 ? -1 : -1 + 2 * t; }
      // centra la figura man mano che si allunga
      if (D >= 1) p[p.length - 1] += 1 - t;
      return p;
    });
    if (D === 0) {
      var o = G.project(cam, [0, 0, 0], W, H, s);
      ctx.beginPath(); ctx.arc(o.x, o.y, 7, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
    } else {
      var S = V.map(function (p) { return G.project(cam, to3(p), W, H, s); });
      var edges = hc.E.slice().sort(function (a, b) { return (S[b[0]].d + S[b[1]].d) - (S[a[0]].d + S[a[1]].d); });
      edges.forEach(function (e) {
        var isNew = e[2] === D - 1;
        if (isNew && t < 0.005) return;
        G.seg(ctx, S[e[0]], S[e[1]], C[G.AXES[e[2]]], isNew ? 3.2 : 2.4, 1, null);
      });
      S.forEach(function (q, i) {
        var moved = V[i][D - 1] > -1 + 1e-9 + (1 - t);
        ctx.beginPath(); ctx.arc(q.x, q.y, moved ? 4.5 : 3.5, 0, 2 * Math.PI);
        ctx.fillStyle = C.ink; ctx.fill();
      });
    }
    var names = ['un punto', 'un segmento', 'un quadrato', 'un cubo', 'un ipercubo'];
    var src = ['', 'il punto', 'il segmento', 'il quadrato', 'il cubo'];
    readout.innerHTML = D === 0 ? 'Si parte da <b>un punto</b>: dimensione 0'
      : 'Trascinando ' + src[D] + ' nella direzione <b style="color:' + C[G.AXES[D - 1]] + '">' + G.AXES[D - 1] +
        '</b> si ottiene <b>' + names[D] + '</b>';

    // tabella: si rivelano le colonne fino alla dimensione raggiunta
    Array.prototype.forEach.call(table.querySelectorAll('td[data-d]'), function (td) {
      var d = +td.getAttribute('data-d'), k = td.getAttribute('data-k'); k = k === 'f' ? k : +k;
      var reached = d < D || (d === D && t > 0.98);
      td.textContent = reached ? label(d, k) : '?';
      td.classList.toggle('cur', d === D);
    });
    Array.prototype.forEach.call(table.querySelectorAll('th[data-d]'), function (th) {
      th.classList.toggle('cur', +th.getAttribute('data-d') === D);
    });
  }

  // costruisce la tabella dei conteggi
  var rows = ['vertici', 'spigoli', 'facce']; // le facce sono i quadrati
  var html = '<thead><tr><th></th>';
  var shapes = ['punto', 'segmento', 'quadrato', 'cubo', 'ipercubo'];
  for (var d = 0; d <= 4; d++) html += '<th data-d="' + d + '">' + d + '-cubo<small>' + shapes[d] + '</small></th>';
  html += '</tr></thead><tbody>';
  rows.forEach(function (r, k) {
    html += '<tr><th scope="row">' + r + '</th>';
    for (var d2 = 0; d2 <= 4; d2++) html += '<td data-d="' + d2 + '" data-k="' + (r === 'facce' ? 'f' : k) + '">?</td>';
    html += '</tr>';
  });
  table.innerHTML = html + '</tbody>';

  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-dim', function (v) { D = +v; slider.value = D === 0 ? 100 : 0; request(); });
  G.animator(slider, root.querySelector('.play'), 0.45, draw, ['▶ Trascina', '❚❚ Pausa']);
  request();
})();
