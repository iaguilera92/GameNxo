/**
 * TEMA: PUNTOS GUIADOS ("sp", nivel 3 y el P3 del nivel 2): CORTITA, REMATE, ESPECIAL del rival, y su ESPECIAL que respondes con el
 *       DEFENSIVO (quedas aturdido); también el globo del nivel 2. Pelota quieta junto a ti, reloj y el golpe que pide la guía. Movido tal cual
 *       desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1). Nombres de antes (sp…, tickScripted, tickDefSpecial).
 * NO HACE: el oscurecido y los textos de la guía (MatchScene: tickGuide / tickGuideDim), ni lo compartido con otros niveles: spLate y
 *          spBotSpot (levels/GuideShared.ts), spForceSpecial vive aquí (público: lo usan el nivel 5, el COMBO del
 *          nivel 9 y botHit por reenvío).
 * ESTADO PROPIO (private): spPulseAt, spHoldAt. Públicos (la escena los usa por reenvío): spSt, spDefVel, spDefRunning, spBotPin, spClock,
 *      spHold, spPin.
 * ESCRIBE COMPARTIDO: GuideShared.spLate, spForceSpecial y la pelota / el bot / el DEFENSIVO por los métodos de la escena, como antes.
 * LEE: m.guide, m.score, m.phase, m.lastHitter, m.ball, m.bot, m.player…; GuideShared.g4Unfreeze / spBotSpot.
 * ETAPA del cuadro: 'tutorial' (tickGuide -> tickScripted / tickDefSpecial). CICLO: resetPointTutorial / resetPointTutorialRest.
 * CASOS: usuario ✔ · rival bot ✔ (guiado: su ESPECIAL) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector, que tiene estos puntos en `sp`.
 */
import type { MatchScene } from '../../../MatchScene';
import type { GuideShared } from './GuideShared';
import Phaser from 'phaser';
import { COURT, HIT_RANGE, NET_X, PLAYER_SPEED, SHOT_SPEED } from '../../../../config';
import { type BallState, aimShot } from '../../../../objects/Ball';
import { textStyle } from '../../../../ui/theme';
import { VIEW, project } from '../../../../view/projection';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { dashSfx, sfx } from '../../../../fx/sfx';
import { LAT_C, P_X, clamp, SP_TEXT, SP_REMATE_Z, SP_LOB_CLOCK_MS, SP_LOB_AUTO_MS, L2_DEF_AUTO_MS } from '../../constants';
import type { Who } from '../../types';
import { Y_MIN, Y_MAX } from '../../lane';

export class Scripted {
  constructor(private readonly m: MatchScene, private readonly gs: GuideShared) {}

  // ---------------------------------------------------------------- PUNTOS GUIADOS (25-11-2026, usuario)
  /** nivel 2 P3 = globo (el bot sube a la red); nivel 3: P1 cortita (el bot se queda atrás), P2 remate en la red, P3 ESPECIAL del rival (no se devuelve) */
  spKind(): 'lob' | 'drop' | 'remate' | 'special' | 'defspecial' | null {
    if (this.m.guide === 'spin' && this.m.score.played === 2) return 'lob';
    // (26-11-2026, usuario) P4: el rival tira otra vez su ESPECIAL y lo respondes con el DEFENSIVO (quedas aturdido); luego haces el punto
    if (this.m.guide === 'l3') return (['drop', 'remate', 'special', 'defspecial'] as const)[this.m.score.played] ?? null;
    return null;
  }

  spSt: 'serve' | 'fly' | 'fed' | 'approach' | 'hold' | 'done' | 'defwait' | 'stun' | 'fed2' | 'approach2' = 'serve';

  /** (26-11-2026, usuario) nivel 3, P4: esperando que uses el DEFENSIVO contra el ESPECIAL parado */
  spDefWait() {
    return this.spKind() === 'defspecial' && this.spSt === 'defwait';
  }

  /** (26-11-2026, usuario) nivel 3, P4: velocidad del ESPECIAL congelado (sigue igual al usar el DEFENSIVO) y si ya corres a él */
  spDefVel: { vx: number; vy: number; vz: number } | null = null;

  spDefRunning = false;

