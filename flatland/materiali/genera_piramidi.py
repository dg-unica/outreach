"""Sezione 5, "Costruiscilo tu": il cubo diviso in tre piramidi uguali, di carta.

Ogni piramide ha per base un quadrato di lato a e la punta sopra uno dei vertici
della base, ad altezza a. Il suo sviluppo e' un quadrato con quattro triangoli
rettangoli: due con cateti a, a e due con cateti a, a*sqrt(2).

Scrive in questa cartella:
  sviluppo-piramide.svg     la figura per la pagina web
  cubo-tre-piramidi.pdf     le istruzioni e i tre sviluppi da stampare (A4, lato 5 cm)

Uso:  python3 genera_piramidi.py      (serve pdflatex)
"""
from math import sqrt, cos, sin, atan2, radians
import os, subprocess, tempfile, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
A = 50.0                   # lato del cubo, in mm
TAB = 8.0                  # profondita' delle alette
TAB_ANGLE = radians(50)    # inclinazione dei lati delle alette
R2 = sqrt(2)
COL = {'x': '2c558f', 'y': '1f9e89', 'z': 'd99a1e'}
INK = '1d2533'

# ---- lo sviluppo (coordinate in mm, y verso l'alto) --------------------------
# base ABCD; la punta E sta sopra A. Nello sviluppo E compare 4 volte.
Ap, Bp, Cp, Dp = (0, 0), (A, 0), (A, A), (0, A)
E1 = (-A, 0)          # faccia EAD (cateti a, a), attaccata al lato AD
E2 = (0, -A)          # faccia EAB (cateti a, a), attaccata al lato AB
E3 = (0, A + A * R2)  # faccia EDC (cateti a, a*sqrt2), attaccata al lato DC
E4 = (A + A * R2, 0)  # faccia EBC (cateti a, a*sqrt2), attaccata al lato BC
BASE = [Ap, Bp, Cp, Dp]
FACES = [[Ap, Dp, E1], [Ap, Bp, E2], [Dp, Cp, E3], [Bp, Cp, E4]]
# un'aletta per ogni spigolo da incollare: EA, ED, EB, EC
TABS = [(E1, Ap, 0), (E1, Dp, 0), (E2, Bp, 1), (E4, Cp, 3)]   # (P, Q, faccia)


def tab(P, Q, face):
    cx = sum(p[0] for p in face) / 3; cy = sum(p[1] for p in face) / 3
    ux, uy = Q[0] - P[0], Q[1] - P[1]
    L = sqrt(ux * ux + uy * uy); ux /= L; uy /= L
    nx, ny = -uy, ux
    if (P[0] + Q[0]) / 2 * nx + (P[1] + Q[1]) / 2 * ny < cx * nx + cy * ny:
        nx, ny = -nx, -ny
    k = TAB / (sin(TAB_ANGLE) / cos(TAB_ANGLE))
    return [P, (P[0] + nx * TAB + ux * k, P[1] + ny * TAB + uy * k),
            (Q[0] + nx * TAB - ux * k, Q[1] + ny * TAB - uy * k), Q]


TABPOLY = [tab(P, Q, FACES[f]) for P, Q, f in TABS]
FOLDS = [(Ap, Bp), (Bp, Cp), (Cp, Dp), (Dp, Ap)] + [(P, Q) for P, Q, _ in TABS]


def outline():
    """Il contorno da ritagliare, in ordine."""
    tabs = {(P, Q): t for (P, Q, _), t in zip(TABS, TABPOLY)}
    path = [Ap, E2]
    def edge(P, Q):           # da P a Q, passando per l'aletta se c'e'
        if (P, Q) in tabs: return tabs[(P, Q)][1:3]
        if (Q, P) in tabs: return tabs[(Q, P)][2:0:-1]
        return []
    seq = [Ap, E2, Bp, E4, Cp, E3, Dp, E1, Ap]
    path = [Ap]
    for P, Q in zip(seq, seq[1:]):
        path += edge(P, Q) + [Q]
    return path[:-1]


CUT = outline()
xs = [p[0] for p in CUT]; ys = [p[1] for p in CUT]
X0, X1, Y0, Y1 = min(xs), max(xs), min(ys), max(ys)


