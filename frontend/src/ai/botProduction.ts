/**
 * BOT PRODUCCIÓN (05-12-2026, usuario). ¡NO TOCAR hasta que el usuario lo diga! Las pruebas del bot van aparte.
 *
 * Cómo juega el bot en las partidas NORMALES (contra bots, sin red, sin tutorial ni guía) con el MODO DESARROLLO encendido,
 * en 1v1 y en 2v2 (los dos rivales y tu compañero):
 *  - juega bien: tramo DIFÍCIL (salvo que AJUSTES o 'dev.botTier' elijan otro);
 *  - usa DEFENSIVO, ESPECIAL y ULTI en cuanto están listos (BotBrain.eager: recargas del jugador, ULTI con 3 puntos);
 *  - hace su COMBO (barra llena tras 5 golpes, uno por punto; el aliado del 2v2 no tiene combo);
 *  - sube a la RED al menos `net.min` veces por partido (un punto de cada `net.every`), para buscar el DUELO EN LA RED;
 *  - SUPER SMASH en cada globo que le llegue a buen sitio (sin el límite de uno por juego);
 *  - DROP SHOT 0 cuando completa la carga (1,1 s quieto, como el tuyo), con su propia recarga;
 *  - tira cortitas y globos (el globo, sobre todo con el jugador en la red); ZONA como siempre (si va perdiendo).
 * La prueba antigua del duelo (primer juego con peloteo suave a la red, 'dev.botNet') no corre con este perfil.
 */
import type { BotTier } from './BotProfile';

export const BOT_PRODUCTION = Object.freeze({
  /** tramo por defecto (AJUSTES › rival o 'dev.botTier' mandan si están puestos) */
  tier: 'dificil' as BotTier,
  /** DEFENSIVO, ESPECIAL y ULTI en cuanto pueden (BotBrain.eager) */
  eager: true,
  /** subida a la red: un punto de cada `every` (2.º, 5.º, 8.º…: mínimo 3 en un partido de 9+ puntos) y además al azar `chance` */
  net: Object.freeze({ every: 3, offset: 1, chance: 0.12, min: 3 }),
  /** pesos extra de golpes en BotBrain.planShot (el bot de siempre: globo 0 y cortita casi nunca) */
  shots: Object.freeze({ lob: 0.08, lobPlayerAtNet: 0.6, drop: 0.1, dropPlayerDeep: 0.35 }),
  /** DROP SHOT 0: con la carga completa lo tira con esta probabilidad; luego espera `cooldownS` */
  dropZero: Object.freeze({ chance: 0.7, cooldownS: 12 }),
  /** SUPER SMASH: probabilidad en cada globo (sin límite por juego) */
  remateChance: 1,
  /**
   * (09-12-2026, usuario) NIVEL DEL BOT según sus VICTORIAS (las que muestra la VS), sorteado en cada búsqueda 1v1 con el modo desarrollo:
   *  élite  +100 victorias, muy bueno y difícil de ganar (30 %)
   *  bueno  +50 victorias, juega bien (30 %)
   *  normal menos de 25 victorias, el bot de siempre (40 %): el tramo de `tier`
   * `difficulty` = la de BotProfile (difícil 0,6 · experto 0,75); null = la de `tier`. AJUSTES › rival o 'dev.botTier' mandan si están puestos.
   */
  ranks: Object.freeze([
    Object.freeze({ id: 'elite', chance: 0.3, wins: [100, 180] as const, difficulty: 0.92 as number | null, name: 'Élite' }),
    Object.freeze({ id: 'bueno', chance: 0.3, wins: [50, 99] as const, difficulty: 0.78 as number | null, name: 'Bueno' }),
    Object.freeze({ id: 'normal', chance: 0.4, wins: [5, 24] as const, difficulty: null as number | null, name: '' }),
  ]),
});

export type BotRankId = 'elite' | 'bueno' | 'normal';

/** Sortea el nivel del bot (BOT_PRODUCTION.ranks). */
export function rollBotRank(rnd = Math.random): BotRankId {
  let r = rnd();
  for (const k of BOT_PRODUCTION.ranks) {
    if (r < k.chance) return k.id as BotRankId;
    r -= k.chance;
  }
  return 'normal';
}

export function botRankDef(id: string | null | undefined) {
  return BOT_PRODUCTION.ranks.find((k) => k.id === id) ?? null;
}
