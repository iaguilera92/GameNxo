"""Variantes de color del impacto de ATURDIR (hoja naranja de art/aturdir-impact.png).
Cambia el tono (HSV) y deja intactos el negro, el blanco y el brillo. Escribe public/assets/fx/aturdir-impact-<variante>.webp
(1280 de ancho, 4 x 2 cuadros de 320). La hoja naranja original (aturdir-impact.webp) no se toca.
Uso, desde frontend/:  python tools/build-stun-fx.py
"""
from pathlib import Path
from PIL import Image

SRC = Path('art/aturdir-impact.png')
OUT = Path('public/assets/fx')
WIDTH = 1280
# tono destino en grados (el naranja de la hoja ronda los 30)
VARIANTS = {'blue': 205, 'green': 130, 'violet': 275}

base = Image.open(SRC).convert('RGB')
base = base.resize((WIDTH, round(base.height * WIDTH / base.width)), Image.Resampling.LANCZOS)
h, s, v = base.convert('HSV').split()
for name, deg in VARIANTS.items():
    shift = round((deg - 30) / 360 * 256)
    h2 = h.point(lambda x, d=shift: (x + d) % 256)
    out = Image.merge('HSV', (h2, s, v)).convert('RGB')
    dst = OUT / f'aturdir-impact-{name}.webp'
    out.save(dst, format='WEBP', quality=90, method=6)
    print(dst, dst.stat().st_size)
