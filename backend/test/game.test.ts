// (cambio 830) EL SERVIDOR ENTREGA LOS PREMIOS: operaciones de src/game/gameService.ts con las reglas del juego (rules.gen.js). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameService } from '../src/game/gameService.js';
import { rulesStale } from '../src/game/rulesCheck.js';
import { applyPerfil, migratePlayer, newPlayer, runOp, toPerfil } from '../src/game/rules.gen.js';
import { validatePerfil, type Catalog, type CatalogRef, type Perfil, type PerfilRespuesta, type ProfileStore } from '../src/profile/profile.js';

/** catálogo que acepta todo (aquí se prueban las reglas, no el catálogo) */
class AnySet<T> extends Set<T> {
  override has() { return true; }
  override get size() { return 10_000; }
}
class AnyMap<V> extends Map<string, V> {
  constructor(private readonly v: V) { super(); }
  override has() { return true; }
  override get() { return this.v; }
}
const ref: CatalogRef = { item: null, porDefecto: true, mascota: null };
const CAT: Catalog = {
  items: new AnySet(), maxNivel: 50, personajes: new AnySet(), mascotas: new AnySet(), marcos: new AnySet(),
  especiales: new AnyMap(ref), defensivos: new AnyMap(ref), ultis: new AnyMap(ref), efectosCarga: new AnyMap(ref), estilosPelota: new AnyMap(ref),
  colores: new AnyMap(ref), estilosZona: new AnyMap(ref), ligas: new AnySet(), pase: new AnyMap(new AnySet()), ruletaSectores: new AnySet(),
  maestriaNiveles: new AnySet(), tiposTienda: new AnySet(),
};

const NOW = Date.UTC(2026, 11, 7, 15); // lunes (el premio del día no coincide con el de la guía)
function setup(over: Partial<Perfil> = {}) {
  const base = validatePerfil({ ...toPerfil(migratePlayer(newPlayer())), nombre: 'Nacho', onboarding_listo: true, ...over }, CAT).perfil;
  const saved: { p: Perfil; writes: number } = { p: base, writes: 0 };
  const store: ProfileStore = {
    async loadCatalog() { return CAT; },
    async read(): Promise<PerfilRespuesta> { return { perfil: structuredClone(saved.p), nuevo: false }; },
    async write(_id, p) { saved.p = structuredClone(p); saved.writes++; },
  };
  const auth = { async authenticate(t: unknown) { if (t !== 'tok') throw new Error('sesion'); return { account: { id: 'cuenta-1' } }; } } as never;
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let t = NOW;
  const svc = new GameService(store, auth, async () => CAT, () => t, rng);
  const run = (...ops: [string, ...unknown[]][]) => svc.run('tok', { ops: ops.map(([op, ...args]) => ({ op, args })) });
  /** (cambio 840) avanza el reloj del servidor */
  const tick = (ms: number) => void (t += ms);
  return { saved, svc, run, tick };
}

/** (cambio 840) partidos ya pagados (la ruleta por victoria solo vale para un partido pagado) */
const paid = (...ids: string[]) => ({ partidas_pagadas: ids.map((partida_id) => ({ partida_id, pagada_en: '2026-12-01T00:00:00.000Z' })) });

test('rules.gen.js está al día con frontend/src/domain', () => {
  assert.equal(rulesStale(), null);
});

test('ruleta: el SERVIDOR sortea; los toques salen iguales en el teléfono; cobrar da una sola vez', async () => {
  const { saved, run } = setup(paid('partida-1'));
  const m0 = saved.p.monedas;
  const v = await run(['ruleta.victoria', 'partida-1'], ['ruleta.victoria', 'partida-1']);
  assert.deepEqual(v.results.map((r) => r.ok && (r.out as { unlocked: number | null }).unlocked), [0, null], 'la misma partida no desbloquea dos');
  const g = await run(['ruleta.girar', 0, false]);
  assert.ok(g.results[0].ok);
  const giro = saved.p.ruleta!.giros.find((x) => !x.extra && x.indice === 0)!;
  assert.ok(giro.sector_id && typeof giro.semilla === 'number', 'premio y semilla guardados');
  // el teléfono calcula los toques con el perfil que le devolvió el servidor: mismo resultado que el servidor
  let phone = migratePlayer(applyPerfil(newPlayer(), g.perfil));
  for (const tap of [2, 3, 4]) {
    const r = runOp(phone, 'ruleta.toque', [0, false, tap], { now: NOW, rng: Math.random });
    assert.ok(r.ok);
    phone = r.state;
  }
  const t = await run(['ruleta.toque', 0, false, 2], ['ruleta.toque', 0, false, 3], ['ruleta.toque', 0, false, 4], ['ruleta.toque', 0, false, 4]);
  assert.ok(t.results.every((r) => r.ok), 'el toque repetido no hace nada');
  const ps = toPerfil(phone).ruleta!.giros[0];
  const sv = saved.p.ruleta!.giros.find((x) => !x.extra && x.indice === 0)!;
  assert.equal(sv.toques, 4);
  assert.equal(ps.nivel_ruleta, sv.nivel_ruleta);
  assert.equal(ps.premio_cantidad, sv.premio_cantidad);
  // cobrar dos veces a la vez (dos pedidos): se entrega una sola vez
  const [c1, c2] = await Promise.all([run(['ruleta.cobrar', 0, false]), run(['ruleta.cobrar', 0, false])]);
  const given = [c1, c2].map((c) => (c.results[0] as { out: { already: boolean } }).out.already);
  assert.deepEqual(given.sort(), [false, true]);
  assert.ok(saved.p.ruleta!.giros[0].cobrado);
  if (sv.premio_tipo === 'coins') assert.equal(saved.p.monedas, m0 + sv.premio_cantidad);
});

