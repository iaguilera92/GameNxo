// Pruebas del PERFIL en el servidor (src/profile/*, src/api/profileRoutes.ts y la cuenta en el socket) con una BD en memoria: no habla
// con Supabase. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import { AuthError } from '../src/auth/authService.js';
import type { AccountSummary } from '../src/auth/accountStore.js';
import { ProfileError, ProfileService, validatePerfil, type Catalog, type CatalogRef, type Perfil, type PerfilRespuesta, type ProfileStore } from '../src/profile/profile.js';
import { SupabaseProfileStore } from '../src/profile/profileStore.js';
import { profileRouter } from '../src/api/profileRoutes.js';
import { SupabaseDb, inList } from '../src/db/supabase.js';

const ref = (item: string | null, porDefecto = false, mascota?: string | null): CatalogRef => ({ item, porDefecto, ...(mascota === undefined ? {} : { mascota }) });
const CAT: Catalog = {
  items: new Set(['ability:dash', 'ability:smash', 'style:classic', 'style:red', 'skin:nxo', 'skin:mai', 'smash:fire', 'defensive:perro', 'emote:happy:nxo', 'emote:cool:nxo', 'zone:fire']),
  maxNivel: 50,
  personajes: new Set(['nxo', 'mai', 'gus']),
  mascotas: new Set(['perro', 'flaca']),
  marcos: new Set(['bronze', 'silver']),
  especiales: new Map([['default', ref('smash:default', true)], ['fire', ref('smash:fire')]]),
  defensivos: new Map([['dash', ref('defensive:dash', true, null)], ['perro', ref('defensive:perro', false, 'perro')]]),
  ultis: new Map([['default', ref('inferno:default', true)]]),
  efectosCarga: new Map([['classic', ref('charge:classic', true)]]),
  estilosPelota: new Map([['red', ref('style:red')], ['blue', ref('style:blue')]]),
  colores: new Map([['classic', ref('color:classic', true)], ['azul', ref(null)]]),
  estilosZona: new Map([['electric', ref(null, true)], ['fire', ref('zone:fire')], ['shadow', ref('zone:shadow')]]),
  ligas: new Set(['bronze', 'silver', 'gold']),
  ruletaSectores: new Set(['d1', 'c50', 'cos1']),
  maestriaNiveles: new Set([1, 2, 3]),
  tiposTienda: new Set(['skin', 'charge', 'zone']),
  pase: new Map([['S1', new Set(['0/gratis', '0/premium', '1/gratis', '1/premium', '2/gratis', '2/premium'])]]),
};

const perfil = (over: Partial<Perfil> = {}): Perfil => ({
  nombre: 'Nacho',
  nivel: 12,
  xp: 40,
  monedas: 300,
  monedas_2v2: 0,
  dinero: 25,
  regalo_tienda_dia: '2026-12-10',
  onboarding_listo: true,
  mascotas_desbloqueadas: false,
  items: ['ability:dash', 'ability:smash', 'style:classic', 'skin:nxo', 'emote:happy:nxo'],
  equipamiento: {
    personaje_id: 'nxo', estilo_pelota_id: null, habilidad_1: 'dash', habilidad_2: 'smash', ulti_id: null, efecto_carga_id: null,
    especial_id: 'default', defensivo_id: null, color_id: null, estilo_zona_id: null, marco_id: null, marco_2v2_id: null, mascota_id: null,
    reacciones_base_de: null,
  },
  reacciones: [{ personaje_id: 'nxo', posicion: 0, reaccion_id: 'emote:happy:nxo' }],
  personajes: [{ personaje_id: 'nxo', puntos_maestria: 3, zona_fuerza: 2, zona_velocidad: 0, zona_precision: 0, zona_agilidad: 1, zona_resistencia: 0 }],
  rayos: 4,
  tutorial: ['guide-charge'],
  ...over,
});
const equip = (over: Partial<NonNullable<Perfil['equipamiento']>>) => ({ equipamiento: { ...perfil().equipamiento!, ...over } });
const rejects = (p: unknown, campo: string) =>
  assert.throws(() => validatePerfil(p, CAT), (e: unknown) => e instanceof ProfileError && e.campo === campo, `debía fallar en ${campo}`);

test('perfil válido: pasa y sale limpio (sin campos desconocidos)', () => {
  const out = validatePerfil({ ...perfil(), hack: 1, nombre: '  Nacho\u0007 ' }, CAT).perfil;
  assert.equal(out.nombre, 'Nacho');
  assert.ok(!('hack' in out));
  assert.deepEqual(out.items, perfil().items);
});

