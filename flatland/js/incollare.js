/* Basta il piano? Basta lo spazio?
   - Cilindro: una striscia di gomma piegata a ferro di cavallo si incolla nel piano.
   - Moebius: alla fine le frecce sono opposte; un'estremita' va ribaltata ruotandola
     nella terza dimensione. Restando nel piano, il nastro si schiaccia e attraversa se stesso.
   - Toro: tubo + piegatura: si incolla nello spazio.
   - Klein: alla fine le frecce sulle circonferenze sono opposte; la circonferenza va ribaltata
     ruotandola nella quarta dimensione. Restando nello spazio, il tubo si schiaccia e attraversa se stesso.
   Il ribaltamento e' sempre una rotazione di 180 gradi in un piano che contiene la direzione "in piu'":
   l'autointersezione e' la sua ombra nella dimensione piu' bassa.
   - Moebius "con autointersezione": un braccio della striscia si allarga; l'altro si arrotola, entra nella
     parte allargata e si incolla al lato da dentro.
   - Klein "con autointersezione": lo stesso movimento per un tubo costruito intorno alla striscia;
     la sovrapposizione nel piano diventa il tubo che attraversa la propria parete. Il nastro si sovrappone a se stesso nel piano. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('incollare');
  if (!root) return;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=t]');
  var readout = root.querySelector('.readout');
  var status = root.querySelector('.status');
  var extraBox = root.querySelector('.extra');
  var extraBtns = root.querySelectorAll('[data-extra]');

  var kind = 'cilindro';   // cilindro | moebius | toro | klein
  var extra = false;       // usa la dimensione in piu'
  var mode = 'no';         // no | si | tasca (solo Moebius)
  var FRONT = '#efe4cc', BACK = '#8d97a6', DARK = '#5b6475';
  var L = 7.6, WS = 1.3, WT = 4.2;
  var camPlane = { yaw: 0, pitch: 1.5, dist: 30, minPitch: -1.55, maxPitch: 1.55 };
  var camSpace = { yaw: Math.PI - 0.55, pitch: 0.5, dist: 14, minPitch: -1.4, maxPitch: 1.4 };
  var camTube = { yaw: 0.25, pitch: 1.05, dist: 30, minPitch: -1.55, maxPitch: 1.55 };
  var cam = camPlane;

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function sinc(x) { return Math.abs(x) < 1e-6 ? 1 : Math.sin(x) / x; }

  // Fasi della costruzione a partire dal cursore.
  function phases() {
    var t = +slider.value / 100;
    if (kind === 'cilindro') return { bend: smooth(t), roll: 0, flip: 0 };
    // Moebius "resta nel piano": nessun ribaltamento, le estremita' restano con le frecce opposte.
    if (kind === 'moebius') return { bend: smooth(t / 0.6), roll: 0, flip: mode === 'no' ? 0 : smooth((t - 0.6) / 0.4) };
    if (kind === 'toro') return { roll: smooth(t / 0.5), bend: smooth((t - 0.5) / 0.5), flip: 0 };
    // Klein "resta nello spazio": le due circonferenze si avvicinano, provano a chiudersi
    // (si avvicinano fin quasi a toccarsi e tornano indietro) ma le frecce restano opposte: niente ribaltamento.
    if (mode === 'no') {
      var tr = clamp01((t - 0.7) / 0.3);
      return { roll: smooth(t / 0.35), bend: 0.9 * smooth((t - 0.35) / 0.35) + 0.085 * Math.sin(Math.PI * tr), flip: 0, attempt: t >= 0.7 };
    }
    return { roll: smooth(t / 0.35), bend: smooth((t - 0.35) / 0.35), flip: smooth((t - 0.7) / 0.3) };
  }

  // Linea centrale piegata ad arco nel piano xy (b = 0 dritta, b = 1 cerchio chiuso).
  function bend(s, b) {
    if (b < 1e-4) return { c: [L * (s - 0.5), 0, 0], n: [0, -1, 0] };
    var R = L / (2 * Math.PI * b), ph = 2 * Math.PI * b * (s - 0.5);
    var cy = R * (1 - sinc(Math.PI * b));
    return { c: [R * Math.sin(ph), R * (1 - Math.cos(ph)) - cy, 0], n: [Math.sin(ph), -Math.cos(ph), 0] };
  }
  // Il ribaltamento riguarda solo l'ultimo tratto della striscia / del tubo.
  function psi(s, f, s0) { s0 = s0 || 0.7; return Math.PI * f * smooth((s - s0) / (1 - s0)); }

  // Striscia nel piano. v in [0,1] attraversa la striscia.
  // Componente della larghezza: cos(psi) nel piano, sin(psi) nella terza dimensione.
  function stripPoint(s, v, ph) {
    var B = bend(s, ph.bend), a = psi(s, ph.flip), off = WS * (v - 0.5);
    var inPlane = off * Math.cos(a), up = extra ? off * Math.sin(a) : 0;
    return [B.c[0] + inPlane * B.n[0], B.c[1] + inPlane * B.n[1], up];
  }

  // Tubo nello spazio. Restituisce [x, y, z] e w (quarta coordinata).
  function tubePoint(s, v, ph) {
    var on, oz;
    if (ph.roll < 1e-4) { oz = WT * (v - 0.5); on = 0; }
    else {
      var r = WT / (2 * Math.PI * ph.roll), al = 2 * Math.PI * ph.roll * (v - 0.5);
      oz = r * Math.sin(al);
      on = r * (1 - Math.cos(al)) - r * (1 - sinc(Math.PI * ph.roll));
    }
    var a = psi(s, ph.flip, 0.5);
    var w = on * Math.sin(a);
    on = on * Math.cos(a);
    var B = bend(s, ph.bend);
    return { p: [B.c[0] - on * B.n[0], B.c[1] - on * B.n[1], oz], w: w };
  }

  // ---------- Moebius nel piano "con autointersezione" (dallo schizzo) ----------
  // Fotogrammi chiave della linea centrale: [x, y, larghezza] in pixel dello schizzo (y verso il basso).
  // Il braccio sinistro (s = 0) resta fermo e si allarga; il braccio destro (s = 1) si arrotola
  // verso l'interno, attraversa il bordo, entra nella parte allargata e risale fino al lato da dentro.
  var KEYS = [
    { d: [0, 0], p: [[57, 150, 53], [121, 150, 53], [185, 150, 53], [249, 150, 53], [313, 150, 53]] },
    { d: [0, 0], p: [[131, 70, 53], [131, 95, 53], [131, 115, 53], [138, 142, 53], [158, 162, 53], [185, 169, 53], [212, 162, 53], [232, 142, 53], [239, 115, 53], [239, 95, 53], [239, 66, 53]] },
    { d: [14, 170], p: [[145, 240, 80], [134, 300, 64], [143, 360, 56], [152, 422, 50], [172, 443, 50], [200, 450, 50], [228, 443, 50], [248, 422, 50], [255, 395, 50], [252, 352, 50], [222, 322, 50]] },
    { d: [46, 445], p: [[177, 515, 125], [175, 600, 95], [182, 670, 75], [210, 722, 58], [255, 748, 52], [300, 752, 50], [326, 745, 50], [345, 726, 50], [352, 700, 50], [345, 674, 50], [326, 655, 50], [300, 648, 50], [268, 648, 52], [246, 652, 56]] },
    { d: [79, 840], p: [[210, 910, 160], [210, 1015, 135], [222, 1140, 95], [300, 1216, 50], [420, 1180, 55],
                        [410, 1095, 50], [340, 1078, 48], [285, 1068, 55], [252, 1048, 70], [232, 1022, 88]] },
    { d: [79, 840], p: [[210, 910, 160], [210, 1015, 135], [222, 1140, 95], [300, 1216, 50], [420, 1180, 55],
                        [410, 1095, 50], [340, 1078, 48], [262, 1062, 70], [225, 1005, 125], [210, 958, 155], [210, 910, 160]] }
  ];
  var NS = 360, PX = 40;   // campioni lungo la striscia; pixel dello schizzo per unita'
  // Lisciatura: ogni punto si avvicina alla media dei vicini (gli estremi restano fermi).
  // (Calcolo sul posto, senza copie: stesso risultato, molto piu' veloce.)
  function relax(arr, comps, passes, keep) {
    var n = arr.length;
    for (var m = 0; m < comps.length; m++) {
      var c = comps[m];
      for (var it = 0; it < passes; it++) {
        var left = arr[keep - 1][c];
        for (var i = keep; i < n - keep; i++) {
          var cur = arr[i][c];
          arr[i][c] = 0.25 * left + 0.5 * cur + 0.25 * arr[i + 1][c];
          left = cur;
        }
      }
    }
  }
  var FRAMES = KEYS.map(function (K) {
    var P = K.p.map(function (q) { return [(q[0] - K.d[0]) / PX, -(q[1] - K.d[1]) / PX, q[2] / PX]; });
    var dense = [], n = P.length, i, k;
    function at(j) { return P[Math.max(0, Math.min(n - 1, j))]; }
    for (i = 0; i < n - 1; i++) {                 // spline di Catmull-Rom (anche per la larghezza)
      var p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      for (k = 0; k < 60; k++) {
        var u = k / 60, u2 = u * u, u3 = u2 * u, q = [];
        for (var c = 0; c < 3; c++)
          q.push(0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u2 +
                        (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * u3));
        dense.push(q);
      }
    }
    dense.push(P[n - 1].slice());
    var cum = [0];
    for (i = 1; i < dense.length; i++) cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]));
    var tot = cum[cum.length - 1], out = [], j = 0;
    for (i = 0; i <= NS; i++) {                   // ricampiona a passo costante (gomma tesa in modo uniforme)
      var l = tot * i / NS;
      while (j < cum.length - 2 && cum[j + 1] < l) j++;
      var f = (l - cum[j]) / ((cum[j + 1] - cum[j]) || 1), A = dense[j], B = dense[j + 1];
      out.push([A[0] + f * (B[0] - A[0]), A[1] + f * (B[1] - A[1]), A[2] + f * (B[2] - A[2])]);
    }
    relax(out, [0, 1], 160, 2);                   // linea centrale senza spigoli
    relax(out, [2], 60, 1);                       // larghezza che varia dolcemente
    return out;
  });

  // La forma dipende solo dal cursore: la calcolo per QN + 1 posizioni (una volta sola, anche in sottofondo)
  // e a ogni fotogramma fondo le due piu' vicine.
  var QN = 200, STATES = [];
  function stateAt(q) { return STATES[q] || (STATES[q] = computeState(q / QN)); }
  function prewarm() {
    var q = 0;
    (function chunk() {
      var t0 = Date.now();
      while (q <= QN && Date.now() - t0 < 12) stateAt(q++);
      if (q <= QN) setTimeout(chunk, 0);
    })();
  }
  var stateCache = null;
  function tascaState() {
    var t = +slider.value / 100;
    if (stateCache && stateCache.t === t) return stateCache;
    var x = t * QN, q0 = Math.min(QN - 1, Math.floor(x)), f = x - q0, A = stateAt(q0), B = stateAt(q0 + 1);
    function mixArr(P, Q) {
      return P.map(function (p, i) { var r = Q[i]; return [p[0] + f * (r[0] - p[0]), p[1] + f * (r[1] - p[1])]; });
    }
    stateCache = { t: t, e0: mixArr(A.e0, B.e0), e1: mixArr(A.e1, B.e1),
      bb: A.bb.map(function (v, i) { return v + f * (B.bb[i] - v); }) };
    return stateCache;
  }
  function computeState(t) {
    // tempo continuo: nessuna sosta sui fotogrammi chiave, partenza e arrivo dolci
    var u = (0.5 - 0.5 * Math.cos(Math.PI * t)) * (FRAMES.length - 1);
    var k = Math.min(FRAMES.length - 2, Math.floor(u)), f = u - k, F = FRAMES.length - 1;
    var A0 = FRAMES[Math.max(0, k - 1)], A1 = FRAMES[k], A2 = FRAMES[k + 1], A3 = FRAMES[Math.min(F, k + 2)];
    var f2 = f * f, f3 = f2 * f, c = [], i, m;
    for (i = 0; i <= NS; i++) {                   // Catmull-Rom nel tempo: velocita' continua
      var q = [];
      for (m = 0; m < 3; m++)
        q.push(0.5 * (2 * A1[i][m] + (-A0[i][m] + A2[i][m]) * f + (2 * A0[i][m] - 5 * A1[i][m] + 4 * A2[i][m] - A3[i][m]) * f2 +
                      (-A0[i][m] + 3 * A1[i][m] - 3 * A2[i][m] + A3[i][m]) * f3));
      c.push(q);
    }
    relax(c, [0, 1], 60, 2);                      // anche le forme intermedie restano lisce
    // normale = tangente (presa su un tratto un po' piu' lungo) ruotata di -90 gradi
    var nrm = c.map(function (q, i) {
      var a = c[Math.max(0, i - 2)], b = c[Math.min(NS, i + 2)];
      var tx = b[0] - a[0], ty = b[1] - a[1], tl = Math.hypot(tx, ty) || 1;
      return [ty / tl, -tx / tl];
    });
    // dove la striscia curva troppo, il bordo interno farebbe una punta: restringo un poco la larghezza
    var ds = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) || 1e-6, lim = [];
    for (i = 0; i <= NS; i++) {
      var ia = Math.max(0, i - 2), ib = Math.min(NS, i + 2), na = nrm[ia], nb = nrm[ib];
      var kap = Math.abs(na[0] * nb[1] - na[1] * nb[0]) / ((ib - ia) * ds);
      lim.push(kap > 1e-6 ? 1.3 / kap : 1e9);
    }
    for (var it = 0; it < 12; it++) {             // larghezza liscia ma sempre entro il limite
      for (i = 0; i <= NS; i++) c[i][2] = Math.min(c[i][2], lim[i]);
      if (it < 11) relax(c, [2], 1, 1);
    }
    // i due bordi della striscia, lisciati direttamente (niente punte ne' ondulazioni)
    var e0 = [], e1 = [];
    for (i = 0; i <= NS; i++) {
      var h = c[i][2] / 2;
      e0.push([c[i][0] - h * nrm[i][0], c[i][1] - h * nrm[i][1]]);
      e1.push([c[i][0] + h * nrm[i][0], c[i][1] + h * nrm[i][1]]);
    }
    relax(e0, [0, 1], 110, 1);
    relax(e1, [0, 1], 110, 1);
    var bb = [1e9, 1e9, -1e9, -1e9];
    e0.concat(e1).forEach(function (q) {
      bb[0] = Math.min(bb[0], q[0]); bb[1] = Math.min(bb[1], q[1]);
      bb[2] = Math.max(bb[2], q[0]); bb[3] = Math.max(bb[3], q[1]);
    });
    return { t: t, e0: e0, e1: e1, bb: bb };
  }

  function drawTasca(ctx, W, H) {
    var st = tascaState();
    var bw = st.bb[2] - st.bb[0], bh = st.bb[3] - st.bb[1];
    var cx = (st.bb[0] + st.bb[2]) / 2, cy = (st.bb[1] + st.bb[3]) / 2;
    var sc = Math.min(W / (bw + 1.2), H / (bh + 1.2));
    var NV = 4, CH = 15, i, j;
    // proietto una sola volta tutti i punti della griglia
    var GR = [];
    for (i = 0; i <= NS; i++) {
      var a0 = st.e0[i], b0 = st.e1[i], row = [];
      for (j = 0; j <= NV; j++) {
        var v = j / NV;
        row.push(G.project(cam, [a0[0] + v * (b0[0] - a0[0]) - cx, a0[1] + v * (b0[1] - a0[1]) - cy, 0], W, H, sc));
      }
      GR.push(row);
    }
    function P(i, v) {
      if (v === 0) return GR[i][0];
      if (v === 1) return GR[i][NV];
      var a = st.e0[i], b = st.e1[i];
      return G.project(cam, [a[0] + v * (b[0] - a[0]) - cx, a[1] + v * (b[1] - a[1]) - cy, 0], W, H, sc);
    }
    var fillCol = G.mix(FRONT, FRONT, 0, 1), dash0 = 0;
    // Disegno a pezzi, nell'ordine della striscia: i pezzi successivi stanno sopra a quelli precedenti
    // (cosi' l'estremita' che entra nella parte allargata le passa sopra). Ogni pezzo e' un solo tracciato.
    for (var c0 = 0; c0 < NS; c0 += CH) {
      var c1 = Math.min(NS, c0 + CH), q;
      ctx.beginPath();
      for (i = c0; i < c1; i++) {
        q = [GR[i][0], GR[i][NV], GR[i + 1][NV], GR[i + 1][0]];
        ctx.moveTo(q[0].x, q[0].y); ctx.lineTo(q[1].x, q[1].y); ctx.lineTo(q[2].x, q[2].y); ctx.lineTo(q[3].x, q[3].y); ctx.closePath();
      }
      ctx.fillStyle = fillCol; ctx.fill();
      ctx.strokeStyle = fillCol; ctx.lineWidth = 0.8; ctx.stroke();   // chiude le fessure tra i quadrilateri
      ctx.beginPath();                                                  // griglia leggera
      for (i = c0; i <= c1; i++) { ctx.moveTo(GR[i][0].x, GR[i][0].y); ctx.lineTo(GR[i][NV].x, GR[i][NV].y); }
      for (j = 1; j < NV; j++) {
        ctx.moveTo(GR[c0][j].x, GR[c0][j].y);
        for (i = c0 + 1; i <= c1; i++) ctx.lineTo(GR[i][j].x, GR[i][j].y);
      }
      ctx.strokeStyle = 'rgba(29,37,51,0.06)'; ctx.lineWidth = 0.6; ctx.stroke();
      var e0 = [], e1 = [];
      for (i = c0; i <= c1; i++) { e0.push(GR[i][0]); e1.push(GR[i][NV]); }
      polyline(ctx, e0, 2, 0.9, null);
      ctx.save(); ctx.lineDashOffset = dash0; polyline(ctx, e1, 2, 0.9, [6, 5]); ctx.restore();
      for (i = 1; i < e1.length; i++) dash0 -= Math.hypot(e1[i].x - e1[i - 1].x, e1[i].y - e1[i - 1].y);
      if (c0 === 0) arrowAt(0, 1);
    }
    // i bordi coperti restano visibili "in trasparenza"
    var ghost = smooth((st.t - 0.6) / 0.1);
    if (ghost > 0) {
      var g0 = [], g1 = [];
      for (i = 0; i <= NS; i++) { g0.push(P(i, 0)); g1.push(P(i, 1)); }
      polyline(ctx, g0, 1.3, 0.3 * ghost, null);
      polyline(ctx, g1, 1.3, 0.3 * ghost, [6, 5]);
    }
    arrowAt(NS, -1);
    function arrowAt(i, sign) {
      var A = P(i, 0.12), B = P(i, 0.88);
      polyline(ctx, [A, B], 3, 1, null);
      ctx.fillStyle = C.ink;
      if (sign > 0) chevron(ctx, A, B, 8); else chevron(ctx, B, A, 8);
    }
    explainTasca(st.t);
  }

  // ---------- Klein nello spazio "con autointersezione" ----------
  // E' la stessa costruzione del Moebius con autointersezione, una dimensione piu' su: intorno alla striscia
  // costruisco un tubo, con le circonferenze nel piano (normale alla striscia, asse z).
  // Dove la striscia si sovrapponeva nel piano, il tubo attraversa la propria parete nello spazio.
  function drawKleinTasca(ctx, W, H) {
    var st = tascaState();
    var bw = st.bb[2] - st.bb[0], bh = st.bb[3] - st.bb[1];
    var cx = (st.bb[0] + st.bb[2]) / 2, cy = (st.bb[1] + st.bb[3]) / 2;
    var sc = Math.min(W / (bw + 1.6), H / (bh + 2.2));
    var NT = 24, STEP_S = 5, I = [], i, j;
    for (i = 0; i < NS; i += STEP_S) I.push(i);
    I.push(NS);
    // l'arco in alto e le estremita' in basso, come nel disegno: ribalto la y
    function TP(i, th) {
      var a = st.e0[i], b = st.e1[i];
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = (b[0] - a[0]) / 2, dy = (b[1] - a[1]) / 2;
      var r = Math.hypot(dx, dy) || 1e-6, c = Math.cos(th), s = Math.sin(th);
      return [mx + c * dx - cx, -(my + c * dy - cy), r * s];
    }
    // Pittore fatto a mano: ogni vertice proiettato una volta, colori riutilizzati.
    var NK = I.length, V = [], S = [], k;
    for (k = 0; k < NK; k++) {
      var vr = [], sr = [];
      for (j = 0; j < NT; j++) { var p3 = TP(I[k], 2 * Math.PI * j / NT); vr.push(p3); sr.push(G.project(cam, p3, W, H, sc)); }
      V.push(vr); S.push(sr);
    }
    var Lx = 0.35, Ly = -0.55, Lz = 0.75, Ll = Math.hypot(Lx, Ly, Lz); Lx /= Ll; Ly /= Ll; Lz /= Ll;
    var cyw = Math.cos(cam.yaw), syw = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var items = [];
    for (k = 0; k < NK - 1; k++) for (j = 0; j < NT; j++) {
      var j1 = (j + 1) % NT, A = V[k][j], B = V[k][j1], D = V[k + 1][j];
      var ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = D[0] - A[0], wy = D[1] - A[1], wz = D[2] - A[2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      var ny1 = syw * nx + cyw * ny;                       // stessa rotazione della vista di Geo.project
      var front = cp * ny1 - sp * nz < 0;
      var lam = Math.abs(nx * Lx + ny * Ly + nz * Lz);
      var d = S[k][j].d + S[k][j1].d + S[k + 1][j1].d + S[k + 1][j].d;
      items.push([d, k, j, j1, front, lam]);
    }
    items.sort(function (x, y) { return y[0] - x[0]; });
    var colCache = {};
    items.forEach(function (it) {
      var lv = Math.round((0.55 + 0.45 * it[5]) * 40), key = (it[4] ? 'f' : 'b') + lv;
      var col = colCache[key] || (colCache[key] = G.mix(it[4] ? FRONT : BACK, FRONT, 0, lv / 40).replace('rgb(', 'rgba(').replace(')', ',0.6)'));
      var a1 = S[it[1]][it[2]], b1 = S[it[1]][it[3]], c1 = S[it[1] + 1][it[3]], d1 = S[it[1] + 1][it[2]];
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(c1.x, c1.y); ctx.lineTo(d1.x, d1.y); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
    });
    function pr(p) { return G.project(cam, p, W, H, sc); }
    // le due circonferenze di bordo, con la freccia nel punto piu' vicino a chi guarda
    [[0, 1], [NS, -1]].forEach(function (e) {
      var pts = [], best = 0, bd = 1e9, M = 64, m;
      for (m = 0; m <= M; m++) {
        var q = pr(TP(e[0], 2 * Math.PI * m / M));
        pts.push(q);
        if (m < M && q.d < bd) { bd = q.d; best = m; }
      }
      polyline(ctx, pts, 2.4, 1, null);
      var A = pts[best], B = pts[best + 1];
      if (e[1] < 0) { var tmp = A; A = B; B = tmp; }
      ctx.fillStyle = C.ink;
      chevron(ctx, A, B, 9);
    });
    explainKleinTasca(st.t);
  }

  function explainKleinTasca(t) {
    var msg, st = '';
    if (t < 0.2) msg = 'Partiamo dal tubo e pieghiamolo ad <b>arco</b>';
    else if (t < 0.201) msg = 'Le frecce sulle circonferenze sono <b>opposte</b>: così non si possono incollare';
    else if (t < 0.6) msg = 'Un’estremità del tubo si <b>allarga</b>, l’altra si incurva…';
    else if (t < 0.8) msg = '…<b>attraversa la parete</b> del tubo ed entra nella parte allargata…';
    else if (t < 0.999) msg = '…e arriva alla circonferenza dell’altra estremità, <b>da dentro</b>';
    else msg = 'Le frecce combaciano: è la <b>bottiglia di Klein</b>! Nello spazio però il tubo ' +
      '<b>attraversa se stesso</b>. È la stessa costruzione del nastro di Möbius con autointersezione, una dimensione più su';
    if (t >= 0.2) st = t >= 0.999 ? 'frecce: ✔ combaciano' : 'frecce: ✘ opposte';
    readout.innerHTML = msg;
    status.textContent = st;
    status.classList.toggle('ok', st.indexOf('✔') >= 0);
    status.classList.toggle('ko', st.indexOf('✘') >= 0);
  }

  function explainTasca(t) {
    var msg, st = '';
    if (t < 0.2) msg = 'Pieghiamo la striscia a <b>ferro di cavallo</b>, restando nel piano';
    else if (t < 0.201) msg = 'Le frecce sono <b>opposte</b>: così non si possono incollare';
    else if (t < 0.6) msg = 'Un braccio si <b>allarga</b>, l’altro si <b>arrotola</b> verso l’interno…';
    else if (t < 0.8) msg = '…passa sopra il bordo ed <b>entra nella parte allargata</b>…';
    else if (t < 0.999) msg = '…e risale fino al lato dell’altra estremità, <b>da dentro</b>';
    else msg = 'Le frecce combaciano: è il nastro di Möbius! Nel piano però il nastro ' +
      '<b>si sovrappone a se stesso</b>, e lungo il lato incollato c’è una piega';
    if (t >= 0.2) st = t >= 0.999 ? 'frecce: ✔ combaciano' : 'frecce: ✘ opposte';
    readout.innerHTML = msg;
    status.textContent = st;
    status.classList.toggle('ok', st.indexOf('✔') >= 0);
    status.classList.toggle('ko', st.indexOf('✘') >= 0);
  }

  function chevron(ctx, P, Q, size) {
    var ang = Math.atan2(Q.y - P.y, Q.x - P.x), mx = (P.x + Q.x) / 2, my = (P.y + Q.y) / 2;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(ang) * size, my + Math.sin(ang) * size);
    ctx.lineTo(mx + Math.cos(ang + 2.5) * size * 1.25, my + Math.sin(ang + 2.5) * size * 1.25);
    ctx.lineTo(mx + Math.cos(ang - 2.5) * size * 1.25, my + Math.sin(ang - 2.5) * size * 1.25);
    ctx.closePath();
    ctx.fill();
  }

  function polyline(ctx, pts, width, alpha, dash) {
    ctx.save();
    ctx.globalAlpha = alpha; ctx.strokeStyle = C.ink; ctx.lineWidth = width; ctx.lineJoin = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    pts.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    if (kind === 'moebius' && mode === 'tasca') { drawTasca(ctx, W, H); return; }
    if (kind === 'klein' && mode === 'tasca') { drawKleinTasca(ctx, W, H); return; }
    var ph = phases();
    var planar = kind === 'cilindro' || kind === 'moebius';
    var s = Math.min(W, H) / (planar ? 5.4 : 5.0);
    function pr(p) { return G.project(cam, p, W, H, s); }
    var quads = [], i, j, NU = planar ? 90 : 64, NV = planar ? 5 : 24;
    var flipSign = kind === 'moebius' || kind === 'klein' ? -1 : 1;

    if (planar) {
      for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) {
        quads.push({
          P: [stripPoint(i / NU, j / NV, ph), stripPoint(i / NU, (j + 1) / NV, ph),
              stripPoint((i + 1) / NU, (j + 1) / NV, ph), stripPoint((i + 1) / NU, j / NV, ph)],
          fill: function (light, front) { return G.mix(front ? FRONT : BACK, FRONT, 0, light); },
          stroke: 'rgba(29,37,51,0.06)'
        });
      }
    } else {
      for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) {
        var A = tubePoint(i / NU, j / NV, ph), B = tubePoint((i + 1) / NU, j / NV, ph),
            Cc = tubePoint((i + 1) / NU, (j + 1) / NV, ph), D = tubePoint(i / NU, (j + 1) / NV, ph);
        (function (wq) {
          quads.push({
            P: [A.p, B.p, Cc.p, D.p],
            fill: function (light, front) {
              if (kind === 'klein' && extra && Math.abs(wq) > 1e-3) {
                var k = Math.min(1, Math.abs(wq) / 0.6);
                return G.mix(FRONT, wq > 0 ? C.w : DARK, k, light); 
              }
              return G.mix(FRONT, FRONT, 0, light);
            },
            stroke: 'rgba(29,37,51,0.07)',
            cull: ph.roll > 0.999 && !(kind === 'klein' && ph.flip > 0.001)
          });
        })((A.w + B.w + Cc.w + D.w) / 4);
      }
    }
    // se il foglio (ancora piatto) non entra nella finestra, si rimpicciolisce tutto quanto basta
    var ex = 0, ey = 0;
    quads.forEach(function (qd) { qd.P.forEach(function (p) {
      var o = pr(p); ex = Math.max(ex, Math.abs(o.x - W / 2)); ey = Math.max(ey, Math.abs(o.y - H / 2));
    }); });
    var fit = Math.min(1, 0.46 * W / (ex || 1), 0.44 * H / (ey || 1));
    s *= fit;
    G.drawMesh(ctx, cam, quads, W, H, s, planar ? [0.2, -0.3, 0.93] : null);

    // Bordi e frecce
    var M = 120, k;
    if (planar) {
      var e0 = [], e1 = [];
      for (k = 0; k <= M; k++) { e0.push(pr(stripPoint(k / M, 0, ph))); e1.push(pr(stripPoint(k / M, 1, ph))); }
      polyline(ctx, e0, 2, 0.9, null);
      polyline(ctx, e1, 2, 0.9, [6, 5]);
      ctx.fillStyle = C.ink;
      [0, 1].forEach(function (end) {
        var sign = end === 1 ? flipSign : 1;
        var P = pr(stripPoint(end, 0.12, ph)), Q = pr(stripPoint(end, 0.88, ph));
        polyline(ctx, [P, Q], 3, 1, null);
        if (sign > 0) chevron(ctx, P, Q, 8); else chevron(ctx, Q, P, 8);
      });
    } else {
      [0, 1].forEach(function (end) {
        var circ = [];
        for (k = 0; k <= M; k++) circ.push(pr(tubePoint(end, k / M, ph).p));
        polyline(ctx, circ, 2.4, 1, null);
        var sign = end === 1 ? flipSign : 1;
        var P = pr(tubePoint(end, 0.73, ph).p), Q = pr(tubePoint(end, 0.77, ph).p);
        ctx.fillStyle = C.ink;
        if (sign > 0) chevron(ctx, P, Q, 9); else chevron(ctx, Q, P, 9);
      });
    }

    explain(ph);
  }

  function explain(ph) {
    var closed = ph.bend > 0.999;
    var flipped = ph.flip > 0.999;
    var msg = '', st = '';
    if (kind === 'cilindro') {
      msg = !closed ? 'Pieghiamo la striscia di gomma a <b>ferro di cavallo</b>, restando nel piano'
        : 'Le frecce combaciano: il cilindro si costruisce <b>anche nel piano</b> (una corona circolare)';
      st = closed ? 'frecce: ✔ combaciano' : '';
    } else if (kind === 'moebius') {
      if (!closed) msg = 'Pieghiamo allo stesso modo la striscia del nastro di Möbius';
      else if (mode === 'no') msg = '<span class="warn">&#9888; <b>Non si incollano!</b> Le frecce sono opposte e, restando nel piano, ' +
        'non possiamo ribaltare un’estremità: serve la terza dimensione (oppure un’autointersezione).</span>';
      else if (ph.flip < 0.001) msg = 'Le frecce sono <b>opposte</b>: un’estremità va ribaltata';
      else if (extra) msg = flipped ? 'Ruotando l’estremità nella <b>terza dimensione</b> le frecce combaciano: ecco il nastro di Möbius'
        : 'Ruotiamo l’estremità <b>fuori dal piano</b>, nella terza dimensione…';
      else msg = flipped ? 'Restando nel piano il nastro si schiaccia e <b>attraversa se stesso</b>: un’autointersezione'
        : 'Restando nel piano possiamo solo <b>schiacciare</b> l’estremità…';
      st = !closed ? '' : (flipped ? 'frecce: ✔ combaciano' : 'frecce: ✘ opposte');
    } else if (kind === 'toro') {
      msg = ph.roll < 0.999 ? 'Incolliamo i lati con una freccia: otteniamo un <b>tubo</b>'
        : (!closed ? 'Pieghiamo il tubo per avvicinare le due circonferenze'
          : 'Le frecce sulle circonferenze combaciano: il toro si costruisce <b>nello spazio</b>');
      st = closed ? 'frecce: ✔ combaciano' : '';
    } else {
      if (ph.roll < 0.999) msg = 'Come per il toro, prima costruiamo un <b>tubo</b>';
      else if (mode === 'no' && ph.attempt) msg = '<span class="warn">&#9888; <b>Non si incollano!</b> Le frecce sulle circonferenze sono opposte e, ' +
        'restando nello spazio, non possiamo ribaltare una circonferenza: serve la quarta dimensione (oppure un’autointersezione).</span>';
      else if (!closed) msg = 'Pieghiamo il tubo per avvicinare le due circonferenze';
      else if (ph.flip < 0.001) msg = 'Le frecce sulle circonferenze sono <b>opposte</b>: una circonferenza va ribaltata';
      else if (extra) msg = flipped ? 'Con la <b>quarta dimensione</b>: dove il tubo si incrocia i colori (cioè i valori di w) sono diversi, quindi <b>non si tocca</b>'
        : 'Ruotiamo la circonferenza nella quarta dimensione: il colore indica w…';
      else msg = flipped ? 'Restando nello spazio il tubo si schiaccia e <b>attraversa se stesso</b>: ecco l’autointersezione della bottiglia di Klein'
        : 'Restando nello spazio possiamo solo <b>schiacciare</b> il tubo…';
      st = ph.attempt ? 'frecce: ✘ opposte' : !closed ? '' : (flipped ? 'frecce: ✔ combaciano' : 'frecce: ✘ opposte');
    }
    readout.innerHTML = msg;
    status.textContent = st;
    status.classList.toggle('ok', st.indexOf('✔') >= 0);
    status.classList.toggle('ko', st.indexOf('✘') >= 0);
  }

  function setMode(v) {
    mode = v;
    if (v === 'tasca' && !STATES.length) prewarm();
    extra = v === 'si';
    Array.prototype.forEach.call(extraBtns, function (b) {
      var on = b.getAttribute('data-extra') === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // per vedere la rotazione fuori dal piano inclina la vista
    if (kind === 'moebius') { camPlane.pitch = extra ? 0.75 : 1.5; camPlane.yaw = extra ? -0.35 : 0; }
    if (kind === 'klein') cam = v === 'tasca' ? camTube : camSpace;
  }

  function setKind(v) {
    kind = v;
    var planar = v === 'cilindro' || v === 'moebius';
    cam = planar ? camPlane : camSpace;
    extraBox.hidden = !(v === 'moebius' || v === 'klein');
    Array.prototype.forEach.call(extraBtns, function (b) {
      var x = b.getAttribute('data-extra');
      b.textContent = x === 'no' ? (planar ? 'Resta nel piano' : 'Resta nello spazio')
        : x === 'si' ? (planar ? 'Usa la terza dimensione' : 'Usa la quarta dimensione')
        : (planar ? 'Nel piano, con autointersezione' : 'Nello spazio, con autointersezione');
    });
    if (v === 'klein' && mode === 'tasca') cam = camTube;
    slider.value = 0;
    request();
  }

  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, camPlane, request);
  G.orbit(cv, camSpace, request);
  G.orbit(cv, camTube, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-inc', setKind);
  G.segmented(root, 'data-extra', function (v) { setMode(v); request(); });
  G.animator(slider, root.querySelector('.play'), 0.16, draw, ['▶ Costruisci', '❚❚ Pausa']);
  setKind('cilindro');
})();
