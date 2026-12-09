// Pruebas de las REACCIONES (domain/emotes.ts). (09-12-2026) Ninguna es compartida: cada una es `emote:<id>:<personaje>`.
// Uso: node tools/test-emotes.mjs (Node 22+)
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

const { equippedEmotes, ownedEmoteVariants, MAX_EQUIPPED_EMOTES } = await import('../src/domain/emotes.ts');
const { migratePlayer } = await import('../src/domain/migrate.ts');
const { toggleEquippedEmote } = await import('../src/domain/operations.ts');
const { newPlayer } = await import('../src/domain/player.ts');

test('tener la RISA de NXO no desbloquea la de MAI', () => {
  const p = newPlayer('nxo');
  p.owned.push('skin:mai', 'emote:happy:nxo');
  assert.deepEqual(ownedEmoteVariants(p.owned), [{ kind: 'happy', skin: 'nxo' }]);
  assert.ok(toggleEquippedEmote(p, 'happy', 'nxo').ok);
  assert.equal(toggleEquippedEmote(p, 'happy', 'mai').error, 'not_owned');
});

test('perfil anterior: los emotes comunes compartidos pasan a ser del personaje equipado', () => {
  const p = newPlayer('nxo');
  p.owned.push('skin:mai', 'emote:happy', 'emote:cry', 'emote:shades');
  p.equipped.skin = 'mai';
  const saved = migratePlayer(JSON.parse(JSON.stringify(p)));
  assert.ok(saved.owned.includes('emote:happy:mai') && saved.owned.includes('emote:cry:mai'));
  assert.ok(saved.owned.includes('emote:shades:nxo'));
  assert.ok(!saved.owned.some((x) => x === 'emote:happy' || x === 'emote:happy:nxo'));
});

test('sin selección guardada: primero las del personaje, máximo seis', () => {
  const p = newPlayer('nxo');
  p.owned.push('emote:happy:mai', 'emote:cool:nxo', 'emote:wow:nxo', 'emote:cry:nxo', 'emote:happy:nxo', 'emote:shades:nxo', 'emote:treasure:nxo', 'emote:cry:mai');
  const list = equippedEmotes(p, 'nxo');
  assert.equal(list.length, MAX_EQUIPPED_EMOTES);
  assert.ok(list.every((e) => e.skin === 'nxo'));
});

test('quitar y volver a poner una reacción', () => {
  const p = newPlayer('nxo');
  p.owned.push('emote:happy:nxo', 'emote:cool:nxo');
  const off = toggleEquippedEmote(p, 'happy', 'nxo');
  assert.deepEqual(equippedEmotes(off.state, 'nxo'), [{ kind: 'cool', skin: 'nxo' }]);
  const on = toggleEquippedEmote(off.state, 'happy', 'nxo');
  assert.deepEqual(equippedEmotes(on.state, 'nxo'), [{ kind: 'cool', skin: 'nxo' }, { kind: 'happy', skin: 'nxo' }]);
});

test('pase: la primera reacción sorpresa es la RISA de tu personaje (tutorial)', async () => {
  const { bpClaim, BP_SEASON } = await import('../src/domain/battlePass.ts');
  const tier = BP_SEASON.tiers.findIndex((t) => t.free.kind === 'mystery' && t.free.cat === 'emote' && !t.free.legend) + 1;
  const p = migratePlayer({ ...newPlayer('mai'), level: 50 });
  p.equipped.skin = 'mai';
  p.bp.xp = 1e9;
  const r = bpClaim(p, 'free', tier);
  assert.ok(r.ok, r.error);
  assert.equal(r.given.item, 'emote:happy:mai');
  assert.ok(r.state.owned.includes('emote:happy:mai'));
});
