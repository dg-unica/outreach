/* Geometria e disegno condivisi da tutti gli elementi interattivi.
   Niente librerie esterne: la pagina funziona anche aperta con un doppio clic (offline). */
/* Quando si ricarica la pagina, tutti i cursori e le caselle tornano ai valori iniziali
   (il browser altrimenti ricorderebbe le posizioni lasciate prima). geom.js viene caricato
   per primo, quindi il reset avviene prima che le animazioni leggano i valori. */
(function () {
  function resetInputs() {
    Array.prototype.forEach.call(document.querySelectorAll('input'), function (el) {
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = el.defaultChecked;
      else el.value = el.defaultValue;
    });
  }
  resetInputs();
  // Se il browser mostra la pagina dalla sua memoria (tasto "indietro"), la ricarichiamo da capo.
  window.addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
})();

window.Geo = (function () {
  'use strict';

  // Regola dei colori: una direzione = un colore, sempre.
  var COL = {
    x: '#2c558f', y: '#1f9e89', z: '#d99a1e', w: '#ba271a',
    ink: '#1d2533', muted: '#646b78', paper: '#f6f2e8', canvas: '#fbf8f1'
  };
  var AXES = ['x', 'y', 'z', 'w'];

  // Rotazione nel piano delle coordinate i, j (funziona in qualunque dimensione).
  function rot(v, i, j, a) {
    var c = Math.cos(a), s = Math.sin(a), r = v.slice();
    r[i] = c * v[i] - s * v[j];
    r[j] = s * v[i] + c * v[j];
    return r;
  }

  // Cubo n-dimensionale di lato 2 centrato nell'origine.
  // Spigoli: [indice A, indice B, direzione] (la direzione decide il colore).
  function hypercube(n) {
    var V = [], E = [], m, k;
    for (m = 0; m < (1 << n); m++) {
      var v = [];
      for (k = 0; k < n; k++) v.push((m >> k) & 1 ? 1 : -1);
      V.push(v);
    }
    for (m = 0; m < V.length; m++)
      for (k = 0; k < n; k++) {
        var b = m ^ (1 << k);
        if (b > m) E.push([m, b, k]);
      }
    return { V: V, E: E };
  }

  function lerp(a, b, t) {
    return a.map(function (x, i) { return x + t * (b[i] - x); });
  }

  // Proiezione prospettica 3D -> schermo. Mondo: z verso l'alto.
  // Restituisce x, y sullo schermo, d = profondita' (piu' grande = piu' lontano), k = fattore prospettico.
  function project(cam, p, W, H, s) {
    var q = rot(p, 0, 1, cam.yaw);
    q = rot(q, 1, 2, cam.pitch);
    var k = cam.dist / (cam.dist + q[1]);
    return { x: W / 2 + q[0] * k * s, y: H / 2 - q[2] * k * s, d: q[1], k: k };
  }

  // Adatta il canvas alla sua dimensione a schermo (nitido anche su schermi retina).
  function fitCanvas(cv) {
    var dpr = window.devicePixelRatio || 1;
    var r = cv.getBoundingClientRect();
    var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    var ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    return { ctx: ctx, W: r.width, H: r.height };
  }

  // Trascinare con mouse o dito ruota la vista.
  function orbit(cv, cam, onChange) {
    var drag = null;
    cv.addEventListener('pointerdown', function (e) {
      drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch };
      cv.setPointerCapture(e.pointerId);
      cv.classList.add('grabbing');
    });
    cv.addEventListener('pointermove', function (e) {
      if (!drag) return;
      cam.yaw = drag.yaw + (e.clientX - drag.x) * 0.01;
      cam.pitch = Math.max(cam.minPitch, Math.min(cam.maxPitch, drag.pitch + (e.clientY - drag.y) * 0.01));
      onChange();
    });
    function end() { drag = null; cv.classList.remove('grabbing'); }
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
  }

  // Ridisegna al massimo una volta per fotogramma, e quando cambia la dimensione.
  function redrawer(draw, canvases) {
    var pending = false;
    function request() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; draw(); });
    }
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(request);
      canvases.forEach(function (c) { ro.observe(c); });
    } else {
      window.addEventListener('resize', request);
    }
    return request;
  }

  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  // Disegna un segmento colorato secondo la sua direzione.
  function seg(ctx, A, B, color, width, alpha, dash) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
    ctx.restore();
  }

  function dot(a, b) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }

  // Trasformazione ortogonale (riflessione di Householder) che porta la direzione d
  // sull'ultimo asse: serve a far entrare un oggetto "per un vertice", "per uno spigolo", ...
  function alignToLast(d) {
    var n = d.length, len = Math.sqrt(dot(d, d));
    var v = d.map(function (x, i) { return x / len - (i === n - 1 ? 1 : 0); });
    var vv = dot(v, v);
    if (vv < 1e-12) return function (p) { return p.slice(); };
    return function (p) {
      var k = 2 * dot(v, p) / vv;
      return p.map(function (x, i) { return x - k * v[i]; });
    };
  }

  // Disegna una superficie fatta di quadrilateri (algoritmo del pittore).
  // quads: [{P: [4 punti 3D], fill: funzione(luce, latoDavanti) -> colore, stroke}]
  function drawMesh(ctx, cam, quads, W, H, s, light) {
    var L = light || [0.35, -0.55, 0.75];
    var ll = Math.sqrt(dot(L, L)); L = L.map(function (x) { return x / ll; });
    var items = quads.map(function (q) {
      var S = q.P.map(function (p) { return project(cam, p, W, H, s); });
      // normale nello spazio della camera
      var A = q.P[0], B = q.P[1], D = q.P[3];
      var u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
      var nrm = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      var nl = Math.sqrt(dot(nrm, nrm)) || 1;
      nrm = nrm.map(function (x) { return x / nl; });
      var nc = rot(rot(nrm, 0, 1, cam.yaw), 1, 2, cam.pitch);
      var front = nc[1] < 0; // la normale guarda verso chi osserva
      var lam = Math.abs(dot(nrm, L));
      var d = (S[0].d + S[1].d + S[2].d + S[3].d) / 4;
      return { S: S, d: d, q: q, lam: lam, front: front };
    });
    items.sort(function (a, b) { return b.d - a.d; });
    items.forEach(function (it) {
      if (it.q.cull && !it.front) return; // superfici chiuse: non disegnare le facce nascoste
      ctx.beginPath();
      it.S.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = it.q.fill(0.55 + 0.45 * it.lam, it.front);
      ctx.fill();
      ctx.strokeStyle = it.q.stroke || ctx.fillStyle;
      ctx.lineWidth = it.q.stroke ? 0.6 : 0.8;
      ctx.stroke();
    });
  }

  // Mescola due colori esadecimali (t tra 0 e 1), con fattore di luce.
  function mix(c1, c2, t, light) {
    var a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16), k = light == null ? 1 : light;
    function ch(sh) {
      var x = ((a >> sh) & 255) * (1 - t) + ((b >> sh) & 255) * t;
      return Math.round(Math.min(255, x * k));
    }
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  }

  // Collega un cursore e un pulsante "Anima" che lo fa scorrere da min a max.
  // pauses (facoltativo): funzione che restituisce i valori dello slider in cui
  // l'animazione si ferma un attimo, e per quanti millisecondi: [[valore, ms], ...].
  function animator(slider, button, speed, onFrame, labels, pauses) {
    var playing = false, last = 0, holdUntil = 0;
    var lb = labels || ['▶ Anima', '❚❚ Pausa'];
    var min = +slider.min, max = +slider.max;
    function stop() { playing = false; button.textContent = lb[0]; button.classList.remove('on'); }
    function tick(t) {
      if (!playing) return;
      if (t < holdUntil) { last = t; requestAnimationFrame(tick); return; }
      var dt = last ? Math.min(t - last, 50) : 0; last = t;
      var v0 = +slider.value, v = v0 + dt * speed * (max - min) / 1000;
      var ps = pauses ? pauses() : [];
      for (var i = 0; i < ps.length; i++) {
        if (v0 < ps[i][0] && v >= ps[i][0]) { v = ps[i][0]; holdUntil = t + ps[i][1]; break; }
      }
      if (v >= max) { v = max; stop(); }
      slider.value = v;
      onFrame();
      if (playing) requestAnimationFrame(tick);
    }
    // Quando si sceglie un'altra figura o un'altra vista (pulsanti .seg della stessa scheda),
    // l'animazione si ferma e torna all'inizio. Il controllo avviene prima (fase di cattura)
    // dei comandi della sezione, che possono poi scegliere un altro punto di partenza.
    var box = slider.closest('.card') || slider.closest('section');
    if (box) box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.seg button');
      if (!b || !box.contains(b) || b.classList.contains('on')) return;
      stop(); holdUntil = 0;
      slider.value = min;
    }, true);
    button.addEventListener('click', function () {
      if (playing) { stop(); return; }
      if (+slider.value >= max) slider.value = min;
      playing = true; last = 0;
      button.textContent = lb[1]; button.classList.add('on');
      requestAnimationFrame(tick);
    });
    return { stop: stop };
  }

  // Pulsanti a scelta singola (classe .seg): chiama onPick(valore).
  function segmented(container, attr, onPick) {
    var btns = container.querySelectorAll('[' + attr + ']');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        Array.prototype.forEach.call(btns, function (o) {
          o.classList.toggle('on', o === b);
          o.setAttribute('aria-pressed', o === b ? 'true' : 'false');
        });
        onPick(b.getAttribute(attr));
      });
    });
  }

  function serif() { return getComputedStyle(document.body).getPropertyValue('--serif'); }

  return {
    COL: COL, AXES: AXES, rot: rot, hypercube: hypercube, lerp: lerp, dot: dot,
    project: project, fitCanvas: fitCanvas, orbit: orbit, redrawer: redrawer,
    hexA: hexA, seg: seg, alignToLast: alignToLast, drawMesh: drawMesh, mix: mix,
    animator: animator, segmented: segmented, serif: serif
  };
})();

