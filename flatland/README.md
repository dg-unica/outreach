# Flatland — viaggio nella quarta dimensione

Percorso interattivo sulla quarta dimensione, a partire da *Flatland* di E. A. Abbott.
Progetto PNRR Orientamento "Math goes to the movie" — Università di Cagliari.

## Come si usa
- **In locale / offline:** doppio clic su `index.html`. Non servono internet né server.
- **Online:** carica il contenuto di questa cartella in un repository GitHub e attiva
  *Settings → Pages → Deploy from a branch* (cartella principale). La pagina sarà su
  `https://<utente>.github.io/<repository>/`.

## Struttura
- `index.html` — testo e struttura delle 11 sezioni
- `css/style.css` — stile; i colori delle direzioni sono in `:root` (`--x`, `--y`, `--z`, `--w`)
- `js/geom.js` — geometria e disegno comuni (proiezioni, rotazioni 4D, superfici)
- un file `js/*.js` per ogni elemento interattivo

Nessuna libreria esterna: tutte le figure sono generate dal codice.
