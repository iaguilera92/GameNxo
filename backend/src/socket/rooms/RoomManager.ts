/**
 * Salas 1v1 y matchmaking (lógica pura, sin Socket.IO: se prueba con test/rooms.test.ts).
 *
 * Reglas:
 *  - 1v1 (y salas privadas): máximo 2 jugadores. Una sala completa nunca acepta un tercero.
 *  - (19-12-2026, usuario) 2v2 público: hasta 4 PUESTOS. Puesto 0 = quien crea la sala (parte de anfitrión), 1 = el siguiente en
 *    conectarse (su COMPAÑERO), 2 y 3 = los RIVALES. La sala espera SOLO humanos durante searchTimeout2v2Ms (12 s); con 4 empieza al
 *    instante; al vencer con 2 o 3, empieza y los puestos que faltan son BOTS (los simula el anfitrión); con 1 solo, "sin rival" y
 *    la app juega contra bots. Nunca dos jugadores en el mismo puesto.
 *  - Un jugador solo puede estar en UNA sala (buscando o jugando).
 *  - JUGAR: si hay una sala WAITING de otro jugador, se une (la más antigua) → FULL → PLAYING al instante.
 *    Si no, crea una WAITING (1/2) con un temporizador del SERVIDOR (searchTimeoutMs). Al vencer sin rival,
 *    la sala se borra (sin salas fantasma) y se avisa "sin rival".
 *  - Node procesa los eventos de uno en uno: dos JUGAR casi simultáneos se resuelven en orden de llegada
 *    (el primero crea, el segundo se une). No hay ventana en la que ambos creen sala.
 *  - La sala se libera solo al terminar el partido (marcador oficial), por abandono o por desconexión.
 *    No hay límite de tiempo de partido.
 */
import { randomInt, randomUUID } from 'node:crypto';
import type { GameMode, PlayerProfile, Role } from '../events/protocol.js';
import { type ScoreState, newScore, scorePoint } from './score.js';

export type RoomStatus = 'WAITING' | 'FULL' | 'PLAYING' | 'FINISHED';

// Misma rotación de 1v1 que en frontend/src/view/CourtView.ts (SORTEO_1V1). (17-12-2026, usuario) solo los de público con sprites: arcilla, diamante y bronce.
const SINGLES_AMBIENTES = ['ambiente-2', 'ambiente-diamante', 'ambiente-bronce'];

export interface RoomPlayer {
  id: string;
  profile: PlayerProfile;
  lastAmbiente?: string | null;
  ready: boolean;
  /** clave secreta para RECONECTAR a esta sala tras un corte (se le da al emparejar) */
  token: string;
  /** desconectado y esperando a que reconecte (el partido sigue reservado unos segundos) */
  away?: boolean;
  /** 2v2: se fue para siempre (se rindió): su personaje lo juega un bot y no puede volver */
  gone?: boolean;
  /** (18-12-2026) 2v2: no llegó a cargar a tiempo (MATE_WAIT_MS) y se empezó sin él: su personaje lo mueve el host hasta que cargue (lateJoin) */
  late?: boolean;
  /** (10-12-2026) id de la CUENTA (usuarios.id) según su token de sesión; sin sesión = undefined. Nunca se manda al rival */
  accountId?: string;
  /** (19-12-2026) 2v2: su PUESTO (0 y 1 = equipo A, el del anfitrión; 2 y 3 = equipo B). En el 1v1, 0 = host y 1 = guest. No cambia nunca */
  seat: number;
}

/** (19-12-2026) 2v2: equipo de un puesto (0 = el del anfitrión, el índice 0 del marcador; 1 = los rivales) */
export const teamOfSeat = (seat: number) => (seat < 2 ? 0 : 1);
/** (19-12-2026) 2v2: el compañero de un puesto (0 <-> 1, 2 <-> 3) */
export const mateSeat = (seat: number) => seat ^ 1;

