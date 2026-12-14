import Phaser from 'phaser';
import type { BallState } from '../objects/Ball';
import { project } from '../view/projection';
import { INFERNO, INFERNO_CINE, shakeLevel } from '../logic/InfernoDrive';
import { type InfernoPower, infernoPowerOf } from '../domain/infernoPowers';
import type { CineProfile } from './SmashCinematic';
import { DRAGON_BALL, KRAKEN_BALL, LAVA_BALL, PIXEL_BALL, PRISM_BALL, PAINT_BALL, SMASH_IMPACT_ART, DropZeroFx } from './smashElementFx';
import { BarrageTrail, addBarragePreview, barrageFan, isShown } from './barrageFx';
import { EnergyBallFx, addEnergyPreview, previewTicker } from './energyBallFx';
/** (14-12-2026) METEORO: colores de su bola de energía roja del golpe final (los del impacto rojo, ImpactFx.APOC_ENERGY_COL) */
// (14-12-2026, usuario: "un poco más rojo oscuro, con más rayos") rojo más oscuro (antes core 0xfff0e0, light 0xffb08a, cyan 0xff2a14, deep 0x8a0000)
// (14-12-2026, usuario: "más intenso el rojo") núcleo menos blanco, cuerpo rojo puro y un disco rojo oscuro NORMAL debajo (under)
/** (cambio 959) la esfera del golpe final del APOCALIPSIS va sobre la pelota realzada (MatchScene le pone depthBoost 9003) */
const APOC_COVER_DEPTH = 9010;
const APOC_BALL_COL = { core: 0xff8a6a, light: 0xff1800, cyan: 0xd80000, deep: 0x4a0000, under: 0x9a0000 };
import { HurricaneBallFx, addHurricanePreview, hurricaneBurst } from './hurricaneFx';

/**
 * Efectos de INFERNO DRIVE (procedurales, sin hojas de sprites nuevas):
 *   GhostTrail   4 siluetas del personaje en posiciones anteriores reales del desplazamiento
 *   InfernoFire  la pelota convertida en esfera de fuego (llamas animadas a su alrededor, SIN estela)
 *   infernoShake vibración de cámara de 250 ms que se reduce sola (solo la cámara del mundo)
 *   INFERNO_LOOK lo que cambia con el poder (sombras, cinemática de carga, golpe de la raqueta): infernoCine(poder)
 *   sonidos      carga de energía, desplazamiento e impacto (Web Audio, sin archivos)
 * Todo se anima con tiempo REAL (el partido puede estar congelado por la cinemática) y con objetos
 * creados UNA vez (no se crean gráficos nuevos en cada fotograma).
 */

// ---------------------------------------------------------------- texturas
function ensureRadial(scene: Phaser.Scene, key: string, size: number, stops: [number, number][]) {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, size, size);
  if (!t) return;
  const ctx = t.getContext();
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  t.refresh();
}

/** Lengua de fuego: gota alargada (base redonda abajo, punta arriba) con degradado. */
function ensureTongue(scene: Phaser.Scene, key: string) {
  if (scene.textures.exists(key)) return;
  const w = 40;
  const h = 96;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  const ctx = t.getContext();
  ctx.beginPath();
  ctx.moveTo(w / 2, 2);
  ctx.bezierCurveTo(w * 0.95, h * 0.45, w, h * 0.78, w / 2, h - 2);
  ctx.bezierCurveTo(0, h * 0.78, w * 0.05, h * 0.45, w / 2, 2);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fill();
  t.refresh();
}

const GLOW = 'fx-inferno-glow';
const TONGUE = 'fx-inferno-tongue';

/**
 * Bola de fuego animada (public/assets/inferno-ball.webp): 8 frames en 4×2 celdas de 192 px, sacados de
 * inferno-1.png con cada frame recentrado en su bola (el centro de la celda = centro de la pelota) y
 * reducidos para móvil. Si la imagen falta se usa la bola dibujada por código (nunca las dos).
 */
export const FIREBALL_ART = { key: 'inferno-ball', file: 'assets/inferno-ball.webp', cell: 192, frames: 9, fps: 14, anim: 'inferno-ball-spin', fill: 0.6 }; // 9 frames (hoja de 5 columnas, tools/build-inferno-ball.mjs); fill = parte de la celda que ocupa el cuerpo de la bola

/**
 * BOLA DE HIELO (INFERNO de Mai, public/assets/inferno-ball-ice.webp): misma rejilla, frames y ritmo que la de fuego
 * (tools/build-power-ball.mjs). Su remolino ocupa ~88 % de la celda; con fill 0,7 se ve de un tamaño parecido a la
 * bola de fuego (cuyas llamas sobresalen más de su cuerpo).
 */
export const ICEBALL_ART = { key: 'inferno-ball-ice', file: 'assets/inferno-ball-ice.webp', cell: 192, frames: 9, fps: 14, anim: 'inferno-ball-ice-spin', fill: 0.7 };
/** BOLA DE ÁCIDO: 8 cuadros ilustrados, centrados con tools/build-power-ball.mjs. */
const ACIDBALL_ART = { key: 'inferno-ball-acid', file: 'assets/fx/inferno-ball-acid.webp', cell: 192, frames: 8, fps: 14, anim: 'inferno-ball-acid-spin', fill: 0.94 };

/** Bolas de VIENTO y RAYO (tools/build-power-ball.mjs): 10 frames (5 + 5), mismo ritmo; fill con el mismo criterio que el hielo. */
const WINDBALL_ART = { key: 'inferno-ball-wind', file: 'assets/inferno-ball-wind.webp', cell: 192, frames: 10, fps: 14, anim: 'inferno-ball-wind-spin', fill: 0.67 };
const LIGHTNINGBALL_ART = { key: 'inferno-ball-lightning', file: 'assets/inferno-ball-lightning.webp', cell: 192, frames: 10, fps: 14, anim: 'inferno-ball-lightning-spin', fill: 0.64 };
/**
 * (17-11-2026) Bola de SOMBRA (tools/build-power-ball.mjs, 10 frames de 192 px): núcleo negro, brillo morado y llamas negras.
 * La herramienta midió cuerpo/celda = 0,93 (sus llamas casi llenan la celda); fill 0,66 como viento y rayo para que se vea
 * de un tamaño parecido a las demás.
 */
const SHADOWBALL_ART = { key: 'inferno-ball-shadow', file: 'assets/inferno-ball-sombra.webp', cell: 192, frames: 10, fps: 14, anim: 'inferno-ball-shadow-spin', fill: 0.66 };
/** (17-11-2026) Bola de LUZ (10 frames de 192 px): núcleo blanco, halo dorado, rayos cortos y anillos de oro; fill 0,66 como la sombra. */
const LIGHTBALL_ART = { key: 'inferno-ball-light', file: 'assets/inferno-ball-luz.webp', cell: 192, frames: 10, fps: 14, anim: 'inferno-ball-light-spin', fill: 0.66 };

/**
 * Hoja de una bola. Las cuadradas (fuego, hielo, viento, rayo) usan solo key…fill. Las bolas CON RASTRO (tulipán) añaden:
 *   cellH   alto de la celda (la celda no es cuadrada); `fill` es entonces la parte del ALTO que ocupa el cuerpo
 *   seq     frames que recorre la animación (si no, 0..frames-1)
 *   rot     giro extra del dibujo (rad): su cola no está arriba como en las demás
 *   origin  ancla del dibujo [x, y] (fracción de la celda) = donde va la pelota (la cabeza de la estela)
 *   trail   hoja del rastro: misma rejilla y ancla; se pinta DETRÁS de la bola en el mismo frame
 *   ghosts  false = sin la estela de siluetas por código (el rastro ya la dibuja)
 */
export interface BallArt {
  key: string;
  file: string;
  cell: number;
  frames: number;
  fps: number;
  anim: string;
  fill: number;
  cellH?: number;
  seq?: number[];
  rot?: number;
  origin?: [number, number];
  trail?: { key: string; file: string };
  ghosts?: boolean;
}

/**
 * Bola de TULIPÁN (tools/build-trail-ball.mjs, fuentes en art/inferno/): estela horizontal de pétalos con la cabeza a la
 * derecha (por eso `rot` = +90°: su cola queda contra el avance como la de las demás) y su RASTRO detrás. La animación
 * recorre en vaivén los frames de su máximo (4-7): los primeros y los últimos son el nacer y el disiparse, y en vuelo la
 * bola no debe desaparecer.
 */
const TULIPBALL_ART: BallArt = {
  key: 'inferno-ball-tulip',
  file: 'assets/inferno-ball-tulip.webp',
  cell: 384,
  cellH: 174,
  frames: 10,
  fps: 12,
  anim: 'inferno-ball-tulip-spin',
  fill: 0.45,
  seq: [3, 4, 5, 6, 5, 4],
  rot: Math.PI / 2,
  origin: [0.852, 0.557],
  trail: { key: 'inferno-ball-tulip-trail', file: 'assets/inferno-ball-tulip-trail.webp' },
  ghosts: false,
};

/** Elemento de la bola del INFERNO = el poder que eligió el jugador (domain/infernoPowers.ts). */
export type InfernoElement = InfernoPower;
/** Elemento de CUALQUIER bola de poder: los de la ULTI más los que solo existen en el ESPECIAL (sombra, estrella). */
type SpecialFxElement = 'shadow' | 'light' | 'comet' | 'prism' | 'paint' | 'dragon' | 'kraken' | 'lava' | 'pixel';
export type FxElement = InfernoElement | SpecialFxElement;
/** Colores del destello de golpe de SOMBRA y LUZ (ESPECIAL y ULTI; los demás, INFERNO_LOOK[el].hit). OJO: INFERNO_LOOK.shadow.hit y .light.hit no se usan: el destello se cambia aquí. */
const EXTRA_HIT: Record<SpecialFxElement, { ring: number; star: number; flash: [number, number, number] }> = {
  shadow: { ring: 0x9b4dff, star: 0xd0a8ff, flash: [170, 110, 255] },
  light: { ring: 0xfff0b0, star: 0xffffff, flash: [255, 250, 220] },
  comet: { ring: 0x4f8dff, star: 0xeaf4ff, flash: [150, 190, 255] }, // (17-11-2026) COMETA: aro azul y estrellas blancas
  prism: { ring: 0xac6cff, star: 0xbbeaff, flash: [204, 168, 255] },
  paint: { ring: 0xff3e9b, star: 0xffe05d, flash: [255, 176, 216] },
  dragon: { ring: 0xff3b1e, star: 0xffd23f, flash: [255, 120, 50] }, // (18-11-2026) DRAGÓN: aro rojo y chispas doradas
  kraken: { ring: 0x16cbea, star: 0xc4ffff, flash: [100, 215, 255] },
  lava: { ring: 0xff5a1a, star: 0xfff06a, flash: [255, 140, 60] }, // (09-12-2026) LAVA
  pixel: { ring: 0xff3bd0, star: 0xffe14a, flash: [255, 120, 220] }, // (10-12-2026) PIXEL
};
/** Destello de golpe de un poder (ULTI o ESPECIAL). */
export function hitLookOf(el: FxElement = 'fire') {
  return EXTRA_HIT[el as SpecialFxElement] ?? INFERNO_LOOK[el as InfernoElement].hit;
}
/**
 * (17-11-2026) Bolas SIN hoja de sprites (se dibujan por código): ULTRA EFECTO = pelota normal + aire de ventilador gigante;
 * RÁFAGA = pelota normal + ráfaga de pelotas fantasma (fx/barrageFx.ts).
 */
export type ProceduralBall = 'ultra' | 'barrage' | 'energy' | 'hurricane' | 'default' | 'meteor'; // default y METEORITOS se dibujan por código.
// // hurricane = HURACÁN (LEGENDARIA, fx/hurricaneFx.ts) // (17-11-2026) energy = BOLA DE ENERGÍA (LEGENDARIA, fx/energyBallFx.ts)
export function isProceduralBall(el: InfernoElement): el is ProceduralBall {
  return el === 'ultra' || el === 'barrage' || el === 'energy' || el === 'hurricane' || el === 'default' || el === 'meteor';
}
export const BALL_ART: Record<Exclude<InfernoElement, ProceduralBall | 'helicopter'>, BallArt> = { fire: FIREBALL_ART, apocalipsis: FIREBALL_ART, ice: ICEBALL_ART, acid: ACIDBALL_ART, wind: WINDBALL_ART, lightning: LIGHTNINGBALL_ART, tulip: TULIPBALL_ART, shadow: SHADOWBALL_ART, light: LIGHTBALL_ART };
/** Hoja de la bola de un poder; undefined en las procedurales (ULTRA EFECTO, RÁFAGA). */
export function ballArtOf(el: InfernoElement): BallArt | undefined {
  return isProceduralBall(el) ? undefined : BALL_ART[el === 'helicopter' ? 'lightning' : el];
}

/**
 * (17-11-2026) ULTRA EFECTO: el aire de ventilador del DROP SHOT 0 (DropZeroFx) en GRANDE: ~3 veces su tamaño, 6 aspas, 5
 * aros, el doble de líneas de aire y algo más brillante.
 */
const ULTRA_AIR = { scale: 3, blades: 6, rings: 5, streaksPerSec: 110, bright: 1.25 };

