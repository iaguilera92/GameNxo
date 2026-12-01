import assert from 'node:assert/strict';
import { COMBO, chargeCombo, comboGain, consumeCombo, newCombo } from '../src/logic/Combo.ts';

assert.equal(comboGain('normal'), 20);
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
assert.equal(COMBO.effectiveness(5), 0.85);
assert.equal(COMBO.effectiveness(10), 1);
console.log('✓ reglas de Combo OK');
