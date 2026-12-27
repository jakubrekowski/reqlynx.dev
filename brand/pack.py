"""Składa paczkę z marką: PNG i PDF logo, ikony, grafiki społecznościowe, kolory i fonty.

Kolejność: fonts.py, logo.py, pack.py, wydruk brandbook.html do PDF, pack.py --zip.
Wymaga rsvg-convert i magick w PATH. Pliki trafiają do public/brand, skąd bierze je strona /brand.
"""
import json
import pathlib
import shutil
import subprocess
import sys
import zipfile
from concurrent.futures import ThreadPoolExecutor

from logo import BLACK, HERE, INK, LIME, PACK, ROOT, lockups, num

L = lockups()


def run(*args):
    subprocess.run([str(a) for a in args], check=True)


def art(name, x, y, height, mark, ink):
    """Logo wstawione w większą grafikę."""
    w, h, m, words = L[name]
    k = height / h
    body = f'<path fill="{mark}" fill-rule="evenodd" d="{m}"/>' if m else ''
    body += f'<path fill="{ink}" d="{" ".join(words)}"/>' if words else ''
    return f'<g transform="translate({num(x)} {num(y)}) scale({k:.5f})">{body}</g>', w * k


def svg(w, h, body, bg=None, radius=0):
    back = f'<rect width="{w}" height="{h}" rx="{radius}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{back}{body}</svg>\n'


def tile(size, bg, fg, scale=0.62, radius=0):
    """Znak na środku kwadratu. Rysia przesuwamy lekko w prawo, bo jego środek ciężkości leży z lewej."""
    h = size * scale
    w = L['symbol'][0] * h / 1000
    return svg(size, size, art('symbol', (size - w) / 2 + size * 0.008, (size - h) / 2, h, fg, fg)[0], bg, radius)


def save(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)
    return path


def main():
    jobs = []
    for f in sorted((PACK / 'logo').glob('*/svg/*.svg')):
        lock = f.parent.parent
        for kind in ('png', 'pdf'):
            (lock / kind).mkdir(exist_ok=True)
        jobs.append(('rsvg-convert', '-f', 'pdf', f, '-o', lock / 'pdf' / f'{f.stem}.pdf'))
        for side in (512, 1024, 2048) if lock.name == 'symbol' else (600, 1200, 2400):
            flag = '-h' if lock.name in ('symbol', 'stacked') else '-w'
            jobs.append(('rsvg-convert', flag, side, f, '-o', lock / 'png' / f'{f.stem}-{side}.png'))

    # ikony
    icons = PACK / 'icons'
    fav = save(icons / 'favicon.svg', tile(64, BLACK, LIME, 0.78, 14))
    app = save(icons / 'app-icon.svg', tile(1024, BLACK, LIME, 0.6))
    a1 = save(icons / 'avatar-black.svg', tile(1024, BLACK, LIME, 0.58))
    a2 = save(icons / 'avatar-lime.svg', tile(1024, LIME, BLACK, 0.58))
    for size in (180, 192, 512, 1024):
        jobs.append(('rsvg-convert', '-w', size, app, '-o', icons / f'app-icon-{size}.png'))
    for a in (a1, a2):
        jobs.append(('rsvg-convert', '-w', 1024, a, '-o', icons / f'{a.stem}-1024.png'))

    # grafiki społecznościowe: duży ryś wychodzi poza kadr
    social = PACK / 'social'
    for name, w, h, logo_h, lynx_h, lynx_x, lynx_y in (
        ('link-preview-1200x630', 1200, 630, 128, 820, 690, -70),
        ('github-1280x640', 1280, 640, 132, 840, 750, -75),
    ):
        body = art('symbol', lynx_x, lynx_y, lynx_h, LIME, LIME)[0] + art('two-line', 76, (h - logo_h) / 2, logo_h, LIME, INK)[0]
        jobs.append(('rsvg-convert', save(social / f'{name}.svg', svg(w, h, body, BLACK)), '-o', social / f'{name}.png'))
    # na LinkedIn zdjęcie profilowe zasłania lewy dół, więc logo stoi po prawej
    g, gw = art('two-line', 0, 0, 104, BLACK, BLACK)
    body = art('symbol', 560, -64, 560, '#9dbe00', '#9dbe00')[0] + f'<g transform="translate({num(1584 - 90 - gw)} 146)">{g}</g>'
    jobs.append(('rsvg-convert', save(social / 'linkedin-1584x396.svg', svg(1584, 396, body, LIME)), '-o', social / 'linkedin-1584x396.png'))

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda j: run(*j), jobs))
    run('magick', '-background', 'none', '-density', 384, fav, '-define', 'icon:auto-resize=48,32,16', icons / 'favicon.ico')
    shutil.copy(fav, ROOT / 'public/favicon.svg')
    shutil.copy(icons / 'favicon.ico', ROOT / 'public/favicon.ico')
    shutil.copy(icons / 'app-icon-180.png', ROOT / 'public/apple-touch-icon.png')

    # kolory
    colours = json.loads((HERE / 'colors.json').read_text())
    save(PACK / 'colors/colors.json', json.dumps(colours, indent=2) + '\n')
    save(PACK / 'colors/colors.css', ':root {\n' + ''.join(f'  --{c["id"]}: {c["hex"]}; /* {", ".join([c["name"], *("Pantone " + p for p in c.get("pantone", []))])} */\n' for c in colours) + '}\n')
    shutil.copy(HERE / 'pack-readme.txt', PACK / 'README.txt')
    print(len(jobs), 'plików')


def pack():
    out = PACK / 'reqlynx-brand-pack.zip'
    files = [f for f in sorted(PACK.rglob('*')) if f.is_file() and f != out and f.name != '.DS_Store']
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in files:
            z.write(f, pathlib.Path('reqlynx-brand-pack') / f.relative_to(PACK))
    print(len(files), 'plików w zip')


if __name__ == '__main__':
    pack() if '--zip' in sys.argv else main()
