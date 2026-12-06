import { pickBotNames } from '../ai/botNames';

/**
 * (21-11-2026) 2v2 ONLINE: ¿saca el HOST (y no el invitado) cuando le toca sacar al equipo humano en este juego? Es AL AZAR, pero sale del id de la sala
 * y del número de juego, así que los dos teléfonos llegan al mismo resultado sin enviarse nada (y sigue igual si uno se reconecta).
 * Puede repetirse varios juegos seguidos: en un partido corto (mejor de 3) uno de los dos puede no sacar nunca.
 */
export function hostServesGame(roomId: string, gameIndex: number): boolean {
  let h = 2166136261;
  for (const c of `${roomId}:${gameIndex}`) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h & 1) === 0;
}

/** Ambos teléfonos sortean los mismos bots a partir del id de sala. */
export function botNamesFor(roomId: string): [string, string] {
  let seed = 2166136261;
  for (const c of roomId) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  if (seed === 0) seed = 1;
  const [first, second] = pickBotNames(2, [], () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0x100000000;
  });
  return [first, second];
}
