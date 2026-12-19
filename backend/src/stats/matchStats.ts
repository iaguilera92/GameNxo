/**
 * (10-12-2026, usuario, cambio 824) ESTADÍSTICAS de los partidos ONLINE (usuarios_estadisticas): las anota el SERVIDOR al terminar cada
 * partido (no se pueden falsear desde la app). Solo contadores por cuenta y modo: una fila por modo, cada partido suma 1.
 *   1v1_online = amistoso o duelo entre amigos · ranked = 1v1 de la liga · 2v2_online = 2v2 con 2 a 4 humanos (los puestos vacíos, bots).
 * Los partidos contra bots de cada teléfono llegan con el perfil (src/profile/profile.ts, modos 1v1_bot, ranked_bot, 2v2, evento).
 */
import { eq, type SupabaseDb } from '../db/supabase.js';
import type { Room } from '../socket/rooms/RoomManager.js';

export const ONLINE_STAT_MODES = ['1v1_online', 'ranked', '2v2_online'] as const;
export type OnlineStatMode = (typeof ONLINE_STAT_MODES)[number];

export interface StatEntry {
  accountId: string;
  modo: OnlineStatMode;
  won: boolean;
  abandoned: boolean;
  gamesWon: number;
  gamesLost: number;
  /** (cambio 839) para PAGAR el partido (GameService 'partido.online'): sala, si se rindió, si el rival se fue, personaje y apuesta 2v2 */
  matchId: string;
  surrendered: boolean;
  rivalLeft: boolean;
  skin: string;
  bet2v2: 1 | 2;
}

/** lo que suma a cada cuenta un partido terminado (sin cuenta = no se anota) */
export function statEntries(room: Room, accountOf: (seat: Room['players'][number]) => string | undefined = (p) => p.accountId): StatEntry[] {
  const r = room.result;
  if (!r) return [];
  const out: StatEntry[] = [];
  const seen = new Set<string>();
  const add = (e: StatEntry) => {
    if (seen.has(e.accountId)) return; // la misma cuenta en los dos lugares: una vez
    seen.add(e.accountId);
    out.push(e);
  };
  if (room.mode === '2v2') {
    // 2v2: equipo A (puestos 0 y 1, el del anfitrión) = índice 0 del marcador ('host'); (19-12-2026) equipo B (puestos 2 y 3) = 'guest'
    for (const p of room.players) {
      const id = accountOf(p);
      const teamA = (p.seat ?? 0) < 2;
      const won = r.winner === (teamA ? 'host' : 'guest');
      const mine = teamA ? r.games.host : r.games.guest;
      const theirs = teamA ? r.games.guest : r.games.host;
      if (id) add({ accountId: id, modo: '2v2_online', won: won && !p.gone, abandoned: !!p.gone, gamesWon: mine, gamesLost: theirs, matchId: room.id, surrendered: !!p.gone, rivalLeft: false, skin: p.profile.skin, bet2v2: p.profile.bet2v2 === 2 ? 2 : 1 });
    }
    return out;
  }
  const modo: OnlineStatMode = room.key || room.friendly ? '1v1_online' : 'ranked';
  const left = r.reason === 'abandon' || r.reason === 'disconnect';
  room.players.forEach((p, i) => {
    const id = accountOf(p);
    if (!id) return;
    const role = i === 0 ? 'host' : 'guest';
    const won = r.winner === role;
    const mine = role === 'host' ? r.games.host : r.games.guest;
    const theirs = role === 'host' ? r.games.guest : r.games.host;
    add({ accountId: id, modo, won, abandoned: left && !won, gamesWon: mine, gamesLost: theirs, matchId: room.id, surrendered: r.reason === 'abandon' && !won, rivalLeft: left && won, skin: p.profile.skin, bet2v2: 1 });
  });
  return out;
}

type Row = { jugadas: number; ganadas: number; perdidas: number; abandonos: number; games_ganados: number; games_perdidos: number };

/** suma los partidos a sus filas (lee la fila y la reemplaza con +1) */
export async function recordStats(db: SupabaseDb, entries: readonly StatEntry[], now = Date.now()) {
  for (const e of entries) {
    const [r] = await db.select<Row>('usuarios_estadisticas', `select=jugadas,ganadas,perdidas,abandonos,games_ganados,games_perdidos&${eq('usuario_id', e.accountId)}&${eq('modo', e.modo)}`);
    const n = (v: unknown) => Number(v) || 0;
    await db.upsert('usuarios_estadisticas', {
      usuario_id: e.accountId,
      modo: e.modo,
      jugadas: n(r?.jugadas) + 1,
      ganadas: n(r?.ganadas) + (e.won ? 1 : 0),
      perdidas: n(r?.perdidas) + (e.won ? 0 : 1),
      abandonos: n(r?.abandonos) + (e.abandoned ? 1 : 0),
      games_ganados: n(r?.games_ganados) + Math.max(0, Math.floor(e.gamesWon)),
      games_perdidos: n(r?.games_perdidos) + Math.max(0, Math.floor(e.gamesLost)),
      ultima_partida: new Date(now).toISOString(),
    }, 'usuario_id,modo', 'usuario_id');
  }
}

/** (cambio 839) quien paga los premios del partido (GameService.grant): así este archivo no depende de las reglas */
export interface MatchPayer {
  grant(usuarioId: string, op: string, args: unknown[]): Promise<{ results: ({ ok: true } | { ok: false; error: string })[] }>;
}

/**
 * (cambio 839) PAGA un partido online con el resultado del SERVIDOR: EXP, monedas, MONEDAS 2v2 (con su apuesta), maestría y rachas
 * (domain/matchRewards.ts, operación interna 'partido.online'; una vez por sala). Las misiones las manda la app ('partido.fin').
 */
export async function payOnlineMatch(game: MatchPayer, e: StatEntry) {
  const r = await game.grant(e.accountId, 'partido.online', [e.matchId, {
    win: e.won, surrendered: e.surrendered, rivalLeft: e.rivalLeft, doubles: e.modo === '2v2_online',
    playerGames: e.gamesWon, rivalGames: e.gamesLost, bet2v2: e.bet2v2, skin: e.skin,
  }]);
  const x = r.results[0];
  if (x && !x.ok) throw new Error(`${e.matchId}: ${x.error}`);
}
