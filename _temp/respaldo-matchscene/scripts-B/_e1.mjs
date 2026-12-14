import { ed, SCENE } from './_bhelp.mjs';
ed(SCENE, [
  // duelHideButtons: los emotes al árbitro; RENDIRSE y AUTO siguen como estaban (no son de esta parte)
  [`  private duelHidden: { surrender: boolean; emotes: boolean; auto: boolean } | null = null;
  duelHideButtons(hide: boolean) {
    const em = this.emotes?.button;
    if (hide) {
      if (this.duelHidden) return;
      this.duelHidden = { surrender: this.surrenderBtn.visible, emotes: !!em?.visible, auto: !!this.autoBtn?.visible };
      this.surrenderBtn.setVisible(false);
      em?.setVisible(false);
      this.autoBtn?.setVisible(false);
      return;
    }
    const h = this.duelHidden;
    if (!h) return;
    this.duelHidden = null;
    this.surrenderBtn.setVisible(h.surrender);
    em?.setVisible(h.emotes);
    this.autoBtn?.setVisible(h.auto);
  }`, `  private duelHidden: { surrender: boolean; auto: boolean } | null = null;
  duelHideButtons(hide: boolean) {
    if (hide) {
      if (this.duelHidden) return;
      this.duelHidden = { surrender: this.surrenderBtn.visible, auto: !!this.autoBtn?.visible };
      this.surrenderBtn.setVisible(false);
      this.ui.set('duelBtns', { emotes: false }); // (paso 7, B) los EMOTES, por el árbitro
      this.autoBtn?.setVisible(false);
      return;
    }
    const h = this.duelHidden;
    if (!h) return;
    this.duelHidden = null;
    this.surrenderBtn.setVisible(h.surrender);
    this.ui.release('duelBtns');
    this.autoBtn?.setVisible(h.auto);
  }`],
  // duelControls: sin guardar y restaurar
  [`  private duelCtl: { joy: boolean; dash: boolean; smash: boolean } | null = null;
  private duelControls(hide: boolean, joyOnly = false) {
    if (hide) {
      if (this.duelCtl) return;
      this.duelCtl = { joy: !this.joy.isHidden, dash: this.dashBtn.visible, smash: this.smashBtn.visible };
      this.joy.release();
      this.joy.setHidden(true);
      this.dashBtn.setVisible(false);
      this.smashBtn.setVisible(false);
      return;
    }
    const c = this.duelCtl;
    if (!c) return;
    if (c.joy) this.joy.setHidden(false);
    if (joyOnly) return;
    this.duelCtl = null;
    if (c.dash) this.dashBtn.setVisible(true);
    if (c.smash) this.smashBtn.setVisible(true);
  }`, `  // (paso 7, B) por el árbitro ('duel'): al soltar queda lo que pidan los demás (antes se guardaba y se devolvía lo de antes del duelo)
  private duelControls(hide: boolean, joyOnly = false) {
    if (hide) {
      if (this.ui.has('duel')) return;
      this.joy.release();
      this.ui.set('duel', { joystick: false, dash: false, smash: false });
      return;
    }
    if (!this.ui.has('duel')) return;
    if (joyOnly) this.ui.set('duel', { dash: false, smash: false }); // vuelve el joystick para elegir el lado del globo
    else this.ui.release('duel');
  }`],
  ["  comboControlsHidden = false;\n", ''],
  // create: el estado base del saque y los controles
  [`    this.serveNormalBtn.show(false);
    this.serveSpinBtn.show(false);
`, `    this.serveNormalBtn.show(false);
    this.serveSpinBtn.show(false);
    // (paso 7, B) desde aquí la visibilidad del joystick, DEFENSIVO, ESPECIAL, saque y emotes la decide el árbitro; el saque es el estado base
    this.ui.set('serve', { serveNormal: false, serveSpin: false });
    this.ui.bindControls({
      joystick: (on) => this.joy.setHidden(!on),
      dash: (on) => this.dashBtn.setVisible(on),
      smash: (on) => this.smashBtn.setVisible(on),
      serveNormal: (on) => this.serveNormalBtn.setVisible(on),
      serveSpin: (on) => this.serveSpinBtn.setVisible(on),
      emotes: (on) => this.emotes.setVisible(on),
    }, { joystick: !this.joy.isHidden, dash: this.dashBtn.visible, smash: this.smashBtn.visible, serveNormal: false, serveSpin: false, emotes: true });
`],
  // entranceWalk
  ["    this.joy.setHidden(true); // (cambio 834, usuario) sin joystick hasta que los dos terminan de caminar", "    this.ui.set('intro', { joystick: false }); // (cambio 834, usuario) sin joystick hasta que los dos terminan de caminar"],
  ["      if (!this.tut.controlsHidden()) this.joy.setHidden(false);", "      this.ui.release('intro'); // (paso 7, B) si la guía (nivel 8) lo oculta, sigue oculto"],
  // COMBO
  [`      this.joy.setHidden(true);
      // (14-12-2026) ESPECIAL y DEFENSIVO se van SUAVE con la pantalla dividida (apocHideUi en startComboSplit), no de golpe aquí
      this.comboControlsHidden = true;
      this.ui.set('combo', { playerBoost: 6000, ballBoost: 6000 }); // (paso 7) tú y la pelota sobre el oscurecido (lo suelta clearComboPause)`,
   `      // (14-12-2026) ESPECIAL y DEFENSIVO se van SUAVE con la pantalla dividida (apocHideUi en startComboSplit), no de golpe aquí
      // (paso 7) sin joystick; tú y la pelota sobre el oscurecido (lo suelta clearComboPause)
      this.ui.set('combo', { joystick: false, playerBoost: 6000, ballBoost: 6000 });`],
  [`    this.ui.release('combo');
    if (this.comboControlsHidden) {
      this.joy.setHidden(false);
      this.dashBtn.setVisible(!this.tut.powerButtonsHidden());
      this.smashBtn.setVisible(!this.tut.powerButtonsHidden());
      this.comboControlsHidden = false;
    }
`, `    // (paso 7, B) también el joystick: vuelve si nadie más lo oculta (la guía del nivel 9, el duelo…); DEFENSIVO y ESPECIAL no los ocultaba
    this.ui.release('combo');
`],
  // setServeUi: estado base
  [`    const lesson = this.guideServeLesson();
    this.serveNormalBtn.show(on && lesson !== 'tap' && lesson !== 'spin');
    // EFECTO PELOTA (saque con efecto) bloqueado por nivel: su botón no sale
    this.serveSpinBtn.show(on && (lesson === 'spin' || this.unlocked('spin')));
    this.dashBtn.setVisible(!on);
    this.smashBtn.setVisible(!on);`, `    const lesson = this.guideServeLesson();
    const normal = on && lesson !== 'tap' && lesson !== 'spin';
    // EFECTO PELOTA (saque con efecto) bloqueado por nivel: su botón no sale
    const spin = on && (lesson === 'spin' || this.unlocked('spin'));
    // (paso 7, B) el saque es el ESTADO BASE de los botones (el árbitro: si otra fuente los oculta, siguen ocultos)
    this.ui.set('serve', { serveNormal: normal, serveSpin: spin, dash: !on, smash: !on });
    // lo de ServeButton.show que no es visibilidad: el botón que sale se reinicia, el que se va pierde el brillo
    for (const [b, v] of [[this.serveNormalBtn, normal], [this.serveSpinBtn, spin]] as const) {
      if (v) b.resetState();
      else b.setCue(false);
    }`],
  // fin del partido
  [`  private hideMatchUi() {
    this.joy.release();
    this.joy.enabled = false;
    this.emotes.setVisible(false);`, `  private hideMatchUi() {
    this.joy.release();
    this.joy.enabled = false;
    this.ui.set('end', { emotes: false }); // (paso 7, B)
    // (paso 7, B) al terminar el fundido de abajo, los controles quedan ocultos por el árbitro: nada que se suelte después los vuelve a mostrar
    this.time.delayedCall(250, () => this.ui.set('end', { joystick: false, dash: false, smash: false, serveNormal: false, serveSpin: false, emotes: false }));`],
]);
