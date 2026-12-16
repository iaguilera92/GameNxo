/**
 * (10-12-2026, usuario) el PERFIL tal como viaja a /api/perfil del servidor (backend/src/profile/profile.ts, mismos nombres que las columnas
 * de RacketsFuryBD.sql) y su paso desde / hacia `PlayerState`. TypeScript puro, sin Phaser ni DOM.
 *
 * Viaja: nombre, nivel, EXP, monedas, monedas 2v2, dinero, regalo de la Tienda, onboarding, mascotas desbloqueadas, ítems, equipamiento,
 * reacciones equipadas, maestría y atributos de ZONA por personaje, rayos y avisos del tutorial. (10-12-2026, usuario, cambio 814) Y la
 * LIGA entera, 1v1 (`ranked`) y 2v2 (`league2v2`): liga actual, mejor, vista, la semana en curso (partidas, neto, victorias, derrotas,
 * rachas), los totales, los cierres de semana con su recompensa (cobrada o no) y la partida Ranked con la entrada ya pagada.
 * (cambio 821) Y el PASE (temporada, EXP, premium, niveles cobrados) y LO GANADO por origen (domain/earnings.ts).
 * (cambio 822) Y la RULETA diaria (ciclo, victorias, giros con su premio), el COFRE, el PREMIO DIARIO y los PREMIOS DE MAESTRÍA.
 * Lo demás (modo riesgo, CAMBIO de la Tienda, el historial de las últimas 20 partidas Ranked) se queda solo en el teléfono.
 */
import { mergePaidMatches } from './matchRewards';
import type { EquippedEmote } from './emotes';
import type { ItemId, ItemKind, Loadout, PlayerState } from './player';
import type { RankId } from './ranks';
import { type RankedPending, type RankedStats, type WeeklyReward, cloneRanked } from './rankedState';
import { type League2v2State, cloneLeague2v2, newLeague2v2State } from './league2v2State';
import { EARN_ORIGINS, type EarnOrigin, type EarnedByOrigin, mergeEarned } from './earnings';
import { cloneBattlePass } from './battlePassState';
import type { WheelReward, WheelSpin, WheelState } from './wheelState';
import { MASTERY, masteryLevel } from './characterPassives';
import { sanitizeDefEvo } from './defensiveEvolution';
import { isDefensivePower } from './defensivePowers';
import { LOCAL_STAT_MODES, type LocalStatMode, type MatchStats, mergeStats } from './matchStats';

