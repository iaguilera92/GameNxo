import Phaser from 'phaser';
import type { AmbientClock } from './ambientClock';
import { bakedImage } from '../ui/bakeGfx';
/**
 * (21-11-2026, usuario) FAROL QUE FALLA: en la imagen del ambiente el farol está dibujado APAGADO y su luz la pone este código
 * (solo la bombilla, en modo ADD; desde el 22-11 sin halo ni cono). Siempre encendido, pero unas 4 veces por partido parpadea (2-3 cortes rápidos) y vuelve.
 * Solo decoración: cada teléfono lo dibuja por su cuenta (no toca el partido ni la red). Posiciones en px de la IMAGEN del ambiente
 * (1536 de ancho); `img` dice dónde se dibujó (CourtView.drawCourtView).
 */
interface Lamp {
  /** centro de la bombilla (cara de abajo de la cabeza del farol) */
  x: number;
  y: number;
  /** ancho de la cabeza del farol */
  w: number;
  /** hasta qué y llega el cono de luz y cuánto se abre a cada lado */
  coneY: number;
  coneW: number;
}
const LAMPS: Record<string, Lamp[]> = {
  // Ambiente-1 v2: faroles laterales sobre el muro (1536 × 1536).
  'ambiente-1': [
    { x: 410, y: 381, w: 72, coneY: 0, coneW: 0 },
    { x: 1126, y: 381, w: 72, coneY: 0, coneW: 0 },
  ],
};
/** parpadeos por partido y separación entre ellos (ms) */
const FLICKERS = 4;
const FIRST_MS: [number, number] = [15000, 35000];
const GAP_MS: [number, number] = [30000, 60000];

export function startAmbientLights(scene: Phaser.Scene, ambiente: string, img: { left: number; top: number; s: number }, clock: AmbientClock) {
  const lamps = LAMPS[ambiente];
  if (!lamps) return;
  for (const L of lamps) {
    const s = img.s;
    // (22-11-2026, usuario) sin cono ni halo: solo la bombilla, que sigue prendiendo y apagando
    // bombilla (cara de abajo de la cabeza). (09-12-2026, rendimiento) una imagen horneada en vez de un Graphics que se re-triangulaba en cada cuadro
    const ew = L.w * 0.55 * s;
    const eh = L.w * 0.16 * s;
    const g = bakedImage(scene, `lamp-bulb-${Math.round(ew)}x${Math.round(eh)}`, Math.ceil(ew) + 4, Math.ceil(eh) + 4, (b) => {
      b.fillStyle(0xfff2c0, 0.95);
      b.fillEllipse(0, 0, ew, eh);
    }).setPosition(img.left + L.x * s, img.top + L.y * s).setDepth(-19.45).setBlendMode(Phaser.BlendModes.ADD);
    // parpadeo: cortes rápidos y vuelve a encenderse
    const blink = () => {
      const steps = Phaser.Math.Between(2, 3);
      let t = 0;
      for (let i = 0; i < steps; i++) {
        const off = Phaser.Math.Between(60, 140) + (i === steps - 1 ? Phaser.Math.Between(150, 400) : 0);
        clock.delayedCall(t, () => g.active && g.setAlpha(Phaser.Math.FloatBetween(0, 0.15)));
        t += off;
        clock.delayedCall(t, () => g.active && g.setAlpha(1));
        t += Phaser.Math.Between(50, 120);
      }
    };
    let left = FLICKERS;
    const next = (ms: number) =>
      clock.delayedCall(ms, () => {
        if (!scene.sys.isActive() || !g.active) return;
        blink();
        if (--left > 0) next(Phaser.Math.Between(GAP_MS[0], GAP_MS[1]));
      });
    next(Phaser.Math.Between(FIRST_MS[0], FIRST_MS[1]));
  }
}
