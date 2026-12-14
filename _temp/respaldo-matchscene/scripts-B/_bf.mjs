import { ed, addHooks, SCENE, DIR } from './_bhelp.mjs';
ed(SCENE, [
  // create: estado de niveles -> director (siempre, como antes)
  [`    this.g8PausedPlayerSprites.clear(); // (02-12-2026, error "isPaused") ni los sprites congelados del partido anterior
    this.g8PausedRivalSprites.clear();
    this.g9cBotTweensPaused = false;
    this.resistAura = null; // el escudo del partido anterior ya se destruyó con la escena
    this.comboBlockHeld = false;
    this.g9cSkipPending = false;
`, `    this.tutDirector.onCreate(); // (paso 6, B) niveles 8 y 9: lo que quedó del partido anterior (la escena se reutiliza)
    this.resistAura = null; // el escudo del partido anterior ya se destruyó con la escena
    this.comboBlockHeld = false;
`],
  [`      // (29-11-2026) la escena se reutiliza (REINTENTAR): las explicaciones del nivel 8 vuelven a salir
      this.g8ZoneDone = false;
      this.g8DescDone = false;
      this.g8PushShown = false;
      this.g8PushAt = null;
      this.g8PushHold = null;
      this.guidedServeRestHeld = false;
      this.g8HiddenControls = null;
      this.g8PausedPlayerSprites.clear();
      this.g8PausedRivalSprites.clear();
`, `      // (29-11-2026) la escena se reutiliza (REINTENTAR): las explicaciones del nivel 8 vuelven a salir
      this.tutDirector.onCreateL8();
`],
  ["'DEFENSIVO', () => this.g6Mark(this.dashPress()));", "'DEFENSIVO', () => this.tut.markPower(this.dashPress()));"],
  ["      this.g9Point() ? this.g9PowerPressed() : this.g6UltiGate() && this.g6Mark(this.smashBtn.inferno ? this.armInferno() : this.activateSmash()),", "      this.tut.guidedPowerPress() ?? (this.tut.ultiGateOpen() && this.tut.markPower(this.smashBtn.inferno ? this.armInferno() : this.activateSmash())),"],
  // B1 / B6: dos lecturas que pueden traer un valor viejo (no las limpia init y corren en la presentación): de vuelta, explícitas
  ["|| (this.phase === 'pointover' && !fetch) || this.g9cHold !== null || this.tut.botFrozen() ?", "|| (this.phase === 'pointover' && !fetch) || this.tutDirector.l8.g8BotScripted() || this.tutDirector.l9c.g9cHold !== null || this.tut.botFrozen() ?"],
  ["      if (!this.tut.controlsHidden()) this.joy.setHidden(false);", "      if (!this.tutDirector.l8.g8HiddenControls) this.joy.setHidden(false); // (paso 6, B) excepción: ver docs (valor viejo)"],
  // guía que sigue en la escena (solo la llaman los niveles 8 y 9)
  ["    const g9Spot = this.g9Point() ? this.g9GoBelowT() : null;", "    const g9Spot = this.tut.guidedReturnSpot();"],
  ["    if (this.g9Point()) this.g9St = 'feed';", "    this.tut.onGuidedReturn();"],
  // misiones del tutorial: siempre (también en los tutoriales por nivel sin guía)
  ["    if (this.tutMissions?.includes(id)) this.guideMission(id, alertTitle);", "    if (this.tutMissions?.includes(id)) this.tutDirector.guideMission(id, alertTitle);"],
  // etapa 'tutorial'
  ["    this.tickGuide();\n    this.tickServeClock(dt);", "    this.tut.tick();\n    this.tickServeClock(dt);"],
  // excepciones: lectura explícita del director (no por this.tut)
  ["const g5Hold = (this.g5Sm() && (this.g5St === 'circle' || this.g5St === 'run')) || this.tut.lobStunPause();", "const g5Hold = (this.tutDirector.smash.g5Sm() && (this.tutDirector.smash.g5St === 'circle' || this.tutDirector.smash.g5St === 'run')) || this.tut.lobStunPause();"],
  [`      const gw = this.g6Zoom() ? 1 : 0; // (27-11-2026, usuario) se acerca desde que la ULTI va hacia él
      this.g6CamK += (gw - this.g6CamK) * Math.min(1, dt * (gw ? 3 : 2.5));
      if (this.g6CamK < 0.002) this.g6CamK = 0;
      if (this.g6CamK > 0) {
        const gk = this.g6CamK * this.g6CamK * (3 - 2 * this.g6CamK);`, `      // (paso 6, B) excepción: g6CamK no lo limpia nadie y esta cuenta corre en todos los partidos (un valor viejo se suelta solo)
      const l6 = this.tutDirector.l6;
      const gw = l6.g6Zoom() ? 1 : 0; // (27-11-2026, usuario) se acerca desde que la ULTI va hacia él
      l6.g6CamK += (gw - l6.g6CamK) * Math.min(1, dt * (gw ? 3 : 2.5));
      if (l6.g6CamK < 0.002) l6.g6CamK = 0;
      if (l6.g6CamK > 0) {
        const gk = l6.g6CamK * l6.g6CamK * (3 - 2 * l6.g6CamK);`],
  [`    if (this.paused || this.server !== 'player' || !this.meServes || this.l2AimPause === 'on') return;`, `    const l2 = this.tutDirector.l2; // (paso 6, B) excepción: la pausa del saque del nivel 1 no la limpia init y el botón se puede tocar antes del primer punto
    if (this.paused || this.server !== 'player' || !this.meServes || l2.l2AimPause === 'on') return;`],
  ["    if (this.aimPausePoint() && this.phase === 'toss' && this.l2AimPause === 'none') return;\n    if (this.l2AimPause === 'wait') {", "    if (this.aimPausePoint() && this.phase === 'toss' && l2.l2AimPause === 'none') return;\n    if (l2.l2AimPause === 'wait') {"],
  ["      this.l2AimRelease();\n      if (this.phase === 'toss' && this.serveCtl.state === 'AIMING') this.beginSwing();", "      l2.l2AimRelease();\n      if (this.phase === 'toss' && this.serveCtl.state === 'AIMING') this.beginSwing();"],
  ["  private readonly tutDirector = new TutorialDirector(this);", "  /** (paso 6) siempre existe (también sin guía): los reinicios de los niveles corren en todos los partidos. Los niveles lo usan por m.tutDirector */\n  readonly tutDirector = new TutorialDirector(this);"],
]);
ed(DIR, [["    return (\n      this.l8.g8BotScripted() || // (B1) antes en MatchScene.stageRival, antes de g9cHold\n      this.l1.guideBotFrozen() ||", "    return (\n      this.l1.guideBotFrozen() ||"]]);
ed(DIR, [["  /** (paso 6, B4) antes una línea de MatchScene.startPoint", `  /** (paso 6, B) antes en MatchScene.create, al principio (mismo orden): lo que quedó del partido anterior (la escena se reutiliza) */
  onCreate() {
    this.l8.g8PausedPlayerSprites.clear(); // (02-12-2026, error "isPaused") ni los sprites congelados del partido anterior
    this.l8.g8PausedRivalSprites.clear();
    this.l9c.g9cBotTweensPaused = false;
    this.l9c.g9cSkipPending = false; // (antes dos líneas más abajo, tras resistAura y comboBlockHeld, que no tienen que ver)
  }
  /** (paso 6, B) antes en MatchScene.create, dentro de "if (guide === 'l8')" (mismo orden): las explicaciones del nivel 8 vuelven a salir */
  onCreateL8() {
    this.l8.g8ZoneDone = false;
    this.l8.g8DescDone = false;
    this.l8.g8PushShown = false;
    this.l8.g8PushAt = null;
    this.l8.g8PushHold = null;
    this.m.guidedServeRestHeld = false;
    this.l8.g8HiddenControls = null;
    this.l8.g8PausedPlayerSprites.clear();
    this.l8.g8PausedRivalSprites.clear();
  }
  /** (paso 6, B4) antes una línea de MatchScene.startPoint`]]);
