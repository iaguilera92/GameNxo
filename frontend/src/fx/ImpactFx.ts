import Phaser from 'phaser';
import { POWER_IMPACT, type PowerKind } from '../logic/PowerImpact';
import { BALL_ART, ballArtOf, ballDims, type FxElement, type InfernoElement } from './InfernoFx';
import { dropZeroBounceFx, smashBounceImpactFx, smashPlayerImpactFx } from './smashElementFx';
import { barrageSlam } from './barrageFx';
import { SMASH_LOOK } from './smashFx';
import { smashPowerOf, type SmashPower } from '../domain/smashPowers';
import { sfx } from './sfx';
import { EnergyImpactFx } from './energyBallFx';
import { shapeRing, shapeStar } from './shapeTex';
import { cometBlast, cometCrater, dragonBlast, dragonScorch, flicker, zap, iceBlast, lightningBlast, lightningGroundFx, shadowBlast, lightBlast, windBlast, windGroundFx } from './elementImpactFx';

const FB = Phaser.Math.FloatBetween;
const IB = Phaser.Math.Between;
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

/**
 * (09-12-2026, memoria) Las hojas de COLOR de los golpes (ESPECIAL, ULTI, aturdir) ya no se cargan todas en el partido (eran ~40 MB de GPU y en un
 * partido se ven 1 o 2 colores): el preload pide solo las de tus poderes equipados y las demás se piden la primera vez que hacen falta
 * (el rival, un color nuevo). Esa primera vez el efecto cae al dibujo de siempre (aro y estrellas) y las siguientes ya llevan el sprite.
 */
const requestedAt = new Map<string, number>();
/**
 * (18-12-2026, "Texture key already in use: fx-ulti-impact-violet") Las texturas son de TODO el juego, pero cada escena tiene su cargador: si la Tienda o
 * PERSONALIZAR piden una hoja y sales antes de que llegue, la descarga sigue y la termina igual; el partido la pedía otra vez (aún no existía) y el
 * segundo en llegar chocaba con la clave. Aquí se anota cada hoja pedida, de cualquier escena, y no se vuelve a pedir mientras va en camino
 * (IN_FLIGHT_MS; pasado ese tiempo se asume que falló y se puede pedir de nuevo). Quien dibuja ya revisa textures.exists en cada uso.
 */
const inFlight = new Map<string, number>();
const IN_FLIGHT_MS = 20000;
function queueSheet(load: Phaser.Loader.LoaderPlugin, key: string, url: string, frameWidth: number, frameHeight: number): boolean {
  if (load.textureManager.exists(key)) return false;
  const t = inFlight.get(key);
  if (t !== undefined && Date.now() - t < IN_FLIGHT_MS) return false;
  inFlight.set(key, Date.now());
  load.spritesheet(key, url, { frameWidth, frameHeight });
  return true;
}
function lazySheet(scene: Phaser.Scene, key: string, file: string, frame: number): boolean {
  if (scene.textures.exists(key)) return true;
  const last = requestedAt.get(key);
  if (!scene.load || (last !== undefined && scene.time.now - last < 4000)) return false;
  requestedAt.set(key, scene.time.now);
  if (queueSheet(scene.load, key, file, frame, frame) && !scene.load.isLoading()) scene.load.start();
  return false;
}

/**
 * Colores de las explosiones del INFERNO según el poder elegido (fuego, hielo, viento, rayo: domain/infernoPowers.ts).
 * Las mismas formas (lenguas, bocanadas, fragmentos) teñidas con los colores de cada poder.
 */
const BLAST: Record<Exclude<InfernoElement, 'helicopter'>, { flash: number; tongues: number[]; puffs: number[]; wave: number; frags: number[]; ground: number; groundFlash: number }> = {
  // (24-11-2026) ULTI DEFAULT: dorado y blanco
  default: { flash: 0xfffbea, tongues: [0xffb020, 0xffc94a, 0xffe48a, 0xffffff], puffs: [0xffc94a, 0xffe48a, 0xfff6dc], wave: 0xffe48a, frags: [0xffffff, 0xfff1b8, 0xffc94a], ground: 0xffc94a, groundFlash: 0xfffbea },
  fire: { flash: 0xfff6c8, tongues: [0xff2a0a, 0xff6a12, 0xffa21a, 0xffd23a], puffs: [0xff3a0a, 0xff7a1a, 0xffb02a], wave: 0xffa21a, frags: [0xfff2a0, 0xffa31a, 0xff3d1a], ground: 0xff7a1a, groundFlash: 0xfff1a0 },
  // (13-12-2026) APOCALIPSIS: el fuego, más rojo (su impacto propio va en fx/apocalipsisCine.ts)
  apocalipsis: { flash: 0xfff0d0, tongues: [0xc8100a, 0xff2a0a, 0xff6a12, 0xffb02a], puffs: [0x8a0a06, 0xff3a0a, 0xff7a1a], wave: 0xff4a1a, frags: [0xfff2a0, 0xff6a12, 0xc8100a], ground: 0xff3a1a, groundFlash: 0xfff1a0 },
  ice: { flash: 0xeafcff, tongues: [0x2f8cff, 0x4aa8ff, 0x8fdcff, 0xd8f6ff], puffs: [0x2f8cff, 0x6fc4ff, 0xbff0ff], wave: 0x8fdcff, frags: [0xffffff, 0xbff0ff, 0x4aa8ff], ground: 0x6fc4ff, groundFlash: 0xeafcff },
  wind: { flash: 0xf0fff0, tongues: [0x2fbf6a, 0x5fd68a, 0x9cf0b0, 0xe0ffe8], puffs: [0x3fd68a, 0x8ff0b0, 0xd0ffe0], wave: 0x8ff0b0, frags: [0xffffff, 0xb8ff9a, 0x5fd16f], ground: 0x6fe0a0, groundFlash: 0xf0fff0 },
  lightning: { flash: 0xfffbe0, tongues: [0x2f6bff, 0x5aa8ff, 0xfff36b, 0xffffff], puffs: [0x2f6bff, 0x6fb4ff, 0xbfe0ff], wave: 0xfff36b, frags: [0xffffff, 0xfff36b, 0x5aa8ff], ground: 0x5aa8ff, groundFlash: 0xfffbe0 },
  tulip: { flash: 0xfff0f7, tongues: [0xe0457f, 0xff6fae, 0xffb3d6, 0xffe6f2], puffs: [0xff6fae, 0xffa3cf, 0xffd8ea], wave: 0xffb3d6, frags: [0xffffff, 0xffb3d6, 0xff6fae], ground: 0xff8fc4, groundFlash: 0xfff0f7 },
  // (17-11-2026) SOMBRA: lenguas moradas que van de oscuro a lila (con luz aditiva lo negro no se vería)
  shadow: { flash: 0xe2c8ff, tongues: [0x4a1a9e, 0x7a2fd6, 0x9b4dff, 0xd1a8ff], puffs: [0x5a1fb8, 0x8a4de0, 0xb27dff], wave: 0xb27dff, frags: [0xffffff, 0xd1a8ff, 0x7a2fd6], ground: 0x7a2fd6, groundFlash: 0xe2c8ff },
  // (17-11-2026) LUZ: lenguas de oro pálido a blanco
  light: { flash: 0xffffff, tongues: [0xffc94a, 0xffd86b, 0xffe9a0, 0xfffbea], puffs: [0xffd86b, 0xffe9a0, 0xfff8dc], wave: 0xffe48a, frags: [0xffffff, 0xfff1b8, 0xffd86b], ground: 0xffd86b, groundFlash: 0xfffbea },
  // (17-11-2026) ULTRA EFECTO: aire blanco y menta
  ultra: { flash: 0xffffff, tongues: [0x5fe0b8, 0x9cf5d8, 0xc8ffd8, 0xffffff], puffs: [0x9cf5d8, 0xc8ffd8, 0xf4fffa], wave: 0xe0fff0, frags: [0xffffff, 0xe0fff0, 0x9cf5d8], ground: 0x9cf5d8, groundFlash: 0xf4fffa },
  acid: { flash: 0xd6ff9a, tongues: [0x57b81d, 0x7dff2e, 0xb8ff65, 0xd6ff9a], puffs: [0x57b81d, 0x7dff2e, 0x9bff57], wave: 0x7dff2e, frags: [0xd6ff9a, 0x7dff2e, 0x8a3dff], ground: 0x7dff2e, groundFlash: 0xd6ff9a },
  // (17-11-2026) RÁFAGA: amarillo lima y dorado de pelota de tenis
  barrage: { flash: 0xfbffe0, tongues: [0xb8e020, 0xd8ff3a, 0xeaff8a, 0xffffff], puffs: [0xd8ff3a, 0xeaff8a, 0xf8ffd8], wave: 0xeaff8a, frags: [0xffffff, 0xeaff8a, 0xd8ff3a], ground: 0xd8ff3a, groundFlash: 0xfbffe0 },
  // (17-11-2026) BOLA DE ENERGÍA (LEGENDARIA): lenguas de azul intenso a blanco
  energy: { flash: 0xffffff, tongues: [0x1f8cff, 0x5fe8ff, 0xc8f8ff, 0xffffff], puffs: [0x5fe8ff, 0x9fefff, 0xe8fdff], wave: 0xc8f8ff, frags: [0xffffff, 0xc8f8ff, 0x5fe8ff], ground: 0x5fe8ff, groundFlash: 0xf0fdff },
  // (17-11-2026) HURACÁN (LEGENDARIA): lenguas de oro a blanco y viento menta
  hurricane: { flash: 0xffffff, tongues: [0xe0a400, 0xffd23f, 0xfff6b0, 0xe8fff0], puffs: [0xffd23f, 0xfff1a0, 0xe8fff0], wave: 0xfff6b0, frags: [0xffffff, 0xfff1a0, 0x9cf5c8], ground: 0xffd23f, groundFlash: 0xfff6c8 },
};

