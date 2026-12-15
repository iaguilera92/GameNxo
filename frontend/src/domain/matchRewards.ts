/**
 * (10-12-2026, usuario, cambio 835) PREMIOS DEL PARTIDO, en un solo paso: EXP, monedas (1v1), MONEDAS 2v2 (con la apuesta x1 / x2 y el MVP),
 * misiones, maestría, rachas, estadísticas, avisos de la guía y la APUESTA DEL TUTORIAL. Antes los sumaba MatchEndScene uno por uno; ahora
 * es la operación 'partido.fin' (serverOps.ts), que el servidor hace con SUS reglas (las mismas de siempre) y paga cada partido UNA vez.
 *
 * Contra bots el partido se juega en el teléfono: el resultado lo dice la app, pero los montos los calcula el servidor (la app no elige
 * cuánto gana), cada partido se paga una vez (`paidMatches`) y no se pagan dos partidos con menos de MATCH_MIN_GAP_MS entre ellos.
 */
import { COINS_LOSS, COINS_SURRENDER, COINS_WIN, MAX_LEVEL, XP_LOSS, XP_SURRENDER, XP_WIN } from '../config';
import { clonePlayer, itemId, type PlayerState } from './player';
import { addCoins, addXp, awardMastery, markTutorialSeen, spendCoins, type XpGain } from './operations';
import { addCoins2v2, apply2v2Result } from './coins2v2';
import { recordMatch2v2 } from './league2v2';
import { recordMatch, type LocalStatMode } from './matchStats';
import { missionCoins, type MissionId } from './matchMissions';
import { tutorialBetLevel, tutorialStakes, xpToLevelUp } from './tutorialMatch';
import { GUIDE, type GuidedMatch } from './tutorial';
import { addDefensiveUses } from './defensiveEvolution';
import type { SkinId } from '../characters/skins';

/** partidos pagados que se recuerdan */
export const PAID_MATCHES_MAX = 30;
/** tiempo mínimo entre dos partidos pagados (un partido real dura más) */
export const MATCH_MIN_GAP_MS = 15_000;
/** (27-11-2026, usuario) RACHAS fuera de la Liga desde este nivel */
export const STREAK_LEVEL = 10;

export interface MatchReport {
  win: boolean;
  surrendered: boolean;
  /** el rival (online) se rindió o se fue */
  rivalLeft: boolean;
  /** partido en red (no cuenta en las estadísticas de este teléfono: las anota el servidor) */
  lan: boolean;
  doubles: boolean;
  eventos: boolean;
  /** partido de LIGA contra bot (estadística ranked_bot; la racha la cuenta la liga) */
  ranked: boolean;
  tutorial: boolean;
  guide: GuidedMatch | null;
  /** 2v2 guiado del nivel 11 */
  l11: boolean;
  /** sin monedas (2v2 del nivel 11) */
  noBet: boolean;
  missions: MissionId[];
  missionList: MissionId[] | null;
  missionsRequired: boolean;
  playerGames: number;
  rivalGames: number;
  /** apuesta 2v2 elegida (x1 / x2; si no alcanza, x1) */
  bet2v2: number;
  /** 2v2: fuiste el que hizo más puntos */
  mvp: boolean;
  /** personaje con que jugaste (maestría) */
  skin: string;
  /** con la APUESTA DEL TUTORIAL (niveles 10 a 19) */
  tutBet: boolean;
  /** (15-12-2026) veces que usaste cada DEFENSIVO en el partido (id → usos): sube la EVOLUCIÓN (domain/defensiveEvolution.ts) */
  defUses?: Record<string, number>;
}

export interface MatchRewards {
  duplicate: boolean;
  xp: XpGain;
  coins: { before: number; gained: number; after: number };
  c2: { before: number; after: number; delta: number; bet: number } | null;
  mvp: number;
  missionCoins: number;
  mastery: { skin: string; before: number; after: number } | null;
  tutBet: { entry: number; pot: number; delta: number } | null;
}

const GUIDE_OF: Record<GuidedMatch, string> = { first: GUIDE.firstMatch, spin: GUIDE.spin, l3: GUIDE.l3, l4: GUIDE.spin, l5: GUIDE.l5, l6: GUIDE.l6, l7: GUIDE.l7, l8: GUIDE.l8, l9: GUIDE.l9 };

const noXp = (s: PlayerState): XpGain => ({ gained: 0, levelsUp: 0, before: { level: s.level, xp: s.xp }, after: { level: s.level, xp: s.xp } });

