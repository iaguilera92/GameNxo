/**
 * TEMA: NIVEL 7 del tutorial (guiado): P1 = ESTIRADA (DEFENSIVO en la pausa) y SMASH del rival en el círculo de tu globo, P2 / P3 = DUELO EN
 *       LA RED guiado (mensajes, pausas y su globo). Movido tal cual desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md,
 *       D.1). Nombres de antes (g7…).
 * NO HACE: el DUELO EN LA RED (MatchScene: duel*, tickDuel; aquí solo sus ganchos g7DuelTick / g7RivalTap / g7DuelWinner), el oscurecido
 *          y los textos de la guía (tickGuide / tickGuideDim).
 * ESTADO PROPIO (private): g7Vel, g7At, g7Clock, g7Pin, g7PauseAt, g7DuelMsg, g7DuelMsg2, g7DuelDim. Públicos (la escena los usa por
 *      reenvío): g7St, g7Hold, g7DuelPh.
 * ESCRIBE COMPARTIDO: m.tutDirector.gs.spLate (puntos guiados y niveles 4-8), l6.g6AlertQ (avisos de misión pendientes del nivel 6, por el director) y
 *      la pelota / el bot / el duelo por los métodos de la escena, como antes.
 * LEE: m.ball, m.bot, m.player, m.phase, m.lastHitter, m.score, m.duel…; m.g4Unfreeze() (sigue en la escena).
 * ETAPA del cuadro: 'tutorial' (tickGuide -> tickG7) y el duelo (tickDuel -> g7DuelTick). CICLO: g7Reset() en cada punto.
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve, su SMASH y el duelo) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector, que tiene este nivel en `l7`.
 */
import type { MatchScene } from '../../../MatchScene';
import type { GuideShared } from './GuideShared';
import type { L6 } from './L6';
import Phaser from 'phaser';
import { COURT, HIT_MAX_Z, HIT_RANGE, NET_X, PLAYER_SPEED, SHOT_SPEED } from '../../../../config';
import { aimDipShot, aimShot, stepBall } from '../../../../objects/Ball';
import { textStyle } from '../../../../ui/theme';
import { VIEW, project } from '../../../../view/projection';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { dashSfx, sfx } from '../../../../fx/sfx';
import { NET_DUEL } from '../../../../logic/NetDuel';
import { LAT_C, P_X, rand, clamp, DUEL_SCORE_Y, SP_TEXT, G7_TEXT, G7_EXPLAIN_MS, G7_EXPLAIN_Y, G7_WON_MS, G7_SCORE_K, G7_SCORE_Y, G7_CLOCK_MS, G7_MSG_MS, G7_DIVE_DY, G7_NET_GAP, G7_P3_RETURN_X, G7_P3_RETURN_Z, G7_BOT_NET_MS, G7_DEF_Z, G4_TEXT, L2_DEF_AUTO_MS } from '../../constants';
import type { Who, DuelState } from '../../types';
import { Y_MIN, Y_MAX } from '../../lane';

export class L7 {
  // (paso 6) el nivel 6: sus avisos de misión pendientes (g6AlertQ) se muestran al empezar los puntos de este nivel
  constructor(private readonly m: MatchScene, private readonly l6: L6, private readonly gs: GuideShared) {}

  // ---------------------------------------------------------------- NIVEL 7 GUIADO (27-11-2026, usuario)
  /**
   * P1 = ESTIRADA: sacas; el rival devuelve a tu costado, un poco más lejos de tu alcance. Con la pelota en tu lado se para: reloj y TOCA A LA
   * DERECHA PARA CARGAR; ya cargando, CON EL GOLPE CARGADO TE ESTIRAS A LA PELOTA y sigue: te estiras solo y la devuelves (el rival no llega).
   * P2 = DUELO RED (lo ganas): sacas, devuelve corto; se para: SUBE A LA RED; al llegar empieza el duelo (TOCA CUANDO EL ARO SE CIERRE). El rival
   * toca mal: ganas y tu GLOBO DISPARADO es punto. P3 = DUELO RED (lo gana el rival): igual, pero toca perfecto y te tira SU GLOBO DISPARADO; en
   * el aire en tu lado se para: USA EL DEFENSIVO; llegas y la devuelves (no la alcanza). P4 = GANA 1 PUNTO.
   */
  g7St: 'serve' | 'fly' | 'fed' | 'charge' | 'lmsg' | 'lgo' | 'blob' | 'bsm' | 'net' | 'duel' | 'end2' | 'duel3' | 'dwait' | 'dash' | 'pfin' = 'serve';

