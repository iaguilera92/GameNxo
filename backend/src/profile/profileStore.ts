/**
 * (10-12-2026, usuario) el PERFIL en Supabase (tablas de RacketsFuryBD.sql; ver src/profile/profile.ts). Siempre filtra por la cuenta
 * de la sesión: ninguna consulta lee ni escribe otra cuenta.
 *
 * Al guardar no hay una transacción (la API REST no las tiene): se escribe tabla por tabla, solo lo que cambió. Si algo falla a medias,
 * la app vuelve a mandar el perfil entero y queda igual (cada paso reemplaza, no suma).
 */
import { eq, inList, type SupabaseDb } from '../db/supabase.js';
import type { Catalog, CatalogRef, CofrePerfil, EquipamientoPerfil, EstadisticaPerfil, GananciaPerfil, GiroPerfil, LoginPerfil, DefensivoEvolucionPerfil, MaestriaPremioPerfil, LigaPerfil, PasePerfil, PendientePerfil, Perfil, PerfilRespuesta, PersonajePerfil, ProfileStore, RankedPerfil, ReaccionPerfil, SemanaPerfil } from './profile.js';
import { PARTIDAS_PAGADAS_MAX } from './profile.js';

const USUARIO = 'nombre,nivel,xp,monedas,monedas_2v2,dinero,regalo_tienda_dia,onboarding_listo,mascotas_desbloqueadas';
const EQUIPO = 'personaje_id,estilo_pelota_id,habilidad_1,habilidad_2,ulti_id,efecto_carga_id,especial_id,defensivo_id,color_id,estilo_zona_id,marco_id,marco_2v2_id,mascota_id,reacciones_base_de';
const PERSONAJE = 'personaje_id,puntos_maestria,zona_fuerza,zona_velocidad,zona_precision,zona_agilidad,zona_resistencia';
// (10-12-2026, usuario, cambio 814) la LIGA 1v1 y 2v2
const LIGA = 'liga_id,mejor_liga_id,liga_vista_id,semana,semana_partidas,semana_neto,semana_victorias,semana_derrotas,semana_neto_en,total_victorias,total_derrotas,racha,mejor_racha,semana_racha,semana_mejor_racha';
const RANKED = `${LIGA},desbloqueado,mes,temporada_cerrada`;
const SEMANA = 'modo,semana,liga_id,partidas,victorias,neto,posicion,sube_a,elegible,premio_monedas,premio_dinero,premio_rayos,premio_etiqueta,cobrado_en';
const PENDIENTE = 'partida_id,modo,liga_id,apuesta,entrada,premio,riesgo,empezada_en';
// (cambio 821) el PASE y LO GANADO
const GANANCIA = 'origen,monedas,monedas_2v2,dinero,rayos,items,cobros';
const GANANCIA_COLS = ['monedas', 'monedas_2v2', 'dinero', 'rayos', 'items', 'cobros'] as const;
// (cambio 822) ruleta, cofre, premio diario y premios de maestría
const GIRO = 'indice,extra,partida_id,sector_id,nivel_ruleta,toques,premio_tipo,premio_cantidad,premio_item_id,premio_base_cantidad,premio_nombre,cobrado,duplicado_anuncio,presentado,semilla';
const PREMIO_GIRO = ['sector_id', 'premio_tipo', 'premio_cantidad', 'premio_item_id', 'premio_base_cantidad', 'premio_nombre', 'nivel_ruleta', 'semilla'] as const;
const LOGIN = 'semana,dias_cobrados,ultimo_cobro,anuncio_dia';
// (cambio 824) estadísticas por modo
const ESTADISTICA = 'modo,jugadas,ganadas,perdidas,abandonos,games_ganados,games_perdidos,ultima_partida';
const ESTADISTICA_COLS = ['jugadas', 'ganadas', 'perdidas', 'abandonos', 'games_ganados', 'games_perdidos'] as const;
const maxDay = (a: string | null | undefined, b: string | null | undefined) => (!a ? b ?? null : !b ? a : a > b ? a : b);
const giroKey = (g: Pick<GiroPerfil, 'extra' | 'indice'>) => `${g.extra}/${g.indice}`;
/** un giro que ya estaba guardado + el que llega: lo cobrado no se descobra y un premio ya girado no cambia de sector */
function mergeGiro(o: GiroPerfil | undefined, n: GiroPerfil): GiroPerfil {
  if (!o) return n;
  const keepPrize = o.premio_tipo !== null && (n.premio_tipo === null || n.sector_id !== o.sector_id);
  const m: GiroPerfil = { ...n };
  if (keepPrize) for (const k of PREMIO_GIRO) (m as unknown as Record<string, unknown>)[k] = o[k];
  m.toques = Math.max(o.toques, n.toques);
  m.cobrado = (o.cobrado || n.cobrado) && m.premio_tipo !== null;
  m.duplicado_anuncio = o.duplicado_anuncio || n.duplicado_anuncio;
  m.presentado = o.presentado || n.presentado;
  m.partida_id = n.partida_id ?? o.partida_id;
  return m;
}
/** (cambio 851) ¿cambió alguna de estas partes respecto del perfil anterior? Sin anterior: todo cambió (se escribe todo) */
type Diff = (...keys: (keyof Perfil)[]) => boolean;
const ALL_CHANGED: Diff = () => true;
function changedOf(p: Perfil, prev?: Perfil): Diff {
  if (!prev) return ALL_CHANGED;
  return (...keys) => keys.some((k) => JSON.stringify(p[k] ?? null) !== JSON.stringify(prev[k] ?? null));
}
/** origen de los ítems que llegan al sincronizar el inventario entero desde la app (cuando el servidor haga cada compra, el suyo) */
const ORIGEN_SYNC = 'inicio';

