"""
(cambio 818, usuario: la app pesa 120 MB) Pasada final de PESO para los WebP del juego.

  python tools/recompress-webp.py                      # tiras de personajes: public/assets/characters/ (todas)
  python tools/recompress-webp.py nxo-v2 nxo-inferno   # solo esas carpetas de personajes
  python tools/recompress-webp.py --extra              # el RESTO de public/assets (mascotas, fx, ui, emotes, ambientes, bolas...), con protecciones
  python tools/recompress-webp.py --extra --lossless   # ademas los que hoy estan SIN pérdida (VP8L)
  python tools/recompress-webp.py ... --dry            # solo mide, no escribe

Vuelve a guardar con calidad 80 y alfa 70 (method 6): ~40 % menos peso y a simple vista igual (comparado a 2x). Lo ya hecho queda marcado
en su EXIF (Software = "rf-q80") y se salta, asi que correrlo dos veces no degrada nada. Reglas:
  - mismo ancho y alto que el original (si no, no se escribe);
  - solo reemplaza si el resultado pesa menos;
  - PERSONAJES: todas las tiras (se comprobo a ojo);
  - --extra (hay transparencias delicadas, brillos ADD, UI chica): solo cambia un archivo si ahorra >= 20 KB y >= 25 % y su calidad medida
    (PSNR sobre color premultiplicado por el alfa, lo que se ve sobre cualquier fondo) es >= 35 dB; el resto queda como esta. Los
    VP8L (sin pérdida, a proposito) no se tocan salvo con --lossless;
  - despues de regenerar con build-moves / build-ulti / build-hd (o de rehacer un efecto), volver a correrlo en esa carpeta o con --extra.
Los PNG fuente de public/personajes/ y de art/ no se tocan.
"""
import io
import os
import sys
import time
from PIL import Image

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets')
CHARS = os.path.join(ASSETS, 'characters')
MARK = 'rf-q80'
QUALITY, ALPHA_Q, METHOD = 80, 70, 6
EXTRA_MIN_SAVE, EXTRA_MIN_PCT, EXTRA_MIN_DB = 20 * 1024, 0.25, 35.0


def marked(im):
    return MARK.encode() in (im.info.get('exif') or b'')


def kind(path):
    with open(path, 'rb') as f:
        return f.read(16)[12:16]


def encode(rgba):
    exif = Image.Exif()
    exif[0x0131] = MARK  # Software
    b = io.BytesIO()
    rgba.save(b, 'WEBP', quality=QUALITY, alpha_quality=ALPHA_Q, method=METHOD, exif=exif.tobytes())
    return b.getvalue()


def psnr(a_img, b_bytes):
    """PSNR del color premultiplicado por el alfa (lo que se ve sobre un fondo cualquiera)."""
    import numpy as np
    a = np.asarray(a_img).astype(np.float32)
    c = np.asarray(Image.open(io.BytesIO(b_bytes)).convert('RGBA')).astype(np.float32)
    pa = a[..., :3] * (a[..., 3:4] / 255)
    pc = c[..., :3] * (c[..., 3:4] / 255)
    mse = float(((pa - pc) ** 2).mean())
    return 99.0 if mse == 0 else 10 * np.log10(255 * 255 / mse)


def replace(tmp, path):
    # Windows: el antivirus / el visor puede tener el archivo abierto un instante; se reintenta
    for _ in range(8):
        try:
            os.replace(tmp, path)
            return True
        except PermissionError:
            time.sleep(0.5)
    os.remove(tmp)
    return False


def files(argv, extra):
    if extra:
        for root, dirs, fns in os.walk(ASSETS):
            if os.path.abspath(root).startswith(os.path.abspath(CHARS)):
                continue
            for fn in sorted(fns):
                if fn.lower().endswith('.webp'):
                    yield os.path.join(root, fn)
        return
    names = [a for a in argv if not a.startswith('--')]
    for d in sorted(x for x in os.listdir(CHARS) if os.path.isdir(os.path.join(CHARS, x)) and (not names or x in names)):
        for fn in sorted(os.listdir(os.path.join(CHARS, d))):
            if fn.lower().endswith('.webp'):
                yield os.path.join(CHARS, d, fn)


def main(argv):
    dry, extra, lossless = '--dry' in argv, '--extra' in argv, '--lossless' in argv
    before = after = skipped = changed = kept = 0
    for path in files(argv, extra):
        size = os.path.getsize(path)
        before += size
        after += size  # se corrige abajo si se reemplaza
        k = kind(path)
        if extra and k == b'VP8L' and not lossless:
            kept += 1
            continue
        with Image.open(path) as im:
            if marked(im):
                skipped += 1
                continue
            rgba = im.convert('RGBA')
        data = encode(rgba)
        with Image.open(io.BytesIO(data)) as chk:
            if chk.size != rgba.size:
                continue
        new = len(data)
        if new >= size:
            continue
        if extra and (size - new < EXTRA_MIN_SAVE or (size - new) / size < EXTRA_MIN_PCT or psnr(rgba, data) < EXTRA_MIN_DB):
            kept += 1
            continue
        if dry:
            after -= size - new
            changed += 1
            continue
        tmp = path + '.tmp'
        with open(tmp, 'wb') as f:
            f.write(data)
        if replace(tmp, path):
            after -= size - new
            changed += 1
        else:
            print('  no se pudo reemplazar (archivo en uso):', path)
    print(f'{changed} recomprimidos · {skipped} ya hechos · {kept} dejados como estaban (protecciones)')
    print(f'antes {before / 1048576:.1f} MB -> despues {after / 1048576:.1f} MB' + ('  (--dry: no se escribió nada)' if dry else ''))


if __name__ == '__main__':
    main(sys.argv[1:])
