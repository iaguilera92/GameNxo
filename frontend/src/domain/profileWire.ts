/**
 * (10-12-2026, usuario) el PERFIL tal como viaja a /api/perfil del servidor (backend/src/profile/profile.ts, mismos nombres que las columnas
 * de RacketsFuryBD.sql) y su paso desde / hacia `PlayerState`. TypeScript puro, sin Phaser ni DOM.
 *
 * Viaja: nombre, nivel, EXP, monedas, monedas 2v2, dinero, regalo de la Tienda, onboarding, mascotas desbloqueadas, ítems, equipamiento,
 * reacciones equipadas, maestría y atributos de ZONA por personaje, rayos y avisos del tutorial. Lo demás (pase, ruleta, cofre, liga,
 * premio diario, premios de maestría, modo riesgo, CAMBIO de la Tienda) se queda solo en el teléfono hasta su propio paso.
 */
import type { EquippedEmote } from './emotes';
import type { ItemId, Loadout, PlayerState } from './player';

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
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;
const n0 = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
const orNull = <T>(v: T | undefined): T | null => (v === undefined ? null : v);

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
    nombre: s.name.slice(0, 32),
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
  };
}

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
  return n;
}