/** Charco cosmético y burbujeante; no participa en colisiones ni física. */
function acidPuddle(scene: Phaser.Scene, x: number, y: number, k: number) {
  const depth = y + 1;
  // El charco nace como un pegote compacto y se abre en bordes irregulares.
  for (let i = 0; i < 5; i++) {
    const ox = i === 0 ? 0 : (i % 2 ? -1 : 1) * (18 + i * 10) * k;
    const oy = i === 0 ? 0 : (i % 2 ? 2 : -2) * k;
    const w = (i === 0 ? 114 : 42 + (i % 3) * 12) * k;
    const h = (i === 0 ? 28 : 20 + (i % 2) * 6) * k;
    const pool = scene.add.ellipse(x + ox, y + oy, w, h, i === 0 ? 0x398b16 : 0x57b81d, i === 0 ? 0.9 : 0.78).setDepth(depth + i * 0.01);
    pool.setStrokeStyle(1.5 * k, 0xbaff76, 0.78);
    pool.setScale(0.25, 0.5);
    scene.tweens.add({ targets: pool, scaleX: i === 0 ? 1.3 : 1.05, scaleY: 1, duration: 260 + i * 24, delay: i * 25, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: pool, alpha: 0, delay: 625, duration: 190, onComplete: () => pool.destroy() });
  }
  // Reflejo líquido sobre el charco.
  const sheen = scene.add.ellipse(x - 18 * k, y - 5 * k, 46 * k, 5 * k, 0xd6ff9a, 0.65).setDepth(depth + 0.2);
  scene.tweens.add({ targets: sheen, alpha: 0, scaleX: 2.1, delay: 170, duration: 550, onComplete: () => sheen.destroy() });
  for (let i = 0; i < 8; i++) {
    const delay = i * 82;
    const bx = x + Phaser.Math.Between(-45, 45) * k;
    const by = y - 3 * k;
    const r = Phaser.Math.FloatBetween(3, 5.5) * k;
    const b = scene.add.circle(bx, by, r, i === 4 ? 0x8a3dff : 0xd6ff9a, 0.95).setDepth(depth + 1);
    scene.tweens.add({ targets: b, y: by - Phaser.Math.Between(9, 16) * k, scale: 1.6, alpha: 0.4, delay, duration: 130, yoyo: true, onComplete: () => {
      scene.tweens.add({ targets: b, scale: 0.1, alpha: 0, duration: 140, onComplete: () => b.destroy() });
    } });
  }
  const smoke = scene.add.ellipse(x, y - 10 * k, 80 * k, 28 * k, 0x7dff2e, 0.12).setDepth(y - 1);
  scene.tweens.add({ targets: smoke, y: smoke.y - 26 * k, scaleX: 1.8, alpha: 0, duration: 650, onComplete: () => smoke.destroy() });
}

/** Lanzamiento líquido desde el contacto: las gotas suben, se estiran y caen hacia el charco bajo el rival. */
function acidSpillBurst(scene: Phaser.Scene, x: number, y: number, k: number, depth: number) {
  const flash = scene.add.ellipse(x, y, 36 * k, 25 * k, 0xd6ff9a, 0.86).setDepth(depth + 2).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: flash, scaleX: 2.4, scaleY: 1.5, alpha: 0, duration: 150, onComplete: () => flash.destroy() });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.12, 0.12);
    const d = Phaser.Math.FloatBetween(38, 104) * k;
    const arc = Phaser.Math.FloatBetween(22, 58) * k;
    const w = Phaser.Math.FloatBetween(5, 10) * k;
    const h = Phaser.Math.FloatBetween(9, 17) * k;
    const drop = scene.add.ellipse(x, y, w, h, i % 6 === 0 ? 0x8a3dff : i % 3 === 0 ? 0xbaff76 : 0x7dff2e, 0.98)
      .setRotation(a + Math.PI / 2).setDepth(depth + 3);
    scene.tweens.add({
      targets: drop,
      x: x + Math.cos(a) * d * 0.58,
      y: y + Math.sin(a) * d * 0.42 - arc,
      scaleY: 1.35,
      duration: 150 + i % 4 * 18,
      ease: 'Quad.easeOut',
      onComplete: () => scene.tweens.add({
        targets: drop,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d * 0.65 + arc * 0.48,
        scaleX: 0.5,
        scaleY: 0.7,
        alpha: 0,
        duration: 250 + i % 5 * 24,
        ease: 'Cubic.easeIn',
        onComplete: () => drop.destroy(),
      }),
    });
  }
}

/** Bote de la bola: salpicadura rasante que rebota hacia los lados y cae en una marca ancha. */
function acidGroundSplash(scene: Phaser.Scene, x: number, y: number, k: number) {
  const depth = y + 3;
  const ring = scene.add.ellipse(x, y, 28 * k, 8 * k).setStrokeStyle(3 * k, 0xbaff76, 0.95).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: ring, scaleX: 4.3, scaleY: 1.6, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const a = Phaser.Math.FloatBetween(0.16, 0.92);
    const d = Phaser.Math.FloatBetween(42, 112) * k;
    const arc = Phaser.Math.FloatBetween(20, 46) * k;
    const drop = scene.add.ellipse(x, y, Phaser.Math.FloatBetween(5, 9) * k, Phaser.Math.FloatBetween(8, 14) * k, i % 6 === 0 ? 0x8a3dff : 0x7dff2e, 0.98).setRotation(a * side).setDepth(depth + 1);
    scene.tweens.add({ targets: drop, x: x + Math.sin(a) * d * side * 0.55, y: y - arc, scaleY: 1.3, duration: 130, ease: 'Quad.easeOut', onComplete: () => {
      scene.tweens.add({ targets: drop, x: x + Math.sin(a) * d * side, y: y + Phaser.Math.FloatBetween(-2, 12) * k, scaleX: 0.55, scaleY: 0.65, alpha: 0, duration: 230, ease: 'Cubic.easeIn', onComplete: () => drop.destroy() });
    } });
  }
}

/**
 * Hoja del impacto de ATURDIR (assets/fx/aturdir-impact*.webp): 8 cuadros de 320 (4 × 2) sobre negro, sumada como luz (ADD).
 * Fuente: frontend/art/aturdir-impact.png (naranja). Las variantes de color (azul, verde, violeta) las genera tools/build-stun-fx.py.
 * La ULTI (inferno) la dibuja más grande (ultiScale).
 */
const STUN_FX = { frame: 320, frames: 8, fps: 18, scale: 0.9, ultiScale: 1.4 };
const STUN_SHEETS = {
  orange: { key: 'fx-aturdir-impact', file: 'assets/fx/aturdir-impact.webp' },
  blue: { key: 'fx-aturdir-impact-blue', file: 'assets/fx/aturdir-impact-blue.webp' },
  green: { key: 'fx-aturdir-impact-green', file: 'assets/fx/aturdir-impact-green.webp' },
  violet: { key: 'fx-aturdir-impact-violet', file: 'assets/fx/aturdir-impact-violet.webp' },
};
type StunLook = keyof typeof STUN_SHEETS;
/** Color del impacto de aturdir según el poder (SMASH: smashPowerOf(el); ULTI: el). Lo que no está aquí va en naranja. */
const STUN_LOOK: Partial<Record<string, StunLook>> = {
  ice: 'blue', lightning: 'blue', energy: 'blue', kraken: 'blue',
  wind: 'green', ultra: 'green', acid: 'green',
  shadow: 'violet', tulip: 'violet',
};

/**
 * (combo-impact) hoja del golpe del COMBO (assets/fx/combo-impact.webp): 8 cuadros de 384 (4 × 2) sobre negro, sumada como luz (ADD).
 * Fuente: frontend/art/combo-impact.png. La usan los 4 combos (FUERZA, EFECTO, AGILIDAD, PRECISIÓN) de tú, el bot, el aliado y el rival online.
 */
const COMBO_FX = { key: 'fx-combo-impact', file: 'assets/fx/combo-impact.webp', frame: 384, frames: 8, fps: 20, scale: 1.1 };

/** Carga la hoja del combo (MatchScene.preload). Sin ella, el combo no dibuja este impacto. */
export function queueComboImpactFx(load: Phaser.Loader.LoaderPlugin) {
  queueSheet(load, COMBO_FX.key, COMBO_FX.file, COMBO_FX.frame, COMBO_FX.frame);
}

/** Impacto del combo en (x, y) de pantalla; `persp` = project().s (el del rival se ve más chico). */
export function comboImpactFx(scene: Phaser.Scene, x: number, y: number, persp: number, depth: number) {
  if (!scene.textures.exists(COMBO_FX.key)) return;
  const anim = `${COMBO_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(COMBO_FX.key, { start: 0, end: COMBO_FX.frames - 1 }), frameRate: COMBO_FX.fps, repeat: 0 });
  const k = COMBO_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, COMBO_FX.key, 0).setDepth(depth).setScale(k).setAngle(Phaser.Math.Between(0, 359)).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
}

/**
 * (rebote-suelo) hoja del REBOTE de la pelota en el suelo (assets/fx/rebote-suelo.webp): 8 cuadros de 384 x 139 (4 × 2) sobre negro, ADD.
 * Fuente: frontend/art/ball-impact-suelo.png, recortada con tools/build-bounce-fx.py. Solo el suelo (no la pared). El suelo cae al 78 % del alto del cuadro.
 */
const BOUNCE_FX = { key: 'fx-rebote-suelo', file: 'assets/fx/rebote-suelo.webp', w: 384, h: 139, frames: 8, fps: 24, scale: 0.3, groundY: 0.78 };
const ACID_BOUNCE_FX = { key: 'fx-acid-bounce', file: 'assets/fx/acid-bounce.webp', w: 384, h: 192, frames: 8, fps: 24, scale: 0.48, groundY: 0.88 };
const ACID_HIT_FX = { key: 'fx-acid-impact', file: 'assets/fx/acid-impact.webp', frame: 288, frames: 8, fps: 22, scale: 1.25 };
// (12-12-2026, usuario: "no se ve mucho la flor, más grande") la hoja trae COLORES REALES sobre transparente (no es luz sobre negro): se dibuja en
// mezcla NORMAL (en ADD el rosa y el verde se lavaban a blanco sobre la cancha), más grande, con el pie del tallo en el punto del golpe, y la flor
// abierta se queda un momento y se apaga (antes desaparecía al último cuadro, ~0,6 s). WebP (fuente en art/fx/tulip-ulti-impact.png).
const TULIP_ULTI_FX = { key: 'fx-tulip-ulti-impact', file: 'assets/fx/tulip-ulti-impact.webp', frame: 256, frames: 8, fps: 13, scale: 1.9, impactY: 0.86, holdMs: 650, fadeMs: 450 };

function queueAcidHitFx(load: Phaser.Loader.LoaderPlugin) {
  queueSheet(load, ACID_HIT_FX.key, ACID_HIT_FX.file, ACID_HIT_FX.frame, ACID_HIT_FX.frame);
  queueSheet(load, ACID_BOUNCE_FX.key, ACID_BOUNCE_FX.file, ACID_BOUNCE_FX.w, ACID_BOUNCE_FX.h);
}

function queueTulipUltiFx(load: Phaser.Loader.LoaderPlugin) {
  queueSheet(load, TULIP_ULTI_FX.key, TULIP_ULTI_FX.file, TULIP_ULTI_FX.frame, TULIP_ULTI_FX.frame);
}

/** Tulipán que crece y florece sobre el punto de impacto de la ULTI. */
function tulipUltiImpactSprite(scene: Phaser.Scene, x: number, y: number, persp: number, depth: number): boolean {
  if (!lazySheet(scene, TULIP_ULTI_FX.key, TULIP_ULTI_FX.file, TULIP_ULTI_FX.frame)) return false;
  const anim = `${TULIP_ULTI_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(TULIP_ULTI_FX.key, { start: 0, end: TULIP_ULTI_FX.frames - 1 }), frameRate: TULIP_ULTI_FX.fps, repeat: 0 });
  const k = TULIP_ULTI_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, TULIP_ULTI_FX.key, 0).setOrigin(0.5, TULIP_ULTI_FX.impactY).setDepth(depth).setScale(k * 0.85);
  // brillo rosado detrás (ADD) para que resalte sobre cualquier cancha
  const glow = scene.add.circle(x, y - 110 * k, 70 * k, 0xff8fc4, 0.35).setDepth(depth - 0.1).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3);
  scene.tweens.add({ targets: glow, scale: 1.25, duration: 420, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: sp, scale: k, duration: 260, ease: 'Back.easeOut' });
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
    scene.tweens.add({ targets: [sp, glow], alpha: 0, delay: TULIP_ULTI_FX.holdMs, duration: TULIP_ULTI_FX.fadeMs, onComplete: () => { sp.destroy(); glow.destroy(); } });
  });
  sp.play(anim);
  return true;
}

