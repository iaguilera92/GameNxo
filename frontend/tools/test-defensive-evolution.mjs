// Pruebas de la EVOLUCIÓN DEL DEFENSIVO (domain/defensiveEvolution.ts + serverOps 'defensivo.*' + informe del partido). Uso: node tools/test-defensive-evolution.mjs
// Los módulos de src/domain importan sin extensión (Vite): este cargador añade ".ts" al resolver.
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
const E = await import('../src/domain/defensiveEvolution.ts');
const { runOp } = await import('../src/domain/serverOps.ts');
const { applyDefensiveUses } = await import('../src/domain/matchRewards.ts');
const { newPlayer } = await import('../src/domain/player.ts');
const { migratePlayer } = await import('../src/domain/migrate.ts');
let ok = 0;
const test = (name, fn) => {
  fn();
  ok++;
  console.log(`  ✓ ${name}`);
};
const ctx = { now: Date.now(), rng: Math.random, server: true };
const withUses = (id, n) => ({ ...newPlayer(), defEvo: { [id]: { uses: n, claimed: 0 } } });
test('niveles por usos: 10, 30, 60, 100 y 150 acumulados', () => {
  assert.deepEqual([...E.DEF_EVO_TOTALS], [10, 30, 60, 100, 150]);
  assert.deepEqual([0, 9, 10, 29, 30, 59, 60, 99, 100, 149, 150].map(E.defEvoLevel), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5]);
});
test('los usos del partido suman con tope por partido y total', () => {
  let s = E.addDefensiveUses(newPlayer(), { dash: 12 });
  assert.equal(s.defEvo.dash.uses, 12);
  s = E.addDefensiveUses(s, { dash: 999 });
  assert.equal(s.defEvo.dash.uses, 12 + E.DEF_EVO.matchUseCap);
  for (let i = 0; i < 10; i++) s = E.addDefensiveUses(s, { dash: 999 });
  assert.equal(s.defEvo.dash.uses, E.DEF_EVO_MAX_USES);
});
test('un partido cuenta una sola vez (mismo id)', () => {
  const a = applyDefensiveUses(newPlayer(), 'm1', { dash: 5 }, 1000);
  const b = applyDefensiveUses(a, 'm1', { dash: 5 }, 2000);
  assert.equal(b.defEvo.dash.uses, 5);
  assert.equal(applyDefensiveUses(b, 'm2', { dash: 5 }, 3000).defEvo.dash.uses, 10);
});
test('cobrar: en orden, solo lo alcanzado, EXP y dinero (2 en el 3, 5 en el 5), idempotente', () => {
  let s = withUses('dash', 60);
  const gems0 = s.gems;
  assert.equal(E.defEvoClaimable(s, 'dash'), 1);
  assert.equal(runOp(s, 'defensivo.cobrar', ['dash', 2], ctx).state.defEvo.dash.claimed, 0); // no se salta el 1
  for (const n of [1, 2, 3]) {
    const r = runOp(s, 'defensivo.cobrar', ['dash', n], ctx);
    assert.ok(r.ok);
    s = r.state;
    assert.equal(s.defEvo.dash.claimed, n);
  }
  assert.equal(s.gems, gems0 + 2);
  const again = runOp(s, 'defensivo.cobrar', ['dash', 3], ctx).state;
  assert.equal(again.gems, s.gems);
  assert.equal(E.defEvoClaimable(s, 'dash'), null); // el 4 aún no se alcanzó
  assert.equal(runOp(s, 'defensivo.cobrar', ['dash', 4], ctx).state.defEvo.dash.claimed, 3);
});
test('nivel 5: 5 de dinero y la evolución se puede activar; antes no', () => {
  let s = withUses('blink', 150);
  assert.equal(runOp(s, 'defensivo.evolucion', ['blink', true], ctx).ok, false);
  const gems0 = s.gems;
  for (let n = 1; n <= 5; n++) s = runOp(s, 'defensivo.cobrar', ['blink', n], ctx).state;
  assert.equal(s.gems, gems0 + 2 + 5);
  assert.equal(E.defEvoActive(s, 'blink'), false);
  s = runOp(s, 'defensivo.evolucion', ['blink', true], ctx).state;
  assert.equal(E.defEvoActive(s, 'blink'), true);
  assert.equal(E.defEvoActive(s, 'dash'), false); // solo en ese defensivo
  s = runOp(s, 'defensivo.evolucion', ['blink', false], ctx).state;
  assert.equal(E.defEvoActive(s, 'blink'), false);
});
test('argumentos malos se rechazan; el informe del partido valida los usos', () => {
  const s = newPlayer();
  assert.equal(runOp(s, 'defensivo.cobrar', ['nope', 1], ctx).ok, false);
  assert.equal(runOp(s, 'defensivo.cobrar', ['dash', 'x'], ctx).ok, false);
  assert.equal(runOp(s, 'defensivo.evolucion', ['dash', 'si'], ctx).ok, false);
  const rep = { win: true, surrendered: false, rivalLeft: false, lan: false, doubles: false, eventos: false, ranked: false, tutorial: false, guide: null, l11: false, noBet: false, missions: [], missionList: null, missionsRequired: false, playerGames: 2, rivalGames: 0, bet2v2: 1, mvp: false, skin: 'nxo', tutBet: false };
  const good = runOp(s, 'partido.fin', ['pm-1', { ...rep, defUses: { dash: 7 } }], ctx);
  assert.ok(good.ok);
  assert.equal(good.state.defEvo.dash.uses, 7);
  assert.equal(runOp(s, 'partido.fin', ['pm-2', { ...rep, defUses: { inventado: 7 } }], ctx).ok, false);
  assert.equal(runOp(s, 'partido.fin', ['pm-3', { ...rep, defUses: { dash: 9999 } }], ctx).ok, false);
});
test('lo guardado se sanea: usos con tope, cobrado ≤ alcanzado, activa solo con el 5', () => {
  const s = migratePlayer({ ...newPlayer(), defEvo: { dash: { uses: 9999, claimed: 9, active: true }, blink: { uses: 5, claimed: 3, active: true }, inventado: { uses: 5, claimed: 0 } } });
  assert.deepEqual(s.defEvo.dash, { uses: 150, claimed: 5, active: true });
  assert.deepEqual(s.defEvo.blink, { uses: 5, claimed: 0 });
  assert.equal(s.defEvo.inventado, undefined);
});
console.log(`defensive-evolution: ${ok} pruebas OK`);