import json, sys
import numpy as np
from PIL import Image, ImageDraw

FR = 'frontend/'
import os
PK = os.environ.get('PK', 'nxo')
d = json.load(open(FR + f'src/characters/{PK}-hits.json', encoding='utf-8'))
a = d['animations']['forehand-power']
c = a['cell']
im = Image.open(FR + f'public/assets/characters/{PK}-v2/' + a['file']).convert('RGBA')
cols = im.width // c['w']
f = im.crop((3 % cols * c['w'], 3 // cols * c['h'], 3 % cols * c['w'] + c['w'], 3 // cols * c['h'] + c['h']))
body = f.crop(f.getbbox())
sm = Image.open(FR + 'public/personajes/Nxo/aura-humo.png').convert('L')
cw, ch = sm.width // 2, sm.height // 2
cell = sm.crop((0, 0, cw, ch))
if os.environ.get('FLIP') == '1':
    cell = cell.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
# variantes: (ox, oy, h) en fracciones del cuerpo; w sale de la proporción de la celda
vs = [tuple(map(float, v.split(','))) for v in sys.argv[1:]]
P = 1.4
bw, bh = round(body.width * P), round(body.height * P)
tiles = []
for ox, oy, hk in vs:
    Hs = round(hk * bh)
    Ws = round(Hs * cw / ch)
    x, y = round(ox * bw), round(oy * bh)
    if os.environ.get('FLIP') == '1':
        x = bw - x - Ws
    L, T = min(0, x), min(0, y)
    R, B = max(bw, x + Ws), max(bh, y + Hs)
    cv = Image.new('RGBA', (R - L, B - T), (0, 0, 0, 255))
    s = cell.resize((Ws, Hs))
    cv.paste(Image.merge('RGBA', (s, s, s, Image.new('L', s.size, 255))), (x - L, y - T))
    cv.alpha_composite(body.resize((bw, bh)), (-L, -T))
    ImageDraw.Draw(cv).text((4, 4), f'{ox},{oy},{hk}', fill=(255, 255, 0, 255))
    tiles.append(cv)
Wt = sum(t.width for t in tiles)
Ht = max(t.height for t in tiles)
out = Image.new('RGB', (Wt, Ht))
x = 0
for t in tiles:
    out.paste(t.convert('RGB'), (x, 0))
    x += t.width
out.save(f'_temp/humo-ref/try-{PK}.png')
print(out.size)
