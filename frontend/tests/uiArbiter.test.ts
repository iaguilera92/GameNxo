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
  assert.deepEqual(ui.state(), { hud: 1, controlsDim: 1, backdropAlpha: 1, joystick: true, dash: true, smash: true, serveNormal: true, serveSpin: true, emotes: true, surrender: true, auto: true, comboHud: true, backdrop: true, tests: true });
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

// --- (paso 7, parte C, cambio 980) opacidad, fundidos y releaseCinematics
const bindAlpha = () => {
  const t = make();
  const vis: Record<string, boolean> = { hud: true, joystick: true, dash: true, smash: true, emotes: true };
  const alpha: Record<string, number> = { hud: 1, joystick: 1, dash: 1, smash: 1, emotes: 1 };
  const ctl = (k: string) => ({ show: (on: boolean) => { vis[k] = on; }, alpha: (a: number) => { alpha[k] = a; } });
  t.ui.bindControls({ hud: ctl('hud'), joystick: ctl('joystick'), dash: ctl('dash'), smash: ctl('smash'), emotes: ctl('emotes') }, { ...vis } as never);
  return { ...t, vis, alpha };
};

test('opacidad: controles a la más baja pedida; el bright / focus de la guía queda a 1', () => {
  const { ui, alpha } = bindAlpha();
  ui.set('ulti', { controlsDim: 0.35 });
  assert.equal(alpha.dash, 0.35);
  ui.set('guide:dim', { controlsDim: 0 });
  assert.equal(alpha.dash, 0); // la más baja
  ui.set('guide:focus', { focus: ['smash'] });
  assert.equal(alpha.smash, 1);
  ui.set('guide:joy', { bright: ['joy'] });
  assert.equal(alpha.joystick, 1);
  ui.release('guide:dim'); // (caso 1 del cambio 980) la guía se apaga con la ULTI en juego: siguen a 0,35
  assert.equal(alpha.dash, 0.35);
  ui.release('ulti');
  assert.equal(alpha.dash, 1);
});

test('fundido: el marcador se va con fadeMs y se oculta al terminar; vuelve con fundido desde 0', () => {
  const { ui, vis, alpha } = bindAlpha();
  ui.set('duelHud', { hud: 0, fadeMs: 400 });
  assert.equal(vis.hud, true); // todavía se ve mientras se funde
  ui.apply(200);
  assert.equal(alpha.hud, 0.5);
  ui.apply(200);
  assert.equal(vis.hud, false); // terminó: oculto
  ui.release('duelHud', 2000);
  assert.equal(vis.hud, true);
  assert.equal(alpha.hud, 0);
  ui.apply(1000);
  assert.equal(alpha.hud, 0.5);
  ui.apply(1000);
  assert.equal(alpha.hud, 1);
});

test('fundido: (caso 2 del cambio 980) tras el duelo con la guía encendida el marcador sube hasta 0,3, sin pasarse', () => {
  const { ui, alpha } = bindAlpha();
  ui.set('guide:hud', { hud: 0.3 });
  ui.set('duelHud', { hud: 0, fadeMs: 400 });
  ui.apply(400);
  ui.release('duelHud', 2000);
  ui.apply(2000);
  assert.equal(alpha.hud, 0.3);
});

test('fundido: el joystick y los emotes se van y vuelven de golpe aunque el pedido traiga fadeMs', () => {
  const { ui, vis, alpha } = bindAlpha();
  ui.set('apocUi', { joystick: false, emotes: false, dash: false, hud: 0, fadeMs: 280 });
  assert.equal(vis.joystick, false);
  assert.equal(vis.emotes, false);
  assert.equal(vis.dash, true); // el DEFENSIVO se funde
  ui.apply(280);
  assert.equal(vis.dash, false);
  assert.equal(alpha.dash, 1); // al ocultarse vuelve a su opacidad (como el onComplete de antes)
  ui.release('apocUi', 280);
  assert.equal(vis.joystick, true);
  assert.equal(alpha.dash, 0); // vuelve desde 0
  ui.apply(280);
  assert.equal(alpha.dash, 1);
});

test('fundido: otro que oculta durante la vuelta suave gana (no se vuelve a mostrar lo que otro oculta)', () => {
  const { ui, vis } = bindAlpha();
  ui.set('apocUi', { dash: false });
  ui.release('apocUi', 280);
  ui.set('sky', { dash: false });
  ui.apply(300);
  assert.equal(vis.dash, false);
});

test('releaseCinematics: suelta las cinemáticas (no la guía) y deja las que siguen activas', () => {
  const { ui, vis } = bindAlpha();
  ui.set('sky', { hud: 0 });
  ui.set('apocUi', { joystick: false });
  ui.set('guide:hud', { hud: 0.3 });
  ui.releaseCinematics(['apocUi']); // el APOCALIPSIS sigue
  assert.ok(!ui.has('sky'));
  assert.ok(ui.has('apocUi'));
  assert.ok(ui.has('guide:hud'));
  assert.equal(vis.joystick, false);
  assert.equal(ui.state().hud, 0.3);
  ui.releaseCinematics();
  assert.equal(vis.joystick, true);
});

test('resync: la barra del COMBO que se ocultó sola vuelve a pedirse y se escribe', () => {
  const t = make();
  let shown = true;
  let writes = 0;
  t.ui.bindControls({ comboHud: { show: (on: boolean) => { shown = on; writes++; }, visible: () => shown } }, { comboHud: true });
  t.ui.set('comboHud', { comboHud: true });
  shown = false; // la barra se ocultó sola (absorber)
  t.ui.resync('comboHud');
  t.ui.set('comboHud', { comboHud: true });
  assert.equal(shown, true);
  assert.equal(writes, 1);
});
