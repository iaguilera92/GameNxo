import Phaser from 'phaser';
import { VIEW, project } from '../view/projection';
import { COURT, NET_X } from '../config';
import { jumpCrack } from './defensiveFx';
import { wingsLand, wingsTakeoff } from './fireWings';

/**
 * METEORO (DEFENSIVO LEGENDARIO, id fijo `slowmo`; 09-12-2026, pedido del usuario: reemplaza a TIEMPO LENTO): el personaje salta MUY alto,
 * queda un instante sobre la pelota y cae en picada como un meteoro de fuego; la caída sacude la cancha (explosión, grietas) y devuelve.
 * Solo efectos dibujados (círculos y elipses con ADD), sin preFX/postFX. Lo usan el partido (tú, el rival online y el 2v2 online) y la demo.
 */
type FxStage = Pick<Phaser.Scene, 'add' | 'tweens'>;
const ADD = Phaser.BlendModes.ADD;
const rand = Phaser.Math.FloatBetween;

/**
 * Tiempos y medidas (s y unidades de cancha). `rise` = parte del vuelo subiendo (llega sobre la pelota a la altura `height`); el resto
 * es la caída en picada (rápida, acelerando).
 */
export const METEOR = { airMin: 0.55, airMax: 0.9, height: 300, rise: 0.62 } as const;

/** Posición del meteoro a `k` (0..1) del vuelo: sube en diagonal hasta quedar sobre el punto y cae en vertical. `falling` = ya en picada. */
export function meteorPose(from: { x: number; y: number }, to: { x: number; y: number }, k: number) {
  const M = METEOR;
  if (k < M.rise) {
    const u = k / M.rise;
    const e = 1 - (1 - u) * (1 - u);
    return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, lift: M.height * e, falling: false };
  }
  const v = (k - M.rise) / (1 - M.rise);
  return { x: to.x, y: to.y, lift: M.height * (1 - v * v), falling: true };
}

/**
 * (09-12-2026, usuario) cuadro del SALTO del SUPER SMASH (clip smash-power, NxoActor.rematePose) a `k` (0..1) del vuelo: 1 = agachado (el arranque),
 * 2 = despegando / subiendo, 3 = en el aire hasta caer. Lo usan el METEORO y las ALAS DE FUEGO (tú, el rival online y la demo).
 */
export function superJumpFrame(k: number): 2 | 3 {
  // (09-12-2026, usuario) en el aire: sube con el cuadro 4 de golpes-8 y, pasada la mitad (ya bajando hacia la pelota), el cuadro 3. Los cuadros 1 y 2
  // (de pie y agachado) van ANTES de despegar (SUPER_JUMP_PREP) y el golpe sigue con los demás cuadros
  return k < 0.5 ? 3 : 2;
}
/** (09-12-2026, usuario) antes de despegar: cuadro 1 (`f1Ms`) y el cuadro 2 quieto (`holdMs`, simula el salto); en s */
export const SUPER_JUMP_PREP = { f1: 0.12, hold: 0.5 } as const;
export const SUPER_JUMP_PREP_S = SUPER_JUMP_PREP.f1 + SUPER_JUMP_PREP.hold;
/** (10-12-2026, usuario) METEORO: el cuadro 2 (agachado) se queda 0,3 s antes de despegar con el 4 (las ALAS siguen con SUPER_JUMP_PREP) */
export const METEOR_PREP = { f1: 0.12, hold: 0.5 } as const; // (10-12-2026, usuario) el cuadro 2 se queda 0,5 s (antes 0,3), con zoom y pantalla oscura
export const METEOR_PREP_S = METEOR_PREP.f1 + METEOR_PREP.hold;

/** Pone en `ch` el cuadro del salto si cambió (`last` guarda el último); sin la hoja del SUPER SMASH no hace nada (queda la pose de siempre). */
export function applySuperJump(ch: { rematePose(frame: number): boolean }, k: number, last: { f: number }) {
  const f = superJumpFrame(k);
  if (f === last.f) return;
  last.f = f;
  ch.rematePose(f);
}

/** Despegue: el de las ALAS DE FUEGO (anillos de fuego y columna) con un destello anaranjado más alto. Coordenadas de CANCHA. */
export function meteorTakeoff(st: FxStage, x: number, y: number) {
  wingsTakeoff(st, x, y);
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  const col = st.add.rectangle(p.sx, p.sy - 90 * k, 40 * k, 180 * k, 0xffb060, 0.55).setDepth(p.sy + 1).setBlendMode(ADD);
  st.tweens.add({ targets: col, scaleX: 0.15, scaleY: 2.2, y: col.y - 90 * k, alpha: 0, duration: 340, ease: 'Quad.easeOut', onComplete: () => col.destroy() });
}