test('montos: enteros, nunca negativos y nivel dentro de la tabla niveles', () => {
  rejects(perfil({ monedas: -1 }), 'monedas');
  rejects(perfil({ dinero: 1.5 }), 'dinero');
  rejects({ ...perfil(), xp: '10' }, 'xp');
  rejects(perfil({ nivel: 0 }), 'nivel');
  rejects(perfil({ nivel: 51 }), 'nivel');
  rejects(perfil({ rayos: -3 }), 'rayos');
  rejects(perfil({ regalo_tienda_dia: 'ayer' }), 'regalo_tienda_dia');
});

test('ítems: solo se guardan los que existen en items (los demás se avisan) y sin repetir', () => {
  const r = validatePerfil(perfil({ items: [...perfil().items, 'skin:inventado', 'skin:nxo'] }), CAT);
  assert.deepEqual(r.perfil.items, perfil().items);
  assert.deepEqual(r.ignorados, ['skin:inventado']);
  rejects({ ...perfil(), items: 'skin:nxo' }, 'items');
  // equipar algo que se ignoró no pasa
  rejects({ ...perfil({ items: ['ability:dash', 'ability:smash', 'skin:nxo', 'style:blue'] }), ...equip({ estilo_pelota_id: 'blue' }) }, 'equipamiento.estilo_pelota_id');
});

test('equipado: existe en su tabla y, cuando se compra, lo tiene (reglas de operations.ts)', () => {
  rejects({ ...perfil(), ...equip({ personaje_id: 'mai' }) }, 'equipamiento.personaje_id'); // skin:mai no es suyo
  rejects({ ...perfil(), ...equip({ personaje_id: 'zzz' }) }, 'equipamiento.personaje_id');
  rejects({ ...perfil(), ...equip({ estilo_pelota_id: 'red' }) }, 'equipamiento.estilo_pelota_id');
  rejects({ ...perfil(), ...equip({ estilo_zona_id: 'fire' }) }, 'equipamiento.estilo_zona_id');
  rejects({ ...perfil(), ...equip({ especial_id: 'lava' }) }, 'equipamiento.especial_id');
  rejects({ ...perfil(), ...equip({ habilidad_1: 'volar' }) }, 'equipamiento.habilidad_1');
  rejects({ ...perfil(), ...equip({ marco_id: 'oro-falso' }) }, 'equipamiento.marco_id');
  // personaje sin ítem en la Tienda (gus): solo tiene que existir
  assert.equal(validatePerfil({ ...perfil(), ...equip({ personaje_id: 'gus' }) }, CAT).perfil.equipamiento?.personaje_id, 'gus');
  // la ZONA eléctrica (por defecto, sin ítem) no pide nada
  assert.equal(validatePerfil({ ...perfil(), ...equip({ estilo_zona_id: 'electric' }) }, CAT).perfil.equipamiento?.estilo_zona_id, 'electric');
});

test('mascota: solo desbloqueada; su DEFENSIVO solo con esa mascota puesta', () => {
  rejects({ ...perfil(), ...equip({ mascota_id: 'perro' }) }, 'equipamiento.mascota_id');
  const items = [...perfil().items, 'defensive:perro'];
  rejects({ ...perfil({ items, mascotas_desbloqueadas: true }), ...equip({ defensivo_id: 'perro', mascota_id: 'flaca' }) }, 'equipamiento.defensivo_id');
  const ok = validatePerfil({ ...perfil({ items, mascotas_desbloqueadas: true }), ...equip({ defensivo_id: 'perro', mascota_id: 'perro' }) }, CAT);
  assert.equal(ok.perfil.equipamiento?.mascota_id, 'perro');
});

test('reacciones: las que tiene, en casillas 0..5 sin repetir; ZONA hasta 20 por atributo', () => {
  rejects(perfil({ reacciones: [{ personaje_id: 'nxo', posicion: 0, reaccion_id: 'emote:cool:nxo' }] }), 'reacciones.reaccion_id');
  rejects(perfil({ reacciones: [{ personaje_id: 'nxo', posicion: 6, reaccion_id: 'emote:happy:nxo' }] }), 'reacciones.posicion');
  rejects(perfil({ reacciones: [0, 0].map(() => ({ personaje_id: 'nxo', posicion: 1, reaccion_id: 'emote:happy:nxo' })) }), 'reacciones.posicion');
  rejects(perfil({ personajes: [{ ...perfil().personajes[0], zona_fuerza: 21 }] }), 'personajes.zona_fuerza');
  rejects(perfil({ personajes: [perfil().personajes[0], perfil().personajes[0]] }), 'personajes.personaje_id');
});

