"""Statyczne odmiany fontów z plików zmiennych: do paczki i do PDF, gdzie zmienne psują druk."""
import pathlib

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

HERE = pathlib.Path(__file__).resolve().parent.parent / 'public/brand/fonts'
NAMES = {400: 'Regular', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold'}
for family, weights in {'Unbounded': (400, 700, 800), 'Onest': (400, 600, 700)}.items():
    for w in weights:
        font = instantiateVariableFont(TTFont(HERE / f'{family}.ttf'), {'wght': w}, updateFontNames=True)
        font['OS/2'].usWeightClass = w
        for r in font['name'].names:
            if r.nameID == 6:
                r.string = f'{family}-{NAMES[w]}'
        (HERE / 'static').mkdir(exist_ok=True)
        font.save(HERE / f'static/{family}-{NAMES[w]}.ttf')