export interface EquipamientoPerfil {
  personaje_id: string;
  estilo_pelota_id: string | null;
  habilidad_1: string | null;
  habilidad_2: string | null;
  ulti_id: string | null;
  efecto_carga_id: string | null;
  especial_id: string | null;
  defensivo_id: string | null;
  color_id: string | null;
  estilo_zona_id: string | null;
  marco_id: string | null;
  marco_2v2_id: string | null;
  mascota_id: string | null;
  reacciones_base_de: string | null;
}
/** (cambio 814) LIGA en el servidor (usuarios_ranked / usuarios_liga_2v2) */
export interface LigaPerfil {
  liga_id: string;
  mejor_liga_id: string;
  liga_vista_id: string;
  semana: string | null;
  semana_partidas: number;
  semana_neto: number;
  semana_victorias: number;
  semana_derrotas: number;
  semana_neto_en: string | null;
  total_victorias: number;
  total_derrotas: number;
  racha: number;
  mejor_racha: number;
  semana_racha: number;
  semana_mejor_racha: number;
}
export interface RankedPerfil extends LigaPerfil {
  desbloqueado: boolean;
  mes: string | null;
  temporada_cerrada: string | null;
}
export interface SemanaPerfil {
  modo: '1v1' | '2v2';
  semana: string;
  liga_id: string;
  partidas: number;
  victorias: number;
  neto: number;
  posicion: number | null;
  sube_a: string | null;
  elegible: boolean;
  premio_monedas: number;
  premio_dinero: number;
  premio_rayos: number;
  premio_etiqueta: string | null;
  cobrado: boolean;
}
export interface PendientePerfil {
  partida_id: string;
  modo: '1v1' | '2v2';
  liga_id: string | null;
  apuesta: number;
  entrada: number;
  premio: number;
  riesgo: number;
  empezada_en: string;
}
export interface Perfil {
  nombre: string;
  nivel: number;
  xp: number;
  monedas: number;
  monedas_2v2: number;
  dinero: number;
  regalo_tienda_dia: string | null;
  onboarding_listo: boolean;
  mascotas_desbloqueadas: boolean;
  items: string[];
  equipamiento: EquipamientoPerfil | null;
  reacciones: { personaje_id: string; posicion: number; reaccion_id: string }[];
  personajes: {
    personaje_id: string;
    puntos_maestria: number;
    zona_fuerza: number;
    zona_velocidad: number;
    zona_precision: number;
    zona_agilidad: number;
    zona_resistencia: number;
  }[];
  rayos: number;
  tutorial: string[];
  ranked?: RankedPerfil | null;
  liga_2v2?: LigaPerfil | null;
  ranking_semanal?: SemanaPerfil[];
  partidas_pendientes?: PendientePerfil[];
  /** (cambio 821) PASE de la temporada en curso (usuarios_pase + usuarios_pase_recompensas); null = sin temporada */
  pase?: PasePerfil | null;
  /** (cambio 821) LO GANADO por origen (usuarios_ganancias): totales que nunca bajan */
  ganancias?: GananciaPerfil[];
  /** (cambio 822) RULETA diaria: ciclo, victorias y giros (los del día, máx. 5, y los extra del pase) */
  ruleta?: RuletaPerfil | null;
  /** (cambio 822) COFRE en espera (null = sin cofre) */
  cofre?: { cofre_nivel: number; listo_en: string } | null;
  /** (cambio 822) PREMIO DIARIO: semana (su lunes), días cobrados (0 = lunes), último cobro y día del x2 por anuncio */
  login_diario?: LoginPerfil | null;
  /** (cambio 822) PREMIOS DE MAESTRÍA alcanzados por personaje: cobrado o por cobrar, y si ya se duplicó con anuncio */
  maestria_premios?: MaestriaPremioPerfil[];
  /** (15-12-2026) EVOLUCIÓN DEL DEFENSIVO: usos, nivel cobrado y si está activada, por defensivo (usuarios_defensivo_evolucion) */
  defensivo_evolucion?: DefensivoEvolucionPerfil[];
  /** (cambio 823) CAMBIO de ofertas de la Tienda pagado esta semana: su lunes y las categorías ya cambiadas */
  tienda_cambios?: { semana: string; tipos: string[] } | null;
  /** (cambio 824) ESTADÍSTICAS por modo. La app manda solo los modos contra bots; el servidor devuelve todos (también los online) */
  estadisticas?: EstadisticaPerfil[];
  /** (cambio 835) últimos partidos ya pagados (usuarios_partidas_pagadas) */
  partidas_pagadas?: { partida_id: string; pagada_en: string }[];
}
export interface EstadisticaPerfil {
  modo: string;
  jugadas: number;
  ganadas: number;
  perdidas: number;
  abandonos: number;
  games_ganados: number;
  games_perdidos: number;
  ultima_partida: string | null;
}
export interface GiroPerfil {
  indice: number;
  extra: boolean;
  partida_id: string | null;
  sector_id: string | null;
  nivel_ruleta: 'normal' | 'gold' | 'epic' | 'legendary';
  toques: number;
  premio_tipo: 'coins' | 'coins2v2' | 'xp' | 'cash' | 'item' | 'chest' | null;
  premio_cantidad: number;
  /** ítem ganado; con monedas = el cosmético repetido que compensó */
  premio_item_id: string | null;
  premio_base_cantidad: number | null;
  premio_nombre: string | null;
  cobrado: boolean;
  duplicado_anuncio: boolean;
  presentado: boolean;
  /** (cambio 830) semilla de los toques (la sortea el servidor al girar); null = sin girar o giro viejo */
  semilla?: number | null;
}
export interface RuletaPerfil {
  ciclo: string | null;
  victorias: number;
  giros: GiroPerfil[];
  /** (16-12-2026) AYUDA AL QUE GANA POCO: lunes de la semana y DINERO total ganado al empezarla (null = sin anotar) */
  semana?: string | null;
  semana_dinero?: number | null;
}
export interface LoginPerfil {
  semana: string | null;
  dias_cobrados: number[];
  ultimo_cobro: string | null;
  anuncio_dia: string | null;
}
export interface DefensivoEvolucionPerfil {
  defensivo_id: string;
  usos: number;
  nivel_cobrado: number;
  activa: boolean;
}
export interface MaestriaPremioPerfil {
  personaje_id: string;
  nivel: number;
  cobrado: boolean;
  duplicado_anuncio: boolean;
}
/** (cambio 821) el PASE: nivel 0 = regalo de bienvenida; linea gratis / premium */
export interface PasePerfil {
  temporada_id: string;
  xp: number;
  premium: boolean;
  bonus_cobrado: boolean;
  recompensas: { nivel: number; linea: 'gratis' | 'premium' }[];
}
/** (cambio 821) lo ganado en un origen (domain/earnings.ts) */
export interface GananciaPerfil {
  origen: EarnOrigin;
  monedas: number;
  monedas_2v2: number;
  dinero: number;
  rayos: number;
  items: number;
  cobros: number;
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const n0 = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
const orNull = <T>(v: T | undefined): T | null => (v === undefined ? null : v);
const int = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : 0);
const isoOf = (ms: number) => (ms > 0 && Number.isFinite(ms) ? new Date(ms).toISOString() : null);
const msOf = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : 0;
};
const dayOr = (v: string | undefined) => (v && DIA.test(v) ? v : null);
const monthDay = (v: string | undefined) => (v && /^\d{4}-\d{2}$/.test(v) ? `${v}-01` : null);

