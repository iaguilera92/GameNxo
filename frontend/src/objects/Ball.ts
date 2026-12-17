import Phaser from 'phaser';
import { ALLEY, BOUNCE_DAMP, COURT, GRAVITY, HIT_MAX_Z, NET_BALL_CLEARANCE, NET_X, NET_Y_MAX, NET_Y_MIN, SERVE, netTapeHeight } from '../config';
import { C } from '../ui/theme';
import { project } from '../view/projection';
import type { SmashPower } from '../domain/smashPowers';
import { SMASH_LOOK } from '../fx/smashFx';
import { SPIN_SERVE_FX } from '../fx/shotFx';
import { type TrailFx, type TrailLook, TrailParticles, drawRibbon } from '../fx/ballTrailFx';
import { shapeDisc, shapeStar } from '../fx/shapeTex';

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** rebote propio de este golpe (p.ej. cortita cargada); por defecto BOUNCE_DAMP */
  damp?: number;
  /** frenado horizontal al botar; por defecto 0.88 */
  fric?: number;
  /** aceleración lateral (saque con efecto): curva en el aire y 'patada' al botar */
  ay?: number;
  /** gravedad propia de ESTE vuelo (el GLOBO DISPARADO sube mucho más alto en el mismo tiempo); por defecto GRAVITY. Vuelve a la normal al botar */
  g?: number;
  /**
   * DROP SHOT 0 (14-11-2026): efecto hacia atrás. Al BOTAR, la pelota se devuelve por encima de la red hacia quien la tiró
   * (velocidad de vuelta = `back` × DROP_ZERO.backSpeed). Se borra al botar y queda `backBounced` (lo lee la escena: punto).
   */
  back?: number;
  backBounced?: boolean;
  /**
   * (17-12-2026, usuario) golpe del COMBO de AGILIDAD aplanado (aimNoLob): si roza la cinta NO se queda en la red, pasa ROZÁNDOLA y sigue con
   * su impulso (un poco más lenta). Se borra con el golpe siguiente (aimShot).
   */
  cord?: boolean;
}

/** (17-12-2026, usuario) altura máxima del golpe del COMBO de AGILIDAD: como mucho la de un golpe normal (~110), nunca un globo */
export const NO_LOB_APEX = 130;
/**
 * (17-12-2026, usuario: "no debe salir globo con el COMBO de AGILIDAD, como máximo un golpe normal; mejor que toque la red y siga") apunta
 * como aimShot y, si el arco pasa de NO_LOB_APEX (pegado a la red, aimShot alarga el vuelo hasta pasar la cinta), apunta sin alargarlo
 * (vuelo directo) y marca `cord`: si roza la cinta, pasa y sigue. Para el jugador y el rival.
 */
/** (17-12-2026) ¿el vuelo que sale ahora pasa sobre la cinta? (sin red por delante, o ya pasada: true) */
export function clearsNet(s: BallState): boolean {
  if (!s.vx || (NET_X - s.x) / s.vx <= 0) return true;
  const t = (NET_X - s.x) / s.vx;
  const y = s.y + s.vy * t + 0.5 * (s.ay ?? 0) * t * t;
  const z = s.z + s.vz * t - 0.5 * (s.g ?? GRAVITY) * t * t;
  return z >= netTapeHeight(y) + NET_BALL_CLEARANCE;
}

/** punto más alto del vuelo que sale ahora */
export const apexOf = (s: BallState) => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);

export function aimNoLob(s: BallState, tx: number, ty: number, speed: number, netMargin = 18): void {
  aimShot(s, tx, ty, speed, netMargin);
  if (apexOf(s) <= NO_LOB_APEX) return;
  aimShot(s, tx, ty, speed, netMargin, 1);
  s.cord = true;
}

/** DROP SHOT 0: velocidad horizontal de la vuelta y altura con la que vuelve a pasar sobre la red */
export const DROP_ZERO = { backSpeed: 240, netClear: 22, maxVz: 520 };

/** Error forzado al agotarse el reloj: sale del lado de quien golpea y alcanza la malla. */
export function aimNetFault(s: BallState, dir: 1 | -1) {
  s.x = dir > 0 ? Math.min(s.x, NET_X - 8) : Math.max(s.x, NET_X + 8);
  s.z = Math.max(12, s.z);
  const dx = NET_X - s.x;
  const y = Math.max(NET_Y_MIN + 12, Math.min(NET_Y_MAX - 12, s.y));
  const t = Math.max(0.12, Math.abs(dx) / 700);
  s.vx = dx / t;
  s.vy = (y - s.y) / t;
  s.vz = (netTapeHeight(y) * 0.55 - s.z + 0.5 * GRAVITY * t * t) / t;
  s.ay = s.g = s.back = s.damp = s.fric = undefined;
  s.backBounced = undefined;
}

/** Se abre un poco por la línea lateral más cercana al destino del tiro original. */
export function aimOutFault(s: BallState, dir: 1 | -1, wide: boolean): boolean {
  const mid = (COURT.top + COURT.bottom) / 2;
  const gravity = s.g ?? GRAVITY;
  const t = (s.vz + Math.sqrt(s.vz * s.vz + 2 * gravity * Math.max(0, s.z))) / gravity;
  const intendedY = s.y + s.vy * t + 0.5 * (s.ay ?? 0) * t * t;
  const intendedDepth = dir * (s.x + s.vx * t - NET_X);
  const margin = (wide ? ALLEY : 0) + 18;
  const y = intendedY < mid ? COURT.top - margin : COURT.bottom + margin;
  const depth = Math.max(145, Math.min(365, intendedDepth));
  const shot = { ...s, x: dir > 0 ? Math.min(s.x, NET_X - 8) : Math.max(s.x, NET_X + 8), z: Math.max(12, s.z) };
  const dx = NET_X + dir * depth - shot.x;
  const dy = y - shot.y;
  // Si no hay espacio para una salida natural, el error termina en la malla.
  if (Math.abs(dy) > Math.abs(dx) * 0.85) return false;
  const speed = Math.max(550, Math.min(820, Math.hypot(s.vx, s.vy)));
  aimShot(shot, NET_X + dir * depth, y, speed, 8);
  if (Math.abs(dx / shot.vx) > 1.25) return false;
  Object.assign(s, shot);
  return true;
}

