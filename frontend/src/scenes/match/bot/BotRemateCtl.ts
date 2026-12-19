/**
 * TEMA: el remate (SMASH del globo) del rival bot: si puede rematar (canBotStartRemate, canBotUseNormalSmash, rollBotRemate),
 * cómo se acomoda (botRemateSteer, botSuperSmashSpot, botRemateContactZ), el remate en sí (startBotRemate, tickBotRemate,
 * strikeRivalRemate, botRemateHit, hitBotSmash, botNormalSmash, endBotRemate) y el oscurecido del SMASH del rival (rivalSmashDim).
 * Movido tal cual desde MatchScene.ts.
 * NO HACE: tu remate (startRemate / tickRemate siguen en la escena: rally), el remate del rival online (netRemoteRemate, red), el resto del bot
 * (BotDriver.ts).
 * ESTADO PROPIO (private): smashDim. Siguen en la escena: botRemate, botRemateRoll, botRemateGame.
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): botRemateRoll.
 * ESCRIBE COMPARTIDO: m.bot durante el remate, la pelota al rematar, m.botRemate, m.botRemateRoll, m.shot; la cámara del remate.
 * LEE: m.ball, m.lob, m.player, m.phase, m.net.
 * ETAPA del cuadro: rival y dibujo (tickBotRemate). CICLO: por remate (endBotRemate).
 * CASOS: usuario — · rival bot ✔ · rival online — (netRemoteRemate en la escena).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, HIT_MAX_Z, NET_X, GRAVITY, SHOT_SPEED } from '../../../config';
import { type BallState, aimShot } from '../../../objects/Ball';
import { BotBrain } from '../../../ai/BotBrain';
import { BOT_PRODUCTION } from '../../../ai/botProduction';
import { project } from '../../../view/projection';
import { REMATE, predictAtHeight } from '../../../logic/LobSmash';
import { superSmashFx } from '../../../fx/LobMarker';
import { ZONE } from '../../../logic/Zone';
import * as defFx from '../../../fx/defensiveFx';
import { zoneStatPercent } from '../../../domain/zoneProgress';
import { BOT_REMATE_JUMP, BOT_REMATE_HEIGHT_GAIN, LAT_C, B_X, rand, clamp, REMATE_FALL_S } from '../constants';
import { type Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class BotRemateCtl {
  constructor(private readonly m: MatchScene) {}
  private _botRemateRoll: boolean | null = null;
  /** si el BOT intenta rematar el globo en curso (se decide una vez por globo; null = aún no) */
  get botRemateRoll() { return this._botRemateRoll; }
  setBotRemateRoll(v: typeof this._botRemateRoll) { this._botRemateRoll = v; }

  /** REMATE del rival: viñeta oscura suave en los bordes de la pantalla mientras salta (intimida). */
  private smashDim: Phaser.GameObjects.Image | null = null;
  canBotStartRemate(s: BallState) {
    if (this.m.net2Ctl.botRemote) return false; // (19-12-2026) 2v2 online: el rival humano remata desde su teléfono
    const st = this.m.lob.state;
    if (!st.active || st.receiver !== 'bot') {
      this._botRemateRoll = null;
      return false;
    }
    const bt = this.m.bot;
    if (s.vz >= 0) return false;
    if (bt.stun > 0 || bt.vanished || bt.racket || bt.remateLanding) return false;
    if (this.m.lobTaken(bt)) return false; // 2v2: su compañero llegó antes al círculo
    const spot = this.botSuperSmashSpot(s);
    return !!spot && spot.t <= 0.3 && Math.hypot(bt.x - spot.x, bt.y - spot.y) <= 6;
  }

  canBotUseNormalSmash(s: BallState) {
    return this.botRemateRoll === true && this.m.lob.state.receiver === 'bot' && this.m.ball.shotKind === 'lob' &&
      !this.m.ball.power && s.vz < 0 && s.z <= HIT_MAX_Z;
  }

  botNormalSmash() {
    this.hitBotSmash({ col: this.m.player.y > LAT_C ? -1 : 1, row: 'deep' }, 'early', false);
  }

  /**
   * ¿El BOT intenta el REMATE de este globo? Solo desde el SEGUNDO juego del partido, como mucho
   * UNO por juego y no siempre (50 % … 80 % según su nivel), para que no lo haga a cada rato.
   */
  rollBotRemate() {
    // desde el PRIMER juego y más seguido (antes desde el 2.º, 50-80 %)
    if (this.m.botProd) return !this.m.net && Math.random() < BOT_PRODUCTION.remateChance; // BOT PRODUCCIÓN: en cada globo, sin límite por juego
    return !this.m.net && this.m.botRemateGame !== this.m.score.gameIndex && Math.random() < 0.75 + 0.2 * this.m.ai.d;
  }

  /**
   * Si decidió rematar el globo que le llega, el BOT se coloca bajo el punto de contacto en vez de a donde lo mandaría el
   * cerebro; ahí canBotStartRemate lo hace saltar solo, como al jugador. Devuelve el movimiento que reemplaza al del cerebro.
   */
  botRemateSteer(dt: number): ReturnType<BotBrain['tick']> | null {
    const st = this.m.lob.state;
    if (this.m.net || this.m.botRemate || this.m.tutLowLevel() || !st.active || st.receiver !== 'bot' || !st.inCourt || this.m.phase !== 'rally') return null;
    if (this.botRemateRoll === null) this._botRemateRoll = this.rollBotRemate();
    if (!this.botRemateRoll) return null;
    const bt = this.m.bot;
    if (bt.stun > 0 || bt.vanished || bt.racket || bt.remateLanding) return null;
    const spot = this.botSuperSmashSpot(this.m.ball.s) ?? st;
    const tx = clamp(spot.x, B_X[0], B_X[1]);
    const ty = clamp(spot.y, Y_MIN, Y_MAX);
    const dx = tx - bt.x;
    const dy = ty - bt.y;
    const d = Math.hypot(dx, dy);
    if (d < 6) return { moving: false, dirX: 0, sprint: null, readyToToss: false };
    const step = Math.min(d, this.m.ai.speed * 1.15 * dt);
    bt.x += (dx / d) * step;
    bt.y += (dy / d) * step;
    return { moving: true, dirX: Math.sign(dy) || 1, sprint: null, readyToToss: false };
  }

  /** El BOT salta con la raqueta arriba y el partido va en cámara lenta mientras "piensa" a dónde rematar. */
  botRemateContactZ(s: BallState) {
    const apex = s.z + s.vz * s.vz / (2 * (s.g ?? GRAVITY));
    return REMATE.contactZ + clamp(apex - REMATE.startZ, 0, BOT_REMATE_HEIGHT_GAIN);
  }

  /** El círculo dorado y el bot usan el mismo punto de contacto. Si se acaba el tiempo, queda el círculo del bote. */
  botSuperSmashSpot(s: BallState) {
    const st = this.m.lob.state;
    if (!st.active || st.receiver !== 'bot' || !st.inCourt || this.m.net || this.m.ball.power || this.m.tutLowLevel()) return null;
    if (this.botRemateRoll === null) this._botRemateRoll = this.rollBotRemate();
    if (!this.botRemateRoll) return null;
    const hit = predictAtHeight(s, this.botRemateContactZ(s));
    if (!hit || hit.t < REMATE.botLead || hit.x < B_X[0] || hit.x > B_X[1] || hit.y < Y_MIN || hit.y > Y_MAX) return null;
    // x, y = el CENTRO del círculo (donde se para y salta, como tú); cx, cy = el punto donde
    // golpeará la pelota, adonde se desliza mientras sube (como tu personaje en tickRemate)
    const center = { x: clamp(st.x, B_X[0], B_X[1]), y: clamp(st.y, Y_MIN, Y_MAX) };
    // Nivel 9, P1: el círculo de caída está en la T del jugador, pero el rival
    // debe colocarse en la T equivalente de su propio lado. El tiempo de
    // contacto sigue viniendo de la trayectoria real; así no avanza hacia la red
    // ni se intenta parar dentro del círculo del campo contrario.
    // el globo cae en la T del rival (g9cRivalT) y el rival se para
    // EN ese círculo (antes iba a una T espejada de la tuya y a un costado, fuera del círculo)
    const guidedSpot = this.m.tut.botSmashSpot(); // nivel 9, P1: en la T del rival
    if (guidedSpot) return { ...hit, x: guidedSpot.x, y: guidedSpot.y, cx: guidedSpot.x, cy: guidedSpot.y };
    return { t: hit.t, x: center.x, y: center.y, cx: hit.x, cy: hit.y };
  }

  startBotRemate() {
    const s = this.m.ball.s;
    const spot = this.botSuperSmashSpot(s);
    if (!spot) return;
    const contactZ = this.botRemateContactZ(s);
    const T = spot.t / REMATE.contactAt;
    // cuándo golpea (fracción del cierre del aro): más nivel = más SMASH! (justo al cerrarse)
    const d = this.m.ai.d;
    const roll = Math.random();
    const hitAt = roll < 0.25 + 0.5 * d ? 1 : roll < 0.6 + 0.3 * d ? rand(0.78, 0.88) : rand(1.12, 1.25);
    // a dónde: lejos de ti (lado contrario) y casi siempre al fondo
    const col: -1 | 1 = this.m.player.y > LAT_C ? -1 : 1;
    const row: 'short' | 'deep' = Math.random() < 0.7 ? 'deep' : 'short';
    this.m.botRemate = { t: 0, T, contactZ, x0: spot.x, y0: spot.y, cx: spot.cx, cy: spot.cy, hitAt: this.m.tut.botRemateLate() ? 1 : hitAt, col, row, pose: 0 };
    this.m.diag?.log('remate-start', { who: 'bot', T: Math.round(T * 1000), hitAt: this.m.botRemate.hitAt }); // LOG
    this.m.botRemateGame = this.m.score.gameIndex; // uno por juego
    this.m.setSlowMo(T / REMATE.realS);
    this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.m.setSlowMo(1));
    this.m.remateCtl.stunRescueStart(T, spot.cx);
    const bot = this.m.bot;
    bot.x = spot.x;
    bot.y = spot.y;
    bot.snapVis = undefined;
    if (!bot.ch.rematePose(0)) bot.ch.remateHold();
    // sin texto "REMATE" sobre el rival (solo cuenta el SMASH!); los bordes se oscurecen para intimidar
    this.rivalSmashDim(true);
  }
  rivalSmashDim(on: boolean) {
    if (on && !this.m.textures.exists('fx-vignette')) {
      const S = 256;
      const tex = this.m.textures.createCanvas('fx-vignette', S, S);
      if (tex) {
        const ctx = tex.getContext();
        const g = ctx.createRadialGradient(S / 2, S / 2, S * 0.22, S / 2, S / 2, S * 0.62);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.55, 'rgba(0,0,0,0.35)');
        g.addColorStop(1, 'rgba(0,0,0,1)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, S, S);
        tex.refresh();
      }
    }
    if (on && !this.smashDim && this.m.textures.exists('fx-vignette')) {
      const W = this.m.scale.width;
      const H = this.m.scale.height;
      this.smashDim = this.m.add.image(W / 2, H / 2, 'fx-vignette').setScrollFactor(0).setDisplaySize(W * 1.25, H * 1.25).setDepth(3450).setAlpha(0);
    }
    const v = this.smashDim;
    if (!v) return;
    this.m.tweens.killTweensOf(v);
    // la cámara lenta del remate frena los tweens: la duración se compensa para que tarde lo mismo en tiempo real
    const k = Math.max(0.05, this.m.tweens.timeScale);
    this.m.tweens.add({ targets: v, alpha: on ? 0.55 : 0, duration: (on ? 220 : 350) * (on ? k : 1), ease: 'Sine.easeOut' });
  }

  tickBotRemate(dt: number) {
    const r = this.m.botRemate;
    if (!r) return;
    r.t += dt;
    const bt = this.m.bot;
    const top = BOT_REMATE_JUMP - (REMATE.contactZ + BOT_REMATE_HEIGHT_GAIN - r.contactZ);
    const p = r.t / r.T;
    const takeoffFrame = 3; // cuadro 4 de la hoja del rival
    const { q, pose } = this.m.remateCtl.remateRise(p, takeoffFrame);
    if (r.pose !== pose) {
      r.pose = pose;
      bt.ch.rematePose(pose);
      if (pose === takeoffFrame) defFx.superSmashTakeoff(this.m, bt.x, bt.y, bt.ch);
    }
    bt.lift = top * Math.sin((q * Math.PI) / 2);
    // salta desde el centro del círculo y se desliza bajo el punto del golpe mientras sube (como tu personaje)
    const kSlide = 1 - Math.pow(1 - q, 2);
    bt.x = clamp(r.x0 + (r.cx - r.x0) * kSlide, B_X[0], B_X[1]);
    bt.y = clamp(r.y0 + (r.cy - r.y0) * kSlide, Y_MIN, Y_MAX);
    if (p >= r.hitAt) this.botRemateHit();
  }

  /** Sigue el golpe a la altura alcanzada, baja en el cuadro 7 y suelta el 8 en el suelo. */
  strikeRivalRemate(a: Actor) {
    if (a.remateLanding) return 0;
    const landing: NonNullable<Actor['remateLanding']> = {};
    a.remateLanding = landing;
    const fall = (delay = 0) => this.m.tweens.add({
      targets: a, lift: 0, delay, duration: REMATE_FALL_S * 1000, ease: 'Quad.easeIn',
      onComplete: () => {
        if (a.remateLanding !== landing) return;
        a.remateLanding = undefined;
        a.ch.releaseFollowThrough();
        if (landing.onLanded) this.m.time.delayedCall(100, landing.onLanded);
      },
    });
    const fxDelay = a.ch.remateStrike(() => fall());
    if (fxDelay !== undefined) return fxDelay;
    const fallback = a.ch.swing(true, true, true);
    fall(fallback);
    return fallback;
  }

  /** Golpe del remate del BOT al cuadro elegido de tu campo: SMASH! si fue justo al cierre (más fuerte). */
  botRemateHit() {
    const r = this.m.botRemate;
    if (!r) return;
    this.endBotRemate(true);
    const grade: 'perfect' | 'early' | 'late' = r.hitAt === 1 ? 'perfect' : r.hitAt < 1 ? 'early' : 'late';
    this.hitBotSmash(r, grade, true);
  }

  hitBotSmash(aim: { col: -1 | 1; row: 'short' | 'deep' }, grade: keyof typeof REMATE.speed, jumped: boolean) {
    const s = this.m.ball.s;
    this.m.diag?.log('remate-hit', { who: 'bot', grade, ball: `${Math.round(this.m.ball.s.x)},${Math.round(this.m.ball.s.y)},${Math.round(this.m.ball.s.z)}` }); // LOG: SUPER SMASH del bot (2v2 / sin red)
    // cuadros de tu campo: los de saque junto a la red y los del fondo (espejo de remateTarget)
    const sl = (NET_X - COURT.left) * 0.538;
    let tx = aim.row === 'short' ? NET_X - sl / 2 : NET_X - sl - (NET_X - sl - COURT.left) / 2;
    let ty = aim.col < 0 ? (COURT.top + LAT_C) / 2 : (LAT_C + COURT.bottom) / 2;
    const guidedAim = this.m.tut.botSmashAim();
    if (guidedAim) ({ x: tx, y: ty } = guidedAim); // nivel 9, P1: lejos de ti, de lado
    const fxDelay = jumped ? this.strikeRivalRemate(this.m.bot) : this.m.bot.ch.swing(false, true);
    s.z = Math.max(s.z, 22);
    let speed = SHOT_SPEED * REMATE.speed[grade];
    if (this.m.zone.active('bot')) speed *= ZONE.shotMult * this.m.zoneCtl.zoneStatMultiplier('bot', 'strength');
    if (this.m.zone.active('player')) speed *= 1 - zoneStatPercent(this.m.zoneCtl.zoneLevels.player.resistance);
    aimShot(s, tx, ty, speed, REMATE.margin);
    this.m.ball.setPower(false);
    this.m.ball.setKind('normal', true);
    this.m.lastHitter = 'bot';
    this.m.comboCtl.comboCharge(this.m.bot, 'normal');
    this.m.state.setBounces(0, 'hitBotSmash');
    this.m.ai.onBotHit();
    this.m.hitFxCtl.hitFxAt(fxDelay, s.x, s.y, s.z, false, 1, false, undefined, 'ball-saque-2'); // REMATE del bot
    if (!jumped) {
      this.m.smashImpact.simpleSmashText(this.m.bot, fxDelay);
      return;
    }
    const p = project(s.x, s.y, s.z);
    const [ix, iy, iz] = [s.x, s.y, s.z];
    this.m.time.delayedCall(fxDelay, () => {
      this.m.cameras.main.shake(grade === 'perfect' ? 240 : 150, grade === 'perfect' ? 0.017 : 0.01);
      // la misma onda expansiva y destello que el tuyo y el del rival online
      for (const [d, col] of [[0, 0xffffff], [90, 0xffd23f]] as const) {
        const ring = this.m.add.ellipse(p.sx, p.sy, 40 * p.s, 26 * p.s).setStrokeStyle(7 * p.s, col, 0.95).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        this.m.tweens.add({ targets: ring, scale: 7, alpha: { from: 0.95, to: 0 }, duration: 480, delay: d, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
      }
      const flash = this.m.add.circle(p.sx, p.sy, 34 * p.s, 0xffffff, 0.85).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD);
      this.m.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 220, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
      if (grade === 'perfect') {
        superSmashFx(this.m, p.sx, p.sy);
        this.m.ball.setImpactTrail(1, 0xffd23f);
      } else {
        this.m.ball.setImpactTrail(0.9, 0xffffff);
        this.m.hitFxCtl.simpleSmashImpact(ix, iy, iz, false); // remate flojo: impacto contra la pelota
      }
    });
    if (grade === 'perfect') {
      this.m.botDriver.showBotSuperSmash();
    } else this.m.smashImpact.simpleSmashText(this.m.bot, 0); // smash simple del rival
  }

  endBotRemate(striking = false) {
    const r = this.m.botRemate;
    if (!r) return;
    this.m.botRemate = null;
    if (!striking) this.m.bot.ch.releaseRemate();
    if (r.label?.active) {
      this.m.tweens.killTweensOf(r.label);
      r.label.destroy();
    }
    this.m.setSlowMo(1);
    this.rivalSmashDim(false);
  }
}
