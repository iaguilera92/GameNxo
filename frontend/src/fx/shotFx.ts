import Phaser from 'phaser';

/**
 * Efectos visuales de golpe (solo dibujo, sin lógica de partido):
 *  - playImpact: destello / ondas / partículas sobre la pelota según la potencia REAL del golpe (0..1);
 *  - ChargeAura: brillo alrededor del personaje y de su raqueta mientras se carga.
 * Todo son pocos objetos con tween que se destruyen solos; hay un tope de efectos simultáneos para móviles.
 */
export type ImpactTier = 'soft' | 'medium' | 'strong' | 'max';

/** Tramos de potencia: 0-35 % suave, 36-75 % medio, 76-99 % fuerte, 100 % máximo. */
export function tierOf(power: number): ImpactTier {
  if (power >= 0.995) return 'max';
  if (power > 0.75) return 'strong';
  if (power > 0.35) return 'medium';
  return 'soft';
}

/** Cómo se ve la estela de la pelota en cada tramo (intensidad 0..1 y color). */
export const TIER_TRAIL: Record<ImpactTier, { boost: number; color: number }> = {
  soft: { boost: 0, color: 0xffffff },
  medium: { boost: 0.45, color: 0x8fd8ff },
  strong: { boost: 0.8, color: 0x4fb0ff },
  max: { boost: 1, color: 0xffd23f },
};

const BLUE = 0x4fb0ff;
const CYAN = 0xbfe8ff;
const GOLD = 0xffd23f;
const MAX_ACTIVE = 36;
let active = 0;

/** Brillo radial compartido con HyperAura (misma clave); se crea una sola vez. */
export function ensureGlow(scene: Phaser.Scene) {
  if (scene.textures.exists('fx-glow')) return;
  const S = 64;
  const tex = scene.textures.createCanvas('fx-glow', S, S);
  if (!tex) return;
  const ctx = tex.getContext();
  const gr = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, S, S);
  tex.refresh();
}

/** Lanza un objeto con tween y lo cuenta para el tope de efectos simultáneos. */
function fxTween(scene: Phaser.Scene, obj: Phaser.GameObjects.GameObject, props: object, duration: number, delay = 0) {
  active++;
  scene.tweens.add({
    targets: obj,
    ...props,
    duration,
    delay,
    ease: 'Quad.easeOut',
    onComplete: () => {
      active--;
      obj.destroy();
    },
  });
}

/**
 * Efecto de impacto en (x, y) de pantalla. `power` es la potencia real del golpe (0..1).
 * Devuelve el tramo para que la escena ajuste la estela de la pelota.
 */
/** (08-12-2026, usuario) hoja del GOLPE normal (assets/fx/golpe-impacto.webp): 8 cuadros de 256 (4 × 2) sobre negro, sumada como luz (ADD) */
export const HIT_FX = { key: 'fx-golpe', file: 'assets/fx/golpe-impacto.webp', frame: 256, frames: 8, fps: 26 } as const;
/** tamaño del sprite por tramo (el máximo conserva además su brillo dorado y el temblor) */
const HIT_FX_SCALE: Record<ImpactTier, number> = { soft: 0.8, medium: 1, strong: 1.2, max: 1.35 };

/**
 * (08-12-2026, usuario) hoja del SAQUE (assets/fx/saque-impacto.webp): 8 cuadros de 320 (4 × 2) sobre negro. Sus rayos salen hacia ABAJO
 * (hacia quien recibe visto desde arriba): para tu saque (va hacia arriba de la pantalla) se voltea en vertical.
 */
export const SERVE_FX = { key: 'fx-saque', file: 'assets/fx/saque-impacto.webp', frame: 320, frames: 8, fps: 24, scale: 1 } as const;
export const SPIN_SERVE_FX = { key: 'fx-saque-spin-orbit', file: 'assets/fx/saque-spin-orbit.webp' } as const;
export const CHARGE_PERFECT_FX = { key: 'fx-carga-perfecta-impacto', file: 'assets/fx/carga-perfecta-impacto.webp' } as const;

export function queueHitFx(load: Phaser.Loader.LoaderPlugin) {
  if (!load.textureManager.exists(HIT_FX.key)) load.spritesheet(HIT_FX.key, HIT_FX.file, { frameWidth: HIT_FX.frame, frameHeight: HIT_FX.frame });
  if (!load.textureManager.exists(SERVE_FX.key)) load.spritesheet(SERVE_FX.key, SERVE_FX.file, { frameWidth: SERVE_FX.frame, frameHeight: SERVE_FX.frame });
  if (!load.textureManager.exists(SPIN_SERVE_FX.key)) load.image(SPIN_SERVE_FX.key, SPIN_SERVE_FX.file);
  if (!load.textureManager.exists(CHARGE_PERFECT_FX.key)) load.image(CHARGE_PERFECT_FX.key, CHARGE_PERFECT_FX.file);
}

