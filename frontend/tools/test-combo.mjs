import assert from 'node:assert/strict';
import { COMBO, applyComboSpin, chargeCombo, comboGain, comboMasteryBonus, consumeCombo, newCombo } from '../src/logic/Combo.ts';

assert.equal(comboGain('normal'), 25);
assert.equal(comboGain('good'), 30);
const threeNormalHits = Array.from({ length: 3 }).reduce((combo) => chargeCombo(combo, 'normal'), newCombo());
assert.ok(threeNormalHits.energy < COMBO.max);
assert.equal(chargeCombo(threeNormalHits, 'normal').energy, COMBO.max);
assert.equal(comboGain('perfect'), 35);
assert.equal(comboGain('defensive'), 5);
assert.equal(comboGain('charged'), 8);
assert.equal(comboGain('chargedMax'), 10);
assert.equal(comboGain('dropZero'), 5);
assert.equal(comboGain('maxLob'), 6);
assert.equal(comboGain('ability'), 0);
assert.equal(chargeCombo(newCombo(), 'perfect').energy, 35);
assert.equal(chargeCombo({ energy: 95, used: false }, 'perfect').energy, COMBO.max);
assert.deepEqual(consumeCombo({ energy: 100, used: false }), { energy: 0, used: true });
assert.equal(chargeCombo({ energy: 0, used: true }, 'perfect').energy, 0);
assert.equal(COMBO.effectiveness(0), 0.7);
assert.equal(comboMasteryBonus(2), 20);
assert.equal(comboMasteryBonus(10), 100);
assert.equal(comboMasteryBonus(11), 100);
assert.equal(COMBO.effectiveness(2), 0.84);
assert.equal(COMBO.effectiveness(10), 1.4);
assert.equal(COMBO.pauseMs, 1000);
for (const vx of [-600, 600]) {
  const ball = { x: 600, y: 400, vx, vy: 0 };
  const target = { x: ball.x + vx, y: 500 };
  applyComboSpin(ball, target, COMBO.effectiveness(0));
  assert.ok(ball.ay > 2 * 260); // más que el saque perfecto con efecto
  assert.equal(ball.y + ball.vy + ball.ay / 2, target.y);
}
console.log('✓ reglas de Combo OK');