test('ruleta: sin victoria no hay giro; toques fuera de orden y argumentos malos se rechazan', async () => {
  const { run } = setup(paid('p1'));
  assert.equal((await run(['ruleta.girar', 0, false])).results[0].ok, false);
  await run(['ruleta.victoria', 'p1'], ['ruleta.girar', 0, false]);
  const r = await run(['ruleta.toque', 0, false, 4], ['ruleta.girar', 7, false], ['ruleta.girar', '0', false], ['monedas.sumar', 999999]);
  assert.deepEqual(r.results.map((x) => !x.ok && x.error), ['toque_fuera_de_orden', 'argumentos', 'argumentos', 'operacion_desconocida']);
});

test('ruleta: solo 5 por día aunque lleguen más victorias', async () => {
  const { saved, run } = setup(paid(...Array.from({ length: 8 }, (_, i) => `p${i}`)));
  await run(...Array.from({ length: 8 }, (_, i) => ['ruleta.victoria', `p${i}`] as [string, string]));
  assert.equal(saved.p.ruleta!.giros.filter((g) => !g.extra).length, 5);
});

test('premio diario: una vez al día; el premio de la guía solo mientras la guía no esté hecha', async () => {
  const { saved, run } = setup({ tutorial: ['guide-daily'] });
  const m0 = saved.p.monedas;
  const a = await run(['diario.cobrar', true], ['diario.cobrar', false]);
  const outs = a.results.map((r) => (r as { out: { given: { coins: number } | null } }).out.given);
  assert.ok(outs[0] && outs[1] === null, 'el segundo cobro del día no da nada');
  assert.notDeepEqual(outs[0], { coins: 500, cash: 5 }, 'con la guía hecha no se puede pedir el premio de la guía');
  assert.equal(saved.p.monedas, m0 + (outs[0]?.coins ?? 0));
});

test('regalo de la tienda: el de la guía una sola vez', async () => {
  const { run } = setup();
  const a = await run(['tienda.regalo', true], ['tienda.regalo', true], ['tienda.regalo', false]);
  assert.deepEqual(a.results.map((r) => r.ok), [true, false, false], 'guía (una vez) y el del día ya usado por la guía');
});

test('pedido inválido y sesión', async () => {
  const { svc } = setup();
  await assert.rejects(svc.run('tok', { ops: [] }));
  await assert.rejects(svc.run('tok', { ops: Array.from({ length: 21 }, () => ({ op: 'cofre.abrir' })) }));
  await assert.rejects(svc.run('otro', { ops: [{ op: 'cofre.abrir' }] }));
});

// ---------------------------------------------------------------- (cambio 832) Tienda y Pase
test('tienda: el precio lo pone el servidor; el cambio de ofertas una vez por semana; la ULTI sorpresa da EXP una vez', async () => {
  const { saved, run } = setup({ nivel: 20, dinero: 150 });
  const r = await run(['tienda.comprar', 'smash:kraken', 1, []], ['tienda.comprar', 'skin:nadie', 1, []], ['tienda.comprar', 'smash:kraken', -5, []]);
  assert.deepEqual(r.results.map((x) => !x.ok && x.error), ['price_changed', 'not_in_shop', 'argumentos'], 'no se puede elegir el precio');
  assert.equal(saved.p.dinero, 150);
  const c = await run(['tienda.cambiar', 'inferno'], ['tienda.cambiar', 'inferno']);
  assert.deepEqual(c.results.map((x) => x.ok || x.error), [true, 'already_rerolled']);
  assert.equal(saved.p.dinero, 50, 'cobra el cambio una sola vez');
  const v = await run(['tienda.revelar', 0], ['tienda.revelar', 0], ['tienda.revelar', 9]);
  assert.deepEqual(v.results.map((x) => (x.ok ? (x.out as { gained: number }).gained : x.error)), [1, 0, 'argumentos']);
  assert.equal((await run(['mascota.comprar', 'perro'])).results[0].ok, false, 'sin mascotas abiertas no se compra');
});

