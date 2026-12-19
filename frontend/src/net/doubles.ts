import { pickBotNames } from '../ai/botNames';
import { CATALOG, netDoublesSkinsFor, type DoublesSkins } from '../characters/catalog';
import type { SkinId } from '../characters/skins';
import type { PlayerProfile } from './protocol';
import { MatchNet } from './MatchNet';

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

/**
 * (19-12-2026) 2v2 de hasta 4 humanos: el perfil de cada PUESTO (0 y 1 = equipo A, 2 y 3 = equipo B). Los puestos sin humano son bots con
 * el mismo nombre y personaje en todos los teléfonos (sala + personajes del equipo A, como siempre: el puesto 2 = 1.er bot, el 3 = 2.º).
 * `me` completa mi propio puesto si el servidor no lo mandó.
 */
export function seatProfiles(roomId: string, seats: (PlayerProfile | null)[], mySeat: number, me: PlayerProfile): PlayerProfile[] {
  const at = (i: number) => (i === mySeat ? seats[i] ?? me : seats[i]);
  const humans = [0, 1, 2, 3].map(at).filter((p): p is PlayerProfile => !!p);
  const level = Math.max(11, ...humans.map((p) => p.level || 1));
  const bots = netDoublesSkinsFor(roomId, at(0)?.skin, at(1)?.skin);
  const [b1, b2] = botNamesFor(roomId);
  return [0, 1, 2, 3].map((i) => at(i) ?? { name: i === 2 ? b1 : b2, level, skin: i === 2 ? bots.rival1 : bots.rival2 });
}

/** (19-12-2026) 2v2: mi compañero y mis dos rivales (rivalActors[0] / [1]) con sus perfiles, vistos desde mi puesto */
export function netDuoProfiles(net: MatchNet, me: PlayerProfile): { mate: PlayerProfile; rival1: PlayerProfile; rival2: PlayerProfile } {
  const all = seatProfiles(net.roomId, net.seats, net.seat, me);
  const [r1, r2] = MatchNet.rivalSeats(net.seat);
  return { mate: all[net.seat ^ 1], rival1: all[r1], rival2: all[r2] };
}

/** (19-12-2026) 2v2 online: los personajes del partido (compañero y rivales) desde mi puesto */
export function netDuoSkins(net: MatchNet, me: PlayerProfile): DoublesSkins {
  const d = netDuoProfiles(net, me);
  const skin = (id: string) => (CATALOG.find((s) => s.id === id)?.id ?? 'nxo') as SkinId;
  return { ally: skin(d.mate.skin), rival1: skin(d.rival1.skin), rival2: skin(d.rival2.skin) };
}