function queueAcidBounceFx(load: Phaser.Loader.LoaderPlugin) {
  queueSheet(load, ACID_BOUNCE_FX.key, ACID_BOUNCE_FX.file, ACID_BOUNCE_FX.w, ACID_BOUNCE_FX.h);
}

export function queueBounceFx(load: Phaser.Loader.LoaderPlugin) {
  queueSheet(load, BOUNCE_FX.key, BOUNCE_FX.file, BOUNCE_FX.w, BOUNCE_FX.h);
  queueAcidBounceFx(load);
}

/** Rebote en (x, y) de pantalla; `persp` = project().s. false si falta la hoja (la escena dibuja el aro de siempre). */
/** `big`: (17-12-2026) multiplica el tamaño (bote del golpe de un COMBO en la cancha rival: el doble) */
export function bounceImpactFx(scene: Phaser.Scene, x: number, y: number, persp: number, depth = 2, big = 1): boolean {
  if (!scene.textures.exists(BOUNCE_FX.key)) return false;
  const anim = `${BOUNCE_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(BOUNCE_FX.key, { start: 0, end: BOUNCE_FX.frames - 1 }), frameRate: BOUNCE_FX.fps, repeat: 0 });
  const k = BOUNCE_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1) * big;
  const sp = scene.add.sprite(x, y, BOUNCE_FX.key, 0).setOrigin(0.5, BOUNCE_FX.groundY).setDepth(depth).setScale(k).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/** Bote de la ULTI ÁCIDA. false para conservar el efecto de respaldo mientras falta la hoja. */
function acidBounceSprite(scene: Phaser.Scene, x: number, y: number, persp: number, depth: number): boolean {
  if (!scene.textures.exists(ACID_BOUNCE_FX.key)) return false;
  const anim = `${ACID_BOUNCE_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(ACID_BOUNCE_FX.key, { start: 0, end: ACID_BOUNCE_FX.frames - 1 }), frameRate: ACID_BOUNCE_FX.fps, repeat: 0 });
  const k = ACID_BOUNCE_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, ACID_BOUNCE_FX.key, 0).setOrigin(0.5, ACID_BOUNCE_FX.groundY).setDepth(depth).setScale(k).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/** Impacto ilustrado de ácido; la escena conserva el derrame procedural si no está cargada la hoja. */
function acidImpactSprite(scene: Phaser.Scene, x: number, y: number, persp: number, depth: number): boolean {
  if (!scene.textures.exists(ACID_HIT_FX.key)) {
    const last = requestedAt.get(ACID_HIT_FX.key);
    if (scene.load && (last === undefined || scene.time.now - last >= 4000)) {
      requestedAt.set(ACID_HIT_FX.key, scene.time.now);
      queueAcidHitFx(scene.load);
      if (!scene.load.isLoading()) scene.load.start();
    }
    return false;
  }
  const anim = `${ACID_HIT_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(ACID_HIT_FX.key, { start: 0, end: ACID_HIT_FX.frames - 1 }), frameRate: ACID_HIT_FX.fps, repeat: 0 });
  const k = ACID_HIT_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, ACID_HIT_FX.key, 0).setDepth(depth).setScale(k).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/**
 * (run-dust) polvo leve de los pies al correr: 8 cuadros de 384 (4 × 2), sin destello ni impacto.
 * `dir` es la dirección horizontal en pantalla: 1 = derecha, -1 = izquierda. El sprite se invierte
 * para que la estela quede detrás y se ancla en el pie contrario al avance.
 */
const RUN_DUST_FX = { key: 'fx-run-dust', file: 'assets/fx/run-dust.webp', frame: 384, frames: 8, fps: 24, scale: 0.34, groundY: 0.88 };

export function queueRunDustFx(load: Phaser.Loader.LoaderPlugin) {
  queueSheet(load, RUN_DUST_FX.key, RUN_DUST_FX.file, RUN_DUST_FX.frame, RUN_DUST_FX.frame);
}

/** Polvo de carrera, colocado en el pie retrasado; devuelve false si la hoja aún no está disponible. */
export function runDustFx(scene: Phaser.Scene, x: number, y: number, persp: number, dir: 1 | -1, depth: number): boolean {
  if (!scene.textures.exists(RUN_DUST_FX.key)) return false;
  const anim = `${RUN_DUST_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(RUN_DUST_FX.key, { start: 0, end: RUN_DUST_FX.frames - 1 }), frameRate: RUN_DUST_FX.fps, repeat: 0 });
  const k = RUN_DUST_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.05);
  const sp = scene.add.sprite(x, y, RUN_DUST_FX.key, 0)
    .setOrigin(0.5, RUN_DUST_FX.groundY)
    .setDepth(depth)
    .setScale(k)
    .setFlipX(dir > 0);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/** Marcas breves de frenada orientadas detrás de los pies. */
export function skidMarksFx(scene: Phaser.Scene, x: number, y: number, persp: number, vx: number, vy: number, depth: number, intensity = 1): void {
  const speed = Math.hypot(vx, vy);
  if (speed < 1) return;
  const k = Phaser.Math.Clamp(persp / 1.45, 0.55, 1.05);
  const len = Phaser.Math.Clamp(22 + speed * 0.035, 24, 46) * k * Phaser.Math.Clamp(intensity, 0.7, 1.25);
  const gap = 7 * k;
  const width = Phaser.Math.Clamp(2.2 * k * intensity, 1.5, 3.5);
  const sx = vx / speed;
  const sy = -vy / speed;
  const g = scene.add.graphics().setPosition(x, y).setRotation(Math.atan2(sy, sx)).setDepth(depth);
  g.lineStyle(width, 0x463b35, 0.58);
  for (const off of [-gap, gap]) {
    g.beginPath();
    g.moveTo(-len * 0.08, off);
    g.lineTo(-len, off * 1.22);
    g.strokePath();
  }
  scene.tweens.add({ targets: g, alpha: 0, scaleX: 1.12, scaleY: 0.86, duration: 360, ease: 'Quad.easeOut', onComplete: () => g.destroy() });
}

/**
 * (defensivo-impact) hoja del impacto del DEFENSIVO (assets/fx/defensivo-impact.webp): 8 cuadros de 384 (4 × 2) sobre negro, ADD. Escudo azul y verde menta.
 * Fuente: frontend/art/defensivo-impact.png. Sale en el golpe del DEFENSIVO (tú, aliado, bot y rival online), nunca en poderes.
 */
const DEF_FX = { key: 'fx-defensivo-impact', file: 'assets/fx/defensivo-impact.webp', frame: 384, frames: 8, fps: 20, scale: 0.9 };

export function queueDefensiveImpactFx(load: Phaser.Loader.LoaderPlugin) {
  queueSheet(load, DEF_FX.key, DEF_FX.file, DEF_FX.frame, DEF_FX.frame);
}

/** Impacto del defensivo en (x, y) de pantalla; `persp` = project().s. false (sin dibujar) si falta la hoja. */
export function defensiveImpactFx(scene: Phaser.Scene, x: number, y: number, persp: number, depth: number): boolean {
  if (!scene.textures.exists(DEF_FX.key)) return false;
  const anim = `${DEF_FX.key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(DEF_FX.key, { start: 0, end: DEF_FX.frames - 1 }), frameRate: DEF_FX.fps, repeat: 0 });
  const k = DEF_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, DEF_FX.key, 0).setDepth(depth).setScale(k).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/**
 * (especial-impact) hoja del golpe con ESPECIAL / ULTI sobre la pelota (assets/fx/especial-impact-<color>.webp): 8 cuadros de 256 (4 × 2) sobre negro, ADD.
 * Fuente: frontend/art/especial-impact.png (dorada). Las variantes de color las genera tools/build-special-fx.py. El color sale del poder (SPECIAL_LOOK).
 * Kraken, dragón, paint, prism y comet siguen con su smashStrikeFx propio.
 */
const SPECIAL_FX = { frame: 256, frames: 8, fps: 24, scale: 1.1 };
const SPECIAL_COLORS = ['gold', 'red', 'blue', 'green', 'violet', 'white'] as const;
type SpecialColor = (typeof SPECIAL_COLORS)[number];
const specialKey = (c: SpecialColor) => `fx-especial-impact-${c}`;
const SPECIAL_LOOK: Partial<Record<string, SpecialColor>> = {
  fire: 'red',
  ice: 'blue', energy: 'blue',
  wind: 'green', ultra: 'green', acid: 'green',
  shadow: 'violet', tulip: 'violet',
  lightning: 'white', helicopter: 'white', default: 'white',
  light: 'gold', hurricane: 'gold', barrage: 'gold',
};

/** Carga las hojas del ESPECIAL: las de los poderes els (el partido) o todas (las demostraciones). */
export function queueSpecialImpactFx(load: Phaser.Loader.LoaderPlugin, els?: readonly string[]) {
  const colors = els ? [...new Set(els.map((e) => SPECIAL_LOOK[e] ?? 'gold'))] : SPECIAL_COLORS;
  for (const c of colors) {
    queueSheet(load, specialKey(c), `assets/fx/especial-impact-${c}.webp`, SPECIAL_FX.frame, SPECIAL_FX.frame);
  }
}

/** Golpe del ESPECIAL en (x, y) de pantalla, del color del poder `el`; `persp` = project().s. false si falta la hoja (la escena dibuja el aro y las estrellas de siempre). */
export function specialImpactFx(scene: Phaser.Scene, el: string | undefined, x: number, y: number, persp: number, depth: number): boolean {
  const color = SPECIAL_LOOK[el ?? 'fire'] ?? 'gold';
  const key = specialKey(color);
  if (!lazySheet(scene, key, `assets/fx/especial-impact-${color}.webp`, SPECIAL_FX.frame)) return false;
  const anim = `${key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: SPECIAL_FX.frames - 1 }), frameRate: SPECIAL_FX.fps, repeat: 0 });
  const k = SPECIAL_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, key, 0).setDepth(depth).setScale(k).setAngle(Phaser.Math.Between(0, 359)).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/**
 * (ulti-impact) hoja del golpe de la ULTI sobre la pelota (assets/fx/ulti-impact-<color>.webp): 8 cuadros de 288 (4 × 2) sobre negro, ADD. Más grande que la del ESPECIAL.
 * Fuente: frontend/art/ulti-impact.png (dorada); las variantes de color las genera tools/build-special-fx.py. El color sale del poder de la ULTI (ULTI_LOOK).
 */
