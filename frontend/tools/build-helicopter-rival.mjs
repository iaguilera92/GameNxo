// Empaqueta una hoja del Tornado de 4 × 2 con croma en ocho celdas transparentes de 260 × 260.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHARACTERS } from './characters.mjs';
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [view = 'front', skin = 'nxo'] = process.argv.slice(2);
const pack = view === 'front' ? `${skin}-front` : skin;
const character = CHARACTERS[pack];
if (!character || !['back', 'front'].includes(view) || character.view !== view) {
  throw new Error('Uso: node tools/build-helicopter-rival.mjs <back|front> [personaje]');
}
const sourceDir = join(ROOT, 'public', 'personajes', character.dir);
const SRC = view === 'front'
  ? join(sourceDir, 'hd', `${skin}-rival-golpe-helicoptero.png`)
  : join(sourceDir, 'jugador', `${skin}-golpe-helicoptero.png`);
const OUT = join(ROOT, 'public', 'assets', 'characters', `${pack}-v2`, 'helicopter.webp');
const CELL = 260, COLS = 4, ROWS = 2;
const src = decode(SRC);
const cw = src.w / COLS, ch = src.h / ROWS;
const out = Buffer.alloc(CELL * COLS * CELL * ROWS * 4);

const chroma = character.chroma === 'magenta'
  ? (r, g, b) => Math.min(r, b) - g > 70
  : (r, g, b) => g > 120 && r < 105 && b < 105 && g > r * 1.65 && g > b * 1.65;
const scale = Math.min(CELL / cw, CELL / ch);
const leftPad = Math.round((CELL - cw * scale) / 2);
const topPad = CELL - Math.round(ch * scale);

for (let row = 0; row < ROWS; row++) {
  const top = Math.floor(row * ch), bottom = Math.floor((row + 1) * ch);
  const owner = new Uint8Array((bottom - top) * src.w);
  for (let y = top; y < bottom; y++) for (let x = 0; x < src.w; x++) {
    const i = (y * src.w + x) * 4;
    if (src.px[i + 3] && !chroma(src.px[i], src.px[i + 1], src.px[i + 2])) owner[(y - top) * src.w + x] = 255;
  }

  // Asigna cada silueta completa a la columna donde cae su centro, aunque invada la casilla vecina.
  for (let start = 0; start < owner.length; start++) {
    if (owner[start] !== 255) continue;
    const pixels = [start];
    owner[start] = 0;
    let sumX = 0;
    function visit(i) {
      if (owner[i] !== 255) return;
      owner[i] = 0;
      pixels.push(i);
    }
    for (let j = 0; j < pixels.length; j++) {
      const p = pixels[j];
      const x = p % src.w;
      sumX += x;
      if (x > 0) visit(p - 1);
      if (x + 1 < src.w) visit(p + 1);
      visit(p - src.w);
      visit(p + src.w);
    }
    const col = Math.floor(sumX / (pixels.length * cw));
    for (const p of pixels) owner[p] = col + 1;
  }

  for (let col = 0; col < COLS; col++) {
    for (let y = topPad; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const sx = Math.floor(col * cw + (x - leftPad) / scale);
      if (sx < 0 || sx >= src.w) continue;
      const sy = Math.min(bottom - top - 1, Math.floor((y - topPad) / scale));
      if (owner[sy * src.w + sx] !== col + 1) continue;
      const si = ((top + sy) * src.w + sx) * 4;
      const di = (((row * CELL + y) * COLS + col) * CELL + x) * 4;
      src.px.copy(out, di, si, si + 4);
    }
  }
}

saveWebp(OUT, CELL * COLS, CELL * ROWS, out);
console.log(`Tornado ${view === 'back' ? 'jugador' : 'rival'} listo: ${OUT}`);