  /** (26-11-2026, usuario) globo: el rival clavado en su T hasta el final del punto */
  spBotPin: { x: number; y: number } | null = null;

  private spPulseAt = 0;

  /** reloj de 1,5 s al llegar a la pelota del globo (el joystick muestra ARRIBA; luego se puede) */
  spClock?: Phaser.GameObjects.Container;

  spHold: { x: number; y: number; z: number } | null = null;

  private spHoldAt = 0;

  /** tu personaje quieto mientras viene la pelota del globo / la cortita */
  spPin: { x: number; y: number } | null = null;

  /** (25-11-2026, usuario) nivel 2, P3: tu saque va al bot y él juega como siempre (se mueve y golpea); su golpe se corrige en applyBotShot */
  spLobPlays() {
    const k = this.spKind();
    return (k === 'lob' || k === 'drop' || k === 'remate') && this.spSt === 'fly'; // (25-11-2026, usuario) nivel 3: CORTITA y REMATE igual que el globo
  }

  /**
   * (25-11-2026, usuario) nivel 3, P3: lanzado el ESPECIAL del rival, tu personaje QUIETO (joystick bloqueado, sin toques; el DEFENSIVO ya está
   * apagado en los puntos guiados): no lo respondes y ves cómo funciona
   */
  spSpecialLock() {
    return this.spKind() === 'special' && this.spSt === 'fed' && this.m.phase === 'rally';
  }

  /** (25-11-2026, usuario) nivel 3, P3: mientras saca el rival y hasta tu resto, él juega normal (se coloca y saca) */
  spBotFree() {
    return this.spKind() === 'special' && this.spSt === 'serve';
  }

  /** el bot devuelve (desde donde está) según el punto guiado */
  private spBotShot() {
    const k = this.spKind();
    if (!k) return;
    const s = this.m.ball.s;
    const p = this.m.player;
    const bt = this.m.bot;
    this.m.state.setServing(false, 'Scripted.spBotShot');
    this.m.serveCtl.startRally();
    this.m.state.setBounces(0, 'Scripted.spBotShot');
    this.m.remateWhiffed = false;
    s.x = Math.max(NET_X + 90, bt.x - 15);
    s.y = bt.y;
    s.z = 45;
    s.ay = 0;
    this.spSt = 'fed';
    if (k === 'lob' || k === 'drop') {
      // (25-11-2026, usuario) como en el flujo normal: golpe NORMAL que bota en la T de tu lado; te mueves hasta que se para
      bt.ch.swing();
      aimShot(s, NET_X - (NET_X - COURT.left) * 0.538, LAT_C, SHOT_SPEED * 1.1, 14);
      this.m.ball.setKind('normal');
      this.m.ball.setPower(false);
      this.m.ball.setMaxCharge(false);
      this.m.lastHitter = 'bot';
      this.m.shotsThisPoint = Math.max(2, this.m.shotsThisPoint);
      const spot = this.gs.spBotSpot(k);
      this.m.tweens.killTweensOf(bt);
      this.m.tweens.add({ targets: bt, x: spot.x, y: spot.y, duration: 550, delay: 150, ease: 'Sine.easeOut' });
    } else if (k === 'remate') {
      // (25-11-2026, usuario) globo corto hacia tu red: se para en el aire cerca de ella; vas y el REMATE sale solo
      this.m.applyBotShot({ tx: NET_X - 110, ty: clamp(p.y, COURT.top + 60, COURT.bottom - 60), speed: 430, kind: 'normal', margin: 110, intent: 'normal', quality: 1 }, false, 'fire'); // (26-11-2026, usuario) sin círculo
      this.m.lastHitter = 'bot';
      const spot = this.gs.spBotSpot('remate');
      this.m.tweens.killTweensOf(bt);
      this.m.tweens.add({ targets: bt, x: spot.x, y: spot.y, duration: 550, delay: 150, ease: 'Sine.easeOut' });
    } else {
      // su ESPECIAL: no se puede devolver
      this.spForceSpecial = true;
      this.m.botHit(false, 'fire', true);
      this.spForceSpecial = false;
    }
  }

