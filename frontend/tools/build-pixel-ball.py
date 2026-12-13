"""ESPECIAL PIXEL (8-bit, ÉPICO): art/especiales/pixel.png (4 x 2 de 512, verde croma) -> public/assets/ball-pixel.webp (4 x 2 de CELL, pelota CENTRADA
en cada cuadro), como tools/build-lava-ball.py. Quita el verde (con despill en los bordes), busca la pelota amarilla de cada cuadro y la deja en el centro.
Imprime el eje de la estela (grados) para `rotationOffset` en fx/smashElementFx.ts.
Uso, desde frontend/:  python tools/build-pixel-ball.py
"""
import math
import numpy as np
from PIL import Image

SRC = 'art/especiales/pixel.png'
DST = 'public/assets/ball-pixel.webp'
CELL = 320
SRC_CELL = 512
HALF = 340  # recorte alrededor de la pelota (la estela llega hasta ~330 px de ella)

src = np.asarray(Image.open(SRC).convert('RGBA')).astype(np.float32)
r, g, b = src[..., 0], src[..., 1], src[..., 2]
exc = g - np.maximum(r, b)                   # fondo ~255; el dibujo (amarillo, naranja, rojo, magenta, cian, morado) <= ~60
alpha = np.clip(1 - (exc - 70) / 110, 0, 1)
g2 = np.where(exc > 30, np.maximum(r, b), g)  # despill: el borde mezclado con el verde pierde el verde
img = np.dstack([r, g2, b, alpha * 255]).astype(np.uint8)

out = Image.new('RGBA', (CELL * 4, CELL * 2), (0, 0, 0, 0))
angs = []
for k in range(8):
    rr, cc = divmod(k, 4)
    cell = img[rr * SRC_CELL:(rr + 1) * SRC_CELL, cc * SRC_CELL:(cc + 1) * SRC_CELL]
    R, G, B, A = (cell[..., i].astype(int) for i in range(4))
    ball = (R > 230) & (G > 190) & (B < 120) & (A > 200)  # amarillo de la pelota
    yy, xx = np.mgrid[0:SRC_CELL, 0:SRC_CELL]
    ball &= (xx > 256) & (yy < 330)  # la pelota va arriba a la derecha; la estela (también con amarillos) abajo a la izquierda
    by, bx = np.where(ball)
    cx, cy = int(round(np.median(bx))), int(round(np.median(by)))
    ay, ax = np.where(A > 100)
    angs.append(math.degrees(math.atan2(cy - ay.mean(), cx - ax.mean())))
    big = Image.new('RGBA', (HALF * 2, HALF * 2), (0, 0, 0, 0))
    big.paste(Image.fromarray(cell, 'RGBA'), (HALF - cx, HALF - cy))
    out.paste(big.resize((CELL, CELL), Image.Resampling.LANCZOS), (cc * CELL, rr * CELL))
    print(k, 'pelota', cx, cy)
out.save(DST, format='WEBP', quality=92, method=6)
print(DST, round(__import__('os').path.getsize(DST) / 1024), 'KB')
print('eje (grados, pelota respecto del centro del dibujo):', round(float(np.median(angs)), 1))