/** Pelota de tenis dibujada por código (vistas previas de ULTRA EFECTO, sin la textura del partido): radio `r`, centrada en 0,0. */
function drawTennisBall(g: Phaser.GameObjects.Graphics, r: number) {
  g.fillStyle(0x0a1638, 1).fillCircle(0, 0, r * 1.12);
  g.fillStyle(0xd7f53a, 1).fillCircle(0, 0, r);
  g.fillStyle(0xa9c91e, 0.6).fillCircle(r * 0.22, r * 0.25, r * 0.78);
  g.fillStyle(0xeefe7a, 0.9).fillCircle(-r * 0.12, -r * 0.14, r * 0.68);
  g.lineStyle(Math.max(1.2, r * 0.13), 0xffffff, 0.95);
  g.beginPath().arc(-r * 1.25, 0, r * 0.95, -0.75, 0.75).strokePath();
  g.beginPath().arc(r * 1.25, 0, r * 0.95, Math.PI - 0.75, Math.PI + 0.75).strokePath();
  g.fillStyle(0xffffff, 0.55).fillCircle(-r * 0.38, -r * 0.42, r * 0.24);
}

/**
 * Vista previa de ULTRA EFECTO: la pelota de tenis con el aire de ventilador gigante girando a su alrededor (DropZeroFx con
 * menos alcance en las líneas para no salirse de la tarjeta). Con `animate`, se mueve con el `update` de la escena hasta
 * que se destruye el contenedor.
 */
function addUltraPreview(scene: Phaser.Scene, c: Phaser.GameObjects.Container, maxW: number, maxH: number, animate: boolean) {
  const m = Math.min(maxW, maxH);
  const fx = new DropZeroFx(scene, { ...ULTRA_AIR, reach: 0.45 });
  const k = (m * 0.46) / (58 * ULTRA_AIR.scale); // el aro más grande llega casi al borde
  c.add(fx.gfx);
  const ball = scene.add.graphics();
  drawTennisBall(ball, m * 0.15);
  c.add(ball);
  fx.drawAt(0.12, 0, 0, k, 0);
  if (!animate) return;
  const tick = (_t: number, delta: number) => {
    if (!c.active || !isShown(c)) return;
    const dt = Math.min(0.05, delta / 1000);
    fx.drawAt(dt, 0, 0, k, 0);
    ball.rotation += dt * 9;
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  const off = () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
  c.once(Phaser.GameObjects.Events.DESTROY, off);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, off);
}

