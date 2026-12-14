const edit = require('../_temp/rep.cjs');
const L8 = 'src/scenes/match/tutorial/levels/L8.ts';
edit(L8, [
[`import { rand, clamp, SP_TEXT,`, `import { rand, clamp, P_X, LAT_C, SP_TEXT,`],
[`import { spritesIn } from '../../../../fx/SmashCinematic';`, `import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { Y_MIN, Y_MAX } from '../../lane';
import type { BotShot } from '../TutorialHooks';`],
[`  g8Point(): 0 | 1 | null {`, `  /**
   * (cambio 985, usuario: "en P1 la estirada se ve rara: mantén al personaje cerca de la T para que el golpe del rival le llegue; mejor dejarlo
   * tomado") P1, peloteo: mientras te llega la pelota del rival quedas TOMADO un poco más abajo de la T (el guion te lleva rápido y sin joystick)
   * y sus golpes van ahí (botRallyShot; el que falla, no): llegas con el golpe normal, sin ESTIRADA.
   */
  g8Held() {
    return this.g8Point() === 0 && this.m.phase === 'rally' && this.m.lastHitter === 'bot' && !this.m.serving;
  }
  /** el punto un poco más abajo de la T (como el del nivel 9) */
  g8Spot() {
    return { x: clamp(this.m.guideServiceLine() - 110, P_X[0], P_X[1]), y: clamp(LAT_C, Y_MIN, Y_MAX) };
  }
  /** P1: el golpe del rival (salvo el que falla) va a tu sitio bajo la T */
  g8RallyShot(shot: BotShot, out: boolean): BotShot {
    if (this.g8Point() !== 0 || out || shot.power) return shot;
    const t = this.g8Spot();
    return { ...shot, tx: clamp(t.x + 85, COURT.left + 45, NET_X - 115), ty: clamp(t.y + rand(-20, 20), COURT.top + 60, COURT.bottom - 60), kind: 'normal', intent: 'normal', margin: 24 };
  }
  private g8TickHeld(dt: number) {
    if (!this.g8Held()) return;
    const pl = this.m.player;
    const t = this.g8Spot();
    stopMotion(this.m.motion);
    const k = Math.min(1, dt * 9);
    pl.x += (t.x - pl.x) * k;
    pl.y += (t.y - pl.y) * k;
  }

  g8Point(): 0 | 1 | null {`],
[`    // ---------------- P1: ZONA
    if (pt === 0) {`, `    // ---------------- P1: ZONA
    if (pt === 0) {
      this.g8TickHeld(this.m.game.loop.delta / 1000); // (cambio 985) tomado bajo la T mientras llega la pelota del rival`]]);
const TD = 'src/scenes/match/tutorial/TutorialDirector.ts';
edit(TD, [
[`      this.l8.g8ControlsBlocked() ||`, `      this.l8.g8ControlsBlocked() ||
      this.l8.g8Held() || // (cambio 985) nivel 8, P1: tomado bajo la T mientras llega la pelota del rival`],
[`  guidedReturnSpot() {
    return this.l9.g9Point() ? this.l9.g9GoBelowT() : null;`, `  /** (cambio 985) nivel 8, P1: los golpes del rival van a tu sitio bajo la T */
  botRallyShot(shot: BotShot, out: boolean): BotShot {
    return this.l8.g8RallyShot(shot, out);
  }
  guidedReturnSpot() {
    if (this.l8.g8Point() === 0) return this.l8.g8Spot(); // (cambio 985) nivel 8, P1: la primera devolución también va bajo la T (tickG8 te lleva)
    return this.l9.g9Point() ? this.l9.g9GoBelowT() : null;`]]);
const TH = 'src/scenes/match/tutorial/TutorialHooks.ts';
edit(TH, [
[`  guidedReturnSpot(): { x: number; y: number } | null;`, `  guidedReturnSpot(): { x: number; y: number } | null;
  /** botHit: el golpe del rival en el peloteo, cambiado por el guion (nivel 8, P1: a tu sitio bajo la T); \`out\` = es el que falla */
  botRallyShot(shot: BotShot, out: boolean): BotShot;`],
[`  guidedReturnSpot: () => null,`, `  guidedReturnSpot: () => null,
  botRallyShot: (shot) => shot,`]]);
edit('tests/tutorialHooks.test.ts', [[`  guidedReturnSpot: [null],`, `  guidedReturnSpot: [null],
  botRallyShot: [shot, [shot, false]], // (cambio 985)`]]);
edit('src/scenes/MatchScene.ts', [[`    // (05-12-2026, usuario) BOT PRODUCCIÓN: con la carga COMPLETA tira el DROP SHOT 0`, `    shot = this.tut.botRallyShot(shot, this.brain.forceOut === 1); // (cambio 985) nivel 8, P1: a tu sitio bajo la T
    // (05-12-2026, usuario) BOT PRODUCCIÓN: con la carga COMPLETA tira el DROP SHOT 0`]]);
