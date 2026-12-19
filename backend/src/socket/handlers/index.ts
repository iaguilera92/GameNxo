/**
 * Manejadores Socket.IO: matchmaking, reenvío de mensajes del partido, marcador oficial y desconexiones.
 * La lógica de salas vive en RoomManager (sin Socket.IO); aquí solo se traducen eventos y se avisa a los clientes.
 *
 * Defensa (ver socket/guard.ts): todo mensaje del cliente se valida y se reconstruye antes de reenviarlo, hay
 * límite de mensajes por segundo y por tipo, y un error en un manejador no tumba el proceso (ni los demás partidos).
 */
import type { Server, Socket } from 'socket.io';
import { statEntries, type StatEntry } from '../../stats/matchStats.js';
import { sharedFriendsStore } from '../../friends/friendsStore.js';
import { CONFIG } from '../../config/env.js';
import { RoomManager, mateSeat, teamOfSeat, type Room, type RoomPlayer } from '../rooms/RoomManager.js';
import { SocketLimiter, sanitizeAction, sanitizeHit, sanitizeLog, sanitizePoint, sanitizeState, type LimitKey } from '../guard.js';
import { MatchLogger } from '../matchLog.js';
import {
  EV,
  type FindRequest,
  type MatchedMsg,
  type ResumeRequest,
  type MateWaitMsg,
  type ResumedMsg,
  type StartMsg,
  type OverMsg,
  type ScoreMsg,
  type SearchingMsg,
} from '../events/protocol.js';

const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

/** apagado ordenado: no se aceptan búsquedas nuevas, los partidos en curso terminan */
let draining = false;
export const setDraining = (v: boolean) => {
  draining = v;
};

/** IP real del jugador (detrás de nginx / ALB solo se confía en X-Forwarded-For si TRUST_PROXY=1) */
const clientIp = (socket: Socket) => {
  if (CONFIG.trustProxy) {
    const xf = socket.handshake.headers['x-forwarded-for'];
    const first = (Array.isArray(xf) ? xf[0] : xf)?.split(',')[0]?.trim();
    if (first) return first;
  }
  return socket.handshake.address;
};

/** log de diagnóstico de partidas (logs/matches/…): lo lee la API protegida con LOG_KEY */
export const matchLog = new MatchLogger();
const logForRoom = (room: Room, src: string, entry: Record<string, unknown>) => matchLog.write(room.id, src, entry, room.mode);

