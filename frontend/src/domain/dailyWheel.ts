/**
 * RULETAS DIARIAS — lógica pura (estado -> nuevo estado + resultado). Sin Phaser ni DOM.
 * Igual que operations.ts: en el online el servidor ejecutará estas mismas funciones.
 *
 * Reglas:
 *  - Cada victoria en una partida completada (id único) desbloquea UNA ruleta, hasta WHEEL.perDay.
 *  - Ciclo diario: termina a las 23:59 de America/Santiago (Intl: incluye horario de verano).
 *  - Al girar, el premio se decide AQUÍ (aleatorio seguro y ponderado) y se guarda ANTES de animar:
 *    repetir la petición o cerrar la app no cambia el resultado (idempotente).
 *  - Reclamar entrega el premio y lo marca como reclamado en la MISMA operación (un solo guardado):
 *    no se puede cobrar dos veces.
 *  - Cambio de ciclo: los giros sin girar caducan; un premio ya decidido pero sin reclamar se entrega.
 */
import { addCash, addCoins, addXp, grantItem } from './operations';
import { gainChest } from './chest';
import { addCoins2v2 } from './coins2v2';
import type { OpResult } from './operations';
import { type ItemId, type PlayerState, clonePlayer, owns } from './player';
import { COSMETIC_CATALOG, WEIGHT_TOTAL, WHEEL, type WheelSlot } from './wheelConfig';
import { GUIDE_FIRST_WHEEL } from './tutorial';
import { SHOP_ITEMS } from './shopCatalog';
import { isUnlocked } from './unlocks';
import { COLOR_SKINS, charColorItem, charColorOwned, type CharColorId } from './charColors';
import { type WheelReward, type WheelSpin, type WheelState, type WheelTier, newWheelState } from './wheelState';

import { EARN_ORIGINS, tally } from './earnings';
export type { WheelReward, WheelSpin, WheelState, WheelTier } from './wheelState';

// ---------------------------------------------------------------- ciclo diario

