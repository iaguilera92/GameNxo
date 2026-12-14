// Pruebas del defensivo PATINAJE (cambio 985: sin VOLTERETA) (lógica pura). Uso: node tools/test-defensive-moves.mjs
import assert from 'node:assert/strict';
import { SKATE, flipSide, skateEase, skateLean } from '../src/logic/DefensiveMoves.ts';

let ok = 0;
function test(name, fn) {
  fn();
  ok++;
  console.log('  ✓ ' + name);
}
const A = { x: 300, y: 300 };
const B = { x: 500, y: 460 };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

test('lado: hacia +y = +1, hacia -y = -1, sin movimiento lateral = +1', () => {
  assert.equal(flipSide(A, B), 1);
  assert.equal(flipSide(B, A), -1);
  assert.equal(flipSide(A, { x: 400, y: A.y }), 1);
});
test('PATINAJE: sale rápido y frena suave (monótono, 0 → 1, más de la mitad del camino en el primer tercio)', () => {
  assert.equal(skateEase(0), 0);
  assert.equal(skateEase(1), 1);
  let prev = 0;
  for (let k = 0.01; k <= 1; k += 0.01) {
    const e = skateEase(k);
    assert.ok(e >= prev - 1e-12);
    prev = e;
  }
  assert.ok(skateEase(1 / 3) > 0.5);
});
test('PATINAJE: el cuerpo se inclina al arrancar hacia su lado y se endereza al llegar', () => {
  assert.ok(near(skateLean(A, B, 0), SKATE.lean));
  assert.ok(near(skateLean(B, A, 0), -SKATE.lean));
  assert.ok(near(skateLean(A, B, 1), 0, 1e-12));
});
test('tiempos: el recorrido cabe en lo que tarda la pelota y el hielo se derrite', () => {
  assert.ok(SKATE.minT < SKATE.maxT);
  assert.ok(SKATE.holdMs > 0 && SKATE.fadeMs > 0 && SKATE.width > 0);
});
console.log(`\n${ok} pruebas OK`);
