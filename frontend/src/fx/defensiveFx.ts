import Phaser from 'phaser';
import { VIEW, project } from '../view/projection';
import { sfx } from './sfx';

/**
 * EFECTOS VISUALES de los DEFENSIVOS (portal del DESTELLO y del DASH, polvo, despegue y aterrizaje del SUPERSALTO, humo de la SOMBRA, caída de la
 * VOLTERETA). Los usan el partido (`MatchScene`: usuario y rival online) y la demostración del selector de PERSONALIZAR (`fx/powerDemo.ts`), así que
 * lo que se ve en el selector es exactamente lo del partido. Solo dibujan: la sacudida de cámara, la vibración, el sonido y el agachado
 * del personaje los pone quien los llama.
 *
 * `st` es la escena (o un escenario con `add` y `tweens`): los objetos que crean se destruyen solos al terminar su animación.
 * Las posiciones son coordenadas de CANCHA (se proyectan aquí) salvo donde dice "pantalla".
 */
export type FxStage = Pick<Phaser.Scene, 'add' | 'tweens'>;

const rand = Phaser.Math.FloatBetween;

/** Portal: anillo en el suelo que se abre y chispas que suben (DASH de teletransporte y DESTELLO). */
export function portal(st: FxStage, x: number, y: number, col = 0x9b5cff, light = 0xe6d2ff) {
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  const ring = st.add.ellipse(p.sx, p.sy, 120 * k, 40 * k, col, 0.55).setStrokeStyle(5, light).setDepth(p.sy - 1);
  st.tweens.add({ targets: ring, scaleX: 1.8, scaleY: 1.8, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
  for (let i = 0; i < 12; i++) {
    const s = st.add
      .circle(p.sx + rand(-40, 40) * k, p.sy - rand(0, 140) * k, rand(3, 7) * k, Phaser.Utils.Array.GetRandom([col, light, 0xffffff]))
      .setDepth(p.sy + 5)
      .setBlendMode(Phaser.BlendModes.ADD);
    st.tweens.add({ targets: s, y: s.y - rand(30, 80) * k, alpha: 0, duration: rand(250, 450), onComplete: () => s.destroy() });
  }
}

/** Polvo en los pies. */
export function dust(st: FxStage, x: number, y: number) {
  const p = project(x, y);
  for (let i = 0; i < 6; i++) {
    const d = st.add.ellipse(p.sx + rand(-30, 30) * p.s, p.sy + rand(-4, 4), rand(14, 24) * p.s, rand(8, 12) * p.s, 0xe8e2d0, 0.7).setDepth(p.sy + 1);
    st.tweens.add({ targets: d, x: d.x + rand(-40, 40) * p.s, y: d.y - rand(6, 20), scale: 1.8, alpha: 0, duration: rand(300, 480), onComplete: () => d.destroy() });
  }
}

/** SUPERSALTO (despegue): anillo de impulso, destello y columna de luz. */
export function jumpTakeoff(st: FxStage, x: number, y: number) {
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  const ring = st.add.ellipse(p.sx, p.sy, 80 * k, 26 * k, 0xff9a3d, 0.3).setStrokeStyle(5 * k, 0xffe0b0, 0.95).setDepth(p.sy - 0.5).setBlendMode(Phaser.BlendModes.ADD);
  st.tweens.add({ targets: ring, scaleX: 2.8, scaleY: 2.8, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  const col = st.add.rectangle(p.sx, p.sy - 60 * k, 26 * k, 120 * k, 0xffd7a0, 0.5).setDepth(p.sy + 1).setBlendMode(Phaser.BlendModes.ADD);
  st.tweens.add({ targets: col, scaleX: 0.2, scaleY: 1.6, y: col.y - 40 * k, alpha: 0, duration: 260, ease: 'Quad.easeOut', onComplete: () => col.destroy() });
}

export const TORNADO_TAKEOFF_DUST = {
  key: 'tornado-takeoff-dust', file: 'assets/tornado-takeoff-dust.webp', w: 256, h: 128, frames: 4, frameMs: 40,
} as const;

/** Ráfaga corta anclada al suelo donde despega el Tornado. */
export function helicopterTakeoff(scene: Phaser.Scene, x: number, y: number, elapsed: number) {
  playTakeoffDust(scene, x, y, elapsed, 0.85, 1);
}

/** (08-12-2026, usuario) POLVO del salto del SUPER SMASH (assets/fx/super-smash-salto.webp): 7 cuadros de 512 × 192, anclado al suelo. */
export const SUPER_SMASH_DUST = { key: 'fx-super-smash-salto', file: 'assets/fx/super-smash-salto.webp', w: 512, h: 192, frames: 7, frameMs: 130, size: 0.62 } as const;

export function queueSuperSmashDust(load: Phaser.Loader.LoaderPlugin) {
  const a = SUPER_SMASH_DUST;
  if (!load.textureManager.exists(a.key)) load.spritesheet(a.key, a.file, { frameWidth: a.w, frameHeight: a.h });
}

/**
 * Polvo del salto del Super Smash del círculo (tú, el bot y el rival online). (08-12-2026, usuario) con su hoja propia, ~0,9 s en tiempo REAL
 * (antes el del Tornado: 4 cuadros en 0,16 s, pasaba muy rápido). El remate va en cámara lenta: el polvo no se frena con ella.
 */
export function superSmashTakeoff(scene: Phaser.Scene, x: number, y: number, charDepth?: number) {
  sfx(scene, 'jump-super-smash', 0.55); // (08-12-2026, usuario) más bajo (antes 1) // (09-12-2026, usuario) sonido del salto, con el polvo (los 3 casos pasan por aquí)
  const a = SUPER_SMASH_DUST;
  if (!scene.textures.exists(a.key)) {
    playTakeoffDust(scene, x, y, 0, 1.3, 0.72)?.setTimeScale(1 / scene.tweens.timeScale);
    return;
  }
  const p = project(x, y);
  const total = a.frames * a.frameMs;
  const puff = scene.add.image(p.sx, p.sy + 4 * p.s, a.key, 0).setOrigin(0.5, 0.92).setScale(p.s * VIEW.CHAR_K * a.size).setDepth(Math.min(p.sy, charDepth ?? p.sy) - 1);
  scene.tweens.addCounter({
    from: 0,
    to: total,
    duration: total,
    onUpdate: (tween) => {
      const ms = tween.getValue() ?? 0;
      // los 2 últimos cuadros se van desvaneciendo
      const frame = Math.min(a.frames - 1, Math.floor(ms / a.frameMs));
      // (09-12-2026, usuario) los cuadros 1 y 2 van DETRÁS del personaje (su profundidad es la de sus pies); del 3.º en adelante, delante como antes
      // (09-12-2026, usuario) el cuadro 1 seguía encima: se pone bajo la profundidad REAL del sprite del personaje (`charDepth`), no la de sus pies calculada aquí
      const behind = Math.min(p.sy, charDepth ?? p.sy) - 1;
      // (09-12-2026, usuario) TODO el polvo del salto va DETRÁS del personaje (él va encima): antes del 3.er cuadro en adelante pasaba por delante
      puff.setFrame(frame).setAlpha(Math.min(1, (total - ms) / (a.frameMs * 2))).setDepth(behind);
    },
    onComplete: () => puff.destroy(),
  }).setTimeScale(1 / Math.max(0.05, scene.tweens.timeScale));
}

/** Polvo del salto del saque: misma hoja que SUPER SMASH, pero más pequeño y discreto. */
export const SERVE_TAKEOFF_DUST = { key: SUPER_SMASH_DUST.key, file: SUPER_SMASH_DUST.file, w: SUPER_SMASH_DUST.w, h: SUPER_SMASH_DUST.h, frames: SUPER_SMASH_DUST.frames, frameMs: 100, size: 0.34 } as const;

export function serveTakeoff(scene: Phaser.Scene, x: number, y: number, charDepth?: number) {
  const a = SERVE_TAKEOFF_DUST;
  if (!scene.textures.exists(a.key)) {
    dust(scene, x, y);
    return;
  }
  const p = project(x, y);
  const total = a.frames * a.frameMs;
  const puff = scene.add.image(p.sx, p.sy + 3 * p.s, a.key, 0)
    .setOrigin(0.5, 0.92)
    .setScale(p.s * VIEW.CHAR_K * a.size)
    .setDepth(Math.min(p.sy, charDepth ?? p.sy) - 1);
  scene.tweens.addCounter({
    from: 0,
    to: total,
    duration: total,
    onUpdate: (tween) => {
      const ms = tween.getValue() ?? 0;
      const frame = Math.min(a.frames - 1, Math.floor(ms / a.frameMs));
      puff.setFrame(frame).setAlpha(Math.min(1, (total - ms) / (a.frameMs * 2)));
    },
    onComplete: () => puff.destroy(),
  });
}

function playTakeoffDust(scene: Phaser.Scene, x: number, y: number, elapsed: number, size: number, opacity: number) {
  const art = TORNADO_TAKEOFF_DUST;
  const duration = art.frames * art.frameMs;
  if (elapsed >= duration || !scene.textures.exists(art.key)) return;
  const p = project(x, y);
  const frameAt = (ms: number) => Math.min(art.frames - 1, Math.floor(ms / art.frameMs));
  const puff = scene.add.image(p.sx, p.sy, art.key, frameAt(elapsed))
    .setOrigin(0.5, 0.75).setScale(p.s * VIEW.CHAR_K * size).setDepth(p.sy + 1).setAlpha(opacity);
  return scene.tweens.addCounter({
    from: elapsed,
    to: duration,
    duration: duration - elapsed,
    onUpdate: (tween) => {
      const ms = tween.getValue() ?? elapsed;
      puff.setFrame(frameAt(ms)).setAlpha(opacity * Math.min(1, (duration - ms) / art.frameMs));
    },
    onComplete: () => puff.destroy(),
  });
}

/** SUPERSALTO (aterrizaje): dos ondas de choque, polvo, grietas y trozos de cancha. */
export function jumpLand(st: FxStage, x: number, y: number, landingSize = 0.78, impact = true) {
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  // El saque usa solo la hoja del aterrizaje: sin grietas, ondas ni trozos de cancha.
  if (!impact) {
    landingSprite(st, p.sx, p.sy, k, landingSize);
    return;
  }
  if (landingSprite(st, p.sx, p.sy, k, landingSize)) {
    jumpCrack(st, p.sx, p.sy, k);
    return;
  }
  for (const [d, col] of [[0, 0xffffff], [80, 0xff9a3d]] as const) {
    const ring = st.add.ellipse(p.sx, p.sy, 90 * k, 30 * k).setStrokeStyle(6 * k, col, 0.95).setDepth(p.sy - 0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    st.tweens.add({ targets: ring, scale: 3.2, alpha: { from: 0.95, to: 0 }, delay: d, duration: 420, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
  }
  dust(st, x, y);
  jumpCrack(st, p.sx, p.sy, k);
}

/**
 * (aterrizaje-impact) hoja del ATERRIZAJE (assets/fx/aterrizaje.webp): 8 cuadros de 384 x 268 (4 × 2) sobre negro, ADD; el suelo cae al 95 % del alto.
 * Fuente: frontend/art/aterrizaje-impact.png, recortada con tools/build-landing-fx.py. La usan jumpLand (SUPERSALTO) y flipLand (VOLTERETA).
 */
export const LANDING_FX = { key: 'fx-aterrizaje', file: 'assets/fx/aterrizaje.webp', w: 384, h: 268, frames: 8, fps: 20, groundY: 0.95 } as const;

export function queueLandingFx(load: Phaser.Loader.LoaderPlugin) {
  if (!load.textureManager.exists(LANDING_FX.key)) load.spritesheet(LANDING_FX.key, LANDING_FX.file, { frameWidth: LANDING_FX.w, frameHeight: LANDING_FX.h });
}

/** Sprite del aterrizaje en (sx, sy) de pantalla; `k` = escala del personaje, `size` = tamaño relativo. false si falta la hoja (se dibuja lo de siempre). */
function landingSprite(st: FxStage, sx: number, sy: number, k: number, size: number): boolean {
  const sc = st as unknown as Phaser.Scene;
  if (!sc.textures?.exists(LANDING_FX.key) || !sc.anims) return false;
  const anim = `${LANDING_FX.key}-play`;
  if (!sc.anims.exists(anim)) sc.anims.create({ key: anim, frames: sc.anims.generateFrameNumbers(LANDING_FX.key, { start: 0, end: LANDING_FX.frames - 1 }), frameRate: LANDING_FX.fps, repeat: 0 });
  const sp = sc.add.sprite(sx, sy, LANDING_FX.key, 0).setOrigin(0.5, LANDING_FX.groundY).setDepth(sy + 1).setScale(size * k).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/** Grietas en el suelo que se abren desde el punto de caída, destello naranja y trozos de cancha (pantalla: sx, sy; k = escala del personaje). */
export function jumpCrack(st: FxStage, sx: number, sy: number, k: number) {
  const ADD = Phaser.BlendModes.ADD;
  const flash = st.add.ellipse(sx, sy, 70 * k, 24 * k, 0xffd7a0, 0.9).setDepth(sy + 2).setBlendMode(ADD);
  st.tweens.add({ targets: flash, scaleX: 3, scaleY: 2.4, alpha: 0, duration: 200, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
  const g = st.add.graphics().setDepth(sy - 1);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
    const len = rand(70, 130) * k;
    let px = sx;
    let py = sy;
    g.lineStyle(Math.max(2, 4 * k), 0x2a1608, 0.85);
    g.beginPath();
    g.moveTo(px, py);
    for (let s = 1; s <= 4; s++) {
      const d = (len * s) / 4;
      const j = rand(-10, 10) * k;
      px = sx + (Math.cos(a) * d - Math.sin(a) * j);
      py = sy + (Math.sin(a) * d + Math.cos(a) * j) * 0.34; // aplastado: suelo en perspectiva
      g.lineTo(px, py);
    }
    g.strokePath();
    g.lineStyle(Math.max(1, 1.6 * k), 0xff9a3d, 0.9); // brillo naranja dentro de la grieta
    g.beginPath();
    g.moveTo(sx, sy);
    g.lineTo(px, py);
    g.strokePath();
  }
  st.tweens.add({ targets: g, alpha: 0, delay: 450, duration: 450, onComplete: () => g.destroy() });
  // trozos de cancha: suben y caen
  for (let i = 0; i < 9; i++) {
    const a = rand(0, Math.PI * 2);
    const d = rand(30, 90) * k;
    const rock = st.add.rectangle(sx, sy, rand(5, 10) * k, rand(4, 8) * k, Phaser.Utils.Array.GetRandom([0x6b4a2a, 0x8a6338, 0xb58a52])).setDepth(sy + 3).setAngle(rand(0, 360));
    const top = sy - rand(40, 90) * k;
    const x1 = sx + Math.cos(a) * d;
    st.tweens.add({
      targets: rock,
      x: x1,
      y: top,
      angle: rock.angle + rand(-200, 200),
      duration: 180,
      ease: 'Quad.easeOut',
      onComplete: () => st.tweens.add({ targets: rock, y: sy + Math.sin(a) * d * 0.25, alpha: 0, duration: 230, ease: 'Quad.easeIn', onComplete: () => rock.destroy() }),
    });
  }
}

/** SOMBRA (cambio de lugar): bocanada de humo negro con jirones morados que suben. `big` = donde apareces. */
export function shadowSmoke(st: FxStage, x: number, y: number, big: boolean) {
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K * (big ? 1.25 : 0.9);
  for (let i = 0; i < 9; i++) {
    const dark = st.add.circle(p.sx + rand(-26, 26) * k, p.sy - rand(0, 100) * k, rand(16, 28) * k, 0x0c0614, 0.6).setDepth(p.sy + 4);
    st.tweens.add({ targets: dark, x: dark.x + rand(-40, 40) * k, y: dark.y - rand(20, 70) * k, scale: rand(1.8, 2.6), alpha: 0, duration: rand(350, 600), ease: 'Cubic.easeOut', onComplete: () => dark.destroy() });
  }
  for (let i = 0; i < 8; i++) {
    const wisp = st.add.circle(p.sx + rand(-30, 30) * k, p.sy - rand(0, 110) * k, rand(4, 9) * k, Phaser.Utils.Array.GetRandom([0x9b4dff, 0xd0a8ff, 0x7a2fd6]), 0.8).setDepth(p.sy + 5).setBlendMode(Phaser.BlendModes.ADD);
    st.tweens.add({ targets: wisp, y: wisp.y - rand(50, 120) * k, alpha: 0, duration: rand(400, 700), ease: 'Quad.easeOut', onComplete: () => wisp.destroy() });
  }
}

/** SOMBRA: jirón de humo negro que deja el clon al correr (a lo sumo uno cada 45 ms). `now` = reloj de la escena; `at` = último instante en que soltó uno. */
export function shadowTrailPuff(st: FxStage, now: number, ch: Phaser.GameObjects.Container, at: { t: number }) {
  if (now - at.t < 45) return;
  at.t = now;
  const k = ch.scaleX;
  const dark = st.add.circle(ch.x + rand(-10, 10) * k, ch.y - rand(10, 70) * k, rand(10, 18) * k, 0x0c0614, 0.5).setDepth(ch.depth - 0.4);
  st.tweens.add({ targets: dark, y: dark.y - rand(10, 30) * k, scale: 1.9, alpha: 0, duration: 380, ease: 'Quad.easeOut', onComplete: () => dark.destroy() });
  const wisp = st.add.circle(ch.x + rand(-12, 12) * k, ch.y - rand(10, 80) * k, rand(2.5, 5) * k, 0xb57aff, 0.85).setDepth(ch.depth + 0.4).setBlendMode(Phaser.BlendModes.ADD);
  st.tweens.add({ targets: wisp, y: wisp.y - rand(30, 70) * k, alpha: 0, duration: 420, onComplete: () => wisp.destroy() });
}

/** VOLTERETA (caída): ondita blanca y polvo. */
export function flipLand(st: FxStage, x: number, y: number) {
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  if (landingSprite(st, p.sx, p.sy, k, 0.6)) return;
  const ring = st.add.ellipse(p.sx, p.sy, 80 * k, 26 * k).setStrokeStyle(5 * k, 0xffffff, 0.95).setDepth(p.sy - 0.5).setBlendMode(Phaser.BlendModes.ADD);
  st.tweens.add({ targets: ring, scale: 2.6, alpha: 0, duration: 360, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  dust(st, x, y);
}