  /** tu golpe del globo / la cortita: sale siempre bien (dentro y con su efecto) */
  private spPlayerShot() {
    const k = this.spKind();
    const s = this.m.ball.s;
    const h = this.spHold;
    if (h) Object.assign(s, h);
    this.spHold = null;
    this.spPin = null;
    this.m.player.ch.setCharging(false); // suelta la pose de carga: el golpe sigue desde la raqueta atrás
    this.spClock?.destroy();
    this.spClock = undefined;
    this.m.playerHit();
    const ty = clamp(this.m.bot.y, COURT.top + 60, COURT.bottom - 60);
    if (k === 'lob') {
      // (25-11-2026, usuario) globo más ALTO (~320 de altura, ~1,6 s; antes ~200): pasa el mínimo del globo (LOB_SMASH) y la cámara se aleja
      aimShot(s, COURT.right - 80, ty, 400, 20);
      this.m.ball.setKind('lob');
      this.m.tutMission('t02Lob');
      // (26-11-2026, usuario) el rival se QUEDA en su T: no llega al globo y pierde el punto
      this.m.tweens.killTweensOf(this.m.bot);
      this.spBotPin = this.gs.spBotSpot('lob');
    } else {
      aimShot(s, NET_X + 70, ty, 300, 16);
      s.damp = 0.3;
      this.m.ball.setKind('drop');
      this.m.tutMission('t03Drop');
      // (25-11-2026, usuario) como el SMASH del remate: el nombre del golpe sobre tu personaje
      const h = this.m.aboveHeadPos(this.m.player);
      this.m.time.delayedCall(150, () => this.m.popText(h.x, h.y, 'DROP SHOT!', '#ffffff', 34) /* (25-11-2026, usuario) blanco, como la estela de la cortita */);
    }
    this.m.lastHitter = 'player';
    this.spSt = 'done';
  }

  /**
   * (25-11-2026, usuario) nivel 3, P2: llegaste a la pelota parada en el aire cerca de la red: SMASH NORMAL solo (golpe por arriba,
   * sin la pose de carga ni el golpe potenciado / SMASH perfecto del remate con cámara lenta: no le pega tan fuerte)
   */
  private spSmash() {
    if (this.spKind() !== 'remate' || this.spSt !== 'hold' || !this.spHold) return;
    const s = this.m.ball.s;
    Object.assign(s, this.spHold);
    this.spHold = null;
    this.spPin = null;
    // al cuadro de saque del rival, lejos de él (está atrás)
    const t = this.m.remateTarget({ col: this.m.bot.y > LAT_C ? -1 : 1, row: 'short' });
    const fx = this.m.player.ch.swing(false, true); // golpe por ARRIBA normal (sin carga)
    aimShot(s, t.x, t.y, SHOT_SPEED * 1.15, 8);
    this.m.ball.setPower(false);
    this.m.ball.setMaxCharge(false);
    this.m.ball.setKind('normal', false, this.m.trailLook);
    this.m.recordHit('player');
    this.m.state.setBounces(0, 'Scripted.spSmash');
    this.m.ai.onPlayerHit(false);
    this.m.hitFxAt(fx, s.x, s.y, s.z, false, 0.15);
    this.m.simpleSmashText(this.m.player, fx); // (29-11-2026, usuario) smash simple: el texto chico de siempre
    this.m.tutMission('tRemate');
    this.m.lastHitter = 'player';
    this.spSt = 'done';
  }

  /** golpes durante el punto guiado: true = nadie golpea ahora (lo hace el guion) */
  spBlockHits(_s: BallState) {
    const k = this.spKind();
    if (this.spLobPlays()) return false; // (25-11-2026, usuario) nivel 2, P3: el bot devuelve tu saque jugando normal
    // (25-11-2026, usuario) nivel 3, P3: el saque del rival lo respondes NORMAL (luego su ESPECIAL lo lleva el guion)
    if (k === 'special' && this.spSt === 'serve') return this.m.lastHitter === 'player';
    return true; // globo / cortita / remate: se para delante de ti y el golpe lo da el guion (tickScripted); ESPECIAL: no se devuelve
  }

