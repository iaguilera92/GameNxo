import fs from 'node:fs';
import { ed, SCENE, DIR } from './_bhelp.mjs';
ed('src/ui/ComboHud.ts', [["  get isAbsorbing() { return this.absorbing; }", "  get isAbsorbing() { return this.absorbing; }\n  /** (paso 7, C) ¿se ve? (el árbitro de interfaz la vuelve a leer: mientras absorbe se muestra / oculta sola) */\n  get isShown() { return this.visible; }"]]);
let t = fs.readFileSync(SCENE, 'utf8');
t = t.replace(/this\.comboHud\.visible\b/g, 'this.comboHud.isShown');
t = t.replace(/(import \{[^}]*\bG6_FETCH_WAIT_MS\b)/, '$1, DUEL_HUD_OUT_MS, DUEL_HUD_BACK_MS');
if (!t.includes('DUEL_HUD_OUT_MS, DUEL_HUD_BACK_MS }') && !/DUEL_HUD_OUT_MS, DUEL_HUD_BACK_MS[,}]/.test(t)) {
  t = t.replace("import { UiArbiter } from './match/ui/UiArbiter';", "import { UiArbiter } from './match/ui/UiArbiter';\nimport { DUEL_HUD_OUT_MS, DUEL_HUD_BACK_MS } from './match/constants';");
}
fs.writeFileSync(SCENE, t);
const G = 'src/scenes/match/tutorial/GuideDim.ts';
ed(G, [
  ["        this.m.joy.setSpotlight(false);\n        this.m.setControlsDim(1);", "        this.m.joy.setSpotlight(false);\n        this.m.ui.release('guide:dim'); // (paso 7, C) controles: la opacidad que pidan los demás\n        this.m.ui.release('guide:joy');"],
  ["      this.m.joy.setSpotlight(false);\n      this.m.serveNormalBtn.setDepth(this.m.guideServeLesson() === 'direct' ? 5610 : 5000);", "      this.m.joy.setSpotlight(false);\n      this.m.ui.set('guide:joy', { bright: ['joy'] }); // (paso 7, C) el joystick entero en esta pausa (antes setSpotlight(false) le ponía 1)\n      this.m.serveNormalBtn.setDepth(this.m.guideServeLesson() === 'direct' ? 5610 : 5000);"],
  [`    this.m.joy.setSpotlight(true);
    // Los controles viven en la cámara UI, fuera del oscuro del mundo: se atenúan explícitamente.
    this.m.setControlsDim(0.35);`, `    this.m.joy.setSpotlight(true);
    this.m.ui.release('guide:joy');
    // Los controles viven en la cámara UI, fuera del oscuro del mundo: se atenúan explícitamente (paso 7, C: por el árbitro, más abajo)`],
  [`      this.m.ui.set('guide:focus', { focus: ['smash'] }); // (paso 7, B) visible aunque otro lo oculte (lo suelta tickGuide al irse el texto)
      this.m.smashBtn.setAlpha(1);
    }`, `      this.m.ui.set('guide:focus', { focus: ['smash'] }); // (paso 7, B) visible y a 1 aunque otro lo oculte (lo suelta tickGuide al irse el texto)
    }`],
  [`    this.m.serveNormalBtn.setDepth(serveNormalFocus ? 5610 : 5000).setAlpha(serveNormalFocus ? 1 : 0.35);
    this.m.serveSpinBtn.setDepth(serveSpinFocus ? 5610 : 5000).setAlpha(serveSpinFocus ? 1 : 0.35);`, `    this.m.serveNormalBtn.setDepth(serveNormalFocus ? 5610 : 5000);
    this.m.serveSpinBtn.setDepth(serveSpinFocus ? 5610 : 5000);`],
  [`    if (text === G9C_TEXT.intro || text === G9C_TEXT.tap) {
      this.m.setControlsDim(0);
      this.m.serveNormalBtn.setAlpha(0);
      this.m.serveSpinBtn.setAlpha(0);
    }`, `    // (paso 7, C) un pedido: controles a 0,35 (el saque que se enseña, a 1); con ¡COMBO PASIVA! / USA EL COMBO, todos a 0
    const comboText = text === G9C_TEXT.intro || text === G9C_TEXT.tap;
    this.m.ui.set('guide:dim', {
      controlsDim: comboText ? 0 : 0.35,
      bright: comboText ? [] : [...(serveNormalFocus ? ['serveNormal' as const] : []), ...(serveSpinFocus ? ['serveSpin' as const] : [])],
    });`],
  [" * ESCRIBE COMPARTIDO: m.guideDim, la visibilidad y la profundidad de los controles y botones. El realce (jugador, pelota, rival) lo pide al\n *      árbitro de interfaz (m.ui.set('guide' / 'guideMsg…'), release al apagarse).", " * ESCRIBE COMPARTIDO: m.guideDim, la profundidad de los controles y botones. Lo demás lo pide al árbitro de interfaz (m.ui): realce\n *      ('guide' / 'guideMsg…'), controles ocultos ('guide:l9c'), opacidad de los controles ('guide:dim', con el saque que se enseña a 1),\n *      el joystick entero en la pausa del saque ('guide:joy') y el botón que se enseña ('guide:focus'); release al apagarse."],
]);
ed(DIR, [
  [`    } else {
      this.m.ui.release('guide:focus'); // al irse el texto, el botón vuelve a lo que digan los demás
      this.m.smashBtn.setAlpha(this.m.controlsDim);
    }`, `    } else this.m.ui.release('guide:focus'); // al irse el texto, el botón vuelve a lo que digan los demás (también su opacidad)`],
  ["      this.m.smashBtn.setEnabled(true);\n      this.m.smashBtn.setAlpha(1);", "      this.m.smashBtn.setEnabled(true);"],
  [`    const hudAK = hudA * this.m.uiFade.k; // (14-12-2026) vuelve suave tras el COMBO dividido
    if (this.m.hud.alpha !== hudAK) this.m.hud.setAlpha(hudAK);`, `    this.m.ui.set('guide:hud', { hud: hudA }); // (paso 7, C) el árbitro: la más baja gana; la vuelta suave tras el COMBO dividido la hace su fundido`],
]);
ed('src/scenes/match/tutorial/levels/L9.ts', [["        b.setAlpha(1).setDepth(5610);", "        b.setDepth(5610);"]]);
ed('src/ui/Joystick.ts', [["    this.knob.setDepth(on ? 5611 : 5001);\n    this.setDim(on ? 2 : 1);", "    this.knob.setDepth(on ? 5611 : 5001);\n    // (paso 7, C) la opacidad (setDim) la decide el árbitro de interfaz del partido: antes se ponía 2 / 1 aquí y la guía la pisaba enseguida"]]);