  g7Hold: { x: number; y: number; z: number } | null = null;

  private g7Vel: { vx: number; vy: number; vz: number } | null = null;

  private g7At = 0;

  private g7Clock?: Phaser.GameObjects.Container;

  private g7Pin: { x: number; y: number } | null = null;

  g7Point(): 0 | 1 | 2 | null {
    if (this.m.guide !== 'l7' || this.m.score.played > 2) return null;
    return this.m.score.played as 0 | 1 | 2;
  }

  g7Reset() {
    const q7 = this.l6.g6AlertQ; // avisos de misión que quedaron pendientes
    this.l6.g6AlertQ = [];
    q7.forEach((f, i) => this.m.time.delayedCall(400 + i * 700, () => this.m.sys.isActive() && f()));
    this.g7St = 'serve';
    this.g7DuelMsg2?.destroy();
    this.g7DuelMsg2 = undefined;
    this.g7DuelDim?.destroy();
    this.g7DuelDim = undefined;
    this.g7DuelPh = 'none';
    this.g7DuelMsg?.destroy();
    this.g7DuelMsg = undefined;
    this.g7At = this.m.time.now;
    this.g7Hold = null;
    this.g7Vel = null;
    this.g7Pin = null;
    this.g7Clock?.destroy();
    this.g7Clock = undefined;
  }

  /** P1: se puede CARGAR (tras el reloj de la pausa) */
  g7ChargeOk() {
    return this.g7Point() === 0 && this.g7St === 'charge' && this.m.time.now - this.g7At >= G7_CLOCK_MS;
  }

  /** P3: el DEFENSIVO, tras el reloj de su pausa */
  g7DashReady() {
    return this.g7Point() !== null && this.g7St === 'dwait' && this.m.time.now - this.g7At >= G7_CLOCK_MS;
  }

  /** ganador del duelo guiado (P2 tú, P3 el rival); null = el de siempre */
  g7DuelWinner(): Who | null {
    const pt = this.g7Point();
    return pt === 1 ? 'player' : pt === 2 ? 'bot' : null;
  }

  /** toque del rival en el duelo guiado: malo en el P2 (ganas tú), casi perfecto en el P3 */
  g7RivalTap(): number | null {
    const pt = this.g7Point();
    return pt === 1 ? Math.round(rand(170, 230)) : pt === 2 ? Math.round(rand(-6, 6)) : null;
  }

  g7BotScripted() {
    return this.g7Point() !== null && this.g7St !== 'duel' && this.g7St !== 'blob'; // P1: va solo al círculo de tu globo (su SMASH)
  }

  g7BlockHits(): boolean {
    return this.g7Point() !== null; // todos los golpes los da el guion (la estirada, su SMASH y tu DEFENSIVO)
  }

  private g7Freeze() {
    if (!this.g7Hold) return;
    const s = this.m.ball.s;
    Object.assign(s, this.g7Hold);
    s.vx = s.vy = s.vz = 0;
    this.m.bot.ch.freezePose();
  }

  /** pelota parada guardando su velocidad (para seguir igual) */
  private g7HoldBall() {
    const s = this.m.ball.s;
    this.g7Hold = { x: s.x, y: s.y, z: s.z };
    this.g7Vel = { vx: s.vx, vy: s.vy, vz: s.vz };
  }

  private g7Release() {
    if (this.g7Hold) Object.assign(this.m.ball.s, this.g7Hold, this.g7Vel ?? {});
    this.g7Hold = null;
    this.g7Vel = null;
    this.gs.g4Unfreeze();
  }