type Row = Record<string, unknown>;

export class SupabaseProfileStore implements ProfileStore {
  constructor(private readonly db: SupabaseDb) {}

  async loadCatalog(): Promise<Catalog> {
    const ids = async (table: string, col = 'id') => new Set((await this.db.select<Row>(table, `select=${col}`)).map((r) => String(r[col])));
    const refs = async (table: string, extra = '') => {
      const rows = await this.db.select<Row>(table, `select=id,item_id,por_defecto${extra}`);
      return new Map<string, CatalogRef>(rows.map((r) => [String(r.id), {
        item: typeof r.item_id === 'string' ? r.item_id : null,
        porDefecto: r.por_defecto === true,
        ...(extra ? { mascota: typeof r.mascota_id === 'string' ? r.mascota_id : null } : {}),
      }]));
    };
    const niveles = await this.db.select<{ nivel: number }>('niveles', 'select=nivel&order=nivel.desc&limit=1');
    return {
      items: await ids('items'),
      maxNivel: Number(niveles[0]?.nivel) || 1,
      personajes: await ids('personajes'),
      mascotas: await ids('mascotas'),
      marcos: await ids('marcos_perfil'),
      especiales: await refs('especiales'),
      defensivos: await refs('defensivos', ',mascota_id'),
      ultis: await refs('ultis'),
      efectosCarga: await refs('efectos_carga'),
      estilosPelota: await refs('estilos_pelota'),
      colores: await refs('colores_personaje'),
      estilosZona: await refs('estilos_zona'),
      ligas: await ids('ligas'),
      pase: await this.paseCatalog(),
      ruletaSectores: await ids('ruleta_premios'),
      tiposTienda: await ids('tienda_rotacion', 'tipo'),
      maestriaNiveles: new Set((await this.db.select<{ nivel: number }>('maestria_premios', 'select=nivel')).map((r) => Number(r.nivel))),
    };
  }

  /** (cambio 821) premios del Pase por temporada (`nivel/linea`) */
  private async paseCatalog() {
    const out = new Map<string, Set<string>>();
    for (const t of await this.db.select<{ id: string }>('pase_temporadas', 'select=id')) out.set(String(t.id), new Set());
    for (const r of await this.db.select<{ temporada_id: string; nivel: number; linea: string }>('pase_recompensas', 'select=temporada_id,nivel,linea')) {
      out.get(String(r.temporada_id))?.add(`${r.nivel}/${r.linea}`);
    }
    return out;
  }

