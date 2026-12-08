"""Logo "Math goes to the Movie": una pellicola chiusa a nastro di Moebius.

La forma e' calcolata dalla superficie vera del nastro di Moebius
    p(u, v) = ((R + v cos(u/2)) cos u, (R + v cos(u/2)) sin u, v sin(u/2)),
vista dall'alto in obliquo e disegnata con l'algoritmo del pittore.
Le due facce della pellicola hanno due toni diversi, cosi' si vede il mezzo giro;
un tratto e' rosso (il colore della quarta direzione nel sito).

Uso:  python3 genera_logo.py      (scrive i file SVG in questa cartella)
"""
from math import cos, sin, pi, radians
import os

HERE = os.path.dirname(os.path.abspath(__file__))
INK, PAPER, RED = '#1d2533', '#f6f2e8', '#ba271a'
SERIF = "'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif"

R, HW = 1.0, 0.46                 # raggio e mezza larghezza della pellicola
TILT = radians(float(os.environ.get('MGM_TILT', 56)))   # inclinazione della vista
TURN = radians(float(os.environ.get('MGM_TURN', 50)))   # rotazione attorno all'asse verticale
NU = 360                          # pezzetti lungo la pellicola
NHOLES = 40                       # fori per ciascun bordo
RED_U = (radians(150), radians(210))   # tratto rosso: il mezzo giro, dove la pellicola si ribalta


def point(u, v):
    k = R + v * cos(u / 2)
    x, y, z = k * cos(u), k * sin(u), v * sin(u / 2)
    x, y = x * cos(TURN) - y * sin(TURN), x * sin(TURN) + y * cos(TURN)
    y2 = y * cos(TILT) - z * sin(TILT)        # profondita' (piu' grande = piu' lontano)
    z2 = y * sin(TILT) + z * cos(TILT)        # altezza sullo schermo
    return (x, -z2, y2)


def facing(u, v):
    """True se in (u, v) vediamo la faccia "davanti" (normale verso chi guarda)."""
    e = 1e-4
    a, b, c = point(u, v), point(u + e, v), point(u, v + e)
    du = [b[i] - a[i] for i in range(3)]
    dv = [c[i] - a[i] for i in range(3)]
    # componente della normale lungo la profondita' (terza coordinata)
    nz = du[0] * dv[1] - du[1] * dv[0]
    return nz > 0


def shapes(colors):
    band_front, band_back, red_front, red_back, hole = colors
    # fori lungo i due lati (in un nastro di Moebius i due lati sono un bordo solo):
    # ogni foro e' disegnato subito dopo il pezzo di pellicola su cui si trova
    holes = {}
    for side in (-1, 1):
        for h in range(NHOLES):
            uc = 2 * pi * (h + 0.5) / NHOLES
            du = 2 * pi / NHOLES * 0.42
            va, vb = side * HW * 0.60, side * HW * 0.86
            q = [point(uc - du / 2, va), point(uc + du / 2, va), point(uc + du / 2, vb), point(uc - du / 2, vb)]
            holes.setdefault(int(uc / (2 * pi) * NU), []).append(q)
    items = []
    NV = 8
    for i in range(NU):
        u0, u1 = 2 * pi * i / NU, 2 * pi * (i + 1) / NU
        um = (u0 + u1) / 2
        red = RED_U[0] <= um <= RED_U[1]
        group, dsum = [], 0
        for j in range(NV):
            v0, v1 = -HW + 2 * HW * j / NV, -HW + 2 * HW * (j + 1) / NV
            q = [point(u0, v0), point(u1, v0), point(u1, v1), point(u0, v1)]
            front = facing(um, (v0 + v1) / 2)
            col = (red_front if front else red_back) if red else (band_front if front else band_back)
            group.append((q, col))
            dsum += sum(p[2] for p in q) / 4
        items.append((dsum / NV, group + [(hq, hole) for hq in holes.get(i, [])]))
    items.sort(key=lambda it: -it[0])
    return [shape for _, group in items for shape in group]


def bbox():
    xs, ys = [], []
    for i in range(NU):
        for v in (-HW, HW):
            p = point(2 * pi * i / NU, v)
            xs.append(p[0]); ys.append(p[1])
    return min(xs), max(xs), min(ys), max(ys)


def symbol_paths(colors, ox, oy, scale):
    out = []
    for q, col in shapes(colors):
        pts = ' '.join('%.2f,%.2f' % (ox + scale * p[0], oy + scale * p[1]) for p in q)
        out.append('<polygon points="%s" fill="%s" stroke="%s" stroke-width="0.6" stroke-linejoin="round"/>' % (pts, col, col))
    return '\n'.join(out)


def write(name, w, h, body, title):
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" role="img">\n'
           '<title>%s</title>\n%s\n</svg>\n') % (w, h, w, h, title, body)
    with open(os.path.join(HERE, name), 'w', encoding='utf-8') as f:
        f.write(svg)


LIGHT = (INK, '#55617a', RED, '#8c1c12', PAPER)
WHITE = (INK, '#55617a', RED, '#8c1c12', '#ffffff')
DARK = (PAPER, '#b9b2a2', '#e0574a', '#a83a2f', INK)

x0, x1, y0, y1 = bbox()
bw, bh = x1 - x0, y1 - y0


def symbol_at(colors, cx, cy, width, height=None):
    s = width / bw if height is None else min(width / bw, height / bh)
    return symbol_paths(colors, cx - s * (x0 + x1) / 2, cy - s * (y0 + y1) / 2, s), s * bh


def wordmark(x, y, size, color, anchor='middle'):
    return ('<text x="%s" y="%s" font-family="%s" font-size="%s" fill="%s" text-anchor="%s">'
            'Math goes to the <tspan font-style="italic">Movie</tspan></text>') % (x, y, SERIF, size, color, anchor)


# 1. solo simbolo (quadrato): icona, favicon, profili
for name, colors in (('mgm-simbolo.svg', LIGHT), ('mgm-simbolo-bianco.svg', WHITE), ('mgm-simbolo-scuro.svg', DARK)):
    body, _ = symbol_at(colors, 256, 256, 470)
    bg = '<rect width="512" height="512" fill="%s"/>\n' % INK if colors is DARK else ''
    write(name, 512, 512, bg + body, 'Math goes to the Movie')

# 2. logo completo: simbolo sopra, nome sotto
for name, colors, txt in (('mgm-logo.svg', LIGHT, INK), ('mgm-logo-scuro.svg', DARK, PAPER)):
    body, sh = symbol_at(colors, 300, 175, 400, 300)
    bg = '<rect width="600" height="430" fill="%s"/>\n' % INK if colors is DARK else ''
    write(name, 600, 430, bg + body + '\n' + wordmark(300, 175 + sh / 2 + 62, 44, txt), 'Math goes to the Movie')

# 3. orizzontale: simbolo a sinistra, nome a destra (intestazioni, diapositive)
for name, colors, txt in (('mgm-orizzontale.svg', LIGHT, INK), ('mgm-orizzontale-scuro.svg', DARK, PAPER)):
    body, sh = symbol_at(colors, 120, 80, 200, 140)
    bg = '<rect width="760" height="160" fill="%s"/>\n' % INK if colors is DARK else ''
    write(name, 760, 160, bg + body + '\n' + wordmark(245, 96, 46, txt, 'start'), 'Math goes to the Movie')

print('ok', round(bw, 3), round(bh, 3))
