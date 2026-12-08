"""Sezione 7, "Costruiscilo tu": l'ombra del tesseract con cannucce e plastilina.

Il modello e' l'ombra "con la lampada": un cubo grande (lato 12 cm), un cubo piccolo
(lato 6 cm) con lo stesso centro, e 8 spigoli rossi (direzione w) che collegano ogni
vertice del cubo piccolo al vertice corrispondente del cubo grande, lunghi 3*sqrt(3) cm.
Ogni spigolo ha il colore della sua direzione, come nel sito.

Scrive in questa cartella:
  ombra-tesseract.svg            la figura per la pagina web
  tesseract-cannucce.pdf         istruzioni e misure da stampare (A4)

Uso:  python3 genera_tesseract.py      (serve pdflatex)
"""
from math import sqrt, cos, sin, radians
import os, subprocess, tempfile, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
BIG, SMALL = 12.0, 6.0                  # lati dei due cubi, in cm
W_LEN = sqrt(3) * (BIG - SMALL) / 2      # spigoli rossi
COL = {'x': '2c558f', 'y': '1f9e89', 'z': 'd99a1e', 'w': 'ba271a'}
INK = '1d2533'
SERIF = 'Iowan Old Style, Palatino, Georgia, serif'

# i 16 vertici: (cubo, segni) ; gli spigoli con la loro direzione
V = [(c, (sx, sy, sz)) for c in (BIG, SMALL) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
def pos(v): c, s = v; return [c / 2 * t for t in s]
E = []
for i, a in enumerate(V):
    for j, b in enumerate(V):
        if j <= i: continue
        if a[0] == b[0]:
            diff = [k for k in range(3) if a[1][k] != b[1][k]]
            if len(diff) == 1: E.append((i, j, 'xyz'[diff[0]]))
        elif a[1] == b[1]:
            E.append((i, j, 'w'))
assert len(E) == 32


def project(p, yaw=radians(-28), pitch=radians(20)):
    x, y, z = p
    x, y = x * cos(yaw) - y * sin(yaw), x * sin(yaw) + y * cos(yaw)
    sy = y * sin(pitch) + z * cos(pitch)
    d = -y * cos(pitch) + z * sin(pitch)
    return x, sy, d


def svg():
    sc, W, H = 17.0, 420, 330
    P = [project(pos(v)) for v in V]
    def xy(p): return W / 2 + sc * p[0], H / 2 + 8 - sc * p[1]
    items = sorted(E, key=lambda e: (P[e[0]][2] + P[e[1]][2]) / 2)
    out = []
    for i, j, d in items:
        a, b = xy(P[i]), xy(P[j])
        out.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="#%s" stroke-width="4" stroke-linecap="round"/>'
                   % (a + b + (COL[d],)))
    for p in P:
        q = xy(p)
        out.append('<circle cx="%.1f" cy="%.1f" r="4.2" fill="#8a8170"/>' % q)
    # le misure, accanto a uno spigolo per tipo
    def label(i, j, text, dx, dy):
        a, b = xy(P[i]), xy(P[j])
        out.append('<text x="%.1f" y="%.1f" font-size="14" text-anchor="middle" fill="#1d2533" stroke="#f6f2e8" stroke-width="5" stroke-linejoin="round" paint-order="stroke" font-family="%s">%s</text>'
                   % ((a[0] + b[0]) / 2 + dx, (a[1] + b[1]) / 2 + dy, SERIF, text))
    def find(c, s1, s2):
        return V.index((c, s1)), V.index((c, s2))
    i, j = find(BIG, (-1, -1, -1), (1, -1, -1)); label(i, j, '12 cm', 0, 22)
    i, j = find(SMALL, (-1, -1, 1), (1, -1, 1)); label(i, j, '6 cm', 0, -9)
    i = V.index((SMALL, (1, -1, -1))); j = V.index((BIG, (1, -1, -1))); label(i, j, '5,2 cm', 34, 10)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img">\n'
            '<title>Il modello dell\'ombra del tesseract</title>\n%s\n</svg>\n') % (W, H, W, H, '\n'.join(out))


