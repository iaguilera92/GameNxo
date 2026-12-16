/**
 * TEMA: NIVEL 8 del tutorial (guiado): P1 = ZONA (explicación antes del saque, entrar en ZONA y su empujón), P2 = DESCONCENTRACIÓN (cuenta
 *       del peloteo; el rival solo falla cuando llega a 0). Movido tal cual desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md,
 *       D.1). Nombres de antes (g8…).
 * NO HACE: la ZONA ni la DESCONCENTRACIÓN del partido (MatchScene / logic), el oscurecido y los textos de la guía (tickGuide / tickGuideDim),
 *          Congelar sprites (g8FreezeActor y sus listas g8PausedPlayerSprites / g8PausedRivalSprites) vive aquí, público: también lo usan
 *          el nivel 9 (L9 lo recibe) y tickGuide por reenvío.
 * ESTADO PROPIO (private): g8At, g8Clock. Públicos (la escena los usa por reenvío): g8DescTitle, g8DescDone, g8ZoneDone, g8PushShown,
 *      g8PushAt, g8PushHold, g8HiddenControls.
 * ESCRIBE COMPARTIDO: m.tutDirector.gs.spLate (puntos guiados y niveles 4-8) y la pelota / el bot / los controles por los métodos de la escena, como antes.
 * LEE: m.ball, m.bot, m.player, m.phase, m.lastHitter, m.score, m.zone, m.rallyRemaining…; m.g4Unfreeze().
 * ETAPA del cuadro: 'tutorial' (tickGuide -> tickG8). CICLO: g8Reset() en cada punto (resetPointTutorial).
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector, que tiene este nivel en `l8`.
 */
import type { MatchScene } from '../../../MatchScene';
import type { GuideShared } from './GuideShared';
import Phaser from 'phaser';
import { COURT, RALLY_LIMIT, NET_X, SHOT_SPEED } from '../../../../config';
import { type BallState } from '../../../../objects/Ball';
import { ZONE } from '../../../../logic/Zone';
import { rand, clamp, P_X, LAT_C, SP_TEXT, G8_TEXT, G8_ZONE_MS, G8_DESC_MS, G8_PUSH_MS, G8_PUSH_IMPACT_DEPTH, G8_P1_TEXT_Y, G8_P1_CLOCK_OFFSET, G8_COUNT_S } from '../../constants';
import type { Who, Actor } from '../../types';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { Y_MIN, Y_MAX } from '../../lane';
import type { BotShot } from '../TutorialHooks';

export class L8 {
  constructor(private readonly m: MatchScene, private readonly gs: GuideShared) {}

  g8DescTitle?: Phaser.GameObjects.Text;

  // ---------------------------------------------------------------- NIVEL 8 GUIADO (27-11-2026, usuario)
  /**
   * Empieza 0-3 (vas perdiendo). P1 = ZONA: antes de sacar, pausa con reloj: VAS PERDIENDO: ¡ENTRAS EN ZONA! (destello y rayo) y juegas el
   * punto en Zona; el rival falla a los 2-3 golpes (1-3). P2 = DESCONCENTRACIÓN: el rival devuelve siempre a tu centro; a los pocos segundos
   * sale la cuenta (corta) y se pausa explicándola; llega a 0 justo cuando le toca golpear al rival: falla y es tu punto (2-3). Luego, el partido.
   */
  /** (29-11-2026, usuario) P2: la explicación de la DESCONCENTRACIÓN ya salió (al empezar el punto) */
  g8DescDone = false;

  /** P1: la explicación de la ZONA ya salió (una vez, aunque se repita el punto) */
  g8ZoneDone = false;

  private g8At = 0;

  private g8Clock?: Phaser.GameObjects.Container;

  /** (29-11-2026, usuario) P1: pausa del primer derribo de tu ZONA (una vez por partido) */
  g8PushShown = false;

  g8PushAt: number | null = null;

  g8PushHold: { s: BallState; at: number; px: number; py: number } | null = null;

  g8HiddenControls: Phaser.GameObjects.Container[] | null = null;

