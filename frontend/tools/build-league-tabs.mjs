// (03-12-2026, usuario) pestañas 1v1 / 2v2 de la card de LIGA del menú, cortadas de art/liga/pestanas-liga.webp (2000x667):
// columna izquierda = sin seleccionar, derecha = seleccionada. Las cuatro con la MISMA caja (880x256, centrada en la pestaña)
// para que se vean del mismo tamaño. Salida: public/assets/menu/tab-<1v1|2v2>-<off|on>.webp
//   node tools/build-league-tabs.mjs
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decode } from './png-lite.mjs';
import { saveWebp, webpToPng } from './image-out.mjs';

const BW = 880; // (03-12-2026) pestañas rectas (sin lados diagonales)
const BH = 256;
const CENTERS = { '1v1-off': [558, 209], '1v1-on': [1440, 209], '2v2-off': [558, 477], '2v2-on': [1440, 477] };
const tmp = mkdtempSync(join(tmpdir(), 'ltab-'));
const src = join(tmp, 'src.png');
webpToPng('art/liga/pestanas-liga.webp', src);
const { w, h, px } = decode(src);
for (const [name, [cx, cy]] of Object.entries(CENTERS)) {
  const x0 = Math.round(cx - BW / 2);
  const y0 = Math.round(cy - BH / 2);
  const out = Buffer.alloc(BW * BH * 4);
  for (let y = 0; y < BH; y++) {
    for (let x = 0; x < BW; x++) {
      const sx = x0 + x;
      const sy = y0 + y;
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      // la otra columna no se cuela: solo lo de este lado de la mitad
      if ((cx < w / 2 && sx >= w / 2) || (cx >= w / 2 && sx < w / 2)) continue;
      px.copy(out, (y * BW + x) * 4, (sy * w + sx) * 4, (sy * w + sx) * 4 + 4);
    }
  }
  saveWebp(`public/assets/menu/tab-${name}.webp`, BW, BH, out, { quality: '0.9' });
  console.log('ok', name);
}
rmSync(tmp, { recursive: true, force: true });