  private g7Clock0(ms: number, y = 0.4) {
    this.g7Clock?.destroy();
    this.g7Clock = this.m.guideClock(ms, this.m.scale.height * y + 110);
  }

  /** P1 y P3: el defensivo devuelve la pelota en el mismo punto donde se pausó. */
  g7Dash(): boolean {
    if (this.m.phase !== 'rally' || !this.g7DashReady() || !this.g7Hold) return false;
    const racketAhead = 15;
    const racketSide = 26;
    const f = this.g7Hold;
    this.g7Pin = null;
    this.g7St = 'dash';
    this.g7Clock?.destroy();
    this.g7Clock = undefined;
    const pl = this.m.player;
    const side = f.y >= LAT_C ? 1 : -1;
    const tx = clamp(f.x - racketAhead, P_X[0], P_X[1]);
    const ty = clamp(f.y - side * racketSide, Y_MIN, Y_MAX);
    const dirX = Math.sign(ty - pl.y) || 1;
    const dist = Math.hypot(tx - pl.x, ty - pl.y);
    this.m.stopCharge();
    stopMotion(this.m.motion);
    for (const sp of spritesIn(pl.ch)) if (sp.anims?.isPaused) sp.anims.resume();
    pl.ch.setSprint(true, dirX);
    const p = project(pl.x, pl.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this.m, dashSfx(this.m.smashEl));
    this.m.dashBtn.tryActivate();
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    this.m.tutMission('tDef');
    this.m.tweens.add({
      targets: pl,
      x: tx,
      y: ty,
      duration: clamp((dist / (PLAYER_SPEED * 3)) * 1000, 250, 700),
      ease: 'Quad.easeOut',
      onComplete: () => {
        pl.ch.setSprint(false, dirX, true);
        if (this.g7St !== 'dash' || this.m.phase !== 'rally') return;
        pl.ch.facing = side;
        const s = this.m.ball.s;
        Object.assign(s, f);
        s.g = undefined; // sin la gravedad propia del GLOBO DISPARADO
        s.ay = undefined;
        this.g7Hold = null;
        this.g7Vel = null;
        this.gs.g4Unfreeze();
        // (08-12-2026, usuario: "con su globo el DEFENSIVO se bugeó, no se vio la animación completa") en el P3 la pelota es SU GLOBO: sin esto
        // playerHit lo tomaba como REMATE del círculo (golpe con salto, sin el salto) y el golpe se cortaba. Aquí es la devolución del DEFENSIVO
        this.m.lob.cancel();
        this.m.ball.setKind('normal');
        for (const sp of spritesIn(pl.ch)) if (sp.anims?.isPaused) sp.anims.resume();
        this.m.playerHit();
        const contact = this.g7Pin = { x: tx, y: ty };
        this.m.time.delayedCall(pl.ch.msToImpact(), () => {
          if (this.g7Pin === contact) this.g7Pin = null;
        });
        // lejos del rival: no la alcanza
        aimShot(s, COURT.right - 70, this.m.bot.y > LAT_C ? COURT.top + 50 : COURT.bottom - 50, SHOT_SPEED * 1.1, 20);
        this.m.ball.setKind('normal');
        this.m.ball.setMaxCharge(false);
        this.m.lastHitter = 'player';
        if (this.g7Point() === 2) this.m.tutMission('tLobBack'); // (27-11-2026, usuario) devolviste su SUPER GLOBO
        this.g7St = 'pfin';
      },
    });
    return true;
  }

