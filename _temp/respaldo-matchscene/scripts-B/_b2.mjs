import { ed, addHooks, SCENE, DIR } from './_bhelp.mjs';
ed(SCENE, [
  // recordHit
  [`    if (v === 'player' && defensive && this.practicingReturns()) {
      // (25-11-2026, usuario) nivel 2: una sola vez, la haces tú; la devolución va lejos del bot y el punto es tuyo
      this.guidePracticeStep = 2;
      this.l2Lock = false;
      this.l2Won = true;
      // (25-11-2026, usuario) la misión del DEFENSIVO se cumple al GANAR el punto (pointTo, antes del marcador), no al usarlo
      this.l2DefUsed = true;
      this.time.delayedCall(0, () => {
        if (!this.l2Won || this.phase !== 'rally') return;
        aimShot(this.ball.s, COURT.right - 70, this.bot.y < LAT_C ? COURT.bottom - 45 : COURT.top + 45, 700, 20);
      });
    }
`, `    if (v === 'player' && defensive) this.tut.onPlayerDefensive(); // (paso 6, B2) nivel 2: el DEFENSIVO de la práctica
`],
  // activateSmash
  [`    if (this.g8ControlsBlocked()) return false;
    if (this.g4Point() !== null) return this.g4Point() === 0 && this.g4St === 'wait' ? this.g4Special() : false; // (26-11-2026, usuario) nivel 4 guiado
    if (this.g5Point() !== null) return this.g5Point() === 3 && this.g5St === 'spwait' ? this.g5Special() : false;
`, `    const guided = this.tut.specialPress(); // (paso 6, B2) niveles 4, 5 y 8: el guion decide el ESPECIAL
    if (guided !== null) return guided;
`],
  // lungeShot
  [": normalReturn && this.g9cPoint() ? this.g9cComboCorner() : null;", ": normalReturn ? this.tut.comboCornerSpot() : null;"],
  [`    if (this.g9cPoint() && this.g9cSt === 'wide') this.smashableLob(s, this.g9cRivalT(), LAT_C); // (cambio 896) círculo en la T del rival
    else if (this.g7Point() === 0) this.smashableLob(s, NET_X + (COURT.right - NET_X) * 0.5, LAT_C); // (27-11-2026, usuario)`,
   `    const guidedLob = this.tut.lungeLobSpot(); // (paso 6, B2) (cambio 896) nivel 9: círculo en la T del rival; nivel 7, P1: globo con círculo
    if (guidedLob) this.smashableLob(s, guidedLob.x, guidedLob.y); // (27-11-2026, usuario)`],
  // checkHits
  ["if (this.rallyForcedShot || this.g9cHold || this.tut.ballHeld()) return;", "if (this.rallyForcedShot || this.tut.ballHeld()) return;"],
  ["!this.bot.remateLanding && !(this.guide === 'spin' && this.score.played === 1) && !this.g8BotScripted() && !this.g9cBotStill() && !this.g9cSteering()) {", "!this.bot.remateLanding && !this.tut.botReturnScripted()) {"],
  ["(this.spLobPlays() && this.inReach(this.bot, s, HIT_RANGE * 2.4));", "(this.tut.botWideReach() && this.inReach(this.bot, s, HIT_RANGE * 2.4));"],
  // playerHit
  ["!(comboKind === 'spin' && this.comboSpinSide !== 0)) ({ x: tx, y: ty } = this.g9cComboCorner());", "!(comboKind === 'spin' && this.comboSpinSide !== 0)) ({ x: tx, y: ty } = this.tut.comboCornerSpot()!); // comboCorner() => hay esquina"],
  ["    if (this.g7St !== 'dash') s.z = Math.max(s.z, 22);", "    if (!this.tut.guidedDash()) s.z = Math.max(s.z, 22);"],
  [`    const practiceLimit = this.practiceChargeLimit();
    if (practiceLimit && charged && c >= practiceLimit) this.guidePracticeStep++;
`, `    this.tut.onChargedHit(charged, c); // (paso 6, B2) nivel 2: paso de la práctica de la carga
`],
  // tickRemate
  [`    if (this.g5RemAt && this.g5Sm() && this.g5St === 'go') {
      r.t = r.T * Math.min(1, G5_RING_FROM + (1 - G5_RING_FROM) * ((performance.now() - this.g5RemAt) / 2000));
    } else {`, `    if (this.tut.remateRingClock(r)) {
      // (paso 6, B2) nivel 5: el aro se cierra con el reloj de la guía
    } else {`],
  [`    if (this.g5Sm() && this.g5St === 'go' && (p >= G5_RING_FROM || this.g5RemAt)) {
      const slowP = this.g5RemAt ? p : G5_RING_FROM;
      if (!this.g5RemAt) {
        r.t = r.T * G5_RING_FROM;
        this.g5RemAt = performance.now();
        this.g5RemBall = { ...this.ball.s };
        this.setSlowMo(1); // el reloj corre en tiempo real
        r.ring.setDepth(5606);
        r.g.setDepth(5604); // (26-11-2026, usuario) los 4 cuadros donde apuntar, también sobre el oscuro
        this.g5Clock?.destroy();
        this.g5Clock = this.guideClock(2000, this.scale.height * 0.46 + 106); // (27-11-2026, usuario) un poco más arriba
      }
      this.drawRemateAim(r);
      this.drawRemateRing(r.ring, slowP);
      if (performance.now() - this.g5RemAt >= 2000 && this.g5Clock) {
        this.g5Clock.destroy();
        this.g5Clock = undefined;
      }
      if (performance.now() - this.g5RemAt >= 2000 + L2_DEF_AUTO_MS) this.remateHit(); // 15 s: sale solo
      return;
    }
`, `    if (this.tut.remateRingHold(r, p)) return; // (paso 6, B2) nivel 5: con el aro casi cerrado se para todo (lo lleva la guía)
`],
  // toggleCharge
  [`    // la ESTIRADA // nivel 6, P2 y P3: sin CARGAR golpe (solo el botón de la ULTI; el toque del SMASH sí pasa). El del nivel 5 (g5Sm) queda aquí
    if (this.g5Sm() && !this.remateCine && (this.g5St !== 'charge' || this.charging)) return; // (el toque del REMATE sí pasa) // (26-11-2026, usuario) nivel 5: cargar solo cuando se pide // (26-11-2026, usuario) nivel 4: cargar solo cuando se pide (y sin cancelarla)
`, `    // la ESTIRADA // nivel 6, P2 y P3: sin CARGAR golpe (solo el botón de la ULTI; el toque del SMASH sí pasa). (B2) el del nivel 5 también va ahí
`],
  ["if (this.remateCine && !this.paused && this.g5RemAt && performance.now() - this.g5RemAt < 2000) return;", "if (this.remateCine && !this.paused && this.tut.remateClockRunning()) return;"],
  ["if (!this.unlocked('charge') && !this.practiceChargeLimit() && !this.g4ChargeOk() && !this.g7ChargeOk()) return;", "if (!this.unlocked('charge') && !this.tut.chargeAllowed()) return;"],
  // updateCharge
  ["this.charge = Math.min(this.practiceChargeLimit() || 1, this.charge + dt / 1.1);", "this.charge = Math.min(this.tut.chargeCap() || 1, this.charge + dt / 1.1);"],
  // canStartRemate
  ["      (!(this.g5St === 'fed' || this.g5St === 'circle' || this.g5St === 'run') || (this.g5Point() === null && !this.g6Smash)) &&\n", "      !this.tut.remateJumpHeld() &&\n"],
]);
ed(DIR, [
  ["  chargeBlocked() {\n    const m = this.m;\n", "  chargeBlocked() {\n    const m = this.m;\n    // (B2) antes en MatchScene.toggleCharge, justo antes de este gancho: nivel 5, cargar solo cuando se pide (el toque del REMATE sí pasa)\n    if (this.smash.g5Sm() && !m.remateCine && (this.smash.g5St !== 'charge' || m.charging)) return true;\n"],
  ["  ballHeld() {\n    return this.l9c.g9cScripted();", "  ballHeld() {\n    return this.l9c.g9cHold !== null || this.l9c.g9cScripted(); // (B2) g9cHold estaba antes en MatchScene.checkHits"],
]);
addHooks('B2, golpes y carga', [
  { sig: 'onPlayerDefensive(): void', doc: 'recordHit: usaste el DEFENSIVO (nivel 2: la práctica lo cuenta y la devolución va lejos)', neutral: '() => undefined',
    impl: `onPlayerDefensive() {
    if (!this.l2.practicingReturns()) return;
    // (25-11-2026, usuario) nivel 2: una sola vez, la haces tú; la devolución va lejos del bot y el punto es tuyo
    this.l2.guidePracticeStep = 2;
    this.l2.l2Lock = false;
    this.l2.l2Won = true;
    // (25-11-2026, usuario) la misión del DEFENSIVO se cumple al GANAR el punto (pointTo, antes del marcador), no al usarlo
    this.l2.l2DefUsed = true;
    this.m.time.delayedCall(0, () => {
      if (!this.l2.l2Won || this.m.phase !== 'rally') return;
      aimShot(this.m.ball.s, COURT.right - 70, this.m.bot.y < LAT_C ? COURT.bottom - 45 : COURT.top + 45, 700, 20);
    });
  }` },
  { sig: 'specialPress(): boolean | null', doc: 'activateSmash: null = la guía no decide; si no, lo que devuelve el ESPECIAL (niveles 4, 5 y 8)', neutral: '() => null',
    impl: `specialPress(): boolean | null {
    if (this.l8.g8ControlsBlocked()) return false;
    if (this.l4.g4Point() !== null) return this.l4.g4Point() === 0 && this.l4.g4St === 'wait' ? this.l4.g4Special() : false; // (26-11-2026, usuario) nivel 4 guiado
    if (this.l5.g5Point() !== null) return this.l5.g5Point() === 3 && this.smash.g5St === 'spwait' ? this.l5.g5Special() : false;
    return null;
  }` },
  { sig: 'comboCornerSpot(): { x: number; y: number } | null', doc: 'lungeShot / playerHit: la esquina del guion para el COMBO (nivel 9, P1); null = sin esquina', neutral: '() => null',
    impl: `comboCornerSpot() {
    return this.l9c.g9cPoint() ? this.l9c.g9cComboCorner() : null;
  }` },
  { sig: 'lungeLobSpot(): { x: number; y: number } | null', doc: 'lungeShot: la estirada devuelve un globo con círculo a este punto (nivel 9 P1 AMPLIO, nivel 7 P1)', neutral: '() => null',
    impl: `lungeLobSpot() {
    if (this.l9c.g9cPoint() && this.l9c.g9cSt === 'wide') return { x: this.l9c.g9cRivalT(), y: LAT_C };
    if (this.l7.g7Point() === 0) return { x: NET_X + (COURT.right - NET_X) * 0.5, y: LAT_C };
    return null;
  }` },
  { sig: 'botReturnScripted(): boolean', doc: 'checkHits: la devolución del rival la lleva el guion (nivel 2 P2, nivel 8, nivel 9 P1)', neutral: '() => false',
    impl: `botReturnScripted() {
    return (this.m.guide === 'spin' && this.m.score.played === 1) || this.l8.g8BotScripted() || this.l9c.g9cBotStill() || this.l9c.g9cSteering();
  }` },
  { sig: 'botWideReach(): boolean', doc: 'checkHits: el rival llega más lejos a la pelota del guion (globo / cortita / remate guiados)', neutral: '() => false',
    impl: `botWideReach() {
    return this.sp.spLobPlays();
  }` },
  { sig: 'guidedDash(): boolean', doc: 'playerHit: tu golpe sale de la ESTIRADA guiada (nivel 7): la pelota no se sube', neutral: '() => false',
    impl: `guidedDash() {
    return this.l7.g7St === 'dash';
  }` },
  { sig: 'onChargedHit(charged: boolean, c: number): void', doc: 'playerHit: golpe cargado (nivel 2: paso de la práctica)', neutral: '() => undefined',
    impl: `onChargedHit(charged: boolean, c: number) {
    const practiceLimit = this.l2.practiceChargeLimit();
    if (practiceLimit && charged && c >= practiceLimit) this.l2.guidePracticeStep++;
  }` },
  { sig: 'remateRingClock(r: RemateCine): boolean', doc: 'tickRemate: true = el reloj de la guía pone el tiempo del REMATE (nivel 5, aro cerrándose despacio)', neutral: '() => false',
    impl: `remateRingClock(r: RemateCine) {
    if (!(this.smash.g5RemAt && this.smash.g5Sm() && this.smash.g5St === 'go')) return false;
    r.t = r.T * Math.min(1, G5_RING_FROM + (1 - G5_RING_FROM) * ((performance.now() - this.smash.g5RemAt) / 2000));
    return true;
  }` },
  { sig: 'remateRingHold(r: RemateCine, p: number): boolean', doc: 'tickRemate: true = el aro está en la pausa de la guía (nivel 5) y este cuadro ya se dibujó', neutral: '() => false',
    impl: `remateRingHold(r: RemateCine, p: number) {
    const m = this.m;
    if (!(this.smash.g5Sm() && this.smash.g5St === 'go' && (p >= G5_RING_FROM || this.smash.g5RemAt))) return false;
    const slowP = this.smash.g5RemAt ? p : G5_RING_FROM;
    if (!this.smash.g5RemAt) {
      r.t = r.T * G5_RING_FROM;
      this.smash.g5RemAt = performance.now();
      this.smash.g5RemBall = { ...m.ball.s };
      m.setSlowMo(1); // el reloj corre en tiempo real
      r.ring.setDepth(5606);
      r.g.setDepth(5604); // (26-11-2026, usuario) los 4 cuadros donde apuntar, también sobre el oscuro
      this.l5.g5Clock?.destroy();
      this.l5.g5Clock = m.guideClock(2000, m.scale.height * 0.46 + 106); // (27-11-2026, usuario) un poco más arriba
    }
    m.drawRemateAim(r);
    m.drawRemateRing(r.ring, slowP);
    if (performance.now() - this.smash.g5RemAt >= 2000 && this.l5.g5Clock) {
      this.l5.g5Clock.destroy();
      this.l5.g5Clock = undefined;
    }
    if (performance.now() - this.smash.g5RemAt >= 2000 + L2_DEF_AUTO_MS) m.remateHit(); // 15 s: sale solo
    return true;
  }` },
  { sig: 'remateClockRunning(): boolean', doc: 'toggleCharge con tu REMATE en curso: el toque no golpea mientras corre el reloj del aro (nivel 5)', neutral: '() => false',
    impl: `remateClockRunning() {
    return !!this.smash.g5RemAt && performance.now() - this.smash.g5RemAt < 2000;
  }` },
  { sig: 'chargeAllowed(): boolean', doc: 'toggleCharge: la guía deja cargar aunque CARGANDO GOLPE no esté desbloqueado (niveles 2, 4 y 7)', neutral: '() => false',
    impl: `chargeAllowed() {
    return !!this.l2.practiceChargeLimit() || this.l4.g4ChargeOk() || this.l7.g7ChargeOk();
  }` },
  { sig: 'chargeCap(): number', doc: 'updateCharge: hasta dónde llega la carga (nivel 2); 0 = sin tope', neutral: '() => 0',
    impl: `chargeCap() {
    return this.l2.practiceChargeLimit();
  }` },
  { sig: 'remateJumpHeld(): boolean', doc: 'canStartRemate: el salto del SMASH no empieza antes ni durante la pausa CORRE AL CÍRCULO (niveles 5 y 6)', neutral: '() => false',
    impl: `remateJumpHeld() {
    return (this.smash.g5St === 'fed' || this.smash.g5St === 'circle' || this.smash.g5St === 'run') && !(this.l5.g5Point() === null && !this.smash.g6Smash);
  }` },
]);
