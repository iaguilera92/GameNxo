"""Impacto del golpe con ESPECIAL (SMASH) y con ULTI: variantes de color de las hojas doradas de 8 cuadros (4 x 2).
  art/especial-impact.png -> public/assets/fx/especial-impact-<variante>.webp  (1024 x 512: cuadros de 256)
  art/ulti-impact.png     -> public/assets/fx/ulti-impact-<variante>.webp      (1152 x 576: cuadros de 288)
Cambia el tono (HSV) y deja el negro, el blanco y el brillo. Qué poder usa qué color: SPECIAL_LOOK / ULTI_LOOK en src/fx/ImpactFx.ts.
Uso, desde frontend/:  python tools/build-special-fx.py
"""
from pathlib import Path
from PIL import Image

OUT = Path('public/assets/fx')
# nombre de salida: (fuente, ancho final, tono del oro de la hoja)
SOURCES = {
    'especial-impact': (Path('art/especial-impact.png'), 1024, 40),
    'ulti-impact': (Path('art/ulti-impact.png'), 1152, 32),
}
# variante: tono destino en grados (None = igual) y multiplicador de saturación
VARIANTS = {
    'gold': (None, 1.0),
    'red': (4, 1.0),
    'blue': (205, 1.0),
    'green': (130, 1.0),
    'violet': (275, 1.0),
    'white': (None, 0.12),
}

for prefix, (src, width, base_hue) in SOURCES.items():
    base = Image.open(src).convert('RGB')
    base = base.resize((width, round(base.height * width / base.width)), Image.Resampling.LANCZOS)
    h, s, v = base.convert('HSV').split()
    for name, (deg, sat) in VARIANTS.items():
        h2 = h if deg is None else h.point(lambda x, d=round((deg - base_hue) / 360 * 256): (x + d) % 256)
        s2 = s if sat == 1.0 else s.point(lambda x, k=sat: round(x * k))
        out = Image.merge('HSV', (h2, s2, v)).convert('RGB')
        dst = OUT / f'{prefix}-{name}.webp'
        out.save(dst, format='WEBP', quality=90, method=6)
        print(dst, out.size, dst.stat().st_size)