def tikz_model(scale=0.36):
    P = [project(pos(v)) for v in V]
    items = sorted(E, key=lambda e: (P[e[0]][2] + P[e[1]][2]) / 2)
    L = []
    for i, j, d in items:
        L.append('\\draw[c%s, line width=2.4pt, line cap=round] (%.2f,%.2f) -- (%.2f,%.2f);'
                 % (d, P[i][0] * scale, P[i][1] * scale, P[j][0] * scale, P[j][1] * scale))
    for p in P:
        L.append('\\fill[pongo] (%.2f,%.2f) circle (1.6pt);' % (p[0] * scale, p[1] * scale))
    return '\n'.join(L)


def cut_rows():
    rows = [('x', BIG, 4, 'blu'), ('y', BIG, 4, 'verde'), ('z', BIG, 4, 'arancione'),
            ('x', SMALL, 4, 'blu'), ('y', SMALL, 4, 'verde'), ('z', SMALL, 4, 'arancione'),
            ('w', W_LEN, 8, 'rosso')]
    L = []
    for d, length, n, name in rows:
        txt = ('%.1f' % length).replace('.', '{,}').replace('{,}0', '')
        L.append(('\\noindent\\makebox[5.7cm][l]{%d pezzi da %s\\,cm, %s ($%s$)}'
                  '\\begin{tikzpicture}[baseline=-0.6ex]\\fill[c%s] (0,-1.6mm) rectangle (%.3fcm,1.6mm);'
                  '\\draw[ink, line width=0.5pt] (0,-2.6mm) -- (0,2.6mm) (%.3fcm,-2.6mm) -- (%.3fcm,2.6mm);'
                  '\\end{tikzpicture}\\par\\vspace{9mm}') % (n, txt, name, d, d, length, length, length))
    return '\n'.join(L)


