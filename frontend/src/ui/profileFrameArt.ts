import Phaser from 'phaser';
import meta1v1 from './profile-frames.json';
import meta2v2 from './profile-frames-2v2.json';
import { FRAME_IDS, type FrameId } from '../domain/profileFrames';

/**
 * ARTE DE LOS MARCOS DEL PERFIL (21-11-2026, usuario): un WebP con transparencia por liga, en DOS juegos: los de la liga normal
 * (public/assets/marcos/<liga>.webp, de la hoja marcos-ranked.png) y los de la LIGA 2v2 (public/assets/marcos2v2/<liga>.webp, de
 * marcos-ranked-2v2.png). Salen de art/marcos-perfil/ con `node tools/build-profile-frames.mjs` (y `SET=2v2` para los 2v2), que
 * también escribe los JSON con el tamaño de cada uno y su CUERPO: el rectángulo que coincide con la card; las alas y la corona
 * (Diamante, Challenger) sobresalen. Los ids son los de las ligas y no cambian (docs/BASE-DE-DATOS.md).
 */
export type FrameSet = '1v1' | '2v2';
type FrameMeta = { w: number; h: number; body: { x: number; y: number; w: number; h: number } };
const META: Record<FrameSet, Record<string, FrameMeta>> = { '1v1': meta1v1 as Record<string, FrameMeta>, '2v2': meta2v2 as Record<string, FrameMeta> };
const DIR: Record<FrameSet, string> = { '1v1': 'marcos', '2v2': 'marcos2v2' };

export const frameTexKey = (id: FrameId, set: FrameSet = '1v1') => (set === '2v2' ? `marco2v2-${id}` : `marco-${id}`);

/** Encola las imágenes de los marcos que falten (las 12: menú y diálogo del perfil). */
export function queueProfileFrameArt(load: Phaser.Loader.LoaderPlugin) {
  for (const set of ['1v1', '2v2'] as const) {
    for (const id of FRAME_IDS) if (!load.scene.textures.exists(frameTexKey(id, set))) load.image(frameTexKey(id, set), `assets/${DIR[set]}/${id}.webp`);
  }
}

/**
 * Imagen del marco para una card de w x h en (0,0): su cuerpo cubre exactamente la card. null si la imagen no cargó
 * (entonces se dibuja el marco de siempre, drawProfileFrame).
 */
export function addProfileFrameArt(scene: Phaser.Scene, w: number, h: number, id: FrameId, set: FrameSet = '1v1'): Phaser.GameObjects.Image | null {
  const m = META[set][id];
  if (!m || !scene.textures.exists(frameTexKey(id, set))) return null;
  const kx = w / m.body.w;
  const ky = h / m.body.h;
  // '__BASE' explícito: al agregar los cortes del marco alto (addProfileFrameTall) Phaser cambia el cuadro por defecto de la textura
  return scene.add.image(-m.body.x * kx, -m.body.y * ky, frameTexKey(id, set), '__BASE').setOrigin(0, 0).setDisplaySize(m.w * kx, m.h * ky);
}

/** (03-12-2026) fila (0..1 del cuerpo) por donde se parte el marco alto: Diamante y Challenger, bajo las alas (quedan arriba) */
const TALL_CUT: Partial<Record<FrameId, number>> = { diamond: 0.8, challenger: 0.72 };

/**
 * (03-12-2026, usuario: "en el perfil debería ir el marco que tenemos") El MISMO marco de la liga, como BORDE de una ventana alta
 * (el diálogo del perfil) sin deformar esquinas ni adornos: la parte de arriba (esquinas, gema/corona, alas) y la de abajo van a su
 * tamaño; a lo ancho se estiran dos tiras finas del borde recto (a 28 % y 72 %, la gema del centro queda igual) y los lados que faltan
 * se rellenan con un corte del borde de arriba girado 90° (mismo grosor y brillo). (x, y, w, h) = el cuerpo (la ventana).
 * Imágenes estáticas (sin Graphics). null si la imagen no cargó.
 */
export function addProfileFrameTall(scene: Phaser.Scene, x: number, y: number, w: number, h: number, id: FrameId, set: FrameSet = '1v1'): Phaser.GameObjects.Container | null {
  const m = META[set][id];
  const key = frameTexKey(id, set);
  if (!m || !scene.textures.exists(key)) return null;
  const tex = scene.textures.get(key);
  const r = (tex.getSourceImage() as { width: number }).width / m.w; // por si el archivo está achicado
  const B = m.body;
  const S = 2;
  const k = Math.min(0.8, w / (B.w + 40), h / (B.h + 10));
  const a = B.x + Math.round(B.w * 0.28);
  const b = B.x + Math.round(B.w * 0.72);
  const cx = [0, a, a + S, b, b + S, m.w];
  const stretch = (w / k - B.w + 2 * S) / 2; // ancho (px del marco) de cada tira estirada
  const yCut = B.y + Math.round(B.h * (TALL_CUT[id] ?? 0.5));
  const gap = h / k - B.h; // alto (px del marco) que rellenan los lados
  const piece = (name: string, sx: number, sy: number, sw: number, sh: number) => {
    const fn = `${name}`;
    if (!tex.has(fn)) tex.add(fn, 0, sx * r, sy * r, sw * r, sh * r);
    return scene.add.image(0, 0, key, fn).setOrigin(0, 0);
  };
  const c = scene.add.container(0, 0);
  const x0 = x - B.x * k;
  const y0 = y - B.y * k;
  ([[0, yCut, y0], [yCut, m.h, y0 + (yCut + gap) * k]] as const).forEach(([sy0, sy1, py], band) => {
    let px = x0;
    for (let i = 0; i < 5; i++) {
      const sw = cx[i + 1] - cx[i];
      const dw = (i === 1 || i === 3 ? stretch : sw) * k;
      c.add(piece(`tall-${band}-${i}`, cx[i], sy0, sw, sy1 - sy0).setPosition(px, py).setDisplaySize(dw, (sy1 - sy0) * k));
      px += dw;
    }
  });
  if (gap > 0) {
    // lados: corte del borde recto de arriba (de fuera hacia dentro), girado; la fila B.y del corte cae en el borde de la ventana
    const th = Math.round(B.h * 0.18);
    const len = gap * k;
    const sideY = y0 + yCut * k + len / 2;
    const thick = (B.y + th) * k;
    for (const side of [-1, 1] as const) {
      const img = piece('tall-side', a, 0, S, B.y + th).setOrigin(0.5).setDisplaySize(len, thick).setAngle(side * 90);
      img.setPosition(side < 0 ? x + ((th - B.y) * k) / 2 : x + w - ((th - B.y) * k) / 2, sideY);
      c.add(img);
    }
  }
  return c;
}
