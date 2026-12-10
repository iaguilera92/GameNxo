// Pruebas de la rotación de la Tienda (domain/shopRotation.ts). Uso: node tools/test-shop-rotation.mjs
// Los módulos de src/domain importan sin extensión (Vite): este cargador añade ".ts" al resolver.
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
const R = await import('../src/domain/shopRotation.ts');
const { SHOP_ITEMS } = await import('../src/domain/shopCatalog.ts');
const { newPlayer } = await import('../src/domain/player.ts');
const { equipSkin } = await import('../src/domain/operations.ts');
let ok = 0;
const test = (name, fn) => {
  fn();
  ok++;
  console.log(`  ✓ ${name}`);
};
const HOUR = 3600_000;
const t0 = Date.UTC(2026, 10, 15, 15, 0); // 12:00 en Chile (verano)
const ids = (kind, now) => R.shopOffers(kind, now).map((i) => i.id);
// los DEFENSIVOS de mascota (petOnly) no rotan: solo se venden en MASCOTAS
const count = (kind) => SHOP_ITEMS.filter((i) => i.kind === kind && i.available && !i.petOnly).length;

test('cada categoría con rotación muestra 3 (o los que haya)', () => {
  for (const kind of ['charge', 'smash', 'defensive', 'inferno']) assert.equal(R.shopOffers(kind, t0).length, Math.min(3, count(kind)), kind);
});
test('cada rotación de ULTI rebaja una sola carta y nunca una legendaria', () => {
  for (let i = 0; i < 12; i++) {
    const offers = R.shopOffers('inferno', t0 + i * 24 * HOUR);
    const deals = offers.filter((item) => item.discount);
    assert.equal(deals.length, 1);
    const [deal] = deals;
    const base = SHOP_ITEMS.find((item) => item.id === deal.id);
    assert.notEqual(deal.rarity, 'legendaria');
    assert.deepEqual(deal.discount, { percent: 30, originalPrice: base.price, originalClp: base.clp });
    assert.equal(deal.price, Math.round(base.price * 0.7));
    assert.equal(deal.clp, R.offerClp(base.clp));
  }
});
test('la oferta en pesos baja al precio terminado en 90: nunca cobra más que el −30 %', () => {
  assert.deepEqual([1490, 1990, 2490, 2790].map(R.offerClp), [990, 1390, 1690, 1890]);
  for (const it of SHOP_ITEMS.filter(R.discountable)) {
    const p = R.offerClp(it.clp);
    assert.equal(p % 100, 90, it.id);
    assert.ok(p <= Math.round(it.clp * 0.7) && p > it.clp * 0.6, `${it.id}: ${p}`);
  }
});
test('los legendarios nunca tienen rebaja; solo ULTI, ZONA y EFECTO PELOTA', () => {
  for (const it of SHOP_ITEMS) {
    if (it.rarity === 'legendaria') assert.equal(R.discountable(it), false, it.id);
    if (R.discountable(it)) assert.ok(['inferno', 'zone', 'style'].includes(it.kind), it.id);
  }
});
test('la ULTI cobra el precio de la oferta y rechaza una cotización distinta', () => {
  const player = { ...newPlayer(), level: 20, gems: 10_000 };
  const deal = R.shopOffers('inferno', t0, player).find((item) => item.discount);
  assert.equal(R.purchaseOffered(player, deal.id, t0, { price: deal.price + 1 }).error, 'price_changed');
  const bought = R.purchaseOffered(player, deal.id, t0, { price: deal.price });
  assert.ok(bought.ok);
  assert.equal(bought.state.gems, player.gems - deal.price);
  assert.equal(R.shopOffers('inferno', t0, { ...bought.state, keep: [deal.id] }).find((item) => item.discount).id, deal.id);
});
test('EFECTO PELOTA no rota: están todos los que se venden', () => {
  assert.equal(R.shopOffers('style', t0).length, count('style'));
  assert.equal(R.offersChangeIn('style', t0), null);
});
test('solo Tulipanes y Corazones tienen descuento en Efecto Pelota', () => {
  const deals = R.shopOffers('style', t0).filter((item) => item.discount);
  assert.deepEqual(deals.map(({ id }) => id), ['style:tulip', 'style:hearts']);
  for (const deal of deals) {
    assert.equal(deal.rarity, 'epica');
    assert.equal(deal.discount.percent, 30);
    assert.equal(deal.price, Math.round(deal.discount.originalPrice * 0.7));
    assert.equal(deal.clp, R.offerClp(deal.discount.originalClp));
    const player = { ...newPlayer(), level: 20, gems: deal.price };
    const bought = R.purchaseOffered(player, deal.id, t0, { price: deal.price });
    assert.ok(bought.ok);
    assert.equal(bought.state.gems, 0);
  }
});

