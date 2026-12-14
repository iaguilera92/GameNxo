import fs from 'node:fs';
import { ed, addHooks, SCENE, DIR } from './_bhelp.mjs';
// las dos llamadas iguales del punto siguiente
{ let t = fs.readFileSync(SCENE, 'utf8'); const a = '(this.g6Smash ? G6_FETCH_WAIT_MS : 0), () => this.startPoint());'; if (t.split(a).length !== 3) throw new Error('fetch'); t = t.split(a).join('this.tut.nextPointExtraMs(), () => this.startPoint());'); fs.writeFileSync(SCENE, t); }
ed(SCENE, [
  // reinicios: siempre (también fuera del tutorial dejan los niveles en su valor de partida), directo al director, no por this.tut
  ["    this.resetMatchTutorial();\n", "    this.tutDirector.resetMatch(); // (paso 6, B4) siempre, como antes (deja los niveles en su valor de partida)\n"],
  ["    this.resetMatchGuideUi();\n", "    this.tutDirector.resetMatchUi();\n"],
  ["    this.resetPointTutorial(secondServe);\n", "    this.tutDirector.resetPoint(secondServe); // (paso 6, B4) siempre, como antes\n"],
  ["    this.resetPointTutorialRest();\n", "    this.tutDirector.resetPointRest();\n"],
  ["    this.level2PauseArmed = false;\n    this.netNextSecond = false;", "    this.tutDirector.resetPointPause(); // (paso 6, B4) siempre, como antes\n    this.netNextSecond = false;"],
  ["this.score.freeFrom = this.guidePracticeCount();", "this.score.freeFrom = this.tut.guidedPointCount();"],
  ["this.score.played === this.guidePracticeCount()) {", "this.score.played === this.tut.guidedPointCount()) {"],
  [`    if (this.g9Point()) {
      this.inferno.charge = INFERNO.pointsToCharge;
      this.smashBtn.setInferno(false);
      this.smashBtn.reduceCooldown(999);
      this.smashBtn.setMeter(this.inferno.charge, INFERNO.pointsToCharge);
      this.smashBtn.setInferno(true);
    }
`, `    this.tut.onPointPowers(); // (paso 6, B4) nivel 9, P2: la ULTI llena y lista
`],
  // onServeButton
  ["    if (this.g8ServeHold() || this.g9cServeHold()) return; // (27-11-2026, usuario)", "    if (this.tut.serveHeld()) return; // (27-11-2026, usuario)"],
  // beginToss
  [`    const tutRival = this.guideBotServeFrozen();
    // (cambio 828, usuario) rival del tutorial nivel 1: la pelota sigue en la MANO hasta que su clip llega al frame 2 (el que la suelta);
    // ahí sube (l1TossWait congela pelota y reloj del saque mientras tanto)
    const handFirst = tutRival && this.l1PreServe();
    this.l1TossWait = handFirst;
    this.ball.s.vz = handFirst ? 0 : SERVE.tossVz;
    const release = handFirst ? () => {
      this.l1TossWait = false;
      this.ball.s.vz = SERVE.tossVz;
    } : undefined;`, `    const tutRival = this.tut.botServeScripted();
    // (cambio 828, usuario) rival del tutorial nivel 1: la pelota sigue en la MANO hasta que su clip llega al frame 2 (el que la suelta);
    // ahí sube (la guía congela pelota y reloj del saque mientras tanto)
    const handFirst = this.tut.botTossHandFirst(tutRival);
    this.ball.s.vz = handFirst ? 0 : SERVE.tossVz;
    const release = handFirst ? () => {
      this.tut.onBotTossRelease();
      this.ball.s.vz = SERVE.tossVz;
    } : undefined;`],
  // tickServeClock
  ["const counting = !this.g8ServeHold() && !this.g9cServeHold() && !this.guideServeLesson() &&", "const counting = !this.tut.serveHeld() && !this.guideServeLesson() &&"],
  ["if (this.faults > 0 && ((this.guide === 'spin' && this.score.played === 0) || (!!this.spKind() && this.meServes))) {", "if (this.faults > 0 && this.tut.autoServeOnFault()) {"],
  // placeForServe
  ["if (this.g8Point() === 0 || this.g9Point()) this.setActor(this.bot, NET_X + (COURT.right - NET_X) * 0.48, LAT_C);", "if (this.tut.rivalWaitsAtNet()) this.setActor(this.bot, NET_X + (COURT.right - NET_X) * 0.48, LAT_C);"],
  // pointTo
  [`    if (this.guide === 'first' && this.score.played === 2 && w === 'player') this.guideMission('guideDirectServe');
    // (25-11-2026, usuario) nivel 2, P1: la alerta "Usar defensivo" al ganar el punto, antes del marcador
    if (this.guide === 'spin' && this.score.played === 0 && w === 'player' && this.l2DefUsed) this.tutMission('t02Def', 'Usar defensivo');
    // (29-11-2026, usuario) nivel 8, P1: la misión "Entra en ZONA" sale al ganar el punto (antes, al entrar en ZONA antes de sacar)
    if (this.g8Point() === 0 && w === 'player' && this.zone.active('player')) this.tutMission('tZone');
`, `    this.tut.onPointMissions(w); // (paso 6, B4) misiones de la guía al decidirse el punto (niveles 1, 2 y 8)
`],
  [`    if (w === 'player' && this.g8Point() === 1 && this.rallyRemaining === 0) this.tutMission('tDescon'); // (27-11-2026, usuario) nivel 8
    if ((this.g6Smash || this.g7Point() === 1) && w === 'player') {
      // (27-11-2026, usuario) nivel 6: los avisos de misión del P2 (Usar Ulti…) salen al ganar ese punto
      const q = this.g6AlertQ;
      this.g6AlertQ = [];
      q.forEach((f, i) => this.time.delayedCall(500 + i * 700, () => this.sys.isActive() && f()));
    } // (24-11-2026) misiones del tutorial
`, `    this.tut.onPointAlerts(w); // (paso 6, B4) (24-11-2026) misiones del tutorial: niveles 6, 7 y 8
`],
  ["const res = this.score.pointTo(w === 'player' ? 0 : 1, this.g6Practice());", "const res = this.score.pointTo(w === 'player' ? 0 : 1, this.tut.pointIsPractice());"],
  // tickRallyClock
  ["  private tickRallyClock(dt: number) {\n    if (this.g8ControlsBlocked()) return;", "  private tickRallyClock(dt: number) {\n    if (this.tut.rallyClockHeld()) return;"],
  ["(!forced || this.g8Point() === 1) && this.lastHitter", "(!forced || this.tut.rallyZeroFails()) && this.lastHitter"],
  // tutorialGuardPoint
  ["Phaser.Math.Between(3, 4) : on && this.g6Point() === 0 ? Phaser.Math.Between(3, 5) : on && this.g8Point() === 0 ? Phaser.Math.Between(2, 3) : 0;", "Phaser.Math.Between(3, 4) : on ? this.tut.botMissAt() ?? 0 : 0;"],
]);
ed(SCENE, [["    if (this.g9cPoint()) return;\n", "    if (this.tut.serveSpeedHidden()) return;\n"]]);
ed(DIR, [["  resetPointRest() {", "  /** (paso 6, B4) antes una línea de MatchScene.startPoint (tras fixedServer): nivel 2, la pausa del saque se arma de nuevo */\n  resetPointPause() {\n    this.l2.level2PauseArmed = false;\n  }\n  resetPointRest() {"]]);
addHooks('B4, saque y puntos', [
  { sig: 'guidedPointCount(): number', doc: 'create / startPoint: cuántos puntos guiados tiene el nivel (0 = ninguno)', neutral: '() => 0',
    impl: `guidedPointCount() {
    return this.l2.guidePracticeCount();
  }` },
  { sig: 'onPointPowers(): void', doc: 'startPoint: poderes que la guía deja listos al empezar el punto (nivel 9, P2: la ULTI llena)', neutral: '() => undefined',
    impl: `onPointPowers() {
    const m = this.m;
    if (this.l9.g9Point()) {
      m.inferno.charge = INFERNO.pointsToCharge;
      m.smashBtn.setInferno(false);
      m.smashBtn.reduceCooldown(999);
      m.smashBtn.setMeter(m.inferno.charge, INFERNO.pointsToCharge);
      m.smashBtn.setInferno(true);
    }
  }` },
  { sig: 'serveHeld(): boolean', doc: 'onServeButton / tickServeClock: todavía no se saca (explicación de la ZONA del nivel 8, del COMBO del nivel 9)', neutral: '() => false',
    impl: `serveHeld() {
    return this.l8.g8ServeHold() || this.l9c.g9cServeHold();
  }` },
  { sig: 'botServeScripted(): boolean', doc: 'beginToss: el saque del rival va con el guion (nivel 1, cuadros del saque durante la subida)', neutral: '() => false',
    impl: `botServeScripted() {
    return this.l1.guideBotServeFrozen();
  }` },
  { sig: 'botTossHandFirst(tutRival: boolean): boolean', doc: 'beginToss: la pelota sigue en la mano del rival hasta su cuadro 2 (nivel 1); la guía congela la subida', neutral: '() => false',
    impl: `botTossHandFirst(tutRival: boolean) {
    const handFirst = tutRival && this.l1.l1PreServe();
    this.l1.l1TossWait = handFirst;
    return handFirst;
  }` },
  { sig: 'onBotTossRelease(): void', doc: 'beginToss (con botTossHandFirst): el clip del rival soltó la pelota', neutral: '() => undefined',
    impl: `onBotTossRelease() {
    this.l1.l1TossWait = false;
  }` },
  { sig: 'autoServeOnFault(): boolean', doc: 'tickServeClock, reloj del saque en 0 tras una falta: la guía saca sola (nivel 2, P1; puntos guiados en que sacas tú)', neutral: '() => false',
    impl: `autoServeOnFault() {
    return (this.m.guide === 'spin' && this.m.score.played === 0) || (!!this.sp.spKind() && this.m.meServes);
  }` },
  { sig: 'rivalWaitsAtNet(): boolean', doc: 'placeForServe: el rival espera tu saque cerca de la red (nivel 8, P1; nivel 9, P2)', neutral: '() => false',
    impl: `rivalWaitsAtNet() {
    return this.l8.g8Point() === 0 || this.l9.g9Point();
  }` },
  { sig: 'onPointMissions(w: Who): void', doc: 'pointTo, punto decidido: misiones de la guía (saque directo del nivel 1, DEFENSIVO del nivel 2, ZONA del nivel 8)', neutral: '() => undefined',
    impl: `onPointMissions(w: Who) {
    const m = this.m;
    if (m.guide === 'first' && m.score.played === 2 && w === 'player') this.guideMission('guideDirectServe');
    // (25-11-2026, usuario) nivel 2, P1: la alerta "Usar defensivo" al ganar el punto, antes del marcador
    if (m.guide === 'spin' && m.score.played === 0 && w === 'player' && this.l2.l2DefUsed) m.tutMission('t02Def', 'Usar defensivo');
    // (29-11-2026, usuario) nivel 8, P1: la misión "Entra en ZONA" sale al ganar el punto (antes, al entrar en ZONA antes de sacar)
    if (this.l8.g8Point() === 0 && w === 'player' && m.zone.active('player')) m.tutMission('tZone');
  }` },
  { sig: 'onPointAlerts(w: Who): void', doc: 'pointTo: avisos de misión que la guía guardó para el punto ganado (DESCONCENTRACIÓN del nivel 8, niveles 6 y 7)', neutral: '() => undefined',
    impl: `onPointAlerts(w: Who) {
    const m = this.m;
    if (w === 'player' && this.l8.g8Point() === 1 && m.rallyRemaining === 0) m.tutMission('tDescon'); // (27-11-2026, usuario) nivel 8
    if ((this.smash.g6Smash || this.l7.g7Point() === 1) && w === 'player') {
      // (27-11-2026, usuario) nivel 6: los avisos de misión del P2 (Usar Ulti…) salen al ganar ese punto
      const q = this.l6.g6AlertQ;
      this.l6.g6AlertQ = [];
      q.forEach((f, i) => m.time.delayedCall(500 + i * 700, () => m.sys.isActive() && f()));
    }
  }` },
  { sig: 'pointIsPractice(): boolean', doc: 'pointTo: el punto no suma en el marcador (práctica)', neutral: '() => false',
    impl: `pointIsPractice() {
    return this.l6.g6Practice();
  }` },
  { sig: 'nextPointExtraMs(): number', doc: 'pointTo: espera extra antes del punto siguiente (nivel 6: el rival va a por su raqueta)', neutral: '() => 0',
    impl: `nextPointExtraMs() {
    return this.smash.g6Smash ? G6_FETCH_WAIT_MS : 0;
  }` },
  { sig: 'rallyClockHeld(): boolean', doc: 'tickRallyClock: la cuenta del peloteo quieta (controles bloqueados por la guía del nivel 8)', neutral: '() => false',
    impl: `rallyClockHeld() {
    return this.l8.g8ControlsBlocked();
  }` },
  { sig: 'rallyZeroFails(): boolean', doc: 'tickRallyClock: con la cuenta en 0 falla también el golpe forzado (nivel 8, P2)', neutral: '() => false',
    impl: `rallyZeroFails() {
    return this.l8.g8Point() === 1;
  }` },
  { sig: 'botMissAt(): number | null', doc: 'tutorialGuardPoint: tras cuántos golpes falla el rival en los puntos libres de la guía (niveles 6 y 8, P1); null = la regla de siempre', neutral: '() => null',
    impl: `botMissAt(): number | null {
    return this.l6.g6Point() === 0 ? Phaser.Math.Between(3, 5) : this.l8.g8Point() === 0 ? Phaser.Math.Between(2, 3) : null;
  }` },
  { sig: 'serveSpeedHidden(): boolean', doc: 'announceServeSpeed: sin el aviso de la velocidad del saque (nivel 9, P1)', neutral: '() => false',
    impl: `serveSpeedHidden() {
    return this.l9c.g9cPoint();
  }` },
]);