  /**
   * (26-11-2026, usuario) NIVEL 3, P4: el ESPECIAL del rival bota en tu lado y, al subir, se PARA (tú y el tiempo); reloj y USA EL
   * DEFENSIVO. Con el DEFENSIVO llegas a ella pero te ATURDE (devolución floja); el rival te la devuelve, se para tras su bote y vas a
   * hacer el punto. Devuelve el texto.
   */
  private tickDefSpecial(): string {
    const s = this.m.ball.s;
    const now = this.m.time.now;
    if (this.spPin) {
      this.m.player.x = this.spPin.x;
      this.m.player.y = this.spPin.y;
    }
    if (this.spBotPin && this.spSt === 'done') {
      this.m.bot.x = this.spBotPin.x;
      this.m.bot.y = this.spBotPin.y;
    }
    if (this.spSt === 'fed' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && (s.vz <= 0 || s.z >= 25)) {
      this.spSt = 'defwait';
      this.spHold = { x: s.x, y: s.y, z: s.z };
      this.spDefVel = { vx: s.vx, vy: s.vy, vz: s.vz };
      this.spHoldAt = now;
      this.spPin = { x: this.m.player.x, y: this.m.player.y };
      this.spClock?.destroy();
      this.spClock = this.m.guideClock(SP_LOB_CLOCK_MS);
    }
    if (this.spSt === 'defwait' && this.spHold) {
      Object.assign(s, this.spHold);
      s.vx = s.vy = s.vz = 0;
      this.m.bot.ch.freezePose();
      if (!this.spDefRunning) this.m.player.ch.freezePose(); // (26-11-2026, usuario) tu sprite también quieto en la pausa
      const waited = now - this.spHoldAt;
      if (waited >= SP_LOB_CLOCK_MS && this.spClock) {
        this.spClock.destroy();
        this.spClock = undefined;
      }
      if (!this.spDefRunning && waited >= SP_LOB_CLOCK_MS + L2_DEF_AUTO_MS) this.spDefDash(); // 15 s sin pulsarlo: lo usa solo
      return this.spDefRunning ? '' : SP_TEXT.defensive;
    }
    // la devolución del rival: tras su bote en tu lado, al bajar, se PARA; vas a ella (cuando se te pase el aturdido) y haces el punto
    if (this.spSt === 'fed2' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && s.vz <= 0) {
      this.spSt = 'approach2';
      this.spHold = { x: s.x, y: s.y, z: s.z };
    }
    if (this.spSt === 'approach2' && this.spHold) {
      Object.assign(s, this.spHold);
      s.vx = s.vy = s.vz = 0;
      this.m.bot.ch.freezePose();
      if (this.m.player.stun > 0) return '';
      if (this.m.inReach(this.m.player, s, HIT_RANGE * 1.1, Infinity)) {
        this.spHold = null;
        this.m.playerHit();
        aimShot(s, COURT.right - 90, this.m.bot.y > LAT_C ? COURT.top + 60 : COURT.bottom - 60, SHOT_SPEED * 1.1, 18);
        this.m.ball.setKind('normal');
        this.m.lastHitter = 'player';
        this.spSt = 'done';
        this.spBotPin = { x: this.m.bot.x, y: this.m.bot.y };
        this.gs.g4Unfreeze(); // (26-11-2026, usuario) la pelota ya en juego: el sprite del rival vuelve a animarse
        return '';
      }
      return SP_TEXT.lobGo;
    }
    return '';
  }