// ------------------------------------------------------------------ (cambio 814) LIGA 1v1 y 2v2
const liga = (over: Record<string, unknown> = {}) => ({
  liga_id: 'silver', mejor_liga_id: 'silver', liga_vista_id: 'silver', semana: '2026-12-07', semana_partidas: 5, semana_neto: 120,
  semana_victorias: 3, semana_derrotas: 2, semana_neto_en: '2026-12-10T15:00:00.000Z', total_victorias: 40, total_derrotas: 30,
  racha: 2, mejor_racha: 7, semana_racha: 2, semana_mejor_racha: 3, ...over,
});
const ligas = {
  ranked: { ...liga(), desbloqueado: true, mes: '2026-12-01', temporada_cerrada: null },
  liga_2v2: liga({ liga_id: 'gold', mejor_liga_id: 'gold', liga_vista_id: 'silver' }),
  ranking_semanal: [{ modo: '1v1', semana: '2026-11-30', liga_id: 'bronze', partidas: 9, victorias: 6, neto: 300, posicion: 4, sube_a: 'silver', elegible: true,
    premio_monedas: 500, premio_dinero: 5, premio_rayos: 1, premio_etiqueta: 'TOP 10', cobrado: false }],
  partidas_pendientes: [{ partida_id: 'm-123', modo: '1v1', liga_id: 'silver', apuesta: 1, entrada: 100, premio: 190, riesgo: 1, empezada_en: '2026-12-10T15:01:00Z' }],
};

test('liga: 1v1, 2v2, semanas y partida pendiente pasan; sin ellas no viajan (no se tocan)', () => {
  const out = validatePerfil({ ...perfil(), ...ligas }, CAT).perfil;
  assert.equal(out.ranked?.liga_id, 'silver');
  assert.equal(out.liga_2v2?.liga_id, 'gold');
  assert.equal(out.ranking_semanal?.[0].sube_a, 'silver');
  assert.equal(out.partidas_pendientes?.[0].empezada_en, '2026-12-10T15:01:00.000Z');
  const none = validatePerfil(perfil(), CAT).perfil;
  assert.ok(!('ranked' in none) && !('liga_2v2' in none) && !('ranking_semanal' in none) && !('partidas_pendientes' in none));
});

test('liga: ligas que existen, sin negativos (salvo el neto), fechas válidas y sin semanas repetidas', () => {
  rejects({ ...perfil(), ...ligas, ranked: { ...ligas.ranked, liga_id: 'diamante-falso' } }, 'ranked.liga_id');
  rejects({ ...perfil(), ...ligas, liga_2v2: liga({ total_victorias: -1 }) }, 'liga_2v2.total_victorias');
  rejects({ ...perfil(), ...ligas, ranked: { ...ligas.ranked, semana: 'lunes' } }, 'ranked.semana');
  rejects({ ...perfil(), ...ligas, ranking_semanal: [ligas.ranking_semanal[0], ligas.ranking_semanal[0]] }, 'ranking_semanal.semana');
  rejects({ ...perfil(), ...ligas, partidas_pendientes: [{ ...ligas.partidas_pendientes[0], apuesta: 0 }] }, 'partidas_pendientes.apuesta');
  assert.equal(validatePerfil({ ...perfil(), ...ligas, liga_2v2: liga({ semana_neto: -50 }) }, CAT).perfil.liga_2v2?.semana_neto, -50);
});

// (cambio 821) el PASE y LO GANADO por origen
const paseYGanancias = {
  pase: { temporada_id: 'S1', xp: 250, premium: false, bonus_cobrado: false, recompensas: [{ nivel: 0, linea: 'gratis' }, { nivel: 1, linea: 'gratis' }] },
  ganancias: [{ origen: 'ruleta', monedas: 120, monedas_2v2: 0, dinero: 5, rayos: 1, items: 1, cobros: 4 }],
};

test('pase y ganancias: pasan; sin ellos no viajan (no se tocan)', () => {
  const out = validatePerfil({ ...perfil(), ...paseYGanancias }, CAT).perfil;
  assert.equal(out.pase?.recompensas.length, 2);
  assert.equal(out.ganancias?.[0].monedas, 120);
  const none = validatePerfil(perfil(), CAT).perfil;
  assert.ok(!('pase' in none) && !('ganancias' in none));
});

