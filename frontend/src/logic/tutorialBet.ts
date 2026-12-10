import type Phaser from 'phaser';
import { getPlayer } from '../domain/playerStore';
import { tutorialStakes } from '../domain/tutorialMatch';
import { playOp } from '../net/gameOps';

/**
 * (03-12-2026, usuario) APUESTA DEL TUTORIAL (niveles 10 a 19, domain/tutorialMatch.ts). (cambio 835) La liquida ENTERA el servidor al
 * terminar el partido ('partido.fin', domain/matchRewards.ts): ganar suma premio − entrada, perder queda igual y rendirse resta la entrada.
 * Aquí solo se anota que el partido va con apuesta (registro del juego). Si se sale del partido sin terminarlo, el MENÚ la da por perdida
 * ('tutorial.abandono': resta la entrada, como rendirse).
 */
const KEY = 'tutorial.bet';

export interface TutorialBetResult {
  entry: number;
  pot: number;
  /** Neto del jugador: premio menos entrada al ganar, cero al perder, menos la entrada al rendirse. */
  delta: number;
}

/** Anota la apuesta una vez (con saldo insuficiente, el rival pone todo el premio). Ya no se cobra aquí. */
export function startTutorialBet(reg: Phaser.Data.DataManager) {
  if (reg.has(KEY)) return;
  reg.set(KEY, tutorialStakes(getPlayer().coins));
}

export function hasPaidTutorialBet(reg: Phaser.Data.DataManager): boolean {
  const bet = reg.get(KEY) as Pick<TutorialBetResult, 'entry'> | undefined;
  return (bet?.entry ?? 0) > 0;
}

/** (cambio 835) ¿este partido iba con apuesta? (se consume una vez; la liquida 'partido.fin') */
export function takeTutorialBet(reg: Phaser.Data.DataManager): boolean {
  if (!reg.has(KEY)) return false;
  reg.remove(KEY);
  return true;
}

/** Partido sin terminar: la apuesta se pierde (como rendirse). */
export function dropTutorialBet(reg: Phaser.Data.DataManager) {
  if (!reg.has(KEY)) return;
  reg.remove(KEY);
  playOp('tutorial.abandono', []);
}
