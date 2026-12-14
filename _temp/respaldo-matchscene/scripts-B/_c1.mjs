import fs from 'node:fs';
import { ed, addHooks, SCENE, DIR, HOOKS } from './_bhelp.mjs';
ed(DIR, [
  ["    this.l9c.g9cCtrlHidden = false; // (cambio 894)\n  }", `    this.l9c.g9cCtrlHidden = false; // (cambio 894)
    // (cambio 976, usuario) lo que podía traer un valor de un partido anterior (la escena se reutiliza; antes solo lo limpiaba startPoint o nadie)
    this.l6.g6CamK = 0; // zoom del nivel 6 (g6Zoom mira g6Point: con esto ya no deja zoom viejo)
    this.l2.l2AimPause = 'none'; // pausa del saque (apuntar) del nivel 1
    this.smash.g6Smash = false; // SMASH guiado (g5Sm) y su paso
    this.smash.g5St = 'serve';
    this.l8.g8PushAt = null; // empujón de la ZONA del nivel 8 (g8BotScripted)
    this.l8.g8PushHold = null;
    this.l8.g8HiddenControls = null; // controles ocultos del nivel 8 (los objetos viejos ya no existen)
    this.l9c.g9cHold = null; // pelota del COMBO del nivel 9
  }`],
  // stageLob: el SMASH guiado se suma al gancho del globo quieto
  ["  lobStunPause() {\n    return this.l6.g6Point() === 1 && this.l6.g6St === 'stunp' && !!this.l6.g6Hold;", "  lobStunPause() {\n    return (this.smash.g5Sm() && (this.smash.g5St === 'circle' || this.smash.g5St === 'run')) || (this.l6.g6Point() === 1 && this.l6.g6St === 'stunp' && !!this.l6.g6Hold); // (cambio 976) el g5 estaba en la escena"],
  // stageRival: g8BotScripted y g9cHold al principio de botFrozen (todo de solo lectura)
  ["    return (\n      this.l1.guideBotFrozen() ||", "    return (\n      this.l8.g8BotScripted() || this.l9c.g9cHold !== null || // (cambio 976) antes en MatchScene.stageRival, delante de este gancho\n      this.l1.guideBotFrozen() ||"],
]);
ed(HOOKS, [["/** stageLob: el globo queda quieto en la pausa del rival aturdido (nivel 6, P2) */", "/** stageLob: el globo (y su círculo) quieto en una pausa de la guía (SMASH guiado de los niveles 5 y 6; rival aturdido del nivel 6, P2) */"]]);
ed(SCENE, [
  ["const lobHeld = (this.tutDirector.smash.g5Sm() && (this.tutDirector.smash.g5St === 'circle' || this.tutDirector.smash.g5St === 'run')) || this.tut.lobStunPause();", "const lobHeld = this.tut.lobStunPause();"],
  ["|| (this.phase === 'pointover' && !fetch) || this.tutDirector.l8.g8BotScripted() || this.tutDirector.l9c.g9cHold !== null || this.tut.botFrozen() ?", "|| (this.phase === 'pointover' && !fetch) || this.tut.botFrozen() ?"],
  ["      if (!this.tutDirector.l8.g8HiddenControls) this.joy.setHidden(false); // (paso 6, B) excepción: ver docs (valor viejo)", "      if (!this.tut.controlsHidden()) this.joy.setHidden(false);"],
  [`      // (paso 6, B) excepción: g6CamK no lo limpia nadie y esta cuenta corre en todos los partidos (un valor viejo se suelta solo)
      const l6 = this.tutDirector.l6;
      const gw = l6.g6Zoom() ? 1 : 0; // (27-11-2026, usuario) se acerca desde que la ULTI va hacia él
      l6.g6CamK += (gw - l6.g6CamK) * Math.min(1, dt * (gw ? 3 : 2.5));
      if (l6.g6CamK < 0.002) l6.g6CamK = 0;
      if (l6.g6CamK > 0) {
        const gk = l6.g6CamK * l6.g6CamK * (3 - 2 * l6.g6CamK);
        const r6 = this.bot.racket;
        const bp = project(r6 ? (this.bot.x + r6.x) / 2 : this.bot.x, r6 ? (this.bot.y + r6.y) / 2 : this.bot.y); // (27-11-2026, usuario) el rival y su raqueta
        cam.setZoom(cam.zoom * (1 + G6_ZOOM * gk));
        cam.scrollX += (this.baseScrollX + (bp.sx - VIEW.W / 2) - cam.scrollX) * gk;
        cam.scrollY += (bp.sy - G6_FOCUS_LIFT - this.scale.height / 2 - cam.scrollY) * gk;
      }
`, `      this.tut.cameraFocus(cam, dt); // (cambio 976) nivel 6, P2: la cámara se acerca al rival aturdido con la raqueta en el suelo
`],
  [`    const l2 = this.tutDirector.l2; // (paso 6, B) excepción: la pausa del saque del nivel 1 no la limpia init y el botón se puede tocar antes del primer punto
    if (this.paused || this.server !== 'player' || !this.meServes || l2.l2AimPause === 'on') return;
    // (25-11-2026, usuario) nivel 2, P1: tras lanzar, el golpe no se puede dar hasta que pase la pausa del reloj (si no, el 2.º toque rápido sacaba antes)
    if (this.aimPausePoint() && this.phase === 'toss' && l2.l2AimPause === 'none') return;
    if (l2.l2AimPause === 'wait') { // (25-11-2026, usuario) tras el reloj: P2 tocando la pantalla, P3 con el botón de SAQUE DIRECTO
      const ls = this.guideServeLesson();
      if ((ls === 'tap' && !fromTap) || (ls === 'direct' && fromTap)) return;
      l2.l2AimRelease();
      if (this.phase === 'toss' && this.serveCtl.state === 'AIMING') this.beginSwing();
      return;
    }
`, `    if (this.paused || this.server !== 'player' || !this.meServes || this.tut.serveAimPaused()) return;
    // (25-11-2026, usuario) nivel 2, P1: tras lanzar, el golpe no se puede dar hasta que pase la pausa del reloj (si no, el 2.º toque rápido sacaba antes)
    if (this.tut.serveAimTooEarly()) return;
    const aimWait = this.tut.serveAimWait(fromTap); // (25-11-2026, usuario) tras el reloj: P2 tocando la pantalla, P3 con el botón de SAQUE DIRECTO
    if (aimWait) {
      if (aimWait === 'go' && this.phase === 'toss' && this.serveCtl.state === 'AIMING') this.beginSwing();
      return;
    }
`],
]);