export type BallEvent = 'bounce' | 'net' | null;
export interface NetCrossing { y: number; clearance?: number }

/** Avanza la física de una pelota (también se usa para predicción). */
export function stepBall(s: BallState, dt: number, crossing?: NetCrossing): BallEvent {
  if (crossing) crossing.clearance = undefined;
  const prevX = s.x;
  const prevY = s.y;
  const prevZ = s.z;
  const vy0 = s.vy;
  const vz0 = s.vz;
  const ay = s.ay ?? 0;
  const G = s.g ?? GRAVITY;
  // parábola exacta en cada paso: la pelota sigue la misma trayectoria a cualquier FPS (la que calcula aimShot). Antes
  // (z con la velocidad del principio del paso) a FPS bajos volaba más y botaba más lejos de donde se apuntó.
  s.x += s.vx * dt;
  s.y += vy0 * dt + 0.5 * ay * dt * dt;
  s.z += vz0 * dt - 0.5 * G * dt * dt;
  s.vz -= G * dt;
  if (ay) s.vy += ay * dt;

  // Evalúa la parábola al cruzar la red, no en la posición al final del paso.
  const crossed = (prevX <= NET_X && s.x > NET_X) || (prevX >= NET_X && s.x < NET_X);
  if (crossed) {
    const t = (NET_X - prevX) / s.vx;
    const y = prevY + vy0 * t + 0.5 * ay * t * t;
    const z = prevZ + vz0 * t - 0.5 * G * t * t;
    const rolling = prevZ <= 0 && vz0 <= 0;
    if (y >= NET_Y_MIN && y <= NET_Y_MAX && (z >= 0 || rolling)) {
      const clearance = Math.max(0, z) - netTapeHeight(y) - NET_BALL_CLEARANCE;
      if (clearance < 0 && s.cord) {
        // golpe aplanado del COMBO de AGILIDAD: roza la cinta y sigue (sobre la cinta, un poco más lenta y algo hacia arriba)
        s.cord = undefined;
        s.z = Math.max(s.z, netTapeHeight(y) + NET_BALL_CLEARANCE + 2);
        s.vx *= 0.8;
        s.vz = Math.max(s.vz, 60);
      } else if (clearance < 0) {
        s.x = NET_X - Math.sign(s.vx) * 6;
        s.y = y;
        s.z = Math.max(0, z);
        s.vx *= -0.15;
        s.vy = (vy0 + ay * t) * 0.3;
        s.vz = vz0 - G * t;
        return 'net';
      }
      if (crossing) {
        crossing.y = y;
        crossing.clearance = clearance;
      }
    }
  }

  if (s.z <= 0 && s.vz < 0) {
    // el bote es donde z llegó a 0, no al final del paso: con pasos largos (FPS bajos) la pelota ya iba hasta 25
    // unidades más allá y un saque que tocaba la línea se cantaba falta. Rodando (ya en el suelo) no se retrocede.
    if (prevZ > 0 || vz0 > 0) {
      // instante exacto del bote dentro del paso: prevZ + vz0·t − ½·g·t² = 0
      const t = Math.min(dt, (vz0 + Math.sqrt(vz0 * vz0 + 2 * G * prevZ)) / G);
      s.x = prevX + s.vx * t;
      s.y = prevY + vy0 * t + 0.5 * ay * t * t;
      s.vz = vz0 - G * t;
      s.vy = vy0 + ay * t;
    }
    s.z = 0;
    if (s.back) {
      // DROP SHOT 0: bota y vuelve hacia atrás, pasando de nuevo sobre la red
      const dir = s.vx > 0 ? -1 : 1;
      const v = DROP_ZERO.backSpeed * s.back;
      const t = Math.max(0.06, Math.abs(s.x - NET_X) / v);
      s.vx = dir * v;
      s.vy *= 0.3;
      const netY = s.y + s.vy * t;
      s.vz = Math.min(DROP_ZERO.maxVz, (netTapeHeight(netY) + NET_BALL_CLEARANCE + DROP_ZERO.netClear + 0.5 * GRAVITY * t * t) / t);
      s.g = undefined;
      s.ay = undefined;
      s.back = undefined;
      s.backBounced = true;
      return 'bounce';
    }
    // tras un vuelo con gravedad propia (globo disparado) el bote es el de un globo normal: la velocidad de caída se reescala
    // (09-12-2026) damp > 1 = "rebote natural del primer bote" (ESPECIAL en la red: vuela con gravedad propia para caer corto y rápido, y esa gravedad
    // le quitaba casi todo el bote): el valor es 1 + la restitución, se aplica SIN el reescalado por la gravedad y solo en ese bote (después, el normal).
    // Ningún otro golpe usa damp > 1 (van de 0,12 a 0,62); viaja por la red en BallWire.damp.
    const nat = s.damp !== undefined && s.damp > 1;
    s.vz = -s.vz * (nat ? s.damp! - 1 : (s.damp ?? BOUNCE_DAMP) * (s.g ? GRAVITY / s.g : 1));
    if (nat) s.damp = undefined;
    s.g = undefined;
    if (s.ay) {
      // el efecto se transforma en un bote abierto hacia el lado
      s.vy += s.ay * SERVE.spinKick;
      s.ay = undefined;
    }
    const f = s.fric ?? 0.88;
    s.vx *= f;
    s.vy *= f;
    if (s.vz < 40) s.vz = 0;
    return 'bounce';
  }
  return null;
}

/**
 * Calcula la velocidad de salida para que la pelota, saliendo de `from`,
 * bote en `target`, a una velocidad horizontal aproximada `speed`,
 * garantizando que pase la red con un margen.
 */
/**
 * `maxStretch`: cuánto puede alargarse el vuelo (× el tiempo base) para pasar la red. Sin tope, un golpe desde muy abajo
 * acababa en un globo gigante; con tope (p. ej. el SAQUE), si no alcanza a pasar se va a la red, como en el tenis real.
 */
