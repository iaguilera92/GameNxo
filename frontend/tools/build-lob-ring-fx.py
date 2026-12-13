"""Círculo del SUPER SMASH (LobMarker): la hoja del usuario, TAL CUAL (art/lob-ring/lob-target-ring-blue-hd-source.png, 1774 x 887, 8 aros en 4 x 2).
Solo se le agregan 2 x 1 px transparentes abajo a la derecha (1776 x 888: cuadros exactos de 444) y se guarda en WebP:
  public/assets/fx/lob-ring-blue.webp   la hoja azul, sin cambios
  public/assets/fx/lob-ring-gold.webp   la MISMA hoja en DORADO (el personaje se paró en el círculo): solo cambia el color; forma, brillo y alfa iguales
La variante se hace aquí, no con setTint: el azul pasa a oro, el cian del aro a oro claro y el blanco se conserva.
Uso, desde frontend/:  python tools/build-lob-ring-fx.py
"""
from pathlib import Path
from PIL import Image

SRC = Path('art/lob-ring/lob-target-ring-blue-hd-source.png')
OUT = Path('public/assets/fx')
SIZE = (1776, 888)  # 4 x 2 cuadros de 444

DEEP = (235, 130, 10)    # oro oscuro (donde la hoja es azul puro)
LIGHT = (255, 226, 92)   # oro claro (donde la hoja es cian)
SHINE = (255, 250, 222)  # el blanco del centro del trazo


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


src = Image.open(SRC).convert('RGBA')
base = Image.new('RGBA', SIZE, (0, 0, 0, 0))
base.paste(src, (0, 0))
dst = OUT / 'lob-ring-blue.webp'
base.save(dst, format='WEBP', quality=92, method=6)
print(dst, dst.stat().st_size)

gold = Image.new('RGBA', base.size)
s = base.load()
o = gold.load()
for y in range(base.height):
    for x in range(base.width):
        r, g, b, a = s[x, y]
        if a == 0:
            o[x, y] = (0, 0, 0, 0)
            continue
        white = min(r, g, b) / 255
        o[x, y] = (*lerp(lerp(DEEP, LIGHT, g / 255), SHINE, white), a)
dst = OUT / 'lob-ring-gold.webp'
gold.save(dst, format='WEBP', quality=92, method=6)
print(dst, dst.stat().st_size)