/* Formule in stile LaTeX: le variabili (singole lettere) diventano corsive, come in LaTeX;
   parole come "log", "volume", "base" restano in tondo. Vale anche per le formule
   che gli elementi interattivi riscrivono mentre si usano. */
(function () {
  'use strict';
  var LETTER = /(^|[^A-Za-z\u00C0-\u00FF])([A-Za-z])(?![A-Za-z\u00C0-\u00FF])/g;
  function texify(el) {
    if (el.getAttribute('data-tex')) return;
    el.setAttribute('data-tex', '1');
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) if (n.parentNode.nodeName !== 'I') nodes.push(n);
    nodes.forEach(function (t) {
      var txt = t.nodeValue;
      if (!LETTER.test(txt)) return;
      LETTER.lastIndex = 0;
      var frag = document.createDocumentFragment(), last = 0, m;
      while ((m = LETTER.exec(txt))) {
        var start = m.index + m[1].length;
        frag.appendChild(document.createTextNode(txt.slice(last, start)));
        var i = document.createElement('i'); i.textContent = m[2]; frag.appendChild(i);
        last = start + 1;
      }
      frag.appendChild(document.createTextNode(txt.slice(last)));
      t.parentNode.replaceChild(frag, t);
    });
  }
  function scan(root) {
    if (root.nodeType !== 1) return;
    if (root.classList.contains('formula')) texify(root);
    Array.prototype.forEach.call(root.querySelectorAll('.formula'), texify);
  }
  function start() {
    scan(document.body);
    if (window.MutationObserver) new MutationObserver(function (list) {
      list.forEach(function (r) { Array.prototype.forEach.call(r.addedNodes, scan); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
