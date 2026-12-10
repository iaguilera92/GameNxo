/**
 * (10-12-2026, usuario) EL PROGRESO VIVE EN EL SERVIDOR: el PERFIL de la cuenta (GET / PUT /api/perfil, src/api/profileRoutes.ts).
 *
 * El perfil es lo de `PlayerState` (frontend/src/domain/player.ts) que ya tiene tabla en RacketsFuryBD.sql:
 *   usuarios (nombre, nivel, xp, monedas, monedas_2v2, dinero, regalo_tienda_dia, onboarding_listo, mascotas_desbloqueadas),
 *   usuarios_items (lo que tiene), usuarios_equipamiento (Loadout), usuarios_reacciones (reacciones equipadas por personaje),
 *   usuarios_personajes (maestría y atributos de ZONA por personaje), usuarios_zona (rayos) y usuarios_tutorial (avisos vistos).
 * El resto (pase, ruleta, cofre, liga, premio diario, premios de maestría, modo riesgo, CAMBIO de la Tienda) sigue solo en el teléfono
 * hasta su propio paso.
 *
 * Validación (validatePerfil): todo entero y sin negativos, nivel dentro de la tabla niveles, solo ítems que existen en `items`, sin
 * repetidos (los ítems que no existen se ignoran y se avisan), y lo equipado existe en su tabla. De las reglas de frontend/src/domain/operations.ts se aplican las que se pueden comprobar
 * con el perfil: el personaje, las habilidades, el estilo de pelota y el de ZONA equipados son ítems que tiene; la mascota solo con las
 * MASCOTAS desbloqueadas; el DEFENSIVO de una mascota solo con esa mascota puesta; una reacción equipada es una reacción que tiene.
 * PENDIENTE (paso 6 del plan): que el servidor haga cada compra, premio y cobro; hoy acepta cualquier monto coherente que mande la app.
 */
import type { AccountSummary } from '../auth/accountStore.js';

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
export interface ReaccionPerfil {
  personaje_id: string;
  posicion: number;
  reaccion_id: string;
}
export interface PersonajePerfil {
  personaje_id: string;
  puntos_maestria: number;
  zona_fuerza: number;
  zona_velocidad: number;
  zona_precision: number;
  zona_agilidad: number;
  zona_resistencia: number;
}
/** el perfil tal como viaja entre la app y el servidor (nombres de las columnas) */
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
  /** null = la cuenta aún no guardó su perfil (cuenta nueva) */
  equipamiento: EquipamientoPerfil | null;
  reacciones: ReaccionPerfil[];
  personajes: PersonajePerfil[];
  rayos: number;
  tutorial: string[];
}
export interface PerfilRespuesta {
  perfil: Perfil;
  /** true = la cuenta nunca guardó su perfil (la app decide con qué empezar) */
  nuevo: boolean;
}

/** una fila de una tabla del catálogo que se puede equipar: su ítem (null = no se compra) y si es el de por defecto */
export interface CatalogRef {
  item: string | null;
  porDefecto: boolean;
  /** solo DEFENSIVOS: la mascota a la que pertenece */
  mascota?: string | null;
}
/** lo del catálogo que hace falta para validar un perfil (se lee de la BD y se guarda unos minutos en memoria) */
export interface Catalog {
  items: Set<string>;
  maxNivel: number;
  personajes: Set<string>;
  mascotas: Set<string>;
  marcos: Set<string>;
  especiales: Map<string, CatalogRef>;
  defensivos: Map<string, CatalogRef>;
  ultis: Map<string, CatalogRef>;
  efectosCarga: Map<string, CatalogRef>;
  estilosPelota: Map<string, CatalogRef>;
  colores: Map<string, CatalogRef>;
  estilosZona: Map<string, CatalogRef>;
}

/** lo que el servicio necesita de la BD (Supabase de verdad o, en las pruebas, una en memoria) */
export interface ProfileStore {
  loadCatalog(): Promise<Catalog>;
  read(usuarioId: string): Promise<PerfilRespuesta | null>;
  /** reemplaza el perfil guardado por `p` (ya validado) */
  write(usuarioId: string, p: Perfil): Promise<void>;
}

export class ProfileError extends Error {
  constructor(readonly campo: string, readonly detalle: string) {
    super(`perfil_invalido: ${campo}`);
  }
}

/** tope de montos y contadores (las columnas son integer) */
export const MAX_INT = 2_000_000_000;
const MAX_ITEMS = 2000;
const MAX_TUTORIAL = 300;
const ZONE_STAT_MAX = 20; // frontend/src/domain/zoneProgress.ts
const AVISO = /^[A-Za-z0-9:_.-]{1,64}$/;
const DIA = /^\d{4}-\d{2}-\d{2}$/;