/** Impacto compacto de la carga completa, incluido el DROP SHOT 0. */
export function playChargePerfectImpact(scene: Phaser.Scene, x: number, y: number, persp = 1.45, depth = 3602) {
  if (!scene.textures.exists(CHARGE_PERFECT_FX.key) || active > MAX_ACTIVE) return false;
  const k = Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.image(x, y, CHARGE_PERFECT_FX.key)
    .setDepth(depth)
    .setScale(0.1 * k)
    .setRotation(Phaser.Math.FloatBetween(-0.15, 0.15))
    .setBlendMode(Phaser.BlendModes.ADD);
  active++;
  scene.tweens.add({
    targets: sp,
    scale: 0.125 * k,
    alpha: 0,
    duration: 280,
    ease: 'Cubic.easeOut',
    onComplete: () => { active--; sp.destroy(); },
  });
  return true;
}

/** Tiras de velocidad para un saque perfecto; reemplazan el aro circular del impacto. */
export function serveSpeedStrips(scene: Phaser.Scene, x: number, y: number, persp: number, up: boolean, colors: readonly number[], depth = 3601) {
  ensureGlow(scene);
  if (active > MAX_ACTIVE) return;
  const k = Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const dir = up ? -Math.PI / 2 : Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = dir + (i - 3.5) * 0.18 + Phaser.Math.FloatBetween(-0.08, 0.08);
    const d = Phaser.Math.FloatBetween(55, 105) * k;
    const im = scene.add.image(x, y, 'fx-glow')
      .setTint(colors[i % colors.length])
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(depth)
      .setScale(0.12 * k, Phaser.Math.FloatBetween(0.55, 0.95) * k)
      .setRotation(a + Math.PI / 2);
    fxTween(scene, im, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scaleY: 0.08, alpha: 0 }, Phaser.Math.FloatBetween(180, 280));
  }
}

/**
 * (08-12-2026, usuario) SAQUE EXACTO (el del aviso ROJO): partículas por código encima del sprite del saque. Rayas de velocidad que salen hacia
 * donde va el saque, chispas naranjas y blancas y un aro rápido. Todo con la textura fx-glow (imágenes: baratas en el teléfono).
 * `up` = el saque va hacia arriba de la pantalla (el tuyo); `persp` = project().s.
 */
export function playPowerServeFx(scene: Phaser.Scene, x: number, y: number, persp: number, up: boolean, depth = 3601) {
  ensureGlow(scene);
  if (active > MAX_ACTIVE) return;
  const k = Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const dir = up ? -Math.PI / 2 : Math.PI / 2; // hacia donde sale la pelota en pantalla
  // rayas de velocidad (fx-glow estirado) en un abanico hacia adelante
  for (let i = 0; i < 12; i++) {
    const a = dir + (Math.random() - 0.5) * 1.5;
    const d = (90 + Math.random() * 110) * k;
    const im = scene.add.image(x, y, 'fx-glow').setTint(i % 3 ? 0xffb020 : 0xffffff).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth + 1)
      .setScale(0.18 * k, (0.9 + Math.random() * 0.8) * k).setRotation(a + Math.PI / 2);
    fxTween(scene, im, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scaleY: 0.1, alpha: 0 }, 260 + Math.random() * 120);
  }
  // chispas alrededor
  for (let i = 0; i < 10; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = (40 + Math.random() * 70) * k;
    const im = scene.add.image(x, y, 'fx-glow').setTint(i % 2 ? 0xfff1b8 : 0xffb020).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth + 1).setScale(0.22 * k);
    fxTween(scene, im, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, scale: 0.04, alpha: 0 }, 320 + Math.random() * 140);
  }
  // tiras de velocidad hacia la trayectoria, sin aro circular
  serveSpeedStrips(scene, x, y, persp, up, [0xffd080, 0xffffff], depth);
  const core = scene.add.image(x, y, 'fx-glow').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth).setScale(0.8 * k);
  fxTween(scene, core, { scale: 2.8 * k, alpha: 0 }, 220);
}

/**
 * Impacto del SAQUE en (x, y) de pantalla. `up` = el saque va hacia arriba de la pantalla (el tuyo). false si falta la hoja (la escena
 * usa entonces el golpe normal).
 */
