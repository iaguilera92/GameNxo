// (03-12-2026, usuario) card del PASE DE TEMPORADA del menú SIN el escudo viejo: la zona del escudo se rellena con el cuerpo dorado
// de la misma card (columnas de más a la derecha) y el hueco de la barra con el degradado de arriba/abajo. Encima, MenuScene pone el
// escudo nuevo del pase (assets/pase/escudo.webp).
//   node tools/build-menu-pass-card.mjs   (lee public/assets/menu/pase-batalla.webp -> public/assets/menu/pase-temporada.webp)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decode } from './png-lite.mjs';
import { saveWebp, webpToPng } from './image-out.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'mpc-'));
const src = join(tmp, 'src.png');
webpToPng('public/assets/menu/pase-batalla.webp', src);
const { w, h, px } = decode(src);
const k = w / 1000; // medidas en px de la imagen de 1000 de ancho
// (03-12-2026) a la izquierda: desde el filo amarillo del marco (x 28), pero la esquina redondeada (arriba y abajo, hasta x 52) queda la original
const X0 = Math.round(28 * k);
const XC = Math.round(52 * k);
const YI0 = Math.round(80 * k);
const YI1 = Math.round(262 * k);
const X1 = Math.round(258 * k);
// (03-12-2026) cada fila toma el color de UNA columna lisa (XR): sin costuras ni rayas verticales; los bordes del marco son horizontales
const XR = Math.round(300 * k);
const B0 = Math.round(195 * k); // hueco de la barra (filas) en las columnas copiadas
const B1 = Math.round(263 * k);
const XF = Math.round(232 * k);
const YF = Math.round(122 * k);
const T0 = Math.round(60 * k);
const T1 = Math.round(282 * k);
const out = Buffer.from(px);
const get = (x, y, c) => px[(y * w + x) * 4 + c];
for (let y = 0; y < h; y++) {
  for (let x = X0; x < X1; x++) {
    if (x < XC && (y < YI0 || y > YI1)) continue;
    const o = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) {
      let v;
      if (y > B0 && y < B1) {
        const t = (y - B0) / (B1 - B0);
        v = get(XR, B0, c) * (1 - t) + get(XR, B1, c) * t;
      } else v = get(XR, y, c);
      // costura derecha (arriba de los laureles viejos): mezcla suave con el original
      if (x > XF && y < YF) { const m = (x - XF) / (X1 - XF); v = v * (1 - m) + px[o + c] * m; }
      out[o + c] = Math.round(v);
    }
    // fuera del marco (arriba de la corona vieja / abajo de los laureles): transparente, sin el brillo de las columnas copiadas
    if (y < T0 || y > T1) out[o + 3] = 0;
  }
}
// (03-12-2026, usuario) el hueco de la barra empieza SH px más a la derecha (el escudo nuevo lo tapaba): donde estaba su punta
// izquierda va cuerpo liso (degradado de arriba/abajo de esa columna) y la punta se copia corrida
const SH = Math.round(32 * k);
const XA = Math.round(255 * k);
const CAP = Math.round(40 * k);
for (let y = B0 + 1; y < B1; y++) {
  const t = (y - B0) / (B1 - B0);
  for (let x = XA; x < XA + SH + CAP; x++) {
    const o = (y * w + x) * 4;
    for (let c = 0; c < 4; c++) out[o + c] = x < XA + SH ? Math.round(get(x, B0, c) * (1 - t) + get(x, B1, c) * t) : get(x - SH, y, c);
  }
}
saveWebp('public/assets/menu/pase-temporada.webp', w, h, out, { quality: '0.9' });
rmSync(tmp, { recursive: true, force: true });
console.log('ok', w, h);