/**
 * (25-11-2026, usuario) Tiro con CAÍDA (como un liftado): llega a (tx, ty) en `T` s pasando la red con su margen gracias a una
 * gravedad PROPIA mayor (sube poco y cae en picada tras la red). Para destinos muy cerca de la red (saque a la fila de abajo),
 * donde un tiro normal tendría que ir en globo. Si con la gravedad normal ya pasa, queda como un tiro normal. La gravedad propia
 * dura hasta el bote (stepBall la quita y ajusta el rebote).
 */
export function aimDipShot(from: BallState, tx: number, ty: number, T: number, netMargin = 6): void {
  const dx = tx - from.x;
  const dy = ty - from.y;
  aimShot(from, tx, ty, Math.hypot(dx, dy) / T, netMargin, 1); // velocidades base en T (sin alargar el vuelo)
  const tn = (NET_X - from.x) / (dx / T);
  if (!(tn > 0 && tn < T)) return;
  const netY = Math.max(NET_Y_MIN, Math.min(NET_Y_MAX, from.y + dy * (tn / T)));
  const need = netTapeHeight(netY) + NET_BALL_CLEARANCE + netMargin;
  // altura en la red: z0·(1 − tn/T) + g·tn·(T − tn)/2 ≥ need
  const g = Math.max(GRAVITY, (2 * (need - from.z * (1 - tn / T))) / (tn * (T - tn)));
  from.vz = (0.5 * g * T * T - from.z) / T;
  if (g > GRAVITY) from.g = g;
}

export function aimShot(from: BallState, tx: number, ty: number, speed: number, netMargin = 18, maxStretch = Infinity): void {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const dist = Math.hypot(dx, dy);
  let T = Math.max(0.35, dist / speed);
  const tMax = T * maxStretch;
  for (let i = 0; i < 25 && T * 1.08 <= tMax; i++) {
    const vx = dx / T;
    const vz = (0.5 * GRAVITY * T * T - from.z) / T;
    const tn = (NET_X - from.x) / vx;
    const zn = from.z + vz * tn - 0.5 * GRAVITY * tn * tn;
    const netY = from.y + dy * (tn / T);
    if (tn <= 0 || tn >= T || netY < NET_Y_MIN || netY > NET_Y_MAX || zn > netTapeHeight(netY) + NET_BALL_CLEARANCE + netMargin) break;
    T *= 1.08;
  }
  // cada golpe nuevo vuelve al bote normal
  from.damp = undefined;
  from.fric = undefined;
  from.ay = undefined;
  from.g = undefined;
  from.back = undefined;
  from.backBounced = undefined;
  from.cord = undefined;
  from.vx = dx / T;
  from.vy = dy / T;
  from.vz = (0.5 * GRAVITY * T * T - from.z) / T;
}

/** `wide` (2v2, 19-11-2026): cancha de DOBLES, con los pasillos laterales (ALLEY). */
export function isInCourt(x: number, y: number, wide = false) {
  const m = wide ? ALLEY : 0;
  return x >= COURT.left && x <= COURT.right && y >= COURT.top - m && y <= COURT.bottom + m;
}

/**
 * Busca un punto cómodo de golpeo en el lado `side` ('near' = jugador, x < red),
 * al menos `minT` segundos en el futuro. Preferencia: tras el primer bote.
 * Devuelve null si la pelota no llegará a ese lado.
 */
export function predictIntercept(b: BallState, side: 'near' | 'far', alreadyBounced: boolean, minT = 0.3): { x: number; y: number } | null {
  const s = { ...b };
  const onSide = () => (side === 'near' ? s.x < NET_X - 30 : s.x > NET_X + 30);
  let bounces = alreadyBounced ? 1 : 0;
  let fallback: { x: number; y: number } | null = null;
  const dt = 1 / 120;
  for (let t = 0; t < 4; t += dt) {
    const ev = stepBall(s, dt);
    if (ev === 'net') return null;
    if (ev === 'bounce') bounces++;
    if (bounces >= 2) break;
    if (t < minT || !onSide()) continue;
    if (bounces >= 1 && s.z < HIT_MAX_Z * 0.7) return { x: s.x, y: s.y };
    if (!fallback && s.z < HIT_MAX_Z * 0.8) fallback = { x: s.x, y: s.y };
  }
  return fallback;
}

/** Tipo de golpe: define el color de la estela. */
export type ShotKind = 'normal' | 'drop' | 'lob' | 'side' | 'power';
const TRAIL_COLOR: Record<ShotKind, number> = {
  normal: 0xffffff, // sin uso: el golpe normal no deja estela salvo con un estilo equipado (Ball.update)
  drop: 0xffffff, // corta: blanca (la única con estela blanca)
  lob: 0xffd23f, // globo: amarillo (jugador y rival)
  side: 0x6ec1ff, // cruzada izquierda/derecha: sin uso sin estilo (09-12-2026, como el normal)
  power: 0xff7a1e, // smash: naranja
};
const COMBO_SPIN_COLOR = 0x63ffc2;
/** Verde de la pasiva de efecto, también usado por el saque con efecto. */
const SPIN_SERVE_COLOR = 0x63ffc2;
/** (02-12-2026) estela del COMBO de FUERZA (rojo de la pasiva) */
const COMBO_STRENGTH_COLOR = 0xff4d5e;
/** (03-12-2026) estela del COMBO de PRECISIÓN: el morado de su pasiva (characterPassives) */
const COMBO_PRECISION_COLOR = 0xa66bff;
/** (usuario) el color del COMBO (la estrella): con la figura al 100 % el rastro es arcoíris sobre este dorado */
const COMBO_STAR_COLOR = 0xfff6cf;
/** (usuario: que se vea un poco más) rastro de la ESTRELLA: ancho (FUERZA = 2), brillo, tamaño y frecuencia de sus destellos (s) */
const STAR_TRAIL = { width: 1.45, boost: 1.1, spark: 1.35, sparkEvery: 0.03 }; // (usuario: "más estrella, más blanco y brillo") casi blanco dorado

/** Color base del fieltro (amarillo verdoso de pelota de tenis). */
const BALL_FELT = 0xd7f53a;
export const BALL_FELT_KEY = 'ball-felt';
export const BALL_SHADE_KEY = 'ball-shade';

