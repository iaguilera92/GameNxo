import { ed, SCENE } from './_bhelp.mjs';
ed(SCENE, [
  // create: botones de RENDIRSE / AUTO / pruebas: estado base por el árbitro (se enlaza tras layout)
  ["    this.autoBtn = this.makeAutoButton().setVisible(!this.guide && !this.tutorial);\n    this.skinBtn = this.makeSkinSwapButton().setVisible(this.guide === 'l9'); // (02-12-2026, usuario) PRUEBAS: solo en el nivel 9 del tutorial\n    this.rivalComboBtn = this.makeRivalComboButton().setVisible(this.guide === 'l9'); // (cambio 931) PRUEBA: el rival usa un COMBO\n    // (24-11-2026, usuario) en el tutorial no hay rendirse (ni AUTO): se juega hasta el final; si se cierra la app, se juega de nuevo\n    if (this.tutorial) this.surrenderBtn.setVisible(false);",
   "    this.autoBtn = this.makeAutoButton();\n    this.skinBtn = this.makeSkinSwapButton(); // (02-12-2026, usuario) PRUEBAS: solo en el nivel 9 del tutorial (grupo 'tests' del árbitro)\n    this.rivalComboBtn = this.makeRivalComboButton(); // (cambio 931) PRUEBA: el rival usa un COMBO\n    // (24-11-2026, usuario) en el tutorial no hay rendirse (ni AUTO): se juega hasta el final; si se cierra la app, se juega de nuevo\n    // (paso 7, C) estado base de RENDIRSE y AUTO por el árbitro\n    this.ui.set('base', { surrender: !this.tutorial, auto: !this.guide && !this.tutorial });"],
  ["    this.testBtn = this.makeTestButton().setVisible(false); // PRUEBA: ULTI + ESPECIAL → ¡A LAS ESTRELLAS! (solo contra el bot)\n    this.skyMeBtn = this.makeSkyMeButton(); // (21-11-2026) PRUEBA: ¡A LAS ESTRELLAS! que te llega a TI (ULTI + ESPECIAL del rival)\n    this.skyMeBtn.setVisible(false); // (25-11-2026, usuario) quitada de todas las partidas (tambien desarrollo)\n    this.duelTestBtn = this.makeDuelTestButton().setVisible(false); // PRUEBA: entrar al DUELO RED (solo contra el bot)",
   "    // (paso 7, C) los botones de PRUEBA van en el grupo 'tests' del árbitro: el de personaje y el de COMBO del rival solo en el nivel 9; estos tres, ocultos\n    this.testBtn = this.makeTestButton(); // PRUEBA: ULTI + ESPECIAL → ¡A LAS ESTRELLAS! (solo contra el bot)\n    this.skyMeBtn = this.makeSkyMeButton(); // (21-11-2026) PRUEBA: ¡A LAS ESTRELLAS! que te llega a TI (ULTI + ESPECIAL del rival) (25-11-2026, usuario) quitada de todas las partidas\n    this.duelTestBtn = this.makeDuelTestButton(); // PRUEBA: entrar al DUELO RED (solo contra el bot)"],
  // el enlace, cuando ya existe todo (la franja la crea layout)
  [`    // (paso 7, B) desde aquí la visibilidad del joystick, DEFENSIVO, ESPECIAL, saque y emotes la decide el árbitro; el saque es el estado base
    this.ui.set('serve', { serveNormal: false, serveSpin: false });
    this.ui.bindControls({
      joystick: (on) => this.joy.setHidden(!on),
      dash: (on) => this.dashBtn.setVisible(on),
      smash: (on) => this.smashBtn.setVisible(on),
      serveNormal: (on) => this.serveNormalBtn.setVisible(on),
      serveSpin: (on) => this.serveSpinBtn.setVisible(on),
      emotes: (on) => this.emotes.setVisible(on),
    }, { joystick: !this.joy.isHidden, dash: this.dashBtn.visible, smash: this.smashBtn.visible, serveNormal: false, serveSpin: false, emotes: true });
`, `    // (paso 7, B) el saque es el estado base de los botones (se enlaza al árbitro tras layout)
    this.ui.set('serve', { serveNormal: false, serveSpin: false });
`],
  ["    this.layout();\n    const onResize = () => this.layout();", `    this.layout();
    this.bindUi(); // (paso 7) desde aquí el árbitro decide marcador, controles, franja, barra del COMBO y pruebas
    const onResize = () => this.layout();`],
  // layout: la franja
  ["      this.controlsBackdrop.setVisible(false);\n    } else {\n      this.controlsBackdrop.setVisible(true);", "      this.ui.set('layout', { backdrop: false }); // (paso 7, C)\n    } else {\n      this.ui.set('layout', { backdrop: true });"],
  // barra del COMBO
  ["    this.comboHud?.completeAbsorb(false);\n    this.comboHud?.setVisible(true);", "    this.comboHud?.completeAbsorb(false);\n    this.ui.resync('comboHud');\n    this.ui.set('comboHud', { comboHud: true }); // (paso 7, C) la etapa 'comboHud' lo vuelve a pedir en el cuadro siguiente"],
  ["    this.duel = d;\n    this.comboHud.setVisible(false);", "    this.duel = d;\n    this.ui.set('comboHud', { comboHud: false }); // (paso 7, C)"],
  ["    if (this.duel) this.comboHud.setVisible(false);\n    else if (!this.comboHud.isAbsorbing) this.comboHud.setVisible((comboVisible || this.tut.comboHudForced()) && !this.tut.comboHudHidden() && !this.skyHidden.length && !this.apocHidden.length);",
   "    // (paso 7, C) por el árbitro: ¡A LAS ESTRELLAS! y el APOCALIPSIS la ocultan con su propio pedido; mientras absorbe, la barra decide sola\n    if (this.duel) {\n      this.ui.resync('comboHud');\n      this.ui.set('comboHud', { comboHud: false });\n    } else if (!this.comboHud.isAbsorbing) {\n      this.ui.resync('comboHud');\n      this.ui.set('comboHud', { comboHud: (comboVisible || this.tut.comboHudForced()) && !this.tut.comboHudHidden() });\n    }"],
  // pantalla de la figura del COMBO
  [`      this.skinBtn?.setVisible(false);
      this.rivalComboBtn?.setVisible(false);
      // (cambio 908, usuario: "en la nieve hay un fondo detrás de DESLIZA LA FIGURA") sin la franja de los controles: con el zoom de la pausa la
      // cancha ocupa toda la pantalla y se ve oscurecida pareja hasta abajo (la franja, aun oscurecida, se veía como un recuadro)
      this.controlsBackdrop?.setVisible(false);`, `      // (cambio 908, usuario: "en la nieve hay un fondo detrás de DESLIZA LA FIGURA") sin la franja de los controles: con el zoom de la pausa la
      // cancha ocupa toda la pantalla y se ve oscurecida pareja hasta abajo (la franja, aun oscurecida, se veía como un recuadro)
      this.ui.set('comboGesture', { tests: false, backdrop: false }); // (paso 7, C)`],
  [`      // (cambio 897) vuelven el marcador y el botón de cambiar personaje (el marcador, con la opacidad que le toque en el siguiente cuadro)
      this.hud.setAlpha((this.tut.hudHidden() ? 0 : this.guideDim?.visible ? 0.3 : 1) * this.uiFade.k);
      this.skinBtn?.setVisible(this.guide === 'l9');
      this.rivalComboBtn?.setVisible(this.guide === 'l9');
      this.controlsBackdrop?.setVisible(true);`, `      // (cambio 897) vuelven el botón de cambiar personaje y la franja (paso 7, C: el marcador lo compone el árbitro)
      this.ui.release('comboGesture');`],
  // RENDIRSE / AUTO / EMOTES del duelo
  [`  private duelHidden: { surrender: boolean; auto: boolean } | null = null;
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
  }`, `  // (paso 7, B y C) por el árbitro ('duelBtns'): sin guardar y restaurar
  duelHideButtons(hide: boolean) {
    if (hide) this.ui.set('duelBtns', { surrender: false, emotes: false, auto: false });
    else this.ui.release('duelBtns');
  }`],
  // marcador del duelo
  ["  private duelHudK = 0;\n", ''],
  [`  private duelHudSync(dtS: number) {
    const want = this.duel ? 1 : 0;
    if (this.duelHudK === want) return;
    const dt = Math.max(0, Math.min(dtS, 0.05));
    this.duelHudK += (want - this.duelHudK) * Math.min(1, dt * (want ? NET_DUEL.hudOut : NET_DUEL.hudBack));
    if (Math.abs(this.duelHudK - want) < 0.01) this.duelHudK = want;
    this.hud.setAlpha(1 - this.duelHudK);
  }`, `  // (paso 7, C, cambio 980) un pedido con fundido ('duelHud'): se va en DUEL_HUD_OUT_MS y vuelve en DUEL_HUD_BACK_MS (antes un acercamiento
  // exponencial con NET_DUEL.hudOut / hudBack en cada cuadro)
  private duelHudSync(_dtS: number) {
    const want = !!this.duel;
    if (want === this.ui.has('duelHud')) return;
    if (want) this.ui.set('duelHud', { hud: 0, fadeMs: DUEL_HUD_OUT_MS });
    else this.ui.release('duelHud', DUEL_HUD_BACK_MS);
  }`],
  // hudSafety -> releaseCinematics
  [`  private hudSafety() {
    if (this.apocJoyHidden || this.comboPause) return;
    this.tweens.killTweensOf(this.hud);
    this.tweens.killTweensOf(this.uiFade);
    this.uiFade.k = 1;
    this.hud.setVisible(true).setAlpha(1 - this.duelHudK);
  }`, `  private hudSafety() {
    // (paso 7, C) se sueltan las cinemáticas; el APOCALIPSIS, la pausa del COMBO y el DUELO, solo si ya no siguen (la guía no se suelta)
    const keep = [...(this.ui.has('apocUi') ? ['apocUi'] : []), ...(this.comboPause ? ['combo', 'comboGesture'] : []), ...(this.duel ? ['duel', 'duelBtns', 'duelHud'] : [])];
    this.ui.releaseCinematics(keep);
  }`],
  // ULTI y poderes: atenuado de los controles
  ["      if (this.controlsDim !== 1) this.setControlsDim(1); // terminó la ULTI: los controles vuelven a su opacidad", "      this.ui.release('ulti'); // terminó la ULTI: los controles vuelven a su opacidad (paso 7, C: la que pidan los demás)"],
  ["    this.setControlsDim(ULTI_HUD_DIM); // (21-11-2026, usuario) controles más opacos mientras dura la ULTI", "    this.ui.set('ulti', { controlsDim: ULTI_HUD_DIM }); // (21-11-2026, usuario) controles más opacos mientras dura la ULTI"],
  ["    this.ultiOwner = null; // punto nuevo: las dos ULTIS vuelven a estar libres\n    this.setControlsDim(1);", "    this.ultiOwner = null; // punto nuevo: las dos ULTIS vuelven a estar libres\n    this.ui.release('ulti');"],
  [`  /** (21-11-2026, usuario) atenúa los controles del jugador (joystick, DASH/ESPECIAL, saques, emotes, rendirse, AUTO) mientras dura la ULTI. */
  controlsDim = 1;
  setControlsDim(k: number) {
    this.controlsDim = k;
    this.joy?.setDim(k);
    for (const b of [this.dashBtn, this.smashBtn, this.serveNormalBtn, this.serveSpinBtn, this.surrenderBtn, this.autoBtn] as unknown as ({ setAlpha(a: number): unknown } | undefined)[]) b?.setAlpha(k);
    this.emotes?.setAlpha(k);
  }
`, ''],
  [`    this.guideUiDim?.setVisible(false);
    this.guideFooterDim = on;
    this.applyFooterDim();
  }
  /** (usuario) oscurecido del tutorial / de un poder en curso: la franja de los controles no se ve (ver tickGuideUiDim) */
  private guideFooterDim = false;
  private powerFooterDim = false;
  private applyFooterDim() {
    this.controlsBackdrop?.setAlpha(this.guideFooterDim || this.powerFooterDim ? 0 : 1);
  }`, `    this.guideUiDim?.setVisible(false);
    // (paso 7, C) la franja sin opacidad mientras la guía oscurece (por el árbitro: también la quita un poder en curso, 'power')
    if (on) this.ui.set('guide:footer', { backdropAlpha: 0 });
    else this.ui.release('guide:footer');
  }`],
  [`    const on = this.cine.active || this.inferno.executing || !!this.legend;
    if (on) {
      if (this.controlsDim > ULTI_HUD_DIM) this.setControlsDim(ULTI_HUD_DIM);
    } else if (this.powerFooterDim && !this.guideDim?.visible && !this.ultiOwner) this.setControlsDim(1);
    if (on === this.powerFooterDim) return;
    this.powerFooterDim = on;
    this.applyFooterDim();`, `    const on = this.cine.active || this.inferno.executing || !!this.legend;
    // (paso 7, C) por el árbitro: controles a ULTI_HUD_DIM (la más baja gana: con la guía o la ULTI encendidas, queda la suya) y sin franja
    if (on) this.ui.set('power', { controlsDim: ULTI_HUD_DIM, backdropAlpha: 0 });
    else this.ui.release('power');`],
  // ¡A LAS ESTRELLAS!
  ["    (isPlayer || a === this.ally ? this.bot : this.player).ch.victory(); // celebra el equipo contrario al que salió volando\n    this.hud.setVisible(false);", "    (isPlayer || a === this.ally ? this.bot : this.player).ch.victory(); // celebra el equipo contrario al que salió volando\n    this.ui.set('skyHud', { hud: 0 }); // (paso 7, C)"],
  ["      this.hud.setVisible(true); // vuelve el marcador (se ocultó en ¡A LAS ESTRELLAS!)", "      this.ui.release('skyHud'); // vuelve el marcador (se ocultó en ¡A LAS ESTRELLAS!) si nadie más lo oculta"],
]);

