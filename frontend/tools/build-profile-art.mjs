// Corta las hojas del PERFIL (ChatGPT, 03-12-2026) en WebP sueltos para ui/ProfileDialog.ts:
//   art/perfil/perfil-piezas.png  -> public/assets/perfil/<pieza>.webp  (tarjetas, pestañas, panel, colección, barra, píldoras)
//   art/perfil/perfil-iconos.png  -> public/assets/perfil/ico-<nombre>.webp
// Uso: node tools/build-profile-art.mjs [pieza ...]   (sin nombres = todas; las cajas son px de las hojas; si se rehacen, medir de nuevo)
import { mkdirSync } from 'node:fs';
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

const OUT = 'public/assets/perfil';
const M = 4; // margen transparente alrededor de cada recorte

const SHEETS = {
  'art/perfil/perfil-piezas.png': {
    'card-azul': [26, 64, 400, 128],
    'card-verde': [432, 64, 386, 128],
    'card-morada': [826, 64, 400, 128],
    'card-dorada': [24, 216, 594, 130],
    'card-celeste': [632, 216, 594, 130],
    'tab-liga': [40, 380, 584, 90],
    'tab-2v2': [626, 380, 580, 90],
    panel: [20, 494, 1210, 318],
    coleccion: [20, 836, 1208, 160],
    'barra-relleno': [40, 1026, 1168, 50],
    'pill-azul': [50, 1122, 368, 84],
    'pill-naranja': [440, 1122, 368, 84],
    'pill-morada': [836, 1122, 370, 84],
  },
  'art/perfil/perfil-iconos.png': {
    'ico-calendario': [74, 70, 274, 286],
    'ico-trofeo': [416, 90, 294, 262],
    'ico-personas': [742, 106, 342, 218],
    'ico-corona': [1102, 84, 312, 246],
    'ico-fuego': [70, 402, 264, 310],
    'ico-lapiz': [416, 432, 272, 258],
    'ico-cerrar': [766, 432, 270, 258],
    'ico-candado': [1124, 416, 230, 276],
    'ico-check': [68, 784, 260, 228],
    'ico-diamante': [400, 772, 312, 258],
    'ico-mas': [778, 762, 274, 264],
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
    // las dos pestañas se tocan en la hoja: se borra lo que se cuela de la otra (oro en la 2V2, morado en la de LIGA)
    const drop = name === 'tab-2v2' ? (r, g, b) => r > 140 && g > 90 && b < 110 : name === 'tab-liga' ? (r, g, b) => b > r && b > 120 && g < b * 0.7 : null;
    if (drop) for (let i = 0; i < out.length; i += 4) if (drop(out[i], out[i + 1], out[i + 2])) out[i + 3] = 0;
    saveWebp(`${OUT}/${name}.webp`, w, h, out);
    console.log(name, w, h);
  }
}
