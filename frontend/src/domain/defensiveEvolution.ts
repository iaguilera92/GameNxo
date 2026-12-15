/**
 * (15-12-2026, usuario) EVOLUCIÓN DEL DEFENSIVO: cada defensivo sube de nivel (1 a 5) usándolo en partidas. Cada nivel se COBRA (como las maestrías):
 * da EXP; el nivel 3 da 2 de dinero y el nivel 5 da 5 de dinero y deja la EVOLUCIÓN lista para ACTIVAR (solo en ese defensivo).
 * En el partido, tras 4 defensivos el botón brilla y el siguiente defensivo sale evolucionado (la devolución pega en la red y cae una cortita).
 *
 * Los usos los cuenta el servidor al pagar el partido (`MatchReport.defUses`, con tope por partido); no hay montos ni premios que elija la app.
 * TypeScript puro, sin Phaser ni DOM.
 */
import type { PlayerState } from './player';
import { clonePlayer } from './player';
import { addXp } from './operations';
import { tally } from './earnings';

export const DEF_EVO = {
  levels: 5,
  /** usos que pide CADA nivel (el 1.º 10, el 2.º 20 … el 5.º 50) */
  usesPerLevel: [10, 20, 30, 40, 50] as readonly number[],
  /** EXP de cuenta que da cobrar cada nivel (1 a 5) */
  xp: [100, 200, 300, 400, 500] as readonly number[],
  /** DINERO (billetes) por nivel cobrado */
  cash: { 3: 2, 5: 5 } as Readonly<Record<number, number>>,
  /** defensivos usados en un partido para que el botón brille y el siguiente salga evolucionado */
  matchCharge: 4,
  /** tope de usos que cuenta UN partido por defensivo (el informe lo manda la app) */
  matchUseCap: 40,
} as const;
/** usos totales para alcanzar cada nivel (10, 30, 60, 100, 150) */
export const DEF_EVO_TOTALS: readonly number[] = DEF_EVO.usesPerLevel.reduce<number[]>((a, n) => [...a, (a[a.length - 1] ?? 0) + n], []);
export const DEF_EVO_MAX_USES = DEF_EVO_TOTALS[DEF_EVO_TOTALS.length - 1];

export interface DefEvoEntry {
  /** usos acumulados (tope DEF_EVO_MAX_USES) */
  uses: number;
  /** niveles ya cobrados (0 a 5) */
  claimed: number;
  /** la evolución está activada (solo con claimed = 5) */
  active?: boolean;
}

/** nivel alcanzado (0 a 5) con `uses` usos */
export function defEvoLevel(uses: number): number {
  let lv = 0;
  for (const t of DEF_EVO_TOTALS) if (uses >= t) lv++;
  return lv;
}
export const defEvoOf = (s: Pick<PlayerState, 'defEvo'>, id: string): DefEvoEntry => s.defEvo?.[id] ?? { uses: 0, claimed: 0 };
/** progreso hacia el siguiente nivel: usos dentro del nivel actual y los que pide (null = nivel máximo) */
export function defEvoProgress(uses: number): { level: number; inLevel: number; need: number | null } {
  const level = defEvoLevel(uses);
  if (level >= DEF_EVO.levels) return { level, inLevel: 0, need: null };
  const base = level ? DEF_EVO_TOTALS[level - 1] : 0;
  return { level, inLevel: uses - base, need: DEF_EVO.usesPerLevel[level] };
}
/** el siguiente nivel por cobrar (o null) */
export function defEvoClaimable(s: Pick<PlayerState, 'defEvo'>, id: string): number | null {
  const e = defEvoOf(s, id);
  const next = e.claimed + 1;
  return next <= DEF_EVO.levels && next <= defEvoLevel(e.uses) ? next : null;
}
/** aviso (círculo rojo con pulso) en la tarjeta de un defensivo: hay un nivel por cobrar */
export const defEvoHasPending = (s: Pick<PlayerState, 'defEvo'>, id: string) => defEvoClaimable(s, id) !== null;
/** la evolución de ese defensivo se cobró (nivel 5) y está activada */
export const defEvoActive = (s: Pick<PlayerState, 'defEvo'>, id: string) => defEvoOf(s, id).claimed >= DEF_EVO.levels && defEvoOf(s, id).active === true;

