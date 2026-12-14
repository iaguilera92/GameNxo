import { ed, DIR, HOOKS } from './_bhelp.mjs';
const T = 'src/scenes/match/tutorial/';
ed(T + 'levels/L6.ts', [
  [`  /** botones y emotes ocultos durante el zoom */
  g6UiHidden = false;

  private g6HideUi(hide: boolean) {
    if (this.g6UiHidden === hide) return;
    this.g6UiHidden = hide;
    this.m.duelHideButtons(hide); // RENDIRSE, EMOTES y AUTO
    this.m.joy.setHidden(hide);
    this.m.dashBtn.setVisible(!hide);
    this.m.smashBtn.setVisible(!hide);
  }`, `  /** (paso 7, B) por el árbitro ('guide:l6'): sin guardar si estaba oculta (antes g6UiHidden) */
  private g6HideUi(hide: boolean) {
    if (this.m.ui.has('guide:l6') === hide) return;
    this.m.duelHideButtons(hide); // RENDIRSE, EMOTES y AUTO
    if (hide) this.m.ui.set('guide:l6', { joystick: false, dash: false, smash: false });
    else this.m.ui.release('guide:l6');
  }`],
  [`    if (this.m.guide === 'l6') {
      // (27-11-2026) los botones que se ocultaron sin raqueta (P3) vuelven
      this.m.dashBtn.setVisible(true);
      this.m.smashBtn.setVisible(true);
    }`, `    // (27-11-2026) los botones que se ocultaron sin raqueta (P3) vuelven (paso 7, B: se suelta el pedido; vuelven si nadie más los oculta)
    this.m.ui.release('guide:l6racket');`],
  [`    if (this.m.dashBtn.visible === noR) this.m.dashBtn.setVisible(!noR);
    if (this.m.smashBtn.visible === noR) this.m.smashBtn.setVisible(!noR);`, `    if (noR) this.m.ui.set('guide:l6racket', { dash: false, smash: false }); // (paso 7, B)
    else this.m.ui.release('guide:l6racket');`],
]);
ed(T + 'levels/L8.ts', [
  [`  g8HideControls(hide: boolean) {
    if (hide === !!this.g8HiddenControls) return;
    this.m.joy.setHidden(hide);
    if (hide) {
      this.g8HiddenControls = [this.m.serveNormalBtn, this.m.serveSpinBtn, this.m.dashBtn, this.m.smashBtn, this.m.emotes.button, this.m.surrenderBtn, this.m.autoBtn]
        .filter((button) => button.visible);
      this.m.emotes.setVisible(false);
      for (const button of this.g8HiddenControls) button.setVisible(false);
    } else {
      for (const button of this.g8HiddenControls ?? []) button.setVisible(true);
      this.g8HiddenControls = null;
    }
  }`, `  g8HideControls(hide: boolean) {
    if (hide === !!this.g8HiddenControls) return;
    // (paso 7, B) joystick, saque, DEFENSIVO, ESPECIAL y emotes por el árbitro ('guide:l8'): al soltar queda lo que pidan los demás (antes
    // volvían los que estaban a la vista al ocultar, aunque el saque hubiera cambiado). RENDIRSE y AUTO siguen como estaban
    if (hide) {
      this.m.ui.set('guide:l8', { joystick: false, serveNormal: false, serveSpin: false, dash: false, smash: false, emotes: false });
      this.g8HiddenControls = [this.m.surrenderBtn, this.m.autoBtn].filter((button) => button.visible);
      for (const button of this.g8HiddenControls) button.setVisible(false);
    } else {
      this.m.ui.release('guide:l8');
      for (const button of this.g8HiddenControls ?? []) button.setVisible(true);
      this.g8HiddenControls = null;
    }
  }`],
]);
ed(DIR, [
  [`    if (this.l4.g4Point() === 1) {
      this.m.dashBtn.setVisible(false);
      this.m.smashBtn.setVisible(false);
      this.l4.g4HidBtns = true;
    } else if (this.l4.g4HidBtns && !this.m.serveUiOn()) {
      this.l4.g4HidBtns = false;
      this.m.dashBtn.setVisible(true);
      this.m.smashBtn.setVisible(true);
    }`, `    if (this.l4.g4Point() === 1) {
      this.m.ui.set('guide:l4', { dash: false, smash: false }); // (paso 7, B)
      this.l4.g4HidBtns = true;
    } else if (this.l4.g4HidBtns && !this.m.serveUiOn()) {
      this.l4.g4HidBtns = false;
      this.m.ui.release('guide:l4');
    }`],
  [`      const want = this.l2.l2AimPause === 'wait' && this.m.guideServeLesson() === 'direct';
      if (this.m.serveNormalBtn.visible !== want) this.m.serveNormalBtn.setVisible(want);`, `      const want = this.l2.l2AimPause === 'wait' && this.m.guideServeLesson() === 'direct';
      // (paso 7, B) por el árbitro: oculto mientras no toque; al volver, lo que diga el saque (el estado base)
      if (want) this.m.ui.release('guide:serveAim');
      else this.m.ui.set('guide:serveAim', { serveNormal: false });`],
  [`    if (powerButtonFocus) {
      this.m.smashBtn.setVisible(true);
      this.m.smashBtn.setEnabled(true);
      this.m.smashBtn.setAlpha(1);
    } else this.m.smashBtn.setAlpha(this.m.controlsDim);`, `    if (powerButtonFocus) {
      this.m.ui.set('guide:focus', { focus: ['smash'] }); // (paso 7, B) visible aunque otro lo oculte
      this.m.smashBtn.setEnabled(true);
      this.m.smashBtn.setAlpha(1);
    } else {
      this.m.ui.release('guide:focus'); // al irse el texto, el botón vuelve a lo que digan los demás
      this.m.smashBtn.setAlpha(this.m.controlsDim);
    }`],
]);

