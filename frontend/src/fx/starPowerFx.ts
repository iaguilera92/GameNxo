import Phaser from 'phaser';
import { spritesIn } from './SmashCinematic';

/**
 * (07-12-2026, usuario) BRILLO DE ESTRELLA (como la estrella de Mario Kart World) cuando el personaje tiene su COMBO listo: el cuerpo se ve
 * blanco y luminoso con un brillo de arcoíris que recorre los colores, un halo suave detrás y destellos. Solo el brillo (sin música ni otro
 * cambio). Sin preFX / postFX (regla de sprites): copias del cuadro actual del sprite, con relleno de color y mezcla aditiva, que siguen su
 * animación cada fotograma. Reloj real (performance.now): sigue aunque una cinemática pause el reloj del partido.
 */
export const STAR_GLOW_MS = 2500;

const hue = (h: number, l = 0.62) => Phaser.Display.Color.HSLToColor(((h % 1) + 1) % 1, 1, l).color;

export function starPowerGlow(scene: Phaser.Scene, ch: Phaser.GameObjects.Container, ms = STAR_GLOW_MS): () => void {
  const lit: Phaser.GameObjects.Image[] = [];
  const rim: Phaser.GameObjects.Image[] = [];
  const glowKey = scene.textures.exists('fx-glow') ? 'fx-glow' : null;
  const halos = [0, 1].map(() =>
    (glowKey ? scene.add.image(0, 0, glowKey) : scene.add.circle(0, 0, 60, 0xffffff, 1)).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0),
  );
  const t0 = performance.now();
  let nextSpark = 0;
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    scene.events.off('update', tick);
    for (const o of [...lit, ...rim, ...halos]) if (o.active) o.destroy();
  };
  /** copia el sprite `o` (cuadro, ancla, volteo y transformación de mundo) en `img`, escalado `grow` */
  const copy = (img: Phaser.GameObjects.Image, o: Phaser.GameObjects.Sprite, grow: number) => {
    const m = o.getWorldTransformMatrix();
    const sy = Math.hypot(m.c, m.d);
    const rot = Math.atan2(-m.c, m.d);
    const cos = Math.cos(rot);
    const sx = Math.abs(cos) > 1e-3 ? m.a / cos : m.b / Math.sin(rot);
    img.setTexture(o.texture.key, o.frame.name).setOrigin(o.originX, o.originY).setPosition(m.tx, m.ty)
      .setScale(Math.abs(sx) * grow, sy * grow).setRotation(rot).setFlipX(o.flipX !== sx < 0);
  };
  const tick = () => {
    const now = performance.now();
    const p = (now - t0) / ms;
    if (p >= 1 || !ch.active || !ch.visible) return end();
    // entra rápido y se apaga en el último 20 %; respira un poco
    const fade = Math.min(1, p * 8) * (p > 0.8 ? (1 - p) / 0.2 : 1);
    const breath = 0.85 + 0.15 * Math.sin(now / 70);
    const h0 = (now / 900) % 1; // el arcoíris recorre los colores (~1 vuelta por segundo)
    const parts = spritesIn(ch).filter((s) => s.visible && s.frame);
    let cx = ch.x;
    let cy = ch.y;
    let H = 70;
    parts.forEach((o, i) => {
      // (09-12-2026, log: "Cannot read properties of undefined (reading 'sys')" en setTexture) si otra cosa destruyó la copia (limpieza de la escena), se crea otra
      if (!rim[i]?.active) rim[i] = scene.add.image(0, 0, o.texture.key).setBlendMode(Phaser.BlendModes.ADD);
      if (!lit[i]?.active) lit[i] = scene.add.image(0, 0, o.texture.key).setBlendMode(Phaser.BlendModes.ADD);
      const r = rim[i];
      const l = lit[i];
      copy(r, o, 1.08);
      copy(l, o, 1);
      // aro exterior de arcoíris (colores distintos en cada esquina, cambiando) y cuerpo casi blanco con un velo de color
      r.setTintFill(hue(h0), hue(h0 + 0.25), hue(h0 + 0.5), hue(h0 + 0.75)).setAlpha(0.95 * fade * breath).setDepth(ch.depth - 0.4).setVisible(true);
      l.setTintFill(0xffffff, hue(h0 + 0.15, 0.88), hue(h0 + 0.6, 0.88), 0xffffff).setAlpha(0.9 * fade * breath).setDepth(ch.depth + 0.3).setVisible(true);
      if (i === 0) {
        const b = l.getBounds();
        cx = b.centerX;
        cy = b.centerY;
        H = Math.max(40, b.height);
      }
    });
    for (let i = parts.length; i < lit.length; i++) {
      if (lit[i]?.active) lit[i].setVisible(false);
      if (rim[i]?.active) rim[i].setVisible(false);
    }
    // halo suave detrás del cuerpo (dos capas de colores que giran)
    halos.forEach((o, i) => {
      if (!o.active) return;
      const size = H * (i ? 1.9 : 1.4) * (1 + 0.06 * Math.sin(now / 110 + i));
      if (o instanceof Phaser.GameObjects.Image) o.setDisplaySize(size * 0.8, size);
      else (o as Phaser.GameObjects.Arc).setRadius(size / 2);
      o.setPosition(cx, cy).setDepth(ch.depth - 0.6).setAlpha((i ? 0.5 : 0.75) * fade);
      (o as Phaser.GameObjects.Image).setTint?.(hue(h0 + i * 0.5, 0.7));
      if (o instanceof Phaser.GameObjects.Arc) o.setFillStyle(hue(h0 + i * 0.5, 0.7), 1);
    });
    // destellos de colores que saltan del cuerpo
    if (now >= nextSpark && fade > 0.2) {
      nextSpark = now + 70;
      const sz = Phaser.Math.FloatBetween(4, 9) * (H / 90);
      const st = scene.add.star(cx + Phaser.Math.FloatBetween(-0.4, 0.4) * H, cy + Phaser.Math.FloatBetween(-0.5, 0.5) * H, 4, sz * 0.35, sz, hue(h0 + Math.random(), 0.78), 1)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(ch.depth + 0.5);
      const dy = -Phaser.Math.FloatBetween(18, 40) * (H / 90);
      const t1 = performance.now();
      const life = Phaser.Math.Between(380, 620);
      const fly = () => {
        const q = (performance.now() - t1) / life;
        if (q >= 1 || !st.active) {
          scene.events.off('update', fly);
          if (st.active) st.destroy();
          return;
        }
        st.setY(st.y + dy / 30).setAngle(q * 180).setAlpha(1 - q).setScale(1 - q * 0.5);
      };
      scene.events.on('update', fly);
      scene.events.once('shutdown', () => scene.events.off('update', fly));
    }
  };
  scene.events.on('update', tick);
  scene.events.once('shutdown', end);
  tick();
  return end;
}
