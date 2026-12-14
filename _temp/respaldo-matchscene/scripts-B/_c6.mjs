import fs from 'node:fs';
import { SCENE } from './_bhelp.mjs';
const f = 'src/scenes/match/ui/bindMatchUi.ts';
fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
let t = fs.readFileSync(SCENE, 'utf8');
const a = t.indexOf('  /** (paso 7) enlaza el árbitro con la interfaz de este partido');
const b = t.indexOf('\n  }\n', t.indexOf('tests: false, // para que el primer enlace', a)) + 4;
if (a < 0 || b < 4) throw new Error('bindUi');
t = t.slice(0, a) + `  /** (paso 7) enlaza el árbitro con la interfaz de este partido (match/ui/bindMatchUi.ts: cómo se muestra y su opacidad, también los fundidos) */
  private bindUi() {
    const l9 = this.guide === 'l9';
    bindMatchUi(this.ui, {
      hud: this.hud, joy: this.joy, dash: this.dashBtn, smash: this.smashBtn, serveNormal: this.serveNormalBtn, serveSpin: this.serveSpinBtn,
      emotes: this.emotes, surrender: this.surrenderBtn, auto: this.autoBtn, comboHud: this.comboHud, backdrop: this.controlsBackdrop,
      // el grupo "pruebas": el de personaje y el de COMBO del rival, solo en el nivel 9; PRUEBA, prueba de DUELO y estrellas, ocultos
      tests: [[this.skinBtn, l9], [this.rivalComboBtn, l9], [this.testBtn, false], [this.duelTestBtn, false], [this.skyMeBtn, false]],
    });
  }
` + t.slice(b);
t = t.replace("import { UiArbiter } from './match/ui/UiArbiter';", "import { UiArbiter } from './match/ui/UiArbiter';\nimport { bindMatchUi } from './match/ui/bindMatchUi';");
fs.writeFileSync(SCENE, t);
