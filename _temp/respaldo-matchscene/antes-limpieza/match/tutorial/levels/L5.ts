/**
 * TEMA: NIVEL 5 del tutorial (guiado): P1 = DROP SHOT 0, P2 = SMASH del CÍRCULO (con su remate), P3 = ESPECIAL + SMASH, P4 = ESPECIAL
 *       del rival que te ATURDE, tu globo flojo y su SMASH. Movido tal cual desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-
 *       MATCHSCENE.md, D.1). Los nombres (g5…) son los de antes.
 * NO HACE: el oscurecido, las manos y los textos de la guía (MatchScene: tickGuide / tickGuideDim); el remate del círculo (tickRemate) ni
 *          el flujo del SMASH compartido con el nivel 6 (g5SmashFlow, en la escena).
 * ESTADO PROPIO (private): g5Pulse, g5BotAimed, g5StunMsg. Públicos (la escena los usa por reenvío): g5At, g5Clock y los métodos que llama\n *      la escena (g5Point, g5Reset, g5BlockHits, g5Special, g5Freeze, tickG5, g5Retry) o el director (g5LobWait).
 * ESCRIBE COMPARTIDO: m.tutDirector.smash.g5St, m.tutDirector.smash.g5Hold, m.tutDirector.smash.g5Vel, m.tutDirector.smash.g5Pin, m.tutDirector.smash.g5RemAt, m.tutDirector.smash.g5RemBall (siguen en la escena: también los usa el nivel 6),
 *      m.tutDirector.gs.spLate (puntos guiados y niveles 4-8); la pelota / el bot / la cámara por los métodos de la escena, como antes.
 * LEE: m.ball, m.bot, m.player, m.phase, m.lastHitter, m.score, m.lob, m.remateCine…; m.g4Unfreeze(), m.tutDirector.smash.g5Sm() y m.tutDirector.smash.g5SmashFlow() (siguen
 *      en la escena: compartidos con los niveles 6-8).
 * ETAPA del cuadro: 'tutorial' (MatchScene.tickGuide -> tickG5). CICLO: g5Reset() en cada punto (resetPointTutorial).
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector (match/tutorial/TutorialDirector.ts), que tiene este nivel en `l5`.
 */
import type { MatchScene } from '../../../MatchScene';
import type { GuideShared } from './GuideShared';
import type { SmashFlow } from './SmashFlow';
import Phaser from 'phaser';
import { COURT, HIT_RANGE, NET_X, GRAVITY, SERVE, SHOT_SPEED, SMASH_SPEED_MULT } from '../../../../config';
import { type BallState, aimShot } from '../../../../objects/Ball';
import { textStyle } from '../../../../ui/theme';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { LAT_C, clamp, SP_TEXT, G5_TEXT, G4_TEXT, SP_LOB_CLOCK_MS, L2_DEF_AUTO_MS } from '../../constants';

export class L5 {
  // (paso 6) el SMASH guiado compartido con el nivel 6 (levels/SmashFlow.ts)
  constructor(private readonly m: MatchScene, private readonly sf: SmashFlow, private readonly gs: GuideShared) {}

  g5At = 0;

  private g5Pulse = 0;

  g5Clock?: Phaser.GameObjects.Container;

  /** (26-11-2026) nivel 5, P4: el ESPECIAL del rival ya salió y va hacia ti */
  private g5BotAimed = false;

  /** (26-11-2026) nivel 5, P4: el aviso AL RECIBIR UN ESPECIAL / TE ATURDES (se quita al salir el del SMASH del rival) */
  private g5StunMsg?: Phaser.GameObjects.Text;

  g5Point(): 0 | 1 | 2 | 3 | 4 | null {
    // (26-11-2026, usuario) 3 puntos guiados: P1 DROP SHOT 0, P2 SMASH del círculo, P3 ESPECIAL + SMASH (saca el rival). Sin el
    // DROP SHOT 0 del rival (la etapa 2 del guion queda sin uso)
    // (26-11-2026, usuario) P4 (played 3 = punto 4): ESPECIAL del rival, quedas ATURDIDO, tu globo flojo y su SMASH (no se devuelve)
    if (this.m.guide !== 'l5' || this.m.score.played > 3) return null;
    return this.m.score.played === 3 ? 4 : this.m.score.played === 2 ? 3 : (this.m.score.played as 0 | 1);
  }

