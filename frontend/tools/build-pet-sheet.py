"""
Hoja de una MASCOTA (fuente 4x2 de ChatGPT, fondo transparente) -> WebP 4x2 de celdas `--cell` (192) para Phaser.
  py tools/build-pet-sheet.py art/mascotas/perro-dash-v2.png public/assets/mascotas/perro-dash.webp [--ref <webp viejo 4xN>] [--cell 192]
Con --ref, el dibujo se escala y se apoya igual que en la hoja vieja (mismo alto medio y misma línea de pies medias): así no cambia el
tamaño en pantalla ni la calibración del código (dogDefLayout, PET_BESIDE...). Sin --ref, solo se reduce la celda.
"""
import argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--ref'); ap.add_argument('--cell', type=int, default=192)
ap.add_argument('--cols', type=int, default=4); ap.add_argument('--rows', type=int, default=2)
a = ap.parse_args()

def cells(im, cols, rows):
    W, H = im.size; cw, ch = W / cols, H / rows
    return [im.crop((round(i * cw), round(j * ch), round((i + 1) * cw), round((j + 1) * ch))) for j in range(rows) for i in range(cols)]

def box(c):
    m = np.array(c)[:, :, 3] > 20
    ys = np.where(m.any(1))[0]; xs = np.where(m.any(0))[0]
    return ys[0] / m.shape[0], (ys[-1] + 1) / m.shape[0], xs[0] / m.shape[1], (xs[-1] + 1) / m.shape[1]

src = Image.open(a.src).convert('RGBA')
sc = cells(src, a.cols, a.rows)
C = a.cell
k, foot = 1.0, None
if a.ref:
    ref = Image.open(a.ref).convert('RGBA')
    rw, rh = ref.size
    rc = cells(ref, rw // C, rh // C)
    rb = [box(c) for c in rc]; sb = [box(c) for c in sc]
    k = np.mean([b[1] - b[0] for b in rb]) / np.mean([b[1] - b[0] for b in sb])
    foot = np.mean([b[1] for b in rb])
    # (09-12-2026) sin salirse de la celda: si el dibujo es más ancho (la gata, con su cola larga), se achica lo justo
    k = min(k, 0.97 / max(b[3] - b[2] for b in sb))
out = Image.new('RGBA', (C * a.cols, C * a.rows), (0, 0, 0, 0))
sfoot = np.mean([box(c)[1] for c in sc])
for i, c in enumerate(sc):
    s = round(C * k)
    f = c.resize((s, s), Image.Resampling.LANCZOS)
    x = (C - s) // 2
    y = round((foot * C) - sfoot * s) if foot is not None else (C - s) // 2
    cell = Image.new('RGBA', (C, C), (0, 0, 0, 0)); cell.alpha_composite(f, (x, y)) if 0 <= x and 0 <= y and x + s <= C and y + s <= C else cell.paste(f, (x, y), f)
    out.alpha_composite(cell, ((i % a.cols) * C, (i // a.cols) * C))
    bb = box(cell)
    if bb[0] < 0.005 or bb[1] > 0.995 or bb[2] < 0.005 or bb[3] > 0.995: print(f'aviso: cuadro {i + 1} toca el borde de su celda')
out.save(a.dst, quality=90, method=6)
print(f'{a.dst}: {out.size}, escala {k:.3f}')
