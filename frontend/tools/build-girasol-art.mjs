// Convierte las fuentes pintadas del ESPECIAL Girasol a WebP.
// El generador de imágenes deja una neblina de píxeles casi transparentes;
// retirarla evita franjas de color al comprimir la hoja y al verla sobre la cancha.
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

const FRONTEND = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sheets = [
  ['art/especiales/girasol-flight.png', 'public/assets/ball-girasol.webp'],
  ['art/fx/girasol-impact.png', 'public/assets/fx/girasol-impact.webp'],
];

for (const [source, output] of sheets) {
  const { w, h, px } = decode(resolve(FRONTEND, source));
  if (w !== 1536 || h !== 1024) throw new Error(`${source}: se esperaba 1536 × 1024, llegó ${w} × ${h}`);
  for (let i = 0; i < px.length; i += 4) {
    const alpha = px[i + 3];
    if (alpha <= 96) {
      px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0;
    } else if (alpha < 255) {
      px[i + 3] = Math.round((alpha - 96) * 255 / 159);
    }
  }
  saveWebp(resolve(FRONTEND, output), w, h, px);
  console.log(`${source} → ${output}`);
}
