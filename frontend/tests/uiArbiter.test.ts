// (paso 7, docs/ANALISIS-PARTIR-MATCHSCENE.md C.6) prueba pura, sin Phaser: las reglas de composición del árbitro de interfaz.
// Correr desde frontend/:  npx tsx --test tests/uiArbiter.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UiArbiter, composeBoost, composeOpacity, composeVisible, type BoostTarget } from '../src/scenes/match/ui/UiArbiter';

const make = () => {
  const player: BoostTarget = {};
  const ball: BoostTarget = { depthBoost: 0 };
  const bot: BoostTarget = {};
  const ally: BoostTarget = {};
  return { player, ball, bot, ally, ui: new UiArbiter({ player: () => player, ball: () => ball, bot: () => bot }) };
};

test('reglas sueltas: opacidad = la más baja, visible = Y lógico, realce = el más alto', () => {
  assert.equal(composeOpacity([]), 1);
  assert.equal(composeOpacity([1, 0.35, 0.6]), 0.35);
  assert.equal(composeVisible([]), true);
  assert.equal(composeVisible([true, false, true]), false);
  assert.equal(composeBoost([]), 0);
  assert.equal(composeBoost([0, 6000, 9003]), 9003);
});

test('realce: se escribe al pedir y al soltar queda el más alto de los que siguen', () => {
  const { ui, player, ball } = make();
  ui.set('guide', { playerBoost: 6000, ballBoost: 0 });
  assert.equal(player.depthBoost, 6000);
  assert.equal(ball.depthBoost, 0);
  ui.set('combo', { playerBoost: 6000, ballBoost: 6000 });
  assert.equal(ball.depthBoost, 6000); // el más alto
  ui.release('guide');
  assert.equal(player.depthBoost, 6000); // el COMBO sigue
  ui.release('combo');
  assert.equal(player.depthBoost, 0);
  assert.equal(ball.depthBoost, 0);
});

test('realce: soltar no devuelve un valor viejo (el error de guardar y restaurar)', () => {
  const { ui, player } = make();
  ui.set('slow', { playerBoost: 6000 }); // TIEMPO LENTO
  ui.set('combo', { playerBoost: 6000 }); // antes: el COMBO guardaba 6000 para devolverlo
  ui.release('slow'); // TIEMPO LENTO termina durante la pausa
  ui.release('combo'); // al terminar la pausa ya nadie pide: 0 (antes quedaba 6000 pegado)
  assert.equal(player.depthBoost, 0);
});

test('realce: un 0 pedido no baja lo que otro pide (la guía con el rival oscurecido durante otro realce)', () => {
  const { ui, bot } = make();
  ui.set('defDim', { rivalBoost: 6000 });
  ui.set('guide', { rivalBoost: 0 });
  assert.equal(bot.depthBoost, 6000);
  ui.release('defDim');
  assert.equal(bot.depthBoost, 0);
});

test('realce: otros actores (2v2) y el mismo nombre reemplaza su pedido', () => {
  const { ui, ally, ball } = make();
  ui.set('combo', { boosts: [[ally, 6000]], ballBoost: 6000 });
  assert.equal(ally.depthBoost, 6000);
  ui.set('combo', { ballBoost: 6000 }); // el nuevo pedido ya no nombra al compañero
  assert.equal(ally.depthBoost, 0);
  assert.equal(ball.depthBoost, 6000);
  assert.ok(ui.has('combo'));
  ui.release('combo');
  assert.ok(!ui.has('combo'));
  ui.release('combo'); // soltar dos veces no hace nada
  assert.equal(ball.depthBoost, 0);
});

test('realce: solo escribe si cambia (lo que escribe directo, hoy el APOCALIPSIS, no se pisa por pedir lo mismo)', () => {
  const { ui, ball } = make();
  ui.set('slow', { ballBoost: 6000 });
  ball.depthBoost = 9003; // escritura directa
  ui.apply(16); // apply no toca el realce
  assert.equal(ball.depthBoost, 9003);
  ui.set('slow', { ballBoost: 6000 }); // pedir de nuevo: el compuesto (6000) es distinto del actual: se escribe
  assert.equal(ball.depthBoost, 6000);
});

