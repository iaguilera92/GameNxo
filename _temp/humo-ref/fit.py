import json
import numpy as np
from PIL import Image, ImageFilter

FR = 'frontend/'
d = json.load(open(FR + 'src/characters/nxo-hits.json', encoding='utf-8'))
a = d['animations']['forehand-power']
c = a['cell']
im = Image.open(FR + 'public/assets/characters/nxo-v2/' + a['file']).convert('RGBA')
cols = im.width // c['w']
f = im.crop((3 % cols * c['w'], 3 // cols * c['h'], 3 % cols * c['w'] + c['w'], 3 // cols * c['h'] + c['h']))
bb = f.getbbox()
body = f.crop(bb)
bw, bh = body.size
print('sprite cell', f.size, 'body bbox', bb)

sm = Image.open(FR + 'public/personajes/Nxo/aura-humo.png').convert('L')
W, H = sm.size
cw, ch = W // 2, H // 2
cells = [np.asarray(sm.crop((i % 2 * cw, i // 2 * ch, i % 2 * cw + cw, i // 2 * ch + ch))).astype(np.float32) / 255 for i in range(4)]
avg = sum(cells) / 4

# mask del cuerpo a escala de trabajo
K = 200  # alto del cuerpo en px de trabajo
sc = K / bh
mw, mh = round(bw * sc), K
mask = np.asarray(body.split()[3].resize((mw, mh))) > 60
ring_img = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))
ring = (np.asarray(ring_img) > 0) & ~mask
inner = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(9))) > 0

best = None
for hk in np.arange(0.9, 1.16, 0.02):  # alto de la celda de humo / alto del cuerpo
    Hs = round(K * hk)
    Ws = round(Hs * cw / ch)
    s = np.asarray(Image.fromarray((avg * 255).astype(np.uint8)).resize((Ws, Hs), Image.Resampling.BILINEAR)).astype(np.float32) / 255
    for ox in range(round(-0.35 * mw), round(-0.1 * mw), 2):  # posición de la celda respecto al cuerpo
        for oy in range(round(-0.12 * mh), round(0.08 * mh), 2):
            # recorte de la celda que cae sobre la ventana del cuerpo
            x0, y0 = max(0, -ox), max(0, -oy)
            x1, y1 = min(Ws, mw - ox), min(Hs, mh - oy)
            if x1 - x0 < mw * 0.6 or y1 - y0 < mh * 0.6:
                continue
            win = np.zeros((mh, mw), np.float32)
            win[y0 + oy:y1 + oy, x0 + ox:x1 + ox] = s[y0:y1, x0:x1]
            score = win[ring].mean() - 2.0 * win[inner].mean()
            if best is None or score > best[0]:
                best = (score, hk, ox / mw, oy / mh, Ws / mw, Hs / mh)
print('best score %.3f hk %.2f ox %.3f oy %.3f w %.3f h %.3f (fracciones del cuerpo)' % best)
json.dump({'ox': best[2], 'oy': best[3], 'w': best[4], 'h': best[5]}, open('_temp/humo-ref/fit.json', 'w'))
# vista previa
_, hk, oxf, oyf, wf, hf = best
P = 2
Bw, Bh = bw * P, bh * P
Ws, Hs = round(wf * Bw), round(hf * Bh)
ox, oy = round(oxf * Bw), round(oyf * Bh)
L, T = min(0, ox), min(0, oy)
R, Bt = max(Bw, ox + Ws), max(Bh, oy + Hs)
canvas = Image.new('RGBA', (R - L, Bt - T), (0, 0, 0, 255))
smk = Image.fromarray((cells[0] * 255).astype(np.uint8)).resize((Ws, Hs))
canvas.paste(Image.merge('RGBA', (smk, smk, smk, Image.new('L', smk.size, 255))), (ox - L, oy - T))
canvas.alpha_composite(body.resize((Bw, Bh)), (-L, -T))
canvas.convert('RGB').save('_temp/humo-ref/fit-preview.png')
