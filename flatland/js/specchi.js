/* Sezione 13: lo specchio e la chiralita'.
   1. (#specchio-piano) Una F nel piano di Flatland e la sua immagine in uno specchio di Flatland (una retta).
      Restando nel piano la F si sposta e ruota, ma non coincide mai con l'immagine.
      Con la terza dimensione si solleva, si ribalta (mezzo giro nel piano XZ) e si posa sull'immagine.
   2. (#specchio-spazio) Una mano destra e la sua immagine in uno specchio: una mano sinistra.
      Restando nello spazio la mano si sposta e ruota, ma non coincide mai con l'immagine.
      Con la quarta dimensione fa mezzo giro nel piano XW: x diventa -x, e la mano diventa sinistra.
      Quello che vediamo e' la sua ombra nel nostro spazio (si cancella w), come il pulsante Sole della sezione 7. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function sm(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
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

  // ======================= 1. La F nel piano di Flatland =======================
  (function () {
    var box = document.getElementById('specchio-piano');
    if (!box) return;
    var cv = box.querySelector('canvas');
    var slider = box.querySelector('input[name=s]');
    var readout = box.querySelector('.readout');
    var status = box.querySelector('.status');
    var mode = 'piano';
    var cam = { yaw: -0.3, pitch: 0.75, dist: 22, minPitch: 0.05, maxPitch: 1.5 };
    var FX = 3.5, FY = 3.0, CX = 2.2, MIRROR = 1.15, LIFT = 1.3;
    // la lettera F (coordinate locali, altezza lungo y)
    var F = [[-0.6, -1], [-0.2, -1], [-0.2, -0.1], [0.4, -0.1], [0.4, 0.3], [-0.2, 0.3], [-0.2, 0.6],
      [0.7, 0.6], [0.7, 1], [-0.6, 1]].map(function (p) { return [p[0] * 0.8, p[1] * 0.8]; });
    var FILL = '#e3d6b8';

    // posizione della F: centro (cx, cy, h), rotazione nel piano a, ribaltamento phi (attorno a una retta parallela a y)
    function pose(T) {
      if (mode === 'piano') {
        // gira intorno allo specchio, passando davanti, poi prova tutte le rotazioni
        var u = sm((T - 0.05) / 0.45);
        var c0 = [-CX, 0], c1 = [0, -4.2], c2 = [CX, 0];
        var cx = (1 - u) * (1 - u) * c0[0] + 2 * u * (1 - u) * c1[0] + u * u * c2[0];
        var cy = (1 - u) * (1 - u) * c0[1] + 2 * u * (1 - u) * c1[1] + u * u * c2[1];
        return { cx: cx, cy: cy, h: 0, a: 2 * Math.PI * sm((T - 0.55) / 0.4), phi: 0 };
      }
      var up = sm((T - 0.05) / 0.2), down = sm((T - 0.78) / 0.17), v = sm((T - 0.25) / 0.5);
      return { cx: lerp(-CX, CX, v), cy: 0, h: LIFT * (up - down), a: 0, phi: Math.PI * v };
    }
    function place(p, ps) {
      var x = p[0] * Math.cos(ps.a) - p[1] * Math.sin(ps.a), y = p[0] * Math.sin(ps.a) + p[1] * Math.cos(ps.a);
      return [ps.cx + x * Math.cos(ps.phi), ps.cy + y, ps.h + x * Math.sin(ps.phi)];
    }

    function draw() {
      var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
      var s = Math.min(W, H) / 6.2, T = +slider.value / 100;
      function pr(p) { return G.project(cam, [p[0], p[1], p[2] - 0.3], W, H, s); }

      // il piano
      poly(ctx, [[-FX, -FY, 0], [FX, -FY, 0], [FX, FY, 0], [-FX, FY, 0]].map(pr));
      ctx.fillStyle = '#ece3cf'; ctx.fill();
      ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 1; ctx.stroke();
      var lab = pr([FX - 0.25, -FY + 0.3, 0]);
      ctx.font = 'italic 13px ' + G.serif(); ctx.fillStyle = 'rgba(29,37,51,0.55)'; ctx.textAlign = 'right';
      ctx.fillText('Flatland', lab.x, lab.y);

      // lo specchio di Flatland: una retta
      var m0 = pr([0, -MIRROR, 0]), m1 = pr([0, MIRROR, 0]);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#7d8696'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.lineTo(m1.x, m1.y); ctx.stroke();
      ctx.strokeStyle = '#f6f2e8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(m0.x, m0.y); ctx.lineTo(m1.x, m1.y); ctx.stroke();
      var ml = pr([0, MIRROR + 0.35, 0]);
      ctx.font = 'italic 13px ' + G.serif(); ctx.fillStyle = 'rgba(29,37,51,0.7)'; ctx.textAlign = 'center';
      ctx.fillText('specchio', ml.x, ml.y);

      // l'immagine allo specchio: tratteggiata
      var img = F.map(function (p) { return pr([CX - p[0], p[1], 0]); });
      poly(ctx, img);
      ctx.fillStyle = 'rgba(29,37,51,0.07)'; ctx.fill();
      ctx.setLineDash([5, 4]); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);

      // la F
      var ps = pose(T), P = F.map(function (p) { return place(p, ps); });
      if (ps.h > 0.01) {
        poly(ctx, P.map(function (p) { return pr([p[0], p[1], 0]); }));
        ctx.fillStyle = 'rgba(29,37,51,0.14)'; ctx.fill();
      }
      var hz = P.reduce(function (a, p) { return a + p[2]; }, 0) / P.length;
      poly(ctx, P.map(pr));
      ctx.globalAlpha = mode === 'piano' && T > 0.5 ? 0.8 : 1;
      ctx.fillStyle = G.mix(FILL, C.z, Math.min(1, hz / LIFT) * 0.8); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineJoin = 'round'; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.8; ctx.stroke();
      // l'immagine resta visibile anche sopra la F
      if (mode === 'piano' && T > 0.5) {
        poly(ctx, img); ctx.setLineDash([5, 4]); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]);
      }
      explain(T);
    }

    function explain(T) {
      var msg = '', st = '';
      if (T < 0.05) msg = 'Una <b>F</b> di Flatland si guarda allo specchio: l&rsquo;immagine (tratteggiata) &egrave; una F rovesciata. ' +
        'Pu&ograve; la F spostarsi fino a coincidere con la sua immagine?';
      else if (mode === 'piano') {
        if (T < 0.5) msg = 'La F scivola nel piano, gira intorno allo specchio e si porta sull&rsquo;immagine&hellip;';
        else if (T < 0.999) msg = '&hellip;e prova a ruotare: in nessuna posizione coincide con l&rsquo;immagine.';
        else {
          msg = '<span class="warn">&#9888; <b>Non coincide!</b> Spostamenti e rotazioni nel piano non trasformano mai la F ' +
            'nella sua immagine allo specchio.</span>';
          st = 'F: ✘ diversa dalla sua immagine';
        }
      } else if (T < 0.25) msg = 'Usiamo la terza direzione: la F si <b>solleva</b> dal piano (arancione)&hellip;';
      else if (T < 0.75) msg = '&hellip;passa sopra lo specchio e si <b>ribalta</b>, come una pagina che si gira&hellip;';
      else if (T < 0.999) msg = '&hellip;e si posa di nuovo nel piano.';
      else {
        msg = 'La F coincide con la sua immagine allo specchio: con la terza dimensione basta un ribaltamento.';
        st = 'F: ✔ coincide con la sua immagine';
      }
      setStatus(readout, status, msg, st);
    }

    var request = G.redrawer(draw, [cv]);
    G.orbit(cv, cam, request);
    slider.addEventListener('input', request);
    G.segmented(box, 'data-modo', function (v) { mode = v; slider.value = 0; request(); });
    G.animator(slider, box.querySelector('.play'), 0.1, draw, ['▶ Prova a sovrapporre', '❚❚ Pausa']);
    request();
  })();

  // ======================= 2. La mano nello spazio =======================
  (function () {
    var box = document.getElementById('specchio-spazio');
    if (!box) return;
    var cv = box.querySelector('canvas');
    var slider = box.querySelector('input[name=s]');
    var readout = box.querySelector('.readout');
    var status = box.querySelector('.status');
    var mode = 'spazio';
    var cam = { yaw: -0.25, pitch: 0.28, dist: 22, minPitch: -1.4, maxPitch: 1.4 };
    var CX = 2.1, MY = 1.3, MZ = 1.7, WMAX = 1.2;
    var SKIN = '#e9dcc1', DARK = '#5b6475';

    function norm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function add(a, b, k) { return [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]]; }

    // la mano destra, con il palmo verso di noi (verso -y): ogni pezzo e' un parallelepipedo (8 vertici)
    var BOXES = [];
    function block(o, d, len, wid, th, ref) {
      d = norm(d);
      var e1 = norm(cross(d, ref || [0, 1, 0])), e2 = cross(d, e1), c = [], a, b, k;
      for (a = -1; a <= 1; a += 2) for (b = -1; b <= 1; b += 2) for (k = 0; k <= 1; k++) {
        var p = add(o, d, k * len);
        p = add(p, e1, a * wid / 2); p = add(p, e2, b * th / 2);
        c.push(p);
      }
      BOXES.push(c);
      return add(o, d, len);
    }
    (function () {
      block([0, 0, -0.75], [0, 0, 1], 1.25, 1.0, 0.32, [0, 1, 0]);          // palmo
      block([0, 0, -1.15], [0, 0, 1], 0.42, 0.62, 0.28, [0, 1, 0]);         // polso
      var xs = [-0.37, -0.12, 0.13, 0.37], l1 = [0.42, 0.55, 0.5, 0.36], l2 = [0.36, 0.45, 0.42, 0.32];
      for (var i = 0; i < 4; i++) {
        var tip = block([xs[i], 0, 0.48], [0, 0, 1], l1[i], 0.2, 0.22, [0, 1, 0]);
        block(tip, [0, -0.75, 0.66], l2[i], 0.19, 0.2, [0, 1, 0]);          // le dita piegate verso il palmo
      }
      // il pollice, sul lato x < 0 (a sinistra per chi guarda il palmo), piegato in avanti
      var t1 = block([-0.42, -0.05, -0.35], [-0.75, -0.3, 0.6], 0.5, 0.24, 0.24, [0, 0, 1]);
      block(t1, [-0.25, -0.75, 0.6], 0.38, 0.22, 0.22, [0, 0, 1]);
    })();
    var FACES = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6]];
    var LIGHT = norm([0.35, -0.6, 0.75]);

    function pose(T) {
      if (mode === 'spazio') {
        // passa davanti allo specchio e prova a ruotare: attorno alla verticale, poi a testa in giu'
        var u = sm((T - 0.05) / 0.4);
        var c0 = [-CX, 0], c1 = [0, -4.4], c2 = [CX, 0];
        return { c: [(1 - u) * (1 - u) * c0[0] + 2 * u * (1 - u) * c1[0] + u * u * c2[0],
          (1 - u) * (1 - u) * c0[1] + 2 * u * (1 - u) * c1[1] + u * u * c2[1], 0],
          az: 2 * Math.PI * sm((T - 0.48) / 0.3), ax: Math.PI * sm((T - 0.8) / 0.18), phi: 0, w: 0 };
      }
      var up = sm((T - 0.05) / 0.18), down = sm((T - 0.8) / 0.17), v = sm((T - 0.23) / 0.55);
      return { c: [lerp(-CX, CX, v), 0, 0], az: 0, ax: 0, phi: Math.PI * v, w: WMAX * (up - down) };
    }
    // punto della mano -> [x, y, z] nel nostro spazio e la sua coordinata w
    function place(p, ps) {
      var x = p[0], y = p[1], z = p[2], t;
      t = x * Math.cos(ps.az) - y * Math.sin(ps.az); y = x * Math.sin(ps.az) + y * Math.cos(ps.az); x = t;
      t = y * Math.cos(ps.ax) - z * Math.sin(ps.ax); z = y * Math.sin(ps.ax) + z * Math.cos(ps.ax); y = t;
      // mezzo giro nel piano XW: x' = x cos(phi), w' = x sin(phi)
      return { p: [ps.c[0] + x * Math.cos(ps.phi), ps.c[1] + y, ps.c[2] + z], w: ps.w + x * Math.sin(ps.phi) };
    }

    function faces(boxes, view, alpha, items, wOf) {
      boxes.forEach(function (bx) {
        var cen = [0, 0, 0];
        bx.forEach(function (q) { cen = add(cen, q.p, 1 / 8); });
        FACES.forEach(function (fc) {
          var a = bx[fc[0]].p, b = bx[fc[1]].p, c = bx[fc[2]].p;
          var n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
          var fcen = [0, 0, 0];
          fc.forEach(function (i) { fcen = add(fcen, bx[i].p, 0.25); });
          if ((fcen[0] - cen[0]) * n[0] + (fcen[1] - cen[1]) * n[1] + (fcen[2] - cen[2]) * n[2] < 0) n = [-n[0], -n[1], -n[2]];
          var l = Math.hypot(n[0], n[1], n[2]);
          if (l < 1e-9) return;                          // faccia schiacciata (la mano e' piatta in x)
          n = [n[0] / l, n[1] / l, n[2] / l];
          var S = fc.map(function (i) { return G.project(cam, bx[i].p, view.W, view.H, view.s); });
          var ar = 0;
          for (var k = 0; k < 4; k++) ar += S[k].x * S[(k + 1) % 4].y - S[(k + 1) % 4].x * S[k].y;
          var lam = n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2];
          var w = 0; fc.forEach(function (i) { w += bx[i].w / 4; });
          items.push({ S: S, d: (S[0].d + S[1].d + S[2].d + S[3].d) / 4, light: 0.7 + 0.3 * lam, w: w, alpha: alpha, area: ar });
        });
      });
    }

    function draw() {
      var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
      var view = { W: W, H: H, s: Math.min(W, H) / 4.8 };
      var T = +slider.value / 100, ps = pose(T);

      // l'immagine allo specchio (mano sinistra), tenue
      var ghost = BOXES.map(function (bx) { return bx.map(function (q) { return { p: [CX - q[0], q[1], q[2]], w: 0 }; }); });
      var gi = [];
      faces(ghost, view, 0.3, gi);
      gi.sort(function (a, b) { return b.d - a.d; });
      gi.forEach(function (it) { fillFace(ctx, it, true); });

      // lo specchio: un rettangolo verticale nel piano x = 0
      var M = [[0, -MY, -MZ], [0, MY, -MZ], [0, MY, MZ], [0, -MY, MZ]].map(function (p) { return G.project(cam, p, W, H, view.s); });
      poly(ctx, M);
      ctx.fillStyle = 'rgba(125,134,150,0.16)'; ctx.fill();
      ctx.strokeStyle = '#7d8696'; ctx.lineWidth = 2; ctx.stroke();
      var ml = G.project(cam, [0, 0, MZ + 0.3], W, H, view.s);
      ctx.font = 'italic 13px ' + G.serif(); ctx.fillStyle = 'rgba(29,37,51,0.7)'; ctx.textAlign = 'center';
      ctx.fillText('specchio', ml.x, ml.y);

      // la mano
      var hand = BOXES.map(function (bx) { return bx.map(function (q) { return place(q, ps); }); });
      var items = [];
      faces(hand, view, 1, items);
      items.sort(function (a, b) { return b.d - a.d; });
      items.forEach(function (it) { fillFace(ctx, it, false); });
      explain(T, ps);
    }

    function fillFace(ctx, it, ghost) {
      var S = it.S;
      ctx.beginPath();
      ctx.moveTo(S[0].x, S[0].y); ctx.lineTo(S[1].x, S[1].y); ctx.lineTo(S[2].x, S[2].y); ctx.lineTo(S[3].x, S[3].y);
      ctx.closePath();
      ctx.globalAlpha = it.alpha;
      var wl = Math.max(-1, Math.min(1, it.w / 0.6));
      ctx.fillStyle = ghost ? G.mix(SKIN, SKIN, 0, it.light)
        : G.mix(SKIN, wl >= 0 ? C.w : DARK, Math.abs(wl) * 0.85, it.light);
      ctx.fill();
      ctx.strokeStyle = ghost ? 'rgba(29,37,51,0.5)' : 'rgba(29,37,51,0.55)';
      ctx.lineWidth = 0.8; ctx.lineJoin = 'round';
      if (ghost) ctx.setLineDash([3, 3]);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    function explain(T, ps) {
      var msg = '', st = '';
      if (T < 0.05) msg = 'Una <b>mano destra</b> allo specchio: l&rsquo;immagine (tenue) &egrave; una mano <b>sinistra</b>. ' +
        'Pu&ograve; la mano spostarsi fino a coincidere con la sua immagine?';
      else if (mode === 'spazio') {
        if (T < 0.45) msg = 'La mano passa davanti allo specchio e si porta sull&rsquo;immagine&hellip;';
        else if (T < 0.999) msg = '&hellip;e prova a ruotare: attorno alla verticale, poi a testa in gi&ugrave;. Il pollice &egrave; sempre dalla parte sbagliata.';
        else {
          msg = '<span class="warn">&#9888; <b>Non coincide!</b> Nessuno spostamento e nessuna rotazione nello spazio ' +
            'trasformano una mano destra in una sinistra: &egrave; per questo che un guanto destro non va bene sulla mano sinistra.</span>';
          st = 'mano: ✘ diversa dalla sua immagine';
        }
      } else if (T < 0.23) msg = 'Usiamo la quarta direzione: la mano si sposta in <b>w</b> (rosso)&hellip;';
      else if (T < 0.78) msg = '&hellip;e fa mezzo giro nel piano <b>XW</b>: nel nostro spazio vediamo la sua ombra, che si schiaccia e ' +
        'si riapre rovesciata, passando <b>accanto</b> allo specchio&hellip;';
      else if (T < 0.999) msg = '&hellip;poi torna nel nostro spazio.';
      else {
        msg = 'La mano destra &egrave; diventata una mano <b>sinistra</b> e coincide con la sua immagine allo specchio: ' +
          'nessun taglio, solo una rotazione nella quarta dimensione.';
        st = 'mano: ✔ coincide con la sua immagine';
      }
      setStatus(readout, status, msg, st);
    }

    var request = G.redrawer(draw, [cv]);
    G.orbit(cv, cam, request);
    slider.addEventListener('input', request);
    G.segmented(box, 'data-modo', function (v) { mode = v; slider.value = 0; request(); });
    G.animator(slider, box.querySelector('.play'), 0.08, draw, ['▶ Prova a sovrapporre', '❚❚ Pausa']);
    request();
  })();
})();
