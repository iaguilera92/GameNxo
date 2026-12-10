import { commit, getPlayer } from '../domain/playerStore';
import { awaitOp, playOp } from '../net/gameOps';
import { gameClock, setServerTime } from '../domain/timeSource';
import * as risk from '../domain/riskMode';
import { fetchRisk, postRiskActivate } from '../net/riskApi';
import * as ranked from '../domain/ranked';
import * as login from '../domain/dailyLogin';
import * as shopGift from '../domain/shopGift';
import { playerRank } from '../domain/ranks';
import type { RankedOutcome } from '../domain/rankedState';
import { syncLeague2v2 } from './League2v2';

/**
 * Fachada de Ranked y del premio diario para las escenas: aplica las operaciones puras de
 * domain/ranked.ts y domain/dailyLogin.ts con la hora del juego y guarda con playerStore.
 * Con backend, estas funciones pasarán a llamar a la API (el servidor decide saldos y premios).
 */

const now = () => gameClock.now();

/** Arranque: una partida Ranked que quedó a medias (app cerrada) cuenta como abandono; cierra semana / mes. */
export function bootRanked() {
  const before = getPlayer();
  // (cambio 834) por el servidor si había partida a medias (abandono); si no, solo se pone al día local
  if (before.ranked.pending) playOp('liga.abandono', []);
  else {
    const after = ranked.abandonPending(before as never, now());
    if (after !== before) commit(() => ({ ok: true as const, state: after }));
  }
  syncLeague2v2(); // LIGA 2v2: cierra su semana igual
}

/** Pone semana / mes / desbloqueo al día (y guarda si cambió). */
export function syncRanked() {
  const before = getPlayer();
  const after = ranked.syncRanked(before as never, now());
  if (after !== before) commit(() => ({ ok: true as const, state: after }));
}

export const rankedView = () => ranked.rankedView(getPlayer() as never, now());
export const leagueLeaders = () => ranked.leagueLeaders(getPlayer() as never, now());
export const rankedState = () => getPlayer().ranked;

/** Liga actual (Bronce si aún no se desbloqueó). */
export const myLeague = () => playerRank(getPlayer());

/** Posición actual en la tabla de la liga (solo si Ranked está desbloqueado). */
export function myPosition(): number | undefined {
  if (!getPlayer().ranked.unlocked) return undefined;
  return rankedView().position ?? undefined;
}

/** Id único de partida. */
export function newMatchId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const a = new Uint32Array(4);
  c?.getRandomValues?.(a);
  return `m-${Date.now().toString(36)}-${[...a].map((x) => x.toString(36)).join('')}`;
}

/** (cambio 834) la entrada la cobra el servidor */
export function enterRanked(matchId: string, bet: number) {
  return playOp('liga.entrar', [matchId, bet]);
}

/** Liquida la partida Ranked en curso (si la hay). null = no había partida Ranked pendiente. */
export function settleCurrentRanked(outcome: RankedOutcome): ranked.Settlement | null {
  const p = getPlayer().ranked.pending;
  if (!p) return null;
  if (outcome !== 'win' && outcome !== 'loss' && outcome !== 'surrender') {
    const res = commit((s) => ranked.settleRanked(s, p.matchId, outcome, now()));
    return res.ok ? res.settlement : null;
  }
  const res = playOp('liga.liquidar', [p.matchId, outcome]); // (cambio 834) por el servidor
  return res.ok ? (res.out as { settlement: ranked.Settlement }).settlement : null;
}

export function claimWeekly(week: string): { ok: true; given: boolean } | { ok: false; error: string } {
  const r = playOp('liga.semana', [week]); // (cambio 834) por el servidor
  return r.ok ? { ok: true, given: (r.out as { given: boolean }).given } : r;
}

/** Resultados semanales pendientes de revisar o cobrar. */
export const pendingWeekly = () => getPlayer().ranked.rewards.filter((w) => !w.claimed);

/** Consume el aviso una sola vez entre ambas pestañas y futuras visitas a Liga. */
export function consumeClosedLeagueSeason(): string | undefined {
  const { closedSeason } = getPlayer().ranked;
  if (closedSeason) playOp('liga.temporada_vista', []); // (cambio 836) por el servidor
  return closedSeason;
}

