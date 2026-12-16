/**
 * TEMA: NIVEL 1 del tutorial (guía 'first', el primer partido): su estado (paso de movimiento, peloteo guiado, saque con pausas) y sus
 *       ayudas (el bot quieto mientras enseña, el bote que lleva la guía, la devolución directa). Movido tal cual desde MatchScene.ts en el
 *       paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1). Nombres de antes (guideMove, guideRally, l1…).
 * NO HACE: el guion del cuadro (sigue en MatchScene.tickGuide, compartido con los demás niveles), las lecciones del saque (guideServeLesson,
 *          la usan también el nivel 2 y el saque del partido) ni el SMASH del bot guiado (guideBotSmash, en levels/GuideShared.ts).
 * ESTADO PROPIO (private): ninguno; lo lee tickGuide por reenvío (guideMove, guideReadyAt, l1WaitAt, guideRally, l1AtTop, l1TossWait,
 *      guideBotPose).
 * ESCRIBE COMPARTIDO: la pelota y el bot por los métodos de la escena (guideFeed, guideDirectReturn), como antes.
 * LEE: m.guide, m.score, m.server, m.phase, m.lastHitter, m.ball, m.bot, m.player…
 * ETAPA del cuadro: 'tutorial' (tickGuide). CICLO: lo reinicia resetMatchTutorial / resetMatchGuideUi.
 * CASOS: usuario ✔ · rival bot ✔ (quieto o guiado) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector, que tiene este nivel en `l1`.
 */
import type { MatchScene } from '../../../MatchScene';
import Phaser from 'phaser';
import { COURT, HIT_MAX_Z, HIT_RANGE } from '../../../../config';
import { aimShot } from '../../../../objects/Ball';
import { LAT_C, clamp } from '../../constants';

export class L1 {
  constructor(private readonly m: MatchScene) {}

  guideMove = 0;

  guideReadyAt = 0;

  /**
   * (25-11-2026, usuario) peloteo guiado del nivel 1 (guideMove 3): k = golpe (0 el saque del bot a tu derecha; 1 arriba a la izquierda;
   * 2 arriba a la derecha; 3 todo el rectángulo de abajo). serve/feed = la pelota viene a ti; fly = la tuya va al bot; wait = el bot la
   * tiene hasta que llegas al cuadro; done = tu último golpe: bota dos veces en su campo y el punto es tuyo.
   */
  /** (02-12-2026) nivel 1: cuándo empezó la pausa 'wait' (el rival congela su pose de cargar a los 300 ms) */
  l1WaitAt = 0;

  guideRally: { k: number; st: 'serve' | 'held' | 'feed' | 'fly' | 'wait' | 'done'; hold?: { x: number; y: number; z: number }; bounced?: boolean } = { k: 0, st: 'serve' };

  /** (25-11-2026, usuario) cuadro de cada golpe del peloteo guiado: 1 = el de atrás a la IZQUIERDA (el contrario al primero), 2 = todo el de delante (ARRIBA) */
  guideRallyZone(k: number) {
    return k <= 1 ? this.m.guideZoneRect(0, -1) : this.m.guideZoneRect(4);
  }

  /** (25-11-2026, usuario) peloteo guiado del nivel 1 en curso (tras el saque): el bot no se mueve, solo hace lo que manda el guion */
  guideBotFrozen() {
    const st = this.guideRally.st;
    return this.m.guide === 'first' && this.m.score.played === 0 && this.guideMove === 3 && st !== 'serve';
  }

  /** En el primer saque guiado, el rival no recibe órdenes del cerebro mientras lanza y espera la pelota. */
  guideBotServeFrozen() {
    // (cambio 826) también antes del paso 3: el rival ya lanzó y espera con la pelota arriba (l1EarlyServeHold)
    return this.m.guide === 'first' && this.m.score.played === 0 && this.guideMove <= 3 && this.m.server === 'bot' && (this.m.phase === 'serve' || this.m.phase === 'toss');
  }

  /**
   * (cambio 826, usuario) nivel 1, P1: el rival lanza apenas termina de caminar y queda QUIETO en el frame 3 del saque con la pelota en lo
   * más alto mientras haces los pasos del joystick (DERECHA). Pelota y reloj del saque congelados; al llegar al paso 3 golpea en seguida.
   */
  l1EarlyServeHold() {
    return this.l1PreServe() && this.m.phase === 'toss' && this.l1AtTop;
  }

  /** (cambio 827) nivel 1, P1, antes del paso 3 (el saque del rival todavía no se golpea) */
  l1PreServe() {
    return this.m.guide === 'first' && this.m.score.played === 0 && this.guideMove < 3 && this.m.server === 'bot';
  }

  /** (cambio 827) el lanzamiento del rival ya llegó arriba (frame 3): desde ahí la pantalla queda en pausa y salen los pasos del joystick */
  l1AtTop = false;

