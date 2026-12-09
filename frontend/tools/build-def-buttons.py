"""Botones de los DEFENSIVOS: art/botones/defensivo/btn-def-<id>.png (1024, transparente) -> public/assets/ui/btn-def-<id>.webp (256, recortado al disco).
El de la mascota (perro) no se aplica todavía (usuario)."""
from PIL import Image
IDS = ['blink', 'shadow', 'jump', 'flip', 'skate', 'lightning', 'slowmo', 'flash', 'wings']
for i in IDS:
    im = Image.open(f'art/botones/defensivo/btn-def-{i}.png').convert('RGBA')
    bb = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    cx, cy = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
    half = max(bb[2] - bb[0], bb[3] - bb[1]) / 2 + 4
    out = im.crop((round(cx - half), round(cy - half), round(cx + half), round(cy + half))).resize((256, 256), Image.Resampling.LANCZOS)
    dst = f'public/assets/ui/btn-def-{i}.webp'
    out.save(dst, format='WEBP', quality=88, method=6)
    print(dst)
