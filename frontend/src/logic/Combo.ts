import type { PassiveId } from '../domain/characterPassives';

/** Reglas puras del COMBO: no dependen de Phaser ni de la escena. */
export const COMBO = {
  max: 100,
  normal: 20,
  good: 25,
  perfect: 35,
  defensive: 5,
  charged: 8,
  chargedMax: 10,
  dropZero: 5,
  maxLob: 6,
  selectMs: 5000,
  pauseMs: 1000,
  precisionTargetHalfSize: 12,
  spinAy: 1100,
  spinMaxBend: 135,
  resistMs: (effectiveness: number) => 2200 + 1800 * effectiveness,
  resistStunFactor: 0.45,
  /** maestría 0 = 70 %, maestría 10 = 100 % */
  effectiveness: (level: number) => Math.min(1, Math.max(0.7, 0.7 + Math.min(10, Math.max(0, Math.floor(level))) * 0.03)),
} as const;

export type PrecisionTarget = { x: number; y: number };

/** Aumenta la curva sin mover el primer bote calculado por aimShot. */
export function applyComboSpin(ball: { x: number; y: number; vx: number; vy: number; ay?: number }, target: PrecisionTarget, effectiveness: number) {
  const flight = (target.x - ball.x) / ball.vx;
  if (!Number.isFinite(flight) || flight <= 0) return;
  const ay = Math.min(COMBO.spinAy * effectiveness, 8 * COMBO.spinMaxBend / (flight * flight)) * (Math.sign(target.y - ball.y) || 1);
  ball.vy = (target.y - ball.y) / flight - ay * flight / 2;
  ball.ay = ay;
}

/** En orden: esquinas izquierda/derecha, lados izquierdo/derecho de la T. */
export function precisionTargets(dir: 1 | -1, court: { left: number; right: number; top: number; bottom: number }): readonly [PrecisionTarget, PrecisionTarget, PrecisionTarget, PrecisionTarget] {
  const net = (court.left + court.right) / 2;
  const halfCourt = court.right - net;
  const deep = net + dir * (halfCourt - 22);
  const service = net + dir * (halfCourt * 0.538 - 14);
  const center = (court.top + court.bottom) / 2;
  return [
    { x: deep, y: court.top + 22 },
    { x: deep, y: court.bottom - 22 },
    { x: service, y: center - 35 },
    { x: service, y: center + 35 },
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
