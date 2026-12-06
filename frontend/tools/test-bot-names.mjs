import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

const hook = `
export async function resolve(spec, ctx, next) {
  if ((spec.startsWith('./') || spec.startsWith('../')) && !/\\.[cm]?[jt]s$/.test(spec)) {
    try { return await next(spec + '.ts', ctx); } catch {}
  }
  return next(spec, ctx);
}`;
register('data:text/javascript,' + encodeURIComponent(hook), import.meta.url);

const { BOT_NAMES, nextLocalBotNames, pickBotNames } = await import('../src/ai/botNames.ts');
const { botNamesFor } = await import('../src/net/doubles.ts');
const { validUsername } = await import('../src/domain/operations.ts');

test('el catálogo incluye alias variados sin duplicados ni recortes', () => {
  assert.equal(new Set(BOT_NAMES.map((name) => name.toLowerCase())).size, BOT_NAMES.length);
  for (const alias of ['(Gaspi)', 'Ibaii', 'Xokkas', 'Aauron', 'Tu vieja', 'Elvis', 'Me llaman Romeo', 'Panda XD', 'balticaman', 'el_nico']) {
    assert.ok(BOT_NAMES.includes(alias));
  }
  assert.ok(BOT_NAMES.every((name) => name.length <= 16));
  assert.equal(validUsername('el_nico'), 'el_nico');
});

test('el sorteo local evita el nombre del jugador y los bots de partidas recientes', () => {
  assert.deepEqual(pickBotNames(3, [' (GASPI) ', 'Ibaii'], () => 0), ['Xokkas', 'Aauron', 'Rubiius']);
  const recent = Array.from({ length: 7 }, () => nextLocalBotNames(3, 'el_nico')).flat();
  assert.equal(new Set(recent).size, 21);
  assert.ok(!recent.includes('el_nico'));
});

test('en 2v2 online ambos clientes pueden reconstruir dos alias distintos por sala', () => {
  const names = new Set();
  for (let i = 0; i < 128; i++) {
    const room = i.toString(16).padStart(6, '0');
    const pair = botNamesFor(room);
    assert.deepEqual(pair, botNamesFor(room));
    assert.notEqual(...pair);
    pair.forEach((name) => names.add(name));
  }
  assert.ok(names.size > 70);
});