# ---- SVG per la pagina web ---------------------------------------------------
def svg():
    m, sc = 6, 2.0
    W, H = (X1 - X0) * sc + 2 * m, (Y1 - Y0) * sc + 2 * m
    def P(p): return '%.1f,%.1f' % (m + (p[0] - X0) * sc, m + (Y1 - p[1]) * sc)
    def poly(pts, fill, extra=''):
        return '<polygon points="%s" fill="%s" stroke="none"%s/>' % (' '.join(P(p) for p in pts), fill, extra)
    out = []
    for t in TABPOLY: out.append(poly(t, '#e3dccb'))
    for f in FACES: out.append(poly(f, '#efe4cc'))
    out.append(poly(BASE, '#d8ccb2'))
    for a, b in FOLDS:
        out.append('<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="#1d2533" stroke-width="1" stroke-dasharray="5 4"/>'
                   % tuple(P(a).split(',') + P(b).split(',')))
    out.append('<polygon points="%s" fill="none" stroke="#1d2533" stroke-width="1.6" stroke-linejoin="round"/>'
               % ' '.join(P(p) for p in CUT))
    font = 'font-family="Iowan Old Style, Palatino, Georgia, serif" fill="#1d2533" text-anchor="middle"'
    c = P((A / 2, A / 2)).split(',')
    out.append('<text x="%s" y="%.1f" font-size="15" %s>base</text>' % (c[0], float(c[1]) + 5, font))
    for t in TABPOLY:
        cx = sum(p[0] for p in t) / 4; cy = sum(p[1] for p in t) / 4
        q = P((cx, cy)).split(',')
        out.append('<text x="%s" y="%.1f" font-size="10" font-style="italic" %s>colla</text>' % (q[0], float(q[1]) + 3.5, font))
    for E in (E1, E2, E3, E4):
        q = P(E).split(',')
        out.append('<circle cx="%s" cy="%s" r="3.2" fill="#ba271a"/>' % (q[0], q[1]))
    body = '\n'.join(out)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" role="img">\n'
            '<title>Sviluppo di una delle tre piramidi</title>\n%s\n</svg>\n') % (W, H, W, H, body)


# ---- le tre piramidi montate, per la prima pagina del PDF --------------------
def assembled(gap=0.24, scale=24.0):
    """Le tre piramidi un po' separate, ognuna spostata nella direzione della sua altezza."""
    yaw, pitch = radians(-28), radians(30)
    def proj(p):
        x, y, z = p[0] - 0.5, p[1] - 0.5, p[2] - 0.5
        x, y = x * cos(yaw) - y * sin(yaw), x * sin(yaw) + y * cos(yaw)
        sy = y * sin(pitch) + z * cos(pitch)      # chi guarda sta davanti (y negativo) e in alto
        d = -y * cos(pitch) + z * sin(pitch)      # piu' grande = piu' vicino
        return (x * scale, sy * scale, d)
    pieces = []
    # le tre facce che si vedono (x=1, y=0, z=1) sono le basi; la punta comune e' il vertice nascosto (0,1,0)
    apex = [0.0, 1.0, 0.0]
    for ax, val, sgn, name in ((0, 1.0, 1, 'x'), (1, 0.0, -1, 'y'), (2, 1.0, 1, 'z')):
        b, c = (ax + 1) % 3, (ax + 2) % 3
        def pt(u, v):
            p = [0.0, 0.0, 0.0]; p[ax] = val; p[b] = u; p[c] = v; return p
        base = [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)]
        off = [0.0, 0.0, 0.0]; off[ax] = sgn * gap
        faces = [base] + [[base[i], base[(i + 1) % 4], apex] for i in range(4)]
        faces = [[[q[k] + off[k] for k in range(3)] for q in f] for f in faces]
        pieces.append((name, faces))
    out = []
    for name, faces in pieces:
        cen = [sum(q[k] for f in faces for q in f) / sum(len(f) for f in faces) for k in range(3)]
        out.append((proj(cen)[2], name, faces, cen))
    out.sort(key=lambda t: t[0])           # prima i pezzi piu' lontani (d piccolo = lontano)
    return out, proj


