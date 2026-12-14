/**
 * TEMA: NIVEL 9 del tutorial, P2 (ULTI y raqueta perdida): te devuelven la pelota, se para delante de ti y pulsas la ULTI (va directa al
 *       pecho del rival y le quita la raqueta); con la raqueta en el suelo pulsas el ESPECIAL y lo lanzas al cielo. Movido tal cual desde
 *       MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1). Nombres de antes (g9…).
 * NO HACE: el P1 del COMBO (g9c…, en L9c.ts: lo recibe en su constructor), la ULTI / el ESPECIAL / la raqueta del partido (MatchScene), el
 *          caché de los botones g9PowerOk (es de liveAbilityTick, sigue en la escena), los textos y el oscurecido (tickGuide / tickGuideDim).
 * ESTADO PROPIO: ninguno private; g9St, g9HeldBall, g9ShotPlaced y g9RacketLandedAt son públicos (la escena los usa y los reinicia por
 *      reenvío).
 * ESCRIBE COMPARTIDO: la pelota (s.vx… al pararla y en g9UltiShot), el jugador (tween de g9GoBelowT), los botones (smashBtn) y la ULTI /
 *      el ESPECIAL por los métodos de la escena, como antes. Suelta las poses congeladas por L8.g8FreezeActor.
 * LEE: m.guide, m.score, m.ball, m.bot, m.player, m.phase, m.lastHitter, m.inferno, m.smashArmed…; l9c.tickG9c(), l9c.g9cPoint().
 * ETAPA del cuadro: 'tutorial' (tickGuide -> tickG9) y los golpes (guideCheckHits -> g9CheckHit). CICLO: resetPointTutorial / Rest
 *      reinician g9St, g9HeldBall, g9ShotPlaced y g9RacketLandedAt por reenvío.
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector, que tiene este nivel en `l9`.
 */
import type { MatchScene } from '../../../MatchScene';
import type { L8 } from './L8';
import type { L9c } from './L9c';
import { COURT, HIT_MAX_Z, HIT_RANGE, NET_BALL_CLEARANCE, netTapeHeight, NET_X, GRAVITY, SHOT_SPEED } from '../../../../config';
import { aimShot } from '../../../../objects/Ball';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { G9_ULTI_SPEED, G9_ULTI_CHEST_Z, LAT_C, P_X, clamp, SP_TEXT, G9_TEXT } from '../../constants';
import { Y_MIN, Y_MAX } from '../../lane';

export class L9 {
  constructor(private readonly m: MatchScene, private readonly l8: L8, private readonly l9c: L9c) {}

  // ---------------------------------------------------------------- NIVEL 9: ¡A LAS ESTRELLAS!
  g9St: 'serve' | 'feed' | 'ultiAim' | 'ultiFlight' | 'racket' | 'specialAim' | 'specialFlight' = 'serve';

  g9HeldBall = false;

  g9ShotPlaced = false;

  g9RacketLandedAt: number | null = null;

  g9Point() {
    return this.m.guide === 'l9' && this.m.score.played === 1; // (02-12-2026, usuario) la ULTI pasa al P2 (el P1 es el COMBO)
  }

  g9CanPressPower() {
    return (this.g9St === 'feed' && this.g9ShotPlaced && !this.m.inferno.armed) || (this.g9St === 'racket' && !!this.m.bot.racket?.landed && !this.m.smashArmed);
  }

  /** (02-12-2026, usuario) nivel 9: al devolver el rival, tu jugador va (rápido) un poco más abajo de la T y queda quieto ahí hasta la pelota */
  g9GoBelowT() {
    const pl = this.m.player;
    const x = clamp(this.m.guideServiceLine() - 110, P_X[0], P_X[1]);
    const y = clamp(LAT_C, Y_MIN, Y_MAX);
    stopMotion(this.m.motion);
    this.m.tweens.killTweensOf(pl);
    if (Math.hypot(pl.x - x, pl.y - y) > 4) this.m.tweens.add({ targets: pl, x, y, duration: 380, ease: 'Quad.easeInOut' });
    return { x, y };
  }

