import type { PassiveId } from '../domain/characterPassives';

export const COMBO_MASTERY_PCT_PER_LEVEL = 10;
export const comboMasteryBonus = (level: number) => Math.min(10, Math.max(0, Math.floor(level))) * COMBO_MASTERY_PCT_PER_LEVEL;
export const comboMasteryMultiplier = (level: number) => 1 + comboMasteryBonus(level) / 100;

/** Reglas puras del COMBO: no dependen de Phaser ni de la escena. */
export const COMBO = {
  max: 100,
  normal: 25,
  good: 30,
  perfect: 35,
  defensive: 5,
  charged: 8,
  chargedMax: 10,
  dropZero: 5,
  maxLob: 6,
  selectMs: 5000,
  pauseMs: 1500,
  /** Ventana del gesto táctil del jugador: se amplía para que se pueda completar la figura con calma. */
  gesturePauseMs: 3000,
  /** Entrada y salida de la cámara del gesto, para que el acercamiento no aparezca de golpe. */
  gestureZoomTransitionMs: 650,
  /** (02-12-2026, usuario: "que el golpe sea 0,5 s más rápido") AGILIDAD: su estirada del COMBO (jugador y rival) */
  agilityPauseMs: 500,
  /** (02-12-2026, usuario) PRECISIÓN: tiempo para elegir el lado (antes el mismo pauseMs, 1 s) */
  precisionPauseMs: 2500,
  /** Tiempo para ajustar la mira después de elegir una esquina. */
  precisionReleaseMs: 600,
  /** (02-12-2026, usuario: "la mira un poco pequeña") 12 -> 22 (mitad del lado de cada cuadro, unidades de cancha) */
  precisionTargetHalfSize: 22,
  /** (02-12-2026, usuario: "más rápida y no tan globo") golpe del COMBO de PRECISIÓN: velocidad sobre SHOT_SPEED y margen sobre la red */
  precisionSpeed: 1.45,
  precisionMargin: 6,
  /** (02-12-2026, usuario) zoom a la cancha rival mientras eliges (máximo, sobre el zoom de la cámara) */
  precisionZoomMax: 1.7,
  /** (02-12-2026, usuario) RESISTENCIA: pausa del jugador (con acercamiento y el sprite combo-block) y alcance para activarla: la MITAD del de
   *  AGILIDAD (1,75 / 2 x HIT_RANGE). Más lejos no se activa */
  resistPauseMs: 1300,
  resistReach: 0.875,
  /** tras la pausa, cuánto más sigue el bloqueo (ms) */
  resistBlockHoldMs: 900,
  // (02-12-2026, usuario: "más efecto, más parábola, más abierta") 1100 / 135 -> 1700 / 230
  spinAy: 1700,
  spinMaxBend: 230,
  resistMs: (effectiveness: number) => 2200 + 1800 * effectiveness,
  resistStunFactor: 0.45,
  /** Eficacia base del combo, con el bono de maestría aplicado sobre ella. */
  effectiveness: (level: number) => 0.7 * comboMasteryMultiplier(level),
} as const;

export type PrecisionTarget = { x: number; y: number };

/**
 * Aumenta la curva sin mover el primer bote calculado por aimShot. (usuario) `bulge` = hacia qué lado (+y / -y de la cancha) se ABRE la curva
 * (la flecha ')' o '(' del gesto); sin él, como antes (la curva se abre al lado contrario del destino)
 */
export function applyComboSpin(ball: { x: number; y: number; vx: number; vy: number; ay?: number }, target: PrecisionTarget, effectiveness: number, bulge?: 1 | -1, maxBendK = 1) {
  const flight = (target.x - ball.x) / ball.vx;
  if (!Number.isFinite(flight) || flight <= 0) return;
  // desvío respecto de la recta = ay·t·(t − T)/2: se abre hacia −signo(ay)
  const sign = bulge ? -bulge : (Math.sign(target.y - ball.y) || 1);
  const ay = Math.min(COMBO.spinAy * effectiveness, (8 * COMBO.spinMaxBend * maxBendK) / (flight * flight)) * sign;
  ball.vy = (target.y - ball.y) / flight - ay * flight / 2;
  ball.ay = ay;
}

/** En orden: esquinas del fondo izquierda/derecha, esquinas externas de los cuadros de saque izquierda/derecha. */
export function precisionTargets(dir: 1 | -1, court: { left: number; right: number; top: number; bottom: number }): readonly [PrecisionTarget, PrecisionTarget, PrecisionTarget, PrecisionTarget] {
  const net = (court.left + court.right) / 2;
  const halfCourt = court.right - net;
  const deep = net + dir * (halfCourt - 22);
  // (02-12-2026, usuario: "en la columna de los de atrás") esquinas EXTERNAS de los cuadros de saque: junto a la línea de saque (por dentro) y
  // pegadas a la línea lateral, igual que las del fondo (antes junto a la T, al centro)
  const service = net + dir * (halfCourt * 0.538 - 24);
  return [
    { x: deep, y: court.top + 22 },
    { x: deep, y: court.bottom - 22 },
    { x: service, y: court.top + 22 },
    { x: service, y: court.bottom - 22 },
  ];
}

export type ComboKind = PassiveId;
export type ComboHit = 'normal' | 'good' | 'perfect' | 'defensive' | 'charged' | 'chargedMax' | 'dropZero' | 'maxLob' | 'ability';

export interface ComboState {
  energy: number;
  used: boolean;
}

export const newCombo = (): ComboState => ({ energy: 0, used: false });

export function comboGain(hit: ComboHit): number {
  switch (hit) {
    case 'good': return COMBO.good;
    case 'perfect': return COMBO.perfect;
    case 'defensive': return COMBO.defensive;
    case 'charged': return COMBO.charged;
    case 'chargedMax': return COMBO.chargedMax;
    case 'dropZero': return COMBO.dropZero;
    case 'maxLob': return COMBO.maxLob;
    case 'ability': return 0;
    default: return COMBO.normal;
  }
}

/** Un combo solo puede completarse una vez por punto. */
export function chargeCombo(state: ComboState, hit: ComboHit): ComboState {
  if (state.used || state.energy >= COMBO.max) return state;
  return { ...state, energy: Math.min(COMBO.max, state.energy + comboGain(hit)) };
}

export function consumeCombo(state: ComboState): ComboState {
  return state.energy >= COMBO.max && !state.used ? { energy: 0, used: true } : state;
}
