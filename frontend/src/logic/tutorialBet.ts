import type Phaser from 'phaser';
import { commit } from '../domain/playerStore';
import { spendCoins } from '../domain/operations';
import { TUTORIAL_BET } from '../domain/tutorialMatch';
import { addCoins } from './Profile';

/**
 * (03-12-2026, usuario) APUESTA DEL TUTORIAL (niveles 10 a 19, domain/tutorialMatch.ts): la entrada se paga al empezar el partido
 * (MatchmakingScene, como la Liga) y la liquida el resultado (MatchEndScene). Lo apostado vive en el registro del juego: si se sale del
 * partido sin terminarlo, el MENÚ lo descarta (se pierde, como rendirse).
 */
const KEY = 'tutorial.bet';

export interface TutorialBetResult {
  entry: number;
  pot: number;
  /** neto del jugador: +entrada si ganó, −entrada si perdió */
  delta: number;
}

/** Paga la entrada (100). false = no alcanzan las monedas (se juega sin apuesta). */
export function payTutorialBet(reg: Phaser.Data.DataManager): boolean {
  const res = commit((s) => spendCoins(s, TUTORIAL_BET.entry));
  if (!res.ok) return false;
  reg.set(KEY, { entry: TUTORIAL_BET.entry, prize: TUTORIAL_BET.prize });
  return true;
}

/** Liquida la apuesta pendiente (una vez): ganar paga el premio (200). null = no había apuesta. */
export function settleTutorialBet(reg: Phaser.Data.DataManager, won: boolean): TutorialBetResult | null {
  const b = reg.get(KEY) as { entry: number; prize: number } | undefined;
  if (!b) return null;
  reg.remove(KEY);
  if (won) addCoins(b.prize);
  return { entry: b.entry, pot: b.prize, delta: won ? b.prize - b.entry : -b.entry };
}

/** Descarta una apuesta que quedó sin liquidar (se salió del partido sin terminarlo). */
export function dropTutorialBet(reg: Phaser.Data.DataManager) {
  reg.remove(KEY);
}
