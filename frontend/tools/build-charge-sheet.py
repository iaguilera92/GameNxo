"""Cargando golpe con la estructura NUEVA: hoja de 8 cuadros (4 columnas x 2 filas) -> public/assets/charge-<id>.webp con alfa.
Quita el fondo (verde croma con despill, negro para luz sumada, o ya con alfa), recorta TODOS los cuadros con la MISMA caja (el aro no se mueve
entre cuadros) y deja cada cuadro de FW px de ancho. Imprime los valores para CHARGE_ART.<id> (cw, ch, anchorFy, ringFill) de src/fx/chargeFx.ts.

Uso, desde frontend/:
  python tools/build-charge-sheet.py time                       # TIEMPO: art/cargando/cargando-time.png (verde) -> assets/charge-time.webp
  python tools/build-charge-sheet.py fire --bg black            # art/cargando/cargando-fire.png sobre negro -> assets/charge-fire.webp
  python tools/build-charge-sheet.py <id> [--src ruta.png] [--bg green|black|alpha] [--fw 320] [--cols 4] [--rows 2]
<id> = clave de CHARGE_ART (fire, energy, hielo, tulip, light, shadow, wild, luz, glitch, time). Después, en chargeFx.ts: pegar los 4 valores y
añadir `loop: { frames: 8, fps: 8, start: 0.8, grow: 1, outS: 0.25 }` a esa entrada (ver el comentario de `Art.loop`). Guía: §9.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('id')
ap.add_argument('--src')
ap.add_argument('--bg', choices=['green', 'black', 'alpha'])
ap.add_argument('--fw', type=int, default=320)
ap.add_argument('--cols', type=int, default=4)
ap.add_argument('--rows', type=int, default=2)
# (09-12-2026, optimización de peso) calidad WebP 85 (antes 92 fijo) y, para las hojas 2 x 4 de hoy, --fw 360 (antes 480): mitad de peso, se ve igual
ap.add_argument('--q', type=int, default=85)
a = ap.parse_args()

SRC = Path(a.src) if a.src else Path(f'art/cargando/cargando-{a.id}.png')
DST = Path(f'public/assets/charge-{a.id}.webp')
BG = a.bg or ('green' if a.id == 'time' else 'black')
COLS, ROWS, FW = a.cols, a.rows, a.fw

src = Image.open(SRC)
rgba = np.asarray(src.convert('RGBA')).astype(np.float32)
r, g, b, al = rgba[..., 0], rgba[..., 1], rgba[..., 2], rgba[..., 3]
if BG == 'green':
    exc = g - np.maximum(r, b)  # cuánto domina el verde: ~230 en el fondo, negativo en el oro
    alpha = np.clip(1 - (exc - 25) / 95, 0, 1) * (al / 255)
    g = np.minimum(g, np.maximum(r, b))  # despill: sin halo verde en los bordes
elif BG == 'black':
    # luz sumada (ADD): el negro ya es "nada"; el alfa sale del brillo para que los bordes se mezclen bien
    alpha = np.clip(np.maximum(np.maximum(r, g), b) / 255 * 1.15, 0, 1) * (al / 255)
else:
    alpha = al / 255
img = Image.fromarray(np.dstack([r, g, b, alpha * 255]).astype(np.uint8), 'RGBA')

cw, ch = img.width / COLS, img.height / ROWS
x0 = y0 = 1e9
x1 = y1 = -1
for rr in range(ROWS):
    for cc in range(COLS):
        cell = img.crop((round(cc * cw), round(rr * ch), round((cc + 1) * cw), round((rr + 1) * ch)))
        bb = cell.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
        if bb:
            x0, y0, x1, y1 = min(x0, bb[0]), min(y0, bb[1]), max(x1, bb[2]), max(y1, bb[3])
pad = 4
x0, y0, x1, y1 = max(0, x0 - pad), max(0, y0 - pad), min(cw, x1 + pad), min(ch, y1 + pad)
bw, bh = x1 - x0, y1 - y0
fh = round(bh * FW / bw)
sheet = Image.new('RGBA', (FW * COLS, fh * ROWS), (0, 0, 0, 0))
for rr in range(ROWS):
    for cc in range(COLS):
        box = (round(cc * cw + x0), round(rr * ch + y0), round(cc * cw + x1), round(rr * ch + y1))
        sheet.paste(img.crop(box).resize((FW, fh), Image.Resampling.LANCZOS), (cc * FW, rr * fh))
sheet.save(DST, format='WEBP', quality=a.q, method=6)
print(DST, sheet.size, DST.stat().st_size, 'bytes (fondo', BG + ')')
print(f"CHARGE_ART.{a.id} = cw {FW}, ch {fh}, anchorFy ~0.5 (centro del aro: medir), ringFill ~{(bw - 2 * pad) / bw:.2f}")