  g5Reset() {
    this.sf.g5St = (this.g5Point() ?? 0) >= 2 ? 'ret' : 'serve'; // P3 y P4: saca el rival
    this.g5At = this.m.time.now;
    this.sf.g5Hold = null;
    this.sf.g5Vel = null;
    this.sf.g5Pin = null;
    this.sf.g5RemAt = 0;
    this.sf.g5RemBall = null;
    this.g5BotAimed = false;
    this.m.lobMarker?.setOnTop(false);
    this.g5Clock?.destroy();
    this.g5Clock = undefined;
  }

  g5BlockHits(s: BallState) {
    // P2 / P4: solo el REMATE (desde que el globo vuela hacia ti)
    if (this.sf.g5St === 'go') return !(this.m.remateCine || this.m.canStartRemate(s));
    // P3 / P4: tu RESTO del saque del rival
    if (this.sf.g5St === 'ret') return this.m.lastHitter === 'player';
    // P4: tu ESPECIAL le llega al rival: lo aturde (fireImpact) y te devuelve un globo flojo (sale el círculo)
    if (this.sf.g5St === 'spfly') return false;
    // P4: el ESPECIAL del rival te llega: te aturde (playerImpact) y sale tu globo flojo. (26-11-2026, usuario) mientras no sale, nadie
    // golpea (antes el rival le daba un golpe NORMAL a tu pelota antes de su cinemática y el ESPECIAL no salía)
    if (this.sf.g5St === 'botsp') return !(this.g5BotAimed && this.m.lastHitter === 'bot');
    return true;
  }

  /** (26-11-2026, usuario) nivel 5, P4: pulsaste ESPECIAL con la pelota parada: su golpe (cinemática) va al rival */
  g5Special(): boolean {
    if (this.g5Point() !== 3 || this.sf.g5St !== 'spwait' || !this.sf.g5Hold) return false;
    if (this.m.time.now - this.g5At < SP_LOB_CLOCK_MS) return false;
    this.g5Clock?.destroy();
    this.g5Clock = undefined;
    this.m.player.ch.setCharging(false);
    for (const sp of spritesIn(this.m.player.ch)) if (sp.anims?.isPaused) sp.anims.resume();
    this.m.smashArmed = true;
    this.m.smashBtn.setArmed(true);
    this.m.smashSnd?.destroy();
    this.m.smashSnd = null;
    if (this.m.cache.audio.exists('cargando')) {
      this.m.smashSnd = this.m.sound.add('cargando', { volume: 0.7 });
      this.m.smashSnd.play();
    }
    this.sf.g5St = 'spcine';
    Object.assign(this.m.ball.s, this.sf.g5Hold);
    if (!this.m.startSmashCine()) this.m.playerHit();
    return true;
  }

  g5Freeze() {
    const s = this.m.ball.s;
    if (!this.sf.g5Hold) return;
    Object.assign(s, this.sf.g5Hold);
    s.vx = s.vy = s.vz = 0;
    this.m.bot.ch.freezePose();
  }

  /** (02-12-2026) nivel 5, P2: el globo del rival va en el aire y aún no sale la pausa del círculo */
  g5LobWait() {
    return this.g5Point() === 1 && this.sf.g5St === 'fed' && this.m.lastHitter === 'bot';
  }

