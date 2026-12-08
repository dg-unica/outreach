/* Superfici da incollare: cilindro, nastro di Moebius, toro, bottiglia di Klein.
   Il foglio ha un lato chiaro e uno scuro: cosi' si vede se la superficie ha due lati o uno solo.
   Nella bottiglia di Klein il colore e' la quarta coordinata w: piu' rosso = piu' avanti in w. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('superfici');
  if (!root) return;
  var cv = root.querySelector('canvas.surf');
  var cvSq = root.querySelector('canvas.square');
  var slider = root.querySelector('input[name=glue]');
  var readout = root.querySelector('.readout');
  var kind = 'cilindro';
  var cam = { yaw: -0.5, pitch: 0.55, dist: 14, minPitch: -1.4, maxPitch: 1.4 };

  var FRONT = '#efe4cc', BACK = '#8d97a6';
  var L = 7.6, WD = 1.6, WT = 4.2; // lunghezza del foglio, larghezza (striscia), larghezza (tubo)

  function sinc(x) { return Math.abs(x) < 1e-6 ? 1 : Math.sin(x) / x; }

  // Centro della striscia piegata ad arco e direzione radiale, con piegatura t (0 = dritta, 1 = cerchio).
  function bend(sPar, t) {
    if (t < 1e-4) return { c: [L * (sPar - 0.5), 0, 0], n: [0, -1, 0] };
    var R = L / (2 * Math.PI * t), ph = 2 * Math.PI * t * (sPar - 0.5);
    var cy = R * (1 - sinc(Math.PI * t));
    return { c: [R * Math.sin(ph), R * (1 - Math.cos(ph)) - cy, 0], n: [Math.sin(ph), -Math.cos(ph), 0] };
  }

  function strip(s, v, t, twist) {
    var b = bend(s, t), psi = twist ? Math.PI * t * (s - 0.5) : 0;
    var off = WD * (v - 0.5);
    var dz = Math.cos(psi), dn = Math.sin(psi);
    return [b.c[0] + off * dn * b.n[0], b.c[1] + off * dn * b.n[1], off * dz];
  }

  function torus(s, v, t) {
    var t1 = Math.min(1, 2 * t), t2 = Math.max(0, 2 * t - 1);
    var oz, on;
    if (t1 < 1e-4) { oz = WT * (v - 0.5); on = 0; }
    else {
      var r = WT / (2 * Math.PI * t1), al = 2 * Math.PI * t1 * (v - 0.5);
      oz = r * Math.sin(al);
      on = r * (1 - Math.cos(al)) - r * (1 - sinc(Math.PI * t1));
    }
    var b = bend(s, t2);
    // il tubo sta all'esterno dell'anello: spostamento radiale verso fuori
    return [b.c[0] - on * b.n[0], b.c[1] - on * b.n[1], oz];
  }

  // Bottiglia di Klein (forma classica a bottiglia), w = sin u come quarta coordinata.
  function klein(u, v) {
    var r = 4 * (1 - Math.cos(u) / 2), x, y;
    if (u < Math.PI) {
      x = 6 * Math.cos(u) * (1 + Math.sin(u)) + r * Math.cos(u) * Math.cos(v);
      y = 16 * Math.sin(u) + r * Math.sin(u) * Math.cos(v);
    } else {
      x = 6 * Math.cos(u) * (1 + Math.sin(u)) + r * Math.cos(v + Math.PI);
      y = 16 * Math.sin(u);
    }
    var z = r * Math.sin(v);
    return [x / 9, z / 9, -y / 9 ];
  }

  function draw() {
    var t = +slider.value / 100;
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / (kind === 'klein' ? 5.6 : kind === 'toro' ? 5.2 : 4.4);
    var quads = [], i, j, NU, NV;
    function sideFill(light, front) { return G.mix(front ? FRONT : BACK, front ? FRONT : BACK, 0, light); }

    if (kind === 'klein') {
      NU = 72; NV = 24;
      var umax = 2 * Math.PI * Math.max(t, 0.02);
      for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) {
        var u0 = umax * i / NU, u1 = umax * (i + 1) / NU, v0 = 2 * Math.PI * j / NV, v1 = 2 * Math.PI * (j + 1) / NV;
        var w = Math.sin((u0 + u1) / 2);
        (function (w) {
          quads.push({
            P: [klein(u0, v0), klein(u1, v0), klein(u1, v1), klein(u0, v1)],
            fill: function (light) { return G.mix('#f2ebdd', C.w, (w + 1) / 2, light).replace('rgb(', 'rgba(').replace(')', ',0.62)'); },
            stroke: 'rgba(29,37,51,0.10)'
          });
        })(w);
      }
      // centra la bottiglia
      var cx = 0, cy = 0, cz = 0, cnt = 0;
      quads.forEach(function (q) { q.P.forEach(function (p) { cx += p[0]; cy += p[1]; cz += p[2]; cnt++; }); });
      cx /= cnt; cy /= cnt; cz /= cnt;
      quads.forEach(function (q) { q.P = q.P.map(function (p) { return [p[0] - cx, p[1] - cy, p[2] - cz]; }); });
      readout.innerHTML = t < 0.999 ? 'Costruiamo la bottiglia: il collo deve rientrare <b>attraverso la parete</b>'
        : 'Dove il collo attraversa la parete i colori sono diversi: in 4D le due parti <b>non si toccano</b>';
    } else {
      var fn;
      if (kind === 'toro') { NU = 64; NV = 24; fn = function (a, b) { return torus(a, b, t); }; }
      else { NU = 64; NV = 6; fn = function (a, b) { return strip(a, b, t, kind === 'moebius'); }; }
      for (i = 0; i < NU; i++) for (j = 0; j < NV; j++) {
        quads.push({
          P: [fn(i / NU, j / NV), fn((i + 1) / NU, j / NV), fn((i + 1) / NU, (j + 1) / NV), fn(i / NU, (j + 1) / NV)],
          fill: sideFill, stroke: 'rgba(29,37,51,0.10)'
        });
      }
      var msg = {
        cilindro: ['Incolliamo i due lati corti, <b>senza girare</b> il foglio', 'Un <b>cilindro</b>: ha due lati, uno chiaro e uno scuro'],
        moebius: ['Incolliamo i due lati corti <b>dopo mezzo giro</b>', 'Il <b>nastro di Möbius</b>: il lato chiaro e quello scuro sono lo stesso lato!'],
        toro: ['Prima un tubo, poi incolliamo le due estremità del tubo', 'Un <b>toro</b>: la superficie di una ciambella']
      }[kind];
      readout.innerHTML = t < 0.999 ? msg[0] : msg[1];
    }
    G.drawMesh(ctx, cam, quads, W, H, s);
    drawSquare();
  }

  // Il quadrato con le frecce: come si incollano i lati.
  function drawSquare() {
    var f = G.fitCanvas(cvSq), ctx = f.ctx, W = f.W, H = f.H;
    var m = 22, x0 = m, y0 = m, w = W - 2 * m, h = H - 2 * m;
    ctx.fillStyle = FRONT; ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
    function arrow(xa, ya, xb, yb, count) {
      ctx.save();
      ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.stroke();
      var ang = Math.atan2(yb - ya, xb - xa);
      for (var k = 0; k < count; k++) {
        var mx = (xa + xb) / 2 + Math.cos(ang) * (k * 12 - (count - 1) * 6), my = (ya + yb) / 2 + Math.sin(ang) * (k * 12 - (count - 1) * 6);
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(ang) * 7, my + Math.sin(ang) * 7);
        ctx.lineTo(mx + Math.cos(ang + 2.5) * 9, my + Math.sin(ang + 2.5) * 9);
        ctx.lineTo(mx + Math.cos(ang - 2.5) * 9, my + Math.sin(ang - 2.5) * 9);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    // lati sinistro e destro (una freccia)
    var flip = kind === 'moebius';
    arrow(x0, y0 + h, x0, y0, 1);
    if (flip) arrow(x0 + w, y0, x0 + w, y0 + h, 1); else arrow(x0 + w, y0 + h, x0 + w, y0, 1);
    // lati sopra e sotto (due frecce)
    if (kind === 'toro' || kind === 'klein') {
      arrow(x0, y0 + h, x0 + w, y0 + h, 2);
      if (kind === 'klein') arrow(x0 + w, y0, x0, y0, 2); else arrow(x0, y0, x0 + w, y0, 2);
    }
  }

  var request = G.redrawer(draw, [cv, cvSq]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  G.segmented(root, 'data-surf', function (v) {
    kind = v;
    cam.pitch = v === 'klein' ? 0.25 : 0.55;
    slider.value = 0;
    request();
  });
  G.animator(slider, root.querySelector('.play'), 0.25, draw, ['▶ Incolla', '❚❚ Pausa']);
  request();
})();