  async read(usuarioId: string): Promise<PerfilRespuesta | null> {
    const id = eq('usuario_id', usuarioId);
    // (cambio 851, usuario: la ruleta tardaba >2 s) TODO en un solo viaje en paralelo: antes el usuario iba primero y la temporada activa
    // del pase al final (3 viajes seguidos a Supabase)
    const [[u], [activa], items, [equipo], reacciones, personajes, [zona], tutorial, [ranked], [liga2], semanas, pendientes, pases, cobrados, ganancias, [ruleta], giros, [cofre], [login], maestria, defEvo, cambios, estadisticas, pagadas] = await Promise.all([
      this.db.select<Row>('usuarios', `select=${USUARIO}&${eq('id', usuarioId)}`),
      this.db.select<{ id: string }>('pase_temporadas', 'select=id&activa=is.true&limit=1'),
      this.db.select<{ item_id: string }>('usuarios_items', `select=item_id&${id}&order=obtenido_en`),
      this.db.select<EquipamientoPerfil>('usuarios_equipamiento', `select=${EQUIPO}&${id}`),
      this.db.select<ReaccionPerfil>('usuarios_reacciones', `select=personaje_id,posicion,reaccion_id&${id}&order=personaje_id,posicion`),
      this.db.select<PersonajePerfil>('usuarios_personajes', `select=${PERSONAJE}&${id}`),
      this.db.select<{ rayos: number }>('usuarios_zona', `select=rayos&${id}`),
      this.db.select<{ aviso_id: string }>('usuarios_tutorial', `select=aviso_id&${id}`),
      this.db.select<RankedPerfil>('usuarios_ranked', `select=${RANKED}&${id}`),
      this.db.select<LigaPerfil>('usuarios_liga_2v2', `select=${LIGA}&${id}`),
      this.db.select<SemanaPerfil & { cobrado_en?: string | null }>('ranking_semanal', `select=${SEMANA}&${id}&order=semana`),
      this.db.select<PendientePerfil>('partidas_pendientes', `select=${PENDIENTE}&${id}`),
      this.db.select<Omit<PasePerfil, 'recompensas'>>('usuarios_pase', `select=temporada_id,xp,premium,bonus_cobrado&${id}`),
      this.db.select<{ temporada_id: string; nivel: number; linea: 'gratis' | 'premium' }>('usuarios_pase_recompensas', `select=temporada_id,nivel,linea&${id}&order=nivel`),
      this.db.select<GananciaPerfil>('usuarios_ganancias', `select=${GANANCIA}&${id}`),
      this.db.select<{ ciclo: string | null; victorias: number; semana: string | null; semana_dinero: number | null }>('usuarios_ruleta', `select=ciclo,victorias,semana,semana_dinero&${id}`),
      this.db.select<GiroPerfil>('usuarios_ruleta_giros', `select=${GIRO}&${id}&order=extra,indice`),
      this.db.select<CofrePerfil>('usuarios_cofre', `select=cofre_nivel,listo_en&${id}`),
      this.db.select<LoginPerfil>('usuarios_login_diario', `select=${LOGIN}&${id}`),
      this.db.select<{ personaje_id: string; nivel: number; cobrado_en: string | null; duplicado_anuncio: boolean }>('usuarios_maestria_premios', `select=personaje_id,nivel,cobrado_en,duplicado_anuncio&${id}&order=personaje_id,nivel`),
      this.db.select<{ defensivo_id: string; usos: number; nivel_cobrado: number; activa: boolean }>('usuarios_defensivo_evolucion', `select=defensivo_id,usos,nivel_cobrado,activa&${id}&order=defensivo_id`),
      this.db.select<{ semana: string; tipo: string }>('usuarios_tienda_cambios', `select=semana,tipo&${id}&order=semana.desc`),
      this.db.select<EstadisticaPerfil>('usuarios_estadisticas', `select=${ESTADISTICA}&${id}&order=modo`),
      this.db.select<{ partida_id: string; pagada_en: string }>('usuarios_partidas_pagadas', `select=partida_id,pagada_en&${id}&order=pagada_en`),
    ]);
    if (!u) return null;
    const semanaCambios = cambios[0]?.semana;
    // el pase de la temporada activa (o, si no hay activa guardada, el último que tenga)
    const pase = pases.find((x) => x.temporada_id === activa?.id) ?? pases[pases.length - 1];
    return {
      perfil: {
        nombre: String(u.nombre ?? ''),
        nivel: Number(u.nivel) || 1,
        xp: Number(u.xp) || 0,
        monedas: Number(u.monedas) || 0,
        monedas_2v2: Number(u.monedas_2v2) || 0,
        dinero: Number(u.dinero) || 0,
        regalo_tienda_dia: typeof u.regalo_tienda_dia === 'string' ? u.regalo_tienda_dia : null,
        onboarding_listo: u.onboarding_listo === true,
        mascotas_desbloqueadas: u.mascotas_desbloqueadas === true,
        items: items.map((r) => r.item_id),
        equipamiento: equipo ?? null,
        reacciones,
        personajes,
        rayos: Number(zona?.rayos) || 0,
        tutorial: tutorial.map((r) => r.aviso_id),
        ranked: ranked ?? null,
        liga_2v2: liga2 ?? null,
        ranking_semanal: semanas.map(({ cobrado_en, ...w }) => ({ ...w, cobrado: !!cobrado_en })),
        partidas_pendientes: pendientes,
        pase: pase
          ? { ...pase, recompensas: cobrados.filter((c) => c.temporada_id === pase.temporada_id).map(({ nivel, linea }) => ({ nivel, linea })) }
          : null,
        ganancias,
        ruleta: ruleta ? { ciclo: ruleta.ciclo, victorias: Number(ruleta.victorias) || 0, giros, semana: ruleta.semana ?? null, semana_dinero: ruleta.semana_dinero ?? null } : null,
        cofre: cofre ? { cofre_nivel: Number(cofre.cofre_nivel), listo_en: new Date(cofre.listo_en).toISOString() } : null,
        login_diario: login ? { ...login, dias_cobrados: [...(login.dias_cobrados ?? [])] } : null,
        estadisticas: estadisticas.map((e) => ({ ...e, ultima_partida: e.ultima_partida ? new Date(e.ultima_partida).toISOString() : null })),
        partidas_pagadas: pagadas.map((x) => ({ partida_id: x.partida_id, pagada_en: new Date(x.pagada_en).toISOString() })),
        tienda_cambios: semanaCambios ? { semana: semanaCambios, tipos: cambios.filter((c) => c.semana === semanaCambios).map((c) => c.tipo) } : null,
        defensivo_evolucion: defEvo.map((d) => ({ defensivo_id: d.defensivo_id, usos: Number(d.usos), nivel_cobrado: Number(d.nivel_cobrado), activa: d.activa === true })),
        maestria_premios: maestria.map((m) => ({ personaje_id: m.personaje_id, nivel: Number(m.nivel), cobrado: !!m.cobrado_en, duplicado_anuncio: m.duplicado_anuncio === true })),
      },
      nuevo: !equipo,
    };
  }