  /** (26-11-2026, usuario) nivel 3, P4: el DEFENSIVO contra el ESPECIAL parado: corres a él y te aturde (devolución floja al rival) */
  spDefDash(): boolean {
    const f = this.spHold;
    const v = this.spDefVel;
    if (this.spSt !== 'defwait' || !f || !v || this.spDefRunning) return false;
    if (this.m.time.now - this.spHoldAt < SP_LOB_CLOCK_MS) return false; // primero el reloj (la instrucción)
    this.spDefRunning = true;
    this.spPin = null;
    this.spClock?.destroy();
    this.spClock = undefined;
    const pl = this.m.player;
    const tx = clamp(f.x - 22, P_X[0], P_X[1]);
    const ty = clamp(f.y, Y_MIN, Y_MAX);
    const dirX = Math.sign(ty - pl.y) || 1;
    const dist = Math.hypot(tx - pl.x, ty - pl.y);
    this.m.stopCharge();
    stopMotion(this.m.motion);
    for (const sp of spritesIn(pl.ch)) if (sp.anims?.isPaused) sp.anims.resume(); // sale de la pausa
    pl.ch.setSprint(true, dirX);
    const p = project(pl.x, pl.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this.m, dashSfx(this.m.smashEl));
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    this.m.tweens.add({
      targets: pl,
      x: tx,
      y: ty,
      duration: clamp((dist / (PLAYER_SPEED * 3)) * 1000, 250, 700),
      ease: 'Quad.easeOut',
      onComplete: () => {
        pl.ch.setSprint(false, dirX, true);
        if (this.spSt !== 'defwait' || this.m.phase !== 'rally') return;
        const s = this.m.ball.s;
        Object.assign(s, f, v);
        this.spHold = null;
        this.spDefRunning = false;
        this.spSt = 'stun';
        pl.ch.facing = ty < pl.y ? -1 : 1;
        this.m.playerImpact(false, true); // el ESPECIAL te ATURDE: devolución floja al rival
        // (26-11-2026, usuario) aviso en pantalla 2,5 s; (27-11-2026, usuario) más al centro (antes 0.3 H)
        const W = this.m.scale.width;
        const msg = this.m.add.text(W / 2, this.m.scale.height * 0.42, 'AL RECIBIR UN ESPECIAL\nTE ATURDES', { ...textStyle(40, '#ffd23f'), stroke: '#2a1600', strokeThickness: 8, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(6080).setScale(0.4);
        this.m.tweens.add({ targets: msg, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.m.tweens.add({ targets: msg, alpha: 0, delay: 2500, duration: 300, onComplete: () => msg.destroy() });
        this.m.tutDirector.dim.guideMsgDim(msg); // (08-12-2026, usuario) con el opaco de las demás instrucciones
      },
    });
    return true;
  }

  /** punto que termina antes de tiempo: el bot vuelve a tirarla (true = no cuenta) */
  spRetry(w: Who) {
    const k = this.spKind();
    if (!k) return false;
    // tu saque botó dos veces antes de llegar al bot: igual te la devuelve. (25-11-2026, usuario) nivel 3, P3: tu RESTO no (nada de otra
    // pelota de la nada): el bot va siempre a ella (predictBotMeet); si fallaste (red / fuera), el punto es del rival
    if (this.spSt === 'fly' && k !== 'special') {
      // (26-11-2026, usuario) antes salía otra pelota desde el bot (de la nada): ahora el punto sigue y el bot va a TU pelota
      this.gs.spLate = true;
      return true;
    }
    // (26-11-2026, usuario) nivel 3, P3: el punto termina antes del ESPECIAL (no respondiste el saque, tu resto se fue, falta…): NO cuenta,
    // se repite el punto hasta ver el ESPECIAL del rival
    // (26-11-2026, usuario) nivel 3, P4: tu devolución floja botó 2 veces antes de que llegara el rival: el punto sigue y él va a ella
    if (k === 'defspecial' && this.spSt === 'stun') {
      this.gs.spLate = true;
      return true;
    }
    if ((k === 'special' && (this.spSt === 'serve' || this.spSt === 'fly')) || (k === 'defspecial' && this.spSt !== 'done')) {
      this.m.state.setPhase('pointover', 'Scripted.spRetry');
      this.m.state.setFaults(0, 'Scripted.spRetry');
      const h0 = this.m.headPos(this.m.player);
      this.m.popText(h0.x, h0.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 36);
      this.m.time.delayedCall(1100, () => this.m.startPoint(false));
      return true;
    }
    if (k === 'special' || w !== 'bot') return false;
    if (this.spSt !== 'fed' && this.spSt !== 'hold' && this.spSt !== 'approach') return false;
    this.spHold = null;
    this.spBotShot();
    return true;
  }

  /** cada fotograma del punto guiado: devuelve el texto */
  tickScripted(): string {
    const k = this.spKind();
    if (!k) return '';
    const s = this.m.ball.s;
    if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) return SP_TEXT.serve;
    if (k === 'special' && !this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) return SP_TEXT.returnServe; // (25-11-2026, usuario) nivel 3, P3
    if (this.m.phase !== 'rally') return '';
    // (25-11-2026, usuario) nivel 3, P3: hasta que respondes el saque del rival, juego normal; respondido, él va a tu pelota y tira su ESPECIAL
    if (k === 'special' && this.spSt === 'serve') {
      if (this.m.lastHitter === 'player' && !this.m.serving) this.spSt = 'fly';
      else return SP_TEXT.returnServe;
    }
    const lobDrop = k === 'lob' || k === 'drop'; // (25-11-2026, usuario) la CORTITA (nivel 3, P1) sigue el mismo flujo que el GLOBO
    // (25-11-2026, usuario) todos los puntos guiados: el bot va a TU pelota y la devuelve cuando le llega: la MISMA pelota, nunca una nueva
    const chase = this.m.phase === 'rally' && this.m.lastHitter === 'player' && (this.spSt === 'serve' || this.spSt === 'fly' || this.spSt === 'stun');
    if (chase && this.m.steerBotToBall()) {
      if (this.spSt === 'fly') {
        if (k === 'special' || k === 'defspecial') {
          // nivel 3, P3: su ESPECIAL (no se devuelve); P4: otra vez, y lo respondes con el DEFENSIVO
          this.spForceSpecial = true;
          this.m.botHit(false, 'fire', true);
          this.spForceSpecial = false;
          this.spSt = 'fed';
        } else this.m.botHit();
      } else if (this.spSt === 'stun' && k === 'defspecial') {
        // (26-11-2026, usuario) P4: tu devolución floja (aturdido) le llega: te la devuelve suave a tu campo
        this.gs.g4Unfreeze(); // (26-11-2026, usuario) su sprite vuelve a moverse (estaba congelado desde la pausa del DEFENSIVO)
        this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * 0.5, ty: LAT_C + (this.m.player.y > LAT_C ? -1 : 1) * 70, speed: SHOT_SPEED * 0.9, kind: 'normal', margin: 24, intent: 'normal', quality: 1 }, false, 'fire');
        this.m.lastHitter = 'bot';
        this.gs.spLate = false;
        this.spSt = 'fed2';
      }
    }
    if (k === 'defspecial') return this.tickDefSpecial();
    if (this.spPin) {
      this.m.player.x = this.spPin.x;
      this.m.player.y = this.spPin.y;
    }
    if (this.spBotPin && this.spSt === 'done') {
      this.m.bot.x = this.spBotPin.x;
      this.m.bot.y = this.spBotPin.y;
    }
    // (25-11-2026, usuario) GLOBO, 1) la pelota bota en la T y, al subir, se PARA (pulsando); vuelve tu control para ir a ella
    if (this.spSt === 'fed' && lobDrop && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && s.vz > 0 && s.z >= 20) {
      this.spSt = 'approach';
      this.spHold = { x: s.x, y: s.y, z: s.z };
      this.spPin = null;
      // el rival ya en su sitio (globo: su T; cortita: atrás; si aún iba, llega de una vez) y quieto durante la pausa
      this.m.tweens.killTweensOf(this.m.bot);
      Object.assign(this.m.bot, this.gs.spBotSpot(k));
    }
    // (25-11-2026, usuario) REMATE (nivel 3, P2): el globo corto del rival se PARA en el aire cerca de tu red (al bajar); vas a él
    if (this.spSt === 'fed' && k === 'remate' && this.m.lastHitter === 'bot' && s.x < NET_X && ((s.vz < 0 && s.z <= SP_REMATE_Z) || this.m.bounces > 0)) {
      this.spSt = 'approach';
      this.spHold = { x: s.x, y: s.y, z: s.z }; // (26-11-2026, usuario) la MISMA posicion en que venia (sin salto)
      this.spPin = null;
      this.m.tweens.killTweensOf(this.m.bot);
      Object.assign(this.m.bot, this.gs.spBotSpot('remate'));
    }
    if (this.spSt === 'approach' && this.spHold && k === 'remate') {
      Object.assign(s, this.spHold);
      s.vx = s.vy = s.vz = 0;
      this.m.bot.ch.freezePose();
      // al llegar debajo (sin mirar la altura): REMATA solo con un smash normal (sin pose de carga ni salto del remate potenciado)
      if (this.m.inReach(this.m.player, s, HIT_RANGE * 1.25, Infinity)) {
        this.spSt = 'hold';
        this.spHoldAt = this.m.time.now;
        this.spPin = { x: this.m.player.x, y: this.m.player.y };
        this.m.time.delayedCall(150, () => this.spSmash());
      } else return SP_TEXT.lobGo;
    }
    if (this.spSt === 'approach' && this.spHold) {
      Object.assign(s, this.spHold);
      s.vx = s.vy = s.vz = 0;
      this.m.bot.ch.freezePose(); // (25-11-2026, usuario) el rival también en pausa (su sprite quieto)
      // 2) al llegar a ella (tu rango de golpe): te quedas y OBLIGADO el joystick arriba (cortita: abajo); a los 10 s sale solo
      if (this.m.inReach(this.m.player, s)) {
        this.spSt = 'hold';
        this.spHoldAt = this.m.time.now;
        // (27-11-2026, usuario) GLOBO / CORTITA: al llegar con los pies apenas al borde, te acomoda (140 ms) con la pelota justo delante, del
        // lado de la raqueta (como el ESPECIAL guiado), y ahí quedas quieto; antes te quedabas donde la tocabas
        if (lobDrop) {
          this.spPin = null;
          this.m.guideSnapToBall((p) => {
            if (this.spSt === 'hold') this.spPin = p;
          });
        } else this.spPin = { x: this.m.player.x, y: this.m.player.y };
        this.m.player.ch.setCharging(true); // pose de CARGA (antes del impacto); se congela sin temblar (abajo)
        // (25-11-2026, usuario) reloj de 1,5 s mostrando el joystick ARRIBA (cortita: ABAJO); recién después se puede golpear
        this.spClock?.destroy();
        // (10-12-2026) nivel 3, P1: texto y reloj suben juntos para no tapar al jugador.
        this.spClock = this.m.guideClock(SP_LOB_CLOCK_MS, k === 'drop' ? this.m.scale.height * 0.34 + 105 : undefined);
        this.spPulseAt = 0;
      } else return SP_TEXT.lobGo;
    }
    if (this.spSt === 'hold' && this.spHold) {
      Object.assign(s, this.spHold);
      s.vx = s.vy = s.vz = 0;
      if (k === 'remate') this.m.bot.ch.freezePose(); // (el salto del remate: el golpe sale solo, spSmash)
      const v = this.m.inputVector(); // joystick o teclado (W = arriba, S = abajo)
      if (lobDrop) {
        // (25-11-2026, usuario) en la pelota: tu personaje QUIETO en su pose de CARGA (sin temblar) hasta el golpe, y el rival en pausa
        this.m.player.ch.setCharging(true);
        if (this.m.time.now - this.spHoldAt > 300) this.m.player.ch.freezePose();
        this.m.bot.ch.freezePose();
        // el joystick indica ARRIBA (cortita: ABAJO) una y otra vez (que se note)
        if (this.m.time.now - this.spPulseAt > 1100) {
          this.spPulseAt = this.m.time.now;
          this.m.joy.pulse(k === 'drop' ? 'down' : 'up');
        }
        const waited = this.m.time.now - this.spHoldAt;
        if (waited >= SP_LOB_CLOCK_MS && this.spClock) {
          this.spClock.destroy();
          this.spClock = undefined;
        }
        const pushed = k === 'drop' ? v.y > 0.5 : v.y < -0.5;
        if ((waited >= SP_LOB_CLOCK_MS && pushed) || waited >= SP_LOB_CLOCK_MS + SP_LOB_AUTO_MS) this.spPlayerShot();
        else return k === 'drop' ? SP_TEXT.drop : SP_TEXT.lob;
      }
    }
    if (this.spSt === 'fed' && this.m.lastHitter === 'player') this.spSt = 'done';
    if (this.spSt === 'fed' && k === 'special' && this.m.ball.power) return SP_TEXT.special;
    return '';
  }
  spForceSpecial = false;
}