test('pase y ganancias: temporada y premios que existen, premium solo con el pase premium, orígenes conocidos sin repetir', () => {
  const pase = paseYGanancias.pase;
  rejects({ ...perfil(), pase: { ...pase, temporada_id: 'S9' } }, 'pase.temporada_id');
  rejects({ ...perfil(), pase: { ...pase, recompensas: [{ nivel: 7, linea: 'gratis' }] } }, 'pase.recompensas');
  rejects({ ...perfil(), pase: { ...pase, recompensas: [{ nivel: 1, linea: 'premium' }] } }, 'pase.recompensas');
  rejects({ ...perfil(), pase: { ...pase, recompensas: [pase.recompensas[0], pase.recompensas[0]] } }, 'pase.recompensas');
  rejects({ ...perfil(), ganancias: [{ ...paseYGanancias.ganancias[0], origen: 'casino' }] }, 'ganancias.origen');
  rejects({ ...perfil(), ganancias: [paseYGanancias.ganancias[0], paseYGanancias.ganancias[0]] }, 'ganancias.origen');
  rejects({ ...perfil(), ganancias: [{ ...paseYGanancias.ganancias[0], dinero: -1 }] }, 'ganancias.dinero');
  assert.equal(validatePerfil({ ...perfil(), pase: { ...pase, premium: true, recompensas: [{ nivel: 1, linea: 'premium' }] } }, CAT).perfil.pase?.premium, true);
});

// (cambio 822) ruleta, cofre, premio diario y premios de maestría
const giro = (over: Record<string, unknown> = {}) => ({
  indice: 0, extra: false, partida_id: 'm1', sector_id: 'c50', nivel_ruleta: 'normal', toques: 0, premio_tipo: 'coins', premio_cantidad: 50,
  premio_item_id: null, premio_base_cantidad: 50, premio_nombre: null, cobrado: true, duplicado_anuncio: false, presentado: true, ...over,
});
const diarios = {
  ruleta: { ciclo: '2026-12-10', victorias: 2, giros: [giro(), giro({ indice: 1, sector_id: null, premio_tipo: null, premio_cantidad: 0, premio_base_cantidad: null, cobrado: false })] },
  cofre: { cofre_nivel: 1, listo_en: '2026-12-12T10:00:00.000Z' },
  login_diario: { semana: '2026-12-07', dias_cobrados: [0, 3], ultimo_cobro: '2026-12-10', anuncio_dia: null },
  maestria_premios: [{ personaje_id: 'nxo', nivel: 1, cobrado: true, duplicado_anuncio: false }, { personaje_id: 'nxo', nivel: 2, cobrado: false, duplicado_anuncio: false }],
};

test('ruleta, cofre, premio diario y maestría: pasan; sin ellos no viajan (no se tocan)', () => {
  const out = validatePerfil({ ...perfil(), ...diarios }, CAT).perfil;
  assert.equal(out.ruleta?.giros.length, 2);
  assert.equal(out.cofre?.cofre_nivel, 1);
  assert.deepEqual(out.login_diario?.dias_cobrados, [0, 3]);
  assert.equal(out.maestria_premios?.length, 2);
  const none = validatePerfil(perfil(), CAT).perfil;
  assert.ok(!('ruleta' in none) && !('cofre' in none) && !('login_diario' in none) && !('maestria_premios' in none));
});

test('ruleta: máximo 5 por día, sectores e ítems que existen; premio diario: días 0..6 sin repetir; maestría: niveles que existen', () => {
  const r = diarios.ruleta;
  rejects({ ...perfil(), ruleta: { ...r, giros: [giro({ indice: 5 })] } }, 'ruleta.giros.indice');
  rejects({ ...perfil(), ruleta: { ...r, giros: [giro(), giro()] } }, 'ruleta.giros.indice');
  rejects({ ...perfil(), ruleta: { ...r, giros: [giro({ sector_id: 'trampa' })] } }, 'ruleta.giros.sector_id');
  rejects({ ...perfil(), ruleta: { ...r, giros: [giro({ premio_tipo: 'item', premio_item_id: 'skin:falsa' })] } }, 'ruleta.giros.premio_item_id');
  rejects({ ...perfil(), ruleta: { ...r, giros: [giro({ premio_tipo: null, sector_id: null })] } }, 'ruleta.giros.cobrado');
  rejects({ ...perfil(), cofre: { cofre_nivel: 3, listo_en: '2026-12-12T10:00:00Z' } }, 'cofre.cofre_nivel');
  rejects({ ...perfil(), login_diario: { ...diarios.login_diario, dias_cobrados: [1, 1] } }, 'login_diario.dias_cobrados');
  rejects({ ...perfil(), login_diario: { ...diarios.login_diario, dias_cobrados: [7] } }, 'login_diario.dias_cobrados');
  rejects({ ...perfil(), maestria_premios: [{ personaje_id: 'nxo', nivel: 9, cobrado: true, duplicado_anuncio: false }] }, 'maestria_premios.nivel');
  rejects({ ...perfil(), maestria_premios: [{ personaje_id: 'falso', nivel: 1, cobrado: true, duplicado_anuncio: false }] }, 'maestria_premios.personaje_id');
  // (cambio 823) CAMBIO de ofertas: categorías que existen, sin repetir
  rejects({ ...perfil(), tienda_cambios: { semana: '2026-12-07', tipos: ['casino'] } }, 'tienda_cambios.tipos');
  rejects({ ...perfil(), tienda_cambios: { semana: '2026-12-07', tipos: ['skin', 'skin'] } }, 'tienda_cambios.tipos');
  assert.deepEqual(validatePerfil({ ...perfil(), tienda_cambios: { semana: '2026-12-07', tipos: ['skin'] } }, CAT).perfil.tienda_cambios?.tipos, ['skin']);
  // (cambio 824) ESTADÍSTICAS: la app solo manda los modos contra bots; contadores coherentes
  const est = { modo: '1v1_bot', jugadas: 5, ganadas: 3, perdidas: 2, abandonos: 1, games_ganados: 7, games_perdidos: 5, ultima_partida: '2026-12-10T12:00:00Z' };
  assert.equal(validatePerfil({ ...perfil(), estadisticas: [est] }, CAT).perfil.estadisticas?.[0].jugadas, 5);
  rejects({ ...perfil(), estadisticas: [{ ...est, modo: 'ranked' }] }, 'estadisticas.modo');
  rejects({ ...perfil(), estadisticas: [{ ...est, ganadas: 9 }] }, 'estadisticas.jugadas');
  rejects({ ...perfil(), estadisticas: [est, est] }, 'estadisticas.modo');
  // los giros extra del pase no cuentan en los 5 del día
  assert.equal(validatePerfil({ ...perfil(), ruleta: { ...r, giros: [giro({ extra: true, indice: 7 })] } }, CAT).perfil.ruleta?.giros[0].extra, true);
});

