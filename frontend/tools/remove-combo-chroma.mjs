// Elimina el croma verde de la hoja acrobática sin redibujar ni recolorear al personaje.
// Solo se vuelven transparentes los píxeles verde puro del fondo; el verde de las cuerdas se conserva.
import { decode, save } from './png-lite.mjs';

const targets = [
  'public/assets/characters/nxo-v2/combo-agility.png',
  'public/personajes/Nxo/jugador/nxo-combo-agilidad.png',
  'public/personajes/Rin/jugador/rin-movimientos-1.png',
  'public/personajes/Rin/jugador/rin-movimientos-2.png',
  'public/personajes/Rin/jugador/rin-movimientos-3.png',
];

for (const path of targets) {
  const { w, h, px } = decode(path);
  let removed = 0;
  for (let i = 0; i < px.length; i += 4) {
    // Fondo croma comprimido: verde muy dominante, con rojo/azul bajos.
    // El cordaje verde tiene rojo y azul altos, por eso queda fuera de este rango.
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    if (g > 120 && r < 90 && b < 90 && g > r * 1.8 && g > b * 1.8) {
      px[i + 3] = 0;
      removed++;
    }
  }
  save(path, w, h, px);
  console.log(`${path}: ${removed} píxeles de croma transparentados`);
}