/** Entrega los premios de un partido (una vez por `matchId`). */
export function finishMatch(s0: PlayerState, matchId: string, r: MatchReport, now: number): { ok: true; state: PlayerState; out: MatchRewards } | { ok: false; error: string } {
  const empty: MatchRewards = { duplicate: true, xp: noXp(s0), coins: { before: s0.coins, gained: 0, after: s0.coins }, c2: null, mvp: 0, missionCoins: 0, mastery: null, tutBet: null };
  const paid = s0.paidMatches ?? [];
  if (paid.some((m) => m.id === matchId)) return { ok: true, state: s0, out: empty };
  // (cambio 839) las misiones de un partido online no cuentan para la espera (llegan junto con su pago)
  if (paid.some((m) => !m.id.endsWith(':misiones') && m.at > now - MATCH_MIN_GAP_MS && m.at <= now)) return { ok: false, error: 'muy_rapido' };
  if (r.tutorial && s0.level >= MAX_LEVEL) return { ok: false, error: 'no_es_tutorial' };
  let s = clonePlayer(s0);
  s.paidMatches = [...paid, { id: matchId, at: now }].slice(-PAID_MATCHES_MAX);
  const outcome = r.surrendered ? 'surrender' : r.win ? 'win' : 'loss';
  const step = (res: { ok: true; state: PlayerState } | { ok: false; error: string }) => {
    if (res.ok) s = res.state;
  };

  // la guía del 2v2 del nivel 11 se completa al ganar (sin monedas)
  const noBet = r.noBet || r.l11;
  if (r.l11 && r.win) step(markTutorialSeen(s, GUIDE.l11));

  // APUESTA DEL TUTORIAL: ganar paga el premio, perder devuelve la entrada, rendirse la pierde (se liquida aquí entera)
  let tutBet: MatchRewards['tutBet'] = null;
  if (r.tutBet && !r.doubles && tutorialBetLevel(s.level, false)) {
    const st = tutorialStakes(s.coins);
    const payout = outcome === 'win' ? st.prize : outcome === 'loss' ? st.entry : 0;
    const delta = payout - st.entry;
    if (delta > 0) step(addCoins(s, delta));
    else if (delta < 0) step(spendCoins(s, Math.min(-delta, s.coins)));
    tutBet = { entry: st.entry, pot: st.prize, delta };
  }

  // ESTADÍSTICAS (las de red las anota el servidor al terminar el partido)
  if (!r.lan) {
    const mode: LocalStatMode = r.eventos ? 'evento' : r.doubles ? '2v2' : r.ranked ? 'ranked_bot' : '1v1_bot';
    step(recordMatch(s, mode, { won: r.win, abandoned: r.surrendered, gamesWon: r.playerGames, gamesLost: r.rivalGames, at: now }));
  }
  const out: MatchRewards = { ...empty, duplicate: false, tutBet };
  if (r.eventos) return { ok: true, state: s, out };

  // RACHAS fuera de la Liga (la Liga las cuenta al liquidar)
  if (!r.ranked && s.level >= STREAK_LEVEL) {
    const t = { ...s.ranked.total };
    t.streak = r.win && !r.surrendered ? t.streak + 1 : 0;
    t.bestStreak = Math.max(t.bestStreak, t.streak);
    s = { ...s, ranked: { ...s.ranked, total: t } };
  }

  // EXP: rendirte no da; si el rival se va, lo de perder si ganaste al menos un juego. Tutorial: un partido = un nivel (con sus misiones)
  const allMissions = !r.missionsRequired || !r.missionList || r.missionList.every((m) => r.missions.includes(m));
  const tutLoss = r.tutorial && !r.win;
  const base = r.surrendered ? XP_SURRENDER : r.rivalLeft ? (r.playerGames >= 1 ? XP_LOSS : 0) : r.win ? XP_WIN : r.guide === 'first' ? 0 : XP_LOSS;
  const gained = tutLoss || (r.tutorial && !allMissions) ? 0 : r.tutorial ? xpToLevelUp(s.level, s.xp) : base;
  const xp = addXp(s, gained);
  if (xp.ok) {
    s = xp.state;
    out.xp = xp.xp;
  }
  if (!r.surrendered && r.guide && r.win) step(markTutorialSeen(s, GUIDE_OF[r.guide]));

  // MONEDAS del 1v1 (en el 2v2 no: solo MONEDAS 2v2)
  if (!r.doubles) {
    const before = s.coins;
    step(addCoins(s, tutLoss ? 0 : r.surrendered ? COINS_SURRENDER : r.win ? COINS_WIN : COINS_LOSS));
    out.coins = { before, gained: s.coins - before, after: s.coins };
  } else out.coins = { before: s.coins, gained: 0, after: s.coins };

  // MONEDAS 2v2: resultado con la apuesta (cuenta en la LIGA 2v2) y el MVP (+1)
  if (r.doubles && !tutLoss && !noBet) {
    const a = apply2v2Result(s, outcome, r.bet2v2);
    s = recordMatch2v2(a.state, now, outcome === 'win', a.delta);
    out.c2 = { before: a.before, after: a.after, delta: a.delta, bet: a.bet };
    if (r.mvp) {
      s = addCoins2v2(s, 1);
      out.mvp = 1;
    }
  }

  // MISIONES del partido (en el 2v2, en MONEDAS 2v2)
  const mc = tutLoss || noBet ? 0 : missionCoins(r.missions, r.doubles);
  if (mc > 0) {
    if (r.doubles) {
      s = addCoins2v2(s, mc);
      out.missionCoins = mc;
    } else {
      const before = s.coins;
      step(addCoins(s, mc));
      out.missionCoins = s.coins - before;
    }
  }

  // MAESTRÍA del personaje con que ganaste (solo si es tuyo)
  if (r.win && !r.surrendered && !r.tutorial && (s.owned.includes(itemId.skin(r.skin as SkinId)) || s.equipped.skin === r.skin)) {
    const m = awardMastery(s, r.skin);
    if (m.ok) {
      s = m.state;
      if (m.gained > 0) out.mastery = { skin: r.skin, before: m.before, after: m.after };
    }
  }
  return { ok: true, state: s, out };
}

