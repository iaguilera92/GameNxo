/**
 * (10-12-2026, usuario) el PERFIL tal como viaja a /api/perfil del servidor (backend/src/profile/profile.ts, mismos nombres que las columnas
 * de RacketsFuryBD.sql) y su paso desde / hacia `PlayerState`. TypeScript puro, sin Phaser ni DOM.
 *
 * Viaja: nombre, nivel, EXP, monedas, monedas 2v2, dinero, regalo de la Tienda, onboarding, mascotas desbloqueadas, ítems, equipamiento,
 * reacciones equipadas, maestría y atributos de ZONA por personaje, rayos y avisos del tutorial. (10-12-2026, usuario, cambio 814) Y la
 * LIGA entera, 1v1 (`ranked`) y 2v2 (`league2v2`): liga actual, mejor, vista, la semana en curso (partidas, neto, victorias, derrotas,
 * rachas), los totales, los cierres de semana con su recompensa (cobrada o no) y la partida Ranked con la entrada ya pagada.
 * Lo demás (pase, ruleta, cofre, premio diario, premios de maestría, modo riesgo, CAMBIO de la Tienda, el historial de las últimas 20
 * partidas Ranked) se queda solo en el teléfono hasta su propio paso.
 */
import type { EquippedEmote } from './emotes';
import type { ItemId, Loadout, PlayerState } from './player';
import type { RankId } from './ranks';
import { type RankedPending, type RankedStats, type WeeklyReward, cloneRanked } from './rankedState';
import { type League2v2State, cloneLeague2v2, newLeague2v2State } from './league2v2State';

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
  };
}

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
  return n;
}