/** (24-11-2026) Vista previa de la ULTI DEFAULT: la esfera dorada con su brillo que late (sin hoja). */
function addDefaultPreview(scene: Phaser.Scene, c: Phaser.GameObjects.Container, maxW: number, maxH: number, animate: boolean) {
  const m = Math.min(maxW, maxH);
  ensureRadial(scene, GLOW, 64, [
    [0, 1],
    [0.35, 0.85],
    [0.7, 0.3],
    [1, 0],
  ]);
  const P = BALL_FX.default;
  const halo = scene.add.image(0, 0, GLOW).setTint(P.halo).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(m * 0.95, m * 0.95).setAlpha(0.7);
  const body = scene.add.image(0, 0, GLOW).setTint(0xffd86b).setDisplaySize(m * 0.5, m * 0.5);
  const core = scene.add.image(0, 0, GLOW).setTint(P.core).setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(m * 0.32, m * 0.32);
  c.add([halo, body, core]);
  if (animate) scene.tweens.add({ targets: halo, alpha: 0.4, scale: halo.scale * 1.12, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
}

/**
 * (03-12-2026, usuario: "ese tornado se ve muy feo con el rayo") Vista previa del TORNADO: embudo de viento azul (ancho arriba, punta abajo que
 * se mece) con franjas blancas que giran a su alrededor y unas briznas, y en la punta la pelota ELÉCTRICA (la misma hoja de la del RAYO) con
 * chispas cortas. Antes: una espiral de línea con un rayo amarillo. Medidas en una caja de 100 × 100 (centro 0, 0).
 */
function addTornadoPreview(scene: Phaser.Scene, c: Phaser.GameObjects.Container, maxW: number, maxH: number, animate: boolean) {
  const m = Math.min(maxW, maxH);
  const s = m / 100;
  const ADD = Phaser.BlendModes.ADD;
  ensureRadial(scene, GLOW, 64, [
    [0, 1],
    [0.35, 0.85],
    [0.7, 0.3],
    [1, 0],
  ]);
  const TOP = -44; // boca del embudo
  const TIP = 17; // punta (toca la pelota)
  const BY = 30; // centro de la pelota
  const halo = scene.add.image(0, -8 * s, GLOW).setTint(0x3d7dff).setBlendMode(ADD).setDisplaySize(m * 1.05, m * 1.05).setAlpha(0.3);
  const body = scene.add.graphics().setScale(s);
  const swirl = scene.add.graphics().setScale(s);
  const ballGlow = scene.add.image(0, BY * s, GLOW).setTint(0x7fd4ff).setBlendMode(ADD).setDisplaySize(m * 0.46, m * 0.46).setAlpha(0.85);
  let ball: Phaser.GameObjects.GameObject;
  const art = LIGHTNINGBALL_ART;
  if (scene.textures.exists(art.key)) {
    const [aw, ah] = ballDims(art, 1);
    const k = (m * 0.36) / ah;
    const sp = scene.add.sprite(0, BY * s, art.key, 0).setDisplaySize(aw * k, ah * k);
    if (animate && scene.anims.exists(art.anim)) sp.play(art.anim);
    ball = sp;
  } else {
    const g = scene.add.graphics({ x: 0, y: BY * s }).setScale(s);
    drawTennisBall(g, 10);
    ball = g;
  }
  const sparks = scene.add.graphics().setScale(s).setBlendMode(ADD);
  c.add([halo, body, swirl, ballGlow, ball, sparks]);

  const ring = (u: number, t: number) => ({ y: TOP + (TIP - TOP) * u, w: 6 + 40 * Math.pow(1 - u, 1.5), cx: Math.sin(t * 2.2 + u * 2.6) * 5 * u });
  const draw = (t: number) => {
    // silueta: oscuro por fuera, más claro por dentro y la boca arriba
    const N = 16;
    const L: { x: number; y: number }[] = [];
    const R: { x: number; y: number }[] = [];
    for (let i = 0; i <= N; i++) {
      const r = ring(i / N, t);
      L.push({ x: r.cx - r.w, y: r.y });
      R.push({ x: r.cx + r.w, y: r.y });
    }
    body.clear();
    body.fillStyle(0x16357e, 0.92).fillPoints([...L, ...[...R].reverse()], true);
    const Li = L.map((p, i) => ({ x: p.x * 0.62 + R[i].x * 0.38, y: p.y }));
    const Ri = R.map((p, i) => ({ x: p.x * 0.62 + L[i].x * 0.38, y: p.y }));
    body.fillStyle(0x3f7fd8, 0.85).fillPoints([...Li, ...Ri.reverse()], true);
    const top = ring(0, t);
    body.fillStyle(0x2a5cc0, 1).fillEllipse(top.cx, top.y, top.w * 2, top.w * 0.56);
    body.lineStyle(3, 0xbfe8ff, 0.9).strokeEllipse(top.cx, top.y, top.w * 2, top.w * 0.56);
    // franjas de viento que giran (delante gruesas y claras; detrás finas y tenues)
    swirl.clear();
    const LAYERS = 8;
    for (let i = 0; i < LAYERS; i++) {
      const u = (i + 0.5) / LAYERS;
      const r = ring(u, t);
      for (let j = 0; j < 2; j++) {
        const a0 = t * 5 - i * 0.55 + j * Math.PI;
        for (let q = 0; q < 14; q++) {
          const a = a0 + q * 0.11;
          const b = a + 0.11;
          const front = Math.sin(a) > 0;
          const fade = Math.sin((q / 14) * Math.PI); // la franja nace y muere fina
          swirl.lineStyle((front ? 2.4 + 2.6 * (1 - u) : 1.4) * (0.5 + 0.5 * fade), front ? 0xeaf8ff : 0x9fd4ff, front ? 0.95 : 0.3);
          swirl.lineBetween(r.cx + Math.cos(a) * r.w, r.y + Math.sin(a) * r.w * 0.28, r.cx + Math.cos(b) * r.w, r.y + Math.sin(b) * r.w * 0.28);
        }
      }
    }
    // briznas que dan vueltas cerca de la boca
    for (let k = 0; k < 4; k++) {
      const a = t * 3.4 + k * 1.6;
      const r = ring(0.12 + 0.1 * k, t);
      const front = Math.sin(a) > 0;
      swirl.fillStyle(0xd8f0ff, front ? 1 : 0.35).fillCircle(r.cx + Math.cos(a) * (r.w + 5), r.y + Math.sin(a) * (r.w + 5) * 0.28, front ? 2.4 : 1.6);
    }
  };
  // chispas cortas alrededor de la pelota eléctrica (no un rayo grande)
  const zapAll = (seed: number) => {
    sparks.clear();
    for (let k = 0; k < 3; k++) {
      const a = seed * 2.3 + k * 2.1;
      let x = Math.cos(a) * 11;
      let y = BY + Math.sin(a) * 11;
      sparks.lineStyle(2.2, k % 2 ? 0xffffff : 0x8fdcff, 0.95).beginPath().moveTo(x, y);
      for (let st = 0; st < 3; st++) {
        x += Math.cos(a) * 4.5 + (st % 2 ? 2.5 : -2.5);
        y += Math.sin(a) * 4.5 + (st % 2 ? -2.5 : 2.5);
        sparks.lineTo(x, y);
      }
      sparks.strokePath();
    }
  };
  draw(0.4);
  zapAll(0.4);
  if (!animate) return;
  let t = 0.4;
  let nextZap = 0;
  // (03-12-2026, rendimiento) a ~30 fps y solo si se ve (previewTicker, como las demás vistas previas por código)
  previewTicker(scene, c, (dt) => {
    t += dt;
    draw(t);
    if (t >= nextZap) {
      nextZap = t + 0.12;
      zapAll(Math.random() * 10);
    }
    ballGlow.setAlpha(0.7 + 0.25 * Math.sin(t * 9));
  });
}

/** Tamaño en pantalla [ancho, alto] de una bola de alto `h` (las cuadradas, h × h). */
export function ballDims(art: BallArt, h: number): [number, number] {
  return [art.cellH ? (h * art.cell) / art.cellH : h, h];
}

/**
 * Vista previa de la bola de un poder (Tienda, PERSONAJE): su rastro detrás (si tiene) y la bola, centradas en (x, y) y
 * dentro de maxW × maxH, sin giro. Con `animate` corre su animación (el rastro sigue el mismo frame). Sin hoja cargada, un
 * círculo de `color`.
 */
export function addBallPreview(scene: Phaser.Scene, x: number, y: number, el: InfernoElement, maxW: number, maxH: number, animate: boolean, color: number) {
  const c = scene.add.container(x, y);
  if (el === 'helicopter') {
    addTornadoPreview(scene, c, maxW, maxH, animate);
    return c;
  }
  const art = ballArtOf(el);
  if (!art) {
    // (17-11-2026) ULTRA EFECTO y RÁFAGA: sin hoja, por código
    if (el === 'barrage') addBarragePreview(scene, c, maxW, maxH, animate);
    else if (el === 'energy') addEnergyPreview(scene, c, maxW, maxH, animate); // (17-11-2026) BOLA DE ENERGÍA
    else if (el === 'hurricane') addHurricanePreview(scene, c, maxW, maxH, animate); // (17-11-2026) HURACÁN
    else if (el === 'default') addDefaultPreview(scene, c, maxW, maxH, animate); // (24-11-2026) ULTI DEFAULT
    else addUltraPreview(scene, c, maxW, maxH, animate);
    return c;
  }
  if (!scene.textures.exists(art.key)) {
    c.add(scene.add.circle(0, 0, Math.min(maxW, maxH) * 0.3, color, 1));
    return c;
  }
  const [aw, ah] = ballDims(art, 1);
  const k = Math.min(maxW / aw, maxH / ah);
  const first = art.seq?.[0] ?? 0;
  const trail = art.trail && scene.textures.exists(art.trail.key) ? scene.add.sprite(0, 0, art.trail.key, first).setDisplaySize(aw * k, ah * k) : undefined;
  const ball = scene.add.sprite(0, 0, art.key, first).setDisplaySize(aw * k, ah * k);
  if (trail) c.add(trail);
  c.add(ball);
  if (animate && scene.anims.exists(art.anim)) {
    if (trail) ball.on(Phaser.Animations.Events.ANIMATION_UPDATE, (_a: unknown, f: Phaser.Animations.AnimationFrame) => trail.active && trail.setFrame(f.textureFrame));
    ball.play(art.anim);
  }
  return c;
}
/**
 * Elemento de la bola de un jugador: el poder que eligió (`chosen`, p. ej. el que llega por red) o, si no hay, el de
 * su personaje (Mai = hielo; el resto = fuego).
 */
export function infernoElementFor(skin: string | undefined, chosen?: unknown): InfernoElement {
  return infernoPowerOf(chosen, skin);
}

/**
 * Lo que cambia con el poder del INFERNO además de la bola (BALL_FX) y de las explosiones (fx/ImpactFx.ts):
 *   ghostTint  tinte de las 4 sombras del desplazamiento (fuego); `ghostRamp` [oscuro, claro]: sombras de un solo tono
 *              (GhostTrail.setLook)
 *   cine       cinemática de carga (fx/SmashCinematic.ts): aura, energía que llega al personaje, brillo de la raqueta y
 *              destello del golpe. El hielo trae su propia forma: esquirlas con escarcha y cristales.
 *   hit        golpe de la raqueta con la pelota (MatchScene.hitFx): anillo, chispas en estrella y destello de cámara (RGB)
 * El fuego conserva los valores de siempre. Viento y rayo, de momento, las formas del fuego con sus colores.
 */
export interface InfernoLook {
  ghostTint: number;
  ghostRamp?: [number, number];
  cine: Partial<Pick<CineProfile, 'colors' | 'aura' | 'rayStyle' | 'flashTint' | 'particles' | 'particleAccentColor' | 'particleAccentChance'>>;
  hit: { ring: number; star: number; flash: [number, number, number] };
}
const INFERNO_LOOK_BASE: Record<Exclude<InfernoElement, 'helicopter'>, InfernoLook> = {
  // (24-11-2026, usuario) ULTI DEFAULT (rareza Default, la inicial de todos): dorada y blanca, más tenue que las de la Tienda
  default: {
    ghostTint: 0xffe48a,
    ghostRamp: [0x7a5200, 0xfff1b8],
    cine: {
      colors: { core: 0xffffff, gold: 0xffd86b, hot: 0xffb020, cyan: 0xfff1b8 },
      aura: [
        [1.25, 0xffb020, 0.18],
        [1.04, 0xffd86b, 0.2],
        [0.86, 0xfffbea, 0.2],
      ],
      flashTint: 0xfffbea,
    },
    hit: { ring: 0xffc94a, star: 0xffffff, flash: [255, 240, 190] },
  },
  fire: {
    ghostTint: INFERNO.dash.tint,
    cine: { colors: INFERNO_CINE.colors, aura: INFERNO_CINE.aura },
    hit: { ring: 0xff8a1e, star: 0xffd23f, flash: [255, 200, 120] },
  },
  // (13-12-2026) APOCALIPSIS: la carga del FUEGO, más roja
  apocalipsis: {
    ghostTint: 0xff3a1a,
    ghostRamp: [0x3a0400, 0xffa060],
    cine: { colors: INFERNO_CINE.colors, aura: INFERNO_CINE.aura },
    hit: { ring: 0xff3a1a, star: 0xffd23f, flash: [255, 150, 100] },
  },
  ice: {
    ghostTint: 0x7fd4ff,
    ghostRamp: [0x0a38a8, 0xa6ecff],
    cine: {
      colors: { core: 0xe6fbff, gold: 0x9fe2ff, hot: 0x2f8cff, cyan: 0x4aa8ff },
      aura: [
        [1.3, 0x1f6bff, 0.22],
        [1.08, 0x3a9bff, 0.24],
        [0.86, 0x9fe6ff, 0.22],
      ],
      flashTint: 0xeafcff,
    },
    hit: { ring: 0x8fdcff, star: 0xeafcff, flash: [170, 225, 255] },
  },
  wind: {
    ghostTint: 0x6fe0a0,
    ghostRamp: [0x0a7a44, 0xb4ffd2],
    cine: {
      colors: { core: 0xeaffe0, gold: 0x9cf0b0, hot: 0x2fbf6a, cyan: 0x5fd68a },
      aura: [
        [1.3, 0x1f9f5a, 0.22],
        [1.08, 0x3fd68a, 0.24],
        [0.86, 0xb8ffcc, 0.22],
      ],
      flashTint: 0xf0fff0,
    },
    hit: { ring: 0x5fd68a, star: 0xd0ffe0, flash: [180, 255, 200] },
  },
  lightning: {
    ghostTint: 0xffe36b,
    ghostRamp: [0x9a7400, 0xfff59a],
    cine: {
      colors: { core: 0xfffbe0, gold: 0xfff36b, hot: 0x2f6bff, cyan: 0x5aa8ff },
      aura: [
        [1.3, 0x2f6bff, 0.22],
        [1.08, 0x5aa8ff, 0.24],
        [0.86, 0xfff36b, 0.22],
      ],
      flashTint: 0xfffbe0,
    },
    hit: { ring: 0xfff36b, star: 0xfffbe0, flash: [255, 245, 170] },
  },
  tulip: {
    ghostTint: 0xff9fcf,
    ghostRamp: [0x8a1f55, 0xffd0e6],
    cine: {
      colors: { core: 0xfff0f7, gold: 0xffb3d6, hot: 0xe0457f, cyan: 0xff8fc4 },
      aura: [
        [1.3, 0xe0457f, 0.22],
        [1.08, 0xff8fc4, 0.24],
        [0.86, 0xffd0e6, 0.22],
      ],
      flashTint: 0xfff0f7,
    },
    hit: { ring: 0xff8fc4, star: 0xfff0f7, flash: [255, 190, 220] },
  },
  // (17-11-2026) SOMBRA: oscuridad con brillo morado (sombras del desplazamiento de negro-morado a lila)
  shadow: {
    ghostTint: 0x9b4dff,
    ghostRamp: [0x14002e, 0xc79bff],
    cine: {
      colors: { core: 0xf0e2ff, gold: 0xc79bff, hot: 0x5a1fb8, cyan: 0x9b4dff },
      aura: [
        [1.3, 0x2a0a5e, 0.26],
        [1.08, 0x6a2fd0, 0.24],
        [0.86, 0xb27dff, 0.22],
      ],
      flashTint: 0xe2c8ff,
    },
    hit: { ring: 0x9b4dff, star: 0xe2c8ff, flash: [150, 80, 255] },
  },
  // (17-11-2026) LUZ: luz sagrada blanca y dorada pálida (menos naranja que el fuego)
  light: {
    ghostTint: 0xffe9a0,
    ghostRamp: [0xb08a1e, 0xfff8dc],
    cine: {
      colors: { core: 0xffffff, gold: 0xffe48a, hot: 0xffc94a, cyan: 0xfff1b8 },
      aura: [
        [1.3, 0xffc94a, 0.2],
        [1.08, 0xffe48a, 0.24],
        [0.86, 0xfff8dc, 0.24],
      ],
      flashTint: 0xfffbea,
    },
    hit: { ring: 0xffd86b, star: 0xffffff, flash: [255, 240, 190] },
  },
  // (17-11-2026) ULTRA EFECTO: aire blanco y menta (el del DROP SHOT 0)
  ultra: {
    ghostTint: 0xc8ffe8,
    ghostRamp: [0x1f6a58, 0xf4fffa],
    cine: {
      colors: { core: 0xffffff, gold: 0xe0fff0, hot: 0x5fe0b8, cyan: 0x9cf5d8 },
      aura: [
        [1.3, 0x5fe0b8, 0.2],
        [1.08, 0x9cf5d8, 0.24],
        [0.86, 0xe0fff0, 0.26],
      ],
      flashTint: 0xf4fffa,
    },
    hit: { ring: 0xe0fff0, star: 0xffffff, flash: [220, 255, 240] },
  },
  acid: {
    ghostTint: 0x7dff2e,
    ghostRamp: [0x27610e, 0xd6ff9a],
    cine: { colors: { core: 0xd6ff9a, gold: 0x7dff2e, hot: 0x57b81d, cyan: 0xb8ff65 }, aura: [[1.3, 0x7dff2e, 0.22], [1.08, 0x57b81d, 0.12], [0.86, 0xd6ff9a, 0.25]], particles: 18, particleAccentColor: 0x8a3dff, particleAccentChance: 0.08, flashTint: 0xd6ff9a },
    hit: { ring: 0x7dff2e, star: 0xd6ff9a, flash: [190, 255, 130] },
  },
  meteor: {
    ghostTint: 0xff7a1a,
    ghostRamp: [0x632012, 0xffd3a0],
    cine: { colors: { core: 0xfff1c2, gold: 0xff9b3d, hot: 0xc93413, cyan: 0xffc27a }, aura: [[1.3, 0xc93413, 0.24], [1.08, 0xff6a18, 0.2], [0.86, 0xffd3a0, 0.24]], flashTint: 0xff9b3d },
    hit: { ring: 0xff6a18, star: 0xfff1c2, flash: [255, 150, 70] },
  },
  // (17-11-2026) RÁFAGA: amarillo lima de pelota de tenis y destellos dorados
  barrage: {
    ghostTint: 0xeaff8a,
    ghostRamp: [0x6a7a10, 0xf8ffd0],
    cine: {
      colors: { core: 0xffffff, gold: 0xeaff8a, hot: 0xd8ff3a, cyan: 0xf4ffc0 },
      aura: [
        [1.3, 0xb8e020, 0.2],
        [1.08, 0xd8ff3a, 0.24],
        [0.86, 0xf4ffc0, 0.26],
      ],
      flashTint: 0xf8ffd8,
    },
    hit: { ring: 0xd8ff3a, star: 0xffffff, flash: [240, 255, 170] },
  },
  // (17-11-2026) BOLA DE ENERGÍA (LEGENDARIA): energía blanca y celeste
  energy: {
    ghostTint: 0x9fefff,
    ghostRamp: [0x0a3a8a, 0xe8fdff],
    cine: {
      colors: { core: 0xffffff, gold: 0xc8f8ff, hot: 0x1f8cff, cyan: 0x5fe8ff },
      aura: [
        [1.45, 0x1f8cff, 0.26],
        [1.18, 0x5fe8ff, 0.3],
        [0.92, 0xe8fdff, 0.3],
      ],
      flashTint: 0xf0fdff,
    },
    hit: { ring: 0x5fe8ff, star: 0xffffff, flash: [200, 245, 255] },
  },
  // (17-11-2026) HURACÁN (LEGENDARIA): viento blanco y menta con la esfera amarilla
  hurricane: {
    ghostTint: 0xfff1a0,
    ghostRamp: [0x6a4a00, 0xfff6c8],
    cine: {
      colors: { core: 0xffffff, gold: 0xffd23f, hot: 0xe0a400, cyan: 0x9cf5c8 },
      aura: [
        [1.45, 0xe0a400, 0.24],
        [1.18, 0xffd23f, 0.28],
        [0.92, 0xe8fff0, 0.3],
      ],
      flashTint: 0xfff6c8,
    },
    hit: { ring: 0xffd23f, star: 0xffffff, flash: [255, 240, 170] },
  },
};

export const INFERNO_LOOK = { ...INFERNO_LOOK_BASE, helicopter: INFERNO_LOOK_BASE.lightning };

const CINES: Partial<Record<InfernoElement, CineProfile>> = {
  fire: INFERNO_CINE,
  // (24-11-2026) ULTI DEFAULT: los mismos tiempos (el partido y el otro teléfono esperan INFERNO_CINE.hitAtMs) pero más tenue: menos oscuro, sin partículas
  default: { ...INFERNO_CINE, ...INFERNO_LOOK.default.cine, darken: INFERNO_CINE.darken * 0.55, glow: INFERNO_CINE.glow * 0.75, particles: 0 },
};
/** Perfil de la cinemática del INFERNO para un poder: los tiempos de INFERNO_CINE con su aspecto (fuego = INFERNO_CINE). */
export function infernoCine(el: InfernoElement): CineProfile {
  let p = CINES[el];
  if (!p) {
    p = { ...INFERNO_CINE, ...INFERNO_LOOK[el].cine };
    CINES[el] = p;
  }
  return p;
}

/** Crea (una vez) la animación de cada bola cargada: la usan el partido y la vista previa de PERSONALIZACIÓN. */
export function ensureBallAnims(scene: Phaser.Scene) {
  for (const a of Object.values(BALL_ART) as BallArt[]) {
    if (scene.textures.exists(a.key) && !scene.anims.exists(a.anim)) {
      const frames = scene.anims.generateFrameNumbers(a.key, a.seq ? { frames: a.seq } : { start: 0, end: a.frames - 1 });
      scene.anims.create({ key: a.anim, frames, frameRate: a.fps, repeat: -1 });
    }
  }
}

/** Encola las hojas de las bolas (y de sus rastros) que aún no están cargadas. */
export function queueInfernoArt(load: Phaser.Loader.LoaderPlugin) {
  for (const art of Object.values(BALL_ART) as BallArt[]) {
    const size = { frameWidth: art.cell, frameHeight: art.cellH ?? art.cell };
    if (!load.scene.textures.exists(art.key)) load.spritesheet(art.key, art.file, size);
    if (art.trail && !load.scene.textures.exists(art.trail.key)) load.spritesheet(art.trail.key, art.trail.file, size);
  }
  // (18-11-2026) PELOTA DRAGÓN del ESPECIAL LEGENDARIO (fx/smashElementFx.ts): partido y vistas previas
  for (const art of [DRAGON_BALL, KRAKEN_BALL, LAVA_BALL, PIXEL_BALL, PRISM_BALL, PAINT_BALL]) {
    if (!load.scene.textures.exists(art.key)) load.spritesheet(art.key, art.file, { frameWidth: art.cell, frameHeight: art.cell });
  }
  for (const art of SMASH_IMPACT_ART) {
    if (!load.scene.textures.exists(art.key)) load.spritesheet(art.key, art.file, { frameWidth: art.w, frameHeight: art.h });
  }
}

// ---------------------------------------------------------------- sombras
/**
 * Matriz de color (Phaser.Display.ColorMatrix: 4 filas de 5, desplazamientos en 0-255) que pasa la luminosidad del
 * dibujo a un degradado de `dark` (zonas oscuras) a `light` (zonas claras), conservando el alfa.
 */
function rampMatrix(dark: number, light: number): number[] {
  const row = (shift: number) => {
    const d = (dark >> shift) & 0xff;
    const k = (((light >> shift) & 0xff) - d) / 255;
    return [0.299 * k, 0.587 * k, 0.114 * k, 0, d];
  };
  return [...row(16), ...row(8), ...row(0), 0, 0, 0, 1, 0];
}

/** Retardo entre sombras (ms): cada una muestra dónde estaba el personaje hace k × LAG. */
const GHOST_LAG_MS = 45;
const GHOST_FADE_MS = 320;

interface Snap {
  t: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
  key: string;
  frame: string | number;
  flip: boolean;
  ox: number;
  oy: number;
  fallbackTint?: number;
}

/**
 * Cuatro siluetas reutilizadas (creadas una vez). Durante el desplazamiento se graba la posición real
 * del sprite en cada fotograma y la sombra k se coloca donde estaba el personaje hace (k+1) × LAG.
 * La más antigua, la más transparente. Al terminar se desvanecen.
 */
export class GhostTrail {
  private imgs: Phaser.GameObjects.Image[] = [];
  private hist: Snap[] = [];
  private baked = new Map<string, string>();
  private noFxRamp?: [number, number];
  private noFxTint = 0xffffff;
  private fadeFrom = 0;
  private active = false;
  private lag = GHOST_LAG_MS;

  constructor(private scene: Phaser.Scene) {
    for (let i = 0; i < INFERNO.dash.ghosts; i++) this.imgs.push(scene.add.image(0, 0, '__DEFAULT').setVisible(false).setTint(INFERNO.dash.tint));
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.tick, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.tick, this));
  }

  /**
   * Color de las sombras según el poder del INFERNO (INFERNO_LOOK). Sin `ramp` (fuego): el tinte multiplica los
   * colores del dibujo, como siempre. Con `ramp` [oscuro, claro] (hielo, viento, rayo): el dibujo pasa a un solo tono
   * según su luminosidad (ColorMatrix de WebGL), para que sus colores (p. ej. el rosa de Mai) no se mezclen con el
   * tinte y salgan de otro color. Sin efectos de WebGL (Canvas), el tinte.
   */
  /**
   * (07-12-2026, usuario: "en el 2v2 las sombras se desarman y salen cuadros") `noFx`: sin el ColorMatrix (preFX) de WebGL, que en el teléfono con
   * los 4 personajes dibujaba cuadros en vez de las siluetas. Se hornea el degradado de cada frame en una textura transparente.
   */
  // (09-12-2026, usuario: "en la ULTI HURACÁN las sombras eran cuadrados") también en 1v1 el ColorMatrix dibujaba cuadros en el teléfono: SIEMPRE
  // se hornea (el parámetro `noFx` queda por compatibilidad con quien lo pasa; ya no cambia nada)
  setLook(tint: number, ramp?: [number, number], _noFx = true) {
    const noFx = true;
    this.noFxRamp = noFx ? ramp : undefined;
    this.noFxTint = tint;
    for (const o of this.imgs) {
      if (o.preFX?.list.length) {
        o.preFX.clear();
        o.resetPipeline();
      }
      if (ramp && noFx) {
        // En 2v2 se usa una textura tintada previamente: evita los artefactos
        // rectangulares del filtro de color al renderizar varios personajes.
        o.clearTint();
      } else if (ramp && o.preFX) {
        o.clearTint();
        o.setTint(0xffffff);
        o.preFX.addColorMatrix().set(rampMatrix(ramp[0], ramp[1]));
      } else {
        o.clearTint();
        o.setTint(tint);
      }
    }
  }

  /**
   * Empieza el desplazamiento. `moveMs`: lo que dura el recorrido; el retardo entre sombras es
   * moveMs / (sombras + 1), así al llegar quedan repartidas por todo el camino recorrido.
   */
  begin(moveMs = GHOST_LAG_MS * (INFERNO.dash.ghosts + 1)) {
    this.lag = moveMs / (INFERNO.dash.ghosts + 1);
    this.hist = [];
    this.fadeFrom = 0;
    this.active = true;
    this.imgs.forEach((o) => o.setVisible(false).setAlpha(1));
  }

  /** Graba la posición real actual del sprite y recoloca las sombras (llamar cada fotograma del desplazamiento). */
  record(sprite: Phaser.GameObjects.Sprite | undefined, depth: number) {
    if (!this.active || !sprite || !sprite.frame) return;
    const m = sprite.getWorldTransformMatrix();
    const now = performance.now();
    const sourceKey = sprite.texture.key;
    const sourceFrame = sprite.frame.name;
    const bakedKey = this.noFxRamp ? this.bakedTexture(sourceKey, sourceFrame, this.noFxRamp) : null;
    this.hist.push({ t: now, x: m.tx, y: m.ty, sx: m.scaleX, sy: m.scaleY, rot: m.rotation, key: bakedKey ?? sourceKey, frame: sourceFrame, flip: sprite.flipX, ox: sprite.originX, oy: sprite.originY, ...(this.noFxRamp && !bakedKey ? { fallbackTint: this.noFxTint } : {}) });
    if (this.hist.length > 120) this.hist.shift();
    const n = this.imgs.length;
    for (let k = 0; k < n; k++) {
      const snap = this.at(now - (k + 1) * this.lag);
      const o = this.imgs[k];
      if (!snap || Math.hypot(snap.x - m.tx, snap.y - m.ty) < 2) {
        o.setVisible(false);
        continue;
      }
      // k = 0 la más reciente (más visible) … k = n-1 la más antigua (más transparente)
      o.setTexture(snap.key, snap.frame)
        .setOrigin(snap.ox, snap.oy)
        .setPosition(snap.x, snap.y)
        .setScale(snap.sx, snap.sy)
        .setRotation(snap.rot)
        .setFlipX(snap.flip)
        .setAlpha(INFERNO.dash.ghostAlpha[n - 1 - k] ?? 0.3)
        // profundidad según la pantalla: si la sombra quedó MÁS CERCA de la cámara que el personaje (el jugador
        // avanza hacia la red), va DELANTE de él, la más antigua la primera: sombra 4, 3, 2, 1 y luego el cuerpo.
        // Si quedó detrás (el rival avanza hacia la cámara), va detrás como siempre.
        .setDepth(snap.y > m.ty ? depth + 0.02 + k * 0.01 : depth - 0.1 - k * 0.01)
        .setVisible(true);
      if (this.noFxRamp) o.setTint(snap.fallbackTint ?? 0xffffff);
    }
  }

  /**
   * Fin del desplazamiento: se quedan donde estaban y se desvanecen suavemente. (29-11-2026, usuario: "antes de impactar se pierde el efecto")
   * `holdMs`: se quedan ENTERAS ese tiempo (hasta el impacto) y recién después se desvanecen; antes empezaban a apagarse al llegar, ~120 ms
   * antes del golpe, y en el impacto ya casi no se veían.
   */
  end(holdMs = 0) {
    if (!this.active) return;
    this.active = false;
    this.fadeFrom = performance.now() + Math.max(0, holdMs);
    this.imgs.forEach((o) => o.setData('a0', o.alpha));
  }

  get count() {
    return this.imgs.filter((o) => o.visible).length;
  }

  private at(t: number): Snap | undefined {
    // la instantánea más reciente con tiempo <= t
    for (let i = this.hist.length - 1; i >= 0; i--) if (this.hist[i].t <= t) return this.hist[i];
    return undefined;
  }

  private tick() {
    if (!this.fadeFrom) return;
    const q = (performance.now() - this.fadeFrom) / GHOST_FADE_MS;
    if (q < 0) return; // aún enteras (hasta el impacto)
    if (q >= 1) {
      this.fadeFrom = 0;
      this.imgs.forEach((o) => o.setVisible(false));
      return;
    }
    this.imgs.forEach((o) => o.visible && o.setAlpha((o.getData('a0') as number) * (1 - q)));
  }

  clear() {
    this.active = false;
    this.fadeFrom = 0;
    this.imgs.forEach((o) => o.setVisible(false));
  }

  /** Convierte una frame en una silueta con degradado conservando su canal alfa. */
  /**
   * (08-12-2026, usuario: "con NXO no se veían bien los clones al avanzar en la ULTI HURACÁN") se hornea la HOJA ENTERA una vez (con sus mismos cuadros)
   * en vez de cada cuadro al grabarlo: antes cada cuadro nuevo de la carrera hacía su getImageData en ese fotograma y las sombras salían a tirones
   * o tarde. Devuelve la textura horneada (los cuadros conservan su nombre).
   */
  private bakedTexture(key: string, _frameName: string | number, ramp: [number, number]): string | null {
    const cacheKey = `${key}|${ramp[0]}|${ramp[1]}`;
    const cached = this.baked.get(cacheKey);
    if (cached) return cached;
    if (!this.scene.textures.exists(key)) return null;
    const texture = this.scene.textures.get(key);
    const source = texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const W = source.width;
    const H = source.height;
    const outKey = `inferno-ghost-${encodeURIComponent(cacheKey)}`;
    if (this.scene.textures.exists(outKey)) {
      this.baked.set(cacheKey, outKey);
      return outKey;
    }
    const out = this.scene.textures.createCanvas(outKey, W, H);
    const ctx = out?.getContext();
    if (!out || !ctx) return null;
    try {
      ctx.drawImage(source, 0, 0);
      const pixels = ctx.getImageData(0, 0, W, H);
      const data = pixels.data;
      const channels = (color: number) => [(color >> 16) & 255, (color >> 8) & 255, color & 255];
      const dark = channels(ramp[0]);
      const light = channels(ramp[1]);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] === 0) continue;
        const q = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
        data[i] = dark[0] + (light[0] - dark[0]) * q;
        data[i + 1] = dark[1] + (light[1] - dark[1]) * q;
        data[i + 2] = dark[2] + (light[2] - dark[2]) * q;
      }
      ctx.putImageData(pixels, 0, 0);
      // los mismos cuadros (nombre, recorte y tamaño real) que la hoja original
      for (const name of texture.getFrameNames()) {
        const f = texture.get(name);
        const nf = out.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
        if (nf && f.trimmed) nf.setTrim(f.realWidth, f.realHeight, f.x, f.y, f.cutWidth, f.cutHeight);
      }
      out.refresh();
      this.baked.set(cacheKey, outKey);
      return outKey;
    } catch {
      this.scene.textures.remove(outKey);
      return null;
    }
  }
}

