// Corta las hojas del PASE DE TEMPORADA (ChatGPT, 03-12-2026) en WebP sueltos para scenes/BattlePassScene.ts:
//   art/pase/pase-piezas.png  -> public/assets/pase/<pieza>.webp  (pestañas, ticket, card, barra, escudo, laureles, píldora)
// (copia de build-profile-art.mjs con otras cajas)
// Uso: node tools/build-pass-art.mjs [pieza ...]   (sin nombres = todas; las cajas son px de las hojas; si se rehacen, medir de nuevo)
import { mkdirSync } from 'node:fs';
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

const OUT = 'public/assets/pase';
const M = 4; // margen transparente alrededor de cada recorte

const SHEETS = {
  'art/pase/pase-piezas.png': {
    // (03-12-2026, usuario: "no había que cortarlas") las dos pestañas juntas, tal cual vienen en la hoja (se montan una sobre otra)
    pestanas: [30, 32, 994, 150],
    ticket: [1034, 24, 186, 140],
    card: [64, 196, 1124, 206],
    'barra-hueco': [92, 414, 1070, 68],
    'barra-relleno': [90, 492, 1072, 64],
    escudo: [394, 568, 466, 460],
    'laurel-izq': [172, 996, 146, 232],
    'laurel-der': [936, 996, 146, 232],
    pill: [342, 1064, 570, 128],
  },
};

const ONLY = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
for (const [sheet, boxes] of Object.entries(SHEETS)) {
  const { w: SW, h: SH, px } = decode(sheet);
  for (const [name, [bx, by, bw, bh]] of Object.entries(boxes)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const x0 = Math.max(0, bx - M);
    const y0 = Math.max(0, by - M);
    const x1 = Math.min(SW, bx + bw + M);
    const y1 = Math.min(SH, by + bh + M);
    const w = x1 - x0;
    const h = y1 - y0;
    const out = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) px.copy(out, y * w * 4, ((y0 + y) * SW + x0) * 4, ((y0 + y) * SW + x1) * 4);
    saveWebp(`${OUT}/${name}.webp`, w, h, out);
    console.log(name, w, h);
  }
}
