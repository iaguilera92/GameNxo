import Phaser from 'phaser';
import { strokeCircleLite } from '../ui/roundRect';

/**
 * (09-12-2026, usuario) ULTI TORNADO: mientras el que la lanza espera en los cuadros 5 y 6 del helicóptero, un ARO invisible aparece alrededor de
 * la pelota, se va haciendo visible y se cierra hasta ella; con el aro cerrado la pelota queda con energía (quien lo usa le pone setMaxCharge).
 * Un solo Graphics (ADD), redibujado con pocos tramos; lo usan el partido (MatchScene) y EN ACCIÓN (energyDemo).
 */
const COL = { glow: 0x5aa8ff, ring: 0x9fd4ff, core: 0xeaf6ff };

export class HeliRingFx {
  private g: Phaser.GameObjects.Graphics | null = null;
  constructor(private readonly scene: Phaser.Scene) {}

  /** `u` 0..1 = progreso de la espera; (x, y) = pelota en pantalla; `s` = escala de perspectiva. */
  draw(u: number, x: number, y: number, s: number, depth: number) {
    if (this.g && !this.g.scene) this.g = null; // la escena se reinició
    this.g ??= this.scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    const q = Math.max(0, Math.min(1, u));
    const e = 1 - Math.pow(1 - q, 3); // se cierra rápido al principio y asienta al llegar
    const r = (110 - 84 * e) * s; // de lejos hasta rodear la pelota
    const a = Math.min(1, q * 1.6); // invisible → visible
    const g = this.g.clear().setDepth(depth).setVisible(true);
    strokeCircleLite(g.lineStyle(Math.max(3, 9 * s), COL.glow, 0.35 * a), x, y, r);
    strokeCircleLite(g.lineStyle(Math.max(2, 4 * s), COL.ring, 0.85 * a), x, y, r);
    strokeCircleLite(g.lineStyle(Math.max(1, 1.6 * s), COL.core, a), x, y, r * 0.97);
  }

  hide() {
    this.g?.clear().setVisible(false);
  }

  destroy() {
    this.g?.destroy();
    this.g = null;
  }
}