  /** (cambio 828) la pelota del saque del rival aún en su mano (hasta el frame 2 del clip) */
  l1TossWait = false;

  /** (cambio 836, usuario) nivel 1, P1: sin joystick ni botones (y tu personaje parado) desde que empieza hasta la primera instrucción (DERECHA) */
  l1HideControls() {
    return this.m.guide === 'first' && this.m.score.played === 0 && this.guideMove < 3 && !this.l1AtTop;
  }

  /** (25-11-2026, usuario) nivel 1: pose del bot congelada mientras su saque está pausado */
  guideBotPose: { sp: Phaser.GameObjects.Sprite; key: string; frame: string | number }[] = [];

  /** ackhand (cambio 846): el golpe sale de su pose de carga de revés (golpe de revés cargado: el mismo sprite que la pausa) */
  guideFeed(r: ReturnType<MatchScene['guideZoneRect']>, backhand = false) {
    const s = this.m.ball.s;
    s.x = this.m.bot.x - 15;
    s.y = this.m.bot.y;
    s.z = 48;
    // (cambio 823, usuario) el golpe completo (rival-golpes-2, frames 1-8) y después al reposo (movimientos-1), como todos los golpes.
    // Antes se quedaba congelado en el frame del impacto (holdFollowThrough 4) hasta que le pegaras.
    this.m.bot.ch.swing(backhand); // con ackhand, el clip del revés cargado (solo el dibujo: la pelota y su impacto son los de un golpe normal)
    this.m.hitFx(s.x, s.y, s.z, false); // (cambio 825) su golpe-impacto (antes este golpe guiado no tenía)
    // el bote, dentro del cuadro y justo delante de ti: la pelota sigue hacia ti
    const p = this.m.player;
    const bx = clamp(p.x + 80, r.x0 + 20, r.x1 - 15);
    const by = clamp(p.y, r.y0 + 15, r.y1 - 15);
    aimShot(s, bx, by, 610, 24);
    this.m.lastHitter = 'bot';
    this.m.ball.setKind('normal');
    this.m.state.setBounces(0, 'L1.guideFeed');
  }

  guideHits() {
    const s = this.m.ball.s;
    if (this.m.score.played === 0) {
      const r = this.guideRally;
      // el saque quieto tras su bote (held) o la que te tira el bot (feed): le pegas al llegar a ella
      if (this.guideMove === 3 && (r.st === 'held' || (r.st === 'feed' && s.vx < 0 && this.m.bounces > 0))
        && this.m.inReach(this.m.player, s, HIT_RANGE * (r.st === 'held' ? 1 : 1.3), HIT_MAX_Z * 1.3)) { // (25-11-2026, usuario) antes 1,7: golpeaba muy antes de llegar
        if (r.st === 'held') this.m.tutDirector.guideMission('guideJoystick'); // (25-11-2026, usuario) fuiste a la pelota con el joystick
        this.m.bot.ch.releaseFollowThrough(); // se acaba la pausa: el bot vuelve a moverse
        for (const q of this.guideBotPose) if (q.sp.active && q.sp.anims?.isPaused) q.sp.anims.resume();
        this.guideBotPose = [];
        this.m.playerHit();
        // a la raqueta del bot (bota delante de él); el último, lejos de él: punto tuyo
        if (r.k >= 2) aimShot(s, COURT.right - 150, this.m.bot.y > LAT_C ? COURT.top + 60 : COURT.bottom - 60, 660, 24);
        else aimShot(s, this.m.bot.x - 200, this.m.bot.y, 660, 24);
        if (r.k >= 2) {
          // golpe desde el rectángulo de abajo: bota dos veces en su campo, punto tuyo (y el bot hace su pose de punto perdido)
          r.st = 'done';
          this.m.tutDirector.guideMission('guideJoystickUpDown');
        } else {
          r.k++;
          r.st = 'fly';
          r.bounced = false;
        }
      }
      return true;
    }
    if (this.m.score.played === 2 && this.m.lastHitter === 'player' && this.m.bounces > 0 && s.vx > 0 && this.m.inReach(this.m.bot, s, HIT_RANGE * 1.6)) this.guideDirectReturn();
    return true;
  }

  guideDirectReturn() {
    const s = this.m.ball.s;
    if (!this.m.inReach(this.m.bot, s, HIT_RANGE * 1.6)) this.m.setActor(this.m.bot, s.x + 22, s.y);
    this.m.bot.ch.facing = s.y >= this.m.bot.y ? -1 : 1;
    this.m.bot.ch.swing();
    s.z = Math.max(22, s.z);
    aimShot(s, COURT.left + 120, COURT.bottom + 18, 680, 20);
    this.m.lastHitter = 'bot';
    this.m.state.setBounces(0, 'L1.guideDirectReturn');
    this.m.hitFx(s.x, s.y, s.z, false);
  }

}
