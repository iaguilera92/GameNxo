import fs from 'node:fs';
import { ed, SCENE } from './_bhelp.mjs';
let t = fs.readFileSync(SCENE, 'utf8');
const a = t.indexOf('  /** (02-12-2026) botones ocultos mientras el rival vuela ¡A LAS ESTRELLAS! (cada uno con su visibilidad de antes, para devolverla) */');
const b = t.indexOf('  skyLaunch(a: Actor, remote = false) {');
if (a < 0 || b < 0 || b < a) throw new Error('bloque apoc/sky');
const NEW = `  /**
   * (14-12-2026, usuario) APOCALIPSIS: mientras dura su cinemática se ocultan los controles (joystick, ESPECIAL, DEFENSIVO, barra del COMBO,
   * emotes, los botones chicos y el marcador, que tapaba las nubes). Los dos teléfonos (también la víctima). También el COMBO dividido.
   * (paso 7, C) todo por el árbitro ('apocUi'): con \`fadeMs\` (COMBO dividido) se van y vuelven SUAVE (el árbitro hace el fundido; el joystick
   * y los emotes, de golpe). Al soltar vuelve solo lo que nadie más oculta, con la opacidad que toque (antes se guardaba y se devolvía).
   */
  private apocHideUi(on: boolean, fadeMs = 0) {
    if (on) {
      if (this.ui.has('apocUi')) return;
      this.joy.release();
      this.ui.set('apocUi', { hud: 0, joystick: false, emotes: false, serveBtns: false, dash: false, smash: false, surrender: false, auto: false, comboHud: false, tests: false, backdrop: false, fadeMs });
      return;
    }
    this.ui.release('apocUi', fadeMs);
  }
  /** (02-12-2026) botones y marcador ocultos mientras el rival vuela ¡A LAS ESTRELLAS! (paso 7, C: por el árbitro, 'sky') */
  private skyHideUi(on: boolean) {
    if (on) {
      if (this.ui.has('sky')) return;
      this.ui.set('sky', { hud: 0, serveBtns: false, dash: false, smash: false, emotes: false, surrender: false, auto: false, comboHud: false });
      return;
    }
    this.ui.release('sky');
  }
  /** (paso 7) enlaza el árbitro con la interfaz de este partido: cómo se muestra / oculta y su opacidad (también los fundidos) */
  private bindUi() {
    const alpha = (o: { setAlpha(a: number): unknown } | undefined) => (a: number) => o?.setAlpha(a);
    const l9 = this.guide === 'l9';
    const tests: [{ setVisible(v: boolean): unknown; setAlpha(a: number): unknown } | undefined, boolean][] = [
      [this.skinBtn, l9], [this.rivalComboBtn, l9], [this.testBtn, false], [this.duelTestBtn, false], [this.skyMeBtn, false],
    ];
    this.ui.bindControls({
      hud: { show: (on) => this.hud.setVisible(on), alpha: alpha(this.hud) },
      joystick: { show: (on) => this.joy.setHidden(!on), alpha: (a) => this.joy.setDim(a) },
      dash: { show: (on) => this.dashBtn.setVisible(on), alpha: alpha(this.dashBtn) },
      smash: { show: (on) => this.smashBtn.setVisible(on), alpha: alpha(this.smashBtn) },
      serveNormal: { show: (on) => this.serveNormalBtn.setVisible(on), alpha: alpha(this.serveNormalBtn) },
      serveSpin: { show: (on) => this.serveSpinBtn.setVisible(on), alpha: alpha(this.serveSpinBtn) },
      emotes: { show: (on) => this.emotes.setVisible(on), alpha: (a) => this.emotes.setAlpha(a) },
      surrender: { show: (on) => this.surrenderBtn.setVisible(on), alpha: alpha(this.surrenderBtn) },
      auto: { show: (on) => this.autoBtn?.setVisible(on), alpha: alpha(this.autoBtn) },
      comboHud: { show: (on) => this.comboHud.setVisible(on), visible: () => this.comboHud.visible },
      backdrop: { show: (on) => this.controlsBackdrop?.setVisible(on), alpha: alpha(this.controlsBackdrop) },
      // el grupo "pruebas": cada uno con su estado de siempre (el de personaje y el de COMBO del rival, solo en el nivel 9)
      tests: { show: (on) => { for (const [o, base] of tests) o?.setVisible(on && base); }, alpha: (a) => { for (const [o] of tests) o?.setAlpha(a); } },
    }, {
      hud: this.hud.visible, joystick: !this.joy.isHidden, dash: this.dashBtn.visible, smash: this.smashBtn.visible, serveNormal: false, serveSpin: false,
      emotes: true, surrender: this.surrenderBtn.visible, auto: !!this.autoBtn?.visible, comboHud: this.comboHud.visible, backdrop: !!this.controlsBackdrop?.visible,
      tests: false, // para que el primer enlace deje cada botón de prueba en su estado
    });
  }
`;
t = t.slice(0, a) + NEW + t.slice(b);
fs.writeFileSync(SCENE, t);
ed(SCENE, [["import { UiArbiter, type UiRequest, type VisKey } from './match/ui/UiArbiter';\n/** (paso 7, B) un control con opacidad (para los fundidos de apocHideUi) */\ntype FadeCtl = { visible: boolean; alpha: number; setAlpha(a: number): unknown };", "import { UiArbiter } from './match/ui/UiArbiter';"]]);