/** Suma los usos de un partido (ya revisados: ids de defensivos y topes). Los defensivos que no se tienen equipados igual cuentan solo si vienen en el informe. */
export function addDefensiveUses(s: PlayerState, uses: Readonly<Record<string, number>>): PlayerState {
  const ids = Object.keys(uses).filter((k) => Number.isFinite(uses[k]) && uses[k] > 0);
  if (!ids.length) return s;
  const n = clonePlayer(s);
  const map: Record<string, DefEvoEntry> = { ...n.defEvo };
  let changed = false;
  for (const id of ids) {
    const e = map[id] ?? { uses: 0, claimed: 0 };
    const total = Math.min(DEF_EVO_MAX_USES, e.uses + Math.min(DEF_EVO.matchUseCap, Math.floor(uses[id])));
    if (total === e.uses) continue;
    map[id] = { ...e, uses: total };
    changed = true;
  }
  if (!changed) return s;
  n.defEvo = map;
  return n;
}

type R = { ok: true; state: PlayerState; given: boolean } | { ok: false; error: string };
/** Cobra el nivel `level` de un defensivo (en orden: 1, 2, 3 …). Da EXP, el dinero del nivel y, en el 5, deja la evolución lista. Idempotente. */
function claimDefEvoRaw(s: PlayerState, id: string, level: number): R {
  const e = defEvoOf(s, id);
  if (!Number.isInteger(level) || level !== e.claimed + 1 || level > defEvoLevel(e.uses)) return { ok: true, state: s, given: false };
  let n = clonePlayer(s);
  n.defEvo = { ...n.defEvo, [id]: { ...e, claimed: level } };
  const xp = addXp(n, DEF_EVO.xp[level - 1]);
  if (xp.ok) n = xp.state;
  n.gems += DEF_EVO.cash[level] ?? 0;
  return { ok: true, state: n, given: true };
}
export function claimDefEvo(s: PlayerState, id: string, level: number): R {
  return tally(s, claimDefEvoRaw(s, id, level), 'maestria');
}
/** Activa o desactiva la evolución de un defensivo (solo si ya cobró el nivel 5). */
export function setDefEvoActive(s: PlayerState, id: string, on: boolean): R {
  const e = defEvoOf(s, id);
  if (e.claimed < DEF_EVO.levels) return { ok: false, error: 'evolucion_bloqueada' };
  if ((e.active === true) === on) return { ok: true, state: s, given: false };
  const n = clonePlayer(s);
  n.defEvo = { ...n.defEvo, [id]: { uses: e.uses, claimed: e.claimed, ...(on ? { active: true } : {}) } };
  return { ok: true, state: n, given: true };
}

/** Revisa lo guardado (migrate / servidor): ids válidos, usos con tope, nivel cobrado ≤ nivel alcanzado, activa solo con el 5. */
export function sanitizeDefEvo(raw: unknown, validId: (id: string) => boolean): Record<string, DefEvoEntry> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, DefEvoEntry> = {};
  for (const [id, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!validId(id) || !v || typeof v !== 'object') continue;
    const x = v as Record<string, unknown>;
    const uses = typeof x.uses === 'number' && Number.isFinite(x.uses) ? Math.max(0, Math.min(DEF_EVO_MAX_USES, Math.floor(x.uses))) : 0;
    const claimedRaw = typeof x.claimed === 'number' && Number.isFinite(x.claimed) ? Math.floor(x.claimed) : 0;
    const claimed = Math.max(0, Math.min(DEF_EVO.levels, defEvoLevel(uses), claimedRaw));
    if (!uses && !claimed) continue;
    out[id] = { uses, claimed, ...(x.active === true && claimed >= DEF_EVO.levels ? { active: true } : {}) };
  }
  return Object.keys(out).length ? out : undefined;
}