const fail = (campo: string, detalle: string): never => {
  throw new ProfileError(campo, detalle);
};
const obj = (v: unknown, campo: string) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : fail(campo, 'no es un objeto'));
const arr = (v: unknown, campo: string, max: number) => {
  if (!Array.isArray(v)) return fail(campo, 'no es una lista');
  if (v.length > max) return fail(campo, `más de ${max}`);
  return v as unknown[];
};
const int = (v: unknown, campo: string, min = 0, max = MAX_INT) => {
  if (typeof v !== 'number' || !Number.isInteger(v)) return fail(campo, 'no es un entero');
  if (v < min || v > max) return fail(campo, `fuera de ${min}..${max}`);
  return v;
};
const bool = (v: unknown, campo: string) => (typeof v === 'boolean' ? v : fail(campo, 'no es sí/no'));
const text = (v: unknown, campo: string) => (typeof v === 'string' && v.length <= 64 ? v : fail(campo, 'no es un texto válido'));
const optText = (v: unknown, campo: string) => (v === null || v === undefined ? null : text(v, campo));

/**
 * Comprueba un perfil que manda la app y lo devuelve limpio (solo los campos conocidos y los ítems del catálogo; `ignorados` = los
 * ítems que no existen). Lanza ProfileError con el campo que falla.
 */
export function validatePerfil(raw: unknown, cat: Catalog): { perfil: Perfil; ignorados: string[] } {
  const r = obj(raw, 'perfil');
  if (typeof r.nombre !== 'string') fail('nombre', 'no es un texto');
  const nombre = (r.nombre as string).replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (nombre.length > 32) fail('nombre', 'más de 32 caracteres');
  const nivel = int(r.nivel, 'nivel', 1, cat.maxNivel);
  const xp = int(r.xp, 'xp');
  const monedas = int(r.monedas, 'monedas');
  const monedas_2v2 = int(r.monedas_2v2, 'monedas_2v2');
  const dinero = int(r.dinero, 'dinero');
  const regalo = r.regalo_tienda_dia ?? null;
  if (regalo !== null && (typeof regalo !== 'string' || !DIA.test(regalo) || Number.isNaN(Date.parse(regalo)))) fail('regalo_tienda_dia', 'no es una fecha AAAA-MM-DD');
  const onboarding_listo = bool(r.onboarding_listo, 'onboarding_listo');
  const mascotas_desbloqueadas = bool(r.mascotas_desbloqueadas, 'mascotas_desbloqueadas');

  // ---- ítems: solo se guardan los que existen en el catálogo (los demás se IGNORAN y se avisan en `ignorados`: p. ej. ids de antes que ya
  // no se venden). Así un ítem viejo no deja al jugador sin guardar nunca; lo equipado se comprueba contra lo que sí queda
  const sent = [...new Set(arr(r.items, 'items', MAX_ITEMS).map((v) => text(v, 'items')))];
  const items = sent.filter((i) => cat.items.has(i));
  const ignorados = sent.filter((i) => !cat.items.has(i));
  const owned = new Set(items);

  // ---- equipamiento
  const e = obj(r.equipamiento, 'equipamiento');
  const personaje_id = text(e.personaje_id, 'equipamiento.personaje_id');
  if (!cat.personajes.has(personaje_id)) fail('equipamiento.personaje_id', 'no existe');
  if (cat.items.has(`skin:${personaje_id}`) && !owned.has(`skin:${personaje_id}`)) fail('equipamiento.personaje_id', 'no lo tiene');
  const habilidad = (k: 'habilidad_1' | 'habilidad_2') => {
    const h = optText(e[k], `equipamiento.${k}`);
    if (h !== null && !owned.has(`ability:${h}`)) fail(`equipamiento.${k}`, 'no la tiene');
    return h;
  };
  /** id equipado de una tabla del catálogo: tiene que existir; con `mustOwn`, su ítem (si se compra) tiene que estar en los ítems */
  const ref = (k: keyof EquipamientoPerfil, table: Map<string, CatalogRef>, mustOwn = false) => {
    const id = optText(e[k], `equipamiento.${k}`);
    if (id === null) return null;
    const row = table.get(id);
    if (!row) return fail(`equipamiento.${k}`, 'no existe');
    if (mustOwn && row.item && !row.porDefecto && !owned.has(row.item)) fail(`equipamiento.${k}`, 'no lo tiene');
    return id;
  };
  const inSet = (k: keyof EquipamientoPerfil, set: Set<string>) => {
    const id = optText(e[k], `equipamiento.${k}`);
    if (id !== null && !set.has(id)) fail(`equipamiento.${k}`, 'no existe');
    return id;
  };
  const mascota_id = inSet('mascota_id', cat.mascotas);
  if (mascota_id !== null && !mascotas_desbloqueadas) fail('equipamiento.mascota_id', 'mascotas sin desbloquear');
  const defensivo_id = ref('defensivo_id', cat.defensivos);
  const petOfDef = defensivo_id === null ? null : cat.defensivos.get(defensivo_id)?.mascota ?? null;
  if (petOfDef && petOfDef !== mascota_id) fail('equipamiento.defensivo_id', 'el defensivo de una mascota pide esa mascota puesta');
  const equipamiento: EquipamientoPerfil = {
    personaje_id,
    estilo_pelota_id: ref('estilo_pelota_id', cat.estilosPelota, true),
    habilidad_1: habilidad('habilidad_1'),
    habilidad_2: habilidad('habilidad_2'),
    ulti_id: ref('ulti_id', cat.ultis),
    efecto_carga_id: ref('efecto_carga_id', cat.efectosCarga),
    especial_id: ref('especial_id', cat.especiales),
    defensivo_id,
    color_id: ref('color_id', cat.colores),
    estilo_zona_id: ref('estilo_zona_id', cat.estilosZona, true),
    marco_id: inSet('marco_id', cat.marcos),
    marco_2v2_id: inSet('marco_2v2_id', cat.marcos),
    mascota_id,
    reacciones_base_de: inSet('reacciones_base_de', cat.personajes),
  };

  // ---- reacciones equipadas: 6 casillas por personaje, cada una una reacción que tiene
  const slots = new Set<string>();
  const reacciones = arr(r.reacciones, 'reacciones', 6 * Math.max(1, cat.personajes.size)).map((v): ReaccionPerfil => {
    const x = obj(v, 'reacciones');
    const pj = text(x.personaje_id, 'reacciones.personaje_id');
    if (!cat.personajes.has(pj)) fail('reacciones.personaje_id', `no existe: ${pj}`);
    const posicion = int(x.posicion, 'reacciones.posicion', 0, 5);
    const reaccion_id = text(x.reaccion_id, 'reacciones.reaccion_id');
    if (!reaccion_id.startsWith('emote:') || !owned.has(reaccion_id)) fail('reacciones.reaccion_id', `no la tiene: ${reaccion_id}`);
    const slot = `${pj}/${posicion}`;
    if (slots.has(slot)) fail('reacciones.posicion', `repetida: ${slot}`);
    slots.add(slot);
    return { personaje_id: pj, posicion, reaccion_id };
  });

  // ---- maestría y atributos de ZONA por personaje
  const seen = new Set<string>();
  const personajes = arr(r.personajes, 'personajes', Math.max(1, cat.personajes.size)).map((v): PersonajePerfil => {
    const x = obj(v, 'personajes');
    const pj = text(x.personaje_id, 'personajes.personaje_id');
    if (!cat.personajes.has(pj)) fail('personajes.personaje_id', `no existe: ${pj}`);
    if (seen.has(pj)) fail('personajes.personaje_id', `repetido: ${pj}`);
    seen.add(pj);
    const stat = (k: string) => int(x[k], `personajes.${k}`, 0, ZONE_STAT_MAX);
    return {
      personaje_id: pj,
      puntos_maestria: int(x.puntos_maestria, 'personajes.puntos_maestria'),
      zona_fuerza: stat('zona_fuerza'),
      zona_velocidad: stat('zona_velocidad'),
      zona_precision: stat('zona_precision'),
      zona_agilidad: stat('zona_agilidad'),
      zona_resistencia: stat('zona_resistencia'),
    };
  });

  const rayos = int(r.rayos, 'rayos');
  const tutorial = arr(r.tutorial, 'tutorial', MAX_TUTORIAL).map((v) => (typeof v === 'string' && AVISO.test(v) ? v : fail('tutorial', 'aviso inválido')));
  return {
    perfil: {
      nombre, nivel, xp, monedas, monedas_2v2, dinero, regalo_tienda_dia: regalo as string | null, onboarding_listo, mascotas_desbloqueadas,
      items, equipamiento, reacciones, personajes, rayos, tutorial: [...new Set(tutorial)],
    },
    ignorados,
  };
}

