// (03-12-2026, usuario) botón COMPRAR de la Tienda con imagen: recorta public/assets/btn-comprar.png (azul, con el texto) a su caja
// visible y saca dos versiones: azul (public/assets/btn-comprar.webp) y DORADA para las legendarias (btn-comprar-oro.webp: los azules
// pasan a dorado; el texto blanco y el borde oscuro quedan igual). Después se achican a 640 de ancho con convert-image.
//   node tools/build-buy-button.mjs [ruta-png]
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

// OJO: saveWebp escribe un PNG temporal con el MISMO nombre que el .webp y lo borra: la fuente NO puede estar en public/assets/btn-comprar.png
// (03-12-2026 se perdió así; la fuente ya recortada quedó en _temp/respaldo_oficial/png-convertidos/assets/btn-comprar.png)
const src = process.argv[2] ?? '../_temp/respaldo_oficial/png-convertidos/assets/btn-comprar.png';
if (/public[\/]assets[\/]btn-comprar(-oro)?\.png$/i.test(src)) throw new Error('mueve la fuente fuera de public/assets (saveWebp la borraría)');
const { w, h, px } = decode(src);
let x0 = w, y0 = h, x1 = -1, y1 = -1;
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 24) {
  if (x < x0) x0 = x;
  if (x > x1) x1 = x;
  if (y < y0) y0 = y;
  if (y > y1) y1 = y;
}
const M = 6;
x0 = Math.max(0, x0 - M); y0 = Math.max(0, y0 - M); x1 = Math.min(w - 1, x1 + M); y1 = Math.min(h - 1, y1 + M);
const cw = x1 - x0 + 1;
const chh = y1 - y0 + 1;
const crop = Buffer.alloc(cw * chh * 4);
for (let y = 0; y < chh; y++) px.copy(crop, y * cw * 4, ((y0 + y) * w + x0) * 4, ((y0 + y) * w + x1 + 1) * 4);

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  return [0, s, l];
}
function hslToRgb(hh, s, l) {
  const f = (n) => {
    const k = (n + hh / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}
const gold = Buffer.from(crop);
for (let i = 0; i < gold.length; i += 4) {
  const r = gold[i], g = gold[i + 1], b = gold[i + 2];
  if (gold[i + 3] === 0 || Math.max(r, g, b) - Math.min(r, g, b) < 45) continue; // (03-12-2026) cualquier color (azul o verde) a dorado; blanco, negro y grises igual
  const [, s, l] = rgbToHsl(r, g, b);
  // dorado: tono 42°, algo más claro (el azul profundo pasaría a marrón)
  const [nr, ng, nb] = hslToRgb(44, Math.min(1, s * 1.1), Math.min(0.8, l * 1.32 + 0.1));
  gold[i] = nr; gold[i + 1] = ng; gold[i + 2] = nb;
}
saveWebp('public/assets/btn-comprar.webp', cw, chh, crop, { quality: '0.9' });
saveWebp('public/assets/btn-comprar-oro.webp', cw, chh, gold, { quality: '0.9' });
console.log('ok', cw, chh, 'aspecto', (cw / chh).toFixed(3));