test('pase: cada nivel una vez, solo si se llegó; el premium no se regala', async () => {
  const { saved, run } = setup({ nivel: 20, pase: { temporada_id: 'S1', xp: 0, premium: false, bonus_cobrado: false, recompensas: [] } });
  const a = await run(['pase.cobrar', 'free', 1], ['pase.cobrar', 'prem', 1], ['pase.cobrar', 'free', 99], ['pase.bonus'], ['pase.cobrar', 'otro', 1]);
  assert.deepEqual(a.results.map((x) => x.ok || x.error), ['locked', 'locked', 'invalid', 'locked', 'argumentos']);
  saved.p.pase = { temporada_id: 'S1', xp: 50_000, premium: false, bonus_cobrado: false, recompensas: [] };
  const b = await run(['pase.cobrar', 'free', 1], ['pase.cobrar', 'free', 1], ['pase.bienvenida', 'free'], ['pase.bienvenida', 'free'], ['pase.bienvenida', 'prem']);
  assert.deepEqual(b.results.map((x) => x.ok || x.error), [true, 'already_claimed', true, 'already_claimed', 'not_premium']);
  assert.ok(saved.p.pase!.recompensas.some((x) => x.nivel === 1 && x.linea === 'gratis'));
  const p = await run(['pase.premium']);
  assert.equal(p.results[0].ok, false, 'el premium no sale gratis');
});

// ---------------------------------------------------------------- (cambio 834) Maestría, ligas y regalo de amigos
test('maestría y ligas: solo lo que corresponde; la app no puede declarar que el rival se fue', async () => {
  const { run } = setup();
  const m = await run(['maestria.cobrar', 'isa', 1], ['maestria.cobrar', 'isa', -1], ['maestria.anuncio', 'isa', 1]);
  assert.deepEqual(m.results.map((x) => (x.ok ? (x.out as { given: boolean }).given : x.error)), [false, 'argumentos', false], 'sin nivel pendiente no da nada');
  const l = await run(['liga.entrar', 'p-1', 50], ['liga.entrar', 'p-1', 'mucho'], ['liga.liquidar', 'p-1', 'opponent_left'], ['liga.liquidar', 'p-1', 'win'], ['liga.semana', '2026-W49'], ['liga2v2.semana', '2026-W49']);
  assert.deepEqual(l.results.map((x) => x.ok || x.error), ['locked', 'argumentos', 'argumentos', 'not_found', 'not_found', 'not_found']);
});

test('regalo de amigo: solo lo suma el servidor (la app no puede pedirlo)', async () => {
  const { saved, svc, run } = setup();
  const m0 = saved.p.monedas;
  assert.equal((await run(['amigos.regalo', 'coins', 1000])).results[0].ok, false);
  assert.equal(saved.p.monedas, m0);
  await svc.grant('cuenta-1', 'amigos.regalo', ['coins', 10]);
  assert.equal(saved.p.monedas, m0 + 10);
  const bad = await svc.grant('cuenta-1', 'amigos.regalo', ['coins', 5000]);
  assert.equal(bad.results[0].ok, false);
  assert.equal(saved.p.monedas, m0 + 10);
});

// ---------------------------------------------------------------- (cambio 835) Premios del partido
const report = (over: Record<string, unknown> = {}) => ({
  win: true, surrendered: false, rivalLeft: false, lan: false, doubles: false, eventos: false, ranked: false, tutorial: false, guide: null, l11: false,
  noBet: false, missions: [], missionList: null, missionsRequired: false, playerGames: 2, rivalGames: 0, bet2v2: 1, mvp: false, skin: 'nxo', tutBet: false, ...over,
});

test('partido: el servidor calcula los premios, paga cada partido una vez y no dos seguidos', async () => {
  const { saved, run, svc } = setup({ nivel: 20 });
  const m0 = saved.p.monedas;
  const a = await run(['partido.fin', 'p-1', report()], ['partido.fin', 'p-1', report()], ['partido.fin', 'p-2', report()]);
  assert.deepEqual(a.results.map((x) => (x.ok ? (x.out as { duplicate: boolean }).duplicate : x.error)), [false, true, 'muy_rapido']);
  const won = saved.p.monedas - m0;
  assert.ok(won > 0, 'ganar da monedas');
  assert.equal(saved.p.partidas_pagadas?.length, 1);
  assert.ok(saved.p.estadisticas?.some((e) => e.modo === '1v1_bot' && e.ganadas === 1));
  // la app no elige montos: campos raros, ganar y rendirse a la vez, o tutorial en nivel máximo no pasan
  const b = await run(['partido.fin', 'p-3', { ...report(), coins: 99999 }], ['partido.fin', 'p-4', report({ surrendered: true })], ['partido.fin', 'p-5', report({ bet2v2: 5 })], ['partido.fin', 'p-6', report({ missions: 'todas' })]);
  assert.deepEqual(b.results.map((x) => x.ok || x.error), ['muy_rapido', 'argumentos', 'argumentos', 'argumentos']);
  void svc;
});

