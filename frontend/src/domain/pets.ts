/**
 * MASCOTAS: desbloqueo (09-12-2026, pedido del usuario). Datos puros, sin Phaser.
 *
 * Se abren al llegar a la LIGA PLATA, en la liga 1v1 (Ranked) O en la liga 2v2, lo que pase primero (la MEJOR liga alcanzada de cada una,
 * que nunca baja). Al llegar se guarda `PlayerState.petsUnlocked = true` y queda así para siempre, aunque después se baje de liga.
 * Con el desbloqueo, el PERRO se equipa gratis en MASCOTAS; su DEFENSIVO (EMBESTIDA, `defensive:perro`) se compra aparte.
 */
import { type PlayerState, clonePlayer } from './player';
import { LEAGUE_ORDER } from './rankedConfig';
import type { RankId } from './ranks';
import { bestLeague } from './profileFrames';
import { bestLeague2v2 } from './league2v2';

/** liga con la que se abren las MASCOTAS (1v1 o 2v2) */
export const PETS_UNLOCK_LEAGUE: RankId = 'silver';

const reached = (l: RankId) => LEAGUE_ORDER.indexOf(l) >= LEAGUE_ORDER.indexOf(PETS_UNLOCK_LEAGUE);

/** ¿Llegó ya a LIGA PLATA (su mejor liga 1v1 o 2v2)? */
export function petsLeagueReached(s: Readonly<PlayerState>): boolean {
  return reached(bestLeague(s as PlayerState)) || reached(bestLeague2v2(s));
}

/** ¿Tiene las MASCOTAS abiertas? (guardado o recién alcanzado) */
export function petsUnlocked(s: Readonly<PlayerState>): boolean {
  return s.petsUnlocked === true || petsLeagueReached(s);
}

/** Guarda el desbloqueo si ya llegó a la liga (idempotente: devuelve el mismo estado si no cambia nada). */
export function syncPetsUnlock(s: PlayerState): PlayerState {
  if (s.petsUnlocked === true || !petsLeagueReached(s)) return s;
  const n = clonePlayer(s);
  n.petsUnlocked = true;
  return n;
}