let fmt: Intl.DateTimeFormat | null = null;
/** Fecha y hora de pared en Chile (con su horario de verano). */
function chileParts(ms: number) {
  fmt ??= new Intl.DateTimeFormat('en-CA', {
    timeZone: WHEEL.timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const p: Record<string, number> = {};
  for (const x of fmt.formatToParts(new Date(ms))) if (x.type !== 'literal') p[x.type] = Number(x.value);
  return { y: p.year, m: p.month, d: p.day, h: p.hour % 24, min: p.minute };
}

/**
 * Id del ciclo al que pertenece `ms`. Desde las 23:59 cuenta ya como el día siguiente.
 * Al salir del horario de verano en Chile el reloj pasa de 24:00 a 23:00 y la hora 23:xx se repite:
 * esa hora repetida ya va DESPUÉS de las primeras 23:59, así que cuenta como el ciclo siguiente
 * (el ciclo nunca retrocede y no hay reinicio doble).
 */
export function cycleIdAt(ms: number): string {
  const c = chileParts(ms);
  const p = chileParts(ms - 3600_000);
  const wall = (x: typeof c) => Date.UTC(x.y, x.m - 1, x.d, x.h, x.min) / 60000;
  // en la última hora real el reloj de pared avanzó menos de 59 min → se atrasó (fin del horario de verano)
  const repeated = wall(c) - wall(p) < 59;
  let { y, m, d } = c;
  if (c.h > WHEEL.resetHour || (c.h === WHEEL.resetHour && (c.min >= WHEEL.resetMinute || repeated))) {
    const next = new Date(Date.UTC(y, m - 1, d + 1));
    y = next.getUTCFullYear();
    m = next.getUTCMonth() + 1;
    d = next.getUTCDate();
  }
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Ms que faltan para el próximo reinicio (búsqueda binaria: respeta cambios de horario). */
export function msToNextReset(ms: number): number {
  const id = cycleIdAt(ms);
  let lo = ms;
  let hi = ms + 26 * 3600_000;
  if (cycleIdAt(hi) === id) return hi - ms; // no debería pasar
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (cycleIdAt(mid) === id) lo = mid;
    else hi = mid;
  }
  return hi - ms;
}

// ---------------------------------------------------------------- aleatorio seguro

export type Rng = () => number; // [0, 1)

/** Aleatorio criptográfico (Web Crypto) con 32 bits; respaldo Math.random si no existe. */
export const secureRng: Rng = () => {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.getRandomValues) {
    const a = new Uint32Array(1);
    c.getRandomValues(a);
    return a[0] / 4294967296;
  }
  return Math.random();
};

/** (cambio 830) aleatorio con semilla (mulberry32): el mismo número en el teléfono y en el servidor */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** (cambio 830) tirada del toque `tap` de un giro con semilla */
export const tapRng = (seed: number, tap: number): Rng => seededRng((seed ^ Math.imul(tap + 1, 0x9e3779b1)) >>> 0);

/** Elige por pesos enteros. */
export function pickWeighted<T extends { weight: number }>(items: T[], rng: Rng): T {
  const total = items.reduce((a, i) => a + i.weight, 0);
  let r = Math.floor(rng() * total);
  for (const it of items) {
    if (r < it.weight) return it;
    r -= it.weight;
  }
  return items[items.length - 1];
}

export function slotById(id: string): WheelSlot | undefined {
  return WHEEL.slots.find((s) => s.id === id);
}

// ---------------------------------------------------------------- operaciones

type WheelError = 'no_spin' | 'already_spun' | 'not_spun' | 'invalid' | 'already_bonus';
export type WheelResult<T = object> = ({ ok: true; state: PlayerState } & T) | { ok: false; error: WheelError };
const fail = (error: WheelError): { ok: false; error: WheelError } => ({ ok: false, error });

/**
 * Pone el estado al día con el ciclo de `now`. Si cambió: caducan los giros sin girar y se
 * entregan los premios decididos y no reclamados. Pura: devuelve un estado nuevo.
 */
export function syncCycle(s: PlayerState, now: number): PlayerState {
  const cycle = cycleIdAt(now);
  // Las versiones con la vista previa automática guardaban giros de prueba como si fueran victorias.
  const previews = new Set(s.wheel.matchIds.filter((id) => id.startsWith('dev-preview:')));
  for (const spin of s.wheel.spins) if (spin.matchId.startsWith('dev-preview:')) previews.add(spin.matchId);
  let n = s;
  if (previews.size) {
    n = clonePlayer(s);
    n.wheel.matchIds = n.wheel.matchIds.filter((id) => !previews.has(id));
    n.wheel.spins = n.wheel.spins.filter((sp) => !previews.has(sp.matchId));
    n.wheel.spins.forEach((sp, index) => { sp.index = index; });
    n.wheel.wins = Math.max(0, n.wheel.wins - previews.size);
  }
  // solo hacia delante (AAAA-MM-DD se compara como texto): una hora anterior nunca reabre ni reinicia
  if (n.wheel.cycle && cycle <= n.wheel.cycle) return n;
  if (n === s) n = clonePlayer(s);
  for (const sp of n.wheel.spins) if (sp.reward && !sp.claimed) n = applyReward(n, sp.reward, now).state;
  const { bonusSpins, week, weekCash0 } = n.wheel;
  n.wheel = newWheelState(cycle);
  n.wheel.bonusSpins = bonusSpins;
  // AYUDA AL QUE GANA POCO: al empezar una semana nueva se anota cuánto dinero llevaba ganado en total
  const wk = weekOfCycle(cycle);
  if (week === wk) {
    n.wheel.week = week;
    n.wheel.weekCash0 = weekCash0 ?? earnedCash(n);
  } else {
    n.wheel.week = wk;
    n.wheel.weekCash0 = earnedCash(n);
  }
  return n;
}

// ---------------------------------------------------------------- ayuda al que gana poco (docs/ECONOMIA.md §8.1)

/** lunes (AAAA-MM-DD) y día de la semana (0 = lunes) de un ciclo */
function weekParts(cycle: string): { week: string; day: number } {
  const t = Date.parse(`${cycle}T00:00:00Z`);
  if (!Number.isFinite(t)) return { week: '', day: 0 };
  const day = (new Date(t).getUTCDay() + 6) % 7;
  return { week: new Date(t - day * 86_400_000).toISOString().slice(0, 10), day };
}
const weekOfCycle = (cycle: string) => weekParts(cycle).week;
/** DINERO total ganado (todas las fuentes de domain/earnings.ts) */
export function earnedCash(s: Pick<PlayerState, 'earned'>): number {
  return EARN_ORIGINS.reduce((a, o) => a + (s.earned?.[o]?.cash ?? 0), 0);
}
/** ¿Es una ruleta de AYUDA? (sector de 5 de dinero con otra cantidad base: WHEEL.help.min es 6) */
export function isCashHelpSpin(sp: Pick<WheelSpin, 'slot' | 'base'> | null | undefined): boolean {
  return !!sp && sp.slot === 'd5' && sp.base?.kind === 'cash' && sp.base.amount !== 5;
}
/** DINERO ganado en la semana en curso (tras syncCycle) */
export function weekCash(s: PlayerState): number {
  return Math.max(0, earnedCash(s) - (s.wheel.weekCash0 ?? earnedCash(s)));
}
/** Ritmo de la semana: lo ganado (`got`) y lo que juntará SOLO en 7 días (lo de los días pasados llevado a 7, sin la ayuda de hoy). null = sin datos */
function weekPace(s: PlayerState): { day: number; got: number; pace: number } | null {
  // sin el dinero del inicio de ESTA semana anotado (guardado viejo) no se sabe cuánto ganó
  if (!s.wheel.cycle || s.wheel.weekCash0 === undefined || s.wheel.week !== weekOfCycle(s.wheel.cycle)) return null;
  const day = weekParts(s.wheel.cycle).day;
  const got = weekCash(s);
  const helpToday = s.wheel.spins.reduce((a, sp) => a + (sp.claimed && sp.reward?.kind === 'cash' && isCashHelpSpin(sp) ? sp.reward.amount * (sp.adBonusClaimed ? 2 : 1) : 0), 0);
  // el lunes (day 0) todavía no hay días pasados: se mira solo lo ganado
  const pace = day > 0 ? (Math.max(0, got - helpToday) * 7) / day : got;
  return { day, got, pace };
}
/**
 * Ruleta de AYUDA de hoy (docs/ECONOMIA.md §8.1), o null si no toca. Da el DINERO que le falta para un especial (WHEEL.help.target):
 *  - LEGENDARIA (+50 %): VA MUY MAL. Desde el jueves, con al menos WHEEL.legendary.minMatches partidas esta semana y ritmo bajo slowPace.
 *  - ÉPICA (+20 %): desde el sábado, si al ritmo de la semana no llega al especial.
 * `amount` = dinero BASE (antes del bonus del nivel).
 */
export function cashHelp(s: PlayerState): { tier: 'epic' | 'legendary'; amount: number } | null {
  const h = WHEEL.help;
  const lg = WHEEL.legendary;
  const w = weekPace(s);
  if (!w) return null;
  const missing = h.target - Math.max(w.got, w.pace);
  if (missing <= 0) return null;
  const amount = (tier: 'epic' | 'legendary', min: number, max: number) => Math.max(min, Math.min(max, Math.ceil(missing / (1 + WHEEL.tiers.bonusPct[tier] / 100))));
  if (w.day >= lg.fromDay && (s.ranked?.weekMatches ?? 0) >= lg.minMatches && w.pace < lg.slowPace) return { tier: 'legendary', amount: amount('legendary', lg.min, lg.max) };
  if (w.day >= h.fromDay) return { tier: 'epic', amount: amount('epic', h.min, h.max) };
  return null;
}
/** dinero BASE de la ruleta de ayuda de hoy (0 = no toca) */
export const cashHelpAmount = (s: PlayerState) => cashHelp(s)?.amount ?? 0;
/** (16-12-2026, usuario) va a juntar MUCHO esta semana (WHEEL.richPace): sus ruletas no suben a ÉPICA (ni LEGENDARIA) */
export function richThisWeek(s: PlayerState): boolean {
  const w = weekPace(s);
  return !!w && Math.max(w.got, w.pace) >= WHEEL.richPace;
}
/** nivel de la ruleta con el tope del que gana mucho: ÉPICA → DORADA */
const capTier = (s: PlayerState, t: WheelTier): WheelTier => (t === 'epic' && richThisWeek(s) ? 'gold' : t);

/**
 * Registra una victoria (una vez por `matchId`). Si quedan ruletas hoy, desbloquea la siguiente.
 * `unlocked` = índice desbloqueado, o null (repetida o tope diario alcanzado).
 */
export function recordWin(s: PlayerState, matchId: string, now: number): WheelResult<{ unlocked: number | null; duplicate: boolean }> {
  if (!matchId || matchId.startsWith('dev-preview:')) return fail('invalid');
  const n = clonePlayer(syncCycle(s, now));
  const w = n.wheel;
  if (w.matchIds.includes(matchId)) return { ok: true, state: n, unlocked: null, duplicate: true };
  w.matchIds.push(matchId);
  if (w.matchIds.length > WHEEL.maxMatchIds) w.matchIds.shift();
  w.wins++;
  if (w.spins.length >= WHEEL.perDay) return { ok: true, state: n, unlocked: null, duplicate: false };
  const index = w.spins.length;
  w.spins.push({ index, matchId, slot: null, reward: null, claimed: false, presented: false });
  return { ok: true, state: n, unlocked: index, duplicate: false };
}

/** Añade un giro bonus persistente, independiente del límite diario de partidas. */
export function grantBonusSpin(s: PlayerState, id: string): { state: PlayerState; index: number } {
  const n = clonePlayer(s);
  const existing = n.wheel.bonusSpins.findIndex((sp) => sp.matchId === id);
  if (existing >= 0) return { state: n, index: existing };
  const index = n.wheel.bonusSpins.length;
  n.wheel.bonusSpins.push({ index, matchId: id, slot: null, reward: null, claimed: false, presented: false });
  return { state: n, index };
}

export function bonusSpinIndex(s: PlayerState, id: string): number {
  return s.wheel.bonusSpins.findIndex((sp) => sp.matchId === id);
}

/**
 * (25-11-2026, usuario) RULETA DEL TUTORIAL: una por NIVEL subido (giro bonus con id `tutorial-level:N`; el del primer partido, GUIDE_FIRST_WHEEL),
 * fuera del tope diario (con las ruletas diarias, tras varias partidas en el día no salía ninguna). Índice de la que falta abrir sola, o -1.
 */
/** (26-11-2026, usuario) ruleta del tutorial que evoluciona a DORADA sí o sí (la del partido del nivel 3) */
export const GOLD_TUTORIAL_WHEEL = 'tutorial-level:3';
export function isTutorialSpinId(id: string) {
  return id === GUIDE_FIRST_WHEEL || id.startsWith('tutorial-level:');
}
export function nextTutorialBonus(s: PlayerState): number {
  return s.wheel.bonusSpins.findIndex((sp) => isTutorialSpinId(sp.matchId) && !sp.presented && !sp.claimed);
}
/** (26-11-2026, usuario) ruleta del tutorial aún SIN COBRAR (presentada o no): -1 si no hay */
export function unclaimedTutorialBonus(s: PlayerState): number {
  return s.wheel.bonusSpins.findIndex((sp) => isTutorialSpinId(sp.matchId) && !sp.claimed);
}
/** Marca un giro bonus como ya presentado (se abre solo una vez). */
export function markBonusPresented(s: PlayerState, index: number): WheelResult {
  const n = clonePlayer(s);
  const sp = n.wheel.bonusSpins[index];
  if (!sp) return fail('no_spin');
  sp.presented = true;
  return { ok: true, state: n };
}

/** Marca una ruleta como ya presentada (la apertura automática ocurre una sola vez). */
export function markPresented(s: PlayerState, index: number, now: number): WheelResult {
  const n = clonePlayer(syncCycle(s, now));
  const sp = n.wheel.spins[index];
  if (!sp) return fail('no_spin');
  sp.presented = true;
  return { ok: true, state: n };
}

/** Resuelve el premio de un sector (épico: elige opción; cosmético: elige del catálogo). */
export function resolvePrize(slot: WheelSlot, s: PlayerState, rng: Rng): WheelReward {
  const p = slot.prize;
  if (p.kind === 'coins' || p.kind === 'coins2v2' || p.kind === 'xp' || p.kind === 'cash') return { kind: p.kind, amount: p.amount };
  if (p.kind === 'chest') return { kind: 'chest' };
  if (p.kind === 'epic') {
    const o = pickWeighted(p.options, rng);
    return { kind: o.kind, amount: o.amount };
  }
  // cosmético = CAJA DE REGALO: uno que el jugador NO tenga (giftPool); si no queda ninguno, compensación
  const pool = giftPool(s).filter((c) => !owns(s, c.id));
  if (!pool.length) return { kind: 'coins', amount: WHEEL.duplicateCoins, duplicateOf: null };
  const c = pool[Math.floor(rng() * pool.length)];
  return { kind: 'item', item: c.id, name: c.name };
}

/** (29-11-2026, usuario) colores de ropa que pueden salir en la caja de regalo (rareza especial) */
const GIFT_COLORS: CharColorId[] = ['azul', 'verde', 'morado'];
/**
 * (29-11-2026, usuario) CAJA DE REGALO de la ruleta: al azar entre artículos de rareza ESPECIAL de EFECTO PELOTA (style:*), CARGANDO GOLPE
 * (charge:*) y ESTILO DE PERSONAJE (color de ropa para tu personaje equipado). Antes salía siempre un efecto de pelota fijo (Oro, Rojo, Verde).
 */
export function giftPool(s: PlayerState): { id: ItemId; name: string }[] {
  // (09-12-2026, usuario) cada tipo sale solo desde el nivel en que se desbloquea su sección de PERSONALIZAR:
  // EFECTO PELOTA (trail, 12), CARGANDO GOLPE (charge, 10), ESTILOS (styles, 14)
  const open = (kind: 'style' | 'charge') => isUnlocked(kind === 'style' ? 'trail' : 'charge', s.level);
  const shop = SHOP_ITEMS.filter((i) => i.available && i.rarity === 'especial' && (i.kind === 'style' || i.kind === 'charge') && open(i.kind)).map((i) => ({ id: i.id as ItemId, name: i.name }));
  const skin = s.equipped.skin as string;
  const colors = isUnlocked('styles', s.level) && (COLOR_SKINS as readonly string[]).includes(skin)
    ? GIFT_COLORS.filter((c) => !charColorOwned(s.owned, c, skin)).map((c) => ({ id: charColorItem(c, skin) as ItemId, name: c[0].toUpperCase() + c.slice(1) }))
    : [];
  return [...shop, ...colors];
}
/** ¿Es un artículo que puede dar la caja de regalo (o del catálogo antiguo)? */
function isGiftItem(id: string) {
  return COSMETIC_CATALOG.some((c) => c.id === id) || /^(style|charge|color):/.test(id);
}

/** Premio con el bonus del nivel de la ruleta (monedas, EXP y dinero; el cosmético y la compensación por repetido no cambian). */
export function scaleReward(r: WheelReward, tier: WheelTier): WheelReward {
  const pct = WHEEL.tiers.bonusPct[tier];
  if (!pct || r.kind === 'item' || r.kind === 'chest') return r;
  if (r.kind === 'coins' && r.duplicateOf !== undefined) return r;
  // (17-11-2026, usuario) siempre se nota el bonus: al menos +1 (1 de dinero en ruleta dorada o épica = 2, no 1)
  return { ...r, amount: Math.max(r.amount + 1, Math.round((r.amount * (100 + pct)) / 100)) };
}

/** Tirada de UN toque: ¿sube la ruleta de nivel? (normal → dorada o épica; dorada → épica; la épica no sube más). */
export function rollTier(tier: WheelTier, rng: Rng): WheelTier {
  const up = WHEEL.tiers.upgrade;
  const r = Math.floor(rng() * WEIGHT_TOTAL);
  if (tier === 'normal') return r < up.normal.epic ? 'epic' : r < up.normal.epic + up.normal.gold ? 'gold' : 'normal';
  if (tier === 'gold') return r < up.gold.epic ? 'epic' : 'gold';
  return tier; // épica y legendaria no suben más
}

/**
 * Gira la ruleta `index`: decide (y guarda) el premio y la primera tirada de nivel (el 1.er toque). Si ya estaba girada,
 * devuelve el MISMO resultado (pulsaciones repetidas / reconexión / app cerrada a mitad de la animación).
 * `reward` es el premio FINAL (con el bonus del nivel); los toques siguientes llaman a `boost`.
 */
export function spin(s: PlayerState, index: number, now: number, rng: Rng = secureRng, bonus = false, forceSlot?: string): WheelResult<{ slot: WheelSlot; reward: WheelReward; tier: WheelTier; repeated: boolean }> {
  const n = clonePlayer(syncCycle(s, now));
  const sp = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  if (!sp) return fail('no_spin');
  if (sp.slot && sp.reward) {
    const slot = slotById(sp.slot);
    if (!slot) return fail('invalid');
    return { ok: true, state: n, slot, reward: sp.reward, tier: sp.tier ?? 'normal', repeated: true };
  }
  // forceSlot: solo la RULETA TEST (desarrollo) elige el sector para probar cada premio
  // (26-11-2026, usuario) RULETAS DEL TUTORIAL hasta el nivel 5: monedas y dinero alternados (para llegar al 5 con ~20 de dinero y comprar
  // un defensivo): 1.er partido 100 monedas, nivel 2 = 5 de dinero, nivel 3 = 150 monedas, nivel 4 = 5 de dinero
  const TUT_SLOT: Record<string, string> = { [GUIDE_FIRST_WHEEL]: 'c100', 'tutorial-level:2': 'd5', 'tutorial-level:3': 'c150', 'tutorial-level:4': 'd5', 'tutorial-level:7': 'chest' }; // (27-11-2026, usuario) la del partido del nivel 7: COFRE
  const fixedId = sp.matchId ? TUT_SLOT[sp.matchId] : undefined;
  // (16-12-2026, usuario) AYUDA AL QUE GANA POCO: ruleta diaria ÉPICA con DINERO (ver cashHelpAmount). Solo las del día, no las extra
  const helpR = !bonus && !fixedId && !forceSlot ? cashHelp(n) : null;
  const help = helpR?.amount ?? 0;
  const slot = (help ? slotById('d5') : fixedId ? slotById(fixedId) : forceSlot && slotById(forceSlot)) || pickWeighted(WHEEL.slots, rng);
  const base: WheelReward = help ? { kind: 'cash', amount: help } : resolvePrize(slot, n, rng);
  const tier: WheelTier = helpR ? helpR.tier : fixedId ? 'normal' : capTier(n, rollTier('normal', rng));
  const reward = scaleReward(base, tier);
  sp.slot = slot.id;
  sp.base = base;
  sp.reward = reward;
  sp.tier = tier;
  sp.taps = help ? WHEEL.tiers.maxTaps : 1; // la de ayuda ya es épica: no hay toques que tirar
  sp.presented = true;
  sp.seed = Math.floor(rng() * 4294967296) >>> 0; // (cambio 830) los toques siguientes tiran con esta semilla
  return { ok: true, state: n, slot, reward, tier, repeated: false };
}

/**
 * Un toque más sobre la ruleta ya girada (2.º a 4.º): tira una vez para subirla de nivel. Si sube, el premio se recalcula
 * desde el premio base. El número de toques se guarda: no se puede tirar de más ni repetir una tirada. No hace nada si el
 * premio ya se cobró, si no hay premio base (giro viejo) o si ya se usaron todos los toques.
 */
export function boost(s: PlayerState, index: number, now: number, rng: Rng = secureRng, bonus = false): WheelResult<{ reward: WheelReward; tier: WheelTier; upgraded: boolean }> {
  const n = clonePlayer(syncCycle(s, now));
  const sp = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  if (!sp || !sp.slot || !sp.reward) return fail('not_spun');
  const tier = sp.tier ?? 'normal';
  const taps = sp.taps ?? WHEEL.tiers.maxTaps;
  if (sp.claimed || !sp.base || taps >= WHEEL.tiers.maxTaps) return { ok: true, state: n, reward: sp.reward, tier, upgraded: false };
  sp.taps = taps + 1;
  // (26-11-2026, usuario) TUTORIAL: la ruleta del nivel 3 (al pasar al 4) evoluciona a DORADA sí o sí en el primer toque extra, y ahí se queda
  const goldTut = sp.matchId === GOLD_TUTORIAL_WHEEL;
  // (cambio 830) con semilla, la tirada es la misma en el teléfono y en el servidor
  const next = goldTut ? 'gold' : capTier(n, rollTier(tier, sp.seed !== undefined ? tapRng(sp.seed, taps) : rng));
  if (next === tier) return { ok: true, state: n, reward: sp.reward, tier, upgraded: false };
  sp.tier = next;
  sp.reward = scaleReward(sp.base, next);
  return { ok: true, state: n, reward: sp.reward, tier: next, upgraded: true };
}

/** Entrega un premio con las operaciones de siempre (monedas, XP, inventario). */
function applyReward(s: PlayerState, r: WheelReward, now = Date.now()): { state: PlayerState; given: WheelReward } {
  let res: OpResult;
  let given = r;
  if (r.kind === 'chest') {
    // cofre: nuevo (2 días) o sube de nivel; si ya era ÉPICO, monedas (lo entregado queda como monedas)
    const g = gainChest(s, now);
    return { state: g.state, given: g.gain.kind === 'coins' ? { kind: 'coins', amount: g.gain.amount } : r };
  }
  if (r.kind === 'item') {
    if (owns(s, r.item)) {
      // se consiguió entre el giro y el cobro (p. ej. comprado): política de duplicados
      given = { kind: 'coins', amount: WHEEL.duplicateCoins, duplicateOf: r.item };
      res = addCoins(s, WHEEL.duplicateCoins);
    } else res = grantItem(s, r.item);
  } else if (r.kind === 'xp') res = addXp(s, r.amount);
  else if (r.kind === 'cash') res = addCash(s, r.amount);
  else if (r.kind === 'coins2v2') res = { ok: true, state: addCoins2v2(s, r.amount) };
  else res = addCoins(s, r.amount);
  return { state: res.ok ? res.state : s, given };
}

/** Cobra el premio de la ruleta `index`. Idempotente: la segunda vez no entrega nada. */
function claimRaw(s: PlayerState, index: number, now: number, bonus = false): WheelResult<{ given: WheelReward | null; already: boolean }> {
  const synced = syncCycle(s, now);
  const sp0 = (bonus ? synced.wheel.bonusSpins : synced.wheel.spins)[index];
  if (!sp0) return fail('no_spin');
  if (!sp0.reward) return fail('not_spun');
  if (sp0.claimed) return { ok: true, state: synced, given: null, already: true };
  const { state, given } = applyReward(synced, sp0.reward, now);
  const n = clonePlayer(state);
  const sp = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  sp.claimed = true;
  sp.reward = given;
  return { ok: true, state: n, given, already: false };
}

/** Duplica una recompensa ya cobrada tras completar un anuncio; una sola vez por giro. */
function claimAdBonusRaw(s: PlayerState, index: number, now: number, bonus = false): WheelResult<{ given: WheelReward | null }> {
  const synced = syncCycle(s, now);
  const sp0 = (bonus ? synced.wheel.bonusSpins : synced.wheel.spins)[index];
  if (!sp0) return fail('no_spin');
  if (!sp0.claimed || !sp0.reward) return fail('not_spun');
  if (sp0.adBonusClaimed) return fail('already_bonus');

  // Un cosmético no se puede duplicar; entrega la compensación habitual en monedas.
  const extra: WheelReward = sp0.reward.kind === 'item' || sp0.reward.kind === 'chest'
    ? { kind: 'coins', amount: WHEEL.duplicateCoins, duplicateOf: sp0.reward.kind === 'item' ? sp0.reward.item : null }
    : sp0.reward;
  const applied = applyReward(synced, extra);
  const n = clonePlayer(applied.state);
  const spin = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  spin.adBonusClaimed = true;
  return { ok: true, state: n, given: applied.given };
}

// ---------------------------------------------------------------- consultas

export type WheelStatus = 'locked' | 'ready' | 'spun' | 'done';

/** Estado visible de cada una de las ruletas del día (aplica el ciclo de `now` sin guardar). */
export function wheelStatuses(s: PlayerState, now: number): WheelStatus[] {
  const w = syncCycle(s, now).wheel;
  return Array.from({ length: WHEEL.perDay }, (_, i) => {
    const sp = w.spins[i];
    if (!sp) return 'locked';
    if (sp.claimed) return 'done';
    return sp.reward ? 'spun' : 'ready';
  });
}

/** Valida datos guardados (migración). */
export function sanitizeWheel(raw: unknown): WheelState {
  if (!raw || typeof raw !== 'object') return newWheelState();
  const r = raw as Record<string, unknown>;
  const w = newWheelState(typeof r.cycle === 'string' ? r.cycle : '');
  w.wins = typeof r.wins === 'number' && Number.isFinite(r.wins) ? Math.max(0, Math.floor(r.wins)) : 0;
  w.matchIds = Array.isArray(r.matchIds) ? r.matchIds.filter((x): x is string => typeof x === 'string').slice(-WHEEL.maxMatchIds) : [];
  const spins = Array.isArray(r.spins) ? r.spins : [];
  const parseSpins = (values: unknown[], limit: number, into: WheelSpin[]) => {
    for (const x of values.slice(0, limit)) {
      if (!x || typeof x !== 'object') break;
      const o = x as Record<string, unknown>;
      const slot = typeof o.slot === 'string' && slotById(o.slot) ? o.slot : null;
      const reward = slot ? validReward(o.reward) : null;
      const base = reward ? validReward(o.base) : null;
      const tier: WheelTier = o.tier === 'gold' || o.tier === 'epic' || o.tier === 'legendary' ? o.tier : 'normal';
      const taps = typeof o.taps === 'number' && Number.isInteger(o.taps) ? Math.min(WHEEL.tiers.maxTaps, Math.max(0, o.taps)) : undefined;
      into.push({
        index: into.length,
        matchId: typeof o.matchId === 'string' ? o.matchId : '',
        slot: reward ? slot : null,
        reward,
        ...(base ? { base } : {}),
        ...(reward && tier !== 'normal' ? { tier } : {}),
        ...(reward && taps !== undefined ? { taps } : {}),
        claimed: !!o.claimed && !!reward,
        presented: !!o.presented,
        ...(typeof o.seed === 'number' && Number.isInteger(o.seed) && o.seed >= 0 && o.seed < 4294967296 ? { seed: o.seed } : {}),
        adBonusClaimed: !!o.adBonusClaimed,
      });
    }
  };
  parseSpins(spins, WHEEL.perDay, w.spins);
  parseSpins(Array.isArray(r.bonusSpins) ? r.bonusSpins : [], 100, w.bonusSpins);
  if (typeof r.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.week)) w.week = r.week;
  if (typeof r.weekCash0 === 'number' && Number.isFinite(r.weekCash0)) w.weekCash0 = Math.max(0, Math.floor(r.weekCash0));
  return w;
}

