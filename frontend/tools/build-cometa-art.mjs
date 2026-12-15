// Convierte la hoja aprobada del COMETA a WebP con transparencia limpia.
// Eliminar la neblina casi invisible evita un rectángulo azul sobre la cancha.
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { decode } from './png-lite.mjs';
import { saveWebp } from './image-out.mjs';

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(frontend, 'art/especiales/cometa-flight-preview.png');
const output = resolve(frontend, 'public/assets/ball-cometa.webp');
const { w, h, px } = decode(source);
if (w !== 1536 || h !== 1024) throw new Error(`COMETA: se esperaba 1536 × 1024, llegó ${w} × ${h}`);
for (let i = 0; i < px.length; i += 4) {
  const alpha = px[i + 3];
  if (alpha <= 96) {
    px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0;
  } else if (alpha < 255) {
    px[i + 3] = Math.round((alpha - 96) * 255 / 159);
  }
}
saveWebp(output, w, h, px);
console.log('COMETA: public/assets/ball-cometa.webp');