test('Isa ocupa un espacio fijo y los demás personajes pasan por el segundo', () => {
  const rotating = SHOP_ITEMS.filter((item) => item.kind === 'skin' && item.available && item.id !== 'skin:isa');
  const seen = new Set();
  let now = t0;
  for (let i = 0; i < rotating.length; i++) {
    const offered = ids('skin', now);
    assert.equal(offered.length, 2);
    assert.equal(offered[0], 'skin:isa');
    assert.ok(R.isOnSale('skin:isa', now));
    seen.add(offered[1]);
    now += R.rotationWindow(now, 24).nextMs + 1000;
  }
  assert.deepEqual(seen, new Set(rotating.map((item) => item.id)));
  const rerolled = R.rerollShop({ ...newPlayer(), gems: 1000 }, 'skin', t0);
  assert.ok(rerolled.ok);
  const after = R.shopOffers('skin', t0, rerolled.state).map((item) => item.id);
  assert.equal(after[0], 'skin:isa');
  assert.notEqual(after[1], ids('skin', t0)[1]);
});

test('Isa se compra con billetes y se puede equipar después', () => {
  const player = { ...newPlayer(), gems: 120 };
  assert.equal(equipSkin(player, 'isa').error, 'not_owned');
  const bought = R.purchaseOffered(player, 'skin:isa', t0);
  assert.ok(bought.ok);
  assert.equal(bought.state.gems, 0);
  assert.equal(R.purchaseOffered(bought.state, 'skin:isa', t0).error, 'already_owned');
  const equipped = equipSkin(bought.state, 'isa');
  assert.ok(equipped.ok);
  assert.equal(equipped.state.equipped.skin, 'isa');
});
test('CARGANDO GOLPE tiene 3: se ven todas siempre y el contador sale igual (21-11-2026)', () => {
  if (count('charge') <= 3) {
    assert.notEqual(R.offersChangeIn('charge', t0), null);
    assert.deepEqual(ids('charge', t0), ids('charge', t0 + 13 * HOUR));
  }
});
test('la misma hora da lo mismo (igual para todos)', () => {
  assert.deepEqual(ids('smash', t0), ids('smash', t0 + 1000));
});
test('ESPECIAL y DEFENSIVO cambian cada 12 h; ULTI cada 24 h', () => {
  const w12 = R.rotationWindow(t0, 12);
  const w24 = R.rotationWindow(t0, 24);
  assert.ok(w12.nextMs > 0 && w12.nextMs <= 12 * HOUR);
  assert.ok(w24.nextMs > 0 && w24.nextMs <= 25 * HOUR);
  const a = R.rotationWindow(t0 + w12.nextMs + 1000, 12);
  assert.equal(a.id, w12.id + 1);
  const b = R.rotationWindow(t0 + w24.nextMs + 1000, 24);
  assert.equal(b.id, w24.id + 1);
  assert.ok(R.rotationWindow(t0 + 1000, 12).id === w12.id);
});
test('al cambiar de ventana se ven otros (ningún cambio deja lo mismo)', () => {
  for (const [kind, hours] of [['smash', 12], ['defensive', 12], ['inferno', 24]]) {
    let now = t0;
    let prev = ids(kind, now).join();
    for (let i = 0; i < 12; i++) {
      now += R.rotationWindow(now, hours).nextMs + 1000;
      const cur = ids(kind, now).join();
      assert.notEqual(cur, prev, `${kind} ventana ${i}`);
      prev = cur;
    }
  }
});
test('con el tiempo salen todos los ítems de la categoría', () => {
  for (const [kind, hours] of [['smash', 12], ['defensive', 12], ['inferno', 24]]) {
    const seen = new Set();
    let now = t0;
    for (let i = 0; i < 12; i++) {
      for (const id of ids(kind, now)) seen.add(id);
      now += R.rotationWindow(now, hours).nextMs + 1000;
    }
    assert.equal(seen.size, count(kind), kind);
  }
});
test('purchaseOffered rechaza lo que no está en la Tienda ahora y deja pasar lo que sí', () => {
  const s = newPlayer();
  s.gems = 1000;
  s.level = 20;
  const shown = new Set(ids('smash', t0));
  const hidden = SHOP_ITEMS.find((i) => i.kind === 'smash' && i.available && !shown.has(i.id));
  const visible = SHOP_ITEMS.find((i) => shown.has(i.id));
  assert.equal(R.purchaseOffered(s, hidden.id, t0).error, 'not_in_shop');
  assert.ok(R.purchaseOffered(s, visible.id, t0).ok);
});
test('ZONA: 2 a la vez, rotación diaria y contador sincronizado al reinicio', () => {
  assert.equal(R.shopOffers('zone', t0).length, Math.min(2, count('zone')));
  const remaining = R.offersChangeIn('zone', t0);
  assert.equal(remaining, R.rotationWindow(t0, 24).nextMs);
  assert.deepEqual(ids('zone', t0), ids('zone', t0 + remaining - 2000));
  const next = t0 + remaining + 2000;
  assert.notDeepEqual(ids('zone', t0), ids('zone', next));
  assert.ok(R.offersChangeIn('zone', next) > 23 * HOUR);
});
test('Zona rebaja un solo estilo épico por día y cobra el precio rebajado', () => {
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    const now = t0 + i * 24 * HOUR;
    const offers = R.shopOffers('zone', now);
    offers.forEach(({ id }) => seen.add(id));
    const deals = offers.filter((item) => item.discount);
    assert.equal(deals.length, 1);
    const [deal] = deals;
    assert.equal(deal.rarity, 'epica');
    assert.equal(deal.discount.percent, 30);
    const player = { ...newPlayer(), level: 20, gems: deal.price };
    const bought = R.purchaseOffered(player, deal.id, now, { price: deal.price });
    assert.ok(bought.ok);
    assert.equal(bought.state.gems, 0);
  }
  assert.equal(seen.size, count('zone'));
});
test('CAMBIO de ofertas: cobra 100, trae otros ítems y solo una vez por categoría y semana', () => {
  const s = { ...newPlayer(), gems: 250 };
  const before = ids('smash', t0);
  const r = R.rerollShop(s, 'smash', t0);
  assert.ok(r.ok);
  assert.equal(r.state.gems, 250 - R.REROLL_PRICE);
  const after = R.shopOffers('smash', t0, r.state).map((i) => i.id);
  assert.notDeepEqual(after, before); // otros ítems
  assert.equal(R.rerollShop(r.state, 'smash', t0 + 1000).error, 'already_rerolled');
  assert.equal(r.state.gems, 150);
  // otra categoría sí se puede cambiar esa semana
  assert.ok(R.rerollShop(r.state, 'defensive', t0 + 1000).ok);
});
test('CAMBIO: sin más ítems que mostrar o sin dinero no cobra', () => {
  const s = { ...newPlayer(), gems: 250 };
  assert.equal(R.rerollShop(s, 'style', t0).error, 'nothing_to_change');
  if (count('zone') <= 2) assert.equal(R.rerollShop(s, 'zone', t0).error, 'nothing_to_change');
  assert.equal(R.rerollShop({ ...s, gems: 99 }, 'smash', t0).error, 'not_enough_cash');
  assert.equal(s.gems, 250);
});
test('CAMBIO: lo que se ve ahora es lo comprable (purchaseOffered usa el cambio)', () => {
  const s = { ...newPlayer(), gems: 5000, level: 30 };
  const r = R.rerollShop(s, 'smash', t0);
  const shown = R.shopOffers('smash', t0, r.state)[0];
  const old = ids('smash', t0).find((id) => !R.shopOffers('smash', t0, r.state).some((o) => o.id === id));
  assert.ok(R.purchaseOffered(r.state, shown.id, t0).ok);
  assert.equal(R.purchaseOffered(r.state, old, t0).error, 'not_in_shop');
});
test('CAMBIO: se reinicia el lunes (semana siguiente se puede de nuevo y vuelve la rotación normal)', () => {
  const s = { ...newPlayer(), gems: 500 };
  const r = R.rerollShop(s, 'smash', t0);
  const nextWeek = t0 + 8 * 24 * HOUR;
  assert.equal(R.rerolledThisWeek(r.state, 'smash', nextWeek), false);
  assert.deepEqual(R.shopOffers('smash', nextWeek, r.state).map((i) => i.id), ids('smash', nextWeek));
  const again = R.rerollShop(r.state, 'smash', nextWeek);
  assert.ok(again.ok);
  assert.deepEqual(again.state.shopReroll.kinds, ['smash']); // de la semana nueva solo
});console.log(`${ok} pruebas OK`);
