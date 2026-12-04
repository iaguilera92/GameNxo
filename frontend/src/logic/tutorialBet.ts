import type Phaser from 'phaser';
import { commit, getPlayer } from '../domain/playerStore';
import { spendCoins } from '../domain/operations';
import { tutorialStakes } from '../domain/tutorialMatch';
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
  /** Neto del jugador: premio menos entrada al ganar, cero al perder, menos la entrada al rendirse. */
  delta: number;
}

/** Registra la entrada una vez. Con saldo insuficiente, el rival pone todo el premio. */
export function startTutorialBet(reg: Phaser.Data.DataManager) {
  if (reg.has(KEY)) return;
  const stakes = tutorialStakes(getPlayer().coins);
  if (stakes.entry > 0) commit((s) => spendCoins(s, stakes.entry));
  reg.set(KEY, stakes);
}

export function hasPaidTutorialBet(reg: Phaser.Data.DataManager): boolean {
  const bet = reg.get(KEY) as Pick<TutorialBetResult, 'entry'> | undefined;
  return (bet?.entry ?? 0) > 0;
}

/** Liquida una vez: ganar paga el premio y perder devuelve la entrada. */
export function settleTutorialBet(reg: Phaser.Data.DataManager, result: 'win' | 'loss' | 'surrender'): TutorialBetResult | null {
  const b = reg.get(KEY) as { entry: number; prize: number } | undefined;
  if (!b) return null;
  reg.remove(KEY);
  const payout = result === 'win' ? b.prize : result === 'loss' ? b.entry : 0;
  if (payout > 0) addCoins(payout);
  return { entry: b.entry, pot: b.prize, delta: payout - b.entry };
}

/** Descarta una apuesta que quedó sin liquidar (se salió del partido sin terminarlo). */
export function dropTutorialBet(reg: Phaser.Data.DataManager) {
  reg.remove(KEY);
}