  tickG5(): string {
    const pt = this.g5Point();
    if (pt === null) return '';
    const s = this.m.ball.s;
    const pl = this.m.player;
    const now = this.m.time.now;
    if (this.sf.g5Pin) {
      pl.x = this.sf.g5Pin.x;
      pl.y = this.sf.g5Pin.y;
    }
    if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) return SP_TEXT.serve;
    if (this.sf.g5St === 'ret') {
      // P3 / P4: saca el rival (limpio, en lo más alto) y lo respondes
      if (this.m.server === 'bot' && this.m.phase === 'serve' && this.m.serveCtl.state === 'POSITIONING' && now - this.g5At >= 1400) {
        this.m.botPlan.pressAt = Math.max(0, SERVE.tossVz / GRAVITY - this.m.bot.ch.serveContactDelay());
        this.m.beginToss('normal');
      }
      if (this.m.phase === 'rally' && !this.m.serving && this.m.lastHitter === 'player') this.sf.g5St = 'fly';
      else return SP_TEXT.returnServe;
    }
    if (this.m.phase !== 'rally') return '';
    // el rival va a TU pelota y la devuelve
    if (this.sf.g5St === 'fly' && this.m.lastHitter === 'player' && this.m.steerBotToBall()) {
      this.gs.g4Unfreeze();
      if (pt === 2) {
        // P3: su DROP SHOT 0 (no lo alcanzas: pierdes el punto)
        const away = pl.y > LAT_C ? -1 : 1;
        this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * 0.14, ty: LAT_C + away * 90, speed: SHOT_SPEED * 0.9, kind: 'drop', margin: 5, intent: 'drop', quality: 1, dropZero: true }, false, 'fire');
        this.m.lastHitter = 'bot';
        this.gs.spLate = false;
        this.sf.g5St = 'done';
        const W = this.m.scale.width;
        const msg = this.m.add.text(W / 2, this.m.scale.height * 0.3, G5_TEXT.rivalDrop, { ...textStyle(38, '#ffd23f'), stroke: '#2a1600', strokeThickness: 8, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(6080).setScale(0.4);
        this.m.tweens.add({ targets: msg, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.m.tweens.add({ targets: msg, alpha: 0, delay: 2500, duration: 300, onComplete: () => msg.destroy() });
        return '';
      }
      if (pt === 4) {
        // (26-11-2026, usuario) P4: su ESPECIAL, derecho a ti (no tienes DEFENSIVO: te aturde)
        this.m.tutDirector.sp.spForceSpecial = true;
        this.m.botHit(false, 'fire', true);
        this.m.tutDirector.sp.spForceSpecial = false;
        // (26-11-2026) su ESPECIAL sale tras su cinemática (onHit): no se marca aquí como golpeada (si no, no salía y era OTRA VEZ)
        this.g5BotAimed = false;
        this.gs.spLate = false;
        this.sf.g5Pin = { x: pl.x, y: pl.y };
        this.sf.g5St = 'botsp';
        return '';
      }
      if (pt === 0) {
        // (26-11-2026, usuario) P1: bota en tu T (luego se para: vas a ella)
        this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * 0.538, ty: LAT_C, speed: SHOT_SPEED, kind: 'normal', margin: 14, intent: 'normal', quality: 1 }, false, 'fire');
      } else if (pt === 3) {
        // (26-11-2026, usuario) P3 (ESPECIAL): también bota en tu T
        this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * 0.538, ty: LAT_C, speed: SHOT_SPEED, kind: 'normal', margin: 14, intent: 'normal', quality: 1 }, false, 'fire');
      } else {
        // P2: no llega bien: se ESTIRA y te tira un GLOBO (sale el círculo)
        const side = s.y > this.m.bot.y ? 1 : -1;
        if (!this.m.bot.ch.lunge(side)) this.m.bot.ch.swing();
        this.m.dustFx(this.m.bot.x, this.m.bot.y);
        this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * 0.42, ty: LAT_C, speed: SHOT_SPEED * 0.72, kind: 'lob', margin: 90, intent: 'lob', quality: 1 }, false, 'fire');
        // (26-11-2026, usuario) globo ALTO de verdad (como el del ESPECIAL recibido): así sale el CÍRCULO del smash (LOB_SMASH: altura y vuelo mínimos)
        this.m.smashableLob(s, NET_X - (NET_X - COURT.left) * 0.42, LAT_C);
      }
      this.m.lastHitter = 'bot';
      this.gs.spLate = false;
      this.sf.g5St = 'fed';
      if (pt === 1) {
        // (02-12-2026, usuario) P2: desde que el rival tira el globo te quedas QUIETO donde estás hasta que sale el círculo
        stopMotion(this.m.motion);
        pl.ch.setMoving(false, 0);
        this.sf.g5Pin = { x: pl.x, y: pl.y };
      }
    }
    // ---------------- P4: ESPECIAL (aturde al rival) y luego el SMASH del círculo
    if (pt === 3) {
      // tras su bote en tu T se PARA un poco después; vas a ella y, al llegar, USA EL ESPECIAL
      const tT3 = NET_X - (NET_X - COURT.left) * 0.538;
      if (this.sf.g5St === 'fed' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && !this.m.lob.state.active && (s.x <= tT3 - 45 || s.vz <= 0)) {
        this.sf.g5St = 'approach';
        this.sf.g5Hold = { x: s.x, y: s.y, z: s.z };
      }
      if (this.sf.g5St === 'approach') {
        this.g5Freeze();
        if (this.m.reachDist(pl, s) > HIT_RANGE * 0.5) return SP_TEXT.lobGo; // (27-11-2026, usuario) bien encima de la pelota
        this.sf.g5St = 'spwait';
        this.sf.g5Hold = { x: s.x, y: s.y, z: Math.max(30, s.z) };
        this.sf.g5Pin = null;
        this.m.guideSnapToBall((p) => {
          if (this.sf.g5St === 'spwait') this.sf.g5Pin = p;
        });
        this.g5At = now;
        this.m.smashBtn.reduceCooldown(999);
        this.g5Clock?.destroy();
        this.g5Clock = this.m.guideClock(SP_LOB_CLOCK_MS, this.m.scale.height * 0.4 + 80); // (26-11-2026, usuario) bajo USA EL ESPECIAL: no tapa al jugador
      }
      if (this.sf.g5St === 'spwait') {
        this.g5Freeze();
        pl.ch.setCharging(true);
        if (now - this.g5At > 300) pl.ch.freezePose();
        if (now - this.g5At >= SP_LOB_CLOCK_MS + L2_DEF_AUTO_MS) this.g5Special(); // 15 s: sale solo
        return G4_TEXT.special;
      }
      if (this.sf.g5St === 'spcine') {
        if (this.m.lastHitter === 'player') {
          // tu ESPECIAL va DERECHO al rival (lo aturde al tocarlo)
          aimShot(s, this.m.bot.x - 10, this.m.bot.y, SHOT_SPEED * 1.4, 10);
          this.sf.g5Hold = null;
          this.sf.g5Pin = null;
          this.sf.g5St = 'spfly';
          this.m.tutMission('tSpecial');
        } else this.g5Freeze();
        return '';
      }
      if (this.sf.g5St === 'spfly' && this.m.lastHitter === 'bot') this.sf.g5St = 'fed'; // aturdido: te devolvió el globo flojo
    }
    // ---------------- P4: ESPECIAL del rival -> ATURDIDO -> tu globo flojo -> su SMASH (no se devuelve)
    if (pt === 4) {
      if (this.sf.g5St === 'botsp' && !this.g5BotAimed && this.m.lastHitter === 'bot' && this.m.ball.power) {
        // ya salió su ESPECIAL: derecho a ti (bota delante y te llega)
        aimShot(s, clamp(pl.x + 70, COURT.left + 30, NET_X - 60), pl.y, SHOT_SPEED * SMASH_SPEED_MULT, 6);
        this.g5BotAimed = true;
      }
      // (26-11-2026, usuario) tú quieto: al llegarte su ESPECIAL te ATURDE sí o sí (antes podía pasarte por arriba sin tocarte)
      if (this.sf.g5St === 'botsp' && this.g5BotAimed && this.m.lastHitter === 'bot' && this.m.ball.power && s.x <= pl.x + 30) this.m.playerImpact();
      if (this.sf.g5St === 'botsp' && this.g5BotAimed && this.m.lastHitter === 'player') {
        // te aturdió: tu devolución floja es un globo con CÍRCULO en su campo; él va al círculo y remata
        this.sf.g5Pin = null;
        this.sf.g5St = 'botlob';
        const W = this.m.scale.width;
        this.g5StunMsg?.destroy();
        const msg = (this.g5StunMsg = this.m.add.text(W / 2, this.m.scale.height * 0.45, G5_TEXT.stunned, { ...textStyle(40, '#ffd23f'), stroke: '#2a1600', strokeThickness: 8, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(6080).setScale(0.4));
        this.m.tweens.add({ targets: msg, scale: 1, duration: 300, ease: 'Back.easeOut' });
        this.m.tweens.add({ targets: msg, alpha: 0, delay: 1500, duration: 300, onComplete: () => msg.destroy() });
        this.m.tutDirector.dim.guideMsgDim(msg); // (08-12-2026, usuario) con el opaco
      }
      if (this.sf.g5St === 'botlob') {
        if (this.m.lob.state.active && this.m.lob.state.receiver === 'bot') this.m.botRemateRoll = true; // siempre remata
        // (26-11-2026, usuario) su SMASH con SALTO (el del círculo): checkHits está bloqueado en este punto, así que se lanza desde aquí
        this.gs.guideBotSmash(s);
        if (this.m.lastHitter === 'bot' && !this.m.botRemate) {
          // ya remató: el SMASH no se puede devolver (tus golpes siguen bloqueados) y el punto es suyo
          this.sf.g5St = 'done';
          // (26-11-2026, usuario) con su SMASH no queda ningún otro texto (solo su SUPER SMASH! en rojo, botRemateHit)
          this.g5StunMsg?.destroy();
          this.g5StunMsg = undefined;
        }
      }
      return '';
    }
    // ---------------- P1: DROP SHOT 0
    if (pt === 0) {
      // (26-11-2026, usuario) tras su bote en tu T, la pelota se PARA un poco después; vas a ella y, al llegar, recién se pide CARGAR
      const tT = NET_X - (NET_X - COURT.left) * 0.538;
      if (this.sf.g5St === 'fed' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && (s.x <= tT - 45 || s.vz <= 0)) {
        this.sf.g5St = 'approach';
        this.sf.g5Hold = { x: s.x, y: s.y, z: s.z };
      }
      if (this.sf.g5St === 'approach') {
        this.g5Freeze();
        if (this.m.inReach(pl, s)) {
          this.sf.g5St = 'charge';
          // (02-12-2026, usuario) al llegar (aunque sea por el borde, p. ej. por arriba) te acomoda con la pelota en medio de tu sprite, del
          // lado de la raqueta (como el GLOBO y el ESPECIAL guiados), y ahí quedas para CARGAR
          this.sf.g5Pin = null;
          this.m.guideSnapToBall((p) => {
            if (this.sf.g5St === 'charge') this.sf.g5Pin = p;
          });
        } else return SP_TEXT.lobGo;
      }
      if (this.sf.g5St === 'charge') {
        this.g5Freeze();
        if (this.m.chargeFull) {
          this.sf.g5St = 'drop';
          this.g5At = now;
          this.g5Pulse = 0;
        } else return this.m.charging ? G4_TEXT.charging : G4_TEXT.charge;
      }
      if (this.sf.g5St === 'drop') {
        this.g5Freeze();
        if (now - this.g5Pulse > 1100) {
          this.g5Pulse = now;
          this.m.joy.pulse('down');
        }
        const v = this.m.inputVector();
        if (v.y > 0.5 || now - this.g5At > L2_DEF_AUTO_MS) {
          Object.assign(s, this.sf.g5Hold);
          this.sf.g5Hold = null;
          this.sf.g5Pin = null;
          if (v.y <= 0.5) {
            // pasado el tiempo: abajo de todos modos (la última dirección del joystick)
            this.m.lastDir.set(0, 1);
            this.m.lastDirAt = this.m.time.now;
          }
          this.m.playerHit(); // cargado al MÁXIMO + abajo = DROP SHOT 0
          this.m.lastHitter = 'player';
          this.sf.g5St = 'done';
          return '';
        }
        return G5_TEXT.drop;
      }
      return '';
    }
    // ---------------- P2 (y P4 tras el ESPECIAL): SMASH con el CÍRCULO
    if (pt === 2) return '';
    return this.sf.g5SmashFlow(pt, G5_TEXT.ring);
  }

  /** punto del nivel 5 que termina antes de tiempo: no cuenta (OTRA VEZ) o sigue (el rival va a tu pelota) */
  g5Retry() {
    const pt = this.g5Point();
    if (pt === null || this.sf.g5St === 'done') return false;
    if (this.sf.g5St === 'fly') {
      this.gs.spLate = true;
      return true;
    }
    if (this.sf.g5St === 'spfly') return true; // el ESPECIAL sigue su camino al rival
    this.m.state.setPhase('pointover', 'L5.g5Retry');
    this.m.state.setFaults(0, 'L5.g5Retry');
    const h0 = this.m.headPos(this.m.player);
    this.m.popText(h0.x, h0.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 36);
    this.m.time.delayedCall(1100, () => this.m.startPoint(false));
    return true;
  }

}