TEX = r"""\documentclass[11pt,a4paper]{article}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage[italian]{babel}
\usepackage{lmodern}
\usepackage{amsmath}
\usepackage[margin=14mm]{geometry}
\usepackage{tikz}
\usepackage{enumitem}
\definecolor{ink}{HTML}{%(ink)s}
\definecolor{cx}{HTML}{%(x)s}
\definecolor{cy}{HTML}{%(y)s}
\definecolor{cz}{HTML}{%(z)s}
\definecolor{cw}{HTML}{%(w)s}
\definecolor{pongo}{HTML}{8a8170}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}
\begin{document}
\color{ink}
{\LARGE\bfseries L'ombra di un tesseract}\par\vspace{2pt}
{\large Flatland e la quarta dimensione --- \emph{Math goes to the Movie}, Universit\`a di Cagliari}\par
\vspace{8pt}
Non possiamo costruire un tesseract, ma possiamo costruire la sua \textbf{ombra} nel nostro spazio,
quella che nel sito si vede con il pulsante \emph{Lampada}: un cubo dentro un cubo, collegati da 8 spigoli rossi.
I due cubi sono uguali nel tesseract: quello piccolo \`e solo pi\`u lontano dalla lampada, nella quarta direzione $w$.

\textbf{Serve:} cannucce (o stecchini di legno) nei colori blu, verde, arancione e rosso, oppure cannucce di un solo colore
e quattro pennarelli; plastilina (o pongo) per 16 palline; forbici e righello.

\begin{minipage}[t]{0.56\textwidth}
\begin{enumerate}[leftmargin=*, itemsep=3pt]
\item \textbf{Taglia} i 32 pezzi con le misure di pagina 2: 12 lunghi (12\,cm), 12 corti (6\,cm) e 8 rossi (5,2\,cm).
  Ogni colore \`e una direzione: blu $x$, verde $y$, arancione $z$, rosso $w$.
\item \textbf{Il cubo piccolo}: con 8 palline di plastilina e i 12 pezzi corti. I 4 pezzi blu sono tutti paralleli tra loro,
  e cos\`i i verdi e gli arancioni.
\item \textbf{Il cubo grande}: allo stesso modo, con altre 8 palline e i 12 pezzi lunghi.
\item \textbf{Metti il cubo piccolo dentro il grande}, con i colori orientati allo stesso modo.
\item \textbf{Collega} con un pezzo rosso ogni vertice del cubo piccolo al vertice corrispondente del cubo grande
  (alto-davanti-sinistra con alto-davanti-sinistra, e cos\`i via).
\end{enumerate}
\end{minipage}\hfill
\begin{minipage}[t]{0.40\textwidth}\vspace{0pt}
\centering
\begin{tikzpicture}
%(model)s
\end{tikzpicture}
\end{minipage}

\vspace{6pt}\textbf{Controlla.} Ci sono 16 vertici e 32 spigoli, e da ogni vertice partono 4 spigoli, uno per colore:
una direzione per ciascuna delle quattro dimensioni. Conta i cubi: il grande, il piccolo e 6 ``piramidi tronche''
tra una faccia del grande e la faccia corrispondente del piccolo. Sono 8, come le facce cubiche del tesseract:
nel tesseract sono 8 cubi uguali, l'ombra li deforma.

\textbf{Prova a\ldots} spegnere la luce e illuminare il modello con la torcia del telefono: l'ombra sul muro
\`e l'ombra dell'ombra del tesseract, cio\`e quello che vedrebbe il Quadrato di Flatland.
Gira il modello e guarda come cambia l'ombra.

\textbf{Da notare.} Nel sito il cubo piccolo \`e un po' pi\`u grande della met\`a; qui abbiamo scelto la met\`a
per avere misure semplici. Gli spigoli rossi misurano $\sqrt{3^2+3^2+3^2} = 3\sqrt{3} \approx 5{,}2$\,cm:
\`e la diagonale di un cubetto di lato 3\,cm, la distanza tra un vertice del cubo piccolo e il vertice
corrispondente del cubo grande.

\newpage
{\large\bfseries Le misure dei pezzi}\par\vspace{2pt}
Stampa questa pagina a dimensione reale (100\%%, senza ``adatta alla pagina''), appoggia la cannuccia sulla
barra del suo colore e taglia alla tacca. Le misure vanno da centro a centro delle palline di plastilina.\par
\vspace{10mm}
%(rows)s
\vfill
{\small In tutto: 12 pezzi da 12\,cm, 12 da 6\,cm, 8 da 5,2\,cm (circa 2,6 metri di cannuccia) e 16 palline di plastilina.
Controllo di stampa: la barra lunga deve misurare 12\,cm.}
\end{document}
"""


def build_pdf():
    tex = TEX % {'ink': INK, 'x': COL['x'], 'y': COL['y'], 'z': COL['z'], 'w': COL['w'],
                 'model': tikz_model(), 'rows': cut_rows()}
    tmp = tempfile.mkdtemp()
    with open(os.path.join(tmp, 't.tex'), 'w', encoding='utf-8') as f: f.write(tex)
    for _ in range(2):
        r = subprocess.run(['pdflatex', '-interaction=nonstopmode', '-halt-on-error', 't.tex'],
                           cwd=tmp, capture_output=True, text=True)
    if r.returncode:
        print(r.stdout[-3000:]); raise SystemExit('pdflatex non riuscito: ' + tmp)
    shutil.copy(os.path.join(tmp, 't.pdf'), os.path.join(HERE, 'tesseract-cannucce.pdf'))
    shutil.rmtree(tmp)


if __name__ == '__main__':
    with open(os.path.join(HERE, 'ombra-tesseract.svg'), 'w', encoding='utf-8') as f: f.write(svg())
    build_pdf()
    print('ok: spigoli rossi %.2f cm' % W_LEN)