export function markRankedSeen() {
  const before = getPlayer();
  if (ranked.markRankedSeen(before as never) !== before) playOp('liga.visto', []); // (cambio 836) por el servidor
}

// ---------------------------------------------------------------- MODO RIESGO x2

/** Estado del evento con la hora del juego (sincronizada con el servidor). */
export const riskModeStatus = (): risk.RiskStatus => {
  const t = now();
  // PRUEBA de MODO DESARROLLO (devActivateRisk): se ve activo 10 min; las apuestas NO se doblan (eso solo lo decide la activación real)
  if (devRiskEnd > t) return { phase: 'active', multiplier: 1, msLeft: devRiskEnd - t, endsAt: devRiskEnd };
  return risk.riskStatus(getPlayer().riskMode, t);
};

/** fin de la PRUEBA local del MODO RIESGO (solo MODO DESARROLLO, en memoria) */
let devRiskEnd = 0;
/** (18-11-2026) MODO DESARROLLO: activa una PRUEBA visual de 10 min cualquier día (sin servidor, sin x2 real en las apuestas). */
export function devActivateRisk() {
  devRiskEnd = now() + risk.RISK_MODE.durationMs;
}

/** ¿Ya se activó esta semana (se esté jugando o ya terminado)? Se restablece el lunes siguiente. */
export const riskUsedThisWeek = () => getPlayer().riskMode?.week === risk.riskWeekAt(now());

/** Aplica la respuesta del servidor: su hora y su activación mandan. */
function applyRiskReply(r: { now: number; risk: unknown }) {
  setServerTime(r.now);
  const before = getPlayer();
  const after = risk.applyServerRisk(before as never, r.risk);
  if (after !== before) commit(() => ({ ok: true as const, state: after }));
}

/** Pide el estado al servidor (al abrir Ranked / reconectar). false = sin conexión: se sigue con lo guardado. */
export async function syncRiskMode(): Promise<boolean> {
  const r = await fetchRisk();
  if (!r) return false;
  applyRiskReply(r);
  return true;
}

export type RiskActivateError = risk.RiskError | 'offline' | 'unknown';
/** Activa el MODO RIESGO x2 en el servidor (único que lo decide). */
export async function activateRiskMode(): Promise<{ ok: true } | { ok: false; error: RiskActivateError }> {
  const r = await postRiskActivate();
  if (!r) return { ok: false, error: 'offline' };
  applyRiskReply(r);
  if (r.ok) return { ok: true };
  const e = r.error;
  return { ok: false, error: e === 'not_monday' || e === 'already_used' || e === 'active' ? e : 'unknown' };
}

// ---------------------------------------------------------------- premio diario

export const loginStatus = () => login.loginStatus(getPlayer() as never, now());
/** REGALO GRATIS de la Tienda (domain/shopGift.ts). */
export function claimShopGift(cash = 0, force = false) {
  return commit((s) => shopGift.claimGift(s, now(), Math.random, cash, force));
}
/**
 * (cambio 832) cobrar el REGALO de la Tienda: se sortea, así que con el servidor lo decide él (sin conexión: 'sin_conexion').
 * `guide` = el de la guía del nivel 5 (el servidor revisa que no se haya usado).
 */
export async function claimShopGiftAsync(guide: boolean): Promise<{ ok: true; amount: number; kind: shopGift.GiftKind } | { ok: false; error: string }> {
  const r = await awaitOp('tienda.regalo', [guide]);
  return r.ok ? { ok: true, ...(r.out as { amount: number; kind: shopGift.GiftKind }) } : r;
}
export function shopGiftStatus() {
  return shopGift.giftStatus(getPlayer(), now());
}

/** (cambio 830) por net/gameOps.ts (el servidor lo cobra). `override` = el premio de la guía del nivel 3 (el servidor revisa si vale) */
export function claimLogin(override?: login.LoginReward): { given: login.LoginReward | null; day: number } {
  const r = playOp('diario.cobrar', [!!override]);
  return r.ok ? (r.out as { given: login.LoginReward | null; day: number }) : { given: null, day: 0 };
}
export function claimLoginRewardAdBonus(override?: login.LoginReward): { given: login.LoginReward | null } {
  const r = playOp('diario.anuncio', [!!override]);
  return r.ok ? (r.out as { given: login.LoginReward | null }) : { given: null };
}