export interface RoomResult {
  winner: Role;
  reason: 'score' | 'abandon' | 'disconnect' | 'timeout';
  games: { host: number; guest: number };
}

export interface Room {
  /** (19-12-2026, log: 3 teléfonos con la versión vieja y 1 con la nueva no se ponían de acuerdo en quién sacaba) versión del protocolo del partido
   *  (FindRequest.proto, NET_PROTO del cliente): solo se juntan jugadores con la MISMA. Sin ella, 0 */
  proto?: number;
  id: string;
  ambiente?: string;
  /** '2v2' = hasta 4 humanos en 4 puestos (19-12-2026); los puestos vacíos son bots que simula el host. players[0] = el anfitrión (cambia si se va) */
  mode: GameMode;
  status: RoomStatus;
  /** [host, guest] */
  players: RoomPlayer[];
  createdAt: number;
  score: ScoreState;
  result: RoomResult | null;
  /** último número de secuencia de POINT aplicado por cada emisor (ignora duplicados) */
  pointSeq: Record<string, number>;
  /** (27-11-2026) sala PRIVADA (duelo entre amigos): solo se une quien busca con la misma clave */
  key?: string;
  /** (cambio 824) amistoso (sin liga): la busca quien creó la sala con `friendly`; sin clave ni esto, un 1v1 online es de la LIGA */
  friendly?: boolean;
}

export interface Timers {
  set(fn: () => void, ms: number): unknown;
  clear(h: unknown): void;
}

export interface RoomEvents {
  /** búsqueda sin rival al vencer el tiempo (la sala ya se borró) */
  onTimeout(playerId: string, roomId: string): void;
  /** (19-12-2026) 2v2: venció la espera con 2 o 3 humanos: la sala ya está PLAYING (los puestos que faltan son bots) */
  onFilled?(room: Room): void;
}

export type FindResult =
  | { type: 'waiting'; room: Room }
  | { type: 'matched'; room: Room }
  /** (19-12-2026) 2v2: entró a una sala que aún espera humanos (2/4 o 3/4) */
  | { type: 'joined'; room: Room }
  | { type: 'error'; code: 'already_searching' | 'already_in_room' };

export interface RoomRules {
  searchTimeoutMs: number;
  /** (20-11-2026) espera del 2v2 (si falta, la de siempre) */
  searchTimeout2v2Ms?: number;
  /** (27-11-2026) espera de una sala privada (duelo): el amigo puede tardar en cargar */
  searchTimeoutPrivateMs?: number;
  gamesToWin: number;
  goldenPoint: boolean;
}

export class RoomManager {
  private rooms = new Map<string, Room>();
  /** jugador -> sala en la que está */
  private playerRoom = new Map<string, string>();
  private searchTimers = new Map<string, unknown>();

  constructor(
    private rules: RoomRules,
    private events: RoomEvents,
    private timers: Timers = { set: (fn, ms) => setTimeout(fn, ms), clear: (h) => clearTimeout(h as NodeJS.Timeout) },
    private now: () => number = () => Date.now(),
  ) {}

  get(roomId: string) {
    return this.rooms.get(roomId);
  }

  roomOf(playerId: string): Room | undefined {
    const id = this.playerRoom.get(playerId);
    return id ? this.rooms.get(id) : undefined;
  }

  get stats() {
    const by: Record<RoomStatus, number> = { WAITING: 0, FULL: 0, PLAYING: 0, FINISHED: 0 };
    for (const r of this.rooms.values()) by[r.status]++;
    return { rooms: this.rooms.size, players: this.playerRoom.size, ...by };
  }

  roleOf(room: Room, playerId: string): Role | null {
    const i = room.players.findIndex((p) => p.id === playerId);
    return i === 0 ? 'host' : i > 0 ? 'guest' : null;
  }

  /** (19-12-2026) 2v2: todos los demás humanos de la sala (sin los que se rindieron) */
  othersOf(room: Room, playerId: string): RoomPlayer[] {
    return room.players.filter((p) => p.id !== playerId && !p.gone);
  }

  /** (19-12-2026) 2v2: cuántos humanos admite la sala (4 en el 2v2 público; 2 en el 1v1 y en las salas privadas) */
  capacity(room: Pick<Room, 'mode' | 'key'>): number {
    return room.mode === '2v2' && !room.key ? 4 : 2;
  }

  /** (19-12-2026) 2v2: ms que le quedan a la espera de humanos */
  searchLeftMs(room: Room): number {
    return Math.max(0, room.createdAt + (room.key ? (this.rules.searchTimeoutPrivateMs ?? 20000) : this.searchMs(room.mode)) - this.now());
  }

  opponentOf(room: Room, playerId: string): RoomPlayer | undefined {
    return room.players.find((p) => p.id !== playerId);
  }

  /** JUGAR: unirse a una sala en espera o crear una. */
  find(playerId: string, profile: PlayerProfile, mode: GameMode = '1v1', key?: string, lastAmbiente?: string | null, friendly = false, proto = 0): FindResult {
    const cur = this.roomOf(playerId);
    if (cur) return { type: 'error', code: cur.status === 'WAITING' ? 'already_searching' : 'already_in_room' };
    // la sala en espera más antigua de OTRO jugador
    let target: Room | undefined;
    const blockedFriendlyLeague = (league?: string) => league === 'gold' || league === 'platinum' || league === 'diamond' || league === 'challenger';
    for (const r of this.rooms.values())
      if (r.status === 'WAITING' && r.mode === mode && r.key === key && (r.proto ?? 0) === proto && r.players.length < this.capacity(r) && !r.players.some((p) => p.id === playerId) && (!friendly || (!blockedFriendlyLeague(profile.league) && !blockedFriendlyLeague(r.players[0].profile.league))) && (!target || r.createdAt < target.createdAt)) target = r;
    if (target && this.capacity(target) > 2) {
      // (19-12-2026) 2v2 público: el siguiente puesto libre (1 = compañero del que creó la sala; 2 y 3 = rivales)
      target.players.push({ id: playerId, profile, ready: false, token: randomUUID(), lastAmbiente, seat: target.players.length });
      this.playerRoom.set(playerId, target.id);
      if (target.players.length < this.capacity(target)) return { type: 'joined', room: target };
      this.clearSearch(target.id);
      target.status = 'PLAYING';
      return { type: 'matched', room: target };
    }
    if (target) {
      this.clearSearch(target.id);
      const previousHostAmbiente = target.players[0].lastAmbiente;
      if (mode === '1v1' && previousHostAmbiente !== undefined && lastAmbiente !== undefined) {
        const weighted = SINGLES_AMBIENTES.flatMap((ambiente) => ambiente === previousHostAmbiente || ambiente === lastAmbiente
          ? [ambiente]
          : [ambiente, ambiente, ambiente, ambiente]);
        target.ambiente = weighted[randomInt(weighted.length)];
      }
      target.players.push({ id: playerId, profile, ready: false, token: randomUUID(), lastAmbiente, seat: 1 });
      target.status = 'FULL';
      this.playerRoom.set(playerId, target.id);
      // completa: empieza sin confirmaciones (FULL -> PLAYING)
      target.status = 'PLAYING';
      return { type: 'matched', room: target };
    }
    const room: Room = {
      id: randomUUID(),
      mode,
      status: 'WAITING',
      players: [{ id: playerId, profile, ready: false, token: randomUUID(), lastAmbiente, seat: 0 }],
      createdAt: this.now(),
      score: newScore(),
      result: null,
      pointSeq: {},
      ...(key ? { key } : {}),
      ...(friendly ? { friendly: true } : {}),
      ...(proto ? { proto } : {}),
    };
    this.rooms.set(room.id, room);
    this.playerRoom.set(playerId, room.id);
    this.searchTimers.set(
      room.id,
      this.timers.set(() => this.expire(room.id), key ? (this.rules.searchTimeoutPrivateMs ?? 20000) : this.searchMs(mode)),
    );
    return { type: 'waiting', room };
  }

