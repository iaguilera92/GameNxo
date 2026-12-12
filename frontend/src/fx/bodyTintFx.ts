import Phaser from 'phaser';
import { spritesIn } from './SmashCinematic';

/**
 * (09-12-2026, usuario: "no veo que el personaje se vuelva amarillo") TIÑE EL CUERPO de un color macizo, de forma gradual: una silueta del
 * personaje (una imagen por sprite, teñida con setTintFill) encima de él, con la opacidad que se pida (0 = nada, 1 = todo amarillo). setTint solo
 * multiplica y casi no se nota en los colores oscuros; esto sí cubre. Se crea una vez y se coloca cada fotograma con la matriz del sprite
 * (posición, giro, escala y volteo), como las sombras de DashFx. Dentro de un contenedor escalado (las demos EN ACCIÓN) se pasa al espacio de ese contenedor.
 * Llamar DESPUÉS de colocar al personaje en el fotograma (en el partido, tras renderActors).
 */
export class BodyTintFx {
  private imgs: Phaser.GameObjects.Image[] = [];
  constructor(private readonly scene: Phaser.Scene, private readonly color: number) {}

  /** `alpha` 0..1 = cuánto se tiñe; `depth` = la del personaje (queda justo encima). */
  update(ch: Phaser.GameObjects.Container, alpha: number, depth: number) {
    const a = alpha * ch.alpha;
    if (a <= 0.01) return this.hide();
    const src = spritesIn(ch).filter((s) => s.visible && s.alpha > 0.01 && s.texture.key !== '__DEFAULT' && s.texture.key !== '__MISSING');
    const space = ch.parentContainer;
    for (let i = 0; i < src.length; i++) {
      const o = src[i];
      let m = o.getWorldTransformMatrix();
      if (space) {
        const inv = space.getWorldTransformMatrix().invert();
        inv.multiply(m); // (en Phaser 3.90 multiply deja el resultado en `inv`)
        m = inv;
      }
      const sy = Math.hypot(m.c, m.d);
      const rot = Math.atan2(-m.c, m.d);
      const cos = Math.cos(rot);
      const sx = Math.abs(cos) > 1e-3 ? m.a / cos : m.b / Math.sin(rot);
      let img = this.imgs[i];
      if (img && !img.scene) img = this.imgs[i] = undefined as unknown as Phaser.GameObjects.Image; // la escena se reinició
      img ??= this.imgs[i] = this.scene.add.image(0, 0, o.texture.key, o.frame.name);
      img.setTexture(o.texture.key, o.frame.name)
        .setOrigin(o.originX, o.originY)
        .setPosition(m.tx, m.ty)
        .setScale(Math.abs(sx), sy)
        .setRotation(rot)
        .setFlipX(o.flipX !== sx < 0)
        .setTintFill(this.color)
        .setAlpha(a * o.alpha)
        .setDepth(depth + 0.1)
        .setVisible(true);
    }
    for (let i = src.length; i < this.imgs.length; i++) this.imgs[i]?.setVisible(false);
  }

  hide() {
    for (const i of this.imgs) if (i?.scene) i.setVisible(false);
  }

  destroy() {
    for (const i of this.imgs) if (i?.scene) i.destroy();
    this.imgs = [];
  }
}