def tikz_assembled():
    pieces, proj = assembled()
    lines = []
    light = [0.35, -0.5, 0.8]
    for _, name, faces, cen in pieces:
        drawn = []
        for f in faces:
            # normale uscente
            u = [f[1][k] - f[0][k] for k in range(3)]; v = [f[2][k] - f[0][k] for k in range(3)]
            n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
            fc = [sum(q[k] for q in f) / len(f) for k in range(3)]
            if sum(n[k] * (fc[k] - cen[k]) for k in range(3)) < 0: n = [-c for c in n]
            # verso chi guarda: confronto la profondita' della faccia spostata lungo la normale
            L = sqrt(sum(c * c for c in n)); n = [c / L for c in n]
            d0 = proj(fc)[2]; d1 = proj([fc[k] + 0.01 * n[k] for k in range(3)])[2]
            if d1 <= d0: continue      # faccia nascosta
            sh = 0.55 + 0.45 * max(0, sum(n[k] * light[k] for k in range(3)) / sqrt(sum(c * c for c in light)))
            P = [proj(q) for q in f]
            drawn.append((d0, P, sh))
        drawn.sort(key=lambda t: t[0])
        for _, P, sh in drawn:
            pts = ' -- '.join('(%.2f,%.2f)' % (p[0], p[1]) for p in P)
            lines.append('\\filldraw[fill=c%s!%d!white, draw=ink, line width=0.5pt, line join=round] %s -- cycle;'
                         % (name, int(18 + 30 * sh), pts))
    return '\n'.join(lines)


# ---- PDF ---------------------------------------------------------------------
def tikz_net(name):
    L = []
    def pts(ps): return ' -- '.join('(%.2f,%.2f)' % p for p in ps) + ' -- cycle'
    for t in TABPOLY: L.append('\\fill[black!9] %s;' % pts(t))
    for f in FACES: L.append('\\fill[c%s!14] %s;' % (name, pts(f)))
    L.append('\\fill[c%s!30] %s;' % (name, pts(BASE)))
    for a, b in FOLDS:
        L.append('\\draw[ink, line width=0.4pt, dash pattern=on 2.2mm off 1.6mm] (%.2f,%.2f) -- (%.2f,%.2f);' % (a + b))
    L.append('\\draw[ink, line width=0.8pt, line join=round] %s;' % pts(CUT))
    L.append('\\node[font=\\large] at (%.2f,%.2f) {base};' % (A / 2, A / 2 + 4))
    L.append('\\node[font=\\small] at (%.2f,%.2f) {piramide %s};' % (A / 2, A / 2 - 4, name))
    for t in TABPOLY:
        cx = sum(p[0] for p in t) / 4; cy = sum(p[1] for p in t) / 4
        ang = atan2(t[3][1] - t[0][1], t[3][0] - t[0][0]) * 180 / 3.14159265
        if ang > 90: ang -= 180
        if ang < -90: ang += 180
        L.append('\\node[font=\\scriptsize\\itshape, rotate=%.1f] at (%.2f,%.2f) {colla};' % (ang, cx, cy))
    for E in (E1, E2, E3, E4):
        L.append('\\fill[punta] (%.2f,%.2f) circle (1.1mm);' % E)
    return '\n'.join(L)