// ---------------------------------------------------------------- pelota de fuego
/** la esfera de fuego mide esto × la pelota (radio de la pelota en pantalla = 12 × escala) */
export const FIREBALL_SCALE = 3;
/** (17-11-2026) la BOLA DE ENERGÍA (LEGENDARIA) mide esto × la esfera de la ULTI normal */
export const ENERGY_BALL_SCALE = 1.6;
/** (17-11-2026) radio en pantalla de la BOLA DE ENERGÍA en vuelo (el mismo cálculo de InfernoFire.update): `s` = escala de perspectiva, `z` = altura */
export function energyBallRadius(s: number, z: number) {
  return FIREBALL_SCALE * 12 * s * 0.8 * (1 + Math.min(z, 220) / 700) * ENERGY_BALL_SCALE;
}
const TONGUES = 14;
/** estela de siluetas de la bola de fuego (hoja de sprites), brasas que salen por detras y su ritmo */
const TRAIL = 6;
const TRAIL_STEP = 0.042; // s entre siluetas
const EMBERS = 24;
const EMBER_RATE = 80; // brasas por segundo
interface Ember {
  o: Phaser.GameObjects.Image;
  life: number;
  max: number;
  vx: number;
  vy: number;
  s: number;
}
interface Hist {
  t: number;
  x: number;
  y: number;
  a: number;
  size: number;
}
const TONGUE_COLS = [0xff2a0a, 0xff6a12, 0xffa21a, 0xffd23a];
/**
 * Colores de lo que acompaña a la bola (con hoja de sprites) según su elemento: halo, núcleo, estela, partículas que
 * salen por detrás (`rise` = cuánto suben: el calor sube las brasas; la escarcha cae un poco) y destello del contacto.
 */
