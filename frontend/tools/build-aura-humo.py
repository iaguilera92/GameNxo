"""Aura de HUMO de la pose de carga del ESPECIAL: art/aura/aura-humo.png (4 cuadros cuadrados en 2 x 2 sobre negro, el humo en el lado izquierdo,
detras de la espalda del personaje) -> public/assets/fx/aura-humo.webp.
Quita las lineas de la rejilla (inset), recorta TODOS los cuadros con la misma caja (solo donde hay humo: menos memoria) y los reduce a FH px de alto.
Imprime la caja como fraccion del cuadro cuadrado (CROP en src/fx/SmashCinematic.ts, AURA_SMOKE) y el tamano de cada cuadro.
Uso, desde frontend/:  python tools/build-aura-humo.py [hoja.png] [--no-levels]   (sin argumento: art/aura/aura-humo.png)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ARGS = [a for a in sys.argv[1:] if not a.startswith('--')]
SRC = Path(ARGS[0] if ARGS else 'art/aura/aura-humo.png')
LEVELS = '--no-levels' not in sys.argv  # la hoja ya viene brillante: sin la curva de niveles
DST = Path('public/assets/fx/aura-humo.webp')
COLS, ROWS = 2, 2
INSET = 5  # px: la rejilla del original trae una linea fina en los bordes de cada cuadro
FH = 480  # alto de cada cuadro final
# (09-12-2026, usuario: 'no se ve') el humo del original es tenue (brillo medio ~70 de 255) y en ADD casi desaparece: curva de niveles
GAMMA, GAIN = 0.7, 1.3

im = Image.open(SRC).convert('RGB')
cw, ch = im.width / COLS, im.height / ROWS
cells = []
for r in range(ROWS):
    for c in range(COLS):
        x0, y0 = round(c * cw) + INSET, round(r * ch) + INSET
        cells.append(im.crop((x0, y0, round((c + 1) * cw) - INSET, round((r + 1) * ch) - INSET)))
cw2, ch2 = cells[0].size
# caja comun donde hay humo (brillo > umbral) en cualquiera de los cuadros
bx0, by0, bx1, by1 = cw2, ch2, 0, 0
for cell in cells:
    lum = np.asarray(cell.convert('L')).astype(int)
    ys, xs = np.nonzero(lum > 10)
    if len(xs):
        bx0, by0, bx1, by1 = min(bx0, xs.min()), min(by0, ys.min()), max(bx1, xs.max() + 1), max(by1, ys.max() + 1)
pad = 6
bx0, by0, bx1, by1 = max(0, bx0 - pad), max(0, by0 - pad), min(cw2, bx1 + pad), min(ch2, by1 + pad)
k = FH / (by1 - by0)
fw = round((bx1 - bx0) * k)
sheet = Image.new('RGB', (fw * COLS, FH * ROWS), (0, 0, 0))
for i, cell in enumerate(cells):
    f = cell.crop((bx0, by0, bx1, by1)).resize((fw, FH), Image.Resampling.LANCZOS)
    sheet.paste(f, ((i % COLS) * fw, (i // COLS) * FH))
arr = np.asarray(sheet).astype(np.float32) / 255.0
arr[arr.max(axis=2) < 0.05] = 0  # el negro casi negro, a negro (sin esto la curva levanta ruido y el webp pesa el doble)
g, k = (GAMMA, GAIN) if LEVELS else (1.0, 1.0)
sheet = Image.fromarray((np.clip(np.power(arr, g) * k, 0, 1) * 255).round().astype(np.uint8))
sheet.save(DST, format='WEBP', quality=90, method=6)
# la caja como fraccion del cuadro ORIGINAL (cuadrado de cw x ch con el inset sumado)
fx0, fy0, fx1, fy1 = (bx0 + INSET) / cw, (by0 + INSET) / ch, (bx1 + INSET) / cw, (by1 + INSET) / ch
print(DST, sheet.size, DST.stat().st_size, 'bytes; cuadro', fw, 'x', FH)
print(f'CROP = {{ x0: {fx0:.3f}, y0: {fy0:.3f}, x1: {fx1:.3f}, y1: {fy1:.3f} }}  w {fw}  h {FH}')
