import fs from 'node:fs';
import { ed, addHooks, SCENE } from './_bhelp.mjs';
// el caché de los botones de liveAbilityTick es del partido: sin el nombre del nivel
{ let t = fs.readFileSync(SCENE, 'utf8'); const n = t.split('g9PowerOk').length - 1; if (n !== 3) throw new Error('g9PowerOk ' + n); t = t.split('g9PowerOk').join('tutPowerOk'); fs.writeFileSync(SCENE, t); }
ed(SCENE, [
  // clearComboPause
  ["      this.dashBtn.setVisible(!this.g6UiHidden);\n      this.smashBtn.setVisible(!this.g6UiHidden);", "      this.dashBtn.setVisible(!this.tut.powerButtonsHidden());\n      this.smashBtn.setVisible(!this.tut.powerButtonsHidden());"],
  ["this.hud.setAlpha((this.g6Zoom() ? 0 : this.guideDim?.visible ? 0.3 : 1) * this.uiFade.k);\n      this.skinBtn", "this.hud.setAlpha((this.tut.hudHidden() ? 0 : this.guideDim?.visible ? 0.3 : 1) * this.uiFade.k);\n      this.skinBtn"],
  // entranceWalk
  ["      if (!this.g8HiddenControls) this.joy.setHidden(false);", "      if (!this.tut.controlsHidden()) this.joy.setHidden(false);"],
  // fireImpact
  [`    if (this.g6Point() === 1) {
      // (27-11-2026, usuario) nivel 6, P2: al otro lado del jugador (se mueve un poco y el rival, sin raqueta, alcanza a correr)
      tx = NET_X - (NET_X - COURT.left) * 0.5;
      ty = this.player.y > LAT_C ? LAT_C - HALF_W * 0.45 : LAT_C + HALF_W * 0.45;
    }
    const guidedDisarm = kind === 'inferno' && this.g9Point() && (this.g9St === 'ultiAim' || this.g9St === 'ultiFlight');`,
   `    const stunLob = this.tut.stunLobSpot(); // (paso 6, B6) nivel 6, P2: al otro lado del jugador
    if (stunLob) ({ x: tx, y: ty } = stunLob);
    const guidedDisarm = kind === 'inferno' && this.tut.ultiDisarmLesson();`],
  ["      const pl = this.g9GoBelowT(); // (02-12-2026, usuario) bajo la T, para que la instrucción no te tape", "      const pl = this.tut.ultiDisarmSpot(); // (02-12-2026, usuario) bajo la T, para que la instrucción no te tape"],
  [`      if (guidedDisarm) {
        this.g9St = 'racket';
        this.smashBtn.reduceCooldown(999);
        this.tutMission('tUlti');
      }`, `      if (guidedDisarm) this.tut.onUltiDisarm();`],
  // inputVector
  ["    if (this.g8ControlsBlocked()) return new Phaser.Math.Vector2();\n    if (this.autoPlay)", "    if (this.tut.controlsBlocked()) return new Phaser.Math.Vector2();\n    if (this.autoPlay)"],
  [`    if (this.g9cLocked()) return new Phaser.Math.Vector2(0, 0);
    if (this.l2Lock || this.spSpecialLock() || (this.g6Point() === 2 && this.g6St === 'rpause')) return new Phaser.Math.Vector2(0, 0);`,
   `    if (this.tut.inputFrozen()) return new Phaser.Math.Vector2(0, 0);`],
  // liveAbilityTick
  ["    if (!this.guide && !this.spKind()) {", "    if (!this.guide && !this.tut.scriptedPoint()) {"],
  ["    const g9Ok = this.g9Point() && this.g9CanPressPower();", "    const g9Ok = this.tut.powerPressReady();"],
  // lockAbilities
  ["this.dashBtn.setEnabled(this.unlocked('defensive') && (!this.spKind() || this.spDefWait()) && this.g4Point() === null);", "this.dashBtn.setEnabled(this.unlocked('defensive') && !this.tut.defensiveButtonOff());"],
  // noSideNotices
  ["  private noSideNotices() {\n    return this.g8Point() === 1;", "  private noSideNotices() {\n    return this.tut.sideNoticesOff();"],
  // playerImpact
  ["    const g9cRes = this.g9cPoint() && comboResist;", "    const g9cRes = this.tut.comboLesson() && comboResist;"],
  ["const contactDuration = this.guide === 'l3' && this.spKind() === 'defspecial' ? 260 : DEF_CONTACT_MS;", "const contactDuration = this.tut.guidedDefContact() ? 260 : DEF_CONTACT_MS;"],
  ["    const g6Dim = this.g6Point() === 2;\n    const quick = this.g5Point() === 4;", "    const g6Dim = this.tut.stunTextOnTop();\n    const quick = this.tut.stunTextQuick();"],
  // perfectFx
  ["if (this.server !== 'player' || this.g9cPoint() || !red) return;", "if (this.server !== 'player' || this.tut.comboLesson() || !red) return;"],
  // renderActors
  ["this.dizzy.setVisible(this.g8Point() === null && this.bot.stun > 0", "this.dizzy.setVisible(!this.tut.dizzyHidden() && this.bot.stun > 0"],
  // syncAbilityLock
  ["    const g5SpReady = this.g5Point() === 3 && this.g5St === 'spwait' && this.time.now - this.g5At >= SP_LOB_CLOCK_MS;\n", ''],
  [`    const g6UltiReady = this.g6Point() === 1 && this.g6St === 'uwait' && this.g6UltiGate();
    const g4Spec = (this.g4Point() === 0 && this.g4St === 'wait') || g5SpReady || this.g9SpecialReady(); // (02-12-2026, usuario) nivel 9: ESPECIAL encendido en ¡RIVAL SIN RAQUETA!
    const tutorialPowerFocus = g6UltiReady || this.g9SpecialReady();
`, `    // (paso 6, B6) niveles 4, 5, 6 y 9: el botón que pide la guía se ve ENCENDIDO aunque otro bloqueo lo apague (this.tut.powerButtonForced())
`],
  ["want(this.dashBtn, 'defensive', this.g9Point() || this.l2DefLocked() || this.liveLock.dash || this.g4Point() !== null || this.g5Point() !== null || this.g6Point() === 1 || this.g6Point() === 2 || (this.guide === 'l5' && !!this.remateCine));", "want(this.dashBtn, 'defensive', this.liveLock.dash || this.tut.defensiveButtonLocked());"],
  ["want(this.smashBtn, this.smashBtn.inferno ? 'ulti' : 'special', this.liveLock.spec || (this.smashBtn.inferno && this.ultiBlocked('player')) || this.g7Point() !== null || (this.g9Point() && !this.g9CanPressPower()), g4Spec || tutorialPowerFocus);", "want(this.smashBtn, this.smashBtn.inferno ? 'ulti' : 'special', this.liveLock.spec || (this.smashBtn.inferno && this.ultiBlocked('player')) || this.tut.specialButtonLocked(), this.tut.powerButtonForced());"],
  // unlocked
  ["if (key === 'charge' && getPlayer().level >= CHARGE_PLAY_LEVEL && this.g4Point() === null) return true;", "if (key === 'charge' && getPlayer().level >= CHARGE_PLAY_LEVEL && !this.tut.chargeLessonNow()) return true;"],
]);
addHooks('B6, interfaz y otros', [
  { sig: 'powerButtonsHidden(): boolean', doc: 'clearComboPause: DEFENSIVO y ESPECIAL siguen ocultos (nivel 6, su pausa)', neutral: '() => false',
    impl: `powerButtonsHidden() {
    return this.l6.g6UiHidden;
  }` },
  { sig: 'hudHidden(): boolean', doc: 'clearComboPause: el marcador oculto (nivel 6, la cámara sobre el rival aturdido)', neutral: '() => false',
    impl: `hudHidden() {
    return this.l6.g6Zoom();
  }` },
  { sig: 'controlsHidden(): boolean', doc: 'entranceWalk: los controles los ocultó la guía (nivel 8): el joystick no vuelve', neutral: '() => false',
    impl: `controlsHidden() {
    return !!this.l8.g8HiddenControls;
  }` },
  { sig: 'stunLobSpot(): { x: number; y: number } | null', doc: 'fireImpact: a dónde va la devolución floja del rival aturdido (nivel 6, P2); null = al centro, como siempre', neutral: '() => null',
    impl: `stunLobSpot() {
    if (this.l6.g6Point() !== 1) return null;
    // (27-11-2026, usuario) nivel 6, P2: al otro lado del jugador (se mueve un poco y el rival, sin raqueta, alcanza a correr)
    return { x: NET_X - (NET_X - COURT.left) * 0.5, y: this.m.player.y > LAT_C ? LAT_C - HALF_W * 0.45 : LAT_C + HALF_W * 0.45 };
  }` },
  { sig: 'ultiDisarmLesson(): boolean', doc: 'fireImpact con tu ULTI: es la ULTI guiada del nivel 9, P2 (el rival pierde la raqueta y te la devuelve a ti)', neutral: '() => false',
    impl: `ultiDisarmLesson() {
    return this.l9.g9Point() && (this.l9.g9St === 'ultiAim' || this.l9.g9St === 'ultiFlight');
  }` },
  { sig: 'ultiDisarmSpot(): { x: number; y: number }', doc: 'fireImpact (solo con ultiDisarmLesson): tu jugador va bajo la T y la devolución va ahí', neutral: '() => ({ x: 0, y: 0 })',
    impl: `ultiDisarmSpot() {
    return this.l9.g9GoBelowT();
  }` },
  { sig: 'onUltiDisarm(): void', doc: 'fireImpact (solo con ultiDisarmLesson): el rival ya no tiene raqueta: sigue el ESPECIAL', neutral: '() => undefined',
    impl: `onUltiDisarm() {
    this.l9.g9St = 'racket';
    this.m.smashBtn.reduceCooldown(999);
    this.m.tutMission('tUlti');
  }` },
  { sig: 'controlsBlocked(): boolean', doc: 'inputVector, antes de todo (también del AUTO): sin moverte (nivel 8, explicaciones y empujón)', neutral: '() => false',
    impl: `controlsBlocked() {
    return this.l8.g8ControlsBlocked();
  }` },
  { sig: 'inputFrozen(): boolean', doc: 'inputVector, sin AUTO: quieto por la guía (nivel 9 P1, nivel 2, nivel 3 P3, nivel 6 P3)', neutral: '() => false',
    impl: `inputFrozen() {
    if (this.l9c.g9cLocked()) return true;
    return this.l2.l2Lock || this.sp.spSpecialLock() || (this.l6.g6Point() === 2 && this.l6.g6St === 'rpause');
  }` },
  { sig: 'powerPressReady(): boolean', doc: 'liveAbilityTick: el ESPECIAL / la ULTI de la guía ya se puede pulsar (nivel 9, P2)', neutral: '() => false',
    impl: `powerPressReady() {
    return this.l9.g9Point() && this.l9.g9CanPressPower();
  }` },
  { sig: 'defensiveButtonOff(): boolean', doc: 'lockAbilities: el DEFENSIVO sigue apagado tras el saque (puntos guiados, nivel 4)', neutral: '() => false',
    impl: `defensiveButtonOff() {
    return (!!this.sp.spKind() && !this.sp.spDefWait()) || this.l4.g4Point() !== null;
  }` },
  { sig: 'sideNoticesOff(): boolean', doc: 'noSideNotices: sin avisos laterales (nivel 8, P2: solo la cuenta del peloteo)', neutral: '() => false',
    impl: `sideNoticesOff() {
    return this.l8.g8Point() === 1;
  }` },
  { sig: 'guidedDefContact(): boolean', doc: 'playerImpact: tu golpe defensivo se lee entero antes del aturdido (nivel 3, P4)', neutral: '() => false',
    impl: `guidedDefContact() {
    return this.m.guide === 'l3' && this.sp.spKind() === 'defspecial';
  }` },
  { sig: 'stunTextOnTop(): boolean', doc: 'playerImpact: el aviso de tu aturdido sobre el oscuro (nivel 6, P3)', neutral: '() => false',
    impl: `stunTextOnTop() {
    return this.l6.g6Point() === 2;
  }` },
  { sig: 'stunTextQuick(): boolean', doc: 'playerImpact: el aviso de tu aturdido sale rápido (nivel 5, P4)', neutral: '() => false',
    impl: `stunTextQuick() {
    return this.l5.g5Point() === 4;
  }` },
  { sig: 'dizzyHidden(): boolean', doc: 'renderActors: sin las estrellas de aturdido del rival (nivel 8)', neutral: '() => false',
    impl: `dizzyHidden() {
    return this.l8.g8Point() !== null;
  }` },
  { sig: 'defensiveButtonLocked(): boolean', doc: 'syncAbilityLock: el DEFENSIVO apagado por la guía (niveles 2, 4, 5, 6 y 9)', neutral: '() => false',
    impl: `defensiveButtonLocked() {
    return this.l9.g9Point() || this.l2.l2DefLocked() || this.l4.g4Point() !== null || this.l5.g5Point() !== null || this.l6.g6Point() === 1 || this.l6.g6Point() === 2 || (this.m.guide === 'l5' && !!this.m.remateCine);
  }` },
  { sig: 'specialButtonLocked(): boolean', doc: 'syncAbilityLock: el ESPECIAL / la ULTI apagados por la guía (niveles 7 y 9)', neutral: '() => false',
    impl: `specialButtonLocked() {
    return this.l7.g7Point() !== null || (this.l9.g9Point() && !this.l9.g9CanPressPower());
  }` },
  { sig: 'powerButtonForced(): boolean', doc: 'syncAbilityLock: el ESPECIAL / la ULTI que pide la guía se ve ENCENDIDO aunque otro bloqueo lo apague (niveles 4, 5, 6 y 9)', neutral: '() => false',
    impl: `powerButtonForced() {
    const m = this.m;
    // (26-11-2026, usuario) nivel 5, P3: el ESPECIAL se enciende recién al terminar el reloj
    const g5SpReady = this.l5.g5Point() === 3 && this.smash.g5St === 'spwait' && m.time.now - this.l5.g5At >= SP_LOB_CLOCK_MS;
    // (26-11-2026, usuario) nivel 4, P1: el ESPECIAL se ve ENCENDIDO al pedirlo (aunque sea el resto del saque)
    const g6UltiReady = this.l6.g6Point() === 1 && this.l6.g6St === 'uwait' && this.l6.g6UltiGate();
    const g4Spec = (this.l4.g4Point() === 0 && this.l4.g4St === 'wait') || g5SpReady || this.l9.g9SpecialReady(); // (02-12-2026, usuario) nivel 9: ESPECIAL encendido en ¡RIVAL SIN RAQUETA!
    const tutorialPowerFocus = g6UltiReady || this.l9.g9SpecialReady();
    return g4Spec || tutorialPowerFocus;
  }` },
  { sig: 'chargeLessonNow(): boolean', doc: 'unlocked: CARGANDO GOLPE lo controla la guía (nivel 4, sus puntos guiados)', neutral: '() => false',
    impl: `chargeLessonNow() {
    return this.l4.g4Point() !== null;
  }` },
]);
