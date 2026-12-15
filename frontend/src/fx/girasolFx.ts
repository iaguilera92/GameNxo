import Phaser from 'phaser';

/** Hoja pintada del ESPECIAL Girasol: 8 cuadros de 384 × 512 (4 × 2), con el pie de la flor al 82 % del cuadro. */
export const GIRASOL_IMPACT_ART = { key: 'girasol-impact', file: 'assets/fx/girasol-impact.webp', w: 384, h: 512, frames: 8, fps: 13 };

/** Girasol comparte la idea de la ulti Tulipán: flor en vuelo, pétalos y floración al impactar. */
export function drawGirasolFlight(
  light: Phaser.GameObjects.Graphics,
  dark: Phaser.GameObjects.Graphics,
  x: number, y: number, k: number, dx: number, dy: number, time: number,
  history: readonly { x: number; y: number }[],
) {
  const pulse = 1 + Math.sin(time * 13) * 0.06;
  const r = 16 * k * pulse;
  for (let i = 2; i < Math.min(history.length, 12); i += 2) {
    const p = history[i];
    const f = 1 - i / 13;
    const sway = Math.sin(time * 7 + i * 2.3) * 5 * k;
    light.fillStyle(i % 4 ? 0xffd638 : 0xfff1a0, 0.55 * f)
      .fillEllipse(p.x - dy * sway, p.y + dx * sway + i * 0.8 * k, (8 + i * 0.4) * k * f, 4.5 * k * f);
  }
  light.fillStyle(0xf5af20, 0.22).fillCircle(x, y, r * 1.8);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 + time * 1.3;
    const ca = Math.cos(a), sa = Math.sin(a);
    const side = 0.2;
    light.fillStyle(i % 2 ? 0xffcf28 : 0xffe96a, 0.92).fillTriangle(
      x + ca * r * 0.58, y + sa * r * 0.58,
      x + Math.cos(a - side) * r * 1.6, y + Math.sin(a - side) * r * 1.6,
      x + Math.cos(a + side) * r * 1.6, y + Math.sin(a + side) * r * 1.6,
    );
  }
  dark.fillStyle(0x714020, 0.95).fillCircle(x, y, r * 0.76);
  light.lineStyle(2 * k, 0xffe16b, 0.9).strokeCircle(x, y, r * 0.78);
  light.fillStyle(0xffe697, 0.75).fillCircle(x - dx * 3 * k, y - dy * 3 * k, 2.5 * k);
}

const lastPlayerBloom = new WeakMap<Phaser.Scene, { at: number; x: number; y: number }>();

/** La flor brota únicamente sobre el jugador alcanzado; no aparece al golpear ni al botar. */
function bloom(scene: Phaser.Scene, x: number, y: number, s: number, depth: number) {
  if (scene.textures.exists(GIRASOL_IMPACT_ART.key)) {
    const anim = `${GIRASOL_IMPACT_ART.key}-bloom`;
    if (!scene.anims.exists(anim)) scene.anims.create({
      key: anim,
      frames: scene.anims.generateFrameNumbers(GIRASOL_IMPACT_ART.key, { start: 0, end: GIRASOL_IMPACT_ART.frames - 1 }),
      frameRate: GIRASOL_IMPACT_ART.fps,
      repeat: 0,
    });
    const scale = s * 0.45;
    const flower = scene.add.sprite(x, y, GIRASOL_IMPACT_ART.key, 0)
      .setOrigin(0.5, 0.68).setDepth(depth).setScale(scale * 0.55);
    const glow = scene.add.circle(x, y - 145 * scale, 84 * scale, 0xffd54a, 0.24)
      .setDepth(depth - 0.1).setBlendMode(Phaser.BlendModes.ADD).setScale(0.35);
    scene.tweens.add({ targets: flower, scale, duration: 240, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: glow, scale: 1, duration: 300, ease: 'Back.easeOut' });
    flower.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      scene.tweens.add({ targets: [flower, glow], alpha: 0, delay: 460, duration: 390,
        onComplete: () => { flower.destroy(); glow.destroy(); } });
    });
    flower.play(anim);
    return;
  }

  const scale = s * 0.82;
  const flower = scene.add.container(x, y).setDepth(depth).setScale(scale * 0.3);
  const petalColors = [0xffc925, 0xffdd45, 0xffed76];
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const petal = scene.add.ellipse(Math.cos(a) * 32, Math.sin(a) * 32, 23, 53, petalColors[i % 3]);
    petal.setRotation(a + Math.PI / 2);
    flower.add(petal);
  }
  flower.add(scene.add.circle(0, 0, 27, 0x75401b));
  flower.add(scene.add.circle(0, 0, 21, 0x98551e));
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996;
    const radius = 6 + Math.sqrt(i) * 4;
    flower.add(scene.add.circle(Math.cos(a) * radius, Math.sin(a) * radius, 1.8, 0xd69d3b, 0.9));
  }
  const ground = scene.add.ellipse(x, y + 42 * scale, 75 * scale, 19 * scale, 0xa77925, 0.32).setDepth(depth - 1);
  scene.tweens.add({ targets: flower, scale, duration: 240, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: [flower, ground], alpha: 0, delay: 460, duration: 390,
    onComplete: () => { flower.destroy(); ground.destroy(); } });

  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count + Math.random() * 0.3;
    const petal = scene.add.ellipse(x, y, 12 * scale, 6 * scale, petalColors[i % 3], 0.95).setDepth(depth + 1).setRotation(a);
    const reach = 76 * scale;
    scene.tweens.add({ targets: petal, x: x + Math.cos(a) * reach, y: y + Math.sin(a) * reach + 23 * scale,
      angle: Phaser.Math.Between(-180, 180), alpha: 0, duration: 470, ease: 'Cubic.easeOut', onComplete: () => petal.destroy() });
  }
}

export function girasolPlayerImpactFx(scene: Phaser.Scene, x: number, y: number, s: number, depth: number): boolean {
  const now = scene.time.now;
  const last = lastPlayerBloom.get(scene);
  if (last && now >= last.at && now - last.at < 500 && Math.hypot(x - last.x, y - last.y) < 24 * s) return true;
  lastPlayerBloom.set(scene, { at: now, x, y });
  bloom(scene, x, y, s, depth);
  return true;
}