/** (cambio 814) la parte común de la liga 1v1 y 2v2 */
type LigaLocal = { league: RankId; bestLeague?: RankId; seenLeague: RankId; week: string; weekMatches: number; weekNet: number; weekWins: number; weekLosses: number; weekReachedAt: number; season: RankedStats; total: RankedStats };
function ligaOut(l: LigaLocal): LigaPerfil {
  return {
    liga_id: l.league,
    mejor_liga_id: l.bestLeague ?? l.league,
    liga_vista_id: l.seenLeague,
    semana: dayOr(l.week),
    semana_partidas: n0(l.weekMatches),
    semana_neto: int(l.weekNet),
    semana_victorias: n0(l.weekWins),
    semana_derrotas: n0(l.weekLosses),
    semana_neto_en: isoOf(l.weekReachedAt),
    total_victorias: n0(l.total.wins),
    total_derrotas: n0(l.total.losses),
    racha: n0(l.total.streak),
    mejor_racha: n0(l.total.bestStreak),
    semana_racha: n0(l.season.streak),
    semana_mejor_racha: n0(l.season.bestStreak),
  };
}
function ligaIn(q: LigaPerfil) {
  return {
    league: q.liga_id as RankId,
    bestLeague: q.mejor_liga_id as RankId,
    seenLeague: q.liga_vista_id as RankId,
    week: q.semana ?? '',
    weekMatches: q.semana_partidas,
    weekNet: Math.max(0, q.semana_neto),
    weekWins: q.semana_victorias,
    weekLosses: q.semana_derrotas,
    weekReachedAt: msOf(q.semana_neto_en),
    // la "temporada" de la app es la semana en curso: sus victorias y derrotas son las de la semana
    season: { wins: q.semana_victorias, losses: q.semana_derrotas, streak: q.semana_racha, bestStreak: q.semana_mejor_racha },
    total: { wins: q.total_victorias, losses: q.total_derrotas, streak: q.racha, bestStreak: q.mejor_racha },
  };
}
const semanaOut = (modo: '1v1' | '2v2', w: WeeklyReward): SemanaPerfil => ({
  modo, semana: w.week, liga_id: w.league, partidas: n0(w.matches), victorias: n0(w.wins), neto: int(w.net),
  posicion: w.position && w.position > 0 ? Math.floor(w.position) : null, sube_a: w.promotedTo, elegible: !!w.eligible,
  premio_monedas: n0(w.coins), premio_dinero: n0(w.cash), premio_rayos: n0(w.rays), premio_etiqueta: w.positionLabel, cobrado: !!w.claimed,
});
const semanaIn = (w: SemanaPerfil): WeeklyReward => ({
  week: w.semana, league: w.liga_id as RankId, matches: w.partidas, wins: w.victorias, net: w.neto, eligible: w.elegible,
  promotedTo: (w.sube_a as RankId | null) ?? null, position: w.posicion, coins: w.premio_monedas, cash: w.premio_dinero, rays: w.premio_rayos,
  positionLabel: w.premio_etiqueta, claimed: w.cobrado,
});