const ULTI_FX = { frame: 288, frames: 8, fps: 22, scale: 1.5 };
const ultiKey = (c: SpecialColor) => `fx-ulti-impact-${c}`;
const ULTI_LOOK: Partial<Record<string, SpecialColor>> = {
  fire: 'red', apocalipsis: 'red', // (15-12-2026, usuario) METEORO: el golpe de la ULTI en rojo
  ice: 'blue', energy: 'blue',
  wind: 'green', ultra: 'green', acid: 'green',
  shadow: 'violet', tulip: 'violet',
  lightning: 'white', helicopter: 'white',
  default: 'gold', light: 'gold', hurricane: 'gold', barrage: 'gold',
};

/** Carga las hojas de la ULTI: las de los poderes els (el partido) o todas (las demostraciones). */
export function queueUltiImpactFx(load: Phaser.Loader.LoaderPlugin, els?: readonly string[]) {
  const colors = els ? [...new Set(els.map((e) => ULTI_LOOK[e] ?? 'gold'))] : SPECIAL_COLORS;
  for (const c of colors) {
    queueSheet(load, ultiKey(c), `assets/fx/ulti-impact-${c}.webp`, ULTI_FX.frame, ULTI_FX.frame);
  }
  if (!els || els.includes('acid')) queueAcidHitFx(load);
  if (!els || els.includes('tulip')) queueTulipUltiFx(load);
}

