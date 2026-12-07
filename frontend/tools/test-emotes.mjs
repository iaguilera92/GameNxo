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

const { EMOTES, equippedEmotes, MAX_EQUIPPED_EMOTES } = await import('../src/domain/emotes.ts');
const { migratePlayer } = await import('../src/domain/migrate.ts');
const { toggleEquippedEmote } = await import('../src/domain/operations.ts');
const { clonePlayer, newPlayer } = await import('../src/domain/player.ts');

function profile() {
  const player = newPlayer('nxo');
  player.owned.push('skin:mai', 'emote:happy', 'emote:cool', 'emote:wow', 'emote:cry', 'emote:shades:nxo', 'emote:treasure:nxo');
  return player;
}

test('el perfil anterior usa sus emotes desbloqueados, con un máximo de seis', () => {
  const old = migratePlayer(JSON.parse(JSON.stringify(profile())));
  assert.deepEqual(equippedEmotes(old, 'nxo'), EMOTES);
  assert.equal(equippedEmotes(old, 'nxo').length, MAX_EQUIPPED_EMOTES);
  assert.deepEqual(equippedEmotes(old, 'mai'), ['happy', 'cool', 'wow', 'cry']);
});

test('la última selección se hereda usando las variantes legendarias de cada personaje', () => {
  const player = profile();
  player.owned.push('emote:shades:mai');
  const result = toggleEquippedEmote(player, 'nxo', 'happy');
  assert.ok(result.ok);
  assert.deepEqual(equippedEmotes(player, 'nxo'), EMOTES);
  assert.deepEqual(equippedEmotes(result.state, 'nxo'), EMOTES.slice(1));
  assert.deepEqual(equippedEmotes(result.state, 'mai'), ['cool', 'wow', 'cry', 'shades']);
  assert.equal(toggleEquippedEmote(result.state, 'mai', 'treasure').error, 'not_owned');
  assert.equal(toggleEquippedEmote(result.state, 'gus', 'happy').error, 'not_owned');
  const added = toggleEquippedEmote(result.state, 'nxo', 'happy');
  assert.deepEqual(equippedEmotes(added.state, 'nxo'), [...EMOTES.slice(1), 'happy']);
});

test('cada personaje guarda su selección y los demás heredan la última editada tras recargar', () => {
  const player = profile();
  player.owned.push('skin:mat');
  const nxo = toggleEquippedEmote(player, 'nxo', 'happy');
  const mai = toggleEquippedEmote(nxo.state, 'mai', 'cool');
  const saved = migratePlayer(JSON.parse(JSON.stringify(mai.state)));
  assert.deepEqual(equippedEmotes(saved, 'nxo'), EMOTES.slice(1));
  assert.deepEqual(equippedEmotes(saved, 'mai'), ['wow', 'cry']);
  assert.deepEqual(equippedEmotes(saved, 'mat'), ['wow', 'cry']);
});

test('el guardado conserva la lista vacía y depura duplicados y emotes ajenos', () => {
  const player = profile();
  player.equipped.emotes = {
    nxo: [],
    mai: ['cool', 'shades', 'cool', 'inventado', 'happy'],
    gus: ['happy'],
  };
  const saved = migratePlayer(JSON.parse(JSON.stringify(player)));
  assert.deepEqual(equippedEmotes(saved, 'nxo'), []);
  assert.deepEqual(equippedEmotes(saved, 'mai'), ['cool', 'happy']);
  assert.deepEqual(saved.equipped.emotes, { nxo: [], mai: ['cool', 'happy'] });
  assert.deepEqual(equippedEmotes(saved, 'mat'), []);
  const clone = clonePlayer(saved);
  clone.equipped.emotes.mai.pop();
  assert.deepEqual(saved.equipped.emotes.mai, ['cool', 'happy']);
});

test('un perfil anterior con una selección propia la usa como predeterminada', () => {
  const player = profile();
  player.equipped.emotes = { mai: ['cry', 'happy'] };
  const saved = migratePlayer(JSON.parse(JSON.stringify(player)));
  assert.deepEqual(equippedEmotes(saved, 'nxo'), ['cry', 'happy']);
});
