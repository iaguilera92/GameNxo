/**
 * RULETAS DIARIAS — forma de los datos guardados por jugador (dentro de PlayerState.wheel).
 * Solo tipos y constructores, sin dependencias (evita imports circulares con player.ts).
 */
import type { ItemId } from './player';

/** Premio ya resuelto (lo que se entrega). */
export type WheelReward =
  /** `duplicateOf`: compensación por un cosmético repetido (null = catálogo agotado) */
  | { kind: 'coins'; amount: number; duplicateOf?: ItemId | null }
  /** (21-11-2026) MONEDAS 2V2 */
  | { kind: 'coins2v2'; amount: number }
  | { kind: 'xp'; amount: number }
  /** DINERO virtual (billetes): lo que compra en la Tienda */
  | { kind: 'cash'; amount: number }
  | { kind: 'item'; item: ItemId; name: string }
  /** COFRE EVOLUTIVO (domain/chest.ts): al cobrarse desbloquea o sube de nivel el cofre */
  | { kind: 'chest' };

/** Nivel de la ruleta (15-11-2026): normal, DORADA (+15 % a los premios) o ÉPICA (+20 %). Los ids no se cambian nunca. */
// (16-12-2026, usuario) LEGENDARIA: solo la da la AYUDA AL QUE VA MUY MAL (dailyWheel.cashHelp); los toques nunca suben a ella
export type WheelTier = 'normal' | 'gold' | 'epic' | 'legendary';

export interface WheelSpin {
  /** 0..perDay-1 */
  index: number;
  /** id de la partida que la desbloqueó */
  matchId: string;
  /** sector elegido (null = aún sin girar) */
  slot: string | null;
  /** premio FINAL (ya con el bonus del nivel de la ruleta): es lo que se cobra */
  reward: WheelReward | null;
  /** premio sin bonus (de aquí se recalcula `reward` si la ruleta sube de nivel); ausente en giros viejos */
  base?: WheelReward | null;
  /** nivel actual de la ruleta (ausente = normal) */
  tier?: WheelTier;
  /** toques ya jugados (cada toque, hasta WHEEL.tiers.maxTaps, tira una vez para subir de nivel) */
  taps?: number;
  claimed: boolean;
  /** ya se abrió automáticamente en el menú (solo una vez por victoria) */
  presented: boolean;
  /** ya cobró una vez el bonus de anuncio asociado a este giro */
  adBonusClaimed?: boolean;
  /** (cambio 830) semilla del giro (la sortea el SERVIDOR al girar): los toques 2.º a 4.º tiran con ella (tapRng), así el teléfono y el
   *  servidor sacan lo mismo */
  seed?: number;
}

export interface WheelState {
  /** id del ciclo diario (fecha AAAA-MM-DD del día que empieza a las 23:59 del anterior) */
  cycle: string;
  /** victorias válidas del ciclo (pueden ser > perDay; solo cuentan las primeras) */
  wins: number;
  /** ids de partidas ya contadas en este ciclo */
  matchIds: string[];
  spins: WheelSpin[];
  /** Giros bonus del pase: no caducan con el reinicio diario. */
  bonusSpins: WheelSpin[];
  /** (16-12-2026) AYUDA AL QUE GANA POCO: lunes (AAAA-MM-DD) de la semana en curso y DINERO total ganado (earnings) al empezarla */
  week?: string;
  weekCash0?: number;
}

export function newWheelState(cycle = ''): WheelState {
  return { cycle, wins: 0, matchIds: [], spins: [], bonusSpins: [] };
}

function cloneSpin(s: WheelSpin): WheelSpin {
  return { ...s, reward: s.reward ? { ...s.reward } : null, ...(s.base ? { base: { ...s.base } } : {}) };
}

export function cloneWheel(w: WheelState): WheelState {
  return {
    ...w,
    matchIds: [...w.matchIds],
    spins: w.spins.map(cloneSpin),
    bonusSpins: w.bonusSpins.map(cloneSpin),
  };
}