/**
 * Arte de la pelota, dibujado una vez por código (canvas 64 x 64):
 *   ball-felt   fieltro: degradado amarillo verdoso + pelusa + las dos costuras blancas curvas (gira en el render)
 *   ball-shade  volumen fijo encima: brillo arriba a la izquierda y sombra abajo a la derecha
 */
export function makeBallArt(scene: Phaser.Scene) {
  const N = 64;
  const R = N / 2;
  if (!scene.textures.exists(BALL_FELT_KEY)) {
    const t = scene.textures.createCanvas(BALL_FELT_KEY, N, N);
    if (t) {
      const ctx = t.getContext();
      ctx.save();
      ctx.beginPath();
      ctx.arc(R, R, R, 0, Math.PI * 2);
      ctx.clip();
      const g = ctx.createRadialGradient(R * 0.8, R * 0.75, 2, R, R, R);
      g.addColorStop(0, '#eefe7a');
      g.addColorStop(0.55, '#d7f53a');
      g.addColorStop(1, '#a9c91e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, N, N);
      // pelusa del fieltro: puntitos claros y oscuros
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,200,0.22)' : 'rgba(90,110,0,0.16)';
        ctx.fillRect(Math.random() * N, Math.random() * N, 1.4, 1.4);
      }
      // costuras: dos curvas en "S" opuestas, como una pelota real
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(R * 0.18, -2);
      ctx.bezierCurveTo(R * 0.95, R * 0.55, R * 0.95, R * 1.45, R * 0.18, N + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(N - R * 0.18, -2);
      ctx.bezierCurveTo(N - R * 0.95, R * 0.55, N - R * 0.95, R * 1.45, N - R * 0.18, N + 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,140,20,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(R * 0.18 + 3, -2);
      ctx.bezierCurveTo(R * 0.95 + 3, R * 0.55, R * 0.95 + 3, R * 1.45, R * 0.18 + 3, N + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(N - R * 0.18 - 3, -2);
      ctx.bezierCurveTo(N - R * 0.95 - 3, R * 0.55, N - R * 0.95 - 3, R * 1.45, N - R * 0.18 - 3, N + 2);
      ctx.stroke();
      ctx.restore();
      t.refresh();
    }
  }
  if (!scene.textures.exists(BALL_SHADE_KEY)) {
    const t = scene.textures.createCanvas(BALL_SHADE_KEY, N, N);
    if (t) {
      const ctx = t.getContext();
      ctx.save();
      ctx.beginPath();
      ctx.arc(R, R, R, 0, Math.PI * 2);
      ctx.clip();
      // sombra: borde inferior derecho más oscuro (volumen)
      const sh = ctx.createRadialGradient(R * 0.7, R * 0.6, R * 0.3, R, R, R * 1.05);
      sh.addColorStop(0, 'rgba(0,0,0,0)');
      sh.addColorStop(0.7, 'rgba(20,40,0,0.10)');
      sh.addColorStop(1, 'rgba(20,40,0,0.45)');
      ctx.fillStyle = sh;
      ctx.fillRect(0, 0, N, N);
      // brillo especular arriba a la izquierda
      const hi = ctx.createRadialGradient(R * 0.62, R * 0.55, 0, R * 0.62, R * 0.55, R * 0.5);
      hi.addColorStop(0, 'rgba(255,255,255,0.85)');
      hi.addColorStop(0.45, 'rgba(255,255,255,0.25)');
      hi.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hi;
      ctx.fillRect(0, 0, N, N);
      ctx.restore();
      t.refresh();
    }
  }
}

/** Pelota visual: sprite + sombra + estela + fuego. */
/**
 * (03-12-2026, usuario: "la pelota hace una curva para acomodarse") tras el golpe, la pelota visible repite EXACTAMENTE el camino de la real
 * (mismo recorrido, con su efecto) con un pequeño atraso, y lo recupera yendo un poco más rápido (REPLAY_RATE): nunca se corre hacia un lado.
 */
const REPLAY_RATE = 1.45;

export class Ball {
  readonly s: BallState = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };
  readonly shadow: Phaser.GameObjects.Ellipse;
  readonly sprite: Phaser.GameObjects.Container;
  private trail: Phaser.GameObjects.Graphics;
  private fxParts: TrailParticles;
  private history: { x: number; y: number; col: number }[] = [];
  private guide: Phaser.GameObjects.Graphics;
  private kind: ShotKind = 'normal';
  /** golpe cargado: estela más ancha e intensa */
  private charged = false;
  private core: Phaser.GameObjects.Arc;
  /** golpe potente en vuelo (bola de fuego) */
  power = false;
  /** 0 = sin fuego, 1 = encendida (smash armado), 2 = bola de fuego */
  private fire = 0;
  private fireTimer = 0;
  /** estela reforzada tras un golpe potente: 0..1, se apaga sola */
  private boost = 0;
  private boostColor = 0xffffff;
  /** true = sin estela ni partículas de fuego propias (otro efecto dibuja la pelota, p. ej. INFERNO DRIVE) */
  quietFx = false;
  /** giro extra del fieltro (rad/s) aunque la pelota esté quieta (DUELO RED: la pelota del aro gira en el sitio) */
  spinExtra = 0;
  private comboSpinDirection = 0;
  private spinServeTrail = false;
  private spinServeOrbit?: Phaser.GameObjects.Image;
  private comboSpinRings: Phaser.GameObjects.Graphics;
  /** (02-12-2026, usuario) COMBO de FUERZA: estela roja el DOBLE de ancha, brasas y la pelota algo más grande (hasta el próximo golpe) */
  private comboStrength = false;
  private strengthTimer = 0;
  setComboStrength(on: boolean) {
    if (on !== this.comboStrength) this.history = [];
    this.comboStrength = on;
  }

  /** (03-12-2026, usuario) COMBO de PRECISIÓN: estela del color de su pasiva (morado) hasta el próximo golpe */
  /**
   * (usuario) rastro del golpe del COMBO: figura al 100 % = el de la ESTRELLA (arcoíris, el color del COMBO); si no, del color de la pasiva.
   * Manda sobre los rastros propios de cada pasiva. Se quita con el siguiente golpe (setKind)
   */
  private comboTrail: { color: number; star: boolean } | null = null;
  setComboTrail(color: number | null, star = false) {
    this.history = [];
    this.comboTrail = color === null ? null : { color, star };
  }
  private comboPrecision = false;
  setComboPrecision(on: boolean) {
    if (on !== this.comboPrecision) this.history = [];
    this.comboPrecision = on;
  }

  get comboSpinActive() {
    return this.comboSpinDirection !== 0;
  }
  /** (17-12-2026) ¿esta pelota es el golpe de un COMBO (cualquier pasiva)? Hasta el próximo golpe */
  get comboShot() {
    return this.comboTrail !== null || this.comboSpinActive || this.comboStrength || this.comboPrecision;
  }

  /** (25-11-2026) se suma a la profundidad del dibujo (nivel 1: la pelota por encima del oscurecido de la guía) */
  depthBoost = 0;
  constructor(private scn: Phaser.Scene) {
    this.shadow = scn.add.ellipse(0, 0, 30, 12, 0x000000, 0.5).setDepth(1);
    this.guide = scn.add.graphics().setDepth(2);
    this.trail = scn.add.graphics();
    this.fxParts = new TrailParticles(scn.add.graphics()); // partículas del efecto de pelota equipado (fx/ballTrailFx.ts)
    this.sprite = scn.add.container(0, 0);
    makeBallArt(scn);
    const outline = scn.add.circle(0, 0, 12, C.outline);
    // núcleo de color: solo se ve con la pelota prendida (SMASH: fuego / hielo); normal = el fieltro
    this.core = scn.add.circle(0, 0, 9.6, BALL_FELT).setVisible(false);
    // pelota de tenis: fieltro con costuras que GIRA (render) + sombreado de volumen fijo encima
    this.felt = scn.add.image(0, 0, BALL_FELT_KEY).setDisplaySize(19.6, 19.6);
    const shade = scn.add.image(0, 0, BALL_SHADE_KEY).setDisplaySize(19.6, 19.6);
    this.comboSpinRings = scn.add.graphics().setVisible(false);
    // GOLPE CARGADO AL MÁXIMO: halo y brillo encima + rayos alrededor (ocultos salvo en ese golpe)
    // halo exterior amplio y suave + halo interior intenso (más brillo); el brillo de encima casi blanco
    this.maxGlow = scn.add.circle(0, 0, 26, 0xfff0a0, 0.28).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.maxHalo = scn.add.circle(0, 0, 17, 0xfff6b8, 0.7).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.maxShine = scn.add.circle(0, 0, 9.8, 0xffffff, 0.7).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.maxBolts = scn.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    if (scn.textures.exists(SPIN_SERVE_FX.key)) {
      this.spinServeOrbit = scn.add.image(0, 0, SPIN_SERVE_FX.key).setDisplaySize(66, 66).setAlpha(0.72).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    }
    const visuals: Phaser.GameObjects.GameObject[] = [this.maxGlow, this.maxHalo, outline, this.felt, this.core, shade, this.comboSpinRings, this.maxShine, this.maxBolts];
    if (this.spinServeOrbit) visuals.splice(2, 0, this.spinServeOrbit);
    this.sprite.add(visuals);
  }
  /**
   * (09-12-2026, usuario) SEÑAL DEL SAQUE MÁXIMO: la pelota se pone BLANCA mientras está en lo más alto del lanzamiento (0,5 s); si golpea
   * entonces, sale el saque más fuerte. Solo pinta el fieltro (tinte de relleno; sin preFX).
   */
  private serveCue = false;
  setServeCue(on: boolean) {
    if (on === this.serveCue) return;
    this.serveCue = on;
    if (on) this.felt.setTintFill(0xffffff);
    else this.felt.clearTint();
  }
  /** golpe cargado al máximo en vuelo: pelota brillante con rayos y SIN estela (hasta el siguiente golpe) */
  private max = false;
  /** (26-11-2026) lleva el brillo del cargado al máximo */
  get isMax() {
    return this.max;
  }
  private maxGlow: Phaser.GameObjects.Arc;
  private maxHalo: Phaser.GameObjects.Arc;
  private maxShine: Phaser.GameObjects.Arc;
  private maxBolts: Phaser.GameObjects.Graphics;
  private maxBoltT = 0;

  /**
   * Golpe cargado al máximo: la pelota (mismo tamaño) brilla, late y suelta rayos eléctricos, sin estela. Se apaga sola
   * con el siguiente golpe (setKind). Llamar DESPUÉS de setKind.
   */
  setMaxCharge(on: boolean) {
    this.max = on;
    this.maxGlow.setVisible(on);
    this.maxHalo.setVisible(on);
    this.maxShine.setVisible(on);
    this.maxBolts.setVisible(on).clear();
    if (on) {
      this.history = [];
      this.trail.clear();
    }
  }

  /** Rayos: 3-4 zigzags cortos que salen del borde de la pelota; se redibujan a saltos (parpadeo eléctrico). */
  private drawBolts() {
    const g = this.maxBolts.clear();
    const n = Phaser.Math.Between(3, 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = 11;
      const r1 = Phaser.Math.FloatBetween(19, 26);
      const pts: { x: number; y: number }[] = [];
      const steps = 3;
      for (let k = 0; k <= steps; k++) {
        const r = r0 + ((r1 - r0) * k) / steps;
        const j = k === 0 || k === steps ? 0 : Phaser.Math.FloatBetween(-0.35, 0.35);
        pts.push({ x: Math.cos(a + j) * r, y: Math.sin(a + j) * r });
      }
      g.lineStyle(3.2, 0xfff6b0, 0.55).strokePoints(pts, false);
      g.lineStyle(1.4, 0xffffff, 1).strokePoints(pts, false);
    }
  }
  /** fieltro de la pelota (gira con la velocidad) */
  private felt: Phaser.GameObjects.Image;
  /** aplastamiento al botar (1 = recién botó, baja a 0) y vz del cuadro anterior para detectar el bote */
  private squash = 0;
  private prevVz = 0;

  /** Pinta la pelota: normal = fieltro con costuras; prendida = núcleo del color de su poder. */
  private paintCore() {
    const lit = this.fire > 0;
    this.core.setVisible(lit);
    this.felt.setVisible(!lit);
    if (lit) this.core.fillColor = SMASH_LOOK[this.el].ball.core;
  }

  /** Intención del último golpe ('lob' = globo, etc.). Solo lectura. */
  get shotKind(): ShotKind {
    return this.kind;
  }

  /**
   * Cambia el color de la estela según el tipo de golpe. `look`: estilo equipado del jugador (solo en
   * sus golpes): tiñe la estela de los golpes normales y añade chispas si el estilo las tiene.
   */
  setKind(k: ShotKind, charged = false, look?: TrailLook) {
    this.comboTrail = null;
    this.setComboSpin(false);
    this.setComboStrength(false);
    this.setComboPrecision(false);
    this.setSpinServeTrail(false);
    this.kind = k;
    this.charged = charged;
    this.look = look ?? null;
    if (this.max) this.setMaxCharge(false); // cada golpe nuevo apaga el brillo del cargado al máximo
  }
  private look: TrailLook | null = null;
  private sparkTimer = 0;

  setComboSpin(on: boolean) {
    if (on !== this.comboSpinActive) this.history = [];
    this.comboSpinDirection = on ? Math.sign(this.s.ay || this.s.vx || 1) : 0;
    this.comboSpinRings.setVisible(on);
  }

  setSpinServeTrail(on: boolean) {
    if (on !== this.spinServeTrail) this.history = [];
    this.spinServeTrail = on;
    this.spinServeOrbit?.setVisible(on);
  }

  private drawComboSpin() {
    const g = this.comboSpinRings.clear();
    for (const [radius, tilt, opacity, offset] of [[16, -0.4, 0.95, 0], [20, 0.52, 0.67, Math.PI]] as const) {
      const start = this.felt.rotation * 0.64 + offset;
      const c = Math.cos(tilt), s = Math.sin(tilt);
      g.lineStyle(radius === 16 ? 2.4 : 1.6, radius === 16 ? 0xe8fff7 : COMBO_SPIN_COLOR, opacity).beginPath();
      for (let i = 0; i <= 14; i++) {
        const a = start + i * 0.22;
        const x = Math.cos(a) * radius, y = Math.sin(a) * radius * 0.55;
        if (i === 0) g.moveTo(x * c - y * s, x * s + y * c);
        else g.lineTo(x * c - y * s, x * s + y * c);
      }
      g.strokePath();
    }
  }

  /** Refuerza la estela (más ancha y de color) tras un golpe potente; decae en menos de un segundo. */
  setImpactTrail(boost: number, color: number) {
    this.boost = boost;
    this.boostColor = color;
  }

  setPower(p: boolean) {
    this.power = p;
    if (p) this.fire = 2;
    else if (this.fire === 2) this.fire = 0;
    this.paintCore();
  }

  /** Enciende (o apaga) el fuego de "smash armado" sin que sea todavía un golpe potente. */
  setIgnited(on: boolean) {
    if (this.fire === 2) return;
    this.fire = on ? 1 : 0;
    this.paintCore();
  }

  /**
   * Poder del SMASH que lleva la pelota (fuego, hielo, viento, rayo, sombra o luz, domain/smashPowers.ts): color del núcleo, de la estela y de las
   * partículas. Llamar antes de `setIgnited` / `setPower`; si ya está prendida se repinta al momento.
   */
  setElement(el: SmashPower) {
    this.el = el;
    if (this.fire) this.paintCore();
  }
  private el: SmashPower = 'fire';

  /**
   * Sincroniza lo que se VE con el sprite: la física del golpe es inmediata, pero la raqueta dibujada llega a su
   * fotograma de impacto `ms` después. Durante ese tiempo la pelota se dibuja en el punto de contacto y se suelta
   * hasta alcanzar a la real (la trayectoria, la puntuación y las colisiones no cambian).
   */
  holdVisual(ms: number, x: number, y: number, z: number) {
    const now = this.scn.time.now;
    this.lag = ms > 0 ? { t0: now, ms: Math.min(ms, 200), tau: now, hist: [{ t: now, x, y, z }] } : undefined;
  }
  /** atraso visual del golpe: `tau` = instante del camino real que se dibuja; `hist` = camino real desde el contacto */
  private lag?: { t0: number; ms: number; tau: number; hist: { t: number; x: number; y: number; z: number }[] };

  /** posición del camino real guardado en el instante `t` (interpolada) */
  private lagAt(t: number) {
    const h = this.lag!.hist;
    let i = h.length - 1;
    while (i > 0 && h[i - 1].t > t) i--;
    const b = h[i];
    const a = h[Math.max(0, i - 1)];
    if (b.t <= a.t || t >= b.t) return b;
    const f = Math.max(0, (t - a.t) / (b.t - a.t));
    return { t, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
  }

  render(dt = 1 / 60) {
    let { x, y, z } = this.s;
    const L = this.lag;
    if (L) {
      const now = this.scn.time.now;
      const last = L.hist[L.hist.length - 1];
      // salto grande (saque nuevo, pelota recolocada): fuera el atraso
      if (Math.hypot(x - last.x, y - last.y, z - last.z) > 260) this.lag = undefined;
      else {
        if (now > last.t) L.hist.push({ t: now, x, y, z });
        // quieta en el contacto hasta el impacto de la raqueta dibujada; luego recorre el MISMO camino un poco más rápido hasta alcanzarla
        if (now - L.t0 >= L.ms) L.tau = Math.min(now, L.tau + dt * 1000 * REPLAY_RATE);
        if (L.tau >= now) this.lag = undefined;
        else {
          const p = this.lagAt(L.tau);
          x = p.x;
          y = p.y;
          z = Math.max(0, p.z);
        }
      }
    }
    const ground = project(x, y, 0);
    const air = project(x, y, z);
    const k = Math.max(0.5, 1 - z / 320);
    this.shadow.setPosition(ground.sx, ground.sy).setScale(k * ground.s * 0.95).setAlpha(0.55 * k + 0.1);
    this.shadow.setDepth(1 + this.depthBoost); // (25-11-2026, usuario) con el oscurecido del tutorial, la sombra también se ve
    const sy = air.sy;
    const scale = air.s * 0.8 * (1 + Math.min(z, 220) / 700);
    this.sprite.setPosition(air.sx, sy);
    // bote: se aplasta un instante contra el suelo y recupera la forma
    if (this.prevVz < -60 && this.s.vz > 0 && this.s.z < 6) this.squash = Math.min(1, -this.prevVz / 500);
    this.prevVz = this.s.vz;
    this.squash = Math.max(0, this.squash - dt * 9);
    const sq = this.squash * 0.28;
    const big = this.comboStrength ? 1.3 : 1;
    this.sprite.setScale(scale * big * (1 + sq), scale * big * (1 - sq));
    // efecto: el fieltro gira según la velocidad (y el sentido) de la pelota
    const v = Math.hypot(this.s.vx, this.s.vy, this.s.vz);
    const spinDir = this.comboSpinDirection || Math.sign(this.s.vx || 1);
    // (02-12-2026, usuario: "que gire bastante") COMBO de EFECTO: giro fijo y rápido que SE VE (a 56 rad/s, ~1 rad por cuadro, el ojo lo leía lento
    // o al revés)
    const spinSpeed = this.comboSpinActive ? 34 : Math.min(v, 1600) / 70; // (17-12-2026, usuario: "que gire un poco más") 34 (antes 26)
    this.felt.rotation += (spinDir * spinSpeed + this.spinExtra) * dt;
    if (this.comboSpinActive) this.drawComboSpin();
    if (this.spinServeOrbit) {
      this.spinServeOrbit.setVisible(this.spinServeTrail && z > 8);
      if (this.spinServeTrail) this.spinServeOrbit.rotation += spinDir * 8 * dt;
    }
    const depth = ground.sy + 2 + this.depthBoost;
    if (this.sprite.depth !== depth) this.sprite.setDepth(depth);
    if (this.trail.depth !== depth - 1) this.trail.setDepth(depth - 1);

    // guía vertical suave pelota -> sombra (ayuda a leer la altura)
    this.guide.clear();
    if (z > 12) this.guide.lineStyle(2 * ground.s, 0xffffff, Math.min(0.28, z / 500)).lineBetween(ground.sx, ground.sy, air.sx, sy);

    // golpe cargado al máximo: la pelota late con su brillo y los rayos parpadean; sin estela, salvo el GLOBO DISPARADO
    // (globo cargado al máximo, 13-11-2026), que conserva su estela amarilla de globo
    if (this.max && !this.power && !this.quietFx) {
      this.fxParts.clear();
      if (this.kind !== 'lob') {
        this.history = [];
        this.trail.clear();
      }
      const pulse = 0.5 + 0.5 * Math.sin(this.scn.time.now / 55);
      this.maxGlow.setScale(1 + pulse * 0.3).setAlpha(0.18 + pulse * 0.22);
      this.maxHalo.setScale(1 + pulse * 0.22).setAlpha(0.55 + pulse * 0.4);
      this.maxShine.setAlpha(0.55 + pulse * 0.35);
      this.maxBoltT -= dt;
      if (this.maxBoltT <= 0) {
        this.maxBoltT = Phaser.Math.FloatBetween(0.05, 0.09);
        this.drawBolts();
      }
      if (this.kind !== 'lob') return;
    }
    // efecto propio encima (bola de fuego de INFERNO DRIVE): sin estela ni chispas de fuego
    if (this.quietFx) {
      this.history = [];
      this.trail.clear();
      this.fxParts.clear();
      return;
    }
    // estela tipo "viento": cinta cónica del color del golpe
    this.boost = Math.max(0, this.boost - dt * 1.3);
    const styled = this.look && (this.kind === 'normal' || this.kind === 'side') ? this.look.trail : null;
    // golpe NORMAL y CRUZADO (izquierda / derecha) sin estilo equipado (POR DEFECTO): sin estela. (09-12-2026, usuario) el cruzado ya no deja
    // su estela azul por defecto: el azul es la ESTELA AZUL (style:blue), premio sorpresa del Pase
    if (!this.power && (this.kind === 'normal' || this.kind === 'side') && !this.look && !this.comboSpinActive && !this.comboStrength && !this.comboPrecision && !this.spinServeTrail && !this.comboTrail) {
      this.history = [];
      this.trail.clear();
      this.fxParts.tick(null, air.sx, sy, scale, dt); // deja que se apaguen solas las partículas del golpe anterior
      if (this.fxParts.g.depth !== depth) this.fxParts.g.setDepth(depth);
      return;
    }
    // globo y cortita conservan SIEMPRE su color (el refuerzo del golpe solo ensancha la estela, no la tiñe)
    const fixed = !this.power && (this.kind === 'lob' || this.kind === 'drop');
    const col = this.comboTrail ? (this.comboTrail.star ? COMBO_STAR_COLOR : this.comboTrail.color) : this.comboStrength ? COMBO_STRENGTH_COLOR : this.comboPrecision ? COMBO_PRECISION_COLOR : this.comboSpinActive ? COMBO_SPIN_COLOR : this.spinServeTrail ? SPIN_SERVE_COLOR : fixed ? TRAIL_COLOR[this.kind] : this.boost > 0.2 ? this.boostColor : this.power ? SMASH_LOOK[this.el].ball.trail : styled ?? TRAIL_COLOR[this.kind];
    if (this.look?.sparkle && !this.power && this.sprite.visible) this.emitSparks(dt, air.sx, sy, scale, ground.sy);
    this.history.push({ x: air.sx, y: sy, col });
    if (this.history.length > 20) this.history.shift();
    this.trail.clear();
    // efecto de pelota del estilo equipado (fx/ballTrailFx.ts): solo en los golpes normales con estilo, no en globos ni poderes
    // (usuario) la ESTRELLA: estrellitas en el rastro (no arcoíris) y destellos (emitSparks)
    if (this.comboTrail?.star && this.sprite.visible) {
      this.emitSparks(dt, air.sx, sy, scale * STAR_TRAIL.spark, ground.sy);
      if (this.sparkTimer > 0) this.sparkTimer = Math.min(this.sparkTimer, STAR_TRAIL.sparkEvery); // (usuario) más destellos
    }
    const fx: TrailFx = this.comboTrail?.star ? 'stars' : styled !== null && !fixed && !this.power && !this.comboSpinActive && !this.comboStrength && !this.comboPrecision && !this.comboTrail ? this.look?.fx ?? 'plain' : 'plain';
    const boost = this.comboTrail ? Math.max(this.boost, this.comboTrail.star ? STAR_TRAIL.boost : 0.9) : this.comboStrength ? Math.max(this.boost, 0.9) : this.comboPrecision ? Math.max(this.boost, 0.8) : this.comboSpinActive ? Math.max(this.boost, 0.78) : this.spinServeTrail ? Math.max(this.boost, 0.78) : this.boost;
    // FUERZA: el doble de ancha
    // FUERZA: el doble de ancha; (usuario) la ESTRELLA, algo más ancha (sin llegar a la de FUERZA)
    drawRibbon(this.trail, this.history, { scale: scale * (this.comboStrength ? 2 : this.comboTrail?.star ? STAR_TRAIL.width : 1), charged: this.charged, boost, fx, now: this.scn.time.now });
    if (this.comboStrength && this.sprite.visible) this.emitStrength(dt, air.sx, sy, scale, ground.sy);
    if (this.fxParts.g.depth !== depth) this.fxParts.g.setDepth(depth);
    this.fxParts.tick(fx !== 'plain' && this.sprite.visible ? fx : null, air.sx, sy, scale, dt);
    if (this.fire && this.sprite.visible) this.emitFire(dt, air.sx, sy, scale, ground.sy);
  }

  /** COMBO de FUERZA: brasas rojas / naranjas / blancas que se quedan atrás y se apagan */
  private emitStrength(dt: number, x: number, y: number, scale: number, depth: number) {
    this.strengthTimer -= dt;
    if (this.strengthTimer > 0) return;
    this.strengthTimer = 0.03;
    for (let i = 0; i < 2; i++) {
      const r = Phaser.Math.FloatBetween(3, 7) * scale;
      // (02-12-2026, rendimiento) disco cacheado (imagen) en vez de add.circle
      const f = shapeDisc(this.scn, x + Phaser.Math.FloatBetween(-10, 10) * scale, y + Phaser.Math.FloatBetween(-8, 8) * scale, r, Phaser.Math.RND.pick([0xff4d5e, 0xff8a3a, 0xffffff, 0xff2a3a]), 0.95)
        .setDepth(depth + 1)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.scn.tweens.add({ targets: f, scale: f.scale * 0.15, alpha: 0, x: f.x + Phaser.Math.FloatBetween(-10, 10) * scale, y: f.y + Phaser.Math.FloatBetween(-14, 6) * scale, duration: Phaser.Math.Between(220, 380), onComplete: () => f.destroy() });
    }
  }

  /** Chispas del estilo Oro: estrellitas que se quedan atrás en la estela. */
  private emitSparks(dt: number, x: number, y: number, scale: number, depth: number) {
    this.sparkTimer -= dt;
    if (this.sparkTimer > 0) return;
    this.sparkTimer = 0.05;
    const st = shapeStar(this.scn, x + Phaser.Math.FloatBetween(-8, 8) * scale, y + Phaser.Math.FloatBetween(-6, 6) * scale, 4, 2 * scale, 6 * scale, Phaser.Math.RND.pick([0xfff1b8, 0xffd23f, 0xffffff]))
      .setDepth(depth + 1)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.scn.tweens.add({ targets: st, angle: 180, scale: st.scale * 0.1, alpha: 0, y: st.y + Phaser.Math.FloatBetween(4, 14) * scale, duration: Phaser.Math.Between(260, 420), onComplete: () => st.destroy() });
  }

  /** Partículas de fuego (llamas que suben y se apagan). */
  private emitFire(dt: number, x: number, y: number, scale: number, depth: number) {
    this.fireTimer -= dt;
    if (this.fireTimer > 0) return;
    const big = this.fire === 2;
    this.fireTimer = big ? 0.04 : 0.07;
    const n = big ? 2 : 1;
    // fuego: llamas que suben; hielo: cristales y copos que se quedan atrás y caen despacio (SMASH_LOOK)
    const L = SMASH_LOOK[this.el].ball;
    for (let i = 0; i < n; i++) {
      const r = (big ? Phaser.Math.FloatBetween(8, 15) : Phaser.Math.FloatBetween(5, 9)) * scale;
      const px = x + Phaser.Math.FloatBetween(-6, 6) * scale;
      const py = y + Phaser.Math.FloatBetween(-4, 4) * scale;
      const col = Phaser.Utils.Array.GetRandom(L.flames);
      // (02-12-2026, rendimiento) formas cacheadas (imágenes): salen 25 por segundo mientras vuela la pelota con poder
      const f = L.shards ? shapeStar(this.scn, px, py, 4, r * 0.28, r * 0.85, col, 0.95) : shapeDisc(this.scn, px, py, r, col, 0.9);
      f.setDepth(depth + (Math.random() < 0.5 ? 1 : 3)).setBlendMode(Phaser.BlendModes.ADD);
      this.scn.tweens.add({
        targets: f,
        y: f.y - Phaser.Math.FloatBetween(14, big ? 40 : 24) * scale * L.rise,
        x: f.x + Phaser.Math.FloatBetween(-8, 8) * scale,
        scale: f.scale * 0.2,
        alpha: 0,
        ...(L.shards ? { angle: Phaser.Math.Between(-140, 140) } : {}),
        duration: Phaser.Math.Between(big ? 260 : 200, big ? 420 : 320) * (L.shards ? 1.25 : 1),
        onComplete: () => f.destroy(),
      });
    }
  }

  clearTrail() {
    this.setComboSpin(false);
    this.comboTrail = null;
    this.setComboStrength(false);
    this.setComboPrecision(false);
    this.setSpinServeTrail(false); // (cambio 984) el del SAQUE CON EFECTO tampoco queda para la pelota siguiente
    this.history = [];
    this.trail.clear();
    this.fxParts.clear();
    this.guide.clear();
    this.kind = 'normal';
    this.charged = false;
    this.boost = 0;
  }

  setVisible(v: boolean) {
    this.sprite.setVisible(v);
    this.shadow.setVisible(v);
    this.trail.setVisible(v);
    this.fxParts.g.setVisible(v);
    this.guide.setVisible(v);
  }
}