test('interfaz: opacidad la más baja, visible con Y lógico, y el focus de la guía queda a 1 y visible', () => {
  const { ui } = make();
  assert.deepEqual(ui.state(), { hud: 1, controlsDim: 1, joystick: true, dash: true, smash: true, serveNormal: true, serveSpin: true, emotes: true });
  ui.set('apoc', { hud: 0, controlsDim: 0, smash: false, dash: false, joystick: false });
  ui.set('guide', { controlsDim: 0.35, focus: ['smash'] });
  const s = ui.state();
  assert.equal(s.hud, 0);
  assert.equal(s.controlsDim, 0); // la más baja
  assert.equal(s.dash, false); // alguien lo oculta
  assert.equal(s.joystick, false);
  assert.equal(s.smash, true); // la guía lo enseña: visible aunque el APOCALIPSIS lo oculte
  assert.equal(ui.controlAlpha('smash'), 1); // y a 1
  assert.equal(ui.controlAlpha('dash'), 0);
  ui.release('apoc');
  assert.equal(ui.state().controlsDim, 0.35);
  assert.equal(ui.state().dash, true);
});

test('reset: partido nuevo sin pedidos ni escrituras', () => {
  const { ui, player } = make();
  ui.set('combo', { playerBoost: 6000 });
  ui.reset();
  assert.equal(player.depthBoost, 6000); // reset no escribe (los actores son nuevos en el partido nuevo)
  assert.ok(!ui.has('combo'));
  assert.equal(ui.boostOf(player), 0);
});

// --- (paso 7, parte B, cambio 979) visibilidad de los controles
const bind = () => {
  const t = make();
  const log: string[] = [];
  const vis: Record<string, boolean> = { joystick: true, dash: true, smash: true, serveNormal: false, serveSpin: false, emotes: true };
  const set = (k: string) => (on: boolean) => {
    vis[k] = on;
    log.push(`${k}=${on}`);
  };
  t.ui.set('serve', { serveNormal: false, serveSpin: false });
  t.ui.bindControls({ joystick: set('joystick'), dash: set('dash'), smash: set('smash'), serveNormal: set('serveNormal'), serveSpin: set('serveSpin'), emotes: set('emotes') }, { ...vis } as never);
  return { ...t, vis, log };
};

test('visible: el saque es el estado base y otra fuente que oculta gana (Y lógico)', () => {
  const { ui, vis, log } = bind();
  assert.deepEqual(log, []); // al enlazar no reescribe lo que ya está así
  ui.set('serve', { serveNormal: true, serveSpin: false, dash: false, smash: false }); // sacas
  assert.equal(vis.serveNormal, true);
  assert.equal(vis.dash, false);
  ui.set('guide:l8', { serveNormal: false, joystick: false });
  assert.equal(vis.serveNormal, false);
  ui.set('serve', { serveNormal: false, serveSpin: false, dash: true, smash: true }); // ya sacaste
  assert.equal(vis.dash, true);
  ui.release('guide:l8'); // vuelve lo que dice el saque AHORA (antes: lo de antes de ocultar)
  assert.equal(vis.serveNormal, false);
  assert.equal(vis.joystick, true);
});

test('visible: soltar una fuente no muestra lo que otra sigue ocultando (COMBO después del duelo)', () => {
  const { ui, vis } = bind();
  ui.set('duel', { joystick: false, dash: false, smash: false });
  ui.set('combo', { joystick: false });
  ui.release('duel');
  assert.equal(vis.joystick, false); // el COMBO lo sigue ocultando
  assert.equal(vis.dash, true);
  ui.release('combo');
  assert.equal(vis.joystick, true);
});

test('visible: el focus de la guía muestra aunque otro oculte, y al soltarlo vuelve lo de los demás', () => {
  const { ui, vis } = bind();
  ui.set('apocUi', { smash: false, dash: false });
  ui.set('guide:focus', { focus: ['smash'] });
  assert.equal(vis.smash, true);
  assert.equal(vis.dash, false);
  ui.release('guide:focus');
  assert.equal(vis.smash, false);
  ui.release('apocUi');
  assert.equal(vis.smash, true);
});

test('visible: solo escribe cuando cambia (pedir lo mismo cada cuadro no toca los controles)', () => {
  const { ui, log } = bind();
  ui.set('guide:l9c', { joystick: false });
  ui.set('guide:l9c', { joystick: false });
  ui.apply(16);
  ui.apply(16);
  assert.deepEqual(log, ['joystick=false']);
});

test('visible: serveBtns vale para los dos botones de saque si no se nombran por separado', () => {
  const { ui, vis } = bind();
  ui.set('serve', { serveNormal: true, serveSpin: true });
  ui.set('end', { serveBtns: false });
  assert.equal(vis.serveNormal, false);
  assert.equal(vis.serveSpin, false);
});

test('visible: reset olvida los controles (partido nuevo: no escribe sobre los viejos)', () => {
  const { ui, log } = bind();
  ui.reset();
  ui.set('combo', { joystick: false });
  assert.deepEqual(log, []);
});