  /** (02-12-2026, usuario) ¿el ESPECIAL ya se puede pulsar? (para encenderlo aunque otro bloqueo lo apague) */
  g9SpecialReady() {
    return this.g9Point() && this.g9St === 'racket' && !!this.m.bot.racket?.landed && !this.m.smashArmed;
  }

  g9RacketChase() {
    // (02-12-2026, usuario) el rival NO va a por su raqueta: espera a que pulses el ESPECIAL (antes corría a los 4 s)
    return false;
  }

  g9PowerPressed() {
    if (!this.g9CanPressPower()) return false;
    // (02-12-2026, usuario) se suelta la pose congelada de USA LA ULTI ANTES de cargar: si no, al soltarse después reanudaba la animación
    // vieja encima de la de CARGANDO de la ULTI
    this.l8.g8FreezeActor(this.m.player, this.l8.g8PausedPlayerSprites, false);
    this.l8.g8FreezeActor(this.m.bot, this.l8.g8PausedRivalSprites, false);
    return this.g9St === 'racket' ? this.m.activateSmash() : this.m.armInferno();
  }

  /**
   * (03-12-2026, usuario) nivel 9, P2: la ULTI sale DIRECTA y rápida al PECHO del rival (G9_ULTI_CHEST_Z), con la gravedad de siempre: sube lo
   * justo para pasar la red y llega a su cuerpo en dist / speed (sin alargar el vuelo como aimShot, que apunta a un bote).
   */
  private g9UltiShot(speed: number) {
    const s = this.m.ball.s;
    const tx = this.m.bot.x;
    const ty = this.m.bot.y;
    aimShot(s, tx, ty, speed, 5); // solo para dejar el bote normal (damp, fric, g…); la velocidad se pone abajo
    const dx = tx - s.x;
    const dy = ty - s.y;
    const T = Math.max(0.2, Math.hypot(dx, dy) / speed);
    s.vx = dx / T;
    s.vy = dy / T;
    s.vz = (G9_ULTI_CHEST_Z - s.z + 0.5 * GRAVITY * T * T) / T;
    // si así no pasara la red, sube lo justo (llega un poco más alta al rival)
    const tn = (NET_X - s.x) / s.vx;
    if (tn > 0 && tn < T) {
      const need = netTapeHeight(s.y + s.vy * tn) + NET_BALL_CLEARANCE + 6;
      const zn = s.z + s.vz * tn - 0.5 * GRAVITY * tn * tn;
      if (zn < need) s.vz = (need - s.z + 0.5 * GRAVITY * tn * tn) / tn;
    }
  }

  g9CheckHit() {
    const s = this.m.ball.s;
    const pl = this.m.player;
    if ((this.g9St === 'feed' || this.g9St === 'racket') && this.m.lastHitter === 'bot' && !this.g9HeldBall &&
      s.x < NET_X && s.vx < 0 && s.z <= HIT_MAX_Z && s.x <= pl.x + 26) {
      // (02-12-2026, usuario) ya estás quieto bajo la T y la pelota viene a ti: se para delante de ti SIN volver a acomodarte (antes guideSnapToBall)
      this.g9HeldBall = true;
      s.vx = s.vy = s.vz = 0;
      // (02-12-2026, usuario) siempre DELANTE de ti (si se pasaba, quedaba más cerca de la cámara y se dibujaba encima de tu jugador)
      s.x = pl.x + 26;
      s.y = pl.y + 16;
      this.g9ShotPlaced = true;
      return;
    }
    if (this.m.lastHitter !== 'player' || !this.m.ball.power || s.x <= NET_X || s.z > HIT_MAX_Z * 1.2) return;
    // (02-12-2026, usuario) el impacto en el medio del cuerpo, no antes. (03-12-2026) la ULTI ahora va más rápida: basta con que llegue a su
    // cuerpo (de frente y de lado cerca), sin exigir el alcance de la raqueta, para no pasarlo de largo entre dos pasos
    if (this.g9St === 'ultiFlight') {
      if (s.x >= this.m.bot.x - 8 && Math.abs(s.y - this.m.bot.y) < HIT_RANGE * 0.6) this.m.fireImpact();
      return;
    }
    if (this.m.reachDist(this.m.bot, s) > HIT_RANGE * 0.55) return;
    if (this.g9St === 'specialFlight' && this.m.bot.racket) this.m.skyLaunch(this.m.bot);
  }