/**
 * Estela de fuego del meteoro (llamar cada fotograma del vuelo): brasas que se quedan donde pasó el personaje y se apagan. En la caída son más
 * y más grandes (la bola de fuego). `x, y, lift` = el personaje en la cancha; `depth` = la suya.
 */
export function meteorTrail(st: FxStage, x: number, y: number, lift: number, depth: number, falling: boolean) {
  const p = project(x, y, lift + 60);
  const k = project(x, y).s * VIEW.CHAR_K;
  const n = falling ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const r = (falling ? rand(14, 24) : rand(8, 13)) * k;
    const c = st.add.circle(p.sx + rand(-14, 14) * k, p.sy + rand(-30, 30) * k, r, Phaser.Utils.Array.GetRandom([0xff3c0a, 0xff7a1a, 0xffb030, 0xffe68a]), 0.85).setDepth(depth - 0.3).setBlendMode(ADD);
    st.tweens.add({ targets: c, y: c.y - (falling ? rand(30, 70) : rand(8, 20)) * k, scale: 0.2, alpha: 0, duration: rand(260, 460), ease: 'Quad.easeOut', onComplete: () => c.destroy() });
  }
  if (falling) {
    // núcleo brillante que envuelve al personaje mientras cae
    const core = st.add.ellipse(p.sx, p.sy, 70 * k, 110 * k, 0xffd27a, 0.35).setDepth(depth + 0.2).setBlendMode(ADD);
    st.tweens.add({ targets: core, scale: 1.4, alpha: 0, duration: 160, ease: 'Quad.easeOut', onComplete: () => core.destroy() });
  }
}

/** Caída del meteoro: la explosión de las ALAS DE FUEGO, grietas más grandes, una onda ancha y una lluvia de chispas. Coordenadas de CANCHA. */
export function meteorLand(st: FxStage, x: number, y: number) {
  wingsLand(st, x, y);
  const p = project(x, y);
  const k = p.s * VIEW.CHAR_K;
  jumpCrack(st, p.sx, p.sy, k * 1.5);
  const wave = st.add.ellipse(p.sx, p.sy, 120 * k, 40 * k).setStrokeStyle(10 * k, 0xff7a1a, 0.9).setDepth(p.sy - 0.4).setBlendMode(ADD);
  st.tweens.add({ targets: wave, scale: 4.2, alpha: 0, duration: 560, ease: 'Cubic.easeOut', onComplete: () => wave.destroy() });
  for (let i = 0; i < 14; i++) {
    const a = rand(-Math.PI, 0);
    const sp = rand(90, 200) * k;
    const s = st.add.circle(p.sx, p.sy - 20 * k, rand(3, 6) * k, Math.random() < 0.5 ? 0xffe68a : 0xff5a14, 1).setDepth(p.sy + 3).setBlendMode(ADD);
    st.tweens.add({ targets: s, x: p.sx + Math.cos(a) * sp, y: p.sy - 20 * k + Math.sin(a) * sp * 0.8, alpha: 0, scale: 0.3, duration: rand(420, 720), ease: 'Quad.easeOut', onComplete: () => s.destroy() });
  }
}
/**
 * (14-12-2026, usuario) DEVOLUCIÓN del IMPACTO (DEFENSIVO 'slowmo'): cae casi en el MEDIO del cuadro de saque del rival (antes se iba al fondo).
 * La MISMA en el partido (MeteorCtl.aimReturn) y en EN ACCIÓN de PERSONALIZAR / Tienda (powerDemo): solo cambia que allá recibe una máquina.
 * `side` = lado del cuadro (+1 / -1) respecto del centro `latC`; `halfW` = media anchura de la cancha (singles).
 */
export const IMPACT_RETURN = {
  /** fracción de la distancia red - línea de saque (0,538 de la red al fondo: SERVICE_LINE_K) donde bota: el medio del cuadro */
  depth: 0.5,
  serviceLineK: 0.538,
  /** fracción de la media anchura hacia el lado elegido: el medio del cuadro (entre la línea central y la lateral) */
  lateral: 0.5,
} as const;
export function impactReturnTarget(side: number, latC: number, halfW: number) {
  const R = IMPACT_RETURN;
  return { x: NET_X + (COURT.right - NET_X) * R.serviceLineK * R.depth, y: latC + (side >= 0 ? 1 : -1) * halfW * R.lateral };
}
