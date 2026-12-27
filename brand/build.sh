#!/bin/sh
# Buduje od nowa public/brand: logo, ikony, kolory, brandbook i zip.
# Wymaga: rsvg-convert, magick, Chrome oraz pythona z fonttools i uharfbuzz (ścieżki można podać w PYTHON i CHROME).
set -e
cd "$(dirname "$0")"
: "${PYTHON:=python3}"
: "${CHROME:=/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
export PYTHONDONTWRITEBYTECODE=1

"$PYTHON" fonts.py
"$PYTHON" logo.py
"$PYTHON" pack.py
"$CHROME" --headless --no-pdf-header-footer --virtual-time-budget=5000 \
  --print-to-pdf="$PWD/../public/brand/ReqLynx-brandbook.pdf" "file://$PWD/brandbook.html"
"$PYTHON" pack.py --zip
