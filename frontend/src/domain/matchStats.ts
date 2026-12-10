/**
 * (10-12-2026, usuario, cambio 824) ESTADÍSTICAS por modo: solo contadores (jugadas, ganadas, perdidas, abandonos, games y fecha del último).
 * Aquí van los partidos de ESTE teléfono contra bots (1v1_bot, ranked_bot, 2v2, evento): viajan con el perfil (usuarios_estadisticas) y
 * nunca bajan. Los partidos ONLINE (1v1_online, ranked, 2v2_online) los anota el servidor al terminar (no se pueden falsear).
 * TypeScript puro, sin Phaser ni DOM.
 */
import type { PlayerState } from './player';

export const LOCAL_STAT_MODES = ['1v1_bot', 'ranked_bot', '2v2', 'evento'] as const;
export type LocalStatMode = (typeof LOCAL_STAT_MODES)[number];

export interface MatchStat {
  played: number;
  won: number;
  lost: number;
  abandons: number;
  gamesWon: number;
  gamesLost: number;
  /** último partido (ms); 0 = nunca */
  last: number;
}
export type MatchStats = Partial<Record<LocalStatMode, MatchStat>>;

const newStat = (): MatchStat => ({ played: 0, won: 0, lost: 0, abandons: 0, gamesWon: 0, gamesLost: 0, last: 0 });
const n0 = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

/** suma un partido terminado (también el rendido: cuenta como perdido y abandono) */
export function recordMatch(s: PlayerState, mode: LocalStatMode, r: { won: boolean; abandoned: boolean; gamesWon: number; gamesLost: number; at: number }): { ok: true; state: PlayerState } {
  const e = s.stats?.[mode] ?? newStat();
  const won = r.won && !r.abandoned;
  const next: MatchStat = {
    played: e.played + 1,
    won: e.won + (won ? 1 : 0),
    lost: e.lost + (won ? 0 : 1),
    abandons: e.abandons + (r.abandoned ? 1 : 0),
    gamesWon: e.gamesWon + n0(r.gamesWon),
    gamesLost: e.gamesLost + n0(r.gamesLost),
    last: Math.max(e.last, n0(r.at)),
  };
  return { ok: true, state: { ...s, stats: { ...s.stats, [mode]: next } } };
}

/** lo guardado → solo modos conocidos y enteros sin negativos; nada = undefined */
/** (cambio 837) partidos jugados y ganados de la cuenta: los de este teléfono contra bots (stats) + los online (statsOnline, del servidor) */
export function matchTotals(s: Readonly<PlayerState>): { played: number; won: number } {
  let played = s.statsOnline?.played ?? 0;
  let won = s.statsOnline?.won ?? 0;
  for (const m of LOCAL_STAT_MODES) {
    played += s.stats?.[m]?.played ?? 0;
    won += s.stats?.[m]?.won ?? 0;
  }
  return { played, won };
}

export function sanitizeStatsOnline(raw: unknown): { played: number; won: number } | undefined {
  const x = raw as { played?: unknown; won?: unknown } | null;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  if (!x || typeof x !== 'object') return undefined;
  const played = n(x.played);
  const won = Math.min(played, n(x.won));
  return played > 0 ? { played, won } : undefined;
}

export function sanitizeStats(raw: unknown): MatchStats | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: MatchStats = {};
  for (const m of LOCAL_STAT_MODES) {
    const x = (raw as Record<string, unknown>)[m] as Record<string, unknown> | undefined;
    if (!x || typeof x !== 'object') continue;
    out[m] = { played: n0(x.played), won: n0(x.won), lost: n0(x.lost), abandons: n0(x.abandons), gamesWon: n0(x.gamesWon), gamesLost: n0(x.gamesLost), last: n0(x.last) };
  }
  return Object.keys(out).length ? out : undefined;
}

/** el mayor de cada contador (nunca bajan: une el teléfono con el servidor) */
export function mergeStats(a: MatchStats | undefined, b: MatchStats | undefined): MatchStats | undefined {
  const out: MatchStats = {};
  for (const m of LOCAL_STAT_MODES) {
    const x = a?.[m];
    const y = b?.[m];
    if (!x && !y) continue;
    const p = x ?? newStat();
    const q = y ?? newStat();
    out[m] = { played: Math.max(p.played, q.played), won: Math.max(p.won, q.won), lost: Math.max(p.lost, q.lost), abandons: Math.max(p.abandons, q.abandons), gamesWon: Math.max(p.gamesWon, q.gamesWon), gamesLost: Math.max(p.gamesLost, q.gamesLost), last: Math.max(p.last, q.last) };
  }
  return Object.keys(out).length ? out : undefined;
}