test('Supabase: reinstalar o un teléfono viejo no devuelve premios ya cobrados', async () => {
  const calls: { method: string; url: string; body?: string }[] = [];
  const stored: Record<string, unknown[]> = {
    usuarios_ruleta: [{ ciclo: '2026-12-10', victorias: 3 }],
    usuarios_ruleta_giros: [giro(), giro({ indice: 1 }), giro({ indice: 2, sector_id: 'd1', premio_tipo: 'cash', premio_cantidad: 1, cobrado: false })],
    usuarios_login_diario: [{ semana: '2026-12-07', dias_cobrados: [0, 1, 2, 3], ultimo_cobro: '2026-12-10', anuncio_dia: '2026-12-10' }],
    usuarios_maestria_premios: [{ personaje_id: 'nxo', nivel: 1, cobrado_en: '2026-12-09T00:00:00Z', duplicado_anuncio: true }],
    usuarios_tienda_cambios: [{ semana: '2026-12-07', tipo: 'skin' }],
  };
  const fakeFetch = async (url: string, init: { method: string; body?: string }) => {
    calls.push({ method: init.method, url, body: init.body });
    const table = new URL(url).pathname.split('/').pop()!;
    const rows = init.method === 'GET' ? stored[table] ?? [] : [{}];
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => rows, text: async () => '' };
  };
  const store = new SupabaseProfileStore(new SupabaseDb('https://x.supabase.co', 'sb_secret_prueba', fakeFetch));
  // el teléfono "reinstalado" manda el mismo día con todo sin cobrar y un giro 2 vuelto a girar
  const reset = validatePerfil({
    ...perfil(),
    ruleta: { ciclo: '2026-12-10', victorias: 0, giros: [giro({ cobrado: false }), giro({ indice: 2, sector_id: 'cos1', premio_tipo: 'cash', premio_cantidad: 99, cobrado: false })] },
    login_diario: { semana: '2026-12-07', dias_cobrados: [], ultimo_cobro: null, anuncio_dia: null },
    maestria_premios: [{ personaje_id: 'nxo', nivel: 1, cobrado: false, duplicado_anuncio: false }],
    tienda_cambios: { semana: '2026-12-07', tipos: ['zone'] },
  }, CAT).perfil;
  await store.write('U1', reset);
  const body = (t: string) => [JSON.parse(calls.find((c) => c.method === 'POST' && c.url.includes(`/${t}?`) || c.method === 'POST' && c.url.endsWith(`/${t}`))!.body!)].flat();
  assert.equal(body('usuarios_ruleta')[0].victorias, 3);
  const giros = body('usuarios_ruleta_giros') as { indice: number; cobrado: boolean; sector_id: string; premio_cantidad: number }[];
  assert.deepEqual(giros.map((g) => g.indice).sort(), [0, 1, 2]);
  assert.ok(giros.find((g) => g.indice === 0)!.cobrado, 'el giro cobrado sigue cobrado');
  assert.equal(giros.find((g) => g.indice === 2)!.sector_id, 'd1', 'un giro ya girado conserva su premio');
  assert.equal(giros.find((g) => g.indice === 2)!.premio_cantidad, 1);
  assert.deepEqual(body('usuarios_login_diario')[0].dias_cobrados, [0, 1, 2, 3]);
  assert.ok(!calls.some((c) => c.method === 'POST' && c.url.includes('usuarios_maestria_premios')), 'el premio de maestría cobrado no se toca');
  // el CAMBIO de la misma semana se suma (skin sigue cambiada) y nada se borra
  assert.deepEqual(body('usuarios_tienda_cambios').map((r: { tipo: string }) => r.tipo), ['zone']);
  assert.ok(!calls.some((c) => c.method === 'DELETE' && c.url.includes('usuarios_tienda_cambios')));
  // un ciclo más viejo que el guardado se ignora entero
  calls.length = 0;
  await store.write('U1', { ...perfil(), ruleta: { ciclo: '2026-12-09', victorias: 0, giros: [] } });
  assert.ok(!calls.some((c) => c.method !== 'GET' && /usuarios_ruleta/.test(c.url)));
});

