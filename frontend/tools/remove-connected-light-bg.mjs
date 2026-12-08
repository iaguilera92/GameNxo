// Quita el fondo claro conectado a los bordes de una imagen RGBA/PNG, preservando los blancos encerrados del personaje.
import { decode, save } from './png-lite.mjs';

const path = process.argv[2];
if (!path) throw new Error('uso: node tools/remove-connected-light-bg.mjs <imagen.png>');
const { w, h, px } = decode(path);
const seen = new Uint8Array(w * h);
const queue = new Int32Array(w * h);
let head = 0, tail = 0;
const isLightBg = (i) => {
  const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
  return px[i * 4 + 3] > 0 && Math.min(r, g, b) > 150 && Math.max(r, g, b) - Math.min(r, g, b) < 100;
};
const add = (x, y) => {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  const n = y * w + x;
  if (seen[n] || !isLightBg(n)) return;
  seen[n] = 1;
  queue[tail++] = n;
};
for (let x = 0; x < w; x++) { add(x, 0); add(x, h - 1); }
for (let y = 1; y < h - 1; y++) { add(0, y); add(w - 1, y); }
while (head < tail) {
  const n = queue[head++], x = n % w, y = Math.floor(n / w);
  add(x - 1, y); add(x + 1, y); add(x, y - 1); add(x, y + 1);
}
for (let n = 0; n < seen.length; n++) if (seen[n]) px[n * 4 + 3] = 0;
save(path, w, h, px);
console.log(`fondo eliminado: ${tail} px de ${w}x${h}`);