/**
 * (cambio 839) partido ONLINE en el servidor: el resultado ya lo pagó él ('partido.online'); del informe de la app solo se pagan las
 * MISIONES (una vez por partido: id `<partido>:misiones`).
 */
export function payMissionsOnly(s0: PlayerState, matchId: string, r: MatchReport, now: number): { ok: true; state: PlayerState; out: MatchRewards } {
  const out: MatchRewards = { duplicate: true, xp: noXp(s0), coins: { before: s0.coins, gained: 0, after: s0.coins }, c2: null, mvp: 0, missionCoins: 0, mastery: null, tutBet: null };
  const key = `${matchId.slice(0, 50)}:misiones`;
  const paid = s0.paidMatches ?? [];
  if (paid.some((m) => m.id === key)) return { ok: true, state: s0, out };
  const mc = r.noBet ? 0 : missionCoins(r.missions, r.doubles);
  if (mc <= 0) return { ok: true, state: s0, out };
  let s = clonePlayer(s0);
  s.paidMatches = [...paid, { id: key, at: now }].slice(-PAID_MATCHES_MAX);
  if (r.doubles) s = addCoins2v2(s, mc);
  else {
    const a = addCoins(s, mc);
    if (a.ok) s = a.state;
  }
  return { ok: true, state: s, out: { ...out, duplicate: false, missionCoins: mc } };
}

/**
 * (15-12-2026, usuario) suma los usos de DEFENSIVO de un partido a su EVOLUCIÓN, una vez por partido (el id `<partido>:def` queda en paidMatches).
 * Va aparte de los premios porque en los partidos online el servidor solo paga las misiones de la app.
 */
export function applyDefensiveUses(s: PlayerState, matchId: string, uses: Readonly<Record<string, number>> | undefined, now: number): PlayerState {
  if (!uses || !Object.keys(uses).length) return s;
  const key = `${matchId.slice(0, 54)}:def`;
  const paid = s.paidMatches ?? [];
  if (paid.some((m) => m.id === key)) return s;
  const n = clonePlayer(addDefensiveUses(s, uses));
  n.paidMatches = [...paid, { id: key, at: now }].slice(-PAID_MATCHES_MAX);
  return n;
}
// ---------------------------------------------------------------- guardado

const MATCH_ID = /^[A-Za-z0-9:._-]{1,60}$/;

export function sanitizePaidMatches(raw: unknown): { id: string; at: number }[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is { id: string; at: number } => !!m && typeof m.id === 'string' && MATCH_ID.test(m.id) && typeof m.at === 'number' && Number.isFinite(m.at) && m.at > 0)
    .map((m) => ({ id: m.id, at: m.at }))
    .slice(-PAID_MATCHES_MAX);
}

/** los de ambos lados, sin repetir, los últimos PAID_MATCHES_MAX por hora */
export function mergePaidMatches(a: readonly { id: string; at: number }[] | undefined, b: readonly { id: string; at: number }[]): { id: string; at: number }[] {
  const byId = new Map<string, number>();
  for (const m of [...(a ?? []), ...b]) if (MATCH_ID.test(m.id) && m.at > 0) byId.set(m.id, Math.max(byId.get(m.id) ?? 0, m.at));
  return [...byId].map(([id, at]) => ({ id, at })).sort((x, y) => x.at - y.at).slice(-PAID_MATCHES_MAX);
}