/** PlayerState → perfil para el servidor (solo lo que tiene tabla; las reacciones, solo las que tiene) */
export function toPerfil(s: Readonly<PlayerState>): Perfil {
  const e = s.equipped;
  const owned = new Set<string>(s.owned);
  const reacciones: Perfil['reacciones'] = [];
  for (const [pj, list] of Object.entries(e.emotes ?? {})) {
    (list ?? []).slice(0, 6).forEach((em, posicion) => {
      const x = em as EquippedEmote | string;
      const item = typeof x === 'string' ? `emote:${x}:${pj}` : `emote:${x.kind}:${x.skin}`;
      if (owned.has(item)) reacciones.push({ personaje_id: pj, posicion, reaccion_id: item });
    });
  }
  const skins = new Set([...Object.keys(s.mastery ?? {}), ...Object.keys(s.zone.stats ?? {})]);
  const personajes = [...skins].map((pj) => {
    const z = s.zone.stats?.[pj];
    return {
      personaje_id: pj,
      puntos_maestria: n0(s.mastery?.[pj]),
      zona_fuerza: n0(z?.strength),
      zona_velocidad: n0(z?.speed),
      zona_precision: n0(z?.precision),
      zona_agilidad: n0(z?.agility),
      zona_resistencia: n0(z?.resistance),
    };
  });
  return {
    // (10-12-2026, usuario, cambio 809) sin terminar la pantalla de inicio el nombre va VACÍO: el 'Mai' / 'Nxo' del perfil nuevo es solo
    // provisorio (newPlayer) y no debe quedar en la cuenta (usuarios.nombre) hasta que el jugador lo escriba
    nombre: s.onboarded || s.level > 1 || s.tutorial?.length ? s.name.slice(0, 32) : '', // = !needsOnboarding (operations.ts)
    nivel: Math.max(1, n0(s.level)),
    xp: n0(s.xp),
    monedas: n0(s.coins),
    monedas_2v2: n0(s.coins2v2),
    dinero: n0(s.gems),
    regalo_tienda_dia: s.giftDay && DIA.test(s.giftDay) ? s.giftDay : null,
    onboarding_listo: !!s.onboarded,
    mascotas_desbloqueadas: !!s.petsUnlocked,
    items: [...owned],
    equipamiento: {
      personaje_id: e.skin,
      estilo_pelota_id: e.style === 'classic' ? null : e.style,
      habilidad_1: orNull(e.abilities[0]),
      habilidad_2: orNull(e.abilities[1]),
      ulti_id: orNull(e.inferno),
      efecto_carga_id: orNull(e.charge),
      especial_id: orNull(e.smash),
      defensivo_id: orNull(e.defensive),
      color_id: orNull(e.color),
      estilo_zona_id: orNull(e.zone),
      marco_id: orNull(e.frame),
      marco_2v2_id: orNull(e.frame2v2),
      mascota_id: orNull(e.mascota),
      reacciones_base_de: orNull(e.emoteDefaultsFrom),
    },
    reacciones,
    personajes,
    rayos: n0(s.zone.rays),
    tutorial: [...new Set(s.tutorial ?? [])],
    // (10-12-2026, usuario, cambio 814) la LIGA 1v1 y 2v2 entera
    ranked: {
      ...ligaOut(s.ranked),
      desbloqueado: !!s.ranked.unlocked,
      mes: monthDay(s.ranked.month),
      temporada_cerrada: monthDay(s.ranked.closedSeason),
    },
    ...(s.league2v2 ? { liga_2v2: ligaOut(s.league2v2) } : {}),
    ranking_semanal: [
      ...weekly('1v1', s.ranked.rewards),
      ...weekly('2v2', s.league2v2?.rewards ?? []),
    ],
    partidas_pendientes: s.ranked.pending ? [pendingOut(s.ranked.pending)] : [],
    // (10-12-2026, usuario, cambio 821) el PASE y LO GANADO por origen
    pase: s.bp.season ? paseOut(s) : null,
    ganancias: gananciasOut(s.earned),
    // (10-12-2026, usuario, cambio 822) ruleta, cofre, premio diario y premios de maestría
    ruleta: s.wheel.cycle ? ruletaOut(s.wheel) : null,
    cofre: s.chest && isoOf(s.chest.readyAt) ? { cofre_nivel: s.chest.level, listo_en: isoOf(s.chest.readyAt)! } : null,
    login_diario: loginOut(s),
    maestria_premios: maestriaOut(s),
    defensivo_evolucion: Object.entries(s.defEvo ?? {}).map(([defensivo_id, e]) => ({ defensivo_id, usos: e.uses, nivel_cobrado: e.claimed, activa: e.active === true })),
    // (cambio 823) CAMBIO de ofertas de la Tienda
    // (cambio 824) estadísticas contra bots
    estadisticas: LOCAL_STAT_MODES.flatMap((modo) => {
      const x = s.stats?.[modo];
      return x ? [{ modo, jugadas: n0(x.played), ganadas: n0(x.won), perdidas: n0(x.lost), abandonos: n0(x.abandons), games_ganados: n0(x.gamesWon), games_perdidos: n0(x.gamesLost), ultima_partida: isoOf(x.last) }] : [];
    }),
    partidas_pagadas: (s.paidMatches ?? []).flatMap((m) => (isoOf(m.at) ? [{ partida_id: m.id, pagada_en: isoOf(m.at)! }] : [])),
    tienda_cambios: s.shopReroll && dayOr(s.shopReroll.week) ? { semana: s.shopReroll.week, tipos: [...new Set(s.shopReroll.kinds)] } : null,
  };
}

