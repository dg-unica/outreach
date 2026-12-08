/* Sezione 7, prima animazione: l'analogia un gradino piu' in basso.
   Un cubo ruota nello spazio sopra il piano di Flatland e una lampada (o il sole)
   ne proietta l'ombra sul piano. Ruotare il cubo verso la direzione z (quella che
   Flatland non ha) cambia la sua ombra, come ruotare l'ipercubo verso w cambia la sua. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var box = document.getElementById('ombra-cubo');
  if (!box) return;

  var cv = box.querySelector('canvas');
  var sliders = { xz: box.querySelector('input[name=xz]'), yz: box.querySelector('input[name=yz]') };
  var playBtn = box.querySelector('.play');
  var resetBtn = box.querySelector('.reset');
  var cam = { yaw: -0.55, pitch: 0.42, dist: 22, minPitch: 0.05, maxPitch: 1.35 };
  var K = G.hypercube(3);
  var light = 'lampada';

  var ZC = 2.3;      // altezza del centro del cubo sopra il piano
  var ZL = 6.2;      // altezza della lampada
  var FLOOR = 3.9;   // mezza larghezza del pezzo di piano disegnato
  var MID = 1.7;     // la scena viene centrata a questa altezza

  // le 6 facce del cubo: una coordinata fissa a +-1
  var FACES = [];
  (function () {
    for (var a = 0; a < 3; a++) for (var sgn = 0; sgn < 2; sgn++) {
      var f = [];
      for (var m = 0; m < 8; m++) if (((m >> a) & 1) === sgn) f.push(m);
      var b = (a + 1) % 3, c = (a + 2) % 3;
      // in ordine lungo il bordo
      f.sort(function (p, q) {
        function ang(m) { return Math.atan2(((m >> c) & 1) - 0.5, ((m >> b) & 1) - 0.5); }
        return ang(p) - ang(q);
      });
      FACES.push(f);
    }
  })();

  function convexHull(pts) {
    var p = pts.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    function cross(o, a, b) { return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x); }
    var lo = [], hi = [], i;
    for (i = 0; i < p.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop(); lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], p[i]) <= 0) hi.pop(); hi.push(p[i]); }
    return lo.slice(0, -1).concat(hi.slice(0, -1));
  }

  function rad(k) { return sliders[k].value * Math.PI / 180; }

  // punto del mondo (z verso l'alto) -> schermo, con la scena centrata
  function proj(p, W, H, s) { return G.project(cam, [p[0], p[1], p[2] - MID], W, H, s); }

  // ombra di un punto sul piano z = 0
  function shadow(p) {
    if (light === 'sole') return [p[0], p[1], 0];
    var k = ZL / (ZL - p[2]);
    return [p[0] * k, p[1] * k, 0];
  }

  function draw() {
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H = f.H;
    var s = Math.min(W, H) / 11;
    var axz = rad('xz'), ayz = rad('yz');

    var P = K.V.map(function (v) {
      var p = G.rot(v, 0, 2, axz);
      p = G.rot(p, 1, 2, ayz);
      return [p[0], p[1], p[2] + ZC];
    });
    var Sh = P.map(shadow);
    var S = P.map(function (p) { return proj(p, W, H, s); });
    var SS = Sh.map(function (p) { return proj(p, W, H, s); });

    // il piano di Flatland
    var corners = [[-FLOOR, -FLOOR, 0], [FLOOR, -FLOOR, 0], [FLOOR, FLOOR, 0], [-FLOOR, FLOOR, 0]]
      .map(function (p) { return proj(p, W, H, s); });
    ctx.save();
    ctx.beginPath();
    corners.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
    ctx.fillStyle = '#ece3cf'; ctx.fill();
    ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 1; ctx.stroke();
    ctx.clip();
    // una trama leggera, per far capire che e' un piano
    ctx.strokeStyle = 'rgba(29,37,51,0.06)';
    for (var g = -FLOOR; g <= FLOOR + 1e-9; g += FLOOR / 4) {
      var a1 = proj([g, -FLOOR, 0], W, H, s), b1 = proj([g, FLOOR, 0], W, H, s);
      var a2 = proj([-FLOOR, g, 0], W, H, s), b2 = proj([FLOOR, g, 0], W, H, s);
      ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(b1.x, b1.y); ctx.moveTo(a2.x, a2.y); ctx.lineTo(b2.x, b2.y); ctx.stroke();
    }
    // l'ombra: l'unione delle ombre delle 6 facce, tutta dello stesso grigio
    ctx.fillStyle = 'rgba(29,37,51,0.16)';
    // l'ombra di un solido convesso e' convessa: basta l'inviluppo dei vertici in ombra
    var hull = convexHull(SS);
    ctx.beginPath();
    hull.forEach(function (q, i) { if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
    ctx.fill();
    // gli spigoli dell'ombra, con il colore della loro direzione
    K.E.forEach(function (e) { G.seg(ctx, SS[e[0]], SS[e[1]], C[G.AXES[e[2]]], 2, 0.9, null); });
    SS.forEach(function (q) {
      ctx.beginPath(); ctx.arc(q.x, q.y, 2.4, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.globalAlpha = 0.7; ctx.fill(); ctx.globalAlpha = 1;
    });
    ctx.restore();
    var lab = proj([FLOOR - 0.3, -FLOOR + 0.3, 0], W, H, s);
    ctx.save();
    ctx.font = 'italic 13px ' + G.serif(); ctx.fillStyle = 'rgba(29,37,51,0.55)'; ctx.textAlign = 'right';
    ctx.fillText('Flatland', lab.x, lab.y);
    ctx.restore();

    // i raggi di luce: dalla lampada (o dall'alto) fino all'ombra, passando per i vertici
    var top = light === 'lampada' ? [0, 0, ZL] : null;
    P.forEach(function (p, i) {
      var from = top ? proj(top, W, H, s) : proj([p[0], p[1], ZL], W, H, s);
      G.seg(ctx, from, SS[i], '#d99a1e', 1, 0.22, [3, 4]);
    });
    if (top) {
      var L = proj(top, W, H, s);
      var grd = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, 22);
      grd.addColorStop(0, 'rgba(255,214,120,0.9)'); grd.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(L.x, L.y, 22, 0, 2 * Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(L.x, L.y, 5, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
    }

    // il cubo: facce trasparenti e spigoli, dal piu' lontano al piu' vicino
    var items = [];
    FACES.forEach(function (fc) {
      var d = 0; fc.forEach(function (i) { d += S[i].d; });
      items.push({ f: fc, d: d / 4 + 0.03 });
    });
    K.E.forEach(function (e) { items.push({ e: e, d: (S[e[0]].d + S[e[1]].d) / 2 }); });
    items.sort(function (a, b) { return b.d - a.d; });
    items.forEach(function (it) {
      if (it.f) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = '#c9cfd9';
        ctx.beginPath();
        it.f.forEach(function (i, k) { if (k) ctx.lineTo(S[i].x, S[i].y); else ctx.moveTo(S[i].x, S[i].y); });
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        G.seg(ctx, S[it.e[0]], S[it.e[1]], C[G.AXES[it.e[2]]], 3, 1, null);
      }
    });
    S.forEach(function (q) {
      ctx.beginPath(); ctx.arc(q.x, q.y, 3.2, 0, 2 * Math.PI); ctx.fillStyle = C.ink; ctx.fill();
    });
  }

  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  Object.keys(sliders).forEach(function (k) { sliders[k].addEventListener('input', request); });
  G.segmented(box, 'data-luce', function (v) { light = v; request(); });

  // Animazione: il cubo ruota da solo, soprattutto nel piano XZ
  var playing = false, last = 0;
  function wrap(v) { return ((v + 180) % 360 + 360) % 360 - 180; }
  function tick(t) {
    if (!playing) return;
    var dt = last ? t - last : 0; last = t;
    sliders.xz.value = wrap(+sliders.xz.value + dt * 0.03);
    sliders.yz.value = wrap(+sliders.yz.value + dt * 0.011);
    draw();
    requestAnimationFrame(tick);
  }
  function setPlaying(on) {
    playing = on; last = 0;
    playBtn.textContent = on ? '❚❚ Pausa' : '▶ Ruota da solo';
    playBtn.classList.toggle('on', on);
    if (on) requestAnimationFrame(tick);
  }
  playBtn.addEventListener('click', function () { setPlaying(!playing); });
  resetBtn.addEventListener('click', function () {
    setPlaying(false);
    sliders.xz.value = 0; sliders.yz.value = 0;
    cam.yaw = -0.55; cam.pitch = 0.42;
    request();
  });

  request();
})();