const BALL_FX_BASE: Record<Exclude<InfernoElement, 'helicopter'>, { halo: number; core: number; trail: [number, number]; bits: [number, number]; rise: number; glow: [number, number]; sparks: number[] }> = {
  // (24-11-2026) ULTI DEFAULT: esfera dorada con núcleo blanco y estela dorada
  default: { halo: 0xffb020, core: 0xffffff, trail: [0xfff1b8, 0xffc94a], bits: [0xffffff, 0xffe48a], rise: 0, glow: [0xfffbea, 0xffc94a], sparks: [0xffffff, 0xfff1b8, 0xffc94a] },
  fire: { halo: 0xff4a10, core: 0xfff1c0, trail: [0xffb347, 0xff5a1a], bits: [0xffd23a, 0xff6a12], rise: 0.8, glow: [0xfff1c8, 0xff7a1a], sparks: [0xfff2a0, 0xffa31a, 0xff3d1a] },
  apocalipsis: { halo: 0xd8160a, core: 0xfff1c0, trail: [0xff7a1a, 0xc8100a], bits: [0xffa21a, 0xff2a0a], rise: 0.8, glow: [0xfff1c8, 0xff3a1a], sparks: [0xfff2a0, 0xff6a12, 0xc8100a] }, // (13-12-2026) APOCALIPSIS
  ice: { halo: 0x2f8cff, core: 0xe6fbff, trail: [0xbff0ff, 0x4aa8ff], bits: [0xe6fbff, 0x8fdcff], rise: -0.15, glow: [0xeafcff, 0x3a9bff], sparks: [0xffffff, 0xbff0ff, 0x4aa8ff] },
  // viento: hojas verdes que flotan un poco
  wind: { halo: 0x2fd68a, core: 0xeaffe0, trail: [0xd0ffe0, 0x3fd68a], bits: [0x9cf06a, 0x5fd16f], rise: 0.35, glow: [0xf0fff0, 0x3fd68a], sparks: [0xffffff, 0xb8ff9a, 0x5fd16f] },
  // rayo: chispas eléctricas amarillas y azules que saltan sin subir
  lightning: { halo: 0x2f6bff, core: 0xfffbe0, trail: [0xbfe0ff, 0x3a7bff], bits: [0xfff36b, 0x7fc8ff], rise: 0, glow: [0xfffbe0, 0x3a7bff], sparks: [0xffffff, 0xfff36b, 0x5aa8ff] },
  // tulipán: pétalos rosados que caen despacio detrás de la estela
  tulip: { halo: 0xff5fa8, core: 0xfff0f7, trail: [0xffd0e6, 0xff8fc4], bits: [0xff9fcf, 0xffd0e6], rise: -0.1, glow: [0xfff0f7, 0xff8fc4], sparks: [0xffffff, 0xffb3d6, 0xff6fae] },
  // (17-11-2026) sombra: brillo morado y jirones oscuros que suben un poco como humo
  shadow: { halo: 0x7a2fd6, core: 0xe2c8ff, trail: [0xb27dff, 0x4a1a9e], bits: [0x9b4dff, 0x2a0a5e], rise: 0.3, glow: [0xe2c8ff, 0x9b4dff], sparks: [0xffffff, 0xd1a8ff, 0x7a2fd6] },
  // (17-11-2026) luz: chispas doradas y blancas que suben despacio
  light: { halo: 0xffc94a, core: 0xffffff, trail: [0xfff1b8, 0xffd86b], bits: [0xffffff, 0xffe48a], rise: 0.25, glow: [0xfffbea, 0xffd86b], sparks: [0xffffff, 0xfff1b8, 0xffd86b] },
  // (17-11-2026) ULTRA EFECTO: aire blanco y menta
  ultra: { halo: 0x9cf5d8, core: 0xffffff, trail: [0xffffff, 0xc8ffd8], bits: [0xffffff, 0xc8ffd8], rise: 0, glow: [0xffffff, 0x9cf5d8], sparks: [0xffffff, 0xe0fff0, 0x9cf5d8] },
  acid: { halo: 0x7dff2e, core: 0xd6ff9a, trail: [0x7dff2e, 0x57b81d], bits: [0x7dff2e, 0x8a3dff], rise: -0.2, glow: [0xd6ff9a, 0x7dff2e], sparks: [0xd6ff9a, 0x7dff2e, 0x8a3dff] },
  meteor: { halo: 0xff4a12, core: 0xfff1c2, trail: [0xff8a24, 0x9b2c12], bits: [0xffd3a0, 0xc93413], rise: 0.8, glow: [0xffd3a0, 0xff4a12], sparks: [0xfff1c2, 0xff9b3d, 0x9b2c12] },
  // (17-11-2026) RÁFAGA: amarillo lima y dorado
  barrage: { halo: 0xd8ff3a, core: 0xffffff, trail: [0xf4ffc0, 0xd8ff3a], bits: [0xffffff, 0xeaff8a], rise: 0, glow: [0xfbffe0, 0xd8ff3a], sparks: [0xffffff, 0xeaff8a, 0xd8ff3a] },
  // (17-11-2026) BOLA DE ENERGÍA: blanco y celeste
  energy: { halo: 0x5fe8ff, core: 0xffffff, trail: [0xc8f8ff, 0x5fe8ff], bits: [0xffffff, 0xc8f8ff], rise: 0, glow: [0xf0fdff, 0x5fe8ff], sparks: [0xffffff, 0xc8f8ff, 0x5fe8ff] },
  hurricane: { halo: 0xffd23f, core: 0xffffff, trail: [0xfff6b0, 0xffd23f], bits: [0xffffff, 0xe8fff0], rise: 0, glow: [0xfff6c8, 0xffd23f], sparks: [0xffffff, 0xfff1a0, 0x9cf5c8] },
};

const BALL_FX = { ...BALL_FX_BASE, helicopter: BALL_FX_BASE.lightning };

/**
 * La pelota convertida en una esfera de fuego: halo, cuerpo y núcleo luminoso + lenguas de fuego que
 * giran y laten alrededor. TODO se coloca cada fotograma en la posición de la pelota: no queda nada
 * en el aire (sin estela ni partículas). Objetos creados una vez.
 */
export class InfernoFire {
  private t = 0;
  private last = performance.now();
  private body: Phaser.GameObjects.Image[];
  private tongues: Phaser.GameObjects.Image[] = [];
  /** bola de fuego animada (hoja de sprites); si existe sustituye a la dibujada por código */
  private art?: Phaser.GameObjects.Sprite;
  /** efectos programados de la bola de fuego (solo con la hoja de sprites) */
  private ang = 0;
  private angInit = false;
  private hist: Hist[] = [];
  private trail: Phaser.GameObjects.Image[] = [];
  private artHalo?: Phaser.GameObjects.Image;
  private artCore?: Phaser.GameObjects.Image;
  /** rastro de las bolas que lo traen (BallArt.trail): detrás de la bola, mismo frame, posición y giro */
  private rastro?: Phaser.GameObjects.Sprite;
  private embers: Ember[] = [];
  private emberAcc = 0;
  /** elemento de la bola en vuelo (setElement): cambia la hoja de sprites y los colores de sus efectos */
  private el: InfernoElement = 'fire';
  /** La demo deja seguir la pelota tras romper la máquina, pero el rastro de tulipán acaba en el contacto. */
  private tulipSpent = false;
  /** (17-11-2026) ULTRA EFECTO (sin hoja): aire de ventilador gigante + pelota de tenis encima + halo menta (se crean al usarse) */
  private ultraAir?: DropZeroFx;
  private ultraBall?: Phaser.GameObjects.Container;
  private ultraFelt?: Phaser.GameObjects.Image;
  private ultraGlow?: Phaser.GameObjects.Image;
  private acidGfx?: Phaser.GameObjects.Graphics;
  private meteorGfx?: Phaser.GameObjects.Graphics;
  private acidTrail = Array.from({ length: 14 }, () => ({ x: 0, y: 0, t: 1, r: 6 }));
  private acidTrailCursor = 0;
  /** (17-11-2026) RÁFAGA (sin hoja): pelotas fantasma alrededor y detrás de la pelota real (se crean al usarse) */
  private barrage?: BarrageTrail;
  /** (17-11-2026) BOLA DE ENERGÍA (sin hoja): esfera blanca y celeste más grande (se crea al usarse) */
  private energy?: EnergyBallFx;
  /** (17-11-2026) bola del HURACÁN (se crea al usarse) */
  private hurricane?: HurricaneBallFx;
  /** (19-11-2026, usuario) tamaño de la bola del HURACÁN (× la esfera de la ULTI): 1,25 el smash final; el 1.er golpe la pone más grande (HURRICANE.firstHit.ball) */
  hurricaneScale = 1.25;
  /** (20-11-2026, usuario) sentido del giro de la bola del HURACÁN: 1 el smash final, -1 el 1.er golpe (gira al revés) */
  hurricaneSpin = 1;
  /**
   * (17-11-2026, usuario) la BOLA DE ENERGÍA sale CHICA y crece en vuelo hasta su tamaño máximo (ENERGY_BALL_SCALE) al llegar al rival:
   * `energyGrowSec` = segundos de vuelo en los que crece (el que la lanza pone su tiempo de vuelo); `energyT` = tiempo volando
   */
  energyGrowSec = 0.6;
  private energyT = 0;
  /** (24-11-2026) ULTI DEFAULT (sin hoja): halo, cuerpo y núcleo dorados + estela de 8 brillos (se crean al usarse) */
  private def?: { halo: Phaser.GameObjects.Image; body: Phaser.GameObjects.Image; core: Phaser.GameObjects.Image; trail: Phaser.GameObjects.Image[]; hist: { x: number; y: number }[] };

