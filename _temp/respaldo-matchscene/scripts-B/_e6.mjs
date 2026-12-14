import { ed, SCENE } from './_bhelp.mjs';
ed(SCENE, [["    this.ui.set('end', { emotes: false }); // (paso 7, B)", "    this.ui.set('end', { emotes: false }); // (paso 7, B)\n    this.ui.release('guide:focus'); // el botón que enseñaba la guía tampoco queda a la vista"]]);
ed('tests/uiArbiter.test.ts', [
  ["  assert.deepEqual(ui.state(), { hud: 1, controlsDim: 1, joystick: true, dash: true, smash: true, serveBtns: true, emotes: true });", "  assert.deepEqual(ui.state(), { hud: 1, controlsDim: 1, joystick: true, dash: true, smash: true, serveNormal: true, serveSpin: true, emotes: true });"],
]);
