// Convierte en transparencia el fondo verde de una hoja de sprites sin afectar
// los verdes claros del encordado. Uso: node tools/remove-chroma.mjs <png> [...png]
import { decode, save } from './png-lite.mjs';

const files = process.argv.slice(2);
if (!files.length) throw new Error('uso: node tools/remove-chroma.mjs <png> [...png]');
for (const path of files) {
  const { w, h, px } = decode(path);
  let removed = 0;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    // El fondo tiene verde muy dominante y poco rojo/azul; el encordado verde
    // incorpora blanco, por lo que mantiene R/B altos y no entra aquí.
    if (g > 120 && r < 90 && b < 90 && g > r * 1.8 && g > b * 1.8) {
      px[i + 3] = 0;
      removed++;
    }
  }
  save(path, w, h, px);
  console.log(`${path}: ${removed} píxeles transparentados`);
}
