"""ESPECIAL LAVA: art/especiales/lava.png (4 x 2 de 512, verde croma) -> public/assets/ball-lava.webp (4 x 2 de CELL, pelota CENTRADA en cada cuadro)."""
import numpy as np, math
from PIL import Image
CELL = 320
src = np.asarray(Image.open('art/especiales/lava.png').convert('RGBA')).astype(np.float32)
r, g, b = src[..., 0], src[..., 1], src[..., 2]
exc = g - np.maximum(r, b)          # fondo ~240; la pelota (amarillo verdoso) <= 15
alpha = np.clip(1 - (exc - 30) / 90, 0, 1)
g2 = np.where(exc > 15, np.maximum(r, b), g)  # despill solo donde el verde domina (la pelota queda igual)
img = np.dstack([r, g2, b, alpha * 255]).astype(np.uint8)
HALF = 336
out = Image.new('RGBA', (CELL * 4, CELL * 2), (0, 0, 0, 0))
angs = []
for k in range(8):
    rr, cc = divmod(k, 4)
    cell = img[rr * 512:(rr + 1) * 512, cc * 512:(cc + 1) * 512]
    R, G, B = cell[..., 0].astype(int), cell[..., 1].astype(int), cell[..., 2].astype(int)
    ball = (G > 150) & (R > 120) & (B < 140) & (G - R > -20) & (G - R < 90) & (cell[..., 3] > 200)
    yy, xx = np.mgrid[0:512, 0:512]
    ball &= ((xx - 370) ** 2 + (yy - 146) ** 2) < 75 ** 2
    by, bx = np.where(ball)
    cx, cy = int(round(np.median(bx))), int(round(np.median(by)))
    ay, ax = np.where(cell[..., 3] > 100)
    angs.append(math.degrees(math.atan2(cy - ay.mean(), cx - ax.mean())))
    big = Image.new('RGBA', (HALF * 2, HALF * 2), (0, 0, 0, 0))
    big.paste(Image.fromarray(cell, 'RGBA'), (HALF - cx, HALF - cy))
    out.paste(big.resize((CELL, CELL), Image.Resampling.LANCZOS), (cc * CELL, rr * CELL))
    print(k, 'pelota', cx, cy)
out.save('public/assets/ball-lava.webp', format='WEBP', quality=92, method=6)
print('eje (grados, pelota respecto del centro de la lava):', round(float(np.median(angs)), 1))
