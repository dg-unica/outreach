/* Una sezione per pagina.
   La copertina (titolo, regola dei colori, indice) resta com'è; ogni sezione si vede da sola,
   con i pulsanti per andare alla precedente e alla successiva. L'indirizzo cambia (#cubo, #frattali, ...),
   quindi funzionano il tasto "indietro" del browser e i link dell'indice.
   Senza JavaScript la pagina resta tutta di seguito, come prima. */
(function () {
  'use strict';
  var main = document.querySelector('main');
  if (!main) return;
  var sections = Array.prototype.slice.call(main.querySelectorAll('section.module'));
  if (!sections.length) return;
  var header = document.querySelector('header.hero');
  var footer = document.querySelector('body > footer');
  var chapters = Array.prototype.slice.call(main.querySelectorAll('.chapter-head'));

  document.documentElement.classList.add('paged');

  function title(sec) {
    var h = sec.querySelector('h2');
    return h ? h.textContent.trim() : sec.id;
  }
  function num(i) { return i + 1; }

  // Una sola barra in alto, aggiornata a ogni cambio di pagina.
  var top = document.createElement('nav');
  top.className = 'page-top';
  top.setAttribute('aria-label', 'Navigazione');
  main.insertBefore(top, main.firstChild);
  function updateTop(i) {
    top.innerHTML =
      '<a class="page-home" href="#">&larr; Indice</a>' +
      '<span class="page-count">Sezione ' + num(i) + ' di ' + sections.length + '</span>' +
      '<span class="page-arrows">' +
      (i > 0 ? '<a href="#' + sections[i - 1].id + '" aria-label="Sezione precedente">&lsaquo;</a>' : '<span></span>') +
      (i < sections.length - 1 ? '<a href="#' + sections[i + 1].id + '" aria-label="Sezione successiva">&rsaquo;</a>' : '<span></span>') +
      '</span>';
  }

  // I pulsanti in fondo a ogni sezione.
  sections.forEach(function (sec, i) {
    var bottom = document.createElement('nav');
    bottom.className = 'page-nav';
    bottom.setAttribute('aria-label', 'Sezione precedente e successiva');
    var prev = i > 0
      ? '<a class="prev" href="#' + sections[i - 1].id + '"><small>&larr; Precedente</small><span>' +
        num(i - 1) + '. ' + title(sections[i - 1]) + '</span></a>'
      : '<a class="prev" href="#"><small>&larr; Torna</small><span>All’indice</span></a>';
    var next = i < sections.length - 1
      ? '<a class="next" href="#' + sections[i + 1].id + '"><small>Successiva &rarr;</small><span>' +
        num(i + 1) + '. ' + title(sections[i + 1]) + '</span></a>'
      : '<a class="next" href="#"><small>Fine del viaggio</small><span>Torna all’indice</span></a>';
    bottom.innerHTML = prev + next;
    sec.appendChild(bottom);
  });

  // Quale sezione mostrare per un certo indirizzo?
  function target(hash) {
    var id = decodeURIComponent((hash || '').replace(/^#/, ''));
    if (!id) return { i: -1 };
    var el = document.getElementById(id);
    if (!el || !main.contains(el)) return { i: -1 };
    for (var i = 0; i < sections.length; i++) {
      if (sections[i] === el) return { i: i };
      if (sections[i].contains(el)) return { i: i, el: el };
    }
    // Intestazione di un capitolo: la sezione che la segue.
    var n = el;
    while (n && !(n.matches && n.matches('section.module'))) n = n.nextElementSibling;
    return { i: n ? sections.indexOf(n) : -1 };
  }

  var current = null;
  function show() {
    var t = target(location.hash);
    var i = t.i;
    sections.forEach(function (sec, k) { sec.classList.toggle('current', k === i); });
    chapters.forEach(function (ch) {
      var n = ch.nextElementSibling;
      while (n && !(n.matches && n.matches('section.module'))) n = n.nextElementSibling;
      ch.classList.toggle('current', i >= 0 && n === sections[i]);
    });
    var cover = i < 0;
    document.documentElement.classList.toggle('on-cover', cover);
    if (header) header.hidden = !cover;
    if (footer) footer.hidden = !cover;
    main.hidden = cover;
    if (!cover) updateTop(i);
    document.title = cover ? 'Flatland — viaggio nella quarta dimensione'
      : num(i) + '. ' + title(sections[i]) + ' — Flatland';
    if (t.el) t.el.scrollIntoView();
    else if (current !== i) window.scrollTo(0, 0);
    current = i;
    // I disegni della sezione appena comparsa si adattano alla nuova dimensione.
    window.dispatchEvent(new Event('resize'));
  }

  // I link interni (#...) cambiano pagina senza che il browser salti a meta' pagina.
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (href !== '#' && !document.getElementById(decodeURIComponent(href.slice(1)))) return;
    e.preventDefault();
    if (href === location.hash || (href === '#' && !location.hash)) return;
    history.pushState(null, '', href === '#' ? location.pathname + location.search : href);
    show();
  });
  window.addEventListener('popstate', show);
  window.addEventListener('hashchange', show);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  show();
  // All'apertura con un indirizzo come #frattali il browser salterebbe all'elemento: ripartiamo dall'alto.
  function toTop() { if (!target(location.hash).el) window.scrollTo(0, 0); }
  window.addEventListener('load', function () { toTop(); setTimeout(toTop, 0); setTimeout(toTop, 120); });

  // Frecce della tastiera: sezione precedente e successiva (non mentre si usa un cursore o un campo).
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var tag = (document.activeElement && document.activeElement.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    var i = current, href = null;
    if (e.key === 'ArrowRight' && i < sections.length - 1) href = '#' + sections[i + 1].id;
    else if (e.key === 'ArrowLeft' && i > 0) href = '#' + sections[i - 1].id;
    else if (e.key === 'ArrowLeft' && i === 0) href = location.pathname + location.search;
    if (!href) return;
    history.pushState(null, '', href);
    show();
  });
})();