addHooks('cambio 976, las 9 excepciones de la parte B', [
  { sig: 'controlsHidden(): boolean', doc: 'entranceWalk: los controles los ocultó la guía (nivel 8): el joystick no vuelve', neutral: '() => false',
    impl: `controlsHidden() {
    return !!this.l8.g8HiddenControls;
  }` },
  { sig: 'cameraFocus(cam: Phaser.Cameras.Scene2D.Camera, dt: number): void', doc: 'stageCamera: la cámara se acerca a lo que enseña la guía (nivel 6, P2: el rival aturdido y su raqueta)', neutral: '() => undefined',
    impl: `cameraFocus(cam: Phaser.Cameras.Scene2D.Camera, dt: number) {
    const m = this.m;
    const l6 = this.l6;
    const gw = l6.g6Zoom() ? 1 : 0; // (27-11-2026, usuario) se acerca desde que la ULTI va hacia él
    l6.g6CamK += (gw - l6.g6CamK) * Math.min(1, dt * (gw ? 3 : 2.5));
    if (l6.g6CamK < 0.002) l6.g6CamK = 0;
    if (l6.g6CamK > 0) {
      const gk = l6.g6CamK * l6.g6CamK * (3 - 2 * l6.g6CamK);
      const r6 = m.bot.racket;
      const bp = project(r6 ? (m.bot.x + r6.x) / 2 : m.bot.x, r6 ? (m.bot.y + r6.y) / 2 : m.bot.y); // (27-11-2026, usuario) el rival y su raqueta
      cam.setZoom(cam.zoom * (1 + G6_ZOOM * gk));
      cam.scrollX += (m.baseScrollX + (bp.sx - VIEW.W / 2) - cam.scrollX) * gk;
      cam.scrollY += (bp.sy - G6_FOCUS_LIFT - m.scale.height / 2 - cam.scrollY) * gk;
    }
  }` },
  { sig: 'serveAimPaused(): boolean', doc: 'onServeButton: el saque está en la pausa de apuntar (nivel 1): el botón no hace nada', neutral: '() => false',
    impl: `serveAimPaused() {
    return this.l2.l2AimPause === 'on';
  }` },
  { sig: 'serveAimTooEarly(): boolean', doc: 'onServeButton: tras lanzar, el golpe espera a la pausa del reloj (nivel 1, P2 y P3)', neutral: '() => false',
    impl: `serveAimTooEarly() {
    return this.m.aimPausePoint() && this.m.phase === 'toss' && this.l2.l2AimPause === 'none';
  }` },
  { sig: "serveAimWait(fromTap: boolean): 'go' | 'skip' | null", doc: "onServeButton tras el reloj de apuntar: 'go' = se suelta y golpea, 'skip' = no era ese gesto; null = sin pausa", neutral: '() => null',
    impl: `serveAimWait(fromTap: boolean): 'go' | 'skip' | null {
    if (this.l2.l2AimPause !== 'wait') return null;
    const ls = this.m.guideServeLesson();
    if ((ls === 'tap' && !fromTap) || (ls === 'direct' && fromTap)) return 'skip';
    this.l2.l2AimRelease();
    return 'go';
  }` },
]);

