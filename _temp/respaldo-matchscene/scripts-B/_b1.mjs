import { ed, addHooks, SCENE, DIR } from './_bhelp.mjs';
// --- escena
ed(SCENE, [
  // stageBall
  ["    const g7BallHeld = this.g7Hold && (this.g7St === 'dwait' || this.g7St === 'dash' || (this.g7St === 'net' && this.g7Point() === 2));\n", ''],
  [`      const ls1 = this.guideServeLesson();
      const aimAt = ls1 === 'tap' ? ctl.t >= APEX_T - SERVE_CUE_S / 2 - L1_P2_PAUSE_LEAD_S
        : ls1 === 'direct' ? ctl.t >= APEX_T - srv.ch.serveContactDelay() : s.vz <= 0;
      if (this.aimPausePoint() && this.meServes && this.l2AimPause === 'none' && aimAt) this.l2AimStart(srv);
      if (this.l2AimPause === 'on' || this.l2AimPause === 'wait') this.l2AimTick();
      if (this.l1PreServe() && !this.l1AtTop && !this.l1TossWait && s.vz <= 0) {
        this.l1AtTop = true; // (cambio 827) llegó arriba: pausa con el rival en el frame 3
        s.vz = 0;
      }
      const aimFrozen = this.l2AimPause === 'on' || this.l2AimPause === 'wait' || this.l1EarlyServeHold() || this.l1TossWait; // (cambio 826) nivel 1: arriba hasta el paso 3
`, `      const aimFrozen = this.tut.tossPaused(srv, s, ctl); // (paso 6, B1) pausas del lanzamiento del saque de los niveles 1 y 2
`],
  ["ctl.t >= this.botPlan.pressAt && !this.l1PreServe()) this.beginSwing();", "ctl.t >= this.botPlan.pressAt && !this.tut.botServeHeld()) this.beginSwing();"],
  ["!this.guidedServeRestHeld && this.g8PushAt === null && !this.g8PushHold && !g7BallHeld && !this.g9HeldBall) {", "!this.guidedServeRestHeld && !this.tut.ballFrozen()) {"],
  ["const holdAt = this.remateCine && this.g5Sm() && this.g5St === 'go' ? G5_RING_FROM : REMATE.contactAt;", "const holdAt = this.remateCine && this.tut.remateRingPause() ? G5_RING_FROM : REMATE.contactAt;"],
  ["|| this.cineLock || this.guidedServeRestHeld || this.g8PushAt !== null || this.g9HeldBall) break;", "|| this.cineLock || this.guidedServeRestHeld || this.tut.ballPaused()) break;"],
  // stageLob
  ["getPlayer().level < BOT_REMATE_LEVEL && this.g5Point() !== 4 && this.g7Point() !== 0) || (this.lastHitter === 'bot'", "getPlayer().level < BOT_REMATE_LEVEL && !this.tut.botRemateLesson()) || (this.lastHitter === 'bot'"],
  ["|| (this.g6Point() === 1 && this.g6St === 'stunp' && !!this.g6Hold); // (27-11-2026) nivel 6", "|| this.tut.lobStunPause(); // (27-11-2026) nivel 6"],
  // stagePlayer
  [`    // (paso 5) las condiciones del tutorial que dependen de la guía van en this.tut.playerFrozen() (al final: todas son de solo lectura).
    // Quedan aquí las que son solo campos del tutorial (g9HeldBall, g9cHold, g7St, g5Sm): no miran la guía y se mueven con su nivel (paso 6)
    const frozen =
      this.g9HeldBall ||
      this.g9cHold !== null ||
      this.g7St === 'dash' ||
      this.charging ||
      this.remateCine !== null || // REMATE: lo coloca bajo la pelota tickRemate
      (this.g5Sm() && (this.g5St === 'charge' || this.g5St === 'drop' || this.g5St === 'circle' || this.g5St === 'spwait' || this.g5St === 'spcine' || this.g5St === 'botsp')) || // (26-11-2026) nivel 5: quieto en las pausas
`, `    // (paso 5 / B1) lo del tutorial va en this.tut.playerFrozen() (al final: todo es de solo lectura, el orden del || no cambia el resultado)
    const frozen =
      this.charging ||
      this.remateCine !== null || // REMATE: lo coloca bajo la pelota tickRemate
`],
  ["    const g9UltiWait = this.g9Point() && (this.g9St === 'serve' || this.g9St === 'feed') && !this.inferno.armed;\n", "    const g9UltiWait = this.tut.readyPoseOff();\n"],
  ["      (this.g9Point() && this.g9HeldBall && this.g9St === 'racket' && !this.smashArmed), // (02-12-2026, usuario)", "      this.tut.readyPoseHeld(), // (02-12-2026, usuario)"],
  // stageRival
  ["      const g9BotWaiting = this.g9Point() && !this.g9RacketChase();\n", "      const g9BotWaiting = this.tut.botWaitsForPlayer();\n"],
  ["&& !g9BotWaiting && !(this.g6Point() === 1 && this.phase === 'rally') ? this.botFetchRacket(dt) : null;", "&& !g9BotWaiting && !this.tut.racketFetchHeld() ? this.botFetchRacket(dt) : null;"],
  [`      // (paso 5) lo del tutorial que depende de la guía: this.tut.botFrozen() (al final; todo es de solo lectura). g8BotScripted y g9cHold
      // quedan aquí: miran campos del tutorial sin mirar la guía
      const mv = duelFrozen || this.entering || (this.phase === 'over' && !!bt.racket) || (this.phase === 'pointover' && !fetch) || this.g8BotScripted() || this.g9cHold !== null || this.tut.botFrozen() ?`,
   `      // (paso 5 / B1) lo del tutorial: this.tut.botFrozen() (al final; todo es de solo lectura). g9cHold queda aquí: no lo limpia init y la
      // etapa corre en la presentación (antes del primer startPoint), así que fuera del tutorial puede traer un valor viejo
      const mv = duelFrozen || this.entering || (this.phase === 'over' && !!bt.racket) || (this.phase === 'pointover' && !fetch) || this.g9cHold !== null || this.tut.botFrozen() ?`],
  ["|| !this.botAbilityUnlocked('defensive') || this.practicingReturns() || this.lessonPractice(),", "|| !this.botAbilityUnlocked('defensive') || this.tut.botAbilitiesOff() || this.lessonPractice(),"],
  // stageRender
  ["const showServeTag = waitingServe && !this.g8ServeHold() && !(this.g9cPoint() && this.g9cSt !== 'done');", "const showServeTag = waitingServe && !this.tut.serveTagHidden();"],
  // stageComboHud
  ["this.comboHud.setVisible((comboVisible || (this.g9cPoint() && (this.g9cSt === 'intro' || this.g9cSt === 'fly'))) && !(this.g9cPoint() && this.g9cSt === 'serve') && !this.skyHidden.length", "this.comboHud.setVisible((comboVisible || this.tut.comboHudForced()) && !this.tut.comboHudHidden() && !this.skyHidden.length"],
]);
// --- director: ganchos de antes que absorben términos (todo de solo lectura)
ed(DIR, [
  ["  playerFrozen() {\n    const m = this.m;\n    return (\n", "  playerFrozen() {\n    const m = this.m;\n    return (\n      // (B1) antes en MatchScene.stagePlayer, al principio del ||\n      this.l9.g9HeldBall ||\n      this.l9c.g9cHold !== null ||\n      this.l7.g7St === 'dash' ||\n      (this.smash.g5Sm() && (this.smash.g5St === 'charge' || this.smash.g5St === 'drop' || this.smash.g5St === 'circle' || this.smash.g5St === 'spwait' || this.smash.g5St === 'spcine' || this.smash.g5St === 'botsp')) ||\n"],
  ["    return (\n      this.l1.guideBotFrozen() ||", "    return (\n      this.l8.g8BotScripted() || // (B1) antes en MatchScene.stageRival, antes de g9cHold\n      this.l1.guideBotFrozen() ||"],
]);
addHooks('B1, etapas del cuadro', [
  { sig: 'tossPaused(srv: Actor, s: BallState, ctl: ServeController): boolean', doc: "stageBall, fase 'toss': pausas del lanzamiento (nivel 1 arriba del todo, nivel 2 apuntar); true = la pelota y el saque quietos", neutral: '() => false',
    impl: `tossPaused(srv: Actor, s: BallState, ctl: ServeController): boolean {
    const m = this.m;
    const ls1 = m.guideServeLesson();
    const aimAt = ls1 === 'tap' ? ctl.t >= APEX_T - SERVE_CUE_S / 2 - L1_P2_PAUSE_LEAD_S
      : ls1 === 'direct' ? ctl.t >= APEX_T - srv.ch.serveContactDelay() : s.vz <= 0;
    if (m.aimPausePoint() && m.meServes && this.l2.l2AimPause === 'none' && aimAt) this.l2.l2AimStart(srv);
    if (this.l2.l2AimPause === 'on' || this.l2.l2AimPause === 'wait') this.l2.l2AimTick();
    if (this.l1.l1PreServe() && !this.l1.l1AtTop && !this.l1.l1TossWait && s.vz <= 0) {
      this.l1.l1AtTop = true; // (cambio 827) llegó arriba: pausa con el rival en el frame 3
      s.vz = 0;
    }
    return this.l2.l2AimPause === 'on' || this.l2.l2AimPause === 'wait' || this.l1.l1EarlyServeHold() || this.l1.l1TossWait; // (cambio 826) nivel 1: arriba hasta el paso 3
  }` },
  { sig: 'botServeHeld(): boolean', doc: 'stageBall: el saque del bot no se golpea todavía (nivel 1, antes de terminar los pasos)', neutral: '() => false',
    impl: `botServeHeld() {
    return this.l1.l1PreServe();
  }` },
  { sig: 'ballFrozen(): boolean', doc: "stageBall, peloteo: la pelota la tiene quieta el guion (empujón de la ZONA, pausas del nivel 7, pelota parada del nivel 9)", neutral: '() => false',
    impl: `ballFrozen() {
    const g7BallHeld = this.l7.g7Hold && (this.l7.g7St === 'dwait' || this.l7.g7St === 'dash' || (this.l7.g7St === 'net' && this.l7.g7Point() === 2));
    return this.l8.g8PushAt !== null || !!this.l8.g8PushHold || !!g7BallHeld || this.l9.g9HeldBall;
  }` },
  { sig: 'ballPaused(): boolean', doc: 'stageBall, subpasos de la pelota: cortar los subpasos que quedan (la guía la acaba de parar)', neutral: '() => false',
    impl: `ballPaused() {
    return this.l8.g8PushAt !== null || this.l9.g9HeldBall;
  }` },
  { sig: 'remateRingPause(): boolean', doc: 'stageBall con tu REMATE en curso: la pelota espera en el aro de la guía del SMASH (G5_RING_FROM)', neutral: '() => false',
    impl: `remateRingPause() {
    return this.smash.g5Sm() && this.smash.g5St === 'go';
  }` },
  { sig: 'botRemateLesson(): boolean', doc: 'stageLob / tutLowLevel: el SMASH del rival se enseña ahora (nivel 5, P4; nivel 7, P1) aunque el nivel sea bajo', neutral: '() => false',
    impl: `botRemateLesson() {
    return this.l5.g5Point() === 4 || this.l7.g7Point() === 0;
  }` },
  { sig: 'lobStunPause(): boolean', doc: 'stageLob: el globo queda quieto en la pausa del rival aturdido (nivel 6, P2)', neutral: '() => false',
    impl: `lobStunPause() {
    return this.l6.g6Point() === 1 && this.l6.g6St === 'stunp' && !!this.l6.g6Hold;
  }` },
  { sig: 'readyPoseOff(): boolean', doc: 'stagePlayer: sin la guardia al esperar la pelota (nivel 9, P2, antes de la ULTI)', neutral: '() => false',
    impl: `readyPoseOff() {
    return this.l9.g9Point() && (this.l9.g9St === 'serve' || this.l9.g9St === 'feed') && !this.m.inferno.armed;
  }` },
  { sig: 'readyPoseHeld(): boolean', doc: 'stagePlayer: la guardia se mantiene en la pausa del ESPECIAL (nivel 9, P2)', neutral: '() => false',
    impl: `readyPoseHeld() {
    return this.l9.g9Point() && this.l9.g9HeldBall && this.l9.g9St === 'racket' && !this.m.smashArmed;
  }` },
  { sig: 'botWaitsForPlayer(): boolean', doc: 'stageRival: el rival sin raqueta no va a por ella, espera tu ESPECIAL (y su aturdido corre igual)', neutral: '() => false',
    impl: `botWaitsForPlayer() {
    return this.l9.g9Point() && !this.l9.g9RacketChase();
  }` },
  { sig: 'racketFetchHeld(): boolean', doc: 'stageRival: el rival no va a por su raqueta en el peloteo (nivel 6, P2)', neutral: '() => false',
    impl: `racketFetchHeld() {
    return this.l6.g6Point() === 1 && this.m.phase === 'rally';
  }` },
  { sig: 'botAbilitiesOff(): boolean', doc: 'stageRival: el cerebro del rival sin habilidades (práctica de devoluciones del nivel 2)', neutral: '() => false',
    impl: `botAbilitiesOff() {
    return this.l2.practicingReturns();
  }` },
  { sig: 'serveTagHidden(): boolean', doc: 'stageRender: sin el aviso del turno de saque (nivel 8 en su explicación, nivel 9 P1)', neutral: '() => false',
    impl: `serveTagHidden() {
    return this.l8.g8ServeHold() || (this.l9c.g9cPoint() && this.l9c.g9cSt !== 'done');
  }` },
  { sig: 'comboHudForced(): boolean', doc: 'stageComboHud: la barra del COMBO se ve aunque no toque (presentación del nivel 9, P1)', neutral: '() => false',
    impl: `comboHudForced() {
    return this.l9c.g9cPoint() && (this.l9c.g9cSt === 'intro' || this.l9c.g9cSt === 'fly');
  }` },
  { sig: 'comboHudHidden(): boolean', doc: 'stageComboHud: la barra del COMBO oculta (nivel 9, P1, antes del saque)', neutral: '() => false',
    impl: `comboHudHidden() {
    return this.l9c.g9cPoint() && this.l9c.g9cSt === 'serve';
  }` },
]);
