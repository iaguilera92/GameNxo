// Pruebas del guion de la ULTI LEGENDARIA BOLA DE ENERGÍA (logic/EnergyRally.ts, 17-11-2026). Uso: node tools/test-energy-rally.mjs
// Los módulos de src importan sin extensión (Vite): este cargador añade ".ts" al resolver.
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
const E = await import('../src/logic/EnergyRally.ts');
const { COURT, NET_X } = await import('../src/config.ts');
const { SHOP_ITEMS } = await import('../src/domain/shopCatalog.ts');
const P = await import('../src/domain/infernoPowers.ts');

let ok = 0;
const test = (name, fn) => {
  fn();
  ok++;
  console.log(`  ✓ ${name}`);
};
const a = { x: 420, y: 380 };
const v = { x: 980, y: 450 };

test('mismo guion con la misma semilla (los dos teléfonos ven lo mismo)', () => {
  assert.deepEqual(E.planEnergyRally(a, v, 1234), E.planEnergyRally(a, v, 1234));
});
test('3 estiradas del rival en lados alternos; la última lo deja tendido', () => {
  for (const seed of [1, 7, 99, 4242, 99990]) {
    const p = E.planEnergyRally(a, v, seed);
    const dives = p.shots.filter((s) => s.side);
    assert.equal(dives.length, E.ENERGY_RALLY.returns);
    for (let i = 1; i < dives.length; i++) assert.equal(dives[i].side, -dives[i - 1].side);
    assert.deepEqual(dives.map((d) => !!d.lie), [false, false, true]);
    // golpes alternos y el último es la bola final
    p.shots.forEach((s, i) => assert.equal(s.by, i % 2 === 0 ? 'att' : 'vic'));
    assert.equal(p.shots.at(-1).final, true);
    assert.equal(p.shots.filter((s) => s.final).length, 1);
  }
});
test('se quedan donde están (17-11-2026): el que lanza en su sitio y el rival en su fila', () => {
  const p = E.planEnergyRally(a, v, 5);
  assert.deepEqual(p.att, a);
  assert.deepEqual(p.vic, v);
  assert.ok(p.att.x < NET_X && p.vic.x > NET_X);
  // el rival solo se mueve de lado (su x no cambia en todo el peloteo)
  const o = { x: 0, y: 0 };
  for (let t = 0; t <= p.endMs; t += 50) assert.equal(E.victimAt(p, t, o).x, v.x);
});
test('cerca de una banda: la 1.ª estirada va hacia el centro', () => {
  const p = E.planEnergyRally(a, { x: 980, y: COURT.top + 10 }, 9);
  assert.equal(p.shots.find((s) => s.side).side, 1);
  const q = E.planEnergyRally(a, { x: 980, y: COURT.bottom - 10 }, 9);
  assert.equal(q.shots.find((s) => s.side).side, -1);
});
test('las devoluciones del rival botan antes de llegar (como en PERSONALIZAR)', () => {
  const p = E.planEnergyRally(a, v, 21);
  const o = { x: 0, y: 0, z: 0 };
  for (const s of p.shots.filter((s) => s.by === 'vic')) {
    assert.ok(s.bounce);
    E.shotBallAt(s, s.t0 + s.tb * (s.t1 - s.t0), o);
    assert.ok(Math.abs(o.z) < 1e-6 && o.x < NET_X, 'bota en el campo del que lanza');
  }
});
test('tiempos encadenados y fin = llegada de la bola final', () => {
  const p = E.planEnergyRally(a, v, 77);
  // (17-11-2026) antes de la bola final, la pausa en que crece (growMs)
  for (let i = 1; i < p.shots.length; i++) assert.equal(p.shots[i].t0, p.shots[i - 1].t1 + (p.shots[i].final ? E.ENERGY_RALLY.growMs : 0));
  assert.equal(p.endMs, p.shots.at(-1).t1);
  assert.ok(p.endMs < 6000, `peloteo corto: ${p.endMs} ms`);
});
test('la pelota sale de la raqueta y llega al punto (y pasa por encima de la red)', () => {
  const p = E.planEnergyRally(a, v, 3);
  const o = { x: 0, y: 0, z: 0 };
  for (const s of p.shots) {
    E.shotBallAt(s, s.t0, o);
    assert.deepEqual(o, { ...s.from });
    E.shotBallAt(s, s.t1, o);
    assert.ok(Math.abs(o.x - s.to.x) < 1e-6 && Math.abs(o.y - s.to.y) < 1e-6 && Math.abs(o.z - s.to.z) < 1e-6);
    // a la altura de la red
    const u = (NET_X - s.from.x) / (s.to.x - s.from.x);
    E.shotBallAt(s, s.t0 + u * (s.t1 - s.t0), o);
    assert.ok(o.z > 60, `pasa la red alta: ${o.z}`);
  }
});
test('el rival: en su sitio, estirado al contacto y tendido al final (donde le pega la bola)', () => {
  const p = E.planEnergyRally(a, v, 11);
  const o = { x: 0, y: 0 };
  assert.deepEqual(E.victimAt(p, 0, o), { x: p.vic.x, y: p.vic.y });
  const d0 = p.shots.find((s) => s.side);
  E.victimAt(p, d0.t1, o);
  assert.ok(Math.abs(o.y - (p.vic.y + d0.side * E.ENERGY_RALLY.diveBody)) < 1e-6);
  E.victimAt(p, p.endMs, o);
  assert.deepEqual(o, p.lie);
  assert.ok(Math.abs(p.hit.y - p.lie.y) < 1e-6);
});
test('espejo (vista del otro teléfono) ida y vuelta', () => {
  const q = E.mirrorP({ x: 300, y: 260 }, { x: 0, y: 0 });
  assert.deepEqual(E.mirrorP(q, { x: 0, y: 0 }), { x: 300, y: 260 });
  assert.equal(q.x, COURT.left + COURT.right - 300);
});
test('semilla dentro del límite del servidor (±1e5) y PRNG en [0, 1)', () => {
  const r = E.seeded(99990);
  for (let i = 0; i < 1000; i++) {
    const x = r();
    assert.ok(x >= 0 && x < 1);
  }
});
test('HURACÁN: mismos tiempos que la BOLA DE ENERGÍA y el guion de siempre de ida y vuelta', () => {
  for (const seed of [1, 77, 4242]) {
    const e = E.planEnergyRally(a, v, seed);
    const h = E.planHurricane(a, v, seed);
    assert.equal(h.endMs, e.endMs, 'termina a la vez');
    assert.deepEqual(E.planHurricane(a, v, seed), h, 'determinista');
    assert.equal(h.shots.at(-1).final, true);
    assert.equal(h.shots.filter((s) => s.final).length, 1);
    // el rival sale despedido hacia el fondo y queda tendido donde le pega el smash
    const o = { x: 0, y: 0 };
    E.victimAt(h, 0, o);
    assert.deepEqual(o, h.vic);
    E.victimAt(h, h.endMs, o);
    assert.ok(o.x >= h.vic.x && Math.abs(o.x - h.lie.x) < 1e-6 && Math.abs(o.y - h.lie.y) < 1e-6);
    // el tornado lo sube hasta la pelota y vuelve al suelo al final
    assert.equal(E.attackerLiftAt(h, 0), 0);
    assert.equal(E.attackerLiftAt(h, h.lift.t1), h.lift.z);
    assert.ok(E.attackerLiftAt(h, h.endMs) < 1e-6);
    // la pelota del globito queda alta (smash a buena altura)
    const p = { x: 0, y: 0, z: 0 };
    E.shotBallAt(h.shots[1], h.shots[1].t1, p);
    assert.ok(p.z >= 200, `alto: ${p.z}`);
  }
});
test('HURACÁN: ULTI legendaria, solo dinero real, $59.990', () => {
  const it = SHOP_ITEMS.find((i) => i.id === 'inferno:hurricane');
  assert.ok(it);
  assert.equal(it.rarity, 'legendaria');
  assert.equal(it.realMoneyOnly, true);
  assert.equal(it.clp, 59990);
  assert.equal(P.isLegendaryInferno('hurricane'), true);
  // toda legendaria cuesta lo mismo
  for (const x of SHOP_ITEMS.filter((i) => i.rarity === 'legendaria')) assert.equal(x.clp, 59990, x.id);
});
test('BOLA DE ENERGÍA: ULTI legendaria, solo dinero real', () => {
  const it = SHOP_ITEMS.find((i) => i.id === 'inferno:energy');
  assert.ok(it);
  assert.equal(it.rarity, 'legendaria');
  assert.equal(it.realMoneyOnly, true);
  assert.equal(P.isLegendaryInferno('energy'), true);
  assert.equal(P.isLegendaryInferno('fire'), false);
});
test('HELICÓPTERO: aproximación, cuadro de impacto y caída en ambas hojas', () => {
  const h = E.planHurricane(a, v, 77);
  const p = E.planHurricane(a, v, 77, true);
  const [first, lob, smash] = p.shots;
  assert.deepEqual([first, p.knock, p.move], [h.shots[0], h.knock, h.move]);
  assert.deepEqual(lob.from, h.shots[1].from);
  assert.equal(lob.t0, p.knock.t1);
  assert.ok(p.move.t1 < p.lift.t0);
  assert.equal(p.lift.t1, lob.t1);
  const { hop } = p;
  assert.equal(hop.t1, lob.t1);
  assert.ok(hop.t0 < hop.spinAt && hop.spinAt < (hop.t0 + hop.t1) / 2);
  const { turnMs, spinMs, windupMs, swing1Ms } = E.HELICOPTER;
  assert.equal(turnMs, 190);
  assert.equal(hop.t1 - hop.spinAt, 2280);
  assert.equal(smash.t0 - hop.spinAt, spinMs + windupMs);
  const halfway = (hop.t0 + hop.t1) / 2;
  const at = E.attackerAt(p, halfway, {});
  assert.equal(at.x, hop.from.x + (hop.to.x - hop.from.x) * 0.75);
  assert.equal(at.y, hop.from.y + (hop.to.y - hop.from.y) * 0.75);
  assert.equal(E.attackerLiftAt(p, halfway), p.lift.z * 0.75);
  assert.deepEqual(E.attackerAt(p, smash.t0 - 1, {}), hop.to);
  assert.equal(E.attackerLiftAt(p, smash.t0 - 1), p.lift.z);
  assert.deepEqual(lob.to, smash.from);
  assert.equal(p.endMs, smash.t1);
  assert.equal(p.lift.down0, smash.t0 + swing1Ms);
  assert.equal(p.lift.down1 - p.lift.down0, 1000);
  assert.ok(E.attackerLiftAt(p, p.endMs) > 0);
  assert.equal(E.attackerLiftAt(p, p.lift.down1), 0);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => E.helicopterPose(turnMs * (i + 0.2) / 6).frame), [0, 1, 2, 3, 4, 5]);
  assert.equal(E.helicopterPose(1000).tilt, Math.PI / 2);
  const impact = spinMs + windupMs;
  assert.deepEqual(E.helicopterPose(spinMs), { frame: 5, tilt: Math.PI / 2 });
  assert.ok(E.helicopterPose(impact - 1).tilt < 0.02);
  assert.deepEqual([spinMs, impact - 1, impact, impact + swing1Ms, p.lift.down1 - hop.spinAt].map(t => E.helicopterPose(t).frame), [5, 5, 6, 7, 7]);
  assert.equal(E.helicopterPose(impact).tilt, 0);
  const revised = t => E.helicopterPose(t, true);
  for (const frame of [0, 1, 2, 3]) {
    assert.deepEqual(revised(turnMs * (frame + 0.2) / 4), { frame, tilt: Math.PI / 2, align: 0 });
  }
  assert.ok(Array.from({ length: spinMs }, (_, t) => revised(t).frame).every(frame => frame < 4));
  assert.equal(revised(1000).tilt, Math.PI / 2);
  assert.equal(revised(spinMs - 2 * turnMs).tilt, Math.PI / 2);
  assert.ok(Math.abs(revised(spinMs - turnMs).tilt - 3 * Math.PI / 4) < 0.001);
  assert.ok(revised(spinMs - 1).tilt > Math.PI - 0.001);
  assert.deepEqual(revised(spinMs), { frame: 4, tilt: Math.PI, align: 1 });
  assert.deepEqual(revised(impact - 1), { frame: 5, tilt: Math.PI, align: 1 });
  assert.deepEqual(revised(impact), { frame: 6, tilt: Math.PI, align: 1 });
  assert.equal(revised(impact + swing1Ms).frame, 7);
  assert.ok(Math.abs(revised(impact + swing1Ms + 130).tilt + Math.PI / 2) < 0.001);
  assert.equal(Math.abs(revised(p.endMs - hop.spinAt).tilt), 0);
  assert.equal(revised(p.endMs - hop.spinAt).align, 0);
  assert.equal(SHOP_ITEMS.find(i => i.id === 'inferno:helicopter')?.rarity, 'legendaria');
});

console.log(`\n${ok} pruebas OK`);