/** (10-12-2026) la CUENTA de quien juega (id y número), según el token de sesión que manda al conectarse */
export type SocketAccount = { id: string; numero: number };
export interface SocketHandlerOptions {
  /** dueño de un token de sesión (null = token inválido). Sin esto (servidor sin BD) los sockets juegan sin cuenta, como antes */
  identify?: (token: string) => Promise<SocketAccount | null>;
  /** (cambio 824) al terminar un partido: lo que suma a las ESTADÍSTICAS de cada cuenta (el servidor lo guarda en la BD) */
  onMatchOver?: (entries: StatEntry[]) => void;
}
/** socket -> su cuenta (promesa: se resuelve en segundo plano al conectar). Nunca se reenvía al rival */
const accounts = new Map<string, Promise<SocketAccount | null>>();
const SESSION_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function registerSocketHandlers(io: Server, opts: SocketHandlerOptions = {}) {
  const rooms = new RoomManager(
    { searchTimeoutMs: CONFIG.searchTimeoutMs, searchTimeout2v2Ms: CONFIG.searchTimeout2v2Ms, searchTimeoutPrivateMs: CONFIG.searchTimeoutPrivateMs, gamesToWin: CONFIG.gamesToWin, goldenPoint: CONFIG.goldenPoint },
    {
      onTimeout(playerId, roomId) {
        log(`búsqueda sin rival ${short(playerId)} (sala ${short(roomId)} borrada)`);
        io.to(playerId).emit(EV.TIMEOUT, {});
      },
      // (19-12-2026) 2v2: venció la espera de 12 s con 2 o 3 humanos: empieza; los puestos que faltan son bots
      onFilled(room) {
        announceMatched(room);
      },
    },
  );
  /** (19-12-2026) 2v2: un aviso a todos los humanos de la sala menos `except` */
  const toOthers = (room: Room, except: string, ev: string, data: unknown) => {
    for (const p of rooms.othersOf(room, except)) io.to(p.id).emit(ev, data);
  };
  /**
   * (19-12-2026) 2v2 con 3-4 humanos: el anfitrión rejuega el punto en curso (cambió de anfitrión o volvió alguien): los demás humanos, menos
   * `skip`, también (OPPONENT_BACK = netResume con el marcador oficial), así todos siguen en el mismo punto.
   */
  /**
   * (19-12-2026) 2v2: quién falta o volvió (MATE_AWAY / MATE_BACK con su puesto) a TODOS los humanos que juegan, no solo al anfitrión: los demás
   * también tienen que saber que ese puesto lo mueve un bot (quién saca, rejugar si sacaba él, el nuevo anfitrión si se hereda)
   */
  const toPlaying = (room: Room, skip: string[], ev: string, data: unknown) => {
    for (const p of room.players) if (!skip.includes(p.id) && !p.gone && !p.away && !p.late) io.to(p.id).emit(ev, data);
  };
  const replayOthers = (room: Room, skip: string[]) => {
    const sc = scoreMsg(room);
    for (const p of room.players) if (!skip.includes(p.id) && !p.gone && !p.away) io.to(p.id).emit(EV.OPPONENT_BACK, sc);
  };
  /** (19-12-2026) nombre de la fuente en el log: host / guest en el 1v1 y el 2v2 de siempre; con rivales humanos, su puesto (s2, s3) */
  const srcOf = (room: Room, p: RoomPlayer | undefined) => {
    if (!p) return '?';
    if (room.players[0] === p) return 'host';
    return room.mode === '2v2' && p.seat >= 2 ? `s${p.seat}` : 'guest';
  };
  const readyTimers = new Map<string, NodeJS.Timeout>();
  /** (18-12-2026) 2v2: espera al humano que aún no carga (MATE_WAIT_MS); al vencer se empieza sin él (startLate) */
  const mateWaitTimers = new Map<string, NodeJS.Timeout>();
  /** pequeña cuenta atrás común: ambos teléfonos ya cargaron y reciben START juntos */
  const startTimers = new Map<string, NodeJS.Timeout>();
  /** LOG: sala y rol de cada conexión, también unos segundos DESPUÉS del fin (el juego manda el log del final tarde) */
  const logRoom = new Map<string, { roomId: string; role: string; mode: Room['mode']; until: number }>();
  const LOG_AFTER_MS = 30_000;
  /** (09-12-2026, usuario) ME GUSTA del 2v2: tras el fin, los dos humanos siguen unidos este tiempo para mandarse sus 'like' (la sala ya cerró) */
  // (19-12-2026, usuario) con 4 humanos, cada uno queda unido a los otros 3 (antes solo había un "otro")
  const afterPeers = new Map<string, { peers: string[]; until: number }>();
  const LIKE_AFTER_MS = 90_000;
  /** RECONEXIÓN: jugador ausente (clave) -> temporizador que lo da por perdido */
  const awayTimers = new Map<string, NodeJS.Timeout>();
  /** duración máxima de cada partido en curso */
  const matchTimers = new Map<string, NodeJS.Timeout>();

  const scoreMsg = (room: Room): ScoreMsg => ({
    points: { host: room.score.points[0], guest: room.score.points[1] },
    games: { host: room.score.games[0], guest: room.score.games[1] },
    ...(room.mode === '2v2' && room.players[0] ? { hs: room.players[0].seat } : {}), // (19-12-2026) el puesto del anfitrión (cambia si se hereda)
  });

  /** Fin oficial: avisa a los dos y libera la sala. */
  const finish = (room: Room) => {
    if (!room.result) return;
    const msg: OverMsg = { winner: room.result.winner, reason: room.result.reason, games: room.result.games };
    for (const p of room.players) io.to(p.id).emit(EV.OVER, msg);
    for (const timers of [readyTimers, startTimers, matchTimers, mateWaitTimers]) {
      const t = timers.get(room.id);
      if (t) clearTimeout(t);
      timers.delete(room.id);
    }
    for (const p of room.players) {
      const t = awayTimers.get(p.token);
      if (t) clearTimeout(t);
      awayTimers.delete(p.token);
    }
    log(`sala ${short(room.id)} terminada: gana ${msg.winner} (${msg.reason}) ${msg.games.host}-${msg.games.guest}`);
    room.players.forEach((p) => logRoom.set(p.id, { roomId: room.id, role: srcOf(room, p), mode: room.mode, until: Date.now() + LOG_AFTER_MS }));
    if (room.players.length >= 2) {
      const until = Date.now() + LIKE_AFTER_MS;
      for (const p of room.players) afterPeers.set(p.id, { peers: room.players.filter((o) => o.id !== p.id).map((o) => o.id), until });
    }
    logForRoom(room, 'srv', { ev: 'over', winner: msg.winner, reason: msg.reason, games: `${msg.games.host}-${msg.games.guest}` });
    // (cambio 824) ESTADÍSTICAS: cada cuenta del partido (la del token del handshake; también la del que se fue)
    if (opts.onMatchOver) {
      const seats = room.players.map((p) => ({ p, acc: p.accountId ? Promise.resolve({ id: p.accountId }) : accounts.get(p.id) ?? Promise.resolve(null) }));
      const done = { ...room, players: room.players.map((p) => ({ ...p })), result: { ...room.result, games: { ...room.result.games } } };
      void Promise.all(seats.map((x) => x.acc)).then((list) => {
        const ids = new Map(seats.map((x, i) => [x.p.id, list[i]?.id]));
        const entries = statEntries(done, (p) => ids.get(p.id));
        if (entries.length) opts.onMatchOver!(entries);
      }).catch((e) => log('no se pudieron anotar las estadísticas:', e));
    }
    rooms.finish(room.id);
    started.delete(room.id);
  };

  const started = new Set<string>();
  /** si alguno no llega a cargar, se empieza igualmente al vencer la espera (al volver de un corte antes de la salida, se arma de nuevo) */
  const armReadyTimer = (room: Room) => {
    const prev = readyTimers.get(room.id);
    if (prev) clearTimeout(prev);
    readyTimers.set(
      room.id,
      setTimeout(() => {
        readyTimers.delete(room.id);
        const r = rooms.get(room.id);
        if (r && r.status === 'PLAYING') (r.mode === '2v2' ? startLate(r) : start(r));
      }, CONFIG.readyTimeoutMs),
    );
  };
  const scheduleStart = (room: Room) => {
    if (started.has(room.id) || startTimers.has(room.id)) return;
    const timer = setTimeout(() => {
      startTimers.delete(room.id);
      start(room);
    }, 700);
    startTimers.set(room.id, timer);
  };
  /**
   * (18-12-2026, usuario) 2v2: alguien ya cargó y otro no (o se cortó antes de la salida): los que esperan ven quién falta y, a los
   * MATE_WAIT_MS, se empieza sin él (startLate).
   */
  const mateWait = (room: Room) => {
    if (started.has(room.id)) return;
    const waiting = room.players.filter((p) => p.ready && !p.away && !p.gone);
    const missing = room.players.filter((p) => !waiting.includes(p) && !p.gone);
    if (!waiting.length) return;
    if (!missing.length) {
      if (room.players.some((p) => p.gone)) startLate(room); // el otro se rindió antes de la salida: se empieza ya
      return;
    }
    const msg: MateWaitMsg = { names: missing.map((p) => p.profile.name), ms: CONFIG.mateWaitMs };
    for (const p of waiting) io.to(p.id).emit(EV.MATE_WAIT, msg);
    if (mateWaitTimers.has(room.id)) return;
    mateWaitTimers.set(
      room.id,
      setTimeout(() => {
        mateWaitTimers.delete(room.id);
        const cur = rooms.get(room.id);
        if (cur) startLate(cur);
      }, CONFIG.mateWaitMs),
    );
    logForRoom(room, 'srv', { ev: 'mate-wait', missing: msg.names.join(',') });
  };
  /** (18-12-2026) 2v2: empieza con los que cargaron; al que falta lo mueve el host (MATE_AWAY late) hasta que cargue */
  const startLate = (room: Room) => {
    if (started.has(room.id)) return;
    const r = rooms.startWithoutLate(room.id);
    if (!r) return;
    start(r.room);
    if (!started.has(r.room.id)) return;
    for (const p of r.late) toPlaying(r.room, [], EV.MATE_AWAY, p.gone ? { gone: true, seat: p.seat } : { gone: false, late: true, seat: p.seat });
    log(`sala ${short(r.room.id)}: empieza sin ${r.late.map((p) => p.profile.name).join(', ')}${r.promoted ? ' (el compañero pasa a anfitrión)' : ''}`);
    logForRoom(r.room, 'srv', { ev: 'start-late', late: r.late.map((p) => p.profile.name).join(','), promoted: r.promoted });
  };
  const start = (room: Room) => {
    if (started.has(room.id)) return; // una sola vez por sala
    // (14-12-2026) alguien se cortó durante la VS o la carga y tiene unos segundos para volver: sin salida hasta que vuelva
    // (18-12-2026) 2v2: solo espera al ANFITRIÓN (el compañero que falta lo mueve el host: startLate)
    if (room.mode === '2v2' ? room.players[0]?.away : room.players.some((p) => p.away)) return;
    started.add(room.id);
    const pending = startTimers.get(room.id);
    if (pending) clearTimeout(pending);
    startTimers.delete(room.id);
    const t = readyTimers.get(room.id);
    if (t) clearTimeout(t);
    readyTimers.delete(room.id);
    const mw = mateWaitTimers.get(room.id);
    if (mw) clearTimeout(mw);
    mateWaitTimers.delete(room.id);
    room.players.forEach((p, i) => {
      if (p.late) return; // (18-12-2026) 2v2: el que no cargó recibe su salida al cargar (lateJoin)
      const msg: StartMsg = { roomId: room.id, ...(room.mode === '2v2' ? { role: i === 0 ? ('host' as const) : ('guest' as const), seat: p.seat, hs: room.players[0].seat } : {}) };
      io.to(p.id).emit(EV.START, msg);
    });
    logForRoom(room, 'srv', { ev: 'start', mode: room.mode, host: room.players[0]?.profile.name, guest: room.players[1]?.profile.name, humans: room.players.length });
    matchTimers.set(
      room.id,
      setTimeout(() => {
        const r = rooms.endByTimeout(room.id);
        if (!r) return;
        log(`sala ${short(room.id)} supera ${CONFIG.maxMatchMs} ms: se cierra por tiempo`);
        finish(r);
      }, CONFIG.maxMatchMs),
    );
    log(`sala ${short(room.id)}: empieza el partido`);
  };

  /** (19-12-2026) 2v2: "BUSCANDO n/4" a todos los de la sala, con lo que queda de la espera */
  const announceSearching = (room: Room) => {
    const msg: SearchingMsg = { roomId: room.id, timeoutMs: rooms.searchLeftMs(room), players: room.players.length };
    for (const p of room.players) io.to(p.id).emit(EV.SEARCHING, msg);
  };

  /** Emparejados: cada humano recibe su rol, su puesto y quién va en cada puesto; todos pasan al partido sin confirmaciones. */
  const announceMatched = (room: Room) => {
    const [host, guest] = room.players;
    // (27-11-2026) AMIGOS > SUGERENCIAS: se anotan como rivales (1v1) o compañeros (2v2). (cambio 823) por CUENTA (la del token del
    // handshake) en usuarios_rivales_recientes; sin cuenta (sin BD o sin sesión) no se anota. (19-12-2026) 2v2: cada pareja de compañeros
    const pairs: [RoomPlayer, RoomPlayer][] = room.mode === '2v2'
      ? room.players.flatMap((a) => room.players.filter((b) => b.seat === mateSeat(a.seat) && a.seat < b.seat).map((b) => [a, b] as [RoomPlayer, RoomPlayer]))
      : [[host, guest]];
    const kind = room.mode === '2v2' ? 'mate' : 'rival';
    for (const [x, y] of pairs)
      void Promise.all([accounts.get(x.id), accounts.get(y.id)])
        .then(([ax, ay]) => (ax && ay && ax.id !== ay.id ? sharedFriendsStore().metAccounts(ax.id, ay.id, kind) : undefined))
        .catch((e) => log('no se pudo anotar rival/compañero:', e));
    const match = { roomId: room.id, gamesToWin: CONFIG.gamesToWin, ...(room.mode === '2v2' ? { mode: room.mode } : {}), ...(room.ambiente ? { ambiente: room.ambiente } : {}) };
    if (room.mode === '2v2') {
      // (19-12-2026) los 4 puestos (null = bot); `opponent` = tu compañero (si es un bot, la app arma su perfil: el del anfitrión queda de relleno)
      const seats = [0, 1, 2, 3].map((i) => room.players.find((p) => p.seat === i)?.profile ?? null);
      room.players.forEach((p, i) => {
        const msg: MatchedMsg = { ...match, role: i === 0 ? 'host' : 'guest', opponent: seats[mateSeat(p.seat)] ?? host.profile, token: p.token, seat: p.seat, seats };
        io.to(p.id).emit(EV.MATCHED, msg);
      });
      const names = (t: 0 | 1) => [0, 1, 2, 3].filter((i) => teamOfSeat(i) === t).map((i) => seats[i]?.name ?? 'bot').join(' + ');
      log(`emparejados 2v2 ${names(0)} vs ${names(1)} sala ${short(room.id)} ${room.players.length}/4 → PLAYING`);
      logForRoom(room, 'srv', { ev: 'matched', mode: room.mode, host: host.profile.name, hostSkin: host.profile.skin, guest: guest?.profile.name ?? 'bot', guestSkin: guest?.profile.skin ?? '-', rival2: seats[2]?.name ?? 'bot', rival3: seats[3]?.name ?? 'bot', humans: room.players.length, proto: room.proto ?? 0 });
    } else {
      const toHost: MatchedMsg = { ...match, role: 'host', opponent: guest.profile, token: host.token };
      const toGuest: MatchedMsg = { ...match, role: 'guest', opponent: host.profile, token: guest.token };
      io.to(host.id).emit(EV.MATCHED, toHost);
      io.to(guest.id).emit(EV.MATCHED, toGuest);
      log(`emparejados ${host.profile.name} vs ${guest.profile.name} sala ${short(room.id)} 2/2 → PLAYING`);
      logForRoom(room, 'srv', { ev: 'matched', mode: room.mode, host: host.profile.name, hostSkin: host.profile.skin, guest: guest.profile.name, guestSkin: guest.profile.skin });
    }
    // si alguno no llega a cargar, se empieza igualmente al vencer la espera
    armReadyTimer(room);
  };

  io.on('connection', (socket: Socket) => {
    log(`conectado ${short(socket.id)} desde ${clientIp(socket)}`);
    // (10-12-2026) cuenta del jugador: token en handshake.auth.token (net/NetClient.ts). Un token malo no impide jugar: queda sin cuenta
    const tok = (socket.handshake.auth as { token?: unknown } | undefined)?.token;
    if (opts.identify && typeof tok === 'string' && SESSION_TOKEN.test(tok)) {
      accounts.set(socket.id, opts.identify(tok).catch(() => null));
    }
    const limiter = new SocketLimiter();

    /** Envuelve un manejador: límite de mensajes + un fallo aquí no tumba el servidor. */
    const guarded =
      <T>(key: LimitKey, fn: (data: T) => void) =>
      (data: T) => {
        if (!limiter.allow(key, Date.now())) {
          if (limiter.abusive()) {
            log(`desconectado por exceso de mensajes ${short(socket.id)}`);
            socket.disconnect(true);
          }
          return;
        }
        try {
          fn(data);
        } catch (e) {
          log(`error en manejador de ${short(socket.id)}:`, e);
        }
      };

    socket.on(
      EV.FIND,
      guarded<FindRequest>('ctl', (req) => {
        if (draining) {
          socket.emit(EV.ERROR, { code: 'maintenance', message: 'Servidor en mantenimiento' });
          return;
        }
        const profile = req?.profile;
        if (!profile || typeof profile.name !== 'string') {
          socket.emit(EV.ERROR, { code: 'invalid', message: 'Perfil inválido' });
          return;
        }
        const rawZone: Record<string, unknown> = profile.zoneStats && typeof profile.zoneStats === 'object' ? profile.zoneStats : {};
        const clampZone = (value: unknown) => Number.isFinite(Number(value)) ? Math.max(0, Math.min(20, Math.floor(Number(value)))) : 0;
        // efecto de carga elegido (solo cosmético): si no es uno conocido se omite y el rival usa el de su personaje
        const charge = typeof profile.charge === 'string' && ['classic', 'fire', 'energy', 'tulip'].includes(profile.charge) ? profile.charge : undefined;
        // estilo de color del personaje (solo cosmético): id corto en minúsculas; el cliente ignora los que no conoce
        const color = typeof profile.color === 'string' && /^[a-z0-9-]{1,16}$/.test(profile.color) && profile.color !== 'classic' ? profile.color : undefined;
        // victorias totales (solo se muestran en la pantalla VS): entero entre 0 y 999999
        const wins = Number.isFinite(Number(profile.wins)) ? Math.max(0, Math.min(999999, Math.floor(Number(profile.wins)))) : 0;
        const mastered = profile.masteredCharacters;
        const masteredCharacters = typeof mastered === 'number' && Number.isFinite(mastered)
          ? Math.max(0, Math.min(1000, Math.floor(mastered)))
          : undefined;
        // marco del perfil (solo cosmético, pantalla VS): solo ids de liga conocidos. Sin cuentas el servidor no puede comprobar
        // que el jugador llegó a esa liga (docs/RANKED-V2.md, etapa 3): cuando existan, validar contra su mejor liga guardada
        const frame = typeof profile.frame === 'string' && ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'challenger'].includes(profile.frame) ? profile.frame : undefined;
        // estilo de ZONA (solo cosmético): ids conocidos; sin cuentas no se comprueba que lo haya comprado (igual que el marco)
        const zone = typeof profile.zone === 'string' && ['fire', 'shadow', 'ice', 'toxic', 'divine'].includes(profile.zone) ? profile.zone : undefined;
        // (10-12-2026) MASCOTA (solo cosmético): las que tienen arte completo en el partido; sin cuentas no se comprueba que la tenga.
        // (11-12-2026, cambio 867) también ODDIE (antes se borraba aquí y el rival no la veía ni en la VS ni en el partido)
        const mascota = typeof profile.mascota === 'string' && ['perro', 'flaca', 'gorda', 'oddie'].includes(profile.mascota) ? profile.mascota : undefined;
        const clean = {
          name: profile.name.slice(0, 16),
          level: Math.max(1, Math.floor(Number(profile.level) || 1)),
          skin: String(profile.skin ?? 'nxo').slice(0, 16),
          ...(charge ? { charge } : {}),
          ...(color ? { color } : {}),
          ...(wins > 0 ? { wins } : {}),
          ...(masteredCharacters === undefined ? {} : { masteredCharacters }),
          ...(frame ? { frame } : {}),
          ...(zone ? { zone } : {}),
          ...(mascota ? { mascota } : {}),
          ...(profile.bet2v2 === 2 ? { bet2v2: 2 as const } : {}), // (cambio 839) apuesta 2v2 (el servidor la paga al terminar)
          ...(typeof profile.league === 'string' ? { league: profile.league.slice(0, 16).toLowerCase() } : {}),
          zoneStats: {
            strength: clampZone(rawZone.strength),
            speed: clampZone(rawZone.speed),
            precision: clampZone(rawZone.precision),
            agility: clampZone(rawZone.agility),
            resistance: clampZone(rawZone.resistance),
          },
        };
        const mode = req?.mode === '2v2' ? '2v2' : '1v1'; // (21-11-2026) 2v2: dos humanos del mismo equipo contra 2 bots del host
        // (27-11-2026) duelo entre amigos: sala privada con la clave que dio el servidor de amigos
        const key = typeof req?.key === 'string' && /^[a-f0-9]{8,32}$/.test(req.key) ? req.key : undefined;
        // (03-12-2026) con clave también 2v2: INVITAR AMIGO de compañero (los dos juntos contra 2 bots en su sala privada)
        const lastAmbiente = req?.lastAmbiente === null || (typeof req?.lastAmbiente === 'string' && /^ambiente-[a-z0-9-]{1,24}$/.test(req.lastAmbiente))
          ? req.lastAmbiente : undefined;
        const proto = Number.isInteger(req?.proto) && (req?.proto as number) > 0 && (req?.proto as number) < 1e6 ? (req?.proto as number) : 0; // (19-12-2026) misma versión del partido
        const res = rooms.find(socket.id, clean, mode, key, lastAmbiente, req?.friendly === true, proto);
        if (res.type === 'error') {
          socket.emit(EV.ERROR, { code: res.code, message: res.code === 'already_searching' ? 'Ya estás buscando partida' : 'Ya estás en una partida' });
          return;
        }
        const room = res.room;
        // (10-12-2026) la cuenta de este jugador queda en su lugar de la sala (para contadores y rivales recientes; guardarlos: siguiente paso)
        const seat = room.players.find((p) => p.id === socket.id);
        void accounts.get(socket.id)?.then((a) => {
          if (seat && a) seat.accountId = a.id;
        });
        if (res.type === 'waiting') {
          const msg: SearchingMsg = { roomId: room.id, timeoutMs: key ? CONFIG.searchTimeoutPrivateMs : rooms.searchMs(mode), players: 1 };
          socket.emit(EV.SEARCHING, msg);
          log(`buscando ${short(socket.id)} (${clean.name}) sala ${short(room.id)} 1/${rooms.capacity(room)}`);
          return;
        }
        // (19-12-2026) 2v2: entró a una sala que aún espera humanos: todos ven cuántos van y lo que queda de la espera
        if (res.type === 'joined') {
          announceSearching(room);
          log(`buscando ${short(socket.id)} (${clean.name}) sala ${short(room.id)} ${room.players.length}/${rooms.capacity(room)} (puesto ${room.players.length - 1})`);
          return;
        }
        announceMatched(room);
      }),
    );

    socket.on(
      EV.CANCEL,
      guarded('ctl', () => {
        const room = rooms.roomOf(socket.id);
        if (rooms.cancel(socket.id)) {
          socket.emit(EV.CANCELLED, {});
          log(`búsqueda cancelada ${short(socket.id)}`);
          // (19-12-2026) 2v2: los que siguen esperando ven el nuevo n/4 (y su nuevo puesto)
          if (room && rooms.get(room.id)) announceSearching(room);
        }
      }),
    );

    socket.on(
      EV.READY,
      guarded('ctl', () => {
        // (18-12-2026) 2v2: llegó tarde (se empezó sin él): entra al punto en curso y el host le devuelve su personaje
        const lj = rooms.lateJoin(socket.id);
        if (lj) {
          const sc = scoreMsg(lj.room);
          const msg: StartMsg = { roomId: lj.room.id, role: 'guest', seat: lj.player.seat, hs: lj.room.players[0].seat, score: sc };
          socket.emit(EV.START, msg);
          toPlaying(lj.room, [socket.id], EV.MATE_BACK, { ...sc, seat: lj.player.seat }); // el anfitrión le devuelve su personaje; los demás lo anotan
          replayOthers(lj.room, [lj.host.id, socket.id]);
          log(`${lj.player.profile.name} cargó tarde y entra a la sala ${short(lj.room.id)}`);
          logForRoom(lj.room, 'srv', { ev: 'late-join', who: lj.player.profile.name });
          return;
        }
        const r = rooms.ready(socket.id);
        if (r?.all) scheduleStart(r.room);
        else if (r && r.room.mode === '2v2') mateWait(r.room);
      }),
    );

    // reenvío al rival (solo si el emisor está jugando en esa sala). El mensaje se valida y se reconstruye: lo
    // inválido se descarta. STATE va "volatile": si la red del rival va justa, un estado viejo se tira (el siguiente
    // llega en 50 ms) en vez de encolarse y llegar tarde en bloque.
    const relay = <T>(ev: string, key: LimitKey, sanitize: (d: unknown) => T | null, volatile = false) =>
      guarded<unknown>(key, (raw) => {
        const data = sanitize(raw);
        if (!data) return;
        const room = rooms.roomOf(socket.id);
        if (!room || room.status !== 'PLAYING') {
          // (09-12-2026) ME GUSTA tras el partido: la sala ya cerró, va al otro humano de esa sala (unos segundos)
          const peer = afterPeers.get(socket.id);
          if (ev === EV.ACTION && (data as { kind?: unknown }).kind === 'like' && peer && peer.until > Date.now()) for (const id of peer.peers) io.to(id).emit(ev, data);
          return;
        }
        // (18-12-2026, log 2v2: al invitado le llegaban 0 estados del 2.º bot durante segundos) en el 2v2 el anfitrión manda su estado y el de sus
        // 2 bots en el mismo instante: con volatile, mientras el socket escribe el 1.º, los demás se TIRAN. En el 2v2 van normales (en orden).
        if (room.mode === '2v2') {
          // (19-12-2026) 2v2: a TODOS los demás humanos, con el puesto de quien lo manda (sf): cada teléfono traduce el actor y el espejo (MatchNet)
          const me = room.players.find((p) => p.id === socket.id);
          if (!me) return;
          toOthers(room, socket.id, ev, { ...(data as object), sf: me.seat });
        } else {
          const opp = rooms.opponentOf(room, socket.id);
          if (!opp) return;
          (volatile ? io.to(opp.id).volatile : io.to(opp.id)).emit(ev, data);
        }
        // en el log: golpes y acciones que pasan por el servidor (los estados no: son 20 por segundo)
        if (!volatile) {
          const d = data as { kind?: unknown; seq?: unknown; a?: unknown; data?: { a?: unknown } };
          if (d.kind === 'ping' || d.kind === 'pong') return; // medición del retraso cada 2 s: solo ruido en el log
          // 2v2: actor del golpe / aviso (0 = el humano que lo envía o su compañero, 1 y 2 = los bots del host)
          const actor = typeof d.a === 'number' ? d.a : typeof d.data?.a === 'number' ? d.data.a : undefined;
          logForRoom(room, 'srv', { ev: `relay:${ev}`, from: srcOf(room, room.players.find((p) => p.id === socket.id)), kind: String(d.kind ?? ''), seq: typeof d.seq === 'number' ? d.seq : undefined, a: actor });
        }
      });
    socket.on(EV.STATE, relay(EV.STATE, 'state', sanitizeState, true));
    socket.on(EV.HIT, relay(EV.HIT, 'hit', sanitizeHit));
    socket.on(EV.ACTION, relay(EV.ACTION, 'action', sanitizeAction));
    // LOG de diagnóstico del cliente: se guarda con su rol (host / guest); no se reenvía
    socket.on(
      EV.LOG,
      guarded<unknown>('log', (raw) => {
        const entries = sanitizeLog(raw);
        if (!entries) return;
        const room = rooms.roomOf(socket.id);
        if (room) {
          const src = srcOf(room, room.players.find((p) => p.id === socket.id));
          for (const e of entries) logForRoom(room, src, e);
          return;
        }
        // la sala ya terminó: lo que llega en los segundos siguientes (pantalla final) va igual a su log
        const last = logRoom.get(socket.id);
        if (!last || Date.now() > last.until) return;
        for (const e of entries) matchLog.write(last.roomId, last.role, e, last.mode);
      }),
    );

    // punto del juez de la pelota: marcador oficial + reenvío al rival
    socket.on(
      EV.POINT,
      guarded<unknown>('point', (raw) => {
        const msg = sanitizePoint(raw);
        const room = rooms.roomOf(socket.id);
        if (!msg || !room || room.status !== 'PLAYING') return;
        const opp = rooms.opponentOf(room, socket.id);
        // 2v2: solo el host juzga (simula a los bots); un punto del compañero se ignora
        if (room.mode === '2v2' && rooms.roleOf(room, socket.id) !== 'host') return;
        if (room.mode === '2v2') toOthers(room, socket.id, EV.POINT, { ...msg, sf: room.players[0].seat }); // (19-12-2026) a los 3 teléfonos, con el puesto del juez
        else if (opp) io.to(opp.id).emit(EV.POINT, msg);
        if (msg.kind !== 'point') return; // faltas y let no suman en el marcador oficial
        const res = rooms.point(socket.id, msg.seq, msg.to === 'me');
        if (!res) return;
        logForRoom(res.room, 'srv', { ev: 'point', by: rooms.roleOf(res.room, socket.id), to: msg.to, reason: msg.reason, score: `${res.room.score.points.join('-')} / ${res.room.score.games.join('-')}` });
        const sc = scoreMsg(res.room);
        for (const p of res.room.players) io.to(p.id).emit(EV.SCORE, sc);
        if (res.matchOver) finish(res.room);
      }),
    );

    // RECONEXIÓN: vuelve con su clave (otra conexión) y recupera su sitio; los dos rejuegan el punto en curso
    socket.on(
      EV.RESUME,
      guarded<ResumeRequest>('ctl', (req) => {
        const r = rooms.rejoin(String(req?.roomId ?? ''), String(req?.token ?? ''), socket.id);
        if (!r) {
          socket.emit(EV.ERROR, { code: 'not_in_room', message: 'No se pudo volver al partido' });
          return;
        }
        const t = awayTimers.get(r.player.token);
        if (t) clearTimeout(t);
        awayTimers.delete(r.player.token);
        // (18-12-2026) 2v2: el que llegó tarde vuelve: aún no tuvo su salida; al cargar manda READY y entra (lateJoin)
        const msg: ResumedMsg = { score: scoreMsg(r.room), started: started.has(r.room.id) && !r.player.late };
        socket.emit(EV.RESUMED, msg);
        if (r.player.late) {
          logForRoom(r.room, 'srv', { ev: 'rejoin-late', who: r.player.profile.name });
          return;
        }
        // (14-12-2026) volvió ANTES de la salida (VS o carga): la salida quedó en espera; sale apenas los dos estén listos
        if (!started.has(r.room.id)) {
          if (r.room.players.every((p) => p.ready)) scheduleStart(r.room);
          else armReadyTimer(r.room);
        }
        logForRoom(r.room, 'srv', { ev: 'rejoin', who: r.player.profile.name });
        // 2v2: si vuelve un humano que no es el anfitrión, solo el anfitrión le devuelve su personaje (MATE_BACK, con su puesto)
        if (r.room.mode === '2v2' && rooms.roleOf(r.room, socket.id) === 'guest') {
          toPlaying(r.room, [socket.id], EV.MATE_BACK, { ...msg.score, seat: r.player.seat });
          if (started.has(r.room.id)) replayOthers(r.room, [r.room.players[0].id, socket.id]);
        }
        else if (r.room.mode === '2v2') toOthers(r.room, socket.id, EV.OPPONENT_BACK, msg.score); // volvió el anfitrión: todos siguen
        else if (r.opponent) io.to(r.opponent.id).emit(EV.OPPONENT_BACK, msg.score);
        log(`reconectado ${r.player.profile.name} a la sala ${short(r.room.id)} (${short(socket.id)})`);
      }),
    );

    const leave = (reason: 'abandon' | 'disconnect') => {
      const r = rooms.leave(socket.id, reason);
      if (!r) return;
      if (!r.wasPlaying) {
        log(`búsqueda terminada por ${reason} ${short(socket.id)}`);
        return;
      }
      // (19-11-2026) 2v2: se fue el ANFITRIÓN: su compañero pasa a ser el anfitrión y el partido sigue (marcador oficial)
      if (r.promoted) {
        if (r.opponent) io.to(r.opponent.id).emit(EV.PROMOTED, scoreMsg(r.room));
        if (r.opponent && started.has(r.room.id)) replayOthers(r.room, [r.opponent.id]);
        log(`anfitrión fuera (${reason}) en la sala ${short(r.room.id)}: el compañero pasa a anfitrión`);
        logForRoom(r.room, 'srv', { ev: 'host-promoted', reason });
        mateWait(r.room); // (18-12-2026) antes de la salida: el nuevo anfitrión empieza sin esperar al que se fue
        return;
      }
      // 2v2: se fue el compañero: el partido sigue con un bot en su lugar (el host lo juega)
      if (r.continues) {
        // (18-12-2026) aún sin salida: el que cargó ve que falta y, a los MATE_WAIT_MS, empieza sin él
        if (!started.has(r.room.id)) {
          mateWait(r.room);
          logForRoom(r.room, 'srv', { ev: 'mate-away-prestart', reason });
          return;
        }
        toPlaying(r.room, [socket.id], EV.MATE_AWAY, { gone: reason === 'abandon', seat: r.seat });
        log(`puesto ${r.seat} fuera (${reason}) en la sala ${short(r.room.id)}: juega un bot`);
        logForRoom(r.room, 'srv', { ev: 'mate-away', reason });
        return;
      }
      if (r.room.mode === '2v2') toOthers(r.room, socket.id, EV.OPPONENT_LEFT, { reason });
      else if (r.opponent) io.to(r.opponent.id).emit(EV.OPPONENT_LEFT, { reason });
      finish(r.room);
    };
    socket.on(
      EV.LEAVE,
      guarded('ctl', () => leave('abandon')),
    );
    socket.on('disconnect', (why: string) => {
      log(`desconectado ${short(socket.id)} (${why})`);
      accounts.delete(socket.id);
      afterPeers.delete(socket.id); // (09-12-2026) ME GUSTA tras el partido
      const lr = logRoom.get(socket.id);
      if (lr && Date.now() > lr.until) logRoom.delete(socket.id);
      try {
        // en pleno partido: su sitio se guarda unos segundos por si reconecta (datos móviles, túnel, cambio de red)
        const room = rooms.roomOf(socket.id);
        // (solo cortes de red: 'ping timeout' / 'transport close'; un corte forzado por abuso o mensaje enorme pierde al instante)
        const netDrop = why === 'ping timeout' || why === 'transport close';
        // 2v2: el compañero que se corta NO pausa el partido (un bot lo reemplaza y puede volver con su clave): sin periodo de gracia
        if (room && room.mode === '2v2' && room.status === 'PLAYING' && rooms.roleOf(room, socket.id) === 'guest') {
          leave('disconnect');
          return;
        }
        // (14-12-2026) también ANTES de la salida (pantalla VS y carga del partido): antes un corte ahí cancelaba la sala al instante
        if (netDrop && room && room.status === 'PLAYING' && CONFIG.reconnectGraceMs > 0) {
          const a = rooms.markAway(socket.id);
          if (a) {
            // (18-12-2026) 2v2 sin salida aún: el compañero que cargó ve quién falta y empieza sin él (startLate) en vez de esperar
            if (a.room.mode === '2v2' && !started.has(a.room.id)) mateWait(a.room);
            else if (a.room.mode === '2v2') toOthers(a.room, socket.id, EV.OPPONENT_AWAY, {}); // (19-12-2026) el anfitrión se cortó: todos esperan
            else if (a.opponent) io.to(a.opponent.id).emit(EV.OPPONENT_AWAY, {});
            const oldId = socket.id;
            const token = a.player.token;
            awayTimers.set(
              token,
              setTimeout(() => {
                awayTimers.delete(token);
                const cur = rooms.get(a.room.id);
                const p = cur?.players.find((x) => x.token === token);
                if (!cur || !p?.away || p.id !== oldId) return; // ya volvió o la sala terminó
                const r = rooms.leave(oldId, 'disconnect');
                if (!r?.wasPlaying) return;
                if (r.continues) return; // (18-12-2026) 2v2: el anfitrión que no cargó ya es compañero (startLate): lo sigue moviendo el host
                // (19-11-2026) 2v2: el anfitrión no volvió a tiempo: su compañero pasa a ser el anfitrión y el partido sigue
                if (r.promoted) {
                  if (r.opponent) io.to(r.opponent.id).emit(EV.PROMOTED, scoreMsg(r.room));
                  if (r.opponent && started.has(r.room.id)) replayOthers(r.room, [r.opponent.id]);
                  log(`anfitrión no volvió en la sala ${short(r.room.id)}: el compañero pasa a anfitrión`);
                  logForRoom(r.room, 'srv', { ev: 'host-promoted', reason: 'disconnect' });
                  return;
                }
                if (r.room.mode === '2v2') toOthers(r.room, oldId, EV.OPPONENT_LEFT, { reason: 'disconnect' });
                else if (r.opponent) io.to(r.opponent.id).emit(EV.OPPONENT_LEFT, { reason: 'disconnect' });
                finish(r.room);
              }, CONFIG.reconnectGraceMs),
            );
            log(`ausente ${a.player.profile.name} en la sala ${short(room.id)}: ${CONFIG.reconnectGraceMs} ms para volver`);
            logForRoom(room, 'srv', { ev: 'away', who: a.player.profile.name, why });
            return;
          }
        }
        leave('disconnect');
      } catch (e) {
        log(`error al liberar la sala de ${short(socket.id)}:`, e);
      }
    });
  });

  return rooms;
}

const short = (id: string) => id.slice(0, 6);
