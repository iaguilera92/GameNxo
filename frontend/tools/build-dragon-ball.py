"""ESPECIAL DRAGÓN: art/especiales/ball-dragon.png (4 x 2 de 512 sobre NEGRO, fuego) -> public/assets/ball-dragon.webp (4 x 2 de 320).
El alfa sale del brillo y el color se des-multiplica (sobre cualquier fondo se ve como sobre el negro original)."""
import numpy as np
from PIL import Image
CELL = 288
a = np.asarray(Image.open('art/especiales/ball-dragon.png').convert('RGB')).astype(np.float32) / 255
alpha = np.clip(a.max(axis=2) * 1.2, 0, 1)
rgb = np.clip(a / np.maximum(alpha, 1e-4)[..., None], 0, 1)
img = Image.fromarray((np.dstack([rgb, alpha]) * 255).astype(np.uint8), 'RGBA')
out = img.resize((CELL * 4, CELL * 2), Image.Resampling.LANCZOS)
out.save('public/assets/ball-dragon.webp', format='WEBP', quality=78, method=6)
print(out.size)
