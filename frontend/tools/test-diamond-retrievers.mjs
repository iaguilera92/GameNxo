// Prueba de zonas, cuadros reales y tiempo de la recogida en Diamante. Uso: npx tsx tools/test-diamond-retrievers.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DIAMOND_RETRIEVER, diamondRetrieverForX } from '../src/fx/diamondRetrievers.ts';

for (const [x, expected] of [
  // (17-12-2026, usuario) los limites son las LINEAS DE SAQUE (0,538 de la mitad desde la red: x 387,1 y 892,9), no el medio de cada mitad
  [170, 2], [387, 2], [388, 0], [639, 0],
  [640, 1], [892, 1], [893, 3], [1110, 3], [1250, 3],
]) assert.equal(diamondRetrieverForX(x), expected, `pelota en x=${x}`);

for (const name of [
  'diamante-recoge-nino-red', 'diamante-recoge-nina-red', 'diamante-recoge-nina-fondo-espalda', 'diamante-recoge-nino-pared',
]) {
  const path = fileURLToPath(new URL(`../art/respaldo-png/assets/ambientes/${name}.png`, import.meta.url));
  const png = readFileSync(path);
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${name}: PNG válido`);
  assert.equal(png.readUInt32BE(16), 2172, `${name}: ancho de 8 cuadros`);
  assert.equal(png.readUInt32BE(20), 724, `${name}: alto de los cuadros`);
  assert.equal(Math.floor(2172 / 271), 8, `${name}: 8 cuadros cargables por Phaser`);
}

// La vuelta cabe entre la celebración y el saque siguiente (250 + splash 2000 + 100 ms).
const worstMs = 250 + DIAMOND_RETRIEVER.runMaxMs + 260
  + DIAMOND_RETRIEVER.liftMs + 120 + DIAMOND_RETRIEVER.returnMaxMs;
assert.ok(worstMs <= 2350, `la recogida tarda ${worstMs} ms y tapa el siguiente saque`);
console.log('Diamante: 9 posiciones, 4 hojas de 8 cuadros y recogida completa antes del próximo saque.');
