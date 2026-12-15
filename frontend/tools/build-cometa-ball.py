"""ESPECIAL COMETA: art/especiales/cometa-flight-preview.png (3 x 2 de 512, con alfa) -> public/assets/ball-cometa.webp (3 x 2 de CELL,
la ROCA (cabeza del cometa) CENTRADA en cada cuadro, como tools/build-lava-ball.py). Quita la neblina casi invisible (alfa <= 96).
Uso, desde frontend/:  python tools/build-cometa-ball.py"""
import numpy as np
from PIL import Image
CELL, SRC, HALF = 400, 512, 400
src = np.asarray(Image.open('art/especiales/cometa-flight-preview.png').convert('RGBA')).copy()
a = src[..., 3].astype(np.float32)
a = np.where(a <= 96, 0, np.where(a < 255, (a - 96) * 255 / 159, a))
src[..., 3] = np.round(a).astype(np.uint8)
src[a == 0] = 0
out = Image.new('RGBA', (CELL * 3, CELL * 2), (0, 0, 0, 0))
for k in range(6):
    rr, cc = divmod(k, 3)
    cell = src[rr * SRC:(rr + 1) * SRC, cc * SRC:(cc + 1) * SRC]
    R, G, B, A = (cell[..., i].astype(int) for i in range(4))
    rock = (A > 200) & (B < 120) & (R < 70)  # la roca oscura; la llama es azul brillante
    yy, xx = np.mgrid[0:SRC, 0:SRC]
    rock &= yy < 260
    by, bx = np.where(rock)
    cx, cy = int(round(np.median(bx))), int(round(np.median(by)))
    big = Image.new('RGBA', (HALF * 2, HALF * 2), (0, 0, 0, 0))
    big.paste(Image.fromarray(cell, 'RGBA'), (HALF - cx, HALF - cy))
    out.paste(big.resize((CELL, CELL), Image.Resampling.LANCZOS), (cc * CELL, rr * CELL))
    print(k, 'roca', cx, cy, len(bx), 'px')
out.save('public/assets/ball-cometa.webp', format='WEBP', quality=92, method=6)