  /**
   * (cambio 851, usuario: "fluidez total; que el servidor no se sobrecargue de consultas") `prev` = el perfil que se acaba de LEER en la misma
   * operación (cola de la cuenta): solo se escriben las partes que cambiaron, y cada tabla en paralelo (antes, todas una tras otra: ~2 s).
   * Sin `prev` (el perfil que sube la app), se escribe todo como siempre.
   */
  async write(usuarioId: string, p: Perfil, prev?: Perfil): Promise<void> {
    const id = eq('usuario_id', usuarioId);
    const diff = changedOf(p, prev);
    const { nombre, nivel, xp, monedas, monedas_2v2, dinero, regalo_tienda_dia, onboarding_listo, mascotas_desbloqueadas } = p;
    const tasks: Promise<unknown>[] = [];
    if (diff('nombre', 'nivel', 'xp', 'monedas', 'monedas_2v2', 'dinero', 'regalo_tienda_dia', 'onboarding_listo', 'mascotas_desbloqueadas')) {
      tasks.push(this.db.update('usuarios', eq('id', usuarioId), { nombre, nivel, xp, monedas, monedas_2v2, dinero, regalo_tienda_dia, onboarding_listo, mascotas_desbloqueadas }, 'id'));
    }
    // ítems: agrega los nuevos y quita los que ya no están
    if (diff('items')) tasks.push(this.syncSet('usuarios_items', 'item_id', usuarioId, p.items, (item_id) => ({ usuario_id: usuarioId, item_id, origen: ORIGEN_SYNC })));
    if (p.equipamiento && diff('equipamiento')) tasks.push(this.db.upsert('usuarios_equipamiento', { usuario_id: usuarioId, ...p.equipamiento }, 'usuario_id', 'usuario_id'));
    // reacciones: pocas filas; se reemplazan enteras
    if (diff('reacciones')) {
      tasks.push((async () => {
        await this.db.remove('usuarios_reacciones', id);
        if (p.reacciones.length) await this.db.insert('usuarios_reacciones', p.reacciones.map((r) => ({ usuario_id: usuarioId, ...r })), 'usuario_id');
      })());
    }
    // por personaje: actualiza los que vienen y quita los que ya no están
    if (diff('personajes')) {
      tasks.push((async () => {
        const keep = new Set(p.personajes.map((r) => r.personaje_id));
        const old = (await this.db.select<{ personaje_id: string }>('usuarios_personajes', `select=personaje_id&${id}`)).map((r) => r.personaje_id).filter((pj) => !keep.has(pj));
        if (p.personajes.length) await this.db.upsert('usuarios_personajes', p.personajes.map((r) => ({ usuario_id: usuarioId, ...r })), 'usuario_id,personaje_id', 'usuario_id');
        if (old.length) await this.db.remove('usuarios_personajes', `${id}&${inList('personaje_id', old)}`);
      })());
    }
    if (diff('rayos')) tasks.push(this.db.upsert('usuarios_zona', { usuario_id: usuarioId, rayos: p.rayos }, 'usuario_id', 'usuario_id'));
    if (diff('tutorial')) tasks.push(this.syncSet('usuarios_tutorial', 'aviso_id', usuarioId, p.tutorial, (aviso_id) => ({ usuario_id: usuarioId, aviso_id })));
    tasks.push(this.writeLigas(usuarioId, p, diff), this.writePaseGanancias(usuarioId, p, diff), this.writeDiarios(usuarioId, p, diff));
    await Promise.all(tasks);
  }