export function playServeImpact(scene: Phaser.Scene, x: number, y: number, power: number, persp: number, up: boolean, size = 1, depth = 3601): boolean {
  if (!scene.textures.exists(SERVE_FX.key) || active > MAX_ACTIVE) return false;
  const anim = `${SERVE_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(SERVE_FX.key, { start: 0, end: SERVE_FX.frames - 1 }), frameRate: SERVE_FX.fps, repeat: 0 });
  // `size` (09-12-2026, usuario): más grande para que se note (EMBESTIDA del perro); 1 = el de siempre
  const k = SERVE_FX.scale * size * (0.85 + 0.3 * Phaser.Math.Clamp(power, 0, 1)) * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, SERVE_FX.key, 0).setDepth(depth).setScale(k).setFlipY(up).setBlendMode(Phaser.BlendModes.ADD);
  active++;
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
    active--;
    sp.destroy();
  });
  sp.play(anim);
  return true;
}

/**
 * `depth` (cambio 825): profundidad del sprite; el tutorial lo sube sobre su oscurecido si quien golpea está iluminado.
 * `persp` (08-12-2026) = escala de perspectiva del punto (project().s, ~1,45 en tu línea de fondo): el golpe lejano (el del rival) se ve más chico.
 */
export function playImpact(scene: Phaser.Scene, x: number, y: number, power: number, persp = 1.45, depth = 3601): ImpactTier {
  ensureGlow(scene);
  const tier = tierOf(power);
  if (active > MAX_ACTIVE) return tier; // móvil: si ya hay muchos efectos, solo se mantiene la estela
  // (08-12-2026, usuario) GOLPE con su hoja: un sprite (se nota la fuerza sin ser el SUPER SMASH). El máximo suma su brillo dorado y el temblor
  if (scene.textures.exists(HIT_FX.key)) {
    const anim = `${HIT_FX.key}-play`;
    if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(HIT_FX.key, { start: 0, end: HIT_FX.frames - 1 }), frameRate: HIT_FX.fps, repeat: 0 });
    const k = HIT_FX_SCALE[tier] * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
    const sp = scene.add.sprite(x, y, HIT_FX.key, 0).setDepth(depth).setScale(k).setBlendMode(Phaser.BlendModes.ADD).setRotation(Math.random() * Math.PI * 2);
    active++;
    sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      active--;
      sp.destroy();
    });
    sp.play(anim);
    if (tier === 'max') {
      const im = scene.add.image(x, y, 'fx-glow').setTint(GOLD).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth - 1).setScale(0.6);
      fxTween(scene, im, { scale: 3.4, alpha: 0 }, 340);
      scene.cameras.main.shake(110, 0.005);
    }
    return tier;
  }

  const glow = (color: number, from: number, to: number, ms: number, delay = 0) => {
    const im = scene.add.image(x, y, 'fx-glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth - 1).setScale(from);
    fxTween(scene, im, { scale: to, alpha: 0 }, ms, delay);
  };
  const ring = (color: number, w: number, to: number, ms: number, delay = 0) => {
    const r = scene.add.circle(x, y, 14, color, 0).setStrokeStyle(w, color).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
    fxTween(scene, r, { scale: to, alpha: 0 }, ms, delay);
  };
  const sparks = (n: number, colors: number[], dist: number, size: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const d = dist * (0.6 + Math.random() * 0.6);
      const p = scene.add.circle(x, y, size, colors[i % colors.length], 1).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
      fxTween(scene, p, { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: 0.2, alpha: 0 }, 260 + Math.random() * 120);
    }
  };

  switch (tier) {
    case 'soft':
      glow(0xffffff, 0.35, 0.9, 150);
      break;
    case 'medium':
      glow(CYAN, 0.45, 1.6, 210);
      glow(BLUE, 0.3, 1.1, 260);
      sparks(5, [CYAN, 0xffffff], 34, 3);
      break;
    case 'strong':
      glow(BLUE, 0.5, 2.3, 260);
      glow(GOLD, 0.25, 1.1, 220);
      ring(CYAN, 4, 2.6, 240);
      sparks(8, [BLUE, GOLD, 0xffffff], 50, 3.5);
      break;
    case 'max':
      glow(GOLD, 0.6, 3.4, 340);
      glow(BLUE, 0.4, 2.8, 380);
      glow(0xffffff, 0.3, 1.3, 180);
      ring(GOLD, 6, 3.6, 360);
      ring(BLUE, 4, 4.6, 420, 70);
      sparks(12, [GOLD, BLUE, 0xffffff], 78, 4);
      scene.cameras.main.shake(110, 0.005);
      break;
  }
  return tier;
}

/**
 * Brillo de energía alrededor del personaje y de su raqueta durante la carga.
 * Solo 2 imágenes aditivas (sin partículas): el efecto crece con la carga y late al llegar al máximo.
 */
export class ChargeAura {
  private body: Phaser.GameObjects.Image;
  private racket: Phaser.GameObjects.Image;
  private t = 0;

  constructor(scene: Phaser.Scene) {
    ensureGlow(scene);
    this.body = scene.add.image(0, 0, 'fx-glow').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.racket = scene.add.image(0, 0, 'fx-glow').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
  }

  /**
   * @param x,y pies del personaje en pantalla; @param k escala del personaje; @param side +1/-1 lado de la raqueta
   * @param value carga 0..1; @param depth profundidad del personaje
   */
  update(dt: number, x: number, y: number, k: number, side: number, value: number, depth: number) {
    this.t += dt;
    const full = value >= 1;
    const beat = full ? 0.5 + 0.5 * Math.sin(this.t * 10) : 0;
    const col = full ? GOLD : BLUE;
    const a = (0.1 + 0.22 * value) * (full ? 1.5 + 0.5 * beat : 1);
    const sz = (1.7 + 1.1 * value + beat * 0.15) * (k / 0.9);
    this.body.setVisible(true).setTint(col).setAlpha(Math.min(0.55, a)).setScale(sz).setPosition(x, y - 70 * k).setDepth(depth - 0.4);
    this.racket
      .setVisible(true)
      .setTint(full ? 0xfff2a8 : CYAN)
      .setAlpha(Math.min(0.7, a * 1.3))
      .setScale(sz * 0.5)
      .setPosition(x + side * 52 * k, y - 62 * k)
      .setDepth(depth + 1);
  }

  hide() {
    this.t = 0;
    this.body.setVisible(false);
    this.racket.setVisible(false);
  }

  destroy() {
    this.body.destroy();
    this.racket.destroy();
  }
}

/** Rayo en zigzag entre dos puntos (dibujo inmediato sobre un Graphics). */
function bolt(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, jag: number, w: number, color: number, alpha: number) {
  const n = 5;
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  g.lineStyle(w, color, alpha).beginPath().moveTo(x0, y0);
  for (let i = 1; i < n; i++) {
    const o = (Math.random() - 0.5) * 2 * jag;
    g.lineTo(x0 + (dx * i) / n + nx * o, y0 + (dy * i) / n + ny * o);
  }
  g.lineTo(x1, y1).strokePath();
}

/** Chispas eléctricas que recorren el cuerpo del personaje mientras tiene la carga al máximo. */
export class ChargeSparks {
  private g: Phaser.GameObjects.Graphics;
  private t = 0;
  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
  }
  hide() {
    this.g.clear().setVisible(false);
    this.t = 0;
  }
  /** (sx, sy) = pies; `k` = escala del personaje (px por unidad); `bodyH` alto aproximado en unidades. */
  update(dt: number, sx: number, sy: number, k: number, bodyH = 120) {
    this.t -= dt;
    if (this.t > 0) return; // parpadeo: se redibuja ~14 veces/s
    this.t = 0.07;
    const g = this.g.clear().setVisible(true).setDepth(sy + 5);
    const H = bodyH * k;
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = (0.18 + Math.random() * 0.14) * H;
      const cy = sy - H * (0.15 + Math.random() * 0.75);
      const x0 = sx + Math.cos(a) * r * 0.5, x1 = sx + Math.cos(a) * r * 1.6;
      const y1 = cy + (Math.random() - 0.5) * H * 0.35;
      bolt(g, x0, cy, x1, y1, H * 0.05, 5 * k, 0x7fd4ff, 0.5);
      bolt(g, x0, cy, x1, y1, H * 0.05, 2 * k, 0xffffff, 1);
    }
    // motitas de chispa
    for (let i = 0; i < 5; i++) {
      g.fillStyle(0xfff2a8, 0.9).fillCircle(sx + (Math.random() - 0.5) * H * 0.7, sy - Math.random() * H, (1.5 + Math.random() * 2) * k);
    }
  }
}

/** Choque raqueta-pelota del tiro cargado al máximo: estallido eléctrico en el punto de contacto. */
export function shockFx(scene: Phaser.Scene, x: number, y: number, s = 1) {
  const g = scene.add.graphics().setDepth(3600).setBlendMode(Phaser.BlendModes.ADD);
  const draw = () => {
    g.clear();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
      const L = (50 + Math.random() * 50) * s;
      bolt(g, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 9 * s, 6 * s, 0x7fd4ff, 0.6);
      bolt(g, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, 9 * s, 2.5 * s, 0xffffff, 1);
    }
  };
  draw();
  scene.time.delayedCall(60, draw);
  scene.time.delayedCall(120, draw);
  scene.time.delayedCall(190, () => g.destroy());
  const flash = scene.add.circle(x, y, 26 * s, 0xffffff, 0.9).setDepth(3600).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: flash, scale: 2.8, alpha: 0, duration: 240, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
  const ring = scene.add.ellipse(x, y, 40 * s, 40 * s).setStrokeStyle(5 * s, 0x7fd4ff, 1).setDepth(3600).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: ring, scale: 4.5, alpha: 0, duration: 340, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
}