  tickG9(): string {
    if (this.l9c.g9cPoint()) return this.l9c.tickG9c();
    if (this.m.phase === 'serve' || this.m.phase === 'toss') return SP_TEXT.serve;
    if (this.m.phase !== 'rally' || this.m.bot.launched) return '';
    if (this.m.tutDirector.guidedFirstReturn()) this.m.moveToGuidedServeRest();
    if ((this.g9St === 'ultiAim' || this.g9St === 'specialAim') && this.m.lastHitter === 'player' && this.m.ball.power) {
      // (02-12-2026, usuario) directo al CUERPO del rival (al medio), no a su lado
      const tx = clamp(this.m.bot.x, NET_X + 30, COURT.right - 30);
      // (02-12-2026, usuario: "intenta subir la red lento") más fuerte y casi plana: directo al rival (antes 1,35 y 16 de margen sobre la red)
      // (03-12-2026, usuario: "la ULTI se ve igual de potente que el especial") la ULTI va DIRECTA al pecho del rival y más rápida (g9UltiShot):
      // aimShot apuntaba a sus pies y, para pasar la red, alargaba el vuelo hasta dejarla casi tan lenta como el ESPECIAL
      if (this.g9St === 'ultiAim') this.g9UltiShot(SHOT_SPEED * G9_ULTI_SPEED);
      else aimShot(this.m.ball.s, tx, this.m.bot.y, SHOT_SPEED * 1.35, 16);
      this.g9St = this.g9St === 'ultiAim' ? 'ultiFlight' : 'specialFlight';
    }
    if (this.g9St === 'feed' && this.g9ShotPlaced) {
      if (!this.m.inferno.armed) return G9_TEXT.ulti;
      this.g9St = 'ultiAim';
      this.g9HeldBall = false;
      this.g9ShotPlaced = false;
      this.m.startInferno({ x: this.m.player.x, y: this.m.player.y });
      return '';
    }
    if (this.g9St === 'racket') {
      if (!this.m.bot.racket) {
        this.m.pointTo('bot', 'RECUPERÓ SU RAQUETA', '#ff9aa3');
        return '';
      }
      if (!this.m.bot.racket.landed) return '';
      if (this.g9RacketLandedAt === null) {
        this.g9RacketLandedAt = this.m.time.now;
        this.m.smashBtn.setInferno(false); // (02-12-2026, usuario) el botón es el ESPECIAL, listo para pulsar
        this.m.smashBtn.resetCooldown();
      }
      if (!this.m.smashArmed) {
        // (02-12-2026, usuario) en esta pausa el ESPECIAL se ve encendido y POR ENCIMA del oscuro (nada lo apaga ni lo tapa)
        const b = this.m.smashBtn;
        if (b.inferno) b.setInferno(false);
        if (!b.ready) {
          b.resetCooldown();
          b.setEnabled(true);
        }
        this.m.ui.set('guide:focus', { focus: ['smash'] }); // (paso 7, B) visible aunque otro lo oculte
        b.setAlpha(1).setDepth(5610);
        return G9_TEXT.special;
      }
      if (this.g9ShotPlaced) {
        this.g9St = 'specialAim';
        this.g9HeldBall = false;
        this.g9ShotPlaced = false;
        if (!this.m.startSmashCine()) this.m.playerHit();
      }
    }
    return '';
  }

}