function giroOut(g: WheelSpin, extra: boolean, indice: number): GiroPerfil {
  const r = g.reward;
  const amount = r && 'amount' in r ? n0(r.amount) : 0;
  const base = g.base && 'amount' in g.base ? n0(g.base.amount) : null;
  return {
    indice,
    extra,
    partida_id: g.matchId ? g.matchId.slice(0, 80) : null,
    sector_id: r ? g.slot : null,
    nivel_ruleta: g.tier === 'gold' || g.tier === 'epic' || g.tier === 'legendary' ? g.tier : 'normal',
    toques: n0(g.taps),
    premio_tipo: r ? r.kind : null,
    premio_cantidad: amount,
    premio_item_id: r?.kind === 'item' ? r.item : r?.kind === 'coins' && r.duplicateOf ? r.duplicateOf : null,
    premio_base_cantidad: base,
    premio_nombre: r?.kind === 'item' ? r.name.slice(0, 64) : null,
    cobrado: !!g.claimed && !!r,
    duplicado_anuncio: !!g.adBonusClaimed,
    presentado: !!g.presented,
    semilla: g.reward && g.seed !== undefined ? g.seed : null,
  };
}
const ruletaOut = (w: WheelState): RuletaPerfil => ({
  ciclo: dayOr(w.cycle),
  victorias: n0(w.wins),
  giros: [...w.spins.map((g, i) => giroOut(g, false, i)), ...w.bonusSpins.map((g, i) => giroOut(g, true, i))],
  semana: w.week && w.weekCash0 !== undefined ? w.week : null,
  semana_dinero: w.week && w.weekCash0 !== undefined ? n0(w.weekCash0) : null,
});
function loginOut(s: Readonly<PlayerState>): LoginPerfil | null {
  const l = s.login;
  if (!l.last && !l.week && !(l.days ?? []).length) return null;
  return {
    semana: dayOr(l.week),
    dias_cobrados: [...new Set(l.days ?? [])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b),
    ultimo_cobro: dayOr(l.last),
    anuncio_dia: dayOr(l.adBonusDay),
  };
}
/** cada nivel de maestría alcanzado por personaje: cobrado salvo que siga en masteryPending */
function maestriaOut(s: Readonly<PlayerState>): MaestriaPremioPerfil[] {
  const out: MaestriaPremioPerfil[] = [];
  const pjs = new Set([...Object.keys(s.mastery ?? {}), ...Object.keys(s.masteryPending ?? {})]);
  for (const pj of pjs) {
    const pending = new Set(s.masteryPending?.[pj] ?? []);
    const ad = new Set(s.masteryAdBonus?.[pj] ?? []);
    const top = Math.max(masteryLevel(s.mastery?.[pj] ?? 0), ...pending);
    for (let nivel = 1; nivel <= Math.min(MASTERY.maxLevel, top); nivel++) {
      out.push({ personaje_id: pj, nivel, cobrado: !pending.has(nivel), duplicado_anuncio: ad.has(nivel) });
    }
  }
  return out;
}
function rewardIn(g: GiroPerfil, amount: number | null): WheelReward | null {
  const a = amount ?? 0;
  switch (g.premio_tipo) {
    case 'coins':
      return a > 0 ? { kind: 'coins', amount: a, ...(g.premio_item_id ? { duplicateOf: g.premio_item_id as ItemId } : {}) } : null;
    case 'coins2v2':
    case 'xp':
    case 'cash':
      return a > 0 ? { kind: g.premio_tipo, amount: a } : null;
    case 'item':
      return g.premio_item_id ? { kind: 'item', item: g.premio_item_id as ItemId, name: g.premio_nombre ?? '' } : null;
    case 'chest':
      return { kind: 'chest' };
    default:
      return null;
  }
}
function giroIn(g: GiroPerfil, index: number): WheelSpin {
  const reward = g.sector_id ? rewardIn(g, g.premio_cantidad) : null;
  const base = reward && g.premio_base_cantidad !== null ? rewardIn(g, g.premio_base_cantidad) : null;
  return {
    index,
    matchId: g.partida_id ?? '',
    slot: reward ? g.sector_id : null,
    reward,
    ...(base ? { base } : {}),
    ...(reward && g.nivel_ruleta !== 'normal' ? { tier: g.nivel_ruleta } : {}),
    ...(reward && g.toques ? { taps: g.toques } : {}),
    claimed: g.cobrado && !!reward,
    presented: g.presentado,
    adBonusClaimed: g.duplicado_anuncio,
    ...(reward && typeof g.semilla === 'number' ? { seed: g.semilla } : {}),
  };
}

