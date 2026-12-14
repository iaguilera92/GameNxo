const fs = require('fs');
const f = 'tools/test-defensive-moves.mjs';
let s = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const a = s.indexOf("test('VOLTERETA: sale y llega");
const b = s.indexOf("test('PATINAJE: sale rápido");
s = s.slice(0, a) + `test('lado: hacia +y = +1, hacia -y = -1, sin movimiento lateral = +1', () => {
  assert.equal(flipSide(A, B), 1);
  assert.equal(flipSide(B, A), -1);
  assert.equal(flipSide(A, { x: 400, y: A.y }), 1);
});
` + s.slice(b);
s = s.replace('// Pruebas de los defensivos VOLTERETA y PATINAJE', '// Pruebas del defensivo PATINAJE (cambio 985: sin VOLTERETA)')
 .replace("import { FLIP, SKATE, flipPose, flipSide,", "import { SKATE, flipSide,")
 .replace('assert.ok(FLIP.airMin < FLIP.airMax && SKATE.minT < SKATE.maxT);', 'assert.ok(SKATE.minT < SKATE.maxT);');
fs.writeFileSync(f, s);