  constructor(private readonly scene: Phaser.Scene) {
    ensureBallAnims(scene); // animación de cada bola con hoja cargada (fuego, hielo, viento, rayo)
    if (scene.textures.exists(FIREBALL_ART.key)) this.art = scene.add.sprite(0, 0, FIREBALL_ART.key, 0).setVisible(false);
    ensureRadial(scene, GLOW, 64, [
      [0, 1],
      [0.35, 0.85],
      [0.7, 0.3],
      [1, 0],
    ]);
    ensureTongue(scene, TONGUE);
    if (this.art) {
      const add = Phaser.BlendModes.ADD;
      for (let i = 0; i < TRAIL; i++) this.trail.push(scene.add.image(0, 0, FIREBALL_ART.key, 0).setBlendMode(add).setVisible(false));
      this.artHalo = scene.add.image(0, 0, GLOW).setTint(BALL_FX.fire.halo).setBlendMode(add).setVisible(false);
      this.artCore = scene.add.image(0, 0, GLOW).setTint(BALL_FX.fire.core).setBlendMode(add).setVisible(false);
      for (let i = 0; i < EMBERS; i++) this.embers.push({ o: scene.add.image(0, 0, GLOW).setTint(0xffa21a).setBlendMode(add).setVisible(false), life: 0, max: 1, vx: 0, vy: 0, s: 1 });
    }
    this.body = [
      scene.add.image(0, 0, GLOW).setTint(0xff3a0a).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD), // halo
      scene.add.image(0, 0, GLOW).setTint(0xff5a12).setAlpha(0.98), // cuerpo (sólido)
      scene.add.image(0, 0, GLOW).setTint(0xffb02a).setBlendMode(Phaser.BlendModes.ADD), // fuego interior
      scene.add.image(0, 0, GLOW).setTint(0xfff6c8).setBlendMode(Phaser.BlendModes.ADD), // núcleo
    ];
    for (let i = 0; i < TONGUES; i++) this.tongues.push(scene.add.image(0, 0, TONGUE).setOrigin(0.5, 0.9).setTint(TONGUE_COLS[i % TONGUE_COLS.length]).setBlendMode(Phaser.BlendModes.ADD));
    this.hide();
  }

  /**
   * Elemento de la bola que se va a lanzar (llamar al empezar su vuelo): el hielo usa su hoja y colores fríos.
   * Si la hoja de ese elemento no cargó, sigue la de fuego.
   */
  /**
   * (14-12-2026, usuario) METEORO, golpe final: la pelota vuela como BOLA DE ENERGÍA ROJA (EnergyBallFx con los colores del impacto rojo),
   * sin el sprite de la bola de fuego. Lo pone MatchScene / la demostración al rematar y lo quita al terminar.
   */
  setApocEnergy(on: boolean) {
    // (14-12-2026, usuario: "sigo viendo inferno-ball") con la energía, el elemento es SIEMPRE el METEORO (si la bola estaba como otro, p. ej.
    // la de fuego por defecto de la demostración, se veía la hoja inferno-ball)
    if (on) this.setElement('apocalipsis');
    if (on === this.apocEnergy) return;
    this.hide(); // fuera la bola de fuego (o la esfera) que se estaba dibujando
    this.apocEnergy = on;
  }
  private apocEnergy = false;
  private apocEnergyFx?: EnergyBallFx;
  /** (cambio 959) disco sólido bajo la esfera del APOCALIPSIS: la pelota real no se ve a través */
  private apocCover?: Phaser.GameObjects.Arc;
  setElement(el: InfernoElement) {
    this.tulipSpent = false;
    const elArt = ballArtOf(el);
    // ULTRA EFECTO no tiene hoja: se dibuja por código (updateUltra)
    const want: InfernoElement = !elArt || this.scene.textures.exists(elArt.key) ? el : 'fire';
    if (want === this.el) return;
    this.hide(); // la bola anterior ya terminó: la nueva empieza su animación desde cero
    this.el = want;
    const ART = ballArtOf(want);
    if (!this.art || !ART) return;
    const [ox, oy] = ART.origin ?? [0.5, 0.5];
    this.art.setTexture(ART.key, 0).setOrigin(ox, oy);
    this.trail.forEach((g) => g.setTexture(ART.key, 0).setOrigin(ox, oy));
    this.artHalo?.setTint(BALL_FX[want].halo);
    this.artCore?.setTint(BALL_FX[want].core);
    if (ART.trail && this.scene.textures.exists(ART.trail.key)) {
      this.rastro ??= this.scene.add.sprite(0, 0, ART.trail.key, 0).setVisible(false);
      this.rastro.setTexture(ART.trail.key, 0).setOrigin(ox, oy);
    }
  }

  private drawing = false;

  /** Cada fotograma: `on` = la pelota vuela como INFERNO DRIVE. */
  update(ball: BallState, on: boolean, visible: boolean) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!on || !visible || this.tulipSpent) {
      if (this.drawing) this.hide();
      return;
    }
    this.drawing = true;
    this.t += dt;
    const ground = project(ball.x, ball.y, 0);
    const air = project(ball.x, ball.y, ball.z);
    const k = air.s * 0.8 * (1 + Math.min(ball.z, 220) / 700);
    const R = FIREBALL_SCALE * 12 * k;
    const d = ground.sy + 2.5; // por encima de la pelota real
    if (this.el === 'barrage') {
      this.updateBarrage(ball, air, k, d, dt);
      return;
    }
    if (this.el === 'acid') {
      this.updateArt(ball, air, R, d, dt);
      this.updateAcidDrips(air, k, d, dt);
      return;
    }
    if (this.el === 'meteor') {
      this.updateMeteor(ball, air, R, d, dt);
      return;
    }
    if (this.el === 'hurricane') {
      this.hurricane ??= new HurricaneBallFx(this.scene);
      this.hurricane.spinDir = this.hurricaneSpin;
      this.hurricane.draw(dt, air.sx, air.sy, R * this.hurricaneScale, d);
      return;
    }
    if (this.el === 'energy') {
      // (17-11-2026) BOLA DE ENERGÍA: ENERGY_BALL_SCALE veces la esfera de la ULTI normal
      this.energy ??= new EnergyBallFx(this.scene);
      this.energyT += dt;
      const gq = Math.min(1, this.energyT / Math.max(0.1, this.energyGrowSec));
      const grow = 0.3 + 0.7 * (1 - (1 - gq) * (1 - gq)); // 30 % al salir -> 100 % al llegar (nunca más)
      this.energy.draw(dt, air.sx, air.sy, R * ENERGY_BALL_SCALE * grow, d);
      return;
    }
    if (this.el === 'apocalipsis' && this.apocEnergy) {
      if (!this.apocEnergyFx) {
        this.apocEnergyFx = new EnergyBallFx(this.scene);
        this.apocEnergyFx.setPalette(APOC_BALL_COL, 2.2); // y más rayos (2,2 veces, más largos)
      }
      // (cambio 959, usuario: "en el golpe final del APOCALIPSIS se ve la pelota; la energía debe cubrirla más denso") la pelota real va con
      // realce (9003, sobre el negro) y la esfera se dibujaba debajo, a su profundidad normal: ahora por encima (APOC_COVER_DEPTH) y con un
      // núcleo SÓLIDO (sin ADD) del rojo de la energía que la tapa entera
      const dd = d + APOC_COVER_DEPTH;
      this.apocEnergyFx.draw(dt, air.sx, air.sy, R * ENERGY_BALL_SCALE, dd);
      this.apocCover ??= this.scene.add.circle(0, 0, 10, APOC_BALL_COL.light, 1);
      const pulse = 1 + Math.sin(this.t * 28) * 0.06;
      this.apocCover.setPosition(air.sx, air.sy).setRadius(Math.max(6, R * 1.25 * pulse)).setDepth(dd - 0.02).setVisible(true);
      return;
    }
    if (this.el === 'default') {
      this.updateDefault(air, R, d);
      return;
    }
    if (isProceduralBall(this.el)) {
      this.updateUltra(air, k, d, dt);
      return;
    }
    if (this.art) {
      this.updateArt(ball, air, R, d, dt);
      return;
    }
    const pulse = 1 + Math.sin(this.t * 31) * 0.05 + Math.sin(this.t * 17) * 0.04;
    const [halo, body, inner, core] = this.body;
    halo.setPosition(air.sx, air.sy).setDisplaySize(R * 3.1 * pulse, R * 3.1 * pulse).setDepth(d).setVisible(true);
    // lenguas de fuego alrededor de toda la esfera: giran y laten (cada una a su ritmo)
    const spin = this.t * 2.6;
    for (let i = 0; i < TONGUES; i++) {
      const o = this.tongues[i];
      const a = spin + (i / TONGUES) * Math.PI * 2;
      const flick = 0.75 + 0.35 * Math.sin(this.t * (9 + (i % 5) * 2.3) + i * 1.7);
      const len = R * (0.95 + 0.5 * flick);
      const r0 = R * 0.62;
      o.setPosition(air.sx + Math.cos(a) * r0, air.sy + Math.sin(a) * r0)
        .setRotation(a + Math.PI / 2)
        .setDisplaySize(R * 0.62, len)
        .setAlpha(0.6 + 0.35 * flick)
        .setDepth(d + 0.005 + (i % 2) * 0.002)
        .setVisible(true);
    }
    body.setPosition(air.sx, air.sy).setDisplaySize(R * 2.05 * pulse, R * 2.05 * pulse).setDepth(d + 0.01).setVisible(true);
    inner.setPosition(air.sx, air.sy).setDisplaySize(R * 1.6, R * 1.6).setDepth(d + 0.011).setVisible(true);
    core.setPosition(air.sx, air.sy).setDisplaySize(R * (0.95 + 0.08 * Math.sin(this.t * 45)), R * (0.95 + 0.08 * Math.sin(this.t * 45))).setDepth(d + 0.012).setVisible(true);
  }

  /**
   * Bola de fuego con la hoja de sprites. El dibujo tiene la lengua de fuego ARRIBA: se gira para que la cola vaya
   * siempre DETRAS (contra el avance en pantalla). Efectos por codigo: halo que late, nucleo caliente, estela de
   * siluetas (cometa) y brasas que salen por detras.
   */
  private updateArt(ball: BallState, air: { sx: number; sy: number }, R: number, d: number, dt: number) {
    const art = this.art!;
    // direccion del avance en pantalla (la velocidad de la pelota proyectada un instante despues)
    const nx = project(ball.x + ball.vx * 0.04, ball.y + ball.vy * 0.04, ball.z + ball.vz * 0.04);
    const vx = nx.sx - air.sx, vy = nx.sy - air.sy;
    const sp = Math.hypot(vx, vy);
    if (sp > 0.05) {
      const target = Math.atan2(-vx, vy); // la punta del dibujo (arriba) apunta contra el avance
      if (!this.angInit) {
        this.ang = target;
        this.angInit = true;
      } else {
        const df = Math.atan2(Math.sin(target - this.ang), Math.cos(target - this.ang));
        this.ang += df * (1 - Math.exp(-dt * 16));
      }
    }
    const bx = sp > 0.05 ? -vx / sp : 0, by = sp > 0.05 ? -vy / sp : 1; // hacia atras
    const pulse = 1 + 0.05 * Math.sin(this.t * 26) + 0.03 * Math.sin(this.t * 13);
    const ART: BallArt = ballArtOf(this.el) ?? FIREBALL_ART;
    const P = BALL_FX[this.el];
    const size = ((R * 2) / ART.fill) * pulse;
    const [dw, dh] = ballDims(ART, size);
    const rot = ART.rot ?? 0;
    // halo y núcleo: del tamaño de una bola cuadrada (en las alargadas `size` es el alto de toda la estela)
    const glow = ART.cellH ? ((R * 2) / 0.6) * pulse : size;
    const first = !art.visible;
    if (first) art.play(ART.anim, true);
    // halo grande que late
    this.artHalo!.setPosition(air.sx, air.sy).setDisplaySize(glow * 1.9, glow * 1.9).setAlpha(0.5 + 0.2 * Math.sin(this.t * 21)).setDepth(d - 0.02).setVisible(true);
    // estela: siluetas de posiciones anteriores, cada vez mas chicas y tenues
    const now = performance.now() / 1000;
    this.hist.push({ t: now, x: air.sx, y: air.sy, a: this.ang, size });
    while (this.hist.length > 2 && now - this.hist[0].t > TRAIL * TRAIL_STEP + 0.2) this.hist.shift();
    const frame = art.frame.name;
    for (let i = 0; i < TRAIL; i++) {
      const g = this.trail[i];
      if (ART.ghosts === false) {
        g.setVisible(false);
        continue;
      }
      const want = now - (i + 1) * TRAIL_STEP;
      let h: Hist | undefined;
      for (let j = this.hist.length - 1; j >= 0; j--) {
        if (this.hist[j].t <= want) {
          h = this.hist[j];
          break;
        }
      }
      if (!h || Math.hypot(h.x - air.sx, h.y - air.sy) < 1.5) {
        g.setVisible(false);
        continue;
      }
      const f = 1 - (i + 1) / (TRAIL + 1);
      const [gw, gh] = ballDims(ART, h.size * (0.55 + 0.4 * f));
      g.setFrame(frame).setPosition(h.x, h.y).setRotation(h.a + rot).setDisplaySize(gw, gh).setAlpha(0.5 * f).setTint(i < 2 ? P.trail[0] : P.trail[1]).setDepth(d - 0.01).setVisible(true);
    }
    // el rastro (si la bola lo trae): detrás de la bola, en su mismo frame, sitio y giro
    if (ART.trail && this.rastro) {
      this.rastro.setFrame(frame).setPosition(air.sx, air.sy).setRotation(this.ang + rot).setDisplaySize(dw, dh).setDepth(d - 0.005).setVisible(true);
    }
    // la bola
    art.setPosition(air.sx, air.sy).setRotation(this.ang + rot).setDisplaySize(dw, dh).setDepth(d).setVisible(true);
    // nucleo caliente encima (parpadea)
    this.artCore!.setPosition(air.sx, air.sy).setDisplaySize(glow * 0.42, glow * 0.42).setAlpha(0.55 + 0.3 * Math.sin(this.t * 38)).setDepth(d + 0.01).setVisible(true);
    // brasas que salen por detras
    this.emberAcc += dt * EMBER_RATE;
    while (this.emberAcc >= 1) {
      this.emberAcc -= 1;
      const e = this.embers.find((q) => q.life <= 0);
      if (!e) break;
      const side = (Math.random() - 0.5) * R * 1.1;
      const px = air.sx + bx * R * (0.3 + Math.random() * 0.5) - by * side;
      const py = air.sy + by * R * (0.3 + Math.random() * 0.5) + bx * side;
      const spd = R * (2.2 + Math.random() * 3.2);
      e.max = e.life = 0.3 + Math.random() * 0.3;
      e.vx = bx * spd + (Math.random() - 0.5) * R * 1.2;
      e.vy = by * spd + (Math.random() - 0.5) * R * 1.2 - R * P.rise; // fuego: el calor las sube; hielo: la escarcha cae un poco
      e.s = R * (0.14 + Math.random() * 0.22);
      e.o.setPosition(px, py).setTint(Math.random() < 0.5 ? P.bits[0] : P.bits[1]).setVisible(true);
    }
    for (const e of this.embers) {
      if (e.life <= 0) continue;
      e.life -= dt;
      if (e.life <= 0) {
        e.o.setVisible(false);
        continue;
      }
      const k = e.life / e.max;
      e.o.setPosition(e.o.x + e.vx * dt, e.o.y + e.vy * dt).setDisplaySize(e.s * (0.4 + k), e.s * (0.4 + k)).setAlpha(0.95 * k).setDepth(d + 0.005);
    }
  }

  /**
   * (17-11-2026) ULTRA EFECTO: la pelota de tenis NORMAL (tapa el núcleo de color de la pelota real) envuelta en el aire de
   * ventilador del DROP SHOT 0 en grande (DropZeroFx con ULTRA_AIR), detrás de ella, y un halo menta que late.
   */
  private updateUltra(air: { sx: number; sy: number }, k: number, d: number, dt: number) {
    const sc = this.scene;
    if (!this.ultraAir) this.ultraAir = new DropZeroFx(sc, ULTRA_AIR);
    this.ensureTennisBall();
    this.ultraGlow!.setTint(BALL_FX.ultra.halo);
    const pulse = 1 + 0.08 * Math.sin(this.t * 24);
    this.ultraGlow!.setPosition(air.sx, air.sy).setDisplaySize(120 * k * pulse, 120 * k * pulse).setAlpha(0.45 + 0.15 * Math.sin(this.t * 18)).setDepth(d - 0.03).setVisible(true);
    this.ultraAir.drawAt(dt, air.sx, air.sy, k, d - 0.02);
    this.ultraAir.gfx.setVisible(true);
    if (this.ultraFelt) this.ultraFelt.rotation += dt * 14; // la pelota gira con el efecto
    this.ultraBall!.setPosition(air.sx, air.sy).setScale(k).setDepth(d + 0.01).setVisible(true);
  }

  /** METEORITOS: esfera de fuego y cola de brasas dibujadas en una Graphics reutilizada. */
  private updateMeteor(ball: BallState, air: { sx: number; sy: number }, R: number, d: number, dt: number) {
    const p = BALL_FX.meteor;
    const next = project(ball.x + ball.vx * 0.04, ball.y + ball.vy * 0.04, ball.z + ball.vz * 0.04);
    const angle = Math.atan2(next.sy - air.sy, next.sx - air.sx);
    const pulse = 1 + 0.06 * Math.sin(this.t * 27);
    const g = this.meteorGfx ??= this.scene.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    g.clear().setPosition(air.sx, air.sy).setRotation(angle).setDepth(d - 0.025).setVisible(true);
    g.fillStyle(0x791f12, 0.7).fillTriangle(-R * 0.35, -R * 0.7, -R * 3.1, -R * 0.3, -R * 1.2, 0);
    g.fillStyle(0xff5a18, 0.82).fillTriangle(-R * 0.35, -R * 0.5, -R * 2.7, 0, -R * 0.35, R * 0.5);
    g.fillStyle(0xffc27a, 0.9).fillCircle(-R * 2.1, -R * 0.22, R * 0.24);
    g.fillStyle(0xc93413, 0.95).fillCircle(-R * 1.55, R * 0.34, R * 0.31);
    const [halo, body, inner, core] = this.body;
    halo.setTint(p.halo).setPosition(air.sx, air.sy).setDisplaySize(R * 3 * pulse, R * 3 * pulse).setDepth(d - 0.02).setVisible(true);
    body.setTint(0x9b2c12).setPosition(air.sx, air.sy).setDisplaySize(R * 2.05 * pulse, R * 2.05 * pulse).setDepth(d + 0.01).setVisible(true);
    inner.setTint(0xff6a18).setPosition(air.sx, air.sy).setDisplaySize(R * 1.55 * pulse, R * 1.55 * pulse).setDepth(d + 0.011).setVisible(true);
    core.setTint(p.core).setPosition(air.sx, air.sy).setDisplaySize(R * (0.9 + 0.07 * Math.sin(this.t * 40)), R * (0.9 + 0.07 * Math.sin(this.t * 40))).setDepth(d + 0.012).setVisible(true);
    for (let i = 0; i < this.tongues.length; i++) {
      const o = this.tongues[i], a = angle + Math.PI + (i / this.tongues.length) * Math.PI * 2;
      const flick = 0.8 + 0.25 * Math.sin(this.t * (11 + i) + i * 1.7);
      o.setTint(i % 2 ? 0xff9b24 : 0xc93413).setPosition(air.sx + Math.cos(a) * R * 0.58, air.sy + Math.sin(a) * R * 0.58)
        .setRotation(a + Math.PI / 2).setDisplaySize(R * 0.55, R * (1.25 + flick * 0.55)).setAlpha(0.82).setDepth(d + 0.005).setVisible(true);
    }
  }

  /** El sprite muestra la esfera ilustrada; este Graphics persistente añade únicamente sus goterones de estela. */
  private updateAcidDrips(air: { sx: number; sy: number }, k: number, d: number, dt: number) {
    const sc = this.scene;
    const g = this.acidGfx ??= sc.add.graphics().setBlendMode(Phaser.BlendModes.NORMAL);
    const fresh = this.acidTrail[this.acidTrailCursor];
    fresh.x = air.sx; fresh.y = air.sy; fresh.t = 0; fresh.r = 6 + Math.random() * 4;
    this.acidTrailCursor = (this.acidTrailCursor + 1) % this.acidTrail.length;
    g.clear();
    for (const p of this.acidTrail) {
      p.t += dt;
      const a = Math.max(0, 0.82 * (1 - p.t / 0.5));
      if (a) {
        const dx = p.x - air.sx, dy = p.y - air.sy + p.t * 16;
        const bead = p.r * k * (0.55 + a * 0.6);
        g.fillStyle(p.t < 0.14 ? 0x7dff2e : 0x57b81d, a).fillEllipse(dx, dy, bead, bead * 1.5);
        g.fillStyle(0xd6ff9a, a * 0.6).fillEllipse(dx - bead * 0.16, dy - bead * 0.18, bead * 0.34, bead * 0.52);
        if (p.r > 8) g.fillStyle(0x8a3dff, a * 0.9).fillCircle(dx + bead * 0.18, dy + bead * 0.12, bead * 0.2);
      }
    }
    // Una cinta breve y segmentada une las gotas recién nacidas; se fragmenta al envejecer.
    for (let age = 1; age < 6; age++) {
      const newer = this.acidTrail[(this.acidTrailCursor - age + this.acidTrail.length) % this.acidTrail.length];
      const older = this.acidTrail[(this.acidTrailCursor - age - 1 + this.acidTrail.length) % this.acidTrail.length];
      const fade = Math.max(0, 1 - Math.max(newer.t, older.t) / 0.22);
      if (fade <= 0) continue;
      g.lineStyle(Math.max(1.2, k * (7 - age * 0.65)), age % 3 === 0 ? 0xbaff76 : 0x7dff2e, 0.62 * fade)
        .beginPath().moveTo(newer.x - air.sx, newer.y - air.sy).lineTo(older.x - air.sx, older.y - air.sy).strokePath();
    }
    this.ultraGlow ??= sc.add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD);
    const pulse = 1 + 0.08 * Math.sin(this.t * 24);
    this.ultraGlow.setTint(0x7dff2e).setPosition(air.sx, air.sy).setDisplaySize(52 * k * pulse, 52 * k * pulse).setAlpha(0.5 + 0.14 * Math.sin(this.t * 18)).setDepth(d - 0.03).setVisible(true);
    g.setPosition(air.sx, air.sy).setDepth(d - 0.015).setVisible(true);
  }

  /**
   * (17-11-2026) Pelota de tenis NORMAL encima de la real (tapa su núcleo de color) + halo (ULTRA EFECTO y RÁFAGA la
   * comparten; se crean una vez).
   */
  private ensureTennisBall() {
    if (this.ultraBall) return;
    const sc = this.scene;
    this.ultraGlow = sc.add.image(0, 0, GLOW).setBlendMode(Phaser.BlendModes.ADD);
    const c = sc.add.container(0, 0);
    if (sc.textures.exists('ball-felt') && sc.textures.exists('ball-shade')) {
      // las texturas de la pelota del partido (objects/Ball.ts makeBallArt): mismo dibujo y tamaño
      this.ultraFelt = sc.add.image(0, 0, 'ball-felt').setDisplaySize(19.6, 19.6);
      c.add([sc.add.circle(0, 0, 12, 0x0a1638), this.ultraFelt, sc.add.image(0, 0, 'ball-shade').setDisplaySize(19.6, 19.6)]);
    } else {
      const g = sc.add.graphics();
      drawTennisBall(g, 9.8);
      c.add(g);
    }
    this.ultraBall = c;
  }

  /**
   * (17-11-2026) RÁFAGA: la pelota real va en el CENTRO como siempre (pelota de tenis normal + halo lima) y detrás y alrededor
   * las pelotas fantasma por su mismo camino (BarrageTrail, en perspectiva). Solo visual.
   */
  private updateBarrage(ball: BallState, air: { sx: number; sy: number }, k: number, d: number, dt: number) {
    this.barrage ??= new BarrageTrail(this.scene);
    this.ensureTennisBall();
    this.barrage.draw(dt, ball.x, ball.y, ball.z, d - 0.02);
    const pulse = 1 + 0.08 * Math.sin(this.t * 24);
    this.ultraGlow!.setTint(BALL_FX.barrage.halo).setPosition(air.sx, air.sy).setDisplaySize(90 * k * pulse, 90 * k * pulse).setAlpha(0.4 + 0.15 * Math.sin(this.t * 18)).setDepth(d - 0.03).setVisible(true);
    if (this.ultraFelt) this.ultraFelt.rotation += dt * 16;
    this.ultraBall!.setPosition(air.sx, air.sy).setScale(k).setDepth(d + 0.01).setVisible(true);
  }

  /**
   * (24-11-2026, usuario) ULTI DEFAULT: esfera dorada grande (más que la carga máxima, menos que las de la Tienda) con núcleo blanco que
   * late y una estela dorada de 8 brillos que se achican detrás. Todo por código, sin hoja.
   */
  private updateDefault(air: { sx: number; sy: number }, R: number, d: number) {
    const sc = this.scene;
    const add = Phaser.BlendModes.ADD;
    const P = BALL_FX.default;
    this.def ??= {
      halo: sc.add.image(0, 0, GLOW).setTint(P.halo).setBlendMode(add),
      body: sc.add.image(0, 0, GLOW).setTint(0xffd86b),
      core: sc.add.image(0, 0, GLOW).setTint(P.core).setBlendMode(add),
      trail: Array.from({ length: 8 }, (_, i) => sc.add.image(0, 0, GLOW).setTint(i % 2 ? P.trail[1] : P.trail[0]).setBlendMode(add)),
      hist: [],
    };
    const D = this.def;
    // (26-11-2026, usuario) un poco más grande (+15 %): tiene que verse más que la bola del ESPECIAL
    R *= 1.15;
    const pulse = 1 + 0.06 * Math.sin(this.t * 22);
    D.hist.unshift({ x: air.sx, y: air.sy });
    if (D.hist.length > 24) D.hist.length = 24;
    D.trail.forEach((o, i) => {
      const h = D.hist[Math.min(D.hist.length - 1, (i + 1) * 3)];
      const f = 1 - (i + 1) / (D.trail.length + 1);
      o.setPosition(h.x, h.y).setDisplaySize(R * 2.2 * f, R * 2.2 * f).setAlpha(0.55 * f).setDepth(d - 0.03).setVisible(D.hist.length > 3);
    });
    D.halo.setPosition(air.sx, air.sy).setDisplaySize(R * 2.9 * pulse, R * 2.9 * pulse).setAlpha(0.6).setDepth(d - 0.02).setVisible(true);
    D.body.setPosition(air.sx, air.sy).setDisplaySize(R * 1.7, R * 1.7).setAlpha(0.95).setDepth(d + 0.01).setVisible(true);
    D.core.setPosition(air.sx, air.sy).setDisplaySize(R * 1.05 * pulse, R * 1.05 * pulse).setDepth(d + 0.012).setVisible(true);
  }

  private hide() {
    this.drawing = false;
    if (this.def) {
      this.def.halo.setVisible(false);
      this.def.body.setVisible(false);
      this.def.core.setVisible(false);
      this.def.trail.forEach((o) => o.setVisible(false));
      this.def.hist.length = 0;
    }
    this.barrage?.hide();
    this.energy?.hide();
    this.apocEnergyFx?.hide();
    this.apocCover?.setVisible(false);
    this.hurricane?.hide();
    this.energyT = 0;
    this.ultraAir?.hide();
    for (const p of this.acidTrail) p.t = 1;
    this.acidTrailCursor = 0;
    this.acidGfx?.setVisible(false);
    this.meteorGfx?.setVisible(false);
    this.ultraGlow?.setVisible(false);
    this.ultraBall?.setVisible(false);
    this.body.forEach((o) => o.setVisible(false));
    this.tongues.forEach((o) => o.setVisible(false));
    if (this.art?.visible) {
      this.art.stop().setVisible(false);
      this.trail.forEach((o) => o.setVisible(false));
      this.rastro?.setVisible(false);
      this.artHalo?.setVisible(false);
      this.artCore?.setVisible(false);
      this.embers.forEach((e) => {
        e.life = 0;
        e.o.setVisible(false);
      });
      this.hist.length = 0;
      this.angInit = false;
      this.emberAcc = 0;
    }
  }

  clear() {
    this.apocEnergy = false; // (cambio 984) la energía roja del APOCALIPSIS es solo de su golpe final: no queda para la bola siguiente
    this.hide();
  }

  /** Oculta la bola ilustrada de tulipán tras golpear la máquina de la demo; la pelota física sigue su recorrido. */
  hideTulipAfterImpact() {
    if (this.el !== 'tulip') return;
    this.tulipSpent = true;
    this.hide();
  }

  /** Objetos visibles (pruebas). */
  get visibleParts() {
    return this.body.filter((o) => o.visible).length + this.tongues.filter((o) => o.visible).length + (this.art?.visible ? 1 : 0) + (this.ultraBall?.visible ? 1 : 0) + (this.acidGfx?.visible ? 1 : 0) + (this.meteorGfx?.visible ? 1 : 0);
  }
}

