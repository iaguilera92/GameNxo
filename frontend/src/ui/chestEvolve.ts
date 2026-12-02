import Phaser from 'phaser';
import { CHEST_TEX } from './wheelArt';
import { sfx } from '../fx/sfx';

/**
 * (02-12-2026, usuario) EVOLUCIÓN DEL COFRE: solo existe UN cofre; si ganas otro (ruleta, PASE) el que tienes sube de nivel (normal → especial →
 * épico). Antes solo aparecía el cofre nuevo; ahora se ve CÓMO evoluciona: el cofre que tenías tiembla cada vez más, brilla, un destello blanco
 * lo cubre y sale el nuevo con rebote, anillos de luz y chispas (como al desbloquear un personaje).
 *
 * `icon` = la imagen del cofre ya puesta en pantalla con la textura del NIVEL NUEVO; aquí se cambia a la del anterior, se anima y vuelve a la
 * nueva. Si no es una imagen (dibujo de respaldo) no hace nada. `onSwap` se llama en el instante del cambio (para textos / sonido extra).
 */
export function playChestEvolve(scene: Phaser.Scene, icon: Phaser.GameObjects.GameObject, fromLevel: number, toLevel: number, depth: number, onSwap?: () => void) {
  if (!(icon instanceof Phaser.GameObjects.Image)) return;
  const fromKey = CHEST_TEX[Math.max(0, Math.min(2, fromLevel))];
  const toKey = CHEST_TEX[Math.max(0, Math.min(2, toLevel))];
  if (!scene.textures.exists(fromKey) || !scene.textures.exists(toKey)) return;
  const size = icon.displayWidth;
  const x0 = icon.x;
  const y0 = icon.y;
  // los efectos van en coordenadas de pantalla (el cofre puede estar dentro de un contenedor)
  const m = icon.getWorldTransformMatrix();
  const wx = m.tx;
  const wy = m.ty;
  icon.setTexture(fromKey).setDisplaySize(size, size);
  const sx = icon.scaleX;
  const sy = icon.scaleY;
  // 1) tiembla cada vez más fuerte (0,9 s) con un brillo que crece detrás
  const glow = scene.add.circle(wx, wy, size * 0.55, 0xfff1b8, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth - 0.001);
  scene.tweens.add({ targets: glow, fillAlpha: 0.75, scale: 1.25, duration: 900, ease: 'Quad.easeIn' });
  const shake = { k: 0 };
  scene.tweens.add({
    targets: shake,
    k: 1,
    duration: 900,
    ease: 'Quad.easeIn',
    onUpdate: () => {
      const a = 3 + 9 * shake.k;
      icon.setPosition(x0 + Phaser.Math.FloatBetween(-a, a), y0 + Phaser.Math.FloatBetween(-a * 0.5, a * 0.5));
      icon.setAngle(Phaser.Math.FloatBetween(-4, 4) * shake.k);
    },
    onComplete: () => {
      // 2) destello blanco: cambia al cofre nuevo, que entra con rebote
      icon.setPosition(x0, y0).setAngle(0);
      const flash = scene.add.circle(wx, wy, size * 0.7, 0xffffff, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth + 0.01);
      scene.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
      scene.cameras.main.flash(160, 255, 245, 200);
      scene.cameras.main.shake(180, 0.008);
      icon.setTexture(toKey).setDisplaySize(size, size);
      const nx = icon.scaleX;
      const ny = icon.scaleY;
      icon.setScale(nx * 0.4, ny * 0.4);
      scene.tweens.add({ targets: icon, scaleX: nx, scaleY: ny, duration: 480, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: glow, fillAlpha: 0.35, scale: 1, duration: 500 });
      // anillos de luz y chispas
      for (let i = 0; i < 2; i++) {
        const ring = scene.add.circle(wx, wy, size * 0.4, 0xffffff, 0).setStrokeStyle(6, i ? 0xffd23f : 0xffffff, 0.95).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth + 0.01);
        scene.tweens.add({ targets: ring, scale: 2.6, alpha: 0, delay: i * 120, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      }
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const st = scene.add.star(wx, wy, 5, 4, 10, Phaser.Utils.Array.GetRandom([0xffd23f, 0xffffff, 0xfff1b8])).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth + 0.01);
        scene.tweens.add({ targets: st, x: wx + Math.cos(a) * size * 0.95, y: wy + Math.sin(a) * size * 0.75, angle: 240, alpha: 0, scale: 0.4, duration: 700, ease: 'Cubic.easeOut', onComplete: () => st.destroy() });
      }
      sfx(scene, 'equipar');
      onSwap?.();
      void sx;
      void sy;
    },
  });
  icon.once(Phaser.GameObjects.Events.DESTROY, () => glow.destroy());
}