  /**
   * (cambio 822) RULETA, COFRE, PREMIO DIARIO y PREMIOS DE MAESTRÍA. Para que reinstalar o un teléfono viejo NO devuelva premios ya
   * cobrados: un ciclo / semana más viejo que el guardado se ignora; en el mismo ciclo / semana lo cobrado se une (nunca se descobra)
   * y un giro ya girado conserva su premio; un premio de maestría cobrado sigue cobrado. Sin el campo (o null) no se borra nada,
   * salvo el cofre (null = ya se abrió).
   */
  private async writeDiarios(usuarioId: string, p: Perfil, diff: Diff = ALL_CHANGED) {
    const id = eq('usuario_id', usuarioId);
    if (p.ruleta && diff('ruleta')) {
      const q = p.ruleta;
      const [old] = await this.db.select<{ ciclo: string | null; victorias: number }>('usuarios_ruleta', `select=ciclo,victorias&${id}`);
      const stale = !!(old?.ciclo && q.ciclo && q.ciclo < old.ciclo) || (!!old?.ciclo && !q.ciclo);
      if (!stale) {
        const same = !!old && old.ciclo === q.ciclo;
        const before = new Map((old ? await this.db.select<GiroPerfil>('usuarios_ruleta_giros', `select=${GIRO}&${id}`) : []).map((g) => [giroKey(g), g]));
        const merged = new Map<string, GiroPerfil>();
        // del mismo ciclo se conservan los giros del día ya guardados aunque no vengan
        if (same) for (const [k, g] of before) if (!g.extra) merged.set(k, g);
        for (const g of q.giros) merged.set(giroKey(g), mergeGiro(g.extra || same ? before.get(giroKey(g)) : undefined, g));
        const victorias = same ? Math.max(Number(old.victorias) || 0, q.victorias) : q.victorias;
        await this.db.upsert('usuarios_ruleta', { usuario_id: usuarioId, ciclo: q.ciclo, victorias, semana: q.semana ?? null, semana_dinero: q.semana === null || q.semana === undefined ? null : q.semana_dinero ?? null }, 'usuario_id', 'usuario_id');
        await this.db.remove('usuarios_ruleta_giros', id);
        const rows = [...merged.values()].map((g) => ({ usuario_id: usuarioId, ciclo: q.ciclo ?? new Date().toISOString().slice(0, 10), ...g }));
        if (rows.length) await this.db.insert('usuarios_ruleta_giros', rows, 'usuario_id');
      }
    }
    if (p.cofre !== undefined && diff('cofre')) {
      if (p.cofre) await this.db.upsert('usuarios_cofre', { usuario_id: usuarioId, ...p.cofre }, 'usuario_id', 'usuario_id');
      else await this.db.remove('usuarios_cofre', id);
    }
    if (p.login_diario && diff('login_diario')) {
      const q = p.login_diario;
      const [old] = await this.db.select<LoginPerfil>('usuarios_login_diario', `select=${LOGIN}&${id}`);
      const stale = !!(old?.semana && q.semana && q.semana < old.semana) || (!!old?.semana && !q.semana);
      if (!stale) {
        const same = !!old && old.semana === q.semana;
        const dias = same ? [...new Set([...(old.dias_cobrados ?? []), ...q.dias_cobrados])].sort((a, b) => a - b) : q.dias_cobrados;
        await this.db.upsert('usuarios_login_diario', {
          usuario_id: usuarioId, semana: q.semana, dias_cobrados: dias,
          ultimo_cobro: maxDay(old?.ultimo_cobro, q.ultimo_cobro), anuncio_dia: maxDay(old?.anuncio_dia, q.anuncio_dia),
        }, 'usuario_id', 'usuario_id');
      }
    }
    // (cambio 823) CAMBIO de ofertas: una semana más vieja se ignora; en la misma se suman las categorías; las semanas viejas se borran
    if (p.tienda_cambios && diff('tienda_cambios')) {
      const q = p.tienda_cambios;
      const old = await this.db.select<{ semana: string; tipo: string }>('usuarios_tienda_cambios', `select=semana,tipo&${id}`);
      const last = old.reduce<string | null>((m, r) => maxDay(m, r.semana), null);
      if (!last || q.semana >= last) {
        const have = new Set(old.filter((r) => r.semana === q.semana).map((r) => r.tipo));
        const add = q.tipos.filter((t) => !have.has(t));
        if (add.length) await this.db.insert('usuarios_tienda_cambios', add.map((tipo) => ({ usuario_id: usuarioId, semana: q.semana, tipo })), 'usuario_id');
        if (old.some((r) => r.semana < q.semana)) await this.db.remove('usuarios_tienda_cambios', `${id}&semana=lt.${q.semana}`);
      }
    }
    // (cambio 824) ESTADÍSTICAS contra bots (las online no llegan de la app): el mayor de cada contador, nunca bajan
    if (p.estadisticas?.length && diff('estadisticas')) {
      const before = new Map((await this.db.select<EstadisticaPerfil>('usuarios_estadisticas', `select=${ESTADISTICA}&${id}`)).map((e) => [e.modo, e]));
      const rows = p.estadisticas.flatMap((e) => {
        const b = before.get(e.modo);
        const m: Record<string, unknown> = { usuario_id: usuarioId, modo: e.modo };
        for (const k of ESTADISTICA_COLS) m[k] = Math.max(e[k], Number(b?.[k]) || 0);
        const last = [e.ultima_partida, b?.ultima_partida ? new Date(b.ultima_partida).toISOString() : null].filter((x): x is string => !!x).sort().pop() ?? null;
        m.ultima_partida = last;
        const changed = !b || ESTADISTICA_COLS.some((k) => m[k] !== Number(b[k]));
        return changed ? [m] : [];
      });
      if (rows.length) await this.db.upsert('usuarios_estadisticas', rows, 'usuario_id,modo', 'usuario_id');
    }
    // (cambio 835) PARTIDOS PAGADOS: solo se agregan (la app no puede borrar uno para cobrarlo otra vez); quedan los últimos 30
    if (p.partidas_pagadas?.length && diff('partidas_pagadas')) {
      const have = await this.db.select<{ partida_id: string; pagada_en: string }>('usuarios_partidas_pagadas', `select=partida_id,pagada_en&${id}`);
      const known = new Set(have.map((x) => x.partida_id));
      const add = p.partidas_pagadas.filter((x) => !known.has(x.partida_id));
      if (add.length) await this.db.insert('usuarios_partidas_pagadas', add.map((x) => ({ usuario_id: usuarioId, ...x })), 'usuario_id');
      const all = [...have.map((x) => ({ partida_id: x.partida_id, t: Date.parse(x.pagada_en) })), ...add.map((x) => ({ partida_id: x.partida_id, t: Date.parse(x.pagada_en) }))].sort((a, b) => a.t - b.t);
      const old = all.slice(0, Math.max(0, all.length - PARTIDAS_PAGADAS_MAX)).map((x) => x.partida_id);
      if (old.length) await this.db.remove('usuarios_partidas_pagadas', `${id}&${inList('partida_id', old)}`);
    }
    // (15-12-2026) EVOLUCIÓN DEL DEFENSIVO: usos y niveles cobrados solo suben (el servidor los cuenta); activa la pone quien la activa
    if (p.defensivo_evolucion?.length && diff('defensivo_evolucion')) {
      const before = new Map((await this.db.select<{ defensivo_id: string; usos: number; nivel_cobrado: number; activa: boolean }>('usuarios_defensivo_evolucion', `select=defensivo_id,usos,nivel_cobrado,activa&${id}`)).map((r) => [r.defensivo_id, r]));
      const rows = p.defensivo_evolucion.flatMap((d: DefensivoEvolucionPerfil) => {
        const o = before.get(d.defensivo_id);
        const usos = Math.max(o ? Number(o.usos) : 0, d.usos);
        const nivel_cobrado = Math.max(o ? Number(o.nivel_cobrado) : 0, d.nivel_cobrado);
        const activa = nivel_cobrado >= 5 && d.activa;
        if (o && Number(o.usos) === usos && Number(o.nivel_cobrado) === nivel_cobrado && o.activa === activa) return [];
        return [{ usuario_id: usuarioId, defensivo_id: d.defensivo_id, usos, nivel_cobrado, activa }];
      });
      if (rows.length) await this.db.upsert('usuarios_defensivo_evolucion', rows, 'usuario_id,defensivo_id', 'usuario_id');
    }
    if (p.maestria_premios?.length && diff('maestria_premios')) {
      const before = new Map((await this.db.select<{ personaje_id: string; nivel: number; cobrado_en: string | null; duplicado_anuncio: boolean }>('usuarios_maestria_premios', `select=personaje_id,nivel,cobrado_en,duplicado_anuncio&${id}`))
        .map((r) => [`${r.personaje_id}/${r.nivel}`, r]));
      const now = new Date().toISOString();
      const rows = p.maestria_premios.flatMap((m: MaestriaPremioPerfil) => {
        const o = before.get(`${m.personaje_id}/${m.nivel}`);
        const cobrado_en = o?.cobrado_en ?? (m.cobrado ? now : null);
        const duplicado_anuncio = (o?.duplicado_anuncio ?? false) || m.duplicado_anuncio;
        if (o && o.cobrado_en === cobrado_en && o.duplicado_anuncio === duplicado_anuncio) return [];
        return [{ usuario_id: usuarioId, personaje_id: m.personaje_id, nivel: m.nivel, cobrado_en, duplicado_anuncio }];
      });
      if (rows.length) await this.db.upsert('usuarios_maestria_premios', rows, 'usuario_id,personaje_id,nivel', 'usuario_id');
    }
  }

