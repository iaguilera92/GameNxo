# Mide la silueta visible (caja del alfa) de cada cuadro de unas tiras WebP. Lo usa tools/test-sprite-sizes.mjs.
#   python tools/measure-sprites.py <entrada.json> <salida.json>
# entrada: [{ "key": "...", "path": "...webp", "frames": 8, "cw": 158, "ch": 234 }, ...]
# salida:  { "<key>": [ { "top": y, "bottom": y, "left": x, "right": x } | null, ... ], ... }  (px de la celda; null = cuadro vacío)
import json
import sys

from PIL import Image

ALPHA_MIN = 40  # por debajo, el pixel es bruma del borde (sombras suaves, antialias)


def main() -> None:
    src, dst = sys.argv[1], sys.argv[2]
    clips = json.load(open(src, encoding='utf-8'))
    out = {}
    for c in clips:
        try:
            im = Image.open(c['path']).convert('RGBA')
        except Exception as e:  # tira que falta o ilegible: lo decide la prueba
            out[c['key']] = {'error': str(e)}
            continue
        cw, ch, n = c['cw'], c['ch'], c['frames']
        frames = []
        for i in range(n):
            cell = im.crop((i * cw, 0, (i + 1) * cw, ch))
            alpha = cell.getchannel('A').point(lambda v: 255 if v >= ALPHA_MIN else 0)
            bb = alpha.getbbox()
            frames.append(None if bb is None else {'left': bb[0], 'top': bb[1], 'right': bb[2], 'bottom': bb[3]})
        out[c['key']] = {'size': list(im.size), 'frames': frames}
    json.dump(out, open(dst, 'w', encoding='utf-8'))


if __name__ == '__main__':
    main()