/** Golpe de la ULTI en (x, y) de pantalla, del color de su poder `el`; `persp` = project().s. false si falta la hoja. */
export function ultiImpactFx(scene: Phaser.Scene, el: string | undefined, x: number, y: number, persp: number, depth: number): boolean {
  const color = ULTI_LOOK[el ?? 'default'] ?? 'gold';
  const key = ultiKey(color);
  if (!lazySheet(scene, key, `assets/fx/ulti-impact-${color}.webp`, ULTI_FX.frame)) return false;
  const anim = `${key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: ULTI_FX.frames - 1 }), frameRate: ULTI_FX.fps, repeat: 0 });
  const k = ULTI_FX.scale * Phaser.Math.Clamp(persp / 1.45, 0.5, 1.1);
  const sp = scene.add.sprite(x, y, key, 0).setDepth(depth).setScale(k * 0.8).setAngle(Phaser.Math.Between(0, 359)).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: sp, scale: k, duration: 160, ease: 'Cubic.easeOut' }); // arranca algo más chico y revienta
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
  return true;
}

/** Carga las hojas (MatchScene.preload). Sin ellas, powerImpactFx dibuja lo de siempre. */
export function queueStunImpactFx(load: Phaser.Loader.LoaderPlugin, els?: readonly string[]) {
  const looks = els ? [...new Set(els.map((e) => STUN_LOOK[e] ?? 'orange'))] : (Object.keys(STUN_SHEETS) as StunLook[]);
  for (const { key, file } of looks.map((l) => STUN_SHEETS[l])) {
    queueSheet(load, key, file, STUN_FX.frame, STUN_FX.frame);
  }
}

function stunImpactFx(scene: Phaser.Scene, look: StunLook, x: number, y: number, s: number, depth: number) {
  const { key, file } = STUN_SHEETS[look];
  if (!lazySheet(scene, key, file, STUN_FX.frame)) return;
  const anim = `${key}-play`;
  if (!scene.anims.exists(anim)) scene.anims.create({ key: anim, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: STUN_FX.frames - 1 }), frameRate: STUN_FX.fps, repeat: 0 });
  const sp = scene.add.sprite(x, y, key, 0).setDepth(depth).setScale(STUN_FX.scale * s).setBlendMode(Phaser.BlendModes.ADD);
  sp.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => sp.destroy());
  sp.play(anim);
}

/** Refuerzo corto del tutorial: una segunda onda y un flash de color hacen que el poder se entienda mejor. */
function tutorialPowerImpactBoost(scene: Phaser.Scene, kind: PowerKind, x: number, y: number, s: number, el: FxElement) {
  if (scene.registry.get('tutorial-power-impact') !== true) return;
  const smash = kind === 'smash';
  const color = smash ? SMASH_LOOK[smashPowerOf(el)].ring : BLAST[el as keyof typeof BLAST]?.wave ?? 0x9fefff;
  const depth = 3810;
  const ring = scene.add.circle(x, y, 26 * s, 0xffffff, 0).setStrokeStyle(smash ? 8 : 10, color, 0.95).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: ring, scale: smash ? 4.8 : 5.8, alpha: 0, duration: smash ? 430 : 560, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  const flash = scene.add.circle(x, y, 34 * s, color, 0.22).setDepth(depth - 1).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: flash, scale: smash ? 2.8 : 3.4, alpha: 0, duration: 180, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
  scene.cameras.main.shake(smash ? 70 : 110, smash ? 0.006 : 0.009);
}

/**
 * Explosión al impactar SMASH / INFERNO DRIVE contra el rival (solo visual, procedural y breve).
 *   SMASH    energía blanca y dorada + líneas de impacto radiales
 *   INFERNO  fuego naranja, rojo y amarillo (o hielo azul, `el`) + núcleo luminoso + onda expansiva
 * Ambas: destello blanco inicial muy breve, expansión rápida, chispas/fragmentos y sacudida moderada.
 * Objetos de vida corta que se destruyen solos (≈ 25 a 70 según el poder: el de FUEGO es el más pesado, el de RAYO el más ligero).
 */
/** (14-12-2026, usuario) METEORO: colores ROJOS del impacto final (el de la BOLA DE ENERGÍA, `EnergyImpactFx`) */
export const APOC_ENERGY_COL = { core: 0xfff0e0, light: 0xffb08a, cyan: 0xff2a14, deep: 0x8a0000 };
const apocImpactPool = new WeakMap<Phaser.Scene, EnergyImpactFx>();
/**
 * (14-12-2026, usuario: "el último golpe como el de la ULTI legendaria de ENERGÍA, pero rojo y más fuerte") el impacto de la última bola de
 * energía (estrella, columna, ondas, grietas, esquirlas y trozos de cancha), en rojo, 1,5 veces, con destello rojo y temblor fuerte. Lo usa el
 * golpe final del METEORO al llegar (powerImpactFx: tú, el bot no la usa, el rival online) y EN ACCIÓN (fx/powerDemo.ts).
 */
export function apocalypseFinalImpact(scene: Phaser.Scene, x: number, y: number, feetY: number, k: number) {
  let fx = apocImpactPool.get(scene);
  if (!fx) {
    // (14-12-2026, usuario) la explosión final va POR ENCIMA de la bola de energía roja (esta se dibuja en 9010 + su profundidad: InfernoFx APOC_COVER_DEPTH)
    fx = new EnergyImpactFx(scene, 12000);
    apocImpactPool.set(scene, fx);
  }
  fx.play(x, y, feetY, k, { col: APOC_ENERGY_COL, boost: 1.5 });
  scene.cameras.main.flash(200, 255, 70, 40);
  scene.cameras.main.shake(520, 0.04);
}

/**
 * (14-12-2026, usuario: "sigo viendo el sprite de la ULTI de fuego en el último golpe") METEORO: el CONTACTO del golpe final, sin la hoja de la
 * ULTI de fuego: destello y aros de energía ROJA con púas, del color de su bola (APOC_ENERGY_COL). Partido y EN ACCIÓN.
 */
/**
 * (14-12-2026, usuario) METEORO, antes del golpe final: un ARO rojo que viene de afuera y se cierra sobre la pelota; `u` 0..1 (1 = justo al
 * golpear, ya está en la pelota). Se dibuja en `g` (lo limpia); `s` = escala de perspectiva
 */
export function drawApocClosingRing(g: Phaser.GameObjects.Graphics, x: number, y: number, s: number, u: number) {
  g.clear();
  if (u <= 0 || u >= 1) return void g.setVisible(false);
  g.setVisible(true);
  const C = APOC_ENERGY_COL;
  const e = u * u;
  const r = (170 - 154 * e) * s;
  const a = Math.min(1, u * 4);
  g.lineStyle(14 * s, C.cyan, 0.3 * a).strokeCircle(x, y, r);
  g.lineStyle(6 * s, C.cyan, 0.9 * a).strokeCircle(x, y, r);
  g.lineStyle(2.2 * s, C.core, a).strokeCircle(x, y, r);
  // 4 destellos que giran sobre el aro
  for (let i = 0; i < 4; i++) {
    const ang = u * 6 + (i * Math.PI) / 2;
    g.fillStyle(C.light, a).fillCircle(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 4.5 * s);
  }
}

export function apocalypseContactFx(scene: Phaser.Scene, x: number, y: number, k: number) {
  const C = APOC_ENERGY_COL;
  const s = Math.max(0.7, k);
  const ADD = Phaser.BlendModes.ADD;
  const D = 3800;
  const glow = scene.add.circle(x, y, 40 * s, C.cyan, 0.7).setBlendMode(ADD).setDepth(D);
  scene.tweens.add({ targets: glow, scale: 3.4, alpha: 0, duration: 340, ease: 'Cubic.easeOut', onComplete: () => glow.destroy() });
  const core = scene.add.circle(x, y, 22 * s, C.core, 1).setBlendMode(ADD).setDepth(D + 0.1);
  scene.tweens.add({ targets: core, scale: 2.2, alpha: 0, duration: 220, ease: 'Quad.easeOut', onComplete: () => core.destroy() });
  for (const [r0, w, col, kk, ms] of [[18, 7, C.light, 5, 380], [24, 4, C.cyan, 7, 480]] as const) {
    const ring = scene.add.circle(x, y, r0 * s, 0xffffff, 0).setStrokeStyle(w * s, col, 1).setBlendMode(ADD).setDepth(D + 0.2);
    scene.tweens.add({ targets: ring, scale: kk, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }
  const star = scene.add.star(x, y, 8, 10 * s, 70 * s, C.light, 0.95).setBlendMode(ADD).setDepth(D + 0.15);
  scene.tweens.add({ targets: star, scale: 2.4, angle: 30, alpha: 0, duration: 260, ease: 'Cubic.easeOut', onComplete: () => star.destroy() });
  scene.cameras.main.shake(260, 0.02);
}

export function powerImpactFx(scene: Phaser.Scene, kind: PowerKind, x: number, y: number, k: number, el: FxElement = 'fire', feetY?: number) {
  // ULTI de FUEGO que impacta a quien la recibe (el bot, tú o el rival online): su sonido propio
  // (el pelotazo le llega al personaje y la raqueta sale volando; el golpe de la bola suena aparte, en infernoSound.impact)
  if (kind === 'inferno') sfx(scene, el === 'fire' || el === 'apocalipsis' ? 'impacto-ulti-fuego' : el === 'lightning' || el === 'helicopter' ? 'impacto-ulti-rayo' : el === 'ice' ? 'impacto-ulti-hielo' : 'ball-recibir-ulti-ataque');
  // el personaje queda ATURDIDO (SMASH o ULTI): sonido de stun, un instante después del golpe para que no se pisen
  scene.time.delayedCall(180, () => sfx(scene, 'stun'));
  const D = 3800; // por encima de personajes y pelota
  const s = Math.max(0.7, k);
  tutorialPowerImpactBoost(scene, kind, x, y, s, el);
  const sp = kind === 'smash' ? smashPowerOf(el) : null;
  if (sp === 'pixel') sfx(scene, 'hit-pixel'); // (10-12-2026, usuario) ESPECIAL PIXEL: su golpe de 8 bits al alcanzar al rival (con el K.O.)
  // (aturdir-impact) estallido con estrellas al quedar aturdido, en todos los poderes; teñido por elemento y más grande en la ULTI
  stunImpactFx(scene, STUN_LOOK[sp ?? el] ?? 'orange', x, y, kind === 'inferno' ? s * STUN_FX.ultiScale : s, D + 3);
  if (kind === 'inferno' && el === 'apocalipsis') apocalypseFinalImpact(scene, x, y, feetY ?? y + 40 * s, s); // (14-12-2026, usuario) METEORO: el impacto de ENERGÍA, rojo y más fuerte
  const sh = POWER_IMPACT.shake[kind];
  if (kind === 'inferno' && el === 'fire' && smashPlayerImpactFx(scene, 'dragon', x, y, s * 2, D)) {
    const ring = shapeRing(scene, x, y, 28 * s, 5 * s, BLAST.fire.wave)
      .setDepth(D - 1).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: ring, scale: ring.scale * 4.5, alpha: 0, duration: 260, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    sparks(scene, x, y, s * 1.3, BLAST.fire.frags, 8, D);
    scene.cameras.main.shake(sh.ms, sh.intensity);
    return;
  }
  if (sp && smashPlayerImpactFx(scene, sp, x, y, s, D)) {
    if (sp === 'prism') prismImpactGlint(scene, x, y, s, D - 1);
    scene.cameras.main.shake(sh.ms, sh.intensity);
    return;
  }
  const ADD = Phaser.BlendModes.ADD;
  const fade = (o: Phaser.GameObjects.GameObject & { setScale(v: number): unknown }, props: Phaser.Types.Tweens.TweenBuilderConfig | object, ms: number, delay = 0) =>
    scene.tweens.add({ targets: o, ...props, delay, duration: ms, onComplete: () => o.destroy() });

  // (14-11-2026) ESPECIAL de HIELO / VIENTO / RAYO: impacto PROPIO de su elemento (cristales que brotan y se quiebran /
  // torbellino con hojas / descarga eléctrica), más chico que el de la ULTI. El de fuego sigue con su estallido de siempre.
  if (sp === 'ice') iceBlast(scene, x, y, s * 0.85, D);
  else if (sp === 'wind') windBlast(scene, x, y, s * 0.75, D);
  else if (sp === 'lightning') lightningBlast(scene, x, y, s * 0.75, D);
  else if (sp === 'shadow') shadowBlast(scene, x, y, s * 0.85, D);
  else if (sp === 'light') lightBlast(scene, x, y, s * 0.85, D);
  else if (sp === 'comet') cometBlast(scene, x, y, s * 0.95, D); // (17-11-2026) ÉPICA: algo más grande que los especiales (×0,85)
  else if (sp === 'dragon') dragonBlast(scene, x, y, s * 1.05, D); // (18-11-2026) LEGENDARIA: el más grande de los ESPECIALES
  else if (kind === 'smash') {

    // colores según el poder del SMASH (el: fuego = blanco y dorado de siempre; hielo = blanco azulado + cristales)
    const B = SMASH_LOOK[smashPowerOf(el)].blast;
    // destello blanco inicial (muy breve)
    const flash = scene.add.circle(x, y, 46 * s, B.flash, 0.95).setDepth(D + 2).setBlendMode(ADD);
    fade(flash, { scale: 2.2, alpha: 0, ease: 'Quad.easeOut' }, 110);
    // núcleo de energía blanca/dorada que se expande
    const core = scene.add.circle(x, y, 30 * s, B.core, 0.9).setDepth(D + 1).setBlendMode(ADD);
    fade(core, { scale: 3.4, alpha: 0, ease: 'Cubic.easeOut' }, 300);
    const ring = scene.add.circle(x, y, 26 * s, 0xffffff, 0).setStrokeStyle(6, B.ring, 1).setDepth(D + 1).setBlendMode(ADD);
    fade(ring, { scale: 5, alpha: 0, ease: 'Cubic.easeOut' }, 360);
    // líneas de impacto radiales (manga)
    const lines = scene.add.graphics({ x, y }).setDepth(D).setBlendMode(ADD);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.12, 0.12);
      const r0 = 34 * s;
      const r1 = Phaser.Math.FloatBetween(110, 170) * s;
      lines.lineStyle(i % 2 ? 6 : 3, i % 3 ? B.lines[0] : B.lines[1], 0.95).lineBetween(Math.cos(a) * r0, Math.sin(a) * r0 * 0.8, Math.cos(a) * r1, Math.sin(a) * r1 * 0.8);
    }
    lines.setScale(0.6);
    fade(lines, { scale: 1.25, alpha: 0, ease: 'Quad.easeOut' }, 280);
    sparks(scene, x, y, s, B.sparks, 14, D);
    // fuego: estallido de llamas y brasas, a la mitad del tamaño del de la ULTI (la ULTI sigue siendo la más espectacular)
    if (sp === 'fire') infernoBlast(scene, x, y, s * 0.5, D, 'fire');
    // hielo: esquirlas de cristal que salen disparadas y se apagan
    if (B.shards) {
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Phaser.Math.FloatBetween(70, 160) * s;
        const sh = scene.add.star(x, y, 4, 3 * s, Phaser.Math.FloatBetween(9, 16) * s, Phaser.Utils.Array.GetRandom(B.shards), 0.95).setDepth(D + 1).setBlendMode(ADD);
        scene.tweens.add({ targets: sh, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.8 + 18 * s, angle: Phaser.Math.Between(-220, 220), scale: 0.25, alpha: 0, duration: Phaser.Math.Between(300, 480), ease: 'Cubic.easeOut', onComplete: () => sh.destroy() });
      }
    }
  } else if (el === 'helicopter') {
    lightningGroundFx(scene, x, feetY ?? y, s, true);
  } else if (el === 'lightning') {
    lightningBlast(scene, x, y, s, D);
  } else if (el === 'wind') {
    windBlast(scene, x, y, s, D);
  } else if (el === 'acid') {
    if (!acidImpactSprite(scene, x, y, s, D + 4)) acidSpillBurst(scene, x, y, s, D);
    // El rival puede cortar el vuelo antes de que la pelota llegue al suelo. En ese caso
    // mostramos el bote líquido en el punto de contacto; solo es visual, no cambia la trayectoria.
    const spillY = feetY ?? y;
    if (!acidBounceSprite(scene, x, spillY, s * 1.25, D + 2)) acidGroundSplash(scene, x, spillY, s * 1.25);
    acidPuddle(scene, x, spillY, s * 1.25);
  } else if (el === 'tulip') {
    // La flor nace exactamente donde golpea la pelota y queda por encima del resto del impacto.
    if (!tulipUltiImpactSprite(scene, x, y, s, D + 30)) ultiElementImpact(scene, 'tulip', x, y, s, D);
  } else if (el === 'ultra') {
    // (17-11-2026) ULTRA EFECTO: el estallido de la ULTI en blanco y menta + un ventilador de aire gigante que se abre girando
    infernoBlast(scene, x, y, s, D, 'ultra');
    fanBurst(scene, x, y, s * 1.4, D + 2);
  } else if (el === 'hurricane') {
    // (17-11-2026) HURACÁN: el torbellino del VIENTO (más grande) y el estallido de la ULTI en oro
    windBlast(scene, x, y, s * 1.3, D + 1);
    infernoBlast(scene, x, y, s * 1.2, D, 'hurricane');
  } else if (el === 'energy') {
    // (17-11-2026) BOLA DE ENERGÍA: el estallido de la ULTI en blanco y celeste, MÁS GRANDE, con la descarga eléctrica del rayo
    infernoBlast(scene, x, y, s * 1.35, D, 'energy');
    lightningBlast(scene, x, y, s, D + 1);
  } else if (el === 'barrage') {
    // (17-11-2026) RÁFAGA: las pelotas llegan una tras otra ("ta-ta-ta-ta") y, cuando llega la última, el estallido de la ULTI
    // en lima (más chico) mientras varias pelotas salen rebotando
    const last = barrageSlam(scene, x, y, s * 1.2, D + 2);
    scene.time.delayedCall(last, () => infernoBlast(scene, x, y, s * 0.75, D, 'barrage'));
  } else {
    ultiElementImpact(scene, el as InfernoElement, x, y, s, D);
  }

  // ESPECIAL: lo que queda en el suelo y en el cuerpo del golpeado después del estallido (cada poder el suyo)
  if (sp) smashAftermath(scene, sp, x, y, s, D, feetY);
  // (17-11-2026) ULTI: lo MISMO que deja el ESPECIAL de ese elemento, pero más grande y que dura más (la ULTI tiene que verse mejor)
  else if (kind === 'inferno' && ULTI_AFTER.has(el)) smashAftermath(scene, el, x, y, s * 1.25, D, feetY, true);

  scene.cameras.main.shake(sh.ms, sh.intensity);
}

/** Un destello abierto que acompaña la rotura del cristal sin tapar al jugador. */
function prismImpactGlint(scene: Phaser.Scene, x: number, y: number, scale: number, depth: number) {
  const glint = scene.add.graphics({ x, y }).setDepth(depth)
    .setBlendMode(Phaser.BlendModes.ADD).setScale(scale * 0.55);
  glint.lineStyle(4, 0x70e9ff, 0.9).beginPath();
  glint.moveTo(-12, -40).lineTo(-52, -14).lineTo(-52, 12).lineTo(-14, 39).strokePath();
  glint.lineStyle(4, 0xe4afff, 0.9).beginPath();
  glint.moveTo(12, -40).lineTo(52, -14).lineTo(52, 12).lineTo(14, 39).strokePath();
  scene.tweens.add({
    targets: glint, scale: scale * 1.7, alpha: 0, duration: 220,
    ease: 'Cubic.easeOut', onComplete: () => glint.destroy(),
  });
}

/** Colores [principal, claro, destello de pantalla RGB o null] del golpe del ESPECIAL de cada poder. */
const AFTER: Record<SmashPower | 'tulip', { main: number; light: number; flash: [number, number, number] | null }> = {
  default: { main: 0xcfdcf5, light: 0xffffff, flash: [240, 245, 255] }, // (24-11-2026) DEFAULT (ESPECIAL plateado; la ULTI usa su estallido dorado)
  fire: { main: 0xff6a12, light: 0xffd23a, flash: [255, 170, 80] },
  ice: { main: 0x4aa8ff, light: 0xeafcff, flash: [190, 230, 255] },
  wind: { main: 0x3fd68a, light: 0xf0fff4, flash: [200, 255, 220] },
  lightning: { main: 0x2f6bff, light: 0xfff36b, flash: null }, // lightningBlast ya da su destello
  shadow: { main: 0x7a2fd6, light: 0xd0a8ff, flash: [150, 90, 230] },
  light: { main: 0xffd86a, light: 0xffffff, flash: [255, 250, 225] },
  tulip: { main: 0xff6fae, light: 0xffe6f2, flash: [255, 205, 228] }, // (17-11-2026) solo la ULTI de TULIPÁN
  comet: { main: 0x4f8dff, light: 0xcfe2ff, flash: null }, // (17-11-2026) COMETA: cometBlast ya da su destello
  prism: { main: 0xac6cff, light: 0xbbeaff, flash: null },
  paint: { main: 0xff3e9b, light: 0xffe05d, flash: null },
  dragon: { main: 0xff3b1e, light: 0xffd23f, flash: null }, // (18-11-2026) DRAGÓN: dragonBlast ya da su destello
  kraken: { main: 0x16cbea, light: 0xc4ffff, flash: [100, 215, 255] },
  lava: { main: 0xff5a1a, light: 0xfff06a, flash: [255, 140, 60] }, // (09-12-2026) LAVA
  pixel: { main: 0xff3bd0, light: 0xffe14a, flash: [255, 120, 220] }, // (10-12-2026) PIXEL
  girasol: { main: 0xf5bd28, light: 0xfff1a0, flash: [255, 230, 145] },
};

/** Elementos de la ULTI que dejan también la huella del ESPECIAL (suelo y cuerpo). Ultra efecto, ráfaga y energía tienen la suya propia. */
const ULTI_AFTER = new Set<string>(['fire', 'ice', 'wind', 'lightning', 'shadow', 'light', 'tulip']);

/**
 * (17-11-2026) Impacto de la ULTI de HIELO / SOMBRA / LUZ: el del ESPECIAL de ese elemento (cristales y copos / tentáculos de sombra /
 * haces de luz), MÁS GRANDE (×1,25 frente al ×0,85 del ESPECIAL), más el estallido de la propia bola en su color: se reconoce el elemento
 * y se nota que la ULTI es mucho más. Fuego y tulipán siguen con su estallido de llamas (el del fuego ya era el de la ULTI).
 */
function ultiElementImpact(scene: Phaser.Scene, el: InfernoElement, x: number, y: number, s: number, D: number) {
  if (el === 'ice') iceBlast(scene, x, y, s * 1.25, D);
  else if (el === 'shadow') shadowBlast(scene, x, y, s * 1.25, D);
  else if (el === 'light') lightBlast(scene, x, y, s * 1.25, D);
  else return infernoBlast(scene, x, y, s, D, el);
  scene.time.delayedCall(40, () => infernoBlast(scene, x, y, s * 0.6, D, el));
}

/**
 * (12-11-2026) REFUERZO del impacto del ESPECIAL (todos los poderes): destello de pantalla del color del poder, onda de choque
 * pegada al suelo bajo el golpeado, resplandor que se queda un momento sobre su cuerpo (se nota que está tocado) y una marca propia
 * en el suelo: quemadura (fuego), escarcha con grietas (hielo), remolino de polvo (viento), charco negro (sombra), mancha de
 * luz (luz), arcos a ras de suelo (rayo). Más chico que el de la ULTI. x, y = centro del cuerpo; el suelo se estima debajo.
 * Va dentro de powerImpactFx: lo ven igual el usuario, el bot y el rival online.
 */
function smashAftermath(scene: Phaser.Scene, sp: string, x: number, y: number, s: number, D: number, feetY?: number, big = false) {
  const C = AFTER[sp as keyof typeof AFTER] as (typeof AFTER)[keyof typeof AFTER] | undefined;
  if (!C) return;
  const ADD = Phaser.BlendModes.ADD;
  const gy = feetY ?? y + 52 * s; // pies (los de verdad si se pasan; si no, aproximados)
  const T = big ? 1.5 : 1; // la ULTI deja su huella más tiempo
  const kill = (o: Phaser.GameObjects.GameObject) => () => o.destroy();
  if (C.flash) scene.cameras.main.flash(90, C.flash[0], C.flash[1], C.flash[2]);
  // onda de choque pegada al suelo: dos aros aplastados que corren hacia fuera
  for (let i = 0; i < 2; i++) {
    const w = scene.add.ellipse(x, gy, 80 * s, 24 * s).setStrokeStyle((6 - i * 2) * s, i ? C.light : C.main, 0.95).setDepth(gy - 1).setBlendMode(ADD);
    scene.tweens.add({ targets: w, scaleX: 4.2 + i * 1.2, scaleY: 3.2 + i, alpha: 0, delay: i * 70, duration: 420, ease: 'Cubic.easeOut', onComplete: kill(w) });
  }
  // resplandor sobre el cuerpo: se queda ~0,7 s y se apaga (late una vez)
  const glow = scene.textures.exists('fx-inferno-glow')
    ? scene.add.image(x, y, 'fx-inferno-glow').setTint(C.main).setDisplaySize(130 * s, 170 * s)
    : scene.add.ellipse(x, y, 90 * s, 120 * s, C.main, 0.6);
  glow.setDepth(D - 1).setBlendMode(sp === 'shadow' ? Phaser.BlendModes.NORMAL : ADD).setAlpha(0.85);
  scene.tweens.add({ targets: glow, alpha: 0, scale: glow.scale * (big ? 1.6 : 1.35), delay: 120, duration: 650 * T, ease: 'Sine.easeOut', onComplete: kill(glow) });
  // ULTI: una tercera onda de choque, más tarde y más grande (eco del golpe)
  if (big) {
    const echo = scene.add.ellipse(x, gy, 80 * s, 24 * s).setStrokeStyle(4 * s, C.light, 0.85).setDepth(gy - 1).setBlendMode(ADD);
    scene.tweens.add({ targets: echo, scaleX: 7, scaleY: 4.6, alpha: 0, delay: 160, duration: 560, ease: 'Cubic.easeOut', onComplete: kill(echo) });
  }

  // marca propia en el suelo
  const mark = (w: number, h: number, col: number, a: number, hold: number, fade: number) => {
    const m = scene.add.ellipse(x, gy, w * s, h * s, col, a).setDepth(gy - 2).setScale(0.3);
    scene.tweens.add({ targets: m, scale: 1, duration: 140, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: m, alpha: 0, delay: hold * T, duration: fade * T, onComplete: kill(m) });
    return m;
  };
  if (sp === 'fire') {
    mark(150, 44, 0x1a0a04, 0.55, 700, 600);
    for (let i = 0; i < 8; i++) {
      const e = scene.add.circle(x + FB(-30, 30) * s, gy + FB(-6, 6) * s, FB(2, 4) * s, pick([0xfff1a0, 0xffa21a, 0xff5a12]), 1).setDepth(D).setBlendMode(ADD);
      scene.tweens.add({ targets: e, y: e.y - FB(60, 140) * s, x: e.x + FB(-30, 30) * s, alpha: 0, duration: IB(500, 900), ease: 'Quad.easeOut', onComplete: kill(e) });
    }
  } else if (sp === 'ice') {
    mark(170, 50, 0xbfe9ff, 0.5, 900, 700);
    const g = scene.add.graphics({ x, y: gy }).setDepth(gy - 1.5);
    g.lineStyle(Math.max(1.5, 2.2 * s), 0xffffff, 0.9);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + FB(-0.2, 0.2);
      const L = FB(50, 90) * s;
      g.beginPath().moveTo(0, 0).lineTo(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.17 + FB(-3, 3)).lineTo(Math.cos(a) * L, Math.sin(a) * L * 0.34).strokePath();
    }
    scene.tweens.add({ targets: g, alpha: 0, delay: 800 * T, duration: 700 * T, onComplete: kill(g) });
  } else if (sp === 'wind') {
    mark(160, 44, 0xd8f0d8, 0.45, 450, 600); // (17-11-2026) antes 0,35 y 250 ms: casi no se veía
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 ? 1 : -1;
      const l = scene.add.rectangle(x, y + FB(-40, 40) * s, FB(40, 80) * s, 2.4 * s, pick([0xffffff, 0xcfffdc, 0x9cf0b0]), 0.9).setDepth(D).setBlendMode(ADD);
      scene.tweens.add({ targets: l, x: x + dir * FB(110, 190) * s, alpha: 0, scaleX: 1.8, delay: IB(0, 80), duration: IB(260, 380), ease: 'Cubic.easeOut', onComplete: kill(l) });
    }
  } else if (sp === 'shadow') {
    const pool = mark(170, 52, 0x08040c, 0.6, 900, 700);
    pool.setStrokeStyle(3 * s, 0x9b4dff, 0.8);
    for (let i = 0; i < 6; i++) {
      const w = scene.add.circle(x + FB(-30, 30) * s, gy, FB(3, 6) * s, pick([0xb57aff, 0xd0a8ff]), 0.9).setDepth(D).setBlendMode(ADD);
      scene.tweens.add({ targets: w, y: w.y - FB(50, 120) * s, alpha: 0, duration: IB(500, 850), ease: 'Quad.easeOut', onComplete: kill(w) });
    }
  } else if (sp === 'tulip') {
    mark(170, 50, 0xffc2dd, 0.4, 500, 700);
    for (let i = 0; i < 9; i++) {
      const pt = scene.add.ellipse(x + FB(-35, 35) * s, gy, FB(7, 11) * s, FB(4, 6) * s, pick([0xff6fae, 0xffb3d6, 0xffe6f2]), 0.95).setDepth(D).setRotation(FB(-1, 1));
      scene.tweens.add({ targets: pt, y: pt.y - FB(60, 130) * s, x: pt.x + FB(-40, 40) * s, rotation: pt.rotation + FB(-3, 3), alpha: 0, duration: IB(600, 1000), ease: 'Quad.easeOut', onComplete: kill(pt) });
    }
  } else if (sp === 'comet') {
    cometCrater(scene, x, gy, s, T); // (17-11-2026) cráter con estrellas
  } else if (sp === 'dragon') {
    dragonScorch(scene, x, gy, s, T); // (18-11-2026) cancha quemada con lenguas de fuego
  } else if (sp === 'light') {
    mark(170, 50, 0xfff0b0, 0.5, 550, 700).setBlendMode(ADD); // (17-11-2026) se queda un poco más (antes 300 ms)
  } else if (sp === 'lightning') {
    // (17-11-2026) marca chamuscada con grietas que brillan: la misma idea que la de la ULTI (lightningGroundFx) pero mucho más chica y corta
    mark(115, 33, 0x0a0f1c, 0.5, 450, 500);
    const cracks = scene.add.graphics().setDepth(gy - 1.5).setBlendMode(ADD);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + FB(-0.4, 0.4);
      const L = FB(28, 50) * s;
      zap(cracks, x, gy, x + Math.cos(a) * L, gy + Math.sin(a) * L * 0.3, 4 * s, 1.2 * s, 0, 0.8);
    }
    scene.tweens.add({ targets: cracks, alpha: 0, delay: 250 * T, duration: 500 * T, ease: 'Quad.easeIn', onComplete: kill(cracks) });
    const g = scene.add.graphics().setDepth(gy - 1).setBlendMode(ADD);
    flicker(scene, g, 380, 55, (p) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + FB(-0.3, 0.3);
        const L = FB(50, 100) * s * Math.min(1, p * 2.4 + 0.3);
        zap(g, x, gy, x + Math.cos(a) * L, gy + Math.sin(a) * L * 0.32, 8 * s, 2 * s, 0, 1 - p * 0.8);
      }
    });
  }
}

/**
 * Explosión de fuego de INFERNO DRIVE (descarga violenta, no un disco plano):
 *   0–60 ms     destello blanco-amarillo intenso en el contacto
 *   60–180 ms   estallido de llamas irregulares (naranja, rojo, amarillo) que se abre rápido + la propia
 *               bola de fuego animada que revienta + onda expansiva
 *   180–350 ms  fragmentos de fuego y chispas que se dispersan y se apagan
 * Usa las texturas de fuego ya creadas (resplandor, lengua de fuego y la hoja de la bola); si no están,
 * círculos de respaldo.
 */
function infernoBlast(scene: Phaser.Scene, x: number, y: number, s0: number, D: number, el: InfernoElement) {
  const s = s0 * 1.45; // grande: se lee bien aunque el rival esté al fondo de la cancha
  const ADD = Phaser.BlendModes.ADD;
  const has = (k: string) => scene.textures.exists(k);
  const kill = (o: Phaser.GameObjects.GameObject) => () => o.destroy();
  const C = BLAST[el === 'helicopter' ? 'lightning' : el];
  // 0–60: destello blanco-amarillo (blanco-azulado con hielo)
  const flash = has('fx-inferno-glow')
    ? scene.add.image(x, y, 'fx-inferno-glow').setTint(C.flash).setDisplaySize(150 * s, 150 * s)
    : scene.add.circle(x, y, 70 * s, C.flash, 1);
  flash.setDepth(D + 3).setBlendMode(ADD);
  scene.tweens.add({ targets: flash, scale: flash.scale * 1.6, alpha: 0, duration: 60, ease: 'Quad.easeOut', onComplete: kill(flash) });

  // 60–180: la bola (de fuego o de hielo) revienta (frame animado agrandándose) + llamas irregulares hacia fuera
  // (17-11-2026) ULTRA EFECTO no tiene hoja: sin bola que revienta (su ventilador lo pone fanBurst)
  const own = ballArtOf(el);
  const art = !own ? undefined : has(own.key) ? own : BALL_ART.fire;
  if (art && has(art.key)) {
    const [bw, bh] = ballDims(art, 90 * s);
    const ball = scene.add.sprite(x, y, art.key, art.seq?.[0] ?? 0).setDisplaySize(bw, bh).setDepth(D + 1).setBlendMode(ADD);
    if (scene.anims.exists(art.anim)) ball.play(art.anim);
    scene.tweens.add({ targets: ball, scale: ball.scale * 3.2, alpha: 0, delay: 20, duration: 240, ease: 'Cubic.easeOut', onComplete: kill(ball) });
  }
  const tongues = has('fx-inferno-tongue');
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.18, 0.18);
    const len = Phaser.Math.FloatBetween(90, 160) * s;
    const col = Phaser.Utils.Array.GetRandom(C.tongues);
    const f = tongues
      ? scene.add.image(x, y, 'fx-inferno-tongue').setOrigin(0.5, 0.95).setRotation(a + Math.PI / 2).setTint(col).setDisplaySize(36 * s, 30 * s)
      : scene.add.circle(x, y, 12 * s, col, 1);
    f.setDepth(D + 2).setBlendMode(ADD).setAlpha(0);
    const sy = (f.scaleY * len) / (30 * s);
    scene.tweens.add({ targets: f, alpha: { from: 1, to: 1 }, scaleY: sy, delay: 50, duration: 120, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: f, alpha: 0, x: x + Math.cos(a) * len * 0.35, y: y + Math.sin(a) * len * 0.3, delay: 170, duration: 180, ease: 'Quad.easeIn', onComplete: kill(f) });
  }
  // nube de fuego irregular (varias bocanadas que se abren a la vez)
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Phaser.Math.FloatBetween(10, 34) * s;
    const p = has('fx-inferno-glow')
      ? scene.add.image(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 'fx-inferno-glow').setTint(Phaser.Utils.Array.GetRandom(C.puffs)).setDisplaySize(70 * s, 70 * s)
      : scene.add.circle(x, y, 30 * s, C.puffs[1], 0.9);
    p.setDepth(D + 1).setBlendMode(ADD).setAlpha(0);
    scene.tweens.add({ targets: p, alpha: { from: 0.95, to: 0 }, scale: p.scale * Phaser.Math.FloatBetween(2.2, 3.2), x: x + Math.cos(a) * r * 3, y: y + Math.sin(a) * r * 2.4, delay: 55, duration: 260, ease: 'Cubic.easeOut', onComplete: kill(p) });
  }
  // onda expansiva
  const wave = scene.add.circle(x, y, 26 * s, 0xffffff, 0).setStrokeStyle(7, C.wave, 1).setDepth(D).setBlendMode(ADD);
  scene.tweens.add({ targets: wave, scale: 6.5, alpha: 0, delay: 60, duration: 300, ease: 'Cubic.easeOut', onComplete: kill(wave) });

  // 180–350: fragmentos de fuego y chispas
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Phaser.Math.FloatBetween(110, 220) * s;
    const frag = scene.add.star(x, y, Phaser.Math.Between(3, 5), 2 * s, Phaser.Math.FloatBetween(5, 9) * s, Phaser.Utils.Array.GetRandom(C.frags)).setDepth(D + 2).setBlendMode(ADD).setAlpha(0);
    scene.tweens.add({ targets: frag, alpha: { from: 1, to: 0 }, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, angle: 300, scale: 0.3, delay: Phaser.Math.Between(120, 180), duration: Phaser.Math.Between(170, 230), ease: 'Cubic.easeOut', onComplete: kill(frag) });
  }
}

/**
 * INFERNO DRIVE: explosión de fuego en el PRIMER bote (punto exacto del suelo). Solo visual, ~400 ms
 * (+ sacudida fuerte, columna de fuego, onda a ras de suelo, marca quemada ~1,6 s, trozos de cancha y brasas):
 *   contacto     destello naranja/amarillo intenso
 *   enseguida    llamas irregulares que se abren a ras de suelo (aplastadas por la perspectiva)
 *   a los lados  chispas ardientes
 *   suelo        resplandor cálido que se apaga
 * Sin círculos planos ni anillos: todo con texturas de fuego suaves (las de InfernoFx) y lenguas de fuego.
 */
export function infernoGroundFx(scene: Phaser.Scene, x: number, y: number, k: number, el: InfernoElement = 'fire') {
  if (el === 'fire' && smashBounceImpactFx(scene, 'dragon', x, y, k, y + 3)) return;
  // RAYO y VIENTO tienen su propio impacto (descarga eléctrica / torbellino), no las llamas teñidas
  if (el === 'lightning' || el === 'helicopter') return lightningGroundFx(scene, x, y, k, el === 'helicopter');
  if (el === 'wind') return windGroundFx(scene, x, y, k);
  if (el === 'acid') { const kk = Math.max(0.7, k); if (!acidBounceSprite(scene, x, y, kk, y + 3)) acidGroundSplash(scene, x, y, kk); acidPuddle(scene, x, y, kk * 1.15); return; }
  // (17-11-2026) ULTRA EFECTO: el golpe de aire del DROP SHOT 0 en grande + ventilador que se abre, y debajo el impacto de
  // siempre en blanco y menta
  if (el === 'ultra') {
    dropZeroBounceFx(scene, x, y, Math.max(0.7, k) * 2.6);
    fanBurst(scene, x, y - 10 * Math.max(0.7, k), Math.max(0.7, k) * 1.3, y + 5, 0.4);
  }
  // (17-11-2026) RÁFAGA: las pelotas caen una tras otra sobre el bote (a ras de suelo) y rebotan; debajo, el impacto de
  // siempre en lima
  if (el === 'barrage') barrageSlam(scene, x, y - 8 * Math.max(0.7, k), Math.max(0.7, k) * 1.2, y + 6, 0.5);
  const C = BLAST[el]; // con hielo: escarcha azul en vez de fuego, mismas formas
  const s = Math.max(0.7, k) * 1.2;
  const ADD = Phaser.BlendModes.ADD;
  const glowTex = scene.textures.exists('fx-inferno-glow') ? 'fx-inferno-glow' : null;
  const tongueTex = scene.textures.exists('fx-inferno-tongue') ? 'fx-inferno-tongue' : null;
  const D = y + 3; // a la profundidad del bote: los personajes por delante siguen por delante
  const kill = (o: Phaser.GameObjects.GameObject) => () => o.destroy();
  const soft = (col: number, w: number, h: number, depth: number) =>
    (glowTex ? scene.add.image(x, y, glowTex).setTint(col).setDisplaySize(w, h) : scene.add.ellipse(x, y, w * 0.6, h * 0.6, col, 0.8)).setDepth(depth).setBlendMode(ADD);

  // resplandor cálido en el suelo (aplastado, sin borde)
  const warm = soft(C.ground, 260 * s, 80 * s, D - 1);
  warm.setAlpha(0.9);
  scene.tweens.add({ targets: warm, alpha: 0, scaleX: warm.scaleX * 1.35, duration: 440, ease: 'Quad.easeOut', onComplete: kill(warm) });
  // destello del contacto
  const flash = soft(C.groundFlash, 120 * s, 70 * s, D + 2);
  scene.tweens.add({ targets: flash, alpha: 0, scaleX: flash.scaleX * 1.8, scaleY: flash.scaleY * 1.4, duration: 90, ease: 'Quad.easeOut', onComplete: kill(flash) });

  // llamas irregulares que se abren horizontalmente sobre la cancha
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI + Phaser.Math.FloatBetween(-0.12, 0.12); // hacia arriba y a los lados
    const spread = Phaser.Math.FloatBetween(50, 110) * s;
    const col = Phaser.Utils.Array.GetRandom(C.tongues);
    const f = tongueTex
      ? scene.add.image(x, y, tongueTex).setOrigin(0.5, 0.95).setTint(col).setRotation(Math.cos(a) * 1.1).setDisplaySize(26 * s, Phaser.Math.FloatBetween(50, 95) * s)
      : scene.add.ellipse(x, y, 16 * s, 40 * s, col, 1);
    f.setDepth(D + 1).setBlendMode(ADD).setScale(f.scaleX * 0.4, f.scaleY * 0.3);
    const tx = x + Math.cos(a) * spread;
    scene.tweens.add({ targets: f, x: tx, scaleX: f.scaleX * 2.4, scaleY: f.scaleY * 3.2, duration: 150, ease: 'Cubic.easeOut' });
    scene.tweens.add({ targets: f, alpha: 0, y: y - Phaser.Math.FloatBetween(12, 30) * s, delay: 140, duration: Phaser.Math.Between(200, 280), ease: 'Quad.easeIn', onComplete: kill(f) });
  }
  // bocanadas de fuego a ras de suelo
  for (let i = 0; i < 6; i++) {
    const dir = i % 2 ? 1 : -1;
    const p = soft(Phaser.Utils.Array.GetRandom(C.puffs), 70 * s, 40 * s, D + 0.5);
    p.setAlpha(0.95);
    scene.tweens.add({ targets: p, x: x + dir * Phaser.Math.FloatBetween(40, 120) * s, y: y - Phaser.Math.FloatBetween(0, 14) * s, scaleX: p.scaleX * 1.8, alpha: 0, duration: Phaser.Math.Between(300, 420), ease: 'Cubic.easeOut', onComplete: kill(p) });
  }
  // --- impacto más pesado (11-11-2026): la ULTI "golpea" la cancha
  // sacudida fuerte y corta (más que el impacto contra el cuerpo: es el remate que cae)
  scene.cameras.main.shake(320, 0.018);
  // columna de fuego que sube del punto de impacto y se deshace
  const pillar = soft(C.tongues[1], 70 * s, 220 * s, D + 1.5);
  pillar.setOrigin(0.5, 0.9).setScale(pillar.scaleX * 0.5, pillar.scaleY * 0.15).setAlpha(1);
  scene.tweens.add({ targets: pillar, scaleY: pillar.scaleY * 6.5, scaleX: pillar.scaleX * 1.4, duration: 130, ease: 'Cubic.easeOut' });
  scene.tweens.add({ targets: pillar, alpha: 0, scaleX: pillar.scaleX * 0.4, delay: 130, duration: 260, ease: 'Quad.easeIn', onComplete: kill(pillar) });
  const core = soft(C.groundFlash, 60 * s, 160 * s, D + 2);
  core.setOrigin(0.5, 0.9).setScale(core.scaleX * 0.5, core.scaleY * 0.15);
  scene.tweens.add({ targets: core, scaleY: core.scaleY * 5, alpha: 0, duration: 200, ease: 'Cubic.easeOut', onComplete: kill(core) });
  // onda expansiva a ras de suelo (dos pulsos aplastados por la perspectiva, sin borde duro)
  for (let i = 0; i < 2; i++) {
    const wave = soft(i ? C.wave : C.groundFlash, 120 * s, 36 * s, D - 0.5);
    wave.setAlpha(0.85 - i * 0.25);
    scene.tweens.add({ targets: wave, scaleX: wave.scaleX * (4.2 + i), scaleY: wave.scaleY * (3.2 + i), alpha: 0, delay: 30 + i * 90, duration: 380, ease: 'Cubic.easeOut', onComplete: kill(wave) });
  }
  // marca quemada (o escarcha con hielo) que queda un momento en la cancha
  const scorch = scene.add.ellipse(x, y, 150 * s, 44 * s, el === 'fire' ? 0x1a0a04 : C.ground, el === 'fire' ? 0.55 : 0.35).setDepth(D - 2);
  scorch.setScale(0.4);
  scene.tweens.add({ targets: scorch, scale: 1, duration: 140, ease: 'Cubic.easeOut' });
  scene.tweens.add({ targets: scorch, alpha: 0, delay: 900, duration: 700, ease: 'Quad.easeIn', onComplete: kill(scorch) });
  const embers = soft(C.ground, 110 * s, 30 * s, D - 1.5);
  embers.setAlpha(0.7);
  scene.tweens.add({ targets: embers, alpha: { from: 0.7, to: 0.25 }, duration: 260, yoyo: true, repeat: 2, onComplete: kill(embers) });
  // trozos de cancha que saltan y caen (arco con gravedad simple)
  for (let i = 0; i < 10; i++) {
    const dir = Phaser.Math.FloatBetween(-1, 1);
    const chunk = scene.add.rectangle(x, y - 4 * s, Phaser.Math.FloatBetween(4, 8) * s, Phaser.Math.FloatBetween(3, 6) * s, Phaser.Utils.Array.GetRandom([0x2b4a7a, 0x3b5f96, C.frags[1]]), 1).setDepth(D + 1);
    const dx = dir * Phaser.Math.FloatBetween(40, 130) * s;
    const up = Phaser.Math.FloatBetween(40, 95) * s;
    const ms = Phaser.Math.Between(420, 620);
    const t = { p: 0 };
    scene.tweens.add({
      targets: t,
      p: 1,
      duration: ms,
      ease: 'Linear',
      onUpdate: () => {
        chunk.setPosition(x + dx * t.p, y - 4 * s - up * 4 * t.p * (1 - t.p));
        chunk.setAngle(t.p * 540 * Math.sign(dir || 1));
      },
      onComplete: () => scene.tweens.add({ targets: chunk, alpha: 0, duration: 160, onComplete: kill(chunk) }),
    });
  }
  // brasas que suben despacio después del golpe
  for (let i = 0; i < 8; i++) {
    const e = scene.add.star(x + Phaser.Math.FloatBetween(-50, 50) * s, y - 4 * s, 4, 1.2 * s, 3.5 * s, Phaser.Utils.Array.GetRandom(C.frags)).setDepth(D + 2).setBlendMode(ADD).setAlpha(0);
    scene.tweens.add({ targets: e, alpha: { from: 1, to: 0 }, y: e.y - Phaser.Math.FloatBetween(60, 130) * s, x: e.x + Phaser.Math.FloatBetween(-20, 20) * s, delay: Phaser.Math.Between(120, 380), duration: Phaser.Math.Between(600, 900), ease: 'Sine.easeOut', onComplete: kill(e) });
  }

  // chispas ardientes hacia los lados
  for (let i = 0; i < 12; i++) {
    const dir = i % 2 ? 1 : -1;
    const sp = scene.add.star(x, y - 6 * s, 4, 1.5 * s, 4.5 * s, Phaser.Utils.Array.GetRandom(C.frags)).setDepth(D + 2).setBlendMode(ADD);
    scene.tweens.add({
      targets: sp,
      x: x + dir * Phaser.Math.FloatBetween(70, 170) * s,
      y: y - Phaser.Math.FloatBetween(10, 60) * s,
      angle: 260,
      alpha: 0,
      scale: 0.3,
      duration: Phaser.Math.Between(280, 420),
      ease: 'Cubic.easeOut',
      onComplete: kill(sp),
    });
  }
}

/**
 * (17-11-2026) ULTRA EFECTO: VENTILADOR de aire gigante (las aspas curvas y las líneas en espiral del DROP SHOT 0) que se abre
 * girando muy rápido y se desvanece. `flat` aplasta el dibujo en vertical (a ras de suelo).
 */
function fanBurst(scene: Phaser.Scene, x: number, y: number, s: number, D: number, flat = 1) {
  const ADD = Phaser.BlendModes.ADD;
  const g = scene.add.graphics({ x, y }).setDepth(D).setBlendMode(ADD);
  const R0 = 14 * s;
  const R1 = 70 * s;
  for (let b = 0; b < 6; b++) {
    const a0 = (b * Math.PI * 2) / 6;
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const r = R0 + (R1 - R0) * u;
      pts.push({ x: Math.cos(a0 + u * 0.9) * r, y: Math.sin(a0 + u * 0.9) * r });
    }
    for (let i = 8; i >= 0; i--) {
      const u = i / 8;
      const r = R0 + (R1 - R0) * u;
      const a = a0 + u * 0.9 + 0.45 * (1 - u * 0.6);
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    g.fillStyle(0xc8ffd8, 0.4).fillPoints(pts, true);
    g.lineStyle(3 * s, 0xffffff, 0.95).strokePoints(pts.slice(0, 9), false);
  }
  for (let i = 0; i < 20; i++) {
    const a0 = (i / 20) * Math.PI * 2;
    const r0 = FB(60, 90) * s;
    const pts: { x: number; y: number }[] = [];
    for (let j = 0; j <= 6; j++) {
      const r = r0 + j * 9 * s;
      pts.push({ x: Math.cos(a0 + j * 0.12) * r, y: Math.sin(a0 + j * 0.12) * r });
    }
    g.lineStyle(2.6 * s, i % 3 ? 0xffffff : 0x9cf5d8, 0.9).strokePoints(pts, false);
  }
  g.fillStyle(0xffffff, 0.7).fillCircle(0, 0, 12 * s);
  g.setScale(0.3, 0.3 * flat);
  scene.tweens.add({ targets: g, scaleX: 2.1, scaleY: 2.1 * flat, angle: 240, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
  for (let i = 0; i < 3; i++) {
    const ring = scene.add.ellipse(x, y, 60 * s, 60 * s * flat).setStrokeStyle((6 - i * 1.5) * s, i % 2 ? 0x9cf5d8 : 0xffffff, 0.95).setDepth(D - 0.5).setBlendMode(ADD);
    scene.tweens.add({ targets: ring, scale: 4 + i * 1.2, alpha: 0, delay: i * 70, duration: 460, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }
}

/** Chispas y fragmentos luminosos que salen y desaparecen. */
function sparks(scene: Phaser.Scene, x: number, y: number, s: number, cols: number[], n: number, depth: number) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Phaser.Math.FloatBetween(90, 190) * s;
    const p = shapeStar(scene, x, y, 4, 2, 6 * s, Phaser.Utils.Array.GetRandom(cols)).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD); // (02-12-2026) imagen cacheada
    scene.tweens.add({ targets: p, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, angle: 280, alpha: 0, scale: p.scale * 0.3, duration: Phaser.Math.Between(320, 520), ease: 'Cubic.easeOut', onComplete: () => p.destroy() });
  }
}