  /**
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

  g8Point(): 0 | 1 | null {
    if (this.m.guide !== 'l8' || this.m.score.played > 1) return null;
    return this.m.score.played as 0 | 1;
  }

  g8Reset() {
    this.m.botPoseLocked = false;
    this.g8Clock?.destroy();
    this.g8Clock = undefined;
    this.g8PushAt = null;
    this.g8PushHold = null;
    this.m.guidedServeRestHeld = false;
    this.g8HideControls(false);
    this.g8FreezeActor(this.m.player, this.g8PausedPlayerSprites, false);
    this.g8FreezeActor(this.m.bot, this.g8PausedRivalSprites, false);
  }

  private g8ZoneIntro() {
    return this.g8Point() === 0 && this.m.phase === 'serve' && this.m.meServes && this.g8ServeHold();
  }

  g8ControlsBlocked() {
    return this.g8ZoneIntro() || (this.g8Point() === 0 && (this.g8PushAt !== null || !!this.g8PushHold));
  }

  g8HideControls(hide: boolean) {
    if (hide === !!this.g8HiddenControls) return;
    // (paso 7, B) joystick, saque, DEFENSIVO, ESPECIAL y emotes por el árbitro ('guide:l8'): al soltar queda lo que pidan los demás (antes
    // volvían los que estaban a la vista al ocultar, aunque el saque hubiera cambiado). RENDIRSE y AUTO siguen como estaban
    if (hide) {
      this.m.ui.set('guide:l8', { joystick: false, serveNormal: false, serveSpin: false, dash: false, smash: false, emotes: false });
      this.g8HiddenControls = [this.m.surrenderBtn, this.m.autoBtn].filter((button) => button.visible);
      for (const button of this.g8HiddenControls) button.setVisible(false);
    } else {
      this.m.ui.release('guide:l8');
      for (const button of this.g8HiddenControls ?? []) button.setVisible(true);
      this.g8HiddenControls = null;
    }
  }

  /** P1: el saque espera a que termine la explicación de la ZONA */
  g8ServeHold() {
    // (29-11-2026, usuario) P2: también espera la explicación de la DESCONCENTRACIÓN (sale al empezar el punto)
    if (this.g8Point() === 1) return !this.g8DescDone || this.m.time.now - this.g8At < G8_DESC_MS;
    return this.g8Point() === 0 && (!this.g8ZoneDone || this.m.time.now - this.g8At < G8_ZONE_MS);
  }

  private g8FeedReturn() {
    this.gs.g4Unfreeze();
    this.m.applyBotShot({
      tx: NET_X - (NET_X - COURT.left) * rand(0.5, 0.62),
      ty: clamp(this.m.player.y + rand(-40, 40), COURT.top + 50, COURT.bottom - 50),
      speed: SHOT_SPEED * 0.8,
      kind: 'normal',
      margin: 22,
      intent: 'normal',
      quality: 1,
    }, false, 'fire');
  }

  /** En P2 el guion también lleva al rival durante todo el peloteo. */
  g8BotScripted() {
    const waitingForServe = this.g8Point() === 0 && this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss');
    // (02-12-2026, usuario) P2: también durante la explicación de la DESCONCENTRACIÓN (pausa: el rival quieto, sin el cerebro)
    return waitingForServe || this.m.tutDirector.guidedFirstReturn() || this.g8PushAt !== null || !!this.g8PushHold || (this.g8Point() === 1 && (this.m.phase === 'rally' || this.g8ServeHold()));
  }

