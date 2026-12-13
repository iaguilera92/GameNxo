"""ESPECIAL PIXEL (8-bit, ÉPICO): bote e impacto (Codex, 4 x 2 de 512 sobre verde) -> public/assets/pixel-impact.webp y pixel-player-hit.webp
(4 x 2 de 320, cuadro entero: el ancla no cambia), como tools/build-lava-impacts. Una hoja que aún no esté se salta (se avisa).
Uso, desde frontend/:  python tools/build-pixel-impacts.py
"""
import os
import numpy as np
from PIL import Image

CELL = 320
SHEETS = [
    ('art/especiales/impacto-pixel-suelo.png', 'public/assets/pixel-impact.webp'),      # el bote en el suelo
    ('art/especiales/impacto-pixel-rival.png', 'public/assets/pixel-player-hit.webp'),  # el golpe al rival, con el "K.O."
]
for src, dst in SHEETS:
    if not os.path.exists(src):
        print('FALTA', src, '(se salta)')
        continue
    a = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    exc = g - np.maximum(r, b)                   # fondo ~255; el dibujo (paleta retro sin verde) <= ~60
    alpha = np.clip(1 - (exc - 70) / 110, 0, 1)
    g = np.where(exc > 30, np.maximum(r, b), g)  # despill solo en los bordes mezclados con el verde
    img = Image.fromarray(np.dstack([r, g, b, alpha * 255]).astype(np.uint8), 'RGBA')
    out = img.resize((CELL * 4, CELL * 2), Image.Resampling.LANCZOS)
    out.save(dst, format='WEBP', quality=92, method=6)
    print(dst, out.size, round(os.path.getsize(dst) / 1024), 'KB')
