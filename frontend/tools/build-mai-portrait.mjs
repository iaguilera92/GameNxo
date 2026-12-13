// Retrato fijo aprobado de Mai: quita el croma verde y conserva las hojas de la flor.
// Uso desde frontend/: node tools/build-mai-portrait.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, save } from './png-lite.mjs';
import { pngToWebp } from './image-out.mjs';
import { keepEnclosedGreen } from './keep-enclosed-green.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'public', 'personajes', 'Mai', 'pj-mai-portrait.png');
const TMP = join(ROOT, '_tmp', 'mai-portrait-transparent.png');
const OUT = join(ROOT, 'public', 'assets', 'characters', 'mai_portrait.webp');

const image = decode(SRC);
const px = Buffer.from(image.px);
for (let i = 0; i < image.w * image.h; i++) {
  const o = i * 4;
  const r = image.px[o], g = image.px[o + 1], b = image.px[o + 2];
  const dom = g - Math.max(r, b);
  if (g > 120 && dom > 70) px[o + 3] = 0;
  else if (g > 100 && dom > 30) {
    px[o + 3] = Math.round(255 * (1 - (dom - 30) / 40));
    px[o + 1] = Math.max(r, b);
  }
}
keepEnclosedGreen(image.px, px, image.w, image.h);
// El emblema está en una región fija y pequeña; rescata los componentes verdes
// cerrados allí aunque el nuevo render haya dejado una abertura de 1 px en el contorno.
const roi = { x0: 430, y0: 78, x1: 565, y1: 140 };
const rw = roi.x1 - roi.x0, rh = roi.y1 - roi.y0;
const seen = new Uint8Array(rw * rh);
for (let s = 0; s < seen.length; s++) {
  if (seen[s]) continue;
  const x = s % rw, y = (s / rw) | 0;
  const isGreen = (q) => {
    const o = q * 4, r = image.px[o], g = image.px[o + 1], b = image.px[o + 2];
    return image.px[o + 3] > 0 && g - Math.max(r, b) > 10;
  };
  const gx = roi.x0 + x, gy = roi.y0 + y, p = gy * image.w + gx;
  if (!isGreen(p)) { seen[s] = 1; continue; }
  const region = [s]; seen[s] = 1; let edge = false;
  for (let k = 0; k < region.length; k++) {
    const q = region[k], qx = q % rw, qy = (q / rw) | 0;
    if (qx === 0 || qy === 0 || qx === rw - 1 || qy === rh - 1) edge = true;
    for (const n of [q - 1, q + 1, q - rw, q + rw]) {
      if (n < 0 || n >= seen.length || seen[n]) continue;
      seen[n] = 1;
      if (isGreen((roi.y0 + ((n / rw) | 0)) * image.w + roi.x0 + n % rw)) region.push(n);
    }
  }
  if (!edge && region.length >= 8 && region.length <= 10000) {
    for (const q of region) {
      const i = ((roi.y0 + ((q / rw) | 0)) * image.w + roi.x0 + q % rw) * 4;
      px[i] = image.px[i]; px[i + 1] = image.px[i + 1]; px[i + 2] = image.px[i + 2]; px[i + 3] = image.px[i + 3];
    }
  }
}
mkdirSync(dirname(TMP), { recursive: true });
save(TMP, image.w, image.h, px);
pngToWebp(TMP, OUT, { quality: '0.96', keepPng: false });
console.log(`mai_portrait.webp actualizado (${image.w}x${image.h})`);