  tickG8(): string {
    const pt = this.g8Point();
    if (pt === null) return '';
    const s = this.m.ball.s;
    const pl = this.m.player;
    const now = this.m.time.now;
    // El resto llega al contacto visual antes de congelar al rival en el suelo.
    if (this.g8PushAt !== null) {
      if (now < this.g8PushAt) return '';
      this.g8PushAt = null;
      this.g8PushHold = { s: { ...s }, at: now, px: pl.x, py: pl.y };
      this.m.bot.ch.zoneShove(null);
      this.m.smashHitImpact(s.x, s.y, s.z, G8_PUSH_IMPACT_DEPTH);
      this.g8Clock?.destroy();
      this.g8Clock = this.m.guideClock(G8_PUSH_MS, this.m.scale.height * G8_P1_TEXT_Y + G8_P1_CLOCK_OFFSET);
    }
    if (this.g8PushHold) {
      const h = this.g8PushHold;
      Object.assign(s, h.s);
      s.vx = s.vy = s.vz = 0;
      pl.x = h.px;
      pl.y = h.py;
      this.m.bot.stun = Math.max(this.m.bot.stun, 0.1);
      this.m.bot.ch.freezePose();
      if (now - h.at < G8_PUSH_MS) return G8_TEXT.push;
      Object.assign(s, h.s);
      this.g8PushHold = null;
      this.gs.g4Unfreeze();
      this.m.bot.stun = 0;
      this.m.zonePush(this.m.bot, true);
    }
    // ---------------- P1: ZONA
    if (pt === 0) {
      this.g8TickHeld(this.m.game.loop.delta / 1000); // (cambio 985) tomado bajo la T mientras llega la pelota del rival
      if (!this.g8ZoneDone && this.m.phase === 'serve' && this.m.meServes) {
        this.g8ZoneDone = true;
        this.g8At = now;
        // Entras en ZONA por los dos primeros puntos.
        if (!this.m.zone.active('player')) {
          this.m.zone.used.player = true;
          this.m.zone.left.player = ZONE.durationPoints;
          this.m.zoneStart('player', true);
        }
        this.g8Clock?.destroy();
        this.g8Clock = this.m.guideClock(G8_ZONE_MS, this.m.scale.height * G8_P1_TEXT_Y + G8_P1_CLOCK_OFFSET);
        this.m.showZoneEntrance('player');
      }
      if (this.g8ZoneDone && now - this.g8At < G8_ZONE_MS) return G8_TEXT.zone;
      if (this.m.tutDirector.guidedFirstReturn()) this.m.moveToGuidedServeRest();
      return this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss') ? SP_TEXT.serve : '';
    }
    // ---------------- P2: DESCONCENTRACIÓN (29-11-2026, usuario: rehecho)
    // 1) al EMPEZAR el punto, antes de sacar: la explicación con reloj (el saque espera: g8ServeHold)
    if (!this.g8DescDone && this.m.phase === 'serve' && this.m.meServes) {
      this.g8DescDone = true;
      this.g8At = now;
      this.g8Clock?.destroy();
      this.g8Clock = this.m.guideClock(G8_DESC_MS, this.m.scale.height * 0.4 + 140);
    }
    if (this.g8DescDone && now - this.g8At < G8_DESC_MS) return G8_TEXT.desc;
    if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) return SP_TEXT.serve;
    if (this.m.phase !== 'rally') return '';
    // 2) el rival devuelve a tu centro (el peloteo sigue hasta la cuenta)
    if (this.m.lastHitter === 'player' && !this.m.rallyForcedShot && this.m.steerBotToBall()) this.g8FeedReturn();
    // 3) la cuenta arranca YA (G8_COUNT_S): el que golpee en 0 falla (también tú)
    if (this.m.rallyRemaining === null && !this.m.serving && this.m.rallyElapsed < RALLY_LIMIT.warnAfter) this.m.rallyElapsed = RALLY_LIMIT.warnAfter + RALLY_LIMIT.countdown - G8_COUNT_S;
    return '';
  }

  /** punto del nivel 8 que termina antes de tiempo: se repite (o sigue, si la pelota aún va hacia el rival) */
  g8Retry(w: Who) {
    const pt = this.g8Point();
    if (pt === 1) {
      // El guion rescata una pelota que botó bien mientras corre el reloj.
      if (w !== 'player' || this.m.lastHitter !== 'player' || this.m.bounces === 0 || this.m.rallyRemaining === 0 || this.m.rallyForcedShot) return false;
      this.m.snapToBall(this.m.bot, true);
      this.g8FeedReturn();
      return true;
    }
    if (pt === null || w === 'player') return false;
    this.m.state.setPhase('pointover', 'L8.g8Retry');
    this.m.state.setFaults(0, 'L8.g8Retry');
    const h0 = this.m.headPos(this.m.player);
    this.m.popText(h0.x, h0.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 34);
    this.m.time.delayedCall(1300, () => this.m.startPoint(false));
    return true;
  }
  g8PausedPlayerSprites = new Set<Phaser.GameObjects.Sprite>();
  g8PausedRivalSprites = new Set<Phaser.GameObjects.Sprite>();
  g8FreezeActor(actor: Actor, paused: Set<Phaser.GameObjects.Sprite>, freeze: boolean) {
    if (freeze) {
      for (const sp of spritesIn(actor.ch)) {
        if (sp.anims?.isPlaying && !sp.anims.isPaused) paused.add(sp);
      }
      actor.ch.freezePose();
    } else {
      // (02-12-2026, error al cambiar de personaje) la escena se reutiliza al reiniciar: sprites del partido anterior ya destruidos (sin anims)
      for (const sp of paused) if (sp.anims?.isPaused) sp.anims.resume();
      paused.clear();
    }
  }
}