addHooks('B, create y guía que sigue en la escena', [
  { sig: 'markPower(ok: boolean): boolean', doc: 'botones DEFENSIVO / ESPECIAL: la guía anota si lo usaste (nivel 6, P1); devuelve lo mismo', neutral: '(ok) => ok',
    impl: `markPower(ok: boolean) {
    return this.l6.g6Mark(ok);
  }` },
  { sig: 'guidedPowerPress(): boolean | null', doc: 'botón ESPECIAL: null = la guía no decide; si no, lo que hizo el botón (nivel 9, P2)', neutral: '() => null',
    impl: `guidedPowerPress(): boolean | null {
    return this.l9.g9Point() ? this.l9.g9PowerPressed() : null;
  }` },
  { sig: 'ultiGateOpen(): boolean', doc: 'botón ESPECIAL: la guía deja pulsarlo (nivel 6, P2: tras el reloj)', neutral: '() => true',
    impl: `ultiGateOpen() {
    return this.l6.g6UltiGate();
  }` },
  { sig: 'guidedReturnSpot(): { x: number; y: number } | null', doc: 'guidedReturnServe (niveles 8 y 9): nivel 9, tu jugador va bajo la T y la pelota va ahí; null = a ti', neutral: '() => null',
    impl: `guidedReturnSpot() {
    return this.l9.g9Point() ? this.l9.g9GoBelowT() : null;
  }` },
  { sig: 'onGuidedReturn(): void', doc: 'guidedReturnServe: el rival devolvió el primer resto guiado (nivel 9: sigue la ULTI)', neutral: '() => undefined',
    impl: `onGuidedReturn() {
    if (this.l9.g9Point()) this.l9.g9St = 'feed';
  }` },
  { sig: 'tick(): void', doc: "etapa 'tutorial': el guion de la guía de este cuadro", neutral: '() => undefined',
    impl: `tick() {
    this.tickGuide();
  }` },
]);