TEX = r"""\documentclass[11pt,a4paper]{article}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage[italian]{babel}
\usepackage{lmodern}
\usepackage{amsmath}
\usepackage[margin=12mm]{geometry}
\usepackage{tikz}
\usepackage{enumitem}
\definecolor{ink}{HTML}{%(ink)s}
\definecolor{cx}{HTML}{%(x)s}
\definecolor{cy}{HTML}{%(y)s}
\definecolor{cz}{HTML}{%(z)s}
\definecolor{punta}{HTML}{ba271a}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\setlength{\parskip}{4pt}
\begin{document}
\color{ink}
{\LARGE\bfseries Un cubo con tre piramidi}\par\vspace{2pt}
{\large Flatland e la quarta dimensione --- \emph{Math goes to the Movie}, Universit\`a di Cagliari}\par
\vspace{8pt}
Un cubo si divide in tre piramidi uguali: ognuna ha per base una faccia del cubo e la punta
nello stesso vertice. Le tre piramidi riempiono il cubo, quindi ciascuna ha un terzo del suo volume:
\[ V_{\text{piramide}} \;=\; \frac{a^3}{3} \;=\; \frac{\text{base}\times\text{altezza}}{3}. \]
Costruiamole con carta, forbici e colla.

\textbf{Serve:} le pagine 2, 3 e 4 stampate (meglio su cartoncino), forbici, colla stick,
un righello, una penna scarica per segnare le pieghe.

\begin{enumerate}[leftmargin=*, itemsep=3pt]
\item \textbf{Stampa} le pagine 2--4 \emph{a dimensione reale} (100\%%, senza ``adatta alla pagina''):
  il lato del quadrato di base deve misurare 5\,cm.
\item \textbf{Ritaglia} ogni sviluppo lungo la linea continua, alette comprese.
\item \textbf{Segna le pieghe}: passa la penna scarica lungo le linee tratteggiate, aiutandoti con il righello,
  e piega tutte le parti verso l'alto, dallo stesso lato.
\item \textbf{Chiudi la piramide}: i quattro punti rossi si incontrano in un unico punto, la punta.
  Incolla ogni aletta sotto il lato del triangolo vicino.
\item \textbf{Ripeti} per le altre due piramidi: sono tutte e tre uguali.
\item \textbf{Componi il cubo}: ogni piramide ha uno spigolo lungo, che va dalla punta al vertice opposto della base
  (\`e la diagonale del cubo, $a\sqrt{3}\approx 8{,}7$\,cm). Avvicina le tre piramidi con le punte insieme e
  gli spigoli lunghi a contatto: le tre basi diventano tre facce del cubo, come nella figura.
\end{enumerate}

\textbf{Da notare.} Ogni piramide ha due facce che sono triangoli rettangoli con cateti $a$ e $a$, e due con cateti $a$ e $a\sqrt2$;
l'altezza della piramide \`e lo spigolo verticale, lungo proprio $a$.
Se unisci due piramidi con un pezzo di nastro adesivo lungo uno spigolo, il cubo si apre e si richiude come un libro.

\vfill
\begin{center}
\begin{tikzpicture}[x=1mm, y=1mm, scale=1.7]
%(assembled)s
\end{tikzpicture}\par\vspace{4pt}
{\small Le tre piramidi, un po' separate. Ogni colore \`e quello della direzione perpendicolare alla base, come nel sito.}
\end{center}
\vfill
%(pages)s
\end{document}
"""

PAGE = r"""\newpage
{\large\bfseries Piramide %(n)d di 3}\hfill{\small linea continua: taglia \quad linea tratteggiata: piega \quad
\tikz\fill[punta] (0,0) circle (1.1mm); punta della piramide}\par
\vfill
\begin{center}
\begin{tikzpicture}[x=1mm, y=1mm]
%(net)s
\end{tikzpicture}
\end{center}
\vfill
{\small Controllo di stampa: questo segmento deve misurare 5\,cm\quad
\tikz\draw[line width=0.8pt] (0,0) -- (50mm,0) (0,-1mm) -- (0,1mm) (50mm,-1mm) -- (50mm,1mm);}
"""


def build_pdf():
    pages = ''.join(PAGE % {'n': i + 1, 'net': tikz_net(n)} for i, n in enumerate('xyz'))
    tex = TEX % {'ink': INK, 'x': COL['x'], 'y': COL['y'], 'z': COL['z'],
                 'assembled': tikz_assembled(), 'pages': pages}
    tmp = tempfile.mkdtemp()
    with open(os.path.join(tmp, 'cubo.tex'), 'w', encoding='utf-8') as f: f.write(tex)
    for _ in range(2):
        r = subprocess.run(['pdflatex', '-interaction=nonstopmode', 'cubo.tex'], cwd=tmp, capture_output=True, text=True)
    if r.returncode:
        print(r.stdout[-3000:]); raise SystemExit('pdflatex non riuscito: ' + tmp)
    shutil.copy(os.path.join(tmp, 'cubo.pdf'), os.path.join(HERE, 'cubo-tre-piramidi.pdf'))
    shutil.rmtree(tmp)


if __name__ == '__main__':
    with open(os.path.join(HERE, 'sviluppo-piramide.svg'), 'w', encoding='utf-8') as f: f.write(svg())
    build_pdf()
    print('ok: sviluppo %.0f x %.0f mm' % (X1 - X0, Y1 - Y0))
