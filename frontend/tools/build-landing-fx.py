"""Hoja del ATERRIZAJE del salto: art/aterrizaje-impact.png (8 cuadros 4 x 2; el efecto vive en una franja de cada cuadro).
Recorta esa franja y la guarda en public/assets/fx/aterrizaje.webp (4 x 2 cuadros de 384 x 268; el suelo cae al 95 % del alto).
Uso, desde frontend/:  python tools/build-landing-fx.py
"""
from pathlib import Path
from PIL import Image

SRC = Path('art/aterrizaje-impact.png')
DST = Path('public/assets/fx/aterrizaje.webp')
COLS, ROWS = 4, 2
BAND = (90, 400)  # franja (y, sobre un cuadro de 443)
FW = 384

im = Image.open(SRC).convert('RGB')
cw, ch = im.width / COLS, im.height / ROWS
fh = round((BAND[1] - BAND[0]) * FW / cw)
sheet = Image.new('RGB', (FW * COLS, fh * ROWS))
for r in range(ROWS):
    for c in range(COLS):
        box = (round(c * cw), round(r * ch + BAND[0]), round((c + 1) * cw), round(r * ch + BAND[1]))
        sheet.paste(im.crop(box).resize((FW, fh), Image.Resampling.LANCZOS), (c * FW, r * fh))
sheet.save(DST, format='WEBP', quality=90, method=6)
print(DST, sheet.size, 'cuadro', FW, 'x', fh, DST.stat().st_size, 'bytes')