function paseOut(s: Readonly<PlayerState>): PasePerfil {
  const b = s.bp;
  const lv = (list: readonly number[], linea: 'gratis' | 'premium') => [...new Set(list)].filter((t) => Number.isInteger(t) && t >= 1).map((nivel) => ({ nivel, linea }));
  return {
    temporada_id: b.season,
    xp: n0(b.xp),
    premium: !!b.premium,
    bonus_cobrado: !!b.bonusClaimed,
    recompensas: [
      ...(b.welcomeFreeClaimed ? [{ nivel: 0, linea: 'gratis' as const }] : []),
      ...(b.welcomePremClaimed ? [{ nivel: 0, linea: 'premium' as const }] : []),
      ...lv(b.free, 'gratis'),
      ...lv(b.prem, 'premium'),
    ],
  };
}
const gananciasOut = (e: EarnedByOrigin | undefined): GananciaPerfil[] =>
  EARN_ORIGINS.flatMap((origen) => {
    const x = e?.[origen];
    return x ? [{ origen, monedas: n0(x.coins), monedas_2v2: n0(x.coins2v2), dinero: n0(x.cash), rayos: n0(x.rays), items: n0(x.items), cobros: n0(x.times) }] : [];
  });

/** cierres de semana con fecha válida y sin repetir la semana (el servidor no acepta repetidas) */
function weekly(modo: '1v1' | '2v2', list: readonly WeeklyReward[]): SemanaPerfil[] {
  const seen = new Set<string>();
  return list.filter((w) => DIA.test(w.week) && !seen.has(w.week) && seen.add(w.week)).map((w) => semanaOut(modo, w));
}
const pendingOut = (p: RankedPending): PendientePerfil => ({
  partida_id: p.matchId, modo: '1v1', liga_id: p.league, apuesta: Math.max(1, n0(p.bet)), entrada: n0(p.entry), premio: n0(p.prize),
  riesgo: Math.max(1, n0(p.risk ?? 1)), empezada_en: isoOf(p.startedAt) ?? new Date(0).toISOString(),
});

/**
 * Perfil del servidor → PlayerState: pone lo del perfil sobre `base` (lo que no viaja se conserva de `base`). Sin validar: quien lo usa
 * lo pasa por `migratePlayer` (que corrige ids desconocidos o equipado sin tener).
 */