// ---------------------------------------------------------------- (cambio 836) encendido: el perfil de la app no cambia la economía
test('perfil de la app: solo equipamiento, reacciones y avisos; la pantalla de inicio la hace el servidor', async () => {
  const { saved, svc, run } = setup({ onboarding_listo: false, tutorial: ['guide-shop-gift'] });
  const m0 = saved.p.monedas;
  const app = { ...structuredClone(saved.p), monedas: 999_999, dinero: 999_999, nivel: 30, onboarding_listo: true, nombre: 'Pepe', tutorial: ['guide-welcome'] };
  const out = await svc.mergeAppPerfil('cuenta-1', app);
  assert.equal(out.monedas, m0, 'las monedas de la app no cuentan');
  assert.notEqual(out.nivel, 30);
  assert.equal(out.onboarding_listo, true);
  assert.equal(out.nombre, 'Pepe');
  assert.deepEqual([...out.tutorial].sort(), ['guide-shop-gift', 'guide-welcome'], 'los avisos solo se suman');
  // ya hecha la pantalla de inicio, el nombre solo cambia con la operación (que cuesta dinero)
  const again = await svc.mergeAppPerfil('cuenta-1', { ...out, nombre: 'Otro' });
  assert.equal(again.nombre, 'Pepe');
  const r = await run(['nombre.cambiar', 'Juanito'], ['zona.mejorar', 'strength', 'nxo'], ['zona.mejorar', 'magia', 'nxo'], ['liga.visto'], ['tutorial.regalos']);
  assert.deepEqual(r.results.map((x) => x.ok || x.error), ['not_enough_cash', 'not_enough_rays', 'argumentos', true, true]);
});

// ---------------------------------------------------------------- (cambio 839) partidos online: los paga el servidor
test('partido online: lo paga el servidor con su resultado; de la app solo valen las misiones', async () => {
  const { saved, svc, run } = setup({ nivel: 20 });
  const m0 = saved.p.monedas;
  // la app dice que GANÓ un partido online: en el servidor eso no paga resultado (solo misiones, aquí ninguna)
  const a = await run(['partido.fin', 'online-1', report({ lan: true })]);
  assert.ok(a.results[0].ok);
  assert.equal(saved.p.monedas, m0, 'la app no cobra el resultado online');
  // el servidor paga con su resultado (perdió), una sola vez por sala
  const lost = { win: false, surrendered: false, rivalLeft: false, doubles: false, playerGames: 1, rivalGames: 2, bet2v2: 1, skin: 'nxo' };
  await svc.grant('cuenta-1', 'partido.online', ['sala-1', lost]);
  const m1 = saved.p.monedas;
  assert.ok(m1 > m0, 'perder también da algo');
  await svc.grant('cuenta-1', 'partido.online', ['sala-1', { ...lost, win: true }]);
  assert.equal(saved.p.monedas, m1, 'la misma sala no paga dos veces');
  assert.equal((await run(['partido.online', 'sala-2', lost])).results[0].ok, false, 'la app no puede pedirlo');
});

test('(cambio 840) ruleta por victoria: contra bots solo con el partido pagado; online la da el servidor al pagar', async () => {
  const { saved, svc, run, tick } = setup({ nivel: 20 });
  const spins = () => saved.p.ruleta?.giros.filter((g) => !g.extra).length ?? 0;
  assert.deepEqual((await run(['ruleta.victoria', 'inventada'])).results.map((x) => x.ok || x.error), ['partido_sin_pagar']);
  await run(['partido.fin', 'bot-1', report()], ['ruleta.victoria', 'bot-1']);
  assert.equal(spins(), 1, 'partido pagado: su ruleta');
  const won = { win: true, surrendered: false, rivalLeft: false, doubles: false, playerGames: 2, rivalGames: 0, bet2v2: 1, skin: 'nxo' };
  tick(60_000);
  await svc.grant('cuenta-1', 'partido.online', ['sala-9', { ...won, rivalLeft: true }]);
  assert.equal(spins(), 1, 'si el rival se fue, sin ruleta');
  tick(60_000);
  await svc.grant('cuenta-1', 'partido.online', ['sala-10', won]);
  assert.equal(spins(), 2, 'victoria online: ruleta del servidor');
  await svc.grant('cuenta-1', 'partido.online', ['sala-10', won]);
  assert.equal(spins(), 2, 'la misma sala no da otra');
});