// ---------------------------------------------------------------- impacto, vibración y sonido
/**
 * Brillo de energía + chispas en el punto de contacto (mundo), con los colores del elemento de la bola. Con hielo, en
 * vez de chispas redondas: esquirlas y un copo de nieve (iceBurst).
 */
export function infernoImpactFx(scene: Phaser.Scene, x: number, y: number, k: number, el: InfernoElement = 'fire') {
  const P = BALL_FX[el];
  // brillo de energía suave (sin anillos ni contornos)
  ensureRadial(scene, GLOW, 64, [
    [0, 1],
    [0.35, 0.85],
    [0.7, 0.3],
    [1, 0],
  ]);
  for (const [col, size, delay] of [
    [P.glow[0], 110, 0],
    [P.glow[1], 150, 40],
  ] as const) {
    const glow = scene.add.image(x, y, GLOW).setTint(col).setDisplaySize(size * k, size * k).setDepth(3650).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: glow, scale: glow.scale * 2.2, alpha: 0, delay, duration: 320, ease: 'Cubic.easeOut', onComplete: () => glow.destroy() });
  }
  if (el === 'ice') {
    iceBurst(scene, x, y, k, P.sparks);
    return;
  }
  if (el === 'lightning' || el === 'helicopter') {
    zapBurst(scene, x, y, k);
    return;
  }
  if (el === 'wind') {
    leafBurst(scene, x, y, k);
    return;
  }
  if (el === 'ultra') {
    airBurst(scene, x, y, k);
    return;
  }
  if (el === 'barrage') {
    barrageFan(scene, x, y, k); // (17-11-2026) RÁFAGA: abanico de pelotas que salen de la raqueta
    return;
  }
  if (el === 'acid') {
    acidRacketSplash(scene, x, y, k);
    return;
  }
  if (el === 'energy') {
    // (09-12-2026, usuario) BOLA DE ENERGÍA: sin los aros y rayos blancos y celestes; el golpe lo dibuja el sprite de la ULTI (ultiImpactFx, de quien llama) y aquí queda solo el brillo
    return;
  }
  if (el === 'hurricane') {
    hurricaneBurst(scene, x, y, k); // (17-11-2026) HURACÁN: aros amarillos y ráfagas de viento
    return;
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const d = Phaser.Math.FloatBetween(60, 150) * Math.max(0.6, k);
    const sp = scene.add.circle(x, y, Phaser.Math.FloatBetween(3, 6), Phaser.Utils.Array.GetRandom(P.sparks), 1).setDepth(3651).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: sp, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, alpha: 0, scale: 0.3, duration: Phaser.Math.Between(320, 520), ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });
  }
}

/**
 * Golpe de hielo en la raqueta: esquirlas (rombos alargados, sin círculos) que salen disparadas girando y un copo de
 * nieve de 6 brazos que se abre y se desvanece en el punto de contacto. Objetos de vida corta (~17).
 */
