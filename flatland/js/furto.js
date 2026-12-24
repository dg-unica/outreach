/* Sezione 14: il furto impossibile.
   1. (#furto-piano) Una casa pentagonale di Flatland, chiusa, con dentro una pietra preziosa.
      Un ladro di Flatland urta le pareti. Una Sfera scende da sopra, tocca la pietra, la solleva,
      passa sopra la parete e la posa fuori: la casa e' ancora chiusa.
   2. (#furto-spazio) La nostra casa, chiusa, con dentro un diamante. Un ladro del nostro spazio urta pareti e tetto.
      Un'ipersfera arriva dalla quarta direzione w: nel nostro spazio e' una sfera che appare dal nulla dentro la casa.
      Quando si allontana in w ne disegniamo l'ombra (si cancella w), in rosso.
   Con la casella "solo quello che si vede" resta soltanto cio' che sta nel piano (z = 0) o nel nostro spazio (w = 0). */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var STONE = '#ffffff', THIEF = '#aab1bd';

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function sm(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mixHex(c1, c2, t) {                               // come G.mix, ma restituisce un colore esadecimale
    var m = G.mix(c1, c2, t).match(/\d+/g);
    return '#' + m.map(function (v) { return ('0' + (+v).toString(16)).slice(-2); }).join('');
  }
  function poly(ctx, pts) {
    ctx.beginPath();
    pts.forEach(function (q, k) { if (k) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
  }
  function setStatus(readout, status, msg, st) {
    readout.innerHTML = msg;
    status.textContent = st;
    status.classList.toggle('ok', st.indexOf('✔') >= 0);
    status.classList.toggle('ko', st.indexOf('✘') >= 0);
  }
  // Una palla in prospettiva: cerchio sfumato
  function ball(ctx, cam, c, R, W, H, s, col, alpha, dash) {
    if (R < 0.01) return;
    var q = G.project(cam, c, W, H, s), r = R * s * q.k;
    var g = ctx.createRadialGradient(q.x - 0.35 * r, q.y - 0.4 * r, 0.1 * r, q.x, q.y, r);
    g.addColorStop(0, G.mix(col, '#ffffff', 0.6)); g.addColorStop(1, G.mix(col, col, 0, 0.82));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 2 * Math.PI);
    ctx.fillStyle = g; ctx.fill();
    ctx.globalAlpha = Math.min(1, alpha + 0.3);
    if (dash) ctx.setLineDash(dash);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
  }
  // Trattini intorno al punto dell'urto
  function bang(ctx, q) {
    ctx.save();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (var k = 0; k < 8; k++) {
      var a = Math.PI * (k + 0.5) / 4;
      ctx.beginPath();
      ctx.moveTo(q.x + 9 * Math.cos(a), q.y + 9 * Math.sin(a));
      ctx.lineTo(q.x + 16 * Math.cos(a), q.y + 16 * Math.sin(a));
      ctx.stroke();
    }
    ctx.restore();
  }
  // Un tentativo: 0 = lontano, 1 = contro la parete. Il ladro urta, rimbalza, urta di nuovo e si allontana.
  function hit(u) {
    if (u <= 0 || u >= 1) return 0;
    if (u < 0.3) return sm(u / 0.3);
    if (u < 0.45) return 1 - 0.45 * sm((u - 0.3) / 0.15);
    if (u < 0.6) return 0.55 + 0.45 * sm((u - 0.45) / 0.15);
    return 1 - sm((u - 0.6) / 0.4);
  }
  // Il furto, uguale nelle due animazioni: h = distanza del centro del ladro dal nostro mondo (z oppure w),
  // v = spostamento laterale (da 0 a 1), g = distanza della pietra dal nostro mondo.
  function theft(T, far, near) {
    var down = sm((T - 0.05) / 0.25), up = sm((T - 0.38) / 0.2), v = sm((T - 0.56) / 0.2), back = sm((T - 0.76) / 0.18);
    var h = far + (near - far) * down + (far - near) * up - (far - near) * back;
    return { h: h, v: v, g: T > 0.36 ? h - near : 0 };
  }
  function wire(box, draw, setMode, speed) {
    var cv = box.querySelector('canvas'), slider = box.querySelector('input[name=s]');
    var request = G.redrawer(draw, [cv]);
    slider.addEventListener('input', request);
    box.querySelector('input[name=solo]').addEventListener('change', request);
    G.segmented(box, 'data-modo', function (v) { setMode(v); slider.value = 0; request(); });
    G.animator(slider, box.querySelector('.play'), speed, draw, ['▶ Prova a rubare', '❚❚ Pausa']);
    return request;
  }

  // ======================= 1. La casa di Flatland =======================
  (function () {
    var box = document.getElementById('furto-piano');
    if (!box) return;
    var cv = box.querySelector('canvas'), slider = box.querySelector('input[name=s]'), solo = box.querySelector('input[name=solo]');
    var readout = box.querySelector('.readout'), status = box.querySelector('.status');
    var mode = 'piano';
    var cam = { yaw: -0.18, pitch: 0.72, dist: 24, minPitch: 0.05, maxPitch: 1.5 };
    var ZC = 0.15, FX = 3.9, FY = 2.75, HX = -1.3, RH = 1.75, INR = RH * Math.cos(Math.PI / 5);
    var RS = 0.56, NEAR = 0.35, FAR = 1.75, GO = 3.3;
    var TC = [HX + 0.2, 0.42], GEM = [HX + 0.62, -0.08], OWN = [HX - 0.62, -0.52];
    var HOUSE = [0, 1, 2, 3, 4].map(function (k) {
      var a = Math.PI / 2 + 2 * Math.PI * k / 5;
      return [HX + RH * Math.cos(a), RH * Math.sin(a), 0];
    });
    var GP = [[-0.13, 0.17], [0.13, 0.17], [0.25, 0.04], [0, -0.24], [-0.25, 0.04]];
    var GL = [[[-0.25, 0.04], [0.25, 0.04]], [[-0.09, 0.04], [0, -0.24]], [[0.09, 0.04], [0, -0.24]],
      [[-0.09, 0.04], [-0.13, 0.17]], [[0.09, 0.04], [0.13, 0.17]]];
    var WALLS = [54, -18, -90].map(function (d) { return d * Math.PI / 180; });   // le pareti che il ladro prova

    // il triangolo: gira intorno alla casa e urta tre pareti
    function thief2(T) {
      var u = (T - 0.05) / 0.93, k = Math.max(0, Math.min(2, Math.floor(u * 3))), f = clamp01(u * 3 - k);
      var move = 0.25, a, d = hit((f - move) / (1 - move));
      if (k === 0) a = lerp(20 * Math.PI / 180, WALLS[0], sm(f / move));
      else a = lerp(WALLS[k - 1], WALLS[k], sm(f / move));
      if (u <= 0) a = 20 * Math.PI / 180;
      return { a: a, r: lerp(2.35, INR + 0.36, d), d: d };
    }

    function draw() {
      var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H, s = Math.min(W / 8.6, H / 5.3), T = +slider.value / 100;
      function pr(p) { return G.project(cam, [p[0], p[1], (p[2] || 0) - ZC], W, H, s); }
      var only = solo.checked;

      poly(ctx, [[-FX, -FY], [FX, -FY], [FX, FY], [-FX, FY]].map(pr));
      ctx.fillStyle = '#ece3cf'; ctx.fill(); ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 1; ctx.stroke();
      var lab = pr([FX - 0.2, -FY + 0.2]);
      ctx.font = 'italic 13px ' + G.serif(); ctx.fillStyle = 'rgba(29,37,51,0.55)'; ctx.textAlign = 'right';
      ctx.fillText('Flatland', lab.x, lab.y);

      // la casa: pavimento chiaro, pareti spesse, porta chiusa
      poly(ctx, HOUSE.map(pr));
      ctx.fillStyle = '#fbf8f1'; ctx.fill();
      ctx.lineJoin = 'round'; ctx.strokeStyle = C.ink; ctx.lineWidth = 4.5; ctx.stroke();
      var A = HOUSE[2], B = HOUSE[3];                       // la parete a sud, con la porta
      var d0 = pr([lerp(A[0], B[0], 0.38), A[1]]), d1 = pr([lerp(A[0], B[0], 0.62), A[1]]);
      ctx.strokeStyle = '#8d97a6'; ctx.lineWidth = 3; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(d0.x, d0.y); ctx.lineTo(d1.x, d1.y); ctx.stroke();

      // il Quadrato, padrone di casa
      var q = 0.27;
      poly(ctx, [[-q, -q], [q, -q], [q, q], [-q, q]].map(function (p) { return pr([OWN[0] + p[0], OWN[1] + p[1]]); }));
      ctx.fillStyle = '#e9e1cf'; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
      var ey = pr([OWN[0] + 0.12, OWN[1] + 0.12]);
      ctx.beginPath(); ctx.arc(ey.x, ey.y, 2.6, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();

      var st = mode === 'spazio' ? theft(T, FAR, NEAR) : { h: 9, v: 0, g: 0 };
      var gx = GEM[0] + GO * st.v, gy = GEM[1];

      if (mode === 'piano') {
        gem(gx, gy, 0);
        var th = thief2(T), ca = Math.cos(th.a), sa = Math.sin(th.a);
        var cx = HX + th.r * ca, cy = th.r * sa;
        // punta rivolta verso la casa
        poly(ctx, [[-0.36, 0], [0.3, 0.26], [0.3, -0.26]].map(function (p) { return pr([cx + p[0] * ca - p[1] * sa, cy + p[0] * sa + p[1] * ca]); }));
        ctx.fillStyle = THIEF; ctx.fill(); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
        if (th.d > 0.96) bang(ctx, pr([HX + INR * ca, INR * sa]));
      } else {
        var tx = TC[0] + GO * st.v, ty = TC[1], rho = Math.sqrt(Math.max(0, RS * RS - st.h * st.h));
        if (!only) {                                        // ombre sul piano di cio' che sta sopra
          disc(tx, ty, RS, 'rgba(29,37,51,0.10)');
          if (st.g > 0.02) { gemPath(gx, gy, 0); ctx.fillStyle = 'rgba(29,37,51,0.14)'; ctx.fill(); }
        }
        if (rho > 0.01) {                                   // la sezione della Sfera: un cerchio nel piano
          disc(tx, ty, rho, G.mix(THIEF, THIEF, 0, 1));
          ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
        }
        if (st.g < 0.02 || !only) gem(gx, gy, st.g);
        if (!only) ball(ctx, cam, [tx, ty, st.h - ZC], RS, W, H, s, mixHex(THIEF, C.z, 0.55 * clamp01(st.h / FAR)), 0.55);
      }
      explain(T);

      function disc(x, y, r, col) {
        var pts = [];
        for (var k = 0; k < 40; k++) pts.push(pr([x + r * Math.cos(Math.PI * k / 20), y + r * Math.sin(Math.PI * k / 20)]));
        poly(ctx, pts); ctx.fillStyle = col; ctx.fill();
      }
      function gemPath(x, y, z) { poly(ctx, GP.map(function (p) { return pr([x + p[0], y + p[1], z]); })); }
      function gem(x, y, z) {
        gemPath(x, y, z);
        ctx.fillStyle = G.mix(STONE, C.z, 0.75 * clamp01(z / 1.2)); ctx.fill();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.lineWidth = 0.8;
        GL.forEach(function (l) {
          var a = pr([x + l[0][0], y + l[0][1], z]), b = pr([x + l[1][0], y + l[1][1], z]);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        });
      }
    }

    function explain(T) {
      var msg, st = '';
      if (T < 0.05) msg = 'Il Quadrato tiene in casa una <b>pietra preziosa</b>. Le pareti sono chiuse tutto intorno: ' +
        'qualcuno pu&ograve; portargliela via?';
      else if (mode === 'piano') {
        if (T < 0.98) msg = 'Un ladro di Flatland scivola intorno alla casa e prova una parete dopo l&rsquo;altra&hellip;';
        else {
          msg = 'Da qualunque parte arrivi, il ladro trova una <b>parete</b>. Per chi si muove nel piano la casa &egrave; sicura.';
          st = 'pietra: ✔ al sicuro';
        }
      } else if (T < 0.3) msg = 'Una <b>Sfera</b> scende da sopra, dove non ci sono pareti. Il Quadrato vede apparire dal nulla, in casa sua, un <b>cerchio</b>&hellip;';
      else if (T < 0.38) msg = '&hellip;che cresce fino a toccare la pietra&hellip;';
      else if (T < 0.57) msg = '&hellip;poi il cerchio rimpicciolisce e sparisce, e la pietra <b>sparisce</b> con lui: &egrave; salita nella terza dimensione.';
      else if (T < 0.76) msg = solo.checked ? 'La Sfera passa <b>sopra</b> la parete, fuori dal piano: a Flatland non si vede niente&hellip;'
        : 'La Sfera passa <b>sopra</b> la parete, senza toccarla&hellip;';
      else if (T < 0.94) msg = '&hellip;e torna gi&ugrave; dall&rsquo;altra parte.';
      else {
        msg = 'La pietra &egrave; <b>fuori</b>, e la casa &egrave; ancora chiusa: nessuna parete rotta, nessuna porta aperta.';
        st = 'pietra: ✘ rubata';
      }
      setStatus(readout, status, msg, st);
    }

    var request = wire(box, draw, function (v) { mode = v; }, 0.075);
    G.orbit(cv, cam, request);
    request();
  })();

  // ======================= 2. La nostra casa =======================
  (function () {
    var box = document.getElementById('furto-spazio');
    if (!box) return;
    var cv = box.querySelector('canvas'), slider = box.querySelector('input[name=s]'), solo = box.querySelector('input[name=solo]');
    var readout = box.querySelector('.readout'), status = box.querySelector('.status');
    var mode = 'spazio';
    var cam = { yaw: -0.42, pitch: 0.24, dist: 24, minPitch: 0.03, maxPitch: 1.45 };
    var HX = -1.3, A = 1.3, D = 1.0, HW = 1.5, HR = 2.4, ZC = 1.08;
    var RS = 0.5, RB = 0.4, NEAR = 0.3, FAR = 1.5, GO = 3.0, DROP = 0.37;
    var TC = [HX - 0.18, 0, 0.75], GEM = [HX + 0.43, 0, 0.62];
    var PROF = [[-A, 0], [A, 0], [A, HW], [0, HR], [-A, HW]];       // il profilo della casa: un pentagono
    var FR = PROF.map(function (p) { return [HX + p[0], -D, p[1]]; }), BK = PROF.map(function (p) { return [HX + p[0], D, p[1]]; });
    var nr = Math.hypot(HR - HW, A), NR = [(HR - HW) / nr, 0, A / nr];
    var FACES = [
      { P: FR, n: [0, -1, 0], front: true }, { P: BK, n: [0, 1, 0] },
      { P: [FR[1], BK[1], BK[2], FR[2]], n: [1, 0, 0] }, { P: [FR[0], BK[0], BK[4], FR[4]], n: [-1, 0, 0] },
      { P: [FR[2], BK[2], BK[3], FR[3]], n: NR, roof: true }, { P: [FR[3], BK[3], BK[4], FR[4]], n: [-NR[0], 0, NR[2]], roof: true }
    ];
    // il diamante: tavola, corona e punta in basso
    var GEMF = (function () {
      var t = [], c = [], b = [0, 0, -0.22], F = [], k;
      for (k = 0; k < 6; k++) {
        var a = Math.PI * k / 3 + 0.3;
        t.push([0.14 * Math.cos(a), 0.14 * Math.sin(a), 0.17]); c.push([0.25 * Math.cos(a), 0.25 * Math.sin(a), 0.06]);
      }
      F.push(t);
      for (k = 0; k < 6; k++) { var m = (k + 1) % 6; F.push([c[k], c[m], t[m], t[k]]); F.push([b, c[m], c[k]]); }
      return F;
    })();
    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

    // il ladro del nostro spazio: parete di lato, porta, tetto. [tempo, posizione]
    var RM = [HX + A / 2, 0, (HW + HR) / 2];
    function off(p, n, d) { return [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d]; }
    var S0 = [1.9, -0.5, RB], X0 = [1.0, 0, 0.7], Y0 = [HX, -2.1, 0.62], Z0 = off(RM, NR, 1.0);
    var LEGS = [
      { from: [S0], at: X0, to: [HX + A + RB, 0, 0.7], c: [HX + A, 0, 0.7] },
      { from: [X0, [0.9, -2.0, 0.65]], at: Y0, to: [HX, -D - RB, 0.62], c: [HX, -D, 0.62] },
      { from: [Y0, [0.7, -2.0, 1.7]], at: Z0, to: off(RM, NR, RB), c: RM }
    ];
    function path(pts, u) {                                  // spezzata percorsa con partenza e arrivo dolci
      var n = pts.length - 1, x = sm(u) * n, k = Math.min(n - 1, Math.floor(x));
      return G.lerp(pts[k], pts[k + 1], x - k);
    }
    function thief3(T) {
      var u = clamp01((T - 0.05) / 0.93) * 3, k = Math.min(2, Math.floor(u)), f = clamp01(u - k), L = LEGS[k], mv = 0.35;
      if (f < mv) return { p: path(L.from.concat([L.at]), f / mv), d: 0, c: L.c };
      var d = hit((f - mv) / (1 - mv));
      return { p: G.lerp(L.at, L.to, d), d: d, c: L.c };
    }

    function draw() {
      var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H, s = Math.min(W / 7.4, H / 4.35), T = +slider.value / 100;
      var zc = W < 480 ? 1.55 : ZC;                        // sul telefono la scena scende, per far posto al riquadro
      function pr(p) { return G.project(cam, [p[0], p[1], p[2] - zc], W, H, s); }
      var only = solo.checked;

      // il prato
      poly(ctx, [[-3.3, -1.9, 0], [3.0, -1.9, 0], [3.0, 1.6, 0], [-3.3, 1.6, 0]].map(pr));
      ctx.fillStyle = '#ece3cf'; ctx.fill(); ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 1; ctx.stroke();

      // quali facce guardano verso di noi?
      FACES.forEach(function (F) {
        var c = [0, 0, 0];
        F.P.forEach(function (p) { c = [c[0] + p[0] / F.P.length, c[1] + p[1] / F.P.length, c[2] + p[2] / F.P.length]; });
        F.vis = pr([c[0] + 0.01 * F.n[0], c[1] + 0.01 * F.n[1], c[2] + 0.01 * F.n[2]]).d < pr(c).d;
      });
      // dove sta un oggetto rispetto alla casa (convessa): 0 dietro, 1 dentro, 2 davanti
      function where(p) {
        var out = false, before = false;
        FACES.forEach(function (F) {
          if (G.dot(sub(p, F.P[0]), F.n) > 0.02) { out = true; if (F.vis) before = true; }
        });
        return before ? 2 : out ? 0 : 1;
      }

      var objs = [];
      var st = mode === 'quarta' ? theft(T, FAR, NEAR) : { h: 9, v: 0, g: 0 };
      var gp = [GEM[0] + GO * st.v, GEM[1], GEM[2] - DROP * st.v];
      if (st.g < 0.02 || !only) objs.push({ p: gp, f: function () { gem(gp, st.g); } });
      var bangAt = null;
      if (mode === 'spazio') {
        var th = thief3(T);
        objs.push({ p: th.p, f: function () { shadow(th.p, RB); ball(ctx, cam, [th.p[0], th.p[1], th.p[2] - zc], RB, W, H, s, THIEF, 1); } });
        if (th.d > 0.96) bangAt = th.c;
      } else {
        var tp = [TC[0] + GO * st.v, TC[1], TC[2] - DROP * st.v], rho = Math.sqrt(Math.max(0, RS * RS - st.h * st.h));
        var c0 = [tp[0], tp[1], tp[2] - zc];
        objs.push({ p: tp, f: function () {
          if (!only) ball(ctx, cam, c0, RS, W, H, s, mixHex(THIEF, C.w, 0.85 * clamp01(st.h / 0.9)), 0.32, [4, 4]);
          ball(ctx, cam, c0, rho, W, H, s, THIEF, 0.95);
        } });
      }
      // il piedistallo
      var ped = [HX + 0.43, 0, 0.2];
      objs.push({ p: ped, first: true, f: pedestal });
      objs.forEach(function (o) { o.w = where(o.p); o.d = pr(o.p).d; });
      objs.sort(function (a, b) { return a.first ? -1 : b.first ? 1 : b.d - a.d; });
      function layer(k) { objs.forEach(function (o) { if (o.w === k) o.f(); }); }

      layer(0);
      FACES.forEach(function (F) { if (!F.vis) face(F, 0.75); });
      layer(1);
      FACES.forEach(function (F) { if (F.vis) face(F, F.roof ? 0.42 : 0.3); });
      layer(2);
      if (bangAt) bang(ctx, pr(bangAt));
      if (mode === 'quarta' && !only) inset();
      explain(T);

      function face(F, alpha) {
        poly(ctx, F.P.map(pr));
        ctx.globalAlpha = alpha; ctx.fillStyle = F.roof ? '#cfc3a8' : '#f3ecdc'; ctx.fill(); ctx.globalAlpha = 1;
        ctx.lineJoin = 'round'; ctx.strokeStyle = F.vis ? C.ink : 'rgba(29,37,51,0.45)'; ctx.lineWidth = F.vis ? 2.2 : 1.1; ctx.stroke();
        if (F.front) {                                       // porta e finestra, chiuse
          rect(-0.27, 0, 0.27, 0.95, F.vis); rect(-1.05, 0.62, -0.6, 1.1, F.vis, true);
          var k = pr([HX + 0.17, -D, 0.46]);
          ctx.beginPath(); ctx.arc(k.x, k.y, 2.2, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
        }
      }
      function rect(x0, z0, x1, z1, vis, cr) {
        poly(ctx, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(function (p) { return pr([HX + p[0], -D, p[1]]); }));
        ctx.strokeStyle = vis ? 'rgba(29,37,51,0.75)' : 'rgba(29,37,51,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
        if (!cr) return;
        var a = pr([HX + (x0 + x1) / 2, -D, z0]), b = pr([HX + (x0 + x1) / 2, -D, z1]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      function shadow(p, r) {
        var pts = [];
        for (var k = 0; k < 28; k++) pts.push(pr([p[0] + r * Math.cos(Math.PI * k / 14), p[1] + r * Math.sin(Math.PI * k / 14), 0]));
        if (where([p[0], p[1], 0.05]) === 1) return;         // sopra il tetto l'ombra cade sulla casa
        poly(ctx, pts); ctx.fillStyle = 'rgba(29,37,51,0.10)'; ctx.fill();
      }
      function solid(faces, colour, w) {
        faces.forEach(function (P) {
          var n = cross(sub(P[1], P[0]), sub(P[2], P[0])), l = Math.hypot(n[0], n[1], n[2]) || 1;
          n = [n[0] / l, n[1] / l, n[2] / l];
          var c = P.reduce(function (a, p) { return [a[0] + p[0] / P.length, a[1] + p[1] / P.length, a[2] + p[2] / P.length]; }, [0, 0, 0]);
          if (pr(off(c, n, 0.01)).d > pr(c).d) return;        // solido convesso: solo le facce davanti
          poly(ctx, P.map(pr));
          ctx.fillStyle = G.mix(colour, C.w, 0.8 * w, 0.82 + 0.2 * (0.5 * n[2] - 0.45 * n[1] + 0.5 * n[0])); ctx.fill();
          ctx.strokeStyle = C.ink; ctx.lineWidth = 1.1; ctx.lineJoin = 'round'; ctx.stroke();
        });
      }
      function gem(p, w) {
        solid(GEMF.map(function (P) { return P.map(function (q) { return [q[0] + p[0], q[1] + p[1], q[2] + p[2]]; }); }), STONE, clamp01(w / 0.8));
      }
      function pedestal() {
        var r = 0.17, h = 0.4, x = ped[0], v = [[-r, -r], [r, -r], [r, r], [-r, r]], F = [];
        v.forEach(function (a, k) { var b = v[(k + 1) % 4]; F.push([[x + a[0], a[1], 0], [x + b[0], b[1], 0], [x + b[0], b[1], h], [x + a[0], a[1], h]]); });
        F.push(v.map(function (a) { return [x + a[0], a[1], h]; }));
        solid(F, '#e3d6b8', 0);
      }
      // Riquadro: la stessa scena vista "di lato", con x in orizzontale e w in verticale
      function inset() {
        var iw = Math.max(118, Math.min(230, W * 0.29)), ih = iw * 0.62, x0 = W - iw - 10, y0 = 10, k = iw / 6.4;
        var ox = x0 + iw * 0.52, oy = y0 + ih - 27;
        function X(x) { return ox + x * k; }
        function Y(w) { return oy - w * k; }
        ctx.save();
        ctx.fillStyle = 'rgba(255,253,248,0.94)'; ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.rect(x0, y0, iw, ih); ctx.fill(); ctx.stroke(); ctx.clip();
        ctx.strokeStyle = '#b9ad93'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x0 + 6, Y(0)); ctx.lineTo(x0 + iw - 6, Y(0)); ctx.stroke();
        ctx.strokeStyle = C.w; ctx.fillStyle = C.w; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x0 + 12, Y(0)); ctx.lineTo(x0 + 12, y0 + 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0 + 12, y0 + 8); ctx.lineTo(x0 + 8.5, y0 + 15); ctx.lineTo(x0 + 15.5, y0 + 15); ctx.fill();
        ctx.font = 'italic 14px ' + G.serif(); ctx.textAlign = 'left'; ctx.fillText('w', x0 + 19, y0 + 16);
        // il ladro
        ctx.beginPath(); ctx.arc(X(tp[0]), Y(st.h), RS * k, 0, 2 * Math.PI);
        ctx.fillStyle = G.mix(THIEF, C.w, 0.85 * clamp01(st.h / 0.9)); ctx.globalAlpha = 0.6; ctx.fill(); ctx.globalAlpha = 1;
        ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.stroke();
        // la casa: un segmento, con le pareti agli estremi
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(X(HX - A), Y(0)); ctx.lineTo(X(HX + A), Y(0)); ctx.stroke();
        [HX - A, HX + A].forEach(function (x) { ctx.beginPath(); ctx.arc(X(x), Y(0), 3.6, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill(); });
        // il diamante
        var gxx = X(gp[0]), gy = Y(st.g);
        ctx.beginPath(); ctx.moveTo(gxx - 5, gy - 1); ctx.lineTo(gxx - 2.5, gy - 5); ctx.lineTo(gxx + 2.5, gy - 5); ctx.lineTo(gxx + 5, gy - 1); ctx.lineTo(gxx, gy + 5); ctx.closePath();
        ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
        ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = C.muted; ctx.textAlign = 'center';
        ctx.fillText('la casa', X(HX), Y(0) + 21); ctx.fillText('fuori', X(1.7), Y(0) + 21);
        ctx.restore();
      }
    }

    function explain(T) {
      var msg, st = '';
      if (T < 0.05) msg = 'Un <b>diamante</b> in una casa chiusa: pareti, tetto, pavimento, porta e finestra sbarrate. ' +
        'Pu&ograve; sparire senza che nessuno apra niente?';
      else if (mode === 'spazio') {
        if (T < 0.98) msg = 'Un ladro del nostro spazio prova la parete, la porta, il tetto&hellip;';
        else {
          msg = 'Da qualunque parte arrivi, il ladro trova una <b>parete</b>, il tetto o il pavimento. Per chi si muove nel nostro spazio la casa &egrave; sicura.';
          st = 'diamante: ✔ al sicuro';
        }
      } else if (T < 0.3) msg = 'Un&rsquo;<b>ipersfera</b> arriva dalla quarta direzione, dove non ci sono pareti. In casa vediamo apparire dal nulla una <b>sfera</b>&hellip;';
      else if (T < 0.38) msg = '&hellip;che cresce fino a toccare il diamante&hellip;';
      else if (T < 0.57) msg = '&hellip;poi la sfera rimpicciolisce e sparisce, e il diamante <b>sparisce</b> con lei: si &egrave; spostato in <b>w</b>' + (solo.checked ? '.' : ' (rosso).');
      else if (T < 0.76) msg = solo.checked ? 'Il ladro passa <b>accanto</b> alla parete, fuori dal nostro spazio: noi non vediamo niente&hellip;'
        : 'Il ladro passa <b>accanto</b> alla parete, senza toccarla: quella disegnata &egrave; solo la sua ombra&hellip;';
      else if (T < 0.94) msg = '&hellip;e torna nel nostro spazio dall&rsquo;altra parte.';
      else {
        msg = 'Il diamante &egrave; <b>fuori</b>, e la casa &egrave; ancora chiusa: nessun segno di scasso.';
        st = 'diamante: ✘ rubato';
      }
      setStatus(readout, status, msg, st);
    }

    var request = wire(box, draw, function (v) { mode = v; }, 0.075);
    G.orbit(cv, cam, request);
    request();
  })();
})();