  /** Espera de la búsqueda según el modo (2v2: la suya, más larga). */
  searchMs(mode: string): number {
    return mode === '2v2' ? (this.rules.searchTimeout2v2Ms ?? this.rules.searchTimeoutMs) : this.rules.searchTimeoutMs;
  }

  /** Vence la búsqueda: si sigue sin rival, se borra la sala y se avisa. */
  private expire(roomId: string) {
    this.searchTimers.delete(roomId);
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'WAITING') return;
    // (19-12-2026) 2v2: con 2 o 3 humanos se empieza; los puestos que faltan los juegan bots
    if (room.players.length >= 2) {
      room.status = 'PLAYING';
      this.events.onFilled?.(room);
      return;
    }
    const pid = room.players[0].id;
    this.release(room);
    this.events.onTimeout(pid, roomId);
  }

  private clearSearch(roomId: string) {
    const h = this.searchTimers.get(roomId);
    if (h !== undefined) this.timers.clear(h);
    this.searchTimers.delete(roomId);
  }

  /** Cancelar la búsqueda (solo en WAITING). true = se canceló. */
  cancel(playerId: string): boolean {
    const room = this.roomOf(playerId);
    if (!room || room.status !== 'WAITING') return false;
    this.dropWaiting(room, playerId);
    return true;
  }

  /**
   * (19-12-2026) 2v2: alguien deja una sala que aún espera humanos. Si era el único, la sala se borra; si no, sale solo él y los demás
   * corren al puesto siguiente en el orden en que llegaron (nadie quedó emparejado todavía: así nunca hay un hueco ni un puesto repetido).
   */
  private dropWaiting(room: Room, playerId: string) {
    if (room.players.length <= 1) return this.release(room);
    room.players = room.players.filter((p) => p.id !== playerId);
    if (this.playerRoom.get(playerId) === room.id) this.playerRoom.delete(playerId);
    room.players.forEach((p, i) => (p.seat = i));
  }

  /** Cliente listo (escena cargada). Devuelve true cuando ya están los dos. */
  ready(playerId: string): { room: Room; all: boolean } | null {
    const room = this.roomOf(playerId);
    if (!room || room.status !== 'PLAYING') return null;
    const p = room.players.find((x) => x.id === playerId);
    if (p) p.ready = true;
    return { room, all: room.players.length >= 2 && room.players.every((x) => x.ready) };
  }

  /**
   * Punto avisado por el juez de la pelota. `toMe`: el punto es para el emisor.
   * Devuelve el marcador y, si el partido terminó, el resultado (la sala queda FINISHED y se libera con finish()).
   */
  point(playerId: string, seq: number, toMe: boolean): { room: Room; matchOver: boolean } | null {
    const room = this.roomOf(playerId);
    if (!room || room.status !== 'PLAYING') return null;
    const role = this.roleOf(room, playerId);
    if (!role) return null;
    if (room.mode === '2v2' && role !== 'host') return null; // 2v2: el host es el juez único (simula a los bots)
    if ((room.pointSeq[playerId] ?? -1) >= seq) return { room, matchOver: false }; // repetido
    room.pointSeq[playerId] = seq;
    const me = role === 'host' ? 0 : 1;
    const w = (toMe ? me : 1 - me) as 0 | 1;
    const out = scorePoint(room.score, w, this.rules.gamesToWin, this.rules.goldenPoint);
    if (out.matchWinner !== null) {
      room.status = 'FINISHED';
      room.result = { winner: out.matchWinner === 0 ? 'host' : 'guest', reason: 'score', games: this.gamesOf(room) };
      return { room, matchOver: true };
    }
    return { room, matchOver: false };
  }

  /**
   * El partido superó la duración máxima: se cierra la sala. Gana quien vaya arriba en juegos y, si empatan,
   * en puntos del juego actual; con empate total, el host. Devuelve null si ya no estaba en juego.
   */
  endByTimeout(roomId: string): Room | null {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'PLAYING') return null;
    const [gh, gg] = room.score.games;
    const [ph, pg] = room.score.points;
    const hostAhead = gh !== gg ? gh > gg : ph >= pg;
    room.status = 'FINISHED';
    room.result = { winner: hostAhead ? 'host' : 'guest', reason: 'timeout', games: this.gamesOf(room) };
    return room;
  }

  gamesOf(room: Room) {
    return { host: room.score.games[0], guest: room.score.games[1] };
  }

  /**
   * Un jugador abandona (rendición) o se desconecta. En búsqueda: se cancela. En partido: gana el rival y la
   * sala queda FINISHED (luego finish()). Devuelve la sala afectada y al rival a avisar.
   */
  leave(
    playerId: string,
    reason: 'abandon' | 'disconnect',
  ): { room: Room; opponent?: RoomPlayer; wasPlaying: boolean; continues?: boolean; promoted?: boolean; seat?: number } | null {
    const room = this.roomOf(playerId);
    if (!room) return null;
    if (room.status === 'WAITING') {
      this.dropWaiting(room, playerId);
      return { room, wasPlaying: false };
    }
    const opponent = this.opponentOf(room, playerId);
    // 2v2: si se va el COMPAÑERO (guest) el partido sigue: un bot juega por él (si fue un corte, puede volver: rejoin)
    if (room.mode === '2v2' && room.status === 'PLAYING' && this.roleOf(room, playerId) === 'guest') {
      const p = room.players.find((x) => x.id === playerId);
      if (p) {
        if (reason === 'abandon') p.gone = true;
        else p.away = true;
      }
      return { room, opponent, wasPlaying: true, continues: true, seat: p?.seat };
    }
    // (19-11-2026, usuario) 2v2: si se va el ANFITRIÓN y el compañero sigue conectado, el compañero PASA A SER el anfitrión (simula a los bots
    // y juzga los puntos) y el partido sigue con el mismo marcador. El que se fue queda fuera para siempre (no puede volver: gone).
    // El marcador no cambia de lado: en el 2v2 el índice 0 es el EQUIPO humano, sea quien sea el anfitrión.
    // (19-12-2026) con 4 puestos, el nuevo anfitrión es el COMPAÑERO (su mismo equipo: el anfitrión ve la cancha desde el equipo A); sin él, termina
    const heir = room.mode === '2v2' ? this.teamHeir(room, room.players[0]) : undefined;
    if (room.mode === '2v2' && room.status === 'PLAYING' && this.roleOf(room, playerId) === 'host' && heir) {
      const old = room.players[0];
      old.gone = true;
      old.away = false;
      this.promote(room, heir);
      if (this.playerRoom.get(old.id) === room.id) this.playerRoom.delete(old.id); // el que se fue queda libre (puede buscar otra partida)
      return { room, opponent: heir, wasPlaying: true, continues: true, promoted: true, seat: old.seat };
    }
    if (room.status !== 'FINISHED') {
      const role = this.roleOf(room, playerId);
      room.status = 'FINISHED';
      room.result = { winner: role === 'host' ? 'guest' : 'host', reason, games: this.gamesOf(room) };
    }
    return { room, opponent, wasPlaying: true };
  }

  /**
   * (18-12-2026, usuario) 2v2: venció la espera (MATE_WAIT_MS) y alguien no cargó el partido: se empieza con los que sí. Los que faltan quedan
   * `late` (y ausentes): su personaje lo mueve el host y, cuando carguen, entran en su lugar (lateJoin / rejoin). Si el que falta es el
   * ANFITRIÓN, el que sí cargó pasa a serlo (`promoted`) y el otro entra después como compañero. null = nadie listo o no es un 2v2 por empezar.
   */
  startWithoutLate(roomId: string): { room: Room; late: RoomPlayer[]; promoted: boolean } | null {
    const room = this.rooms.get(roomId);
    if (!room || room.mode !== '2v2' || room.status !== 'PLAYING') return null;
    const ok = (p: RoomPlayer) => p.ready && !p.away && !p.gone;
    if (!room.players.some(ok)) return null;
    const late = room.players.filter((p) => !ok(p));
    const promoted = late.length > 0 && !ok(room.players[0]);
    if (promoted) {
      // (19-12-2026) el nuevo anfitrión tiene que ser del equipo A (el del anfitrión); si nadie de ese equipo cargó, no se empieza
      const heir = room.players.find((p) => p !== room.players[0] && p.seat < 2 && ok(p));
      if (!heir) return null;
      this.promote(room, heir);
    }
    for (const p of late) {
      p.ready = false;
      if (p.gone) continue;
      p.late = true;
      p.away = true;
    }
    return { room, late, promoted };
  }

  /** (19-12-2026) 2v2: quién hereda el puesto de anfitrión: el compañero de `old` (mismo equipo A), conectado y en la sala */
  private teamHeir(room: Room, old: RoomPlayer | undefined): RoomPlayer | undefined {
    return room.players.find((p) => p !== old && teamOfSeat(p.seat) === 0 && !p.away && !p.gone);
  }

  /** (19-12-2026) 2v2: `heir` pasa a anfitrión (índice 0); el anterior toma su lugar en la lista. Los puestos no cambian */
  private promote(room: Room, heir: RoomPlayer) {
    const i = room.players.indexOf(heir);
    if (i <= 0) return;
    const old = room.players[0];
    room.players[0] = heir;
    room.players[i] = old;
  }

  /** (18-12-2026) 2v2: el que llegó tarde (startWithoutLate) ya cargó el partido: recupera su personaje. null = no era uno de esos. */
  lateJoin(playerId: string): { room: Room; player: RoomPlayer; host: RoomPlayer } | null {
    const room = this.roomOf(playerId);
    if (!room || room.mode !== '2v2' || room.status !== 'PLAYING') return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player?.late || player.gone) return null;
    player.late = false;
    player.away = false;
    player.ready = true;
    return { room, player, host: room.players[0] };
  }

  /**
   * RECONEXIÓN — el jugador se cortó en pleno partido: queda "ausente" (su sitio se guarda) en vez de perder.
   * Devuelve la sala y al rival a avisar; null si no estaba jugando.
   */
  markAway(playerId: string): { room: Room; player: RoomPlayer; opponent?: RoomPlayer } | null {
    const room = this.roomOf(playerId);
    if (!room || room.status !== 'PLAYING') return null;
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return null;
    player.away = true;
    return { room, player, opponent: this.opponentOf(room, playerId) };
  }

  /**
   * RECONEXIÓN — vuelve con otra conexión (`newId`) y su clave: recupera su sitio en la sala. null si la sala ya no
   * está en juego, la clave no es de un jugador ausente o la nueva conexión ya está en otra sala.
   */
  rejoin(roomId: string, token: string, newId: string): { room: Room; player: RoomPlayer; opponent?: RoomPlayer } | null {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== 'PLAYING' || typeof token !== 'string') return null;
    const player = room.players.find((p) => p.token === token);
    if (!player || !player.away || player.gone) return null;
    const cur = this.playerRoom.get(newId);
    if (cur && cur !== roomId) return null;
    if (this.playerRoom.get(player.id) === room.id) this.playerRoom.delete(player.id);
    player.id = newId;
    player.away = false;
    this.playerRoom.set(newId, room.id);
    return { room, player, opponent: this.opponentOf(room, newId) };
  }

  /** Libera una sala terminada: borra la sala y los jugadores quedan libres para buscar otra. */
  finish(roomId: string) {
    const room = this.rooms.get(roomId);
    if (room) this.release(room);
  }

  private release(room: Room) {
    this.clearSearch(room.id);
    for (const p of room.players) if (this.playerRoom.get(p.id) === room.id) this.playerRoom.delete(p.id);
    this.rooms.delete(room.id);
  }
}
