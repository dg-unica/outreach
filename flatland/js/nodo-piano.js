/* Sezione 12, prima animazione: l'analogia un gradino piu' in basso.
   Un filo chiuso a forma di 8 nel piano di Flatland. Nel piano non diventa un anello
   (si puo' deformare quanto si vuole, ma senza punte l'incrocio non sparisce: il numero
   di giri della tangente vale 0 per l'8 e 1 per l'anello). Nello spazio invece:
   1. un tratto vicino all'incrocio si solleva (arancione = fuori dal piano, direzione z);
   2. meta' del filo si rovescia attorno all'asse dell'8, come una pagina;
   3. il filo si distende in un anello e torna nel piano.
   La sequenza e' stata controllata numericamente: due tratti lontani del filo restano
   sempre a distanza maggiore di 0.24 (l'8 e' largo 4.8). */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var box = document.getElementById('nodo-piano');
  if (!box) return;
  var cv = box.querySelector('canvas');
  var slider = box.querySelector('input[name=s]');
  var readout = box.querySelector('.readout');
  var status = box.querySelector('.status');
  var mode = 'piano';   // piano | spazio
  var cam = { yaw: -0.45, pitch: 0.6, dist: 22, minPitch: 0.05, maxPitch: 1.5 };

  var A = 2.4, B = 1.1, H = 0.8, BW = 0.7, B2 = 1.3, R0 = 0, R1 = 0.6;
  var FX = 3.0, FY = 1.9;   // mezze misure del pezzo di piano disegnato
  var N = 360;
  var STRING = '#5b6475';

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function sm(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function bump(t, c) {
    var d = Math.atan2(Math.sin(t - c), Math.cos(t - c));
    if (Math.abs(d) >= BW) return 0;
    var k = Math.cos(Math.PI * d / (2 * BW));
    return k * k;
  }

  function point(t, T) {
    var x = A * Math.cos(t), y = B * Math.sin(2 * t), z = 0;
    if (mode === 'piano') {
      // il Quadrato stringe l'ansa di destra: diventa piccola, ma l'incrocio resta
      if (x > 0) { var k = 1 - 0.86 * sm((T - 0.08) / 0.62); x *= k; y *= k; }
      return [x, y, 0];
    }
    var lam = sm(T / 0.15), phi = -Math.PI * sm((T - 0.15) / 0.45);
    var q1 = sm((T - 0.6) / 0.25), q2 = sm((T - 0.8) / 0.2);
    z = H * lam * bump(t, 3 * Math.PI / 2);
    var a = phi * sm((x - R0) / (R1 - R0)), ca = Math.cos(a), sa = Math.sin(a);
    var y2 = y * ca - z * sa, z2 = y * sa + z * ca;
    return [x, (1 - q1) * y2 - q1 * B2 * Math.sin(t), (1 - q2) * z2];
  }

  function draw() {
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H0 = f.H;
    var s = Math.min(W, H0) / 5.0;
    var T = +slider.value / 100;
    function pr(p) { return G.project(cam, p, W, H0, s); }

    var P = [], i;
    for (i = 0; i < N; i++) P.push(point(2 * Math.PI * i / N, T));
    var S = P.map(pr);
    // il filo diviso in pezzi di RUN segmenti: ogni pezzo ha il suo bordo chiaro (per vedere chi passa sopra),
    // disegnato a estremi tagliati, cosi' non copre il pezzo vicino
    var RUN = 8, segs = [];
    for (i = 0; i < N; i += RUN) {
      var pts = [], zs = [], dsum = 0;
      for (var k2 = 0; k2 <= RUN; k2++) { var m = (i + k2) % N; pts.push(S[m]); zs.push(P[m][2]); dsum += S[m].d; }
      var zm = zs.reduce(function (u, v) { return u + v; }, 0) / zs.length;
      segs.push({ pts: pts, zs: zs, z: zm, d: dsum / pts.length });
    }
    function strokeSeg(g, alpha) {
      var k3;
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      // nel piano l'incrocio e' un vero incrocio: il bordo chiaro serve solo fuori dal piano
      if (g.zs.some(function (v) { return Math.abs(v) > 0.02; })) {
        ctx.strokeStyle = '#f6f2e8'; ctx.lineWidth = 10;
        ctx.beginPath();
        g.pts.forEach(function (q, k) { if (k) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
        ctx.stroke();
      }
      ctx.lineCap = 'round'; ctx.lineWidth = 5.2;
      for (k3 = 0; k3 < g.pts.length - 1; k3++) {
        ctx.strokeStyle = G.mix(STRING, C.z, Math.min(1, Math.abs((g.zs[k3] + g.zs[k3 + 1]) / 2) / 0.7));
        ctx.beginPath(); ctx.moveTo(g.pts[k3].x, g.pts[k3].y); ctx.lineTo(g.pts[k3 + 1].x, g.pts[k3 + 1].y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    segs.sort(function (p, q) { return q.d - p.d; });

    // sotto il piano: visto attraverso il piano, piu' tenue
    segs.forEach(function (g) { if (g.z < -1e-3) strokeSeg(g, 0.6); });

    // il piano di Flatland
    var corners = [[-FX, -FY, 0], [FX, -FY, 0], [FX, FY, 0], [-FX, FY, 0]].map(pr);
    ctx.beginPath();
    corners.forEach(function (q, k) { if (k) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); });
    ctx.closePath();
    ctx.fillStyle = 'rgba(236,227,207,0.7)'; ctx.fill();
    ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 1; ctx.stroke();
    var lab = pr([FX - 0.25, -FY + 0.3, 0]);
    ctx.font = 'italic 13px ' + G.serif(); ctx.fillStyle = 'rgba(29,37,51,0.55)'; ctx.textAlign = 'right';
    ctx.fillText('Flatland', lab.x, lab.y);

    // l'ombra sul piano dei tratti sollevati
    ctx.strokeStyle = 'rgba(29,37,51,0.18)'; ctx.lineWidth = 2;
    ctx.beginPath();
    var on = false;
    for (i = 0; i <= N; i++) {
      var p = P[i % N];
      if (Math.abs(p[2]) > 0.02) {
        var q = pr([p[0], p[1], 0]);
        if (on) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
        on = true;
      } else on = false;
    }
    ctx.stroke();

    // il filo nel piano e sopra il piano
    segs.forEach(function (g) { if (g.z >= -1e-3) strokeSeg(g, 1); });

    messages(T);
  }

  function messages(T) {
    var msg = '', st = '';
    if (T < 0.06) msg = 'Un filo chiuso a forma di <b>8</b> nel piano di Flatland. Riusciamo a trasformarlo in un anello, senza incroci?';
    else if (mode === 'piano') {
      if (T < 0.72) msg = 'Il Quadrato tira il filo e stringe l&rsquo;ansa di destra&hellip;';
      else {
        msg = '<span class="warn">&#9888; <b>Non si scioglie!</b> L&rsquo;ansa diventa piccolissima, ma l&rsquo;incrocio resta. ' +
          'Per farla sparire il filo dovrebbe piegarsi a punta, e nel piano non c&rsquo;&egrave; un &ldquo;sopra&rdquo; per passare.</span>';
        st = '8: ✘ ancora annodato';
      }
    } else if (T < 0.15) msg = 'Usiamo la terza direzione: vicino all&rsquo;incrocio un tratto si <b>solleva</b> dal piano (arancione)&hellip;';
    else if (T < 0.6) msg = 'Met&agrave; del filo si <b>rovescia</b> nello spazio, come una pagina che si gira&hellip;';
    else if (T < 0.999) msg = '&hellip;e il filo si distende e torna nel piano: l&rsquo;incrocio non c&rsquo;&egrave; pi&ugrave;.';
    else {
      msg = 'Ora &egrave; un <b>anello</b>, senza incroci: nello spazio il filo non ha mai toccato se stesso e non &egrave; servito nessun taglio.';
      st = '8: ✔ sciolto';
    }
    readout.innerHTML = msg;
    status.textContent = st;
    status.classList.toggle('ok', st.indexOf('✔') >= 0);
    status.classList.toggle('ko', st.indexOf('✘') >= 0);
  }

  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  G.segmented(box, 'data-piano', function (v) { mode = v; slider.value = 0; request(); });
  G.animator(slider, box.querySelector('.play'), 0.1, draw, ['▶ Prova a sciogliere', '❚❚ Pausa']);
  request();
})();
