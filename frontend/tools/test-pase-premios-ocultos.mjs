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

const { BP_SEASON, bpClaim, mysteryPool } = await import('../src/domain/battlePass.ts');
const { newPlayer } = await import('../src/domain/player.ts');
const categories = ['charge', 'color', 'emote', 'style'];
const regularItems = categories.flatMap((cat) => mysteryPool(cat, false).map(({ item }) => item));
const legendaryItems = mysteryPool('emote', true).map(({ item }) => item);

function playerWithFullPass() {
  const player = newPlayer();
  player.level = 20;
  player.bp.season = BP_SEASON.id;
  player.bp.xp = BP_SEASON.tiers.length * BP_SEASON.xpPerTier;
  player.bp.premium = true;
  return player;
}

function assertNoCurrencyAward(player, result) {
  assert.ok(result.ok);
  assert.equal(result.dupCash, undefined);
  for (const key of ['gems', 'coins', 'coins2v2']) assert.equal(result.state[key], player[key]);
}

test('cada premio oculto prioriza su categoría y conserva las reacciones legendarias del Pase Premium', () => {
  for (const [index, tier] of BP_SEASON.tiers.entries()) {
    for (const track of ['free', 'prem']) {
      const reward = tier[track];
      if (reward.kind !== 'mystery') continue;
      const player = playerWithFullPass();
      const result = bpClaim(player, track, index + 1);
      assertNoCurrencyAward(player, result);
      assert.equal(result.given.kind, 'item');
      assert.ok(mysteryPool(reward.cat, !!reward.legend).some(({ item }) => item === result.given.item));
      assert.ok(result.state.owned.includes(result.given.item));
    }
  }
});

test('si la categoría está agotada, entrega un cosmético nuevo de otra categoría', () => {
  const tier = BP_SEASON.tiers.findIndex(({ free }) => free.kind === 'mystery' && free.cat === 'emote') + 1;
  const player = playerWithFullPass();
  const missing = regularItems.find((item) => item.startsWith('charge:') && !player.owned.includes(item));
  assert.ok(missing);
  player.owned.push(...regularItems.filter((item) => item !== missing && !player.owned.includes(item)));
  const result = bpClaim(player, 'free', tier);
  assertNoCurrencyAward(player, result);
  assert.equal(result.given.kind, 'item');
  assert.equal(result.given.item, missing);
  assert.ok(result.state.owned.includes(missing));
  assert.equal(bpClaim(result.state, 'free', tier).error, 'already_claimed');
});

test('una colección completa permite cerrar el premio oculto sin duplicados ni dinero', () => {
  const tier = BP_SEASON.tiers.findIndex(({ prem }) => prem.kind === 'mystery' && prem.legend) + 1;
  const player = playerWithFullPass();
  player.owned = [...new Set([...player.owned, ...regularItems, ...legendaryItems])];
  const result = bpClaim(player, 'prem', tier);
  assertNoCurrencyAward(player, result);
  assert.equal(result.given.kind, 'mystery');
  assert.deepEqual(result.state.owned, player.owned);
  assert.equal(bpClaim(result.state, 'prem', tier).error, 'already_claimed');
});

test('las casillas que ofrecen dinero siguen acreditando el importe indicado', () => {
  const index = BP_SEASON.tiers.findIndex(({ free }) => free.kind === 'cash');
  const player = playerWithFullPass();
  const reward = BP_SEASON.tiers[index].free;
  const result = bpClaim(player, 'free', index + 1);
  assert.ok(result.ok);
  assert.deepEqual(result.given, reward);
  assert.equal(result.state.gems, player.gems + reward.amount);
});