  tickG7(): string {
    const pt = this.g7Point();
    if (pt === null) return '';
    const s = this.m.ball.s;
    const pl = this.m.player;
    const now = this.m.time.now;
    if (this.g7Pin) {
      pl.x = this.g7Pin.x;
      pl.y = this.g7Pin.y;
    }
    if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) return SP_TEXT.serve;
    if (this.m.phase !== 'rally' || this.m.duel) return '';
    // el rival va a TU saque y lo devuelve
    if (this.g7St === 'fly' && this.m.lastHitter === 'player' && this.m.steerBotToBall()) {
      this.gs.g4Unfreeze();
      if (pt === 0) {
        // P1: a tu COSTADO, un poco más lejos de lo que alcanzas (sí con la estirada)
        const side = pl.y > LAT_C ? -1 : 1;
        this.m.applyBotShot({ tx: clamp(pl.x + 40, COURT.left + 40, NET_X - 60), ty: clamp(pl.y + side * G7_DIVE_DY * (1 + this.m.passiveAgility), COURT.top + 20, COURT.bottom - 20), speed: SHOT_SPEED * 0.85, kind: 'normal', margin: 20, intent: 'normal', quality: 1 }, false, 'fire');
      } else {
        const tx = pt === 2 ? G7_P3_RETURN_X : NET_X - (NET_X - COURT.left) * 0.62;
        const ty = pt === 2 ? LAT_C : clamp(pl.y, COURT.top + 50, COURT.bottom - 50);
        this.m.applyBotShot({ tx, ty, speed: SHOT_SPEED * 0.7, kind: 'normal', margin: 40, intent: 'normal', quality: 1 }, false, 'fire');
        if (pt === 2) {
          // En P3 la devolución llega al centro de la red a altura de raqueta, antes del bote.
          const flight = (tx - s.x) / s.vx;
          aimDipShot(s, tx, ty, flight, 12);
          s.vz += G7_P3_RETURN_Z / flight;
        }
        // (27-11-2026, usuario) el rival sube a SU red (al medio) apenas golpea; si no llega antes de la pausa, sigue subiendo en ella
        this.m.tweens.killTweensOf(this.m.bot);
        this.m.tweens.add({ targets: this.m.bot, x: NET_X + G7_NET_GAP, y: LAT_C, duration: G7_BOT_NET_MS, ease: 'Sine.easeInOut' });
      }
      this.m.lastHitter = 'bot';
      this.gs.spLate = false;
      this.g7St = 'fed';
    }
    // ---------------- P1: ESTIRADA
    if (pt === 0) {
      if (this.g7St === 'fed' && this.m.lastHitter === 'bot' && s.x < NET_X - 60) {
        this.g7HoldBall();
        this.g7Pin = { x: pl.x, y: pl.y };
        this.g7St = 'charge';
        this.g7At = now;
        this.g7Clock0(G7_CLOCK_MS);
      }
      if (this.g7St === 'charge') {
        this.g7Freeze();
        if (now - this.g7At < G7_CLOCK_MS) return G4_TEXT.charge;
        if (this.g7Clock) {
          this.g7Clock.destroy();
          this.g7Clock = undefined;
        }
        if (!this.m.charging) return G4_TEXT.charge;
        this.g7St = 'lmsg';
        this.g7At = now;
      }
      if (this.g7St === 'lmsg') {
        this.g7Freeze();
        if (now - this.g7At < G7_MSG_MS) return G7_TEXT.dive;
        // sigue: con el golpe cargado, al pasar la pelota lejos de ti te estiras solo
        this.g7Release();
        this.g7Pin = null;
        this.g7St = 'lgo';
      }
      if (this.g7St === 'lgo') {
        // (27-11-2026, usuario) la pelota pasa lejos: te ESTIRAS sí o sí (cargando) y le tiras un globo
        if (!this.m.lungeAt && this.m.lastHitter === 'bot' && this.m.bounces > 0 && s.x <= pl.x + 60) {
          let c = this.m.charging ? this.m.lungeContact() : null;
          if (!c) {
            // (27-11-2026, usuario) contacto un poco más adelante (0,2 s): se ve cómo se lanza y se desplaza hasta ella
            const f = { ...s };
            for (let k = 0; k < 24; k++) stepBall(f, 1 / 120);
            c = { t: 0.2, x: f.x, y: f.y, z: Math.max(20, f.z) };
          }
          this.m.playerLunge(c);
        }
        if (this.m.lungeAt && this.m.time.now >= this.m.lungeAt) this.m.lungeShot();
        if (this.m.lastHitter === 'player') this.g7St = 'blob';
        return '';
      }
      if (this.g7St === 'blob') {
        // tu globo: el rival va al círculo y hace su SMASH con salto
        if (this.m.lob.state.active && this.m.lob.state.receiver === 'bot') this.m.botRemateRoll = true;
        this.gs.guideBotSmash(s);
        if (this.m.lastHitter === 'bot' && !this.m.botRemate) this.g7St = 'bsm';
        return '';
      }
      // (27-11-2026, usuario) la pausa del DEFENSIVO, ya casi en tu T (antes se paraba recién pasada la red)
      if (this.g7St === 'bsm' && s.z <= HIT_MAX_Z && (s.x <= NET_X - (NET_X - COURT.left) * 0.538 + 30 || this.m.bounces > 0)) {
        // su SMASH ya en tu lado: pausa y USA EL DEFENSIVO
        this.g7HoldBall();
        this.g7Pin = { x: pl.x, y: pl.y };
        this.g7St = 'dwait';
        this.g7At = now;
        this.m.dashBtn.reduceCooldown(999);
        this.g7Clock0(G7_CLOCK_MS);
      }
      if (this.g7St === 'dwait') {
        this.g7Freeze();
        pl.ch.freezePose();
        if (now - this.g7At >= G7_CLOCK_MS && this.g7Clock) {
          this.g7Clock.destroy();
          this.g7Clock = undefined;
        }
        if (now - this.g7At >= G7_CLOCK_MS + L2_DEF_AUTO_MS) {
          this.g7Pin = null;
          this.g7Dash(); // 15 s: sale solo
        }
        return SP_TEXT.defensive;
      }
      if (this.g7St === 'dash') {
        this.g7Pin = null;
        if (this.g7Hold) {
          Object.assign(s, this.g7Hold);
          s.vx = s.vy = s.vz = 0;
        }
      }
      return '';
    }
    // ---------------- P2 / P3: DUELO RED
    if (this.g7St === 'fed' && this.m.tweens.isTweening(this.m.bot)) this.m.botRun = { on: true, dirX: Math.sign(LAT_C - this.m.bot.y) || 1 }; // corre hacia su red
    const holdX = pt === 2 ? G7_P3_RETURN_X : NET_X - 45;
    if (this.g7St === 'fed' && this.m.lastHitter === 'bot' && s.x <= holdX) {
      this.g7HoldBall();
      this.g7St = 'net';
      this.g7At = now;
      this.m.time.delayedCall(450, () => this.g7St === 'net' && this.m.joy.pulse('up'));
    }
    if (this.g7St === 'net') {
      // la pelota quieta; el rival, si aún no llegó a su red, sigue subiendo (corriendo)
      if (this.g7Hold) {
        Object.assign(s, this.g7Hold);
        s.vx = s.vy = s.vz = 0;
      }
      if (this.m.tweens.isTweening(this.m.bot)) {
        this.gs.g4Unfreeze();
        this.m.botRun = { on: true, dirX: Math.sign(LAT_C - this.m.bot.y) || 1 };
      } else this.m.bot.ch.freezePose();
      // (27-11-2026, usuario) 2 condiciones: en la red Y junto a la pelota (el que responde llega a ella)
      if (pl.x < NET_X - G7_NET_GAP - 12 || this.m.reachDist(pl, s) > HIT_RANGE) return G7_TEXT.net;
      // ya en la red: sigue la pelota y empieza el DUELO
      this.g7Release();
      this.m.tweens.killTweensOf(this.m.bot);
      this.m.bot.x = NET_X + G7_NET_GAP;
      this.m.bot.y = LAT_C;
      this.g7St = 'duel';
      this.g7DuelPh = 'none';
      this.m.duelStart('player');
      return '';
    }
    if (this.g7St === 'duel' && !this.m.duel) {
      // terminó el duelo: P2 tu GLOBO DISPARADO (punto); P3 el SUYO hacia ti
      this.g7St = pt === 1 ? 'end2' : 'duel3';
    }
    // (27-11-2026, usuario) la pausa del DEFENSIVO, con su globo ya bajando cerca del suelo (antes muy alto)
    if (this.g7St === 'duel3' && this.m.lastHitter === 'bot' && s.x < NET_X - 60 && s.vz < 0 && (s.z < G7_DEF_Z || this.m.bounces > 0)) {
      // su globo, en el aire en tu lado: pausa y USA EL DEFENSIVO
      this.g7HoldBall();
      this.g7Pin = { x: pl.x, y: pl.y };
      this.g7St = 'dwait';
      this.g7At = now;
      this.m.dashBtn.reduceCooldown(999);
      this.g7Clock0(G7_CLOCK_MS);
    }
    if (this.g7St === 'dwait') {
      this.g7Freeze();
      pl.ch.freezePose();
      if (now - this.g7At >= G7_CLOCK_MS && this.g7Clock) {
        this.g7Clock.destroy();
        this.g7Clock = undefined;
      }
      if (now - this.g7At >= G7_CLOCK_MS + L2_DEF_AUTO_MS) {
        this.g7Pin = null;
        this.g7Dash(); // 15 s: sale solo
      }
      return SP_TEXT.defensive;
    }
    if (this.g7St === 'dash') {
      this.g7Pin = null;
      if (this.g7Hold) {
        Object.assign(s, this.g7Hold);
        s.vx = s.vy = s.vz = 0;
      }
    }
    return '';
  }

  /** nivel 7, P2: fase de las pausas guiadas del duelo */
  g7DuelPh: 'none' | 'explain' | 'rounds' | 'won' | 'pick' | 'go' = 'none';

  private g7PauseAt = 0;

  private g7DuelMsg?: Phaser.GameObjects.Text;

  private g7DuelMsg2?: Phaser.GameObjects.Text;

  /** oscuro de pantalla completa de la explicación del duelo */
  private g7DuelDim?: Phaser.GameObjects.Rectangle;

  private g7DuelText(text: string, y: number, size: number) {
    const W = this.m.scale.width;
    return this.m.add.text(W / 2, this.m.scale.height * y, text, { ...textStyle(size, '#ffd23f'), stroke: '#2a1600', strokeThickness: 8, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(7700);
  }

  /**
   * (27-11-2026, usuario) Pausas del DUELO guiado (P2), en tiempo real: el reloj del duelo (t0 / tR0) no avanza mientras dura cada una.
   * true = este fotograma no sigue el duelo.
   */
  g7DuelTick(now: number, d: DuelState, dt: number): boolean {
    if (this.g7Point() !== 1) return false;
    if (this.g7DuelPh === 'none' && d.stage === 'rounds') {
      // (27-11-2026, usuario) ANTES del primer aro: pantalla oscura y la explicación (GANA EL MEJOR DE 3 RONDAS en amarillo y lo demás en
      // blanco), con el reloj, bajo el jugador; 4 s para que la lea
      this.g7DuelPh = 'explain';
      this.g7PauseAt = now;
      this.g7DuelDim?.destroy();
      // (27-11-2026, usuario) el marcador de 3 pelotas también se ve sobre el oscuro (y un poco más grande)
      this.g7DuelDim = this.m.add.rectangle(0, 0, this.m.scale.width, this.m.scale.height, 0x02060f, 0.92).setOrigin(0).setScrollFactor(0).setDepth(7590);
      d.score.focus(1.35, 24);
      this.g7DuelMsg?.destroy();
      this.g7DuelMsg = this.g7DuelText(G7_TEXT.best3, G7_EXPLAIN_Y - 0.07, 46);
      this.g7DuelMsg2?.destroy();
      this.g7DuelMsg2 = this.g7DuelText(G7_TEXT.explain, G7_EXPLAIN_Y + 0.02, 32).setColor('#ffffff');
      this.g7Clock?.destroy();
      this.g7Clock = this.m.guideClock(G7_EXPLAIN_MS, this.m.scale.height * (G7_EXPLAIN_Y + 0.02) + 120).setDepth(7710);
    }
    if (this.g7DuelPh === 'explain') {
      d.t0 += dt;
      d.tR0 += dt;
      if (now - this.g7PauseAt < G7_EXPLAIN_MS) {
        this.m.player.ch.freezePose();
        this.m.bot.ch.freezePose();
        return true;
      }
      for (const sp of [...spritesIn(this.m.player.ch), ...spritesIn(this.m.bot.ch)]) if (sp.anims.isPaused) sp.anims.resume();
      this.g7DuelMsg?.destroy();
      this.g7DuelMsg = undefined;
      this.g7DuelMsg2?.destroy();
      this.g7DuelMsg2 = undefined;
      this.g7DuelDim?.destroy();
      this.g7DuelDim = undefined;
      d.score.focus(1, 0);
      this.g7Clock?.destroy();
      this.g7Clock = undefined;
      this.g7DuelPh = 'rounds'; // las 3 rondas siguen
      return true;
    }
    if (d.stage === 'aim' && d.winner === 'player' && (this.g7DuelPh === 'rounds' || this.g7DuelPh === 'none')) {
      // ganaste: el marcador de las 3 pelotas se acerca y ¡GANASTE EL DUELO EN LA RED!
      this.g7DuelPh = 'won';
      this.g7PauseAt = now;
      // (27-11-2026, usuario) todo OSCURO: solo el marcador (al medio, más grande, sus pelotas girando) y ¡GANASTE EL DUELO EN LA RED! debajo
      this.g7DuelDim?.destroy();
      this.g7DuelDim = this.m.add.rectangle(0, 0, this.m.scale.width, this.m.scale.height, 0x02060f, 0.92).setOrigin(0).setScrollFactor(0).setDepth(7590);
      d.score.focus(G7_SCORE_K, this.m.scale.height * G7_SCORE_Y - DUEL_SCORE_Y);
      d.score.spin(true);
      d.score.glow('player'); // (27-11-2026, usuario) tus pelotas azules brillan
      this.g7DuelMsg?.destroy();
      this.g7DuelMsg = this.g7DuelText(G7_TEXT.won, G7_SCORE_Y + 0.11, 42);
    }
    if (this.g7DuelPh === 'won') {
      d.t0 += dt;
      d.aimAt = now;
      if (now - this.g7PauseAt < G7_WON_MS) return true;
      d.score.focus(1, 0);
      d.score.spin(false);
      d.score.glow(null);
      this.g7DuelDim?.destroy();
      this.g7DuelDim = undefined;
      this.g7DuelMsg?.destroy();
      this.g7DuelMsg = this.g7DuelText(G7_TEXT.aim, G7_EXPLAIN_Y, 36); // (27-11-2026, usuario) bajo el jugador: no tapa las zonas donde apuntas
      this.g7DuelPh = 'pick';
      this.g7PauseAt = now;
    }
    if (this.g7DuelPh === 'pick') {
      // elige el lado con el joystick (sigue la pose del duelo); al elegir, golpea
      d.t0 += dt;
      d.aimAt = now;
      if (Math.floor((now - this.g7PauseAt) / 1100) !== Math.floor((now - this.g7PauseAt - dt) / 1100)) this.m.joy.pulse(Math.floor((now - this.g7PauseAt) / 1100) % 2 ? 1 : -1);
      if (Math.abs(this.m.inputVector().x) > 0.5) {
        this.g7DuelMsg?.destroy();
        this.g7DuelMsg = undefined;
        this.g7DuelPh = 'go';
        d.aimAt = now - NET_DUEL.aimMs + 350; // un instante con el lado elegido y golpea
      }
      return false;
    }
    return false;
  }

  /** punto del nivel 7 que termina antes de tiempo: OTRA VEZ, o sigue (el rival va a tu pelota) */
  g7Retry() {
    const pt = this.g7Point();
    if (pt === null || this.g7St === 'pfin' || this.g7St === 'end2') return false;
    if (this.g7St === 'fly') {
      this.gs.spLate = true;
      return true;
    }
    if (this.g7St === 'dash' || this.g7St === 'duel' || this.g7St === 'blob' || this.g7St === 'bsm') return true;
    this.m.state.setPhase('pointover', 'L7.g7Retry');
    this.m.state.setFaults(0, 'L7.g7Retry');
    const h0 = this.m.headPos(this.m.player);
    this.m.popText(h0.x, h0.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 34);
    this.m.time.delayedCall(1300, () => this.m.startPoint(false));
    return true;
  }

}