function iceBurst(scene: Phaser.Scene, x: number, y: number, k: number, cols: number[]) {
  const kk = Math.max(0.6, k);
  const ADD = Phaser.BlendModes.ADD;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.15, 0.15);
    const d = Phaser.Math.FloatBetween(60, 150) * kk;
    const L = Phaser.Math.FloatBetween(10, 20) * kk;
    const W = Phaser.Math.FloatBetween(3, 5) * kk;
    // rombo con su caja en (0,0)-(W,L): el origen 0,5 lo deja centrado en (x, y); el eje largo apunta hacia fuera
    const shard = scene.add
      .polygon(x, y, [W / 2, 0, W, L / 2, W / 2, L, 0, L / 2], Phaser.Utils.Array.GetRandom(cols), 1)
      .setRotation(a + Math.PI / 2)
      .setDepth(3651)
      .setBlendMode(ADD);
    scene.tweens.add({
      targets: shard,
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d * 0.7,
      rotation: shard.rotation + Phaser.Math.FloatBetween(-1.2, 1.2),
      scaleY: 0.4,
      alpha: 0,
      duration: Phaser.Math.Between(320, 520),
      ease: 'Cubic.easeOut',
      onComplete: () => shard.destroy(),
    });
  }
  const R = 34 * kk;
  const flake = scene.add.graphics({ x, y }).setDepth(3652).setBlendMode(ADD);
  for (const [w, col, alpha] of [
    [6, 0x8fdcff, 0.5],
    [2.5, 0xffffff, 1],
  ] as const) {
    flake.lineStyle(w * kk, col, alpha);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      flake.lineBetween(0, 0, ca * R, sa * R);
      for (const at of [0.45, 0.7]) {
        const bx = ca * R * at;
        const by = sa * R * at;
        const bl = R * 0.25;
        flake.lineBetween(bx, by, bx + Math.cos(ang + 0.7) * bl, by + Math.sin(ang + 0.7) * bl);
        flake.lineBetween(bx, by, bx + Math.cos(ang - 0.7) * bl, by + Math.sin(ang - 0.7) * bl);
      }
    }
  }
  flake.setScale(0.3);
  scene.tweens.add({ targets: flake, scale: 1.5, angle: 30, alpha: 0, duration: 460, ease: 'Cubic.easeOut', onComplete: () => flake.destroy() });
}

/** Golpe de RAYO en la raqueta: rayos en zigzag que salen del contacto y parpadean 3 veces (sin chispas redondas). */
function zapBurst(scene: Phaser.Scene, x: number, y: number, k: number) {
  const kk = Math.max(0.6, k);
  const g = scene.add.graphics().setDepth(3651).setBlendMode(Phaser.BlendModes.ADD);
  const draw = () => {
    g.clear();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.6;
      const L = Phaser.Math.FloatBetween(55, 120) * kk;
      for (const [w, col, al] of [
        [7, 0x2f6bff, 0.35],
        [3.5, 0x7fd4ff, 0.85],
        [1.8, 0xffffff, 1],
      ] as const) {
        g.lineStyle(w * kk, col, al).beginPath().moveTo(x, y);
        for (let j = 1; j <= 4; j++) {
          const o = j < 4 ? (Math.random() - 0.5) * 18 * kk : 0;
          g.lineTo(x + Math.cos(a) * (L * j) / 4 - Math.sin(a) * o, y + (Math.sin(a) * (L * j) / 4 + Math.cos(a) * o) * 0.75);
        }
        g.strokePath();
      }
    }
  };
  draw();
  scene.time.delayedCall(60, draw);
  scene.time.delayedCall(120, draw);
  scene.time.delayedCall(190, () => g.destroy());
}

/** Golpe de VIENTO en la raqueta: hojas que salen girando y un aro de aire. */
function leafBurst(scene: Phaser.Scene, x: number, y: number, k: number) {
  const kk = Math.max(0.6, k);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.2, 0.2);
    const d = Phaser.Math.FloatBetween(60, 140) * kk;
    const leaf = scene.add.ellipse(x, y, 12 * kk, 5 * kk, Phaser.Utils.Array.GetRandom([0x5fd16f, 0x3fa85a, 0xb8ff9a]), 1).setDepth(3651).setRotation(a);
    scene.tweens.add({ targets: leaf, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, rotation: a + Phaser.Math.FloatBetween(3, 7), alpha: 0, duration: Phaser.Math.Between(340, 520), ease: 'Cubic.easeOut', onComplete: () => leaf.destroy() });
  }
  const ring = scene.add.ellipse(x, y, 40 * kk, 30 * kk).setStrokeStyle(4 * kk, 0xe0ffe8, 0.9).setDepth(3651).setBlendMode(Phaser.BlendModes.ADD);
  scene.tweens.add({ targets: ring, scale: 3.6, angle: 120, alpha: 0, duration: 360, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
}

/** (17-11-2026) Golpe de ULTRA EFECTO en la raqueta: aros de aire blancos y menta que se abren + líneas de aire en espiral. */
function airBurst(scene: Phaser.Scene, x: number, y: number, k: number) {
  const kk = Math.max(0.6, k);
  const ADD = Phaser.BlendModes.ADD;
  for (let i = 0; i < 3; i++) {
    const ring = scene.add.circle(x, y, 22 * kk).setStrokeStyle((6 - i * 1.5) * kk, i % 2 ? 0x9cf5d8 : 0xffffff, 0.95).setDepth(3651).setBlendMode(ADD);
    scene.tweens.add({ targets: ring, scale: 4.5 + i, alpha: 0, delay: i * 50, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }
  const g = scene.add.graphics({ x, y }).setDepth(3652).setBlendMode(ADD);
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    const pts: { x: number; y: number }[] = [];
    for (let j = 0; j <= 6; j++) {
      const r = (18 + j * 11) * kk;
      const a = a0 + j * 0.14;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8 });
    }
    g.lineStyle(3 * kk, i % 3 ? 0xffffff : 0xc8ffd8, 0.9).strokePoints(pts, false);
  }
  g.setScale(0.4);
  scene.tweens.add({ targets: g, scale: 1.7, angle: 70, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => g.destroy() });
}

/** Salpicadura compacta en abanico al contacto de la raqueta. */
function acidRacketSplash(scene: Phaser.Scene, x: number, y: number, k: number) {
  const kk = Math.max(0.6, k);
  for (let i = 0; i < 13; i++) {
    const a = -Math.PI * 0.9 + (i / 12) * Math.PI * 0.8, d = Phaser.Math.FloatBetween(34, 78) * kk;
    const drop = scene.add.ellipse(x, y, Phaser.Math.FloatBetween(5, 9) * kk, Phaser.Math.FloatBetween(8, 14) * kk, i % 5 === 0 ? 0x8a3dff : 0x7dff2e, 1).setRotation(a + Math.PI / 2).setDepth(3652);
    scene.tweens.add({ targets: drop, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, scale: 0.2, alpha: 0, duration: Phaser.Math.Between(240, 390), ease: 'Cubic.easeOut', onComplete: () => drop.destroy() });
  }
}

/** Vibración breve de la cámara del mundo que se reduce sola (el HUD va en otra cámara). */
export function infernoShake(scene: Phaser.Scene) {
  const lvl = shakeLevel();
  if (lvl <= 0) return;
  const I = INFERNO.shake.intensity * lvl;
  const cam = scene.cameras.main;
  cam.shake(INFERNO.shake.ms, I, true, (_c: Phaser.Cameras.Scene2D.Camera, p: number) => {
    cam.shakeEffect.intensity.set(I * (1 - p), I * (1 - p));
  });
  try {
    navigator.vibrate?.(INFERNO.hapticMs);
  } catch {
    /* sin vibración */
  }
}

function audio(scene: Phaser.Scene): AudioContext | null {
  const ctx = (scene.sound as unknown as { context?: AudioContext }).context;
  if (!ctx) return null;
  if (ctx.state === 'suspended') ctx.resume().catch(() => undefined);
  return ctx;
}

function tone(ctx: AudioContext, f0: number, f1: number, at: number, dur: number, type: OscillatorType, vol: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.08, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(ctx.destination);
  o.start(at);
  o.stop(at + dur + 0.02);
}

let chargeSnd: Phaser.Sound.BaseSound | null = null;

/** Carga de energía (1 s ascendente), desplazamiento (silbido) e impacto (golpe grave). */
/** largo máximo del sonido de golpe de la ULTI (ms): los archivos más largos se cortan con un desvanecido */
const ULTI_SOUND_MAX_MS = 2600;
/** inicio (s) del sonido dentro del archivo: se salta el silencio inicial */
const ULTI_SOUND_SEEK: Record<string, number> = { 'ulti-fuego': 0.95 };
/** volumen por archivo (el de fuego viene más fuerte que los otros) */
const ULTI_SOUND_VOL: Record<string, number> = { 'ulti-fuego': 0.8 };

/**
 * Suena un archivo de golpe de ULTI recortado (salta su silencio inicial y se desvanece a los ULTI_SOUND_MAX_MS). false = no está cargado.
 * (20-11-2026) también lo usa el golpe del ESPECIAL DRAGÓN con ulti-fuego (MatchScene.hitFx, powerDemo).
 */
export function playUltiFile(scene: Phaser.Scene, key: string, volume = 1): boolean {
  if (!scene.cache.audio.exists(key)) return false;
  // (13-11-2026) ulti-fuego.mp3 dura 9,6 s (las otras ~2-3 s): seguía sonando mucho después del golpe. Se corta a
  // ULTI_SOUND_MAX_MS con un desvanecido corto. Reloj real (la cinemática pausa el reloj de la escena).
  // ulti-fuego.mp3 (14-11-2026): ~1 s de SILENCIO al inicio (sonaba tarde), el fuego REPETIDO dos veces (a los 1 y 5,3 s)
  // y más fuerte que los otros. Se salta el silencio (ULTI_SOUND_SEEK) y se corta antes de la repetición.
  const snd = scene.sound.add(key, { volume: (ULTI_SOUND_VOL[key] ?? 1) * volume });
  snd.play({ seek: ULTI_SOUND_SEEK[key] ?? 0 });
  const fadeAt = ULTI_SOUND_MAX_MS - 400;
  window.setTimeout(() => {
    if (!snd.isPlaying) return;
    const t0 = performance.now();
    const v0 = (snd as Phaser.Sound.WebAudioSound).volume ?? 1;
    const fade = () => {
      const k = 1 - (performance.now() - t0) / 400;
      if (k <= 0 || !snd.isPlaying) {
        snd.stop();
        snd.destroy();
        return;
      }
      (snd as Phaser.Sound.WebAudioSound).setVolume?.(k * v0);
      requestAnimationFrame(fade);
    };
    fade();
  }, fadeAt);
  snd.once('complete', () => snd.destroy());
  return true;
}

/**
 * Golpe de los ESPECIALES legendarios que suenan con el archivo de una ULTI (recortado con playUltiFile): DRAGÓN y LAVA = ulti-fuego
 * (10-12-2026, usuario: LAVA igual que DRAGÓN), KRAKEN = ulti-hielo (10-12-2026, usuario). '' = el sonido de siempre.
 */
export function specialUltiSound(el?: string): string {
  return el === 'dragon' || el === 'lava' ? 'ulti-fuego' : el === 'kraken' ? 'ulti-hielo' : '';
}

export const infernoSound = {
  charge(scene: Phaser.Scene) {
    // mp3 cargando (se corta al golpear); si falta, el zumbido sintetizado de siempre
    if (scene.cache.audio.exists('cargando')) {
      chargeSnd?.destroy();
      chargeSnd = scene.sound.add('cargando', { volume: 0.8 });
      chargeSnd.play();
      return;
    }
    const c = audio(scene);
    if (!c) return;
    tone(c, 90, 520, c.currentTime, 1.0, 'sawtooth', 0.05);
    tone(c, 180, 1040, c.currentTime, 1.0, 'triangle', 0.035);
  },
  dash(scene: Phaser.Scene) {
    const c = audio(scene);
    if (!c) return;
    tone(c, 1400, 300, c.currentTime, 0.28, 'sawtooth', 0.04);
  },
  /** `volume`: multiplicador (14-12-2026, usuario: el METEORO sube el del golpe al cielo, 1,35) */
  impact(scene: Phaser.Scene, el?: InfernoElement, volume = 1) {
    chargeSnd?.stop();
    chargeSnd?.destroy();
    chargeSnd = null;
    // golpe de la ULTI: el suyo si el poder lo tiene (fuego, rayo); si no, el inferno.mp3 genérico (cargado en MatchScene.preload).
    // Si falta el archivo, el golpe sintetizado de siempre
    // (18-11-2026) ULTRA EFECTO: ulti-epica-1; HURACÁN (smash final): ulti-legendaria-1; SOMBRA y LUZ: ulti-sombra-luz
    const own = el === 'fire' || el === 'apocalipsis' ? 'ulti-fuego' : (el === 'lightning' || el === 'helicopter') ? 'ulti-rayo' : el === 'ice' ? 'ulti-hielo' : el === 'ultra' || el === 'acid' ? 'ulti-epica-1' : el === 'hurricane' ? 'ulti-legendaria-1' : el === 'energy' ? 'ulti-legendaria-energia' : el === 'shadow' || el === 'light' ? 'ulti-sombra-luz' : '';
    const key = own && scene.cache.audio.exists(own) ? own : 'inferno-hit';
    if (playUltiFile(scene, key, volume)) return;
    const c = audio(scene);
    if (!c) return;
    tone(c, 160, 40, c.currentTime, 0.45, 'square', 0.12);
    tone(c, 900, 120, c.currentTime, 0.25, 'sawtooth', 0.06);
  },
};