/** la parte del inicio de sesión que usa el perfil: quién es el dueño del token (AuthService.authenticate) */
export interface Authenticator {
  authenticate(token: unknown): Promise<{ account: AccountSummary }>;
}

export class ProfileService {
  private cache: { at: number; cat: Catalog } | null = null;
  constructor(
    private readonly store: ProfileStore,
    private readonly auth: Authenticator,
    private readonly now: () => number = Date.now,
    private readonly catalogTtlMs = 5 * 60_000,
  ) {}

  /** el catálogo, leído de la BD a lo más cada `catalogTtlMs` (un cambio en la BD llega sin reiniciar) */
  async catalog(): Promise<Catalog> {
    if (this.cache && this.now() - this.cache.at < this.catalogTtlMs) return this.cache.cat;
    const cat = await this.store.loadCatalog();
    this.cache = { at: this.now(), cat };
    return cat;
  }

  /** el perfil del dueño de la sesión (nunca el de otra cuenta) */
  async get(token: unknown): Promise<PerfilRespuesta> {
    const { account } = await this.auth.authenticate(token);
    const p = await this.store.read(account.id);
    if (!p) throw new ProfileError('cuenta', 'no existe');
    return p;
  }

  /** guarda el perfil del dueño de la sesión, después de validarlo */
  async put(token: unknown, body: unknown): Promise<PerfilRespuesta & { ignorados: string[] }> {
    const { account } = await this.auth.authenticate(token);
    const { perfil, ignorados } = validatePerfil(obj(body, 'cuerpo').perfil, await this.catalog());
    await this.store.write(account.id, perfil);
    return { perfil, nuevo: false, ignorados };
  }
}