  /** (cambio 821) el PASE (los niveles cobrados solo se agregan: un premio cobrado no vuelve a quedar por cobrar) y LO GANADO (el mayor) */
  private async writePaseGanancias(usuarioId: string, p: Perfil, diff: Diff = ALL_CHANGED) {
    const id = eq('usuario_id', usuarioId);
    if (p.pase && diff('pase')) {
      const { recompensas, ...pase } = p.pase;
      await this.db.upsert('usuarios_pase', { usuario_id: usuarioId, ...pase }, 'usuario_id,temporada_id', 'usuario_id');
      const have = new Set((await this.db.select<{ nivel: number; linea: string }>('usuarios_pase_recompensas', `select=nivel,linea&${id}&${eq('temporada_id', pase.temporada_id)}`))
        .map((r) => `${r.nivel}/${r.linea}`));
      const add = recompensas.filter((r) => !have.has(`${r.nivel}/${r.linea}`));
      if (add.length) await this.db.insert('usuarios_pase_recompensas', add.map((r) => ({ usuario_id: usuarioId, temporada_id: pase.temporada_id, ...r })), 'usuario_id');
    }
    if (p.ganancias?.length && diff('ganancias')) {
      const before = new Map((await this.db.select<GananciaPerfil>('usuarios_ganancias', `select=${GANANCIA}&${id}`)).map((g) => [g.origen, g]));
      const now = new Date().toISOString();
      const rows = p.ganancias.flatMap((g) => {
        const b = before.get(g.origen);
        const m = { ...g };
        for (const k of GANANCIA_COLS) m[k] = Math.max(g[k], Number(b?.[k]) || 0);
        const changed = !b || GANANCIA_COLS.some((k) => m[k] !== Number(b[k]));
        return changed ? [{ usuario_id: usuarioId, ...m, actualizado_en: now }] : [];
      });
      if (rows.length) await this.db.upsert('usuarios_ganancias', rows, 'usuario_id,origen', 'usuario_id');
    }
  }