// ------------------------------------------------------------------ servicio y rutas con una BD en memoria
class MemoryProfiles implements ProfileStore {
  saved = new Map<string, Perfil>();
  catalogLoads = 0;
  constructor(readonly accounts: Set<string>) {}
  async loadCatalog() {
    this.catalogLoads++;
    return CAT;
  }
  async read(id: string): Promise<PerfilRespuesta | null> {
    if (!this.accounts.has(id)) return null;
    const p = this.saved.get(id);
    return p
      ? { perfil: structuredClone(p), nuevo: false }
      : { perfil: { ...perfil(), nombre: '', nivel: 1, xp: 0, monedas: 0, dinero: 0, onboarding_listo: false, items: [], equipamiento: null, reacciones: [], personajes: [], rayos: 0, tutorial: [], regalo_tienda_dia: null }, nuevo: true };
  }
  async write(id: string, p: Perfil) {
    this.saved.set(id, structuredClone(p));
  }
}
const account = (id: string, numero: number): AccountSummary => ({ id, numero, nombre: '', nivel: 1, monedas: 0, dinero: 0 });
const TOKENS: Record<string, AccountSummary> = { [`a${'x'.repeat(42)}`]: account('cuenta-a', 111), [`b${'y'.repeat(42)}`]: account('cuenta-b', 112) };
const [TA, TB] = Object.keys(TOKENS);
const fakeAuth = {
  async authenticate(token: unknown) {
    const a = typeof token === 'string' ? TOKENS[token] : undefined;
    if (!a) throw new AuthError('sesion_invalida');
    return { account: a };
  },
};
function setup() {
  const clock = { t: 0 };
  const store = new MemoryProfiles(new Set(['cuenta-a', 'cuenta-b']));
  return { clock, store, svc: new ProfileService(store, fakeAuth, () => clock.t, 1000) };
}

test('servicio: cada cuenta lee y escribe SOLO lo suyo', async () => {
  const { svc, store } = setup();
  assert.equal((await svc.get(TA)).nuevo, true);
  await svc.put(TA, { perfil: perfil({ monedas: 999 }) });
  assert.equal((await svc.get(TA)).perfil.monedas, 999);
  const b = await svc.get(TB);
  assert.equal(b.nuevo, true);
  assert.equal(b.perfil.monedas, 0);
  assert.deepEqual([...store.saved.keys()], ['cuenta-a']);
  await assert.rejects(svc.get(undefined), (e: unknown) => e instanceof AuthError && e.code === 'sesion_invalida');
  await assert.rejects(svc.put('falso', { perfil: perfil() }), AuthError);
});

test('servicio: el catálogo se lee de la BD a lo más una vez por intervalo', async () => {
  const { svc, store, clock } = setup();
  await svc.put(TA, { perfil: perfil() });
  await svc.put(TA, { perfil: perfil() });
  assert.equal(store.catalogLoads, 1);
  clock.t = 1001;
  await svc.put(TA, { perfil: perfil() });
  assert.equal(store.catalogLoads, 2);
});