/** Premio guardado con forma válida (si no, se descarta). */
function validReward(v: unknown): WheelReward | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  const amt = typeof r.amount === 'number' && Number.isInteger(r.amount) && r.amount > 0 ? r.amount : 0;
  if (r.kind === 'coins' && amt) {
    if (!('duplicateOf' in r)) return { kind: 'coins', amount: amt };
    return { kind: 'coins', amount: amt, duplicateOf: typeof r.duplicateOf === 'string' ? (r.duplicateOf as ItemId) : null };
  }
  if (r.kind === 'xp' && amt) return { kind: 'xp', amount: amt };
  if (r.kind === 'cash' && amt) return { kind: 'cash', amount: amt };
  if (r.kind === 'coins2v2' && amt) return { kind: 'coins2v2', amount: amt };
  if (r.kind === 'item' && typeof r.item === 'string' && isGiftItem(r.item))
    return { kind: 'item', item: r.item as ItemId, name: typeof r.name === 'string' ? r.name : '' };
  return null;
}

/** (cambio 821) claim + lo ganado en 'ruleta' (domain/earnings.ts) */
export function claim(...a: Parameters<typeof claimRaw>): ReturnType<typeof claimRaw> {
  return tally(a[0], claimRaw(...a), 'ruleta');
}

/** (cambio 821) claimAdBonus + lo ganado en 'ruleta' (domain/earnings.ts) */
export function claimAdBonus(...a: Parameters<typeof claimAdBonusRaw>): ReturnType<typeof claimAdBonusRaw> {
  return tally(a[0], claimAdBonusRaw(...a), 'ruleta');
}
