/**
 * (10-12-2026, usuario) EL PROGRESO VIVE EN EL SERVIDOR: el PERFIL de la cuenta (GET / PUT /api/perfil, src/api/profileRoutes.ts).
 *
 * El perfil es lo de `PlayerState` (frontend/src/domain/player.ts) que ya tiene tabla en RacketsFuryBD.sql:
 *   usuarios (nombre, nivel, xp, monedas, monedas_2v2, dinero, regalo_tienda_dia, onboarding_listo, mascotas_desbloqueadas),
 *   usuarios_items (lo que tiene), usuarios_equipamiento (Loadout), usuarios_reacciones (reacciones equipadas por personaje),
 *   usuarios_personajes (maestría y atributos de ZONA por personaje), usuarios_zona (rayos) y usuarios_tutorial (avisos vistos).
 * (10-12-2026, usuario, cambio 814) y la LIGA entera, 1v1 y 2v2: usuarios_ranked, usuarios_liga_2v2, ranking_semanal (cierres de
 * semana con su recompensa, cobrada o no) y partidas_pendientes (la partida Ranked con la entrada ya pagada). Son opcionales en el PUT:
 * una app sin ellos no toca esas tablas.
 * (cambio 821) Y el PASE (usuarios_pase y usuarios_pase_recompensas) y LO GANADO por origen (usuarios_ganancias, nunca baja).
 * (cambio 822) Y la RULETA (usuarios_ruleta, usuarios_ruleta_giros: máx. 5 por día), el COFRE (usuarios_cofre), el PREMIO DIARIO
 * (usuarios_login_diario) y los PREMIOS DE MAESTRÍA (usuarios_maestria_premios). Al guardar, lo cobrado no se descobra (profileStore).
 * El resto (modo riesgo, CAMBIO de la Tienda) sigue solo en el teléfono hasta su propio paso.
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
/** LIGA (usuarios_ranked / usuarios_liga_2v2). Fechas: semana y mes como AAAA-MM-DD; `semana_neto_en` como fecha ISO */
export interface LigaPerfil {
  liga_id: string;
  mejor_liga_id: string;
  liga_vista_id: string;
  semana: string | null;
  semana_partidas: number;
  /** neto de la semana (no baja de 0 en la app; la columna admite negativos) */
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
/** cierre de una semana (ranking_semanal) */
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
/** partida con la entrada ya pagada y sin liquidar (partidas_pendientes) */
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
  /** (cambio 814) LIGA 1v1 (null = sin fila aún). Opcional: sin el campo no se toca */
  ranked?: RankedPerfil | null;
  /** (cambio 814) LIGA 2v2 (null = sin fila aún) */
  liga_2v2?: LigaPerfil | null;
  /** (cambio 814) cierres de semana 1v1 y 2v2 */
  ranking_semanal?: SemanaPerfil[];
  /** (cambio 814) partidas con entrada pagada sin liquidar */
  partidas_pendientes?: PendientePerfil[];
  /** (cambio 821) PASE de la temporada en curso (null = sin temporada). Opcional: sin el campo no se toca */
  pase?: PasePerfil | null;
  /** (cambio 821) LO GANADO por origen: totales; el servidor guarda el mayor de cada columna (nunca bajan) */
  ganancias?: GananciaPerfil[];
  /** (cambio 822) RULETA diaria (null = sin ciclo). Opcional: sin el campo no se toca */
  ruleta?: RuletaPerfil | null;
  /** (cambio 822) COFRE en espera (null = sin cofre) */
  cofre?: CofrePerfil | null;
  /** (cambio 822) PREMIO DIARIO */
  login_diario?: LoginPerfil | null;
  /** (cambio 822) PREMIOS DE MAESTRÍA alcanzados (cobrados o por cobrar) */
  maestria_premios?: MaestriaPremioPerfil[];
  /** (15-12-2026) EVOLUCIÓN DEL DEFENSIVO (usuarios_defensivo_evolucion): la cuenta el servidor al pagar cada partido */
  defensivo_evolucion?: DefensivoEvolucionPerfil[];
  /** (cambio 823) CAMBIO de ofertas de la Tienda de la semana (usuarios_tienda_cambios). Opcional */
  tienda_cambios?: { semana: string; tipos: string[] } | null;
  /** (cambio 824) ESTADÍSTICAS por modo. La app solo puede mandar los modos contra bots (MODOS_ESTADISTICA_APP); el GET trae todos */
  estadisticas?: EstadisticaPerfil[];
  /** (cambio 835) últimos partidos ya pagados (usuarios_partidas_pagadas): solo se agregan, nunca se borran desde la app */
  partidas_pagadas?: { partida_id: string; pagada_en: string }[];
}
/** (cambio 835) partidos pagados que se recuerdan por cuenta */
export const PARTIDAS_PAGADAS_MAX = 30;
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
/** (cambio 824) modos que cuenta el teléfono (partidos contra bots). Los online (1v1_online, ranked, 2v2_online) solo los anota el servidor */
export const MODOS_ESTADISTICA_APP = ['1v1_bot', 'ranked_bot', '2v2', 'evento'] as const;
/** (cambio 822) un giro de la ruleta (usuarios_ruleta_giros); extra = giro del pase (no caduca) */
export interface GiroPerfil {
  indice: number;
  extra: boolean;
  partida_id: string | null;
  sector_id: string | null;
  nivel_ruleta: 'normal' | 'gold' | 'epic' | 'legendary';
  toques: number;
  premio_tipo: 'coins' | 'coins2v2' | 'xp' | 'cash' | 'item' | 'chest' | null;
  premio_cantidad: number;
  premio_item_id: string | null;
  premio_base_cantidad: number | null;
  premio_nombre: string | null;
  cobrado: boolean;
  duplicado_anuncio: boolean;
  presentado: boolean;
  /** (cambio 830) semilla de los toques (la sortea el servidor) */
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
export interface CofrePerfil {
  cofre_nivel: number;
  listo_en: string;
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
/** (cambio 822) ruletas por día fuera del tutorial (frontend/src/domain/wheelConfig.ts WHEEL.perDay) */
export const RULETAS_POR_DIA = 5;
const MAX_GIROS_EXTRA = 100;
const TIPOS_PREMIO = ['coins', 'coins2v2', 'xp', 'cash', 'item', 'chest'] as const;
const NIVELES_RULETA = ['normal', 'gold', 'epic', 'legendary'] as const;
/** (cambio 821) PASE (usuarios_pase + usuarios_pase_recompensas): nivel 0 = regalo de bienvenida */
export interface PasePerfil {
  temporada_id: string;
  xp: number;
  premium: boolean;
  bonus_cobrado: boolean;
  recompensas: { nivel: number; linea: 'gratis' | 'premium' }[];
}
/** orígenes de lo ganado (frontend/src/domain/earnings.ts EARN_ORIGINS; la BD los comprueba con un check) */
export const ORIGENES_GANANCIA = ['pase', 'ruleta', 'cofre', 'premio_diario', 'tienda', 'liga_1v1', 'liga_2v2', 'maestria', 'amigos'] as const;
export type OrigenGanancia = (typeof ORIGENES_GANANCIA)[number];
/** (cambio 821) lo ganado en un origen (usuarios_ganancias) */
export interface GananciaPerfil {
  origen: OrigenGanancia;
  monedas: number;
  monedas_2v2: number;
  dinero: number;
  rayos: number;
  items: number;
  cobros: number;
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
  /** (cambio 814) ids de `ligas` */
  ligas: Set<string>;
  /** (cambio 821) premios del Pase por temporada: `nivel/linea` de pase_recompensas */
  pase: Map<string, Set<string>>;
  /** (cambio 822) sectores de la ruleta (ruleta_premios) y niveles de maestría (maestria_premios) */
  ruletaSectores: Set<string>;
  maestriaNiveles: Set<number>;
  /** (cambio 823) categorías de la Tienda que rotan (tienda_rotacion) */
  tiposTienda: Set<string>;
}

/** lo que el servicio necesita de la BD (Supabase de verdad o, en las pruebas, una en memoria) */
export interface ProfileStore {
  loadCatalog(): Promise<Catalog>;
  read(usuarioId: string): Promise<PerfilRespuesta | null>;
  /** reemplaza el perfil guardado por `p` (ya validado) */
  /** (cambio 851) `prev`: el perfil recién leído en la misma operación; solo se escribe lo que cambió */
  write(usuarioId: string, p: Perfil, prev?: Perfil): Promise<void>;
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
const MAX_SEMANAS = 40;
const MAX_PENDIENTES = 10;
const PARTIDA = /^[A-Za-z0-9:_.-]{1,80}$/;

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
const day = (v: unknown, campo: string) => (typeof v === 'string' && DIA.test(v) && !Number.isNaN(Date.parse(v)) ? v : fail(campo, 'no es una fecha AAAA-MM-DD'));
const optDay = (v: unknown, campo: string) => (v === null || v === undefined || v === '' ? null : day(v, campo));
const instant = (v: unknown, campo: string) => (typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : fail(campo, 'no es una fecha'));
const optInstant = (v: unknown, campo: string) => (v === null || v === undefined ? null : instant(v, campo));
const modo = (v: unknown, campo: string) => (v === '1v1' || v === '2v2' ? v : fail(campo, 'no es 1v1 ni 2v2'));

/** (cambio 814) una LIGA (1v1 o 2v2): ligas que existen, enteros sin negativos (el neto puede ser negativo) */
function validateLiga(v: unknown, campo: string, cat: Catalog): LigaPerfil {
  const x = obj(v, campo);
  const liga = (k: string) => {
    const id = text(x[k], `${campo}.${k}`);
    return cat.ligas.has(id) ? id : fail(`${campo}.${k}`, `no existe: ${id}`);
  };
  const n = (k: string) => int(x[k], `${campo}.${k}`);
  return {
    liga_id: liga('liga_id'),
    mejor_liga_id: liga('mejor_liga_id'),
    liga_vista_id: liga('liga_vista_id'),
    semana: optDay(x.semana, `${campo}.semana`),
    semana_partidas: n('semana_partidas'),
    semana_neto: int(x.semana_neto, `${campo}.semana_neto`, -MAX_INT),
    semana_victorias: n('semana_victorias'),
    semana_derrotas: n('semana_derrotas'),
    semana_neto_en: optInstant(x.semana_neto_en, `${campo}.semana_neto_en`),
    total_victorias: n('total_victorias'),
    total_derrotas: n('total_derrotas'),
    racha: n('racha'),
    mejor_racha: n('mejor_racha'),
    semana_racha: n('semana_racha'),
    semana_mejor_racha: n('semana_mejor_racha'),
  };
}

/** (cambio 814) la liga entera del perfil; cada parte solo si vino (sin ella, el servidor no toca su tabla) */
function validateLigas(r: Record<string, unknown>, cat: Catalog): Pick<Perfil, 'ranked' | 'liga_2v2' | 'ranking_semanal' | 'partidas_pendientes'> {
  const out: Pick<Perfil, 'ranked' | 'liga_2v2' | 'ranking_semanal' | 'partidas_pendientes'> = {};
  const ligaOrNull = (v: unknown, campo: string) => {
    if (v === null || v === undefined) return null;
    const id = text(v, campo);
    return cat.ligas.has(id) ? id : fail(campo, `no existe: ${id}`);
  };
  if (r.ranked !== undefined) {
    if (r.ranked === null) out.ranked = null;
    else {
      const x = obj(r.ranked, 'ranked');
      out.ranked = {
        ...validateLiga(x, 'ranked', cat),
        desbloqueado: bool(x.desbloqueado, 'ranked.desbloqueado'),
        mes: optDay(x.mes, 'ranked.mes'),
        temporada_cerrada: optDay(x.temporada_cerrada, 'ranked.temporada_cerrada'),
      };
    }
  }
  if (r.liga_2v2 !== undefined) out.liga_2v2 = r.liga_2v2 === null ? null : validateLiga(r.liga_2v2, 'liga_2v2', cat);
  if (r.ranking_semanal !== undefined) {
    const seen = new Set<string>();
    out.ranking_semanal = arr(r.ranking_semanal, 'ranking_semanal', MAX_SEMANAS).map((v): SemanaPerfil => {
      const x = obj(v, 'ranking_semanal');
      const m = modo(x.modo, 'ranking_semanal.modo');
      const semana = day(x.semana, 'ranking_semanal.semana');
      if (seen.has(`${m}/${semana}`)) fail('ranking_semanal.semana', `repetida: ${m} ${semana}`);
      seen.add(`${m}/${semana}`);
      const liga_id = ligaOrNull(x.liga_id, 'ranking_semanal.liga_id');
      if (liga_id === null) fail('ranking_semanal.liga_id', 'falta');
      const n = (k: string) => int(x[k], `ranking_semanal.${k}`);
      return {
        modo: m, semana, liga_id: liga_id as string,
        partidas: n('partidas'),
        victorias: n('victorias'),
        neto: int(x.neto, 'ranking_semanal.neto', -MAX_INT),
        posicion: x.posicion === null || x.posicion === undefined ? null : int(x.posicion, 'ranking_semanal.posicion', 1),
        sube_a: ligaOrNull(x.sube_a, 'ranking_semanal.sube_a'),
        elegible: bool(x.elegible, 'ranking_semanal.elegible'),
        premio_monedas: n('premio_monedas'),
        premio_dinero: n('premio_dinero'),
        premio_rayos: n('premio_rayos'),
        premio_etiqueta: optText(x.premio_etiqueta, 'ranking_semanal.premio_etiqueta'),
        cobrado: bool(x.cobrado, 'ranking_semanal.cobrado'),
      };
    });
  }
  if (r.partidas_pendientes !== undefined) {
    const seen = new Set<string>();
    out.partidas_pendientes = arr(r.partidas_pendientes, 'partidas_pendientes', MAX_PENDIENTES).map((v): PendientePerfil => {
      const x = obj(v, 'partidas_pendientes');
      const partida_id = typeof x.partida_id === 'string' && PARTIDA.test(x.partida_id) ? x.partida_id : fail('partidas_pendientes.partida_id', 'no es un id válido');
      if (seen.has(partida_id)) fail('partidas_pendientes.partida_id', `repetida: ${partida_id}`);
      seen.add(partida_id);
      return {
        partida_id,
        modo: modo(x.modo, 'partidas_pendientes.modo'),
        liga_id: ligaOrNull(x.liga_id, 'partidas_pendientes.liga_id'),
        apuesta: int(x.apuesta, 'partidas_pendientes.apuesta', 1),
        entrada: int(x.entrada, 'partidas_pendientes.entrada'),
        premio: int(x.premio, 'partidas_pendientes.premio'),
        riesgo: int(x.riesgo, 'partidas_pendientes.riesgo', 1),
        empezada_en: instant(x.empezada_en, 'partidas_pendientes.empezada_en'),
      };
    });
  }
  return out;
}

/** (cambio 821) el PASE y LO GANADO; cada parte solo si vino */
function validatePaseGanancias(r: Record<string, unknown>, cat: Catalog): Pick<Perfil, 'pase' | 'ganancias'> {
  const out: Pick<Perfil, 'pase' | 'ganancias'> = {};
  if (r.pase !== undefined) {
    if (r.pase === null) out.pase = null;
    else {
      const x = obj(r.pase, 'pase');
      const temporada_id = text(x.temporada_id, 'pase.temporada_id');
      const premios = cat.pase.get(temporada_id) ?? fail('pase.temporada_id', `no existe: ${temporada_id}`);
      const premium = bool(x.premium, 'pase.premium');
      const seen = new Set<string>();
      const recompensas = arr(x.recompensas, 'pase.recompensas', Math.max(1, premios.size)).map((v) => {
        const q = obj(v, 'pase.recompensas');
        const nivel = int(q.nivel, 'pase.recompensas.nivel', 0, 1000);
        const linea: 'gratis' | 'premium' = q.linea === 'gratis' || q.linea === 'premium' ? q.linea : fail('pase.recompensas.linea', 'no es gratis ni premium');
        const k = `${nivel}/${linea}`;
        if (!premios.has(k)) fail('pase.recompensas', `no existe: ${k}`);
        if (seen.has(k)) fail('pase.recompensas', `repetida: ${k}`);
        if (linea === 'premium' && !premium) fail('pase.recompensas', `premio premium sin el pase premium: ${k}`);
        seen.add(k);
        return { nivel, linea };
      });
      out.pase = { temporada_id, xp: int(x.xp, 'pase.xp'), premium, bonus_cobrado: bool(x.bonus_cobrado, 'pase.bonus_cobrado'), recompensas };
    }
  }
  if (r.ganancias !== undefined) {
    const seen = new Set<string>();
    out.ganancias = arr(r.ganancias, 'ganancias', ORIGENES_GANANCIA.length).map((v): GananciaPerfil => {
      const x = obj(v, 'ganancias');
      const origen = ORIGENES_GANANCIA.find((o) => o === x.origen) ?? fail('ganancias.origen', `no existe: ${String(x.origen)}`);
      if (seen.has(origen)) fail('ganancias.origen', `repetido: ${origen}`);
      seen.add(origen);
      const n = (k: string) => int(x[k], `ganancias.${k}`);
      return { origen, monedas: n('monedas'), monedas_2v2: n('monedas_2v2'), dinero: n('dinero'), rayos: n('rayos'), items: n('items'), cobros: n('cobros') };
    });
  }
  return out;
}

/** (cambio 822) ruleta, cofre, premio diario y premios de maestría; cada parte solo si vino */
function validateDiarios(r: Record<string, unknown>, cat: Catalog): Pick<Perfil, 'ruleta' | 'cofre' | 'login_diario' | 'maestria_premios' | 'defensivo_evolucion' | 'tienda_cambios' | 'estadisticas' | 'partidas_pagadas'> {
  const out: Pick<Perfil, 'ruleta' | 'cofre' | 'login_diario' | 'maestria_premios' | 'defensivo_evolucion' | 'tienda_cambios' | 'estadisticas' | 'partidas_pagadas'> = {};
  if (r.ruleta !== undefined) {
    if (r.ruleta === null) out.ruleta = null;
    else {
      const x = obj(r.ruleta, 'ruleta');
      const seen = new Set<string>();
      const giros = arr(x.giros, 'ruleta.giros', RULETAS_POR_DIA + MAX_GIROS_EXTRA).map((v): GiroPerfil => {
        const g = obj(v, 'ruleta.giros');
        const extra = bool(g.extra, 'ruleta.giros.extra');
        const indice = int(g.indice, 'ruleta.giros.indice', 0, extra ? MAX_GIROS_EXTRA - 1 : RULETAS_POR_DIA - 1);
        const k = `${extra}/${indice}`;
        if (seen.has(k)) fail('ruleta.giros.indice', `repetido: ${k}`);
        seen.add(k);
        const sector_id = optText(g.sector_id, 'ruleta.giros.sector_id');
        if (sector_id !== null && !cat.ruletaSectores.has(sector_id)) fail('ruleta.giros.sector_id', `no existe: ${sector_id}`);
        const premio_tipo = g.premio_tipo === null || g.premio_tipo === undefined ? null : TIPOS_PREMIO.find((t) => t === g.premio_tipo) ?? fail('ruleta.giros.premio_tipo', 'no existe');
        const premio_item_id = optText(g.premio_item_id, 'ruleta.giros.premio_item_id');
        if (premio_item_id !== null && !cat.items.has(premio_item_id)) fail('ruleta.giros.premio_item_id', `no existe: ${premio_item_id}`);
        if (premio_tipo === 'item' && premio_item_id === null) fail('ruleta.giros.premio_item_id', 'falta el ítem');
        const partida_id = g.partida_id === null || g.partida_id === undefined || g.partida_id === '' ? null : typeof g.partida_id === 'string' && PARTIDA.test(g.partida_id) ? g.partida_id : fail('ruleta.giros.partida_id', 'no es un id válido');
        const cobrado = bool(g.cobrado, 'ruleta.giros.cobrado');
        if (cobrado && premio_tipo === null) fail('ruleta.giros.cobrado', 'cobrado sin premio');
        return {
          indice, extra, partida_id, sector_id,
          nivel_ruleta: NIVELES_RULETA.find((t) => t === g.nivel_ruleta) ?? fail('ruleta.giros.nivel_ruleta', 'no existe'),
          toques: int(g.toques, 'ruleta.giros.toques', 0, 100),
          premio_tipo,
          premio_cantidad: int(g.premio_cantidad, 'ruleta.giros.premio_cantidad'),
          premio_item_id,
          premio_base_cantidad: g.premio_base_cantidad === null || g.premio_base_cantidad === undefined ? null : int(g.premio_base_cantidad, 'ruleta.giros.premio_base_cantidad'),
          premio_nombre: optText(g.premio_nombre, 'ruleta.giros.premio_nombre'),
          cobrado,
          duplicado_anuncio: bool(g.duplicado_anuncio, 'ruleta.giros.duplicado_anuncio'),
          presentado: bool(g.presentado, 'ruleta.giros.presentado'),
          semilla: g.semilla === null || g.semilla === undefined || premio_tipo === null ? null : int(g.semilla, 'ruleta.giros.semilla', 0, 4294967295),
        };
      });
      const semana = x.semana === null || x.semana === undefined ? null : optDay(x.semana, 'ruleta.semana');
      const semana_dinero = semana === null || x.semana_dinero === null || x.semana_dinero === undefined ? null : int(x.semana_dinero, 'ruleta.semana_dinero');
      out.ruleta = { ciclo: optDay(x.ciclo, 'ruleta.ciclo'), victorias: int(x.victorias, 'ruleta.victorias'), giros, semana, semana_dinero };
    }
  }
  if (r.cofre !== undefined) {
    if (r.cofre === null) out.cofre = null;
    else {
      const x = obj(r.cofre, 'cofre');
      out.cofre = { cofre_nivel: int(x.cofre_nivel, 'cofre.cofre_nivel', 0, 2), listo_en: instant(x.listo_en, 'cofre.listo_en') };
    }
  }
  if (r.login_diario !== undefined) {
    if (r.login_diario === null) out.login_diario = null;
    else {
      const x = obj(r.login_diario, 'login_diario');
      const dias = arr(x.dias_cobrados, 'login_diario.dias_cobrados', 7).map((d) => int(d, 'login_diario.dias_cobrados', 0, 6));
      if (new Set(dias).size !== dias.length) fail('login_diario.dias_cobrados', 'días repetidos');
      out.login_diario = {
        semana: optDay(x.semana, 'login_diario.semana'),
        dias_cobrados: dias.sort((a, b) => a - b),
        ultimo_cobro: optDay(x.ultimo_cobro, 'login_diario.ultimo_cobro'),
        anuncio_dia: optDay(x.anuncio_dia, 'login_diario.anuncio_dia'),
      };
    }
  }
  if (r.tienda_cambios !== undefined) {
    if (r.tienda_cambios === null) out.tienda_cambios = null;
    else {
      const x = obj(r.tienda_cambios, 'tienda_cambios');
      const tipos = arr(x.tipos, 'tienda_cambios.tipos', Math.max(1, cat.tiposTienda.size)).map((t) => {
        const k = text(t, 'tienda_cambios.tipos');
        return cat.tiposTienda.has(k) ? k : fail('tienda_cambios.tipos', `no existe: ${k}`);
      });
      if (new Set(tipos).size !== tipos.length) fail('tienda_cambios.tipos', 'repetidas');
      out.tienda_cambios = { semana: day(x.semana, 'tienda_cambios.semana'), tipos };
    }
  }
  if (r.estadisticas !== undefined) {
    const seen = new Set<string>();
    out.estadisticas = arr(r.estadisticas, 'estadisticas', MODOS_ESTADISTICA_APP.length).map((v): EstadisticaPerfil => {
      const x = obj(v, 'estadisticas');
      const modo = MODOS_ESTADISTICA_APP.find((m) => m === x.modo) ?? fail('estadisticas.modo', `no lo puede mandar la app: ${String(x.modo)}`);
      if (seen.has(modo)) fail('estadisticas.modo', `repetido: ${modo}`);
      seen.add(modo);
      const n = (k: string) => int(x[k], `estadisticas.${k}`);
      const e = { modo, jugadas: n('jugadas'), ganadas: n('ganadas'), perdidas: n('perdidas'), abandonos: n('abandonos'), games_ganados: n('games_ganados'), games_perdidos: n('games_perdidos'), ultima_partida: optInstant(x.ultima_partida, 'estadisticas.ultima_partida') };
      if (e.ganadas + e.perdidas > e.jugadas || e.abandonos > e.jugadas) fail('estadisticas.jugadas', 'ganadas + perdidas o abandonos pasan de las jugadas');
      return e;
    });
  }
  if (r.partidas_pagadas !== undefined) {
    const seen = new Set<string>();
    out.partidas_pagadas = arr(r.partidas_pagadas, 'partidas_pagadas', PARTIDAS_PAGADAS_MAX).map((v) => {
      const x = obj(v, 'partidas_pagadas');
      const partida_id = typeof x.partida_id === 'string' && /^[A-Za-z0-9:._-]{1,60}$/.test(x.partida_id) ? x.partida_id : fail('partidas_pagadas.partida_id', 'no es un id de partido');
      if (seen.has(partida_id)) fail('partidas_pagadas.partida_id', `repetido: ${partida_id}`);
      seen.add(partida_id);
      return { partida_id, pagada_en: instant(x.pagada_en, 'partidas_pagadas.pagada_en') };
    });
  }
  if (r.maestria_premios !== undefined) {
    const seen = new Set<string>();
    out.maestria_premios = arr(r.maestria_premios, 'maestria_premios', Math.max(1, cat.personajes.size * cat.maestriaNiveles.size)).map((v): MaestriaPremioPerfil => {
      const x = obj(v, 'maestria_premios');
      const personaje_id = text(x.personaje_id, 'maestria_premios.personaje_id');
      if (!cat.personajes.has(personaje_id)) fail('maestria_premios.personaje_id', `no existe: ${personaje_id}`);
      const nivel = int(x.nivel, 'maestria_premios.nivel', 1, 1000);
      if (!cat.maestriaNiveles.has(nivel)) fail('maestria_premios.nivel', `no existe: ${nivel}`);
      const k = `${personaje_id}/${nivel}`;
      if (seen.has(k)) fail('maestria_premios.nivel', `repetido: ${k}`);
      seen.add(k);
      return { personaje_id, nivel, cobrado: bool(x.cobrado, 'maestria_premios.cobrado'), duplicado_anuncio: bool(x.duplicado_anuncio, 'maestria_premios.duplicado_anuncio') };
    });
  }
  if (r.defensivo_evolucion !== undefined) {
    const seen = new Set<string>();
    out.defensivo_evolucion = arr(r.defensivo_evolucion, 'defensivo_evolucion', 40).map((v): DefensivoEvolucionPerfil => {
      const x = obj(v, 'defensivo_evolucion');
      const defensivo_id = text(x.defensivo_id, 'defensivo_evolucion.defensivo_id');
      if (!/^[a-z0-9_]{1,20}$/.test(defensivo_id)) fail('defensivo_evolucion.defensivo_id', `no vale: ${defensivo_id}`);
      if (seen.has(defensivo_id)) fail('defensivo_evolucion.defensivo_id', `repetido: ${defensivo_id}`);
      seen.add(defensivo_id);
      return { defensivo_id, usos: int(x.usos, 'defensivo_evolucion.usos', 0, 150), nivel_cobrado: int(x.nivel_cobrado, 'defensivo_evolucion.nivel_cobrado', 0, 5), activa: bool(x.activa, 'defensivo_evolucion.activa') };
    });
  }
  return out;
}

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
      ...validateLigas(r, cat),
      ...validatePaseGanancias(r, cat),
      ...validateDiarios(r, cat),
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
    /** (cambio 836) con el servidor a cargo de los premios: el perfil de la app solo cambia equipamiento, reacciones y avisos */
    private readonly authority: () => ((usuarioId: string, perfil: Perfil) => Promise<Perfil>) | null = () => null,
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
    const merge = this.authority();
    if (merge) return { perfil: await merge(account.id, perfil), nuevo: false, ignorados };
    await this.store.write(account.id, perfil);
    return { perfil, nuevo: false, ignorados };
  }
}
