"""Rysuje logo ReqLynx Digitalworks: znak rysia i napis w Unbounded zamieniony na krzywe.

Zapisuje src/data/logo.json dla strony i public/brand/logo/**.svg dla paczki.
Uruchomienie z katalogu repozytorium: python brand/logo.py (fonttools, uharfbuzz)
"""
import json
import pathlib
import re
from io import BytesIO

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
PACK = ROOT / 'public/brand'
LIME, INK, WHITE, BLACK = '#b1d600', '#e6ebef', '#ffffff', '#07080a'
TRACK = {700: -0.004, 400: -0.02}  # em; gruby napis ciaśniej już się skleja
PAIRS = {'Ly': 0.045}  # stopka L wchodziła w ogonek y

LYNX = re.search(r"LYNX_PATH = '([^']+)'", (ROOT / 'src/data/lynx.js').read_text()).group(1)


def num(v):
    return f'{v:.2f}'.rstrip('0').rstrip('.') or '0'


def bounds(d):
    pen = BoundsPen(None)
    parse_path(d, pen)
    return pen.bounds


def move(d, k, dx, dy):
    pen = SVGPathPen(None, num)
    parse_path(d, TransformPen(pen, (k, 0, 0, k, dx, dy)))
    return pen.getCommands()


fonts = {}


def text(word, weight):
    """Napis o wysokości wersalika 100, linia bazowa w y=0, lewa krawędź tuszu w x=0."""
    if weight not in fonts:
        tt = instantiateVariableFont(TTFont(PACK / 'fonts/Unbounded.ttf'), {'wght': weight})
        raw = BytesIO()
        tt.save(raw)
        fonts[weight] = (tt, hb.Font(hb.Face(raw.getvalue())))
    tt, face = fonts[weight]
    buf = hb.Buffer()
    buf.add_str(word)
    buf.guess_segment_properties()
    hb.shape(face, buf)
    k = 100 / tt['OS/2'].sCapHeight
    gs, order, x = tt.getGlyphSet(), tt.getGlyphOrder(), 0
    pen = SVGPathPen(gs, num)
    for i, (g, p) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
        gs[order[g.codepoint]].draw(TransformPen(pen, (k, 0, 0, -k, x + p.x_offset * k, 0)))
        x += (p.x_advance + (TRACK[weight] + PAIRS.get(word[i:i + 2], 0)) * tt['head'].unitsPerEm) * k
    d = pen.getCommands()
    return move(d, 1, -bounds(d)[0], 0)


def mark(height):
    x0, y0, x1, y1 = bounds(LYNX)
    k = height / (y1 - y0)
    return move(LYNX, k, -x0 * k, -y0 * k), (x1 - x0) * k


def lockups():
    """Nazwa: (szerokość, wysokość, znak, napisy). Jednostka: wersalik ma 100."""
    name, tail = text('ReqLynx', 700), text('Digitalworks', 400)
    wn, wt = bounds(name)[2], bounds(tail)[2]
    out = {}
    m, mw = mark(230)
    x, space = mw + 62, 46
    out['horizontal'] = (x + wn + space + wt, 230, m, [move(name, 1, x, 165), move(tail, 1, x + wn + space, 165)])
    m, mw = mark(290)
    x = mw + 58
    out['two-line'] = (x + max(wn, wt), 290, m, [move(name, 1, x, 126), move(tail, 1, x, 264)])
    m, mw = mark(400)
    w = max(wn, wt)
    out['stacked'] = (w, 730, move(m, 1, (w - mw) / 2, 0), [move(name, 1, (w - wn) / 2, 564), move(tail, 1, (w - wt) / 2, 702)])
    out['wordmark'] = (wn + space + wt, 132, None, [move(name, 1, 0, 106), move(tail, 1, wn + space, 106)])
    m, mw = mark(1000)
    out['symbol'] = (mw, 1000, m, [])
    return out


def main():
    done = {}
    for lock, (w, h, m, words) in lockups().items():
        done[lock] = {'width': round(w, 2), 'height': h, 'mark': m, 'text': words}
        colours = {'white': (WHITE, WHITE), 'black': (BLACK, BLACK), 'lime': (LIME, LIME)}
        if m and words:
            colours['color'] = (LIME, INK)
        for c, (cm, ct) in colours.items():
            body = f'<path fill="{cm}" fill-rule="evenodd" d="{m}"/>' if m else ''
            body += f'<path fill="{ct}" d="{" ".join(words)}"/>' if words else ''
            f = PACK / f'logo/{lock}/svg/reqlynx-{lock}-{c}.svg'
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{num(w)}" height="{h}" viewBox="0 0 {num(w)} {h}">{body}</svg>\n')
        print(lock, done[lock]['width'], h, [tuple(round(b) for b in bounds(t)) for t in words])
    white = PACK / 'logo/horizontal/svg/reqlynx-horizontal-white.svg'
    (ROOT / 'public/clients/reqlynx.svg').write_text(white.read_text())
    site = {k: {**done[k], 'text': ' '.join(done[k]['text'])} for k in ('horizontal', 'two-line')}
    (ROOT / 'src/data/logo.json').write_text(json.dumps(site) + '\n')


if __name__ == '__main__':
    main()
