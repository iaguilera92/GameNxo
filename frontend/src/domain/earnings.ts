/**
 * (10-12-2026, usuario, cambio 821) LO GANADO POR ORIGEN: cuánto ha cobrado el jugador desde cada fuente (pase, ruleta, cofre, premio
 * diario, regalo de la Tienda, liga 1v1, liga 2v2, maestría, amigos). Solo TOTALES acumulados (no un historial: no saturar la BD).
 * Viaja al servidor (profileWire.ts → tabla usuarios_ganancias) y nunca baja: el servidor guarda el mayor de cada columna.
 *
 * `tally` se pone al final de cada función que cobra un premio: compara el estado antes y después y suma lo que SUBIÓ (monedas, monedas
 * 2v2, dinero, rayos e ítems nuevos). TypeScript puro, sin Phaser ni DOM.
 */
import type { PlayerState } from './player';

export const EARN_ORIGINS = ['pase', 'ruleta', 'cofre', 'premio_diario', 'tienda', 'liga_1v1', 'liga_2v2', 'maestria', 'amigos'] as const;
export type EarnOrigin = (typeof EARN_ORIGINS)[number];

export interface Earned {
  coins: number;
  coins2v2: number;
  cash: number;
  rays: number;
  /** ítems nuevos recibidos */
  items: number;
  /** veces que cobró algo de este origen */
  times: number;
}
export type EarnedByOrigin = Partial<Record<EarnOrigin, Earned>>;

export const newEarned = (): Earned => ({ coins: 0, coins2v2: 0, cash: 0, rays: 0, items: 0, times: 0 });

const up = (a: number, b: number) => (Number.isFinite(a) && Number.isFinite(b) && a > b ? Math.floor(a - b) : 0);

/** suma a `r.state` lo que subió respecto de `before` como ganado en `origin`. Sin estado nuevo, con error o sin nada ganado: igual */
export function tally<R>(before: Readonly<PlayerState>, r: R, origin: EarnOrigin): R {
  const res = r as unknown as { ok?: boolean; state?: PlayerState } | null;
  if (!res || res.ok === false || !res.state || res.state === before) return r;
  const s = res.state;
  const had = new Set(before.owned);
  const d: Earned = {
    coins: up(s.coins, before.coins),
    coins2v2: up(s.coins2v2 ?? 0, before.coins2v2 ?? 0),
    cash: up(s.gems, before.gems),
    rays: up(s.zone.rays, before.zone.rays),
    items: s.owned.filter((i) => !had.has(i)).length,
    times: 1,
  };
  if (!d.coins && !d.coins2v2 && !d.cash && !d.rays && !d.items) return r;
  const e = s.earned?.[origin] ?? newEarned();
  const sum: Earned = { coins: e.coins + d.coins, coins2v2: e.coins2v2 + d.coins2v2, cash: e.cash + d.cash, rays: e.rays + d.rays, items: e.items + d.items, times: e.times + 1 };
  return { ...r, state: { ...s, earned: { ...s.earned, [origin]: sum } } };
}

/** lo guardado → solo orígenes conocidos y enteros sin negativos; nada = undefined */
export function sanitizeEarned(raw: unknown): EarnedByOrigin | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: EarnedByOrigin = {};
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  for (const o of EARN_ORIGINS) {
    const x = (raw as Record<string, unknown>)[o] as Record<string, unknown> | undefined;
    if (!x || typeof x !== 'object') continue;
    out[o] = { coins: n(x.coins), coins2v2: n(x.coins2v2), cash: n(x.cash), rays: n(x.rays), items: n(x.items), times: n(x.times) };
  }
  return Object.keys(out).length ? out : undefined;
}

/** el mayor de cada columna (lo ganado nunca baja: une lo del teléfono con lo del servidor) */
export function mergeEarned(a: EarnedByOrigin | undefined, b: EarnedByOrigin | undefined): EarnedByOrigin | undefined {
  const out: EarnedByOrigin = {};
  for (const o of EARN_ORIGINS) {
    const x = a?.[o];
    const y = b?.[o];
    if (!x && !y) continue;
    const p = x ?? newEarned();
    const q = y ?? newEarned();
    out[o] = { coins: Math.max(p.coins, q.coins), coins2v2: Math.max(p.coins2v2, q.coins2v2), cash: Math.max(p.cash, q.cash), rays: Math.max(p.rays, q.rays), items: Math.max(p.items, q.items), times: Math.max(p.times, q.times) };
  }
  return Object.keys(out).length ? out : undefined;
}
