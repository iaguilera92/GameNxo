// Pruebas de las MAESTRÍAS y la ZONA por personaje (domain/characterPassives.ts, operations.awardMastery, zoneProgress). Uso: node tools/test-mastery.mjs
// Definición: docs/MAESTRIAS.md. Los módulos de src/domain importan sin extensión (Vite): este cargador añade ".ts" al resolver.
import { register } from 'node:module';
import assert from 'node:assert/strict';
const hook = `
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith('./') || spec.startsWith('../')) && !/\\.[cm]?[jt]s$/.test(spec)) {
    try { return await next(spec + '.ts', ctx); } catch {}
  }
  return next(spec, ctx);
}`;
register('data:text/javascript,' + encodeURIComponent(hook), import.meta.url);
const P = await import('../src/domain/characterPassives.ts');
const Z = await import('../src/domain/zoneProgress.ts');
const OPS = await import('../src/domain/operations.ts');
const { newPlayer, clonePlayer } = await import('../src/domain/player.ts');
const { migratePlayer } = await import('../src/domain/migrate.ts');
const { MAX_LEVEL } = await import('../src/config.ts');
let ok = 0;
const test = (name, fn) => {
  fn();
  ok++;
  console.log(`  ✓ ${name}`);
};

test('Nxo tiene Agilidad, Mai Precisión y Jun Resistencia', () => {
  assert.equal(P.passiveOf('nxo').id, 'agility');
  assert.equal(P.passiveOf('mai').id, 'precision');
  assert.equal(P.passiveOf('jun').id, 'resistance');
  assert.equal(P.passiveOf('otro'), undefined);
});
test('curva: nivel 0 sin puntos, una victoria = nivel 1, nivel 10 con el total y nunca más', () => {
  assert.equal(P.masteryLevel(0), 0);
  assert.equal(P.masteryLevel(1), 1);
  assert.equal(P.masteryLevel(2), 1);
  assert.equal(P.masteryLevel(3), 2);
  assert.equal(P.masteryLevel(6), 2);
  assert.equal(P.masteryLevel(7), 3);
  assert.equal(P.masteryLevel(P.MASTERY_MAX_POINTS - 1), 9);
  assert.equal(P.masteryLevel(P.MASTERY_MAX_POINTS), 10);
  assert.equal(P.masteryLevel(99999), 10);
  assert.equal(P.masteryLevel(-5), 0);
  assert.equal(P.MASTERY_MAX_POINTS, 158);
});
test('cada nivel vale +1 % (nivel 0 = 0 %, nivel 10 = +10 %)', () => {
  assert.equal(P.passiveValue(0), 0);
  assert.equal(P.passiveValue(1), 0.01);
  assert.equal(P.passiveValue(3), 0.02);
  assert.equal(P.passiveValue(P.MASTERY_MAX_POINTS), 0.1);
});
test('progreso hacia el siguiente nivel', () => {
  const a = P.masteryProgress(0);
  assert.deepEqual([a.level, a.into, a.need, a.max], [0, 0, 1, false]);
  const b = P.masteryProgress(4); // nivel 2 (3 puntos) + 1 de 4
  assert.deepEqual([b.level, b.into, b.need], [2, 1, 4]);
  assert.equal(b.frac, 0.25);
  const m = P.masteryProgress(P.MASTERY_MAX_POINTS);
  assert.ok(m.max && m.frac === 1 && m.need === 0);
});
test('awardMastery: puede sumar desde el primer nivel de cuenta', () => {
  const s = newPlayer();
  const r = OPS.awardMastery(s, 'nxo');
  assert.ok(r.ok && r.gained === 1);
  assert.equal(r.state.mastery.nxo, 1);
});
test('awardMastery: desde el nivel 20 suma 1 por victoria y solo a ese personaje', () => {
  let s = newPlayer();
  s.level = MAX_LEVEL;
  for (let i = 0; i < 3; i++) s = OPS.awardMastery(s, 'nxo').state;
  assert.equal(s.mastery.nxo, 3);
  assert.equal(s.mastery.mai, undefined);
  assert.equal(P.masteryLevel(s.mastery.nxo), 2); // 3 victorias = nivel 2 (1 punto al nivel 1, 2 más al 2)
});
test('awardMastery: no pasa del máximo y no toca el estado recibido', () => {
  const s = newPlayer();
  s.level = MAX_LEVEL;
  s.mastery = { nxo: P.MASTERY_MAX_POINTS };
  const r = OPS.awardMastery(s, 'nxo');
  assert.equal(r.gained, 0);
  assert.equal(r.state.mastery.nxo, P.MASTERY_MAX_POINTS);
  const t = newPlayer();
  t.level = MAX_LEVEL;
  const before = JSON.stringify(t);
  OPS.awardMastery(t, 'mai');
  assert.equal(JSON.stringify(t), before);
});
test('awardMastery: un personaje sin pasiva no suma', () => {
  const s = newPlayer();
  s.level = MAX_LEVEL;
  assert.equal(OPS.awardMastery(s, 'fantasma').gained, 0);
});
test('cada nivel deja un premio pendiente y cobra ambas monedas y el dinero una sola vez', () => {
  let s = newPlayer();
  const initialCoins = s.coins;
  const initialCash = s.gems;
  const cashByLevel = { 4: 5, 6: 10, 8: 15, 10: 20 };
  const coinsByLevel = [17, 33, 50, 83, 133, 200, 267, 367, 500, 750];
  const coins2v2ByLevel = [1, 2, 3, 5, 8, 12, 16, 22, 30, 45];
  for (let points = 1; points <= P.MASTERY_MAX_POINTS; points++) {
    const before = s;
    const r = OPS.awardMastery(s, 'nxo');
    const level = P.MASTERY_THRESHOLDS.indexOf(points) + 1;
    const expected = coinsByLevel[level - 1] ?? 0;
    const expected2v2 = coins2v2ByLevel[level - 1] ?? 0;
    const expectedCash = cashByLevel[level] ?? 0;
    assert.equal(r.state.coins, before.coins);
    assert.equal(r.state.gems, before.gems);
    const claim = OPS.claimMasteryReward(r.state, 'nxo', level);
    assert.equal(claim.given, level > 0);
    assert.equal(claim.state.coins - before.coins, expected);
    assert.equal((claim.state.coins2v2 ?? 0) - (before.coins2v2 ?? 0), expected2v2);
    assert.equal(claim.state.gems - before.gems, expectedCash);
    assert.equal(OPS.claimMasteryReward(claim.state, 'nxo', level).given, false);
    s = claim.state;
  }
  assert.equal(s.coins, initialCoins + coinsByLevel.reduce((sum, coins) => sum + coins, 0));
  assert.equal(s.coins2v2, coins2v2ByLevel.reduce((sum, coins) => sum + coins, 0));
  assert.equal(s.gems, initialCash + 50);
  const atMax = OPS.awardMastery(s, 'nxo');
  assert.equal(atMax.gained, 0);
  assert.equal(atMax.state.gems, s.gems);
});
test('el contador incluye solo personajes con maestría completa, incluso de partidas guardadas', () => {
  assert.equal(P.completedMasteries(undefined), 0);
  const s = migratePlayer({ ...newPlayer(), mastery: { nxo: 158, mai: 157, net: 158, inventado: 158 } });
  assert.equal(P.completedMasteries(s.mastery), 2);
  const r = OPS.awardMastery(s, 'mai');
  assert.equal(P.completedMasteries(r.state.mastery), 3);
  assert.deepEqual(r.state.masteryPending.mai, [10]);
});
test('nivel 5 = PREMIO OCULTO: una reacción común nueva DE ESE PERSONAJE; con todas, dinero', () => {
  const s = { ...newPlayer(), mastery: { mat: 27 }, masteryPending: { mat: [5] } };
  const r = OPS.claimMasteryReward(migratePlayer(s), 'mat', 5);
  assert.ok(r.emote && r.state.owned.includes(`emote:${r.emote}:mat`));
  const all = migratePlayer({ ...s, owned: [...newPlayer().owned, 'emote:happy:mat', 'emote:cool:mat', 'emote:wow:mat', 'emote:cry:mat'] });
  const d = OPS.claimMasteryReward(all, 'mat', 5);
  assert.equal(d.emote, undefined);
  assert.equal(d.dupCash, P.MASTERY_MYSTERY_DUP_CASH);
  assert.equal(d.state.gems - all.gems, P.MASTERY_MYSTERY_DUP_CASH);
});
test('nivel 10 da el estilo DORADO de cada personaje (Mat, Net, Flo) y se entrega a quien ya lo completó', () => {
  for (const skin of ['mat', 'net', 'flo', 'isa']) {
    const item = P.masteryStyleItem(skin);
    assert.equal(item, `color:dorado:${skin}`);
    const s = migratePlayer({ ...newPlayer(), mastery: { [skin]: P.MASTERY_MAX_POINTS }, masteryPending: { [skin]: [10] } });
    assert.ok(!s.owned.includes(item));
    const r = OPS.claimMasteryReward(s, skin, 10);
    assert.equal(r.styleGranted, true);
    assert.ok(r.state.owned.includes(item));
    assert.ok(migratePlayer({ ...newPlayer(), mastery: { [skin]: P.MASTERY_MAX_POINTS } }).owned.includes(item));
  }
});
test('Nxo Dorado se entrega al cobrar el nivel 10 y se conserva el desbloqueo antiguo', () => {
  const item = P.masteryStyleItem('nxo');
  const s = { ...newPlayer(), mastery: { nxo: P.MASTERY_MAX_POINTS - 1, mai: P.MASTERY_MAX_POINTS - 1 } };
  assert.ok(!OPS.awardMastery(s, 'mai').state.owned.includes(item));
  const max = OPS.awardMastery(s, 'nxo').state;
  assert.ok(!max.owned.includes(item));
  const reloaded = migratePlayer(max);
  assert.ok(!reloaded.owned.includes(item));
  const result = OPS.claimMasteryReward(reloaded, 'nxo', 10);
  assert.equal(result.styleGranted, true);
  const claimed = result.state;
  assert.equal(claimed.owned.filter((id) => id === item).length, 1);
  assert.equal(OPS.claimMasteryReward(claimed, 'nxo', 10).given, false);
  const alreadyOwned = OPS.claimMasteryReward({ ...reloaded, owned: [...reloaded.owned, item] }, 'nxo', 10);
  assert.equal(alreadyOwned.given, true);
  assert.equal(alreadyOwned.styleGranted, false);
  assert.equal(alreadyOwned.state.owned.filter((id) => id === item).length, 1);
  const saved = migratePlayer({ ...s, mastery: { nxo: P.MASTERY_MAX_POINTS } });
  assert.ok(saved.owned.includes(item));
  assert.equal(OPS.claimMasteryReward(saved, 'nxo', 10).given, false);
  assert.equal(saved.gems, s.gems);
  assert.equal(migratePlayer(saved).owned.filter((id) => id === item).length, 1);
});
test('los pendientes sobreviven a la carga y se pueden cobrar en cualquier orden', () => {
  let s = newPlayer();
  for (let i = 0; i < 7; i++) s = OPS.awardMastery(s, 'nxo').state;
  const loaded = migratePlayer({ ...s, masteryPending: { nxo: [1, 2, 2, 3, 4, 0], mai: [1] } });
  assert.deepEqual(loaded.masteryPending, { nxo: [1, 2, 3] });
  const claimed = OPS.claimMasteryReward(loaded, 'nxo', 3);
  assert.deepEqual(claimed.state.masteryPending, { nxo: [1, 2] });
  assert.deepEqual(loaded.masteryPending, { nxo: [1, 2, 3] });
});
test('lo guardado se valida: ids desconocidos fuera, puntos acotados', () => {
  const s = migratePlayer({ ...JSON.parse(JSON.stringify(newPlayer())), mastery: { nxo: 99999, mai: -4, x: 5, 'mal': 'a' } });
  assert.equal(s.mastery.nxo, P.MASTERY_MAX_POINTS);
  assert.equal(s.mastery.mai, undefined);
  assert.equal(s.mastery.x, undefined);
  const c = clonePlayer(s);
  c.mastery.nxo = 1;
  assert.equal(s.mastery.nxo, P.MASTERY_MAX_POINTS);
});
test('ZONA por personaje: los Rayos son de la cuenta, los atributos de cada personaje', () => {
  let s = newPlayer();
  s.zone.rays = 5;
  s = OPS.upgradeZoneStat(s, 'speed', 'nxo').state;
  s = OPS.upgradeZoneStat(s, 'speed', 'mai').state;
  s = OPS.upgradeZoneStat(s, 'speed', 'mai').state;
  assert.equal(s.zone.rays, 2);
  assert.equal(Z.zoneStatsOf(s.zone, 'nxo').speed, 1);
  assert.equal(Z.zoneStatsOf(s.zone, 'mai').speed, 2);
  assert.equal(Z.zoneStatsOf(s.zone, 'nueva').speed, 0);
});
test('ZONA: sin Rayos no sube y cada atributo tiene su tope por personaje', () => {
  const s = newPlayer();
  assert.equal(OPS.upgradeZoneStat(s, 'speed', 'nxo').error, 'not_enough_rays');
  let t = newPlayer();
  t.zone.rays = Z.ZONE_STAT_MAX + 5;
  for (let i = 0; i < Z.ZONE_STAT_MAX; i++) t = OPS.upgradeZoneStat(t, 'agility', 'nxo').state;
  assert.equal(OPS.upgradeZoneStat(t, 'agility', 'nxo').error, 'stat_maxed');
  assert.ok(OPS.upgradeZoneStat(t, 'agility', 'mai').ok); // el otro personaje aún puede
});
test('migración: los atributos de ZONA guardados antes pasan al personaje inicial (Nxo)', () => {
  const old = JSON.parse(JSON.stringify(newPlayer()));
  old.zone = { rays: 3, stats: { strength: 4, speed: 2, precision: 0, agility: 7, resistance: 1 } };
  const s = migratePlayer(old);
  assert.equal(s.zone.rays, 3);
  assert.equal(Z.zoneStatsOf(s.zone, 'nxo').agility, 7);
  assert.equal(Z.zoneStatsOf(s.zone, 'mai').agility, 0);
});
test('migración: el formato nuevo (por personaje) se conserva y se valida', () => {
  const old = JSON.parse(JSON.stringify(newPlayer()));
  old.zone = { rays: 1, stats: { nxo: { strength: 99, speed: 3 }, mai: { precision: 5 }, 'MAL ID!': { speed: 9 } } };
  const s = migratePlayer(old);
  assert.equal(Z.zoneStatsOf(s.zone, 'nxo').strength, Z.ZONE_STAT_MAX);
  assert.equal(Z.zoneStatsOf(s.zone, 'nxo').speed, 3);
  assert.equal(Z.zoneStatsOf(s.zone, 'mai').precision, 5);
  assert.equal(Object.keys(s.zone.stats).length, 2);
});
// (21-11-2026) APUESTA del 2v2 (domain/coins2v2.ts): x1 / x2 multiplican lo que ganas y lo que arriesgas; el x2 solo si se puede cubrir; nunca bajo 0
const C2 = await import('../src/domain/coins2v2.ts');
test('MONEDAS 2v2: x1 = +30 / -15 / -30 y x2 lo duplica', () => {
  const s = newPlayer();
  s.coins2v2 = 100;
  assert.equal(C2.apply2v2Result(s, 'win', 1).delta, 30);
  assert.equal(C2.apply2v2Result(s, 'loss', 1).delta, -15);
  assert.equal(C2.apply2v2Result(s, 'surrender', 1).delta, -30);
  assert.equal(C2.apply2v2Result(s, 'win', 2).delta, 60);
  assert.equal(C2.apply2v2Result(s, 'loss', 2).delta, -30);
  assert.equal(C2.apply2v2Result(s, 'surrender', 2).delta, -60);
});
test('MONEDAS 2v2: el x2 solo vale con monedas para cubrirlo y nunca baja de 0', () => {
  const poor = newPlayer();
  poor.coins2v2 = 20; // menos de los 30 que arriesga el x2
  assert.equal(C2.effectiveBet2v2(20, 2), 1);
  assert.equal(C2.apply2v2Result(poor, 'win', 2).delta, 30); // se aplica como x1
  assert.equal(C2.apply2v2Result(poor, 'surrender', 1).after, 0); // -30 con 20 → 0, no negativo
  assert.equal(C2.stakes2v2(0)[0].affordable, true); // el x1 siempre se puede elegir (si no, sin monedas 2v2 no se podría empezar)
  assert.equal(C2.stakes2v2(29)[1].affordable, false);
  assert.equal(C2.stakes2v2(30)[1].affordable, true);
});
console.log(`${ok} pruebas OK`);
