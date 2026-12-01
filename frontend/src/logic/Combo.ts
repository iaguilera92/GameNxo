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
  /** maestría 0 = 70 %, maestría 10 = 100 % */
  effectiveness: (level: number) => Math.min(1, Math.max(0.7, 0.7 + Math.min(10, Math.max(0, Math.floor(level))) * 0.03)),
} as const;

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