export function applyPerfil(base: PlayerState, p: Perfil): PlayerState {
  const n: PlayerState = { ...base, zone: { ...base.zone, stats: { ...base.zone.stats } } };
  n.name = p.nombre || base.name;
  n.level = p.nivel;
  n.xp = p.xp;
  n.coins = p.monedas;
  n.gems = p.dinero;
  if (p.monedas_2v2 > 0) n.coins2v2 = p.monedas_2v2;
  else delete n.coins2v2;
  if (p.regalo_tienda_dia) n.giftDay = p.regalo_tienda_dia;
  else delete n.giftDay;
  if (p.onboarding_listo) n.onboarded = true;
  else delete n.onboarded;
  if (p.mascotas_desbloqueadas) n.petsUnlocked = true;
  else delete n.petsUnlocked;
  n.owned = [...p.items] as ItemId[];
  if (p.equipamiento) {
    const q = p.equipamiento;
    const e: Loadout = { skin: q.personaje_id as Loadout['skin'], style: (q.estilo_pelota_id ?? 'classic') as Loadout['style'], abilities: [(q.habilidad_1 ?? base.equipped.abilities[0]) as Loadout['abilities'][0], (q.habilidad_2 ?? base.equipped.abilities[1]) as Loadout['abilities'][1]] };
    const set = <K extends keyof Loadout>(k: K, v: string | null) => {
      if (v !== null) e[k] = v as Loadout[K];
    };
    set('inferno', q.ulti_id);
    set('charge', q.efecto_carga_id);
    set('smash', q.especial_id);
    set('defensive', q.defensivo_id);
    set('color', q.color_id);
    set('zone', q.estilo_zona_id);
    set('frame', q.marco_id);
    set('frame2v2', q.marco_2v2_id);
    set('mascota', q.mascota_id);
    set('emoteDefaultsFrom', q.reacciones_base_de);
    const emotes: Record<string, EquippedEmote[]> = {};
    for (const r of [...p.reacciones].sort((a, b) => a.posicion - b.posicion)) {
      const [, kind, skin] = r.reaccion_id.split(':');
      if (kind && skin) (emotes[r.personaje_id] ??= []).push({ kind, skin } as EquippedEmote);
    }
    if (Object.keys(emotes).length) e.emotes = emotes;
    n.equipped = e;
  }
  const mastery: Record<string, number> = {};
  for (const r of p.personajes) {
    if (r.puntos_maestria > 0) mastery[r.personaje_id] = r.puntos_maestria;
    n.zone.stats[r.personaje_id] = { strength: r.zona_fuerza, speed: r.zona_velocidad, precision: r.zona_precision, agility: r.zona_agilidad, resistance: r.zona_resistencia };
  }
  if (Object.keys(mastery).length) n.mastery = mastery;
  else delete n.mastery;
  n.zone.rays = p.rayos;
  if (p.tutorial.length) n.tutorial = [...p.tutorial];
  else delete n.tutorial;
  // (cambio 814) la LIGA: lo que el servidor tiene reemplaza a la del teléfono (historial e ids liquidados se conservan de `base`)
  const semanas = p.ranking_semanal ?? [];
  if (p.ranked) {
    const q = p.ranked;
    const r = cloneRanked(base.ranked);
    Object.assign(r, ligaIn(q));
    r.unlocked = q.desbloqueado;
    r.month = q.mes ? q.mes.slice(0, 7) : '';
    if (q.temporada_cerrada) r.closedSeason = q.temporada_cerrada.slice(0, 7);
    else delete r.closedSeason;
    r.rewards = semanas.filter((w) => w.modo === '1v1').map(semanaIn);
    const pend = (p.partidas_pendientes ?? []).find((x) => x.modo === '1v1');
    r.pending = pend
      ? { matchId: pend.partida_id, league: (pend.liga_id ?? r.league) as RankId, bet: pend.apuesta, entry: pend.entrada, prize: pend.premio, startedAt: msOf(pend.empezada_en), risk: pend.riesgo }
      : null;
    n.ranked = r;
  }
  if (p.liga_2v2) {
    const l: League2v2State = base.league2v2 ? cloneLeague2v2(base.league2v2) : newLeague2v2State();
    Object.assign(l, ligaIn(p.liga_2v2));
    l.bestLeague = l.bestLeague ?? l.league;
    l.rewards = semanas.filter((w) => w.modo === '2v2').map(semanaIn);
    n.league2v2 = l;
  }
  // (cambio 821) el PASE del servidor, si es de la misma temporada que el del teléfono o el teléfono no tiene ninguna
  if (p.pase && (!base.bp.season || p.pase.temporada_id === base.bp.season)) {
    const q = p.pase;
    const b = cloneBattlePass(base.bp);
    const lv = (linea: 'gratis' | 'premium') => q.recompensas.filter((r) => r.linea === linea && r.nivel >= 1).map((r) => r.nivel).sort((x, y) => x - y);
    b.season = q.temporada_id;
    b.xp = q.xp;
    b.premium = q.premium;
    b.bonusClaimed = q.bonus_cobrado;
    b.free = lv('gratis');
    b.prem = lv('premium');
    b.welcomeFreeClaimed = q.recompensas.some((r) => r.nivel === 0 && r.linea === 'gratis');
    b.welcomePremClaimed = q.recompensas.some((r) => r.nivel === 0 && r.linea === 'premium');
    n.bp = b;
  }
  // (cambio 822) RULETA, COFRE, PREMIO DIARIO y PREMIOS DE MAESTRÍA: lo del servidor manda (así un teléfono nuevo no vuelve a cobrar)
  if (p.ruleta !== undefined) {
    const q = p.ruleta;
    const byIndex = (extra: boolean) => (q?.giros ?? []).filter((g) => g.extra === extra).sort((a, b) => a.indice - b.indice).map(giroIn);
    const spins = byIndex(false);
    n.wheel = {
      cycle: q?.ciclo ?? '',
      wins: q?.victorias ?? 0,
      matchIds: [...new Set([...(base.wheel.cycle === q?.ciclo ? base.wheel.matchIds : []), ...spins.map((g) => g.matchId).filter(Boolean)])],
      spins,
      bonusSpins: byIndex(true),
      ...(q?.semana && typeof q.semana_dinero === 'number' ? { week: q.semana, weekCash0: Math.max(0, Math.floor(q.semana_dinero)) } : {}),
    };
  }
  if (p.cofre !== undefined) {
    if (p.cofre && msOf(p.cofre.listo_en)) n.chest = { level: Math.min(2, Math.max(0, p.cofre.cofre_nivel)) as 0 | 1 | 2, readyAt: msOf(p.cofre.listo_en) };
    else delete n.chest;
  }
  if (p.login_diario !== undefined) {
    const q = p.login_diario;
    const days = q ? [...q.dias_cobrados] : [];
    n.login = { last: q?.ultimo_cobro ?? '', streak: days.length, adBonusDay: q?.anuncio_dia ?? '', week: q?.semana ?? '', days };
  }
  // (15-12-2026) EVOLUCIÓN DEL DEFENSIVO: lo del servidor manda (los usos los cuenta él al pagar cada partido)
  if (p.defensivo_evolucion) {
    const d = sanitizeDefEvo(Object.fromEntries(p.defensivo_evolucion.map((r) => [r.defensivo_id, { uses: r.usos, claimed: r.nivel_cobrado, active: r.activa }])), isDefensivePower);
    if (d) n.defEvo = d;
    else delete n.defEvo;
  }
  if (p.maestria_premios) {
    const pending: Record<string, number[]> = {};
    const ad: Record<string, number[]> = {};
    for (const r of [...p.maestria_premios].sort((a, b) => a.nivel - b.nivel)) {
      if (!r.cobrado) (pending[r.personaje_id] ??= []).push(r.nivel);
      if (r.duplicado_anuncio) (ad[r.personaje_id] ??= []).push(r.nivel);
    }
    if (Object.keys(pending).length) n.masteryPending = pending;
    else delete n.masteryPending;
    if (Object.keys(ad).length) n.masteryAdBonus = ad;
    else delete n.masteryAdBonus;
  }
  // (cambio 823) CAMBIO de ofertas de la Tienda: lo del servidor manda (reinstalar no lo devuelve)
  if (p.tienda_cambios !== undefined) {
    if (p.tienda_cambios) n.shopReroll = { week: p.tienda_cambios.semana, kinds: [...p.tienda_cambios.tipos] as ItemKind[] };
    else delete n.shopReroll;
  }
  // (cambio 824) estadísticas contra bots: el mayor entre el teléfono y el servidor (los modos online no se guardan aquí)
  if (p.estadisticas) {
    const fromServer: MatchStats = {};
    for (const e of p.estadisticas) {
      if (!(LOCAL_STAT_MODES as readonly string[]).includes(e.modo)) continue;
      fromServer[e.modo as LocalStatMode] = { played: e.jugadas, won: e.ganadas, lost: e.perdidas, abandons: e.abandonos, gamesWon: e.games_ganados, gamesLost: e.games_perdidos, last: msOf(e.ultima_partida) };
    }
    const m = mergeStats(base.stats, fromServer);
    if (m) n.stats = m;
    else delete n.stats;
    // (cambio 837) los ONLINE (los anota el servidor): solo sus totales, para el perfil
    const on = p.estadisticas.filter((e) => !(LOCAL_STAT_MODES as readonly string[]).includes(e.modo));
    const played = on.reduce((a, e) => a + (e.jugadas || 0), 0);
    if (played > 0) n.statsOnline = { played, won: Math.min(played, on.reduce((a, e) => a + (e.ganadas || 0), 0)) };
    else delete n.statsOnline;
  }
  // (cambio 835) partidos ya pagados: los de ambos (los últimos)
  if (p.partidas_pagadas) {
    const paid = mergePaidMatches(base.paidMatches, p.partidas_pagadas.map((x) => ({ id: x.partida_id, at: msOf(x.pagada_en) ?? 0 })));
    if (paid.length) n.paidMatches = paid;
    else delete n.paidMatches;
  }
  // (cambio 821) lo ganado nunca baja: el mayor entre el teléfono y el servidor
  if (p.ganancias) {
    const fromServer: EarnedByOrigin = {};
    for (const g of p.ganancias) fromServer[g.origen] = { coins: g.monedas, coins2v2: g.monedas_2v2, cash: g.dinero, rays: g.rayos, items: g.items, times: g.cobros };
    const m = mergeEarned(base.earned, fromServer);
    if (m) n.earned = m;
    else delete n.earned;
  }
  return n;
}
