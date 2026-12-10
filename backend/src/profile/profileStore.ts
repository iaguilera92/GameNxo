/**
 * (10-12-2026, usuario) el PERFIL en Supabase (tablas de RacketsFuryBD.sql; ver src/profile/profile.ts). Siempre filtra por la cuenta
 * de la sesión: ninguna consulta lee ni escribe otra cuenta.
 *
 * Al guardar no hay una transacción (la API REST no las tiene): se escribe tabla por tabla, solo lo que cambió. Si algo falla a medias,
 * la app vuelve a mandar el perfil entero y queda igual (cada paso reemplaza, no suma).
 */
import { eq, inList, type SupabaseDb } from '../db/supabase.js';
import type { Catalog, CatalogRef, EquipamientoPerfil, LigaPerfil, PendientePerfil, Perfil, PerfilRespuesta, PersonajePerfil, ProfileStore, RankedPerfil, ReaccionPerfil, SemanaPerfil } from './profile.js';

const USUARIO = 'nombre,nivel,xp,monedas,monedas_2v2,dinero,regalo_tienda_dia,onboarding_listo,mascotas_desbloqueadas';
const EQUIPO = 'personaje_id,estilo_pelota_id,habilidad_1,habilidad_2,ulti_id,efecto_carga_id,especial_id,defensivo_id,color_id,estilo_zona_id,marco_id,marco_2v2_id,mascota_id,reacciones_base_de';
const PERSONAJE = 'personaje_id,puntos_maestria,zona_fuerza,zona_velocidad,zona_precision,zona_agilidad,zona_resistencia';
// (10-12-2026, usuario, cambio 814) la LIGA 1v1 y 2v2
const LIGA = 'liga_id,mejor_liga_id,liga_vista_id,semana,semana_partidas,semana_neto,semana_victorias,semana_derrotas,semana_neto_en,total_victorias,total_derrotas,racha,mejor_racha,semana_racha,semana_mejor_racha';
const RANKED = `${LIGA},desbloqueado,mes,temporada_cerrada`;
const SEMANA = 'modo,semana,liga_id,partidas,victorias,neto,posicion,sube_a,elegible,premio_monedas,premio_dinero,premio_rayos,premio_etiqueta,cobrado_en';
const PENDIENTE = 'partida_id,modo,liga_id,apuesta,entrada,premio,riesgo,empezada_en';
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
    };
  }

  async read(usuarioId: string): Promise<PerfilRespuesta | null> {
    const id = eq('usuario_id', usuarioId);
    const [u] = await this.db.select<Row>('usuarios', `select=${USUARIO}&${eq('id', usuarioId)}`);
    if (!u) return null;
    const [items, [equipo], reacciones, personajes, [zona], tutorial, [ranked], [liga2], semanas, pendientes] = await Promise.all([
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
    ]);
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
      },
      nuevo: !equipo,
    };
  }

  async write(usuarioId: string, p: Perfil): Promise<void> {
    const id = eq('usuario_id', usuarioId);
    const { nombre, nivel, xp, monedas, monedas_2v2, dinero, regalo_tienda_dia, onboarding_listo, mascotas_desbloqueadas } = p;
    await this.db.update('usuarios', eq('id', usuarioId), { nombre, nivel, xp, monedas, monedas_2v2, dinero, regalo_tienda_dia, onboarding_listo, mascotas_desbloqueadas }, 'id');
    // ítems: agrega los nuevos y quita los que ya no están
    await this.syncSet('usuarios_items', 'item_id', usuarioId, p.items, (item_id) => ({ usuario_id: usuarioId, item_id, origen: ORIGEN_SYNC }));
    if (p.equipamiento) await this.db.upsert('usuarios_equipamiento', { usuario_id: usuarioId, ...p.equipamiento }, 'usuario_id', 'usuario_id');
    // reacciones: pocas filas; se reemplazan enteras
    await this.db.remove('usuarios_reacciones', id);
    if (p.reacciones.length) await this.db.insert('usuarios_reacciones', p.reacciones.map((r) => ({ usuario_id: usuarioId, ...r })), 'usuario_id');
    // por personaje: actualiza los que vienen y quita los que ya no están
    const keep = new Set(p.personajes.map((r) => r.personaje_id));
    const old = (await this.db.select<{ personaje_id: string }>('usuarios_personajes', `select=personaje_id&${id}`)).map((r) => r.personaje_id).filter((pj) => !keep.has(pj));
    if (p.personajes.length) await this.db.upsert('usuarios_personajes', p.personajes.map((r) => ({ usuario_id: usuarioId, ...r })), 'usuario_id,personaje_id', 'usuario_id');
    if (old.length) await this.db.remove('usuarios_personajes', `${id}&${inList('personaje_id', old)}`);
    await this.db.upsert('usuarios_zona', { usuario_id: usuarioId, rayos: p.rayos }, 'usuario_id', 'usuario_id');
    await this.syncSet('usuarios_tutorial', 'aviso_id', usuarioId, p.tutorial, (aviso_id) => ({ usuario_id: usuarioId, aviso_id }));
    await this.writeLigas(usuarioId, p);
  }

  /** (cambio 814) la LIGA 1v1 y 2v2: cada parte solo si vino en el perfil (una app sin ellas no la borra) */
  private async writeLigas(usuarioId: string, p: Perfil) {
    const id = eq('usuario_id', usuarioId);
    if (p.ranked) await this.db.upsert('usuarios_ranked', { usuario_id: usuarioId, ...p.ranked }, 'usuario_id', 'usuario_id');
    if (p.liga_2v2) await this.db.upsert('usuarios_liga_2v2', { usuario_id: usuarioId, ...p.liga_2v2 }, 'usuario_id', 'usuario_id');
    if (p.ranking_semanal) {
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
    if (p.partidas_pendientes) {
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
