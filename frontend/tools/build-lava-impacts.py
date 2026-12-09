"""ESPECIAL LAVA: bote e impacto (Codex, 4 x 2 de 512 sobre verde) -> public/assets/lava-impact.webp y lava-player-hit.webp (4 x 2 de 320, cuadro entero: el ancla no cambia)."""
import numpy as np
from PIL import Image
CELL = 320
for src, dst in [('art/especiales/impacto-lava-suelo.png', 'public/assets/lava-impact.webp'), ('art/especiales/impacto-lava-rival.png', 'public/assets/lava-player-hit.webp')]:
    a = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    exc = g - np.maximum(r, b)
    alpha = np.clip(1 - (exc - 25) / 95, 0, 1)
    g = np.minimum(g, np.maximum(r, b))
    img = Image.fromarray(np.dstack([r, g, b, alpha * 255]).astype(np.uint8), 'RGBA')
    out = img.resize((CELL * 4, CELL * 2), Image.Resampling.LANCZOS)
    out.save(dst, format='WEBP', quality=90, method=6)
    print(dst, out.size)
