// Empaqueta la hoja del Tornado de NXO (vista frontal o trasera) en las mismas
// 8 celdas cuadradas que usa el juego. La fuente viene en 4 × 2 (384 × 512 por
// cuadro) y conserva el croma verde; la salida queda con transparencia real.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const view = process.argv[2] === 'back' ? 'back' : 'front';
const SRC = view === 'back'
  ? join(ROOT, 'public', 'personajes', 'Nxo', 'jugador', 'nxo-golpe-helicoptero.png')
  : join(ROOT, 'public', 'personajes', 'Nxo', 'rival', 'hd', 'nxo-rival-golpe-helicoptero.png');
const OUT = view === 'back'
  ? join(ROOT, 'public', 'assets', 'characters', 'nxo-v2', 'helicopter.webp')
  : join(ROOT, 'public', 'assets', 'characters', 'nxo-front-v2', 'helicopter.webp');
const CELL = 260, COLS = 4, ROWS = 2;
const src = decode(SRC);
const cw = src.w / COLS, ch = src.h / ROWS;
const out = Buffer.alloc(CELL * COLS * CELL * ROWS * 4);

const chroma = (r, g, b) => g > 120 && r < 105 && b < 105 && g > r * 1.65 && g > b * 1.65;
for (let frame = 0; frame < COLS * ROWS; frame++) {
  const col = frame % COLS, row = Math.floor(frame / COLS);
  // Se reduce proporcionalmente: el personaje mantiene su diseño y la misma
  // referencia de tamaño que el sprite de espaldas (sin deformarlo).
  const scale = Math.min(CELL / cw, CELL / ch);
  const dw = Math.round(cw * scale), dh = Math.round(ch * scale);
  const ox = col * CELL + Math.round((CELL - dw) / 2);
  const oy = row * CELL + (CELL - dh);
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    const sx = Math.min(src.w - 1, Math.floor(col * cw + x / scale));
    const sy = Math.min(src.h - 1, Math.floor(row * ch + y / scale));
    const si = (sy * src.w + sx) * 4;
    const di = ((oy + y) * CELL * COLS + ox + x) * 4;
    const r = src.px[si], g = src.px[si + 1], b = src.px[si + 2];
    if (chroma(r, g, b)) continue;
    out[di] = r; out[di + 1] = g; out[di + 2] = b; out[di + 3] = src.px[si + 3];
  }
}

saveWebp(OUT, CELL * COLS, CELL * ROWS, out);
console.log(`Tornado ${view === 'back' ? 'jugador' : 'rival'} listo: ${OUT}`);