  /** (cambio 814) la LIGA 1v1 y 2v2: cada parte solo si vino en el perfil (una app sin ellas no la borra) */
  private async writeLigas(usuarioId: string, p: Perfil, diff: Diff = ALL_CHANGED) {
    const id = eq('usuario_id', usuarioId);
    if (p.ranked && diff('ranked')) await this.db.upsert('usuarios_ranked', { usuario_id: usuarioId, ...p.ranked }, 'usuario_id', 'usuario_id');
    if (p.liga_2v2 && diff('liga_2v2')) await this.db.upsert('usuarios_liga_2v2', { usuario_id: usuarioId, ...p.liga_2v2 }, 'usuario_id', 'usuario_id');
    if (p.ranking_semanal && diff('ranking_semanal')) {
      // pocas filas: se reemplazan enteras; una semana ya cobrada conserva cuándo se cobró
      const before = new Map((await this.db.select<{ modo: string; semana: string; cobrado_en: string | null }>('ranking_semanal', `select=modo,semana,cobrado_en&${id}`))
        .map((r) => [`${r.modo}/${r.semana}`, r.cobrado_en]));
      const now = new Date().toISOString();
      await this.db.remove('ranking_semanal', id);
      if (p.ranking_semanal.length) {
        await this.db.insert('ranking_semanal', p.ranking_semanal.map(({ cobrado, ...w }) => ({
          usuario_id: usuarioId, ...w, cobrado_en: cobrado ? before.get(`${w.modo}/${w.semana}`) ?? now : null,
        })), 'usuario_id');
      }
    }
    if (p.partidas_pendientes && diff('partidas_pendientes')) {
      await this.db.remove('partidas_pendientes', id);
      if (p.partidas_pendientes.length) await this.db.insert('partidas_pendientes', p.partidas_pendientes.map((x) => ({ usuario_id: usuarioId, ...x })), 'usuario_id');
    }
  }

  /** deja en `table` exactamente los valores `want` de la columna `col` para la cuenta (agrega y quita lo justo) */
  private async syncSet(table: string, col: string, usuarioId: string, want: readonly string[], row: (v: string) => object) {
    const id = eq('usuario_id', usuarioId);
    const have = new Set((await this.db.select<Row>(table, `select=${col}&${id}`)).map((r) => String(r[col])));
    const wanted = new Set(want);
    const add = want.filter((v) => !have.has(v));
    const del = [...have].filter((v) => !wanted.has(v));
    if (add.length) await this.db.insert(table, add.map(row), 'usuario_id');
    if (del.length) await this.db.remove(table, `${id}&${inList(col, del)}`);
  }
}