async function serve(svc: ProfileService | null) {
  const app = express();
  app.use('/api/perfil', profileRouter(() => svc, 1000));
  const http = createServer(app);
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}/api/perfil`;
  const call = async (method: string, token?: string, body?: unknown) => {
    const res = await fetch(base, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  return { call, close: () => http.close() };
}

test('rutas: sin sesión 401, perfil inválido 400 con el campo, guardar y volver a leer', async () => {
  const { svc } = setup();
  const s = await serve(svc);
  try {
    assert.equal((await s.call('GET')).status, 401);
    assert.equal((await s.call('PUT', undefined, { perfil: perfil() })).status, 401);
    const bad = await s.call('PUT', TA, { perfil: perfil({ dinero: -5 }) });
    assert.equal(bad.status, 400);
    assert.deepEqual([bad.body.error, bad.body.campo], ['perfil_invalido', 'dinero']);
    assert.equal((await s.call('PUT', TA, { perfil: perfil({ nivel: 20 }) })).status, 200);
    const got = await s.call('GET', TA);
    assert.equal(got.status, 200);
    assert.equal((got.body.perfil as Perfil).nivel, 20);
    assert.equal(got.body.nuevo, false);
    // (cambio 814) la liga vuelve igual al leer
    assert.equal((await s.call('PUT', TA, { perfil: { ...perfil(), ...ligas } })).status, 200);
    const lg = (await s.call('GET', TA)).body.perfil as Perfil;
    assert.deepEqual([lg.ranked?.liga_id, lg.liga_2v2?.liga_id, lg.ranking_semanal?.length, lg.partidas_pendientes?.[0].partida_id], ['silver', 'gold', 1, 'm-123']);
  } finally {
    s.close();
  }
  const none = await serve(null);
  try {
    assert.equal((await none.call('GET', TA)).status, 503);
  } finally {
    none.close();
  }
});

// ------------------------------------------------------------------ SupabaseProfileStore: toda consulta filtra por la cuenta
test('Supabase: leer y guardar siempre filtran por la cuenta de la sesión', async () => {
  const calls: { method: string; url: string; body?: string }[] = [];
  const fakeFetch = async (url: string, init: { method: string; body?: string }) => {
    calls.push({ method: init.method, url, body: init.body });
    const table = new URL(url).pathname.split('/').pop();
    const rows = init.method !== 'GET' ? [{}] : table === 'usuarios' ? [{ nombre: 'N', nivel: 3 }] : table === 'usuarios_items' ? [{ item_id: 'skin:nxo' }, { item_id: 'style:red' }] : [];
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => rows, text: async () => '' };
  };
  const db = new SupabaseDb('https://x.supabase.co', 'sb_secret_prueba', fakeFetch);
  const store = new SupabaseProfileStore(db);
  const read = await store.read('U1');
  assert.equal(read?.nuevo, true);
  assert.deepEqual(read?.perfil.items, ['skin:nxo', 'style:red']);
  calls.length = 0;
  await store.write('U1', perfil({ items: ['skin:nxo', 'ability:dash'] }));
  for (const c of calls) {
    const q = decodeURIComponent(new URL(c.url).search);
    const mine = /usuario_id=eq\.U1|[?&]id=eq\.U1/.test(q) || (c.method === 'POST' && JSON.parse(c.body ?? '[]') && [JSON.parse(c.body!)].flat().every((r: { usuario_id?: string }) => r.usuario_id === 'U1'));
    assert.ok(mine, `${c.method} ${c.url} no filtra por la cuenta`);
  }
  // inventario: agrega ability:dash y quita style:red (lo justo)
  const ins = calls.find((c) => c.method === 'POST' && c.url.includes('/usuarios_items'));
  assert.deepEqual(JSON.parse(ins!.body!).map((r: { item_id: string }) => r.item_id), ['ability:dash']);
  const del = calls.find((c) => c.method === 'DELETE' && c.url.includes('/usuarios_items'));
  assert.match(decodeURIComponent(del!.url), /item_id=in\.\("style:red"\)/);
  // (cambio 814) la liga también se guarda solo para la cuenta (y sin ella en el perfil no se toca ninguna de sus tablas)
  assert.ok(!calls.some((c) => /usuarios_ranked|usuarios_liga_2v2|ranking_semanal|partidas_pendientes/.test(c.url)));
  calls.length = 0;
  await store.write('U1', { ...perfil(), ...(validatePerfil({ ...perfil(), ...ligas }, CAT).perfil) });
  const ligaCalls = calls.filter((c) => /usuarios_ranked|usuarios_liga_2v2|ranking_semanal|partidas_pendientes/.test(c.url));
  assert.ok(ligaCalls.length >= 4);
  for (const c of ligaCalls) {
    const q = decodeURIComponent(new URL(c.url).search);
    const mine = /usuario_id=eq\.U1/.test(q) || (c.method === 'POST' && [JSON.parse(c.body!)].flat().every((r: { usuario_id?: string }) => r.usuario_id === 'U1'));
    assert.ok(mine, `${c.method} ${c.url} no filtra por la cuenta`);
  }
  // (cambio 821) el pase y lo ganado: solo de la cuenta; lo ganado nunca baja (guarda el mayor) y los premios cobrados solo se agregan
  calls.length = 0;
  await store.write('U1', { ...perfil(), ...(validatePerfil({ ...perfil(), ...paseYGanancias }, CAT).perfil) });
  const paseCalls = calls.filter((c) => /usuarios_pase|usuarios_ganancias/.test(c.url));
  assert.ok(paseCalls.length >= 4);
  for (const c of paseCalls) {
    const q = decodeURIComponent(new URL(c.url).search);
    const mine = /usuario_id=eq\.U1/.test(q) || (c.method === 'POST' && [JSON.parse(c.body!)].flat().every((r: { usuario_id?: string }) => r.usuario_id === 'U1'));
    assert.ok(mine, `${c.method} ${c.url} no filtra por la cuenta`);
  }
  assert.ok(!paseCalls.some((c) => c.method === 'DELETE'), 'el pase y lo ganado no se borran');
});

test('Supabase: lo ganado guarda el mayor de cada columna (nunca baja)', async () => {
  const calls: { method: string; url: string; body?: string }[] = [];
  const fakeFetch = async (url: string, init: { method: string; body?: string }) => {
    calls.push({ method: init.method, url, body: init.body });
    const table = new URL(url).pathname.split('/').pop();
    const rows = init.method === 'GET' && table === 'usuarios_ganancias' ? [{ origen: 'ruleta', monedas: 500, monedas_2v2: 0, dinero: 1, rayos: 0, items: 0, cobros: 9 }] : init.method !== 'GET' ? [{}] : [];
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => rows, text: async () => '' };
  };
  const store = new SupabaseProfileStore(new SupabaseDb('https://x.supabase.co', 'sb_secret_prueba', fakeFetch));
  await store.write('U1', { ...perfil(), ganancias: validatePerfil({ ...perfil(), ...paseYGanancias }, CAT).perfil.ganancias });
  const up = calls.find((c) => c.method === 'POST' && c.url.includes('/usuarios_ganancias'));
  const [row] = [JSON.parse(up!.body!)].flat();
  assert.deepEqual([row.monedas, row.dinero, row.rayos, row.items, row.cobros], [500, 5, 1, 1, 9]);
});

test('inList: valores entre comillas y escapados; sin comillas, barras ni lista vacía', () => {
  assert.equal(inList('item_id', ['skin:nxo', 'a b']), 'item_id=in.("skin%3Anxo","a%20b")');
  assert.throws(() => inList('item_id', ['x"y']));
  assert.throws(() => inList('item_id', []));
  assert.throws(() => inList('mal-col', ['x']));
});

// ------------------------------------------------------------------ socket: el servidor sabe qué cuenta juega
test('socket: con el token de sesión en el handshake, su lugar en la sala lleva la cuenta (y no se manda al rival)', async () => {
  process.env.SEARCH_TIMEOUT_MS = '2000';
  const { registerSocketHandlers } = await import('../src/socket/handlers/index.js');
  const { EV } = await import('../src/socket/events/protocol.js');
  const http = createServer();
  const rooms = registerSocketHandlers(new Server(http, { cors: { origin: true } }), {
    identify: async (t) => (TOKENS[t] ? { id: TOKENS[t].id, numero: TOKENS[t].numero } : null),
  });
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const open = async (token?: string) => {
    const s = connect(url, { transports: ['websocket'], forceNew: true, ...(token ? { auth: { token } } : {}) });
    await new Promise<void>((r) => s.once('connect', () => r()));
    return s;
  };
  const socks: Socket[] = [];
  try {
    const a = await open(TA);
    const b = await open();
    socks.push(a, b);
    const matched = new Promise<{ opponent: Record<string, unknown> }>((r) => b.once(EV.MATCHED, r));
    a.emit(EV.FIND, { profile: { name: 'Ana', level: 3, skin: 'nxo' } });
    await new Promise((r) => a.once(EV.SEARCHING, r));
    b.emit(EV.FIND, { profile: { name: 'Beto', level: 3, skin: 'mai' } });
    const m = await matched;
    await new Promise((r) => setTimeout(r, 50));
    const room = rooms.roomOf(a.id!)!;
    assert.equal(room.players.find((p) => p.id === a.id)?.accountId, 'cuenta-a');
    assert.equal(room.players.find((p) => p.id === b.id)?.accountId, undefined);
    assert.ok(!JSON.stringify(m).includes('cuenta-a'), 'la cuenta no viaja al rival');
  } finally {
    socks.forEach((s) => s.close());
    http.close();
  }
});
