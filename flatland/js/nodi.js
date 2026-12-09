/* Nodi che si sciolgono.
   - Trifoglio: per scioglierlo basta cambiare un incrocio (il tratto sopra deve passare sotto).
     Nello spazio i due tratti si urtano; nella quarta dimensione il tratto si sposta in w (rosso),
     passa accanto all'altro e torna. Poi il nodo, ormai sciolto, si distende in un anello.
   - Anelli concatenati: il secondo anello si sposta verso destra; nello spazio urta il primo,
     nella quarta dimensione gli passa accanto.
   - "Con un taglio": restando nello spazio, il filo attraversa se stesso.
   La sequenza del trifoglio e' stata controllata numericamente: nelle fasi permesse due tratti diversi
   del tubo restano sempre a distanza maggiore del suo spessore. */
(function () {
  'use strict';
  var G = window.Geo, C = G.COL;
  var root = document.getElementById('nodi');
  if (!root) return;
  // nella sezione c'e' anche l'8 nel piano (nodo-piano.js): qui si usa solo la scheda dei nodi
  root = root.querySelector('.card[data-nodi]') || root;
  var cv = root.querySelector('canvas');
  var slider = root.querySelector('input[name=t]');
  var readout = root.querySelector('.readout');
  var status = root.querySelector('.status');

  var kind = 'trifoglio';  // trifoglio | anelli | falso
  var mode = 'no';         // no | si | taglio
  var FRONT = '#efe4cc', DARK = '#5b6475';
  var RT = 0.19;           // raggio del tubo
  var cam = { yaw: -0.35, pitch: 0.95, dist: 26, minPitch: -1.5, maxPitch: 1.5 };

  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function smooth(x) { x = clamp01(x); return x * x * (3 - 2 * x); }

  // ---------- Trifoglio ----------
  var T1 = 1.822, T2 = 4.451;  // l'incrocio da cambiare: tratto sopra (T1) e tratto sotto (T2)
  var BW = 0.45, SW = 1.45, H = 1.8, R = 2.6, T0 = 3.2, D = 0.5, WM = 0.8;
  var PCONTACT = 0.35;         // nello spazio i tubi si toccano qui
  function bump(t, c) {
    var d = Math.atan2(Math.sin(t - c), Math.cos(t - c));
    if (Math.abs(d) >= BW) return 0;
    var k = Math.cos(Math.PI * d / (2 * BW));
    return k * k;
  }
  // altezze "a scendere": da T0 in avanti il filo passa sempre sotto i tratti gia' percorsi
  function zdesc(t) {
    var u = ((t - T0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    if (u < 2 * Math.PI - D) return H * (1 - 2 * u / (2 * Math.PI - D));
    return H * (-1 + 2 * smooth((u - (2 * Math.PI - D)) / D));
  }
  function trefoil(t, ph) {
    var x = Math.sin(t) + 2 * Math.sin(2 * t), y = Math.cos(t) - 2 * Math.cos(2 * t), z = -Math.sin(3 * t);
    z += SW * ph.p * (bump(t, T2) - bump(t, T1));
    var w = WM * ph.wf * bump(t, T1);
    z = (1 - ph.q1) * z + ph.q1 * zdesc(t);
    x = (1 - ph.q2) * x + ph.q2 * R * Math.cos(t);
    y = (1 - ph.q2) * y + ph.q2 * R * Math.sin(t);
    z *= 1 - ph.q3;
    if (ph.sc) { x *= ph.sc; y *= ph.sc; }   // nodo allentato: i lacci si allargano, gli incroci restano
    return { p: [x, y, z], w: w };
  }

  // ---------- Anelli concatenati ----------
  var XC = 0.61;               // nello spazio gli anelli si toccano qui
  function ringA(t) { return { p: [-0.5 + Math.cos(t), Math.sin(t), 0], w: 0 }; }
  function ringB(t, ph) { return { p: [0.5 + ph.X + Math.cos(t), 0, Math.sin(t)], w: ph.w }; }

  // Fasi a partire dal cursore.
  function phases() {
    var t = +slider.value / 100;
    // falso nodo: il trifoglio con un incrocio gia' cambiato. Si scioglie restando nello spazio
    // (sono le ultime fasi del trifoglio, gia' controllate: il filo non tocca mai se stesso)
    if (kind === 'falso') {
      return { p: 1, wf: 0, q1: smooth((t - 0.1) / 0.25), q2: smooth((t - 0.38) / 0.4), q3: smooth((t - 0.8) / 0.2), t: t };
    }
    if (kind === 'trifoglio') {
      if (mode === 'no') {
        // piu' tentativi: si spinge fino all'urto, si torna indietro, si allenta il nodo e si riprova
        var PMAX = PCONTACT - 0.02, pp, tryN = 0;
        if (t < 0.26) { pp = PMAX * smooth((t - 0.05) / 0.19); tryN = 1; }
        else {
          var u = (t - 0.26) / 0.2, k = Math.floor(u);   // tentativi 2, 3, 4 (ognuno lungo 0.2)
          if (k > 2) { pp = PMAX; tryN = 4; }
          else { var f = u - k; pp = PMAX * (1 - 0.8 * Math.pow(Math.sin(Math.PI * f), 2)); tryN = 2 + k; }
        }
        // piccolo rimbalzo appena dopo ogni urto
        var hit = [0.24, 0.46, 0.66, 0.86].reduce(function (a, h) {
          var d = t - h; return d > 0 && d < 0.035 ? a + 0.03 * Math.sin(Math.PI * d / 0.035) : a;
        }, 0);
        var sc = 1 + 0.35 * smooth((t - 0.3) / 0.12) * (1 - smooth((t - 0.88) / 0.1));
        return { p: pp - hit, wf: 0, q1: 0, q2: 0, q3: 0, sc: sc, t: t, tryN: tryN, attempt: t >= 0.9 };
      }
      var p = smooth((t - 0.08) / 0.32);
      return { p: p, wf: mode === 'si' ? Math.sin(Math.PI * p) : 0,
        q1: smooth((t - 0.42) / 0.16), q2: smooth((t - 0.6) / 0.25), q3: smooth((t - 0.87) / 0.13), t: t };
    }
    if (mode === 'no') {
      var ta = clamp01((t - 0.6) / 0.4);
      return { X: (XC - 0.06) * smooth((t - 0.1) / 0.5) + 0.06 * Math.sin(Math.PI * ta), w: 0, t: t, attempt: t >= 0.6 };
    }
    var X = 2.8 * smooth((t - 0.1) / 0.8);
    var w = mode === 'si' && X > 0.2 && X < 1.8 ? 0.9 * Math.sin(Math.PI * (X - 0.2) / 1.6) : 0;
    return { X: X, w: w, t: t };
  }

  // Tubo intorno a una curva chiusa (riferimento che ruota il meno possibile lungo la curva).
  // Aggiunge a "items" un quadrilatero per ogni pezzetto di superficie rivolto verso chi guarda,
  // con la normale esterna esatta (dal centro del tubo verso la superficie).
  var LX = 0.35, LY = -0.55, LZ = 0.75, LL = Math.hypot(LX, LY, LZ); LX /= LL; LY /= LL; LZ /= LL;
  function tube(curve, N, NT, items, view) {
    var P = [], i, j;
    for (i = 0; i < N; i++) P.push(curve(2 * Math.PI * i / N));
    var T = P.map(function (q, i) {
      var a = P[(i + N - 1) % N].p, b = P[(i + 1) % N].p;
      var v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    });
    var n = Math.abs(T[0][2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], F = [];
    for (i = 0; i < N; i++) {
      var k = G.dot(n, T[i]);
      n = [n[0] - k * T[i][0], n[1] - k * T[i][1], n[2] - k * T[i][2]];
      var nl = Math.hypot(n[0], n[1], n[2]) || 1;
      n = [n[0] / nl, n[1] / nl, n[2] / nl];
      var b = [T[i][1] * n[2] - T[i][2] * n[1], T[i][2] * n[0] - T[i][0] * n[2], T[i][0] * n[1] - T[i][1] * n[0]];
      F.push([n, b]);
    }
    // Dopo un giro il riferimento torna ruotato di un angolo: lo distribuisco lungo il tubo (niente cuciture).
    var k0 = G.dot(n, T[0]), ne = [n[0] - k0 * T[0][0], n[1] - k0 * T[0][1], n[2] - k0 * T[0][2]];
    var twist = Math.atan2(G.dot(ne, F[0][1]), G.dot(ne, F[0][0]));
    var S = [], NR = [];   // punti sullo schermo e normali esterne
    for (i = 0; i < N; i++) {
      var rs = [], rn = [], c = P[i].p, off = -twist * i / N;
      for (j = 0; j < NT; j++) {
        var a = 2 * Math.PI * j / NT + off, ca = Math.cos(a), sa = Math.sin(a);
        var u = [ca * F[i][0][0] + sa * F[i][1][0], ca * F[i][0][1] + sa * F[i][1][1], ca * F[i][0][2] + sa * F[i][1][2]];
        rn.push(u);
        rs.push(G.project(cam, [c[0] + RT * u[0], c[1] + RT * u[1], c[2] + RT * u[2]], view.W, view.H, view.s));
      }
      S.push(rs); NR.push(rn);
    }
    for (i = 0; i < N; i++) {
      var i1 = (i + 1) % N, wq = (P[i].w + P[i1].w) / 2;
      for (j = 0; j < NT; j++) {
        var j1 = (j + 1) % NT, A = NR[i][j], B = NR[i1][j], Cn = NR[i1][j1], D = NR[i][j1];
        var nx = A[0] + B[0] + Cn[0] + D[0], ny = A[1] + B[1] + Cn[1] + D[1], nz = A[2] + B[2] + Cn[2] + D[2];
        var l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        // stessa rotazione della vista di Geo.project: la faccia e' visibile se la normale guarda verso di noi
        if (view.cp * (view.syw * nx + view.cyw * ny) - view.sp * nz >= 0.02) continue;
        var q = [S[i][j], S[i1][j], S[i1][j1], S[i][j1]];
        var lam = nx * LX + ny * LY + nz * LZ;
        // dove il tubo e' spostato in w lo disegno sopra all'altro: i due tratti non si toccano, quindi non
        // deve sembrare che si compenetrino
        var bias = 8 * Math.min(1, Math.abs(wq) / 0.4);
        items.push({ q: q, d: q[0].d + q[1].d + q[2].d + q[3].d - bias, light: 0.62 + 0.38 * Math.max(-0.4, lam), w: wq });
      }
    }
  }
  var colCache = {};
  function colorFor(w, light) {
    var lv = Math.round(light * 48), wl = Math.round(Math.max(-1, Math.min(1, w / 0.6)) * 24), key = wl + '_' + lv;
    if (colCache[key]) return colCache[key];
    var col = wl === 0 ? G.mix(FRONT, FRONT, 0, lv / 48) : G.mix(FRONT, wl > 0 ? C.w : DARK, Math.abs(wl) / 24, lv / 48);
    return (colCache[key] = col);
  }

  function draw() {
    var f = G.fitCanvas(cv), ctx = f.ctx, W = f.W, H2 = f.H;
    var ph = phases(), items = [];
    var s = Math.min(W, H2) / (kind === 'anelli' ? 6.2 : 7.4);
    var view = { W: W, H: H2, s: s, cyw: Math.cos(cam.yaw), syw: Math.sin(cam.yaw), cp: Math.cos(cam.pitch), sp: Math.sin(cam.pitch) };
    if (kind !== 'anelli') {
      tube(function (t) { return trefoil(t, ph); }, 360, 16, items, view);
    } else {
      var sh = -ph.X / 2;   // la coppia resta al centro del disegno
      tube(function (t) { var q = ringA(t); q.p[0] += sh; return q; }, 160, 16, items, view);
      tube(function (t) { var q = ringB(t, ph); q.p[0] += sh; return q; }, 160, 16, items, view);
    }
    // pittore: prima i pezzi lontani
    items.sort(function (x, y) { return y.d - x.d; });
    ctx.lineJoin = 'round'; ctx.lineWidth = 0.9;
    for (var m = 0; m < items.length; m++) {
      var it = items[m], q = it.q, col = colorFor(it.w, it.light);
      ctx.beginPath();
      ctx.moveTo(q[0].x, q[0].y); ctx.lineTo(q[1].x, q[1].y); ctx.lineTo(q[2].x, q[2].y); ctx.lineTo(q[3].x, q[3].y);
      ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = col; ctx.stroke();   // chiude le fessure tra i pezzetti
    }
    explain(ph);
  }

  function explain(ph) {
    var msg = '', st = '', t = ph.t;
    if (kind === 'falso') {
      if (t < 0.1) msg = 'Questo filo sembra un <b>trifoglio</b>: tre incroci, come prima. Ma guarda bene: in uno dei tre ' +
        'il tratto passa <b>sotto</b> invece che sopra. &Egrave; davvero annodato?';
      else if (ph.q2 < 0.001) msg = 'Tiriamo il filo <b>restando nello spazio</b>, senza tagli e senza quarta dimensione&hellip;';
      else if (ph.q3 < 0.999) msg = '&hellip;nessun tratto deve attraversare l&rsquo;altro: il filo si allarga e si distende&hellip;';
      else {
        msg = 'Era un <b>falso nodo</b>: si &egrave; sciolto restando nello spazio. Dal disegno non sempre si capisce se un filo ' +
          '&egrave; annodato: per questo servono strumenti come i tre stili della spiegazione qui sotto.';
        st = 'falso nodo: ✔ sciolto (era già un anello)';
      }
    } else if (kind === 'trifoglio') {
      if (t < 0.08) msg = 'Ecco il <b>nodo a trifoglio</b>: un filo chiuso con tre incroci. Per scioglierlo basta ' +
        'cambiare un incrocio: il tratto che passa <b>sopra</b> deve finire <b>sotto</b>';
      else if (mode === 'no') {
        if (ph.attempt) {
          msg = '<span class="warn">&#9888; <b>Non si scioglie!</b> Restando nello spazio i due tratti del filo si urtano: ' +
            'per passare uno accanto all’altro serve la quarta dimensione (oppure un taglio).</span>';
          st = 'nodo: ✘ ancora annodato';
        } else if (ph.tryN === 1) msg = '<b>Primo tentativo.</b> Spingiamo il tratto in alto verso il basso, attraverso l’incrocio… ' +
          'ma urta il tratto di sotto';
        else if (ph.tryN === 2) msg = '<b>Secondo tentativo.</b> Torniamo indietro e <b>allentiamo il nodo</b>: i lacci si allargano… ' +
          'ma all’incrocio i due tratti si urtano ancora';
        else if (ph.tryN === 3) msg = '<b>Terzo tentativo.</b> Prendiamo la rincorsa e spingiamo più forte…';
        else msg = '<b>Ultimo tentativo.</b> Ancora una spinta… niente da fare: un tratto non può passare attraverso l’altro';
      } else if (ph.p < 0.999) {
        msg = mode === 'si'
          ? 'Il tratto si sposta nella <b>quarta dimensione</b> (rosso): passa accanto all’altro tratto <b>senza toccarlo</b>…'
          : 'Restando nello spazio il filo deve <b>attraversare se stesso</b>: è come tagliarlo e ricucirlo…';
      } else if (ph.q2 < 0.001) msg = 'L’incrocio è cambiato: ora il filo si può sciogliere <b>restando nello spazio</b>…';
      else if (ph.q3 < 0.999) msg = '…tiriamo il filo e lo distendiamo…';
      else {
        msg = mode === 'si'
          ? 'Il trifoglio è diventato un <b>anello semplice</b>: con la quarta dimensione il nodo si è sciolto senza tagliare il filo'
          : 'Il nodo si è sciolto, ma solo perché il filo ha <b>attraversato se stesso</b>';
        st = 'nodo: ✔ sciolto';
      }
    } else {
      if (t < 0.1) msg = 'Due anelli <b>concatenati</b>. Proviamo a separarli tirando il secondo anello verso destra';
      else if (mode === 'no') {
        if (ph.attempt) {
          msg = '<span class="warn">&#9888; <b>Non si separano!</b> Restando nello spazio gli anelli si urtano: ' +
            'per passare uno accanto all’altro serve la quarta dimensione (oppure un taglio).</span>';
          st = 'anelli: ✘ ancora concatenati';
        } else msg = 'Tiriamo il secondo anello verso destra…';
      } else if (ph.X < 2.799) {
        msg = mode === 'si'
          ? 'Il secondo anello si sposta nella <b>quarta dimensione</b> (rosso) e passa accanto al primo <b>senza toccarlo</b>…'
          : 'Restando nello spazio il secondo anello deve <b>attraversare</b> il primo…';
      } else {
        msg = mode === 'si' ? 'Gli anelli sono <b>separati</b>: con la quarta dimensione non è servito nessun taglio'
          : 'Gli anelli sono separati, ma solo perché uno ha <b>attraversato</b> l’altro';
        st = 'anelli: ✔ separati';
      }
    }
    readout.innerHTML = msg;
    status.textContent = st;
    status.classList.toggle('ok', st.indexOf('✔') >= 0);
    status.classList.toggle('ko', st.indexOf('✘') >= 0);
  }

  var request = G.redrawer(draw, [cv]);
  G.orbit(cv, cam, request);
  slider.addEventListener('input', request);
  var modeBox = root.querySelector('.seg[aria-label="Come provare"]');
  G.segmented(root, 'data-nodo', function (v) {
    kind = v; slider.value = 0;
    // il falso nodo si scioglie da solo nello spazio: la scelta del modo non serve
    if (modeBox) modeBox.style.display = v === 'falso' ? 'none' : '';
    request();
  });
  G.segmented(root, 'data-modo', function (v) { mode = v; slider.value = 0; request(); });
  G.animator(slider, root.querySelector('.play'), 0.12, draw, ['▶ Prova a sciogliere', '❚❚ Pausa']);
  request();
})();
