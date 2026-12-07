import Phaser from 'phaser';
import { project, VIEW } from '../view/projection';
import type { Hazard, LavaField } from '../logic/eventos/LavaField';

/**
 * (08-12-2026, usuario) Dibujo del mapa LAVA (EVENTOS): baldosas y charcos en el suelo de la cancha, proyectados con la misma
 * perspectiva que todo (view/projection.ts). Va por debajo de los personajes y de sus sombras (profundidad -9: sobre la cancha horneada).
 *  AVISO   contorno naranja que late y se va llenando (cuánto falta para encenderse)
 *  ACTIVO  lava encendida (rojo / naranja / amarillo, con un brillo que ondula)
 *  PARPADEO el charco que se apaga (último tramo de su vida)
 * Solo dibujo: no toca la pelota ni a los jugadores (eso es logic/eventos/EventosRun.ts). Sin preFX/postFX.
 */
const DEPTH = -9;

export class LavaFx {
  private base: Phaser.GameObjects.Graphics;
  private glow: Phaser.GameObjects.Graphics;
  private t = 0;

  constructor(private scene: Phaser.Scene) {
    this.base = scene.add.graphics().setDepth(DEPTH);
    this.glow = scene.add.graphics().setDepth(DEPTH + 0.1).setBlendMode(Phaser.BlendModes.ADD);
  }

  private quad(h: Hazard, inset = 0) {
    const a = project(h.x0 + inset, h.y0 + inset);
    const b = project(h.x0 + inset, h.y1 - inset);
    const c = project(h.x1 - inset, h.y1 - inset);
    const d = project(h.x1 - inset, h.y0 + inset);
    return [a, b, c, d].map((p) => new Phaser.Math.Vector2(p.sx, p.sy));
  }

  private circle(h: Hazard, k = 1) {
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const p = project(h.x + Math.cos(a) * h.r * k, h.y + Math.sin(a) * h.r * k);
      pts.push(new Phaser.Math.Vector2(p.sx, p.sy));
    }
    return pts;
  }

  private shape(h: Hazard, k = 1) {
    return h.kind === 'tile' ? this.quad(h, (1 - k) * Math.min(h.x1 - h.x0, h.y1 - h.y0) * 0.5) : this.circle(h, k);
  }

  render(field: LavaField, dtS: number) {
    this.t += dtS;
    const g = this.base.clear();
    const gl = this.glow.clear();
    for (const h of field.hazards) {
      const u = Math.min(1, h.t / Math.max(1, h.dur));
      if (h.phase === 'warn') {
        // AVISO: contorno que late y relleno que crece hacia el centro (falta poco = casi lleno)
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 14);
        g.fillStyle(0xff6a00, 0.1 + 0.12 * pulse).fillPoints(this.shape(h), true);
        g.fillStyle(0xff8a1f, 0.35).fillPoints(this.shape(h, Math.max(0.05, u)), true);
        g.lineStyle(3, 0xffc04a, 0.55 + 0.45 * pulse).strokePoints(this.shape(h), true, true);
        continue;
      }
      const blink = h.phase === 'blink' ? (Math.sin(this.t * 22) > 0 ? 1 : 0.25) * (1 - u * 0.6) : 1;
      // encendido: rojo oscuro de base, naranja y núcleo amarillo; borde claro
      g.fillStyle(0x7a1200, 0.85 * blink).fillPoints(this.shape(h), true);
      g.fillStyle(0xe2380b, 0.85 * blink).fillPoints(this.shape(h, 0.82), true);
      const wave = 0.55 + 0.12 * Math.sin(this.t * 5 + h.id);
      g.fillStyle(0xffa41f, 0.75 * blink).fillPoints(this.shape(h, wave), true);
      g.lineStyle(2, 0xffd36a, 0.8 * blink).strokePoints(this.shape(h), true, true);
      gl.fillStyle(0xff7a1a, 0.22 * blink * (0.75 + 0.25 * Math.sin(this.t * 7 + h.id * 2))).fillPoints(this.shape(h, 1.05), true);
      // burbujas que suben y revientan
      for (let i = 0; i < 3; i++) {
        const ph = (this.t * 0.9 + i * 0.37 + h.id * 0.13) % 1;
        const bx = h.kind === 'tile' ? h.x0 + ((i * 0.31 + h.id * 0.17) % 1) * (h.x1 - h.x0) : h.x + Math.cos(i * 2.1 + h.id) * h.r * 0.5;
        const by = h.kind === 'tile' ? h.y0 + ((i * 0.53 + h.id * 0.29) % 1) * (h.y1 - h.y0) : h.y + Math.sin(i * 2.1 + h.id) * h.r * 0.5;
        const p = project(bx, by);
        gl.fillStyle(0xffe08a, 0.6 * (1 - ph) * blink).fillCircle(p.sx, p.sy - ph * 14 * p.s, (2 + ph * 4) * p.s * VIEW.CHAR_K);
      }
    }
  }

  /** Brasas bajo los pies de quien pisa lava (x, y de cancha). */
  burnPuff(x: number, y: number) {
    const p = project(x, y);
    const k = p.s * VIEW.CHAR_K;
    for (let i = 0; i < 6; i++) {
      const e = this.scene.add.circle(p.sx + Phaser.Math.Between(-18, 18) * k, p.sy, Phaser.Math.Between(3, 6) * k, i % 2 ? 0xffb02e : 0xff5a1f, 0.9)
        .setDepth(p.sy + 1).setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({ targets: e, y: e.y - Phaser.Math.Between(30, 70) * k, alpha: 0, scale: 0.3, duration: Phaser.Math.Between(380, 620), ease: 'Quad.easeOut', onComplete: () => e.destroy() });
    }
  }

  destroy() {
    this.base.destroy();
    this.glow.destroy();
  }
}
