/**
 * TEMA: NIVEL 6 del tutorial (guiado): P1 = punto libre (DEFENSIVO o ESPECIAL), P2 = tu ULTI (el rival queda aturdido y sin raqueta, zoom,
 *       su raqueta en el suelo y tu SMASH), P3 = la ULTI del rival (te quita la raqueta: vas a buscarla). Movido tal cual desde
 *       MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1). Nombres de antes (g6…).
 * NO HACE: el SMASH del círculo (levels/SmashFlow.ts, compartido con el nivel 5), el oscurecido / textos de la guía (MatchScene: tickGuide /
 *          tickGuideDim) ni la cámara (MatchScene.stageCamera lee g6CamK / g6Zoom por reenvío).
 * ESTADO PROPIO (private): los campos que solo usa el nivel (g6Pin, g6At, g6Clock, g6Used, g6Returned, g6Desc, g6Aimed, g6BotStun, g6Vel,
 *      g6Released…). Públicos (la escena los usa por reenvío): g6St, g6Hold, g6AlertQ (también lo usa el nivel 7), g6UiHidden, g6CamK.
 * ESCRIBE COMPARTIDO: sf.* (SmashFlow), m.tutDirector.gs.spLate (puntos guiados y niveles 4-8), y la pelota / el bot / la cámara / los botones por los
 *      métodos de la escena, como antes.
 * LEE: m.ball, m.bot, m.player, m.phase, m.lastHitter, m.score, m.inferno, m.smashBtn, m.dashBtn…; m.g4Unfreeze() (sigue en la escena).
 * ETAPA del cuadro: 'tutorial' (MatchScene.tickGuide -> tickG6). CICLO: g6Reset() en cada punto (resetPointTutorial).
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve, su ULTI) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector (match/tutorial/TutorialDirector.ts), que tiene este nivel en `l6`.
 */
import type { MatchScene } from '../../../MatchScene';
import type { GuideShared } from './GuideShared';
import type { SmashFlow } from './SmashFlow';
import Phaser from 'phaser';
import { COURT, HIT_MAX_Z, HIT_RANGE, NET_X, GRAVITY, SERVE, SHOT_SPEED } from '../../../../config';
import { aimShot } from '../../../../objects/Ball';
import { textStyle } from '../../../../ui/theme';
import { project } from '../../../../view/projection';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { INFERNO } from '../../../../logic/InfernoDrive';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { LAT_C, P_X, B_X, rand, clamp, SP_TEXT, G6_TEXT, G6_STUN_Y, G6_STUN_MS, G6_IMPACT_MS, G6_RACKET_MS, G6_INFO_Y, G6_RACKET_Y, G6_BALL_EARLY_MS, G6_IMPACT_Z, G6_SLOW, G6_STARS_K, G6_CLOCK_MS, L2_DEF_AUTO_MS } from '../../constants';
import type { Who } from '../../types';
import { HALF_W, Y_MIN, Y_MAX } from '../../lane';

export class L6 {
  // (paso 6) el SMASH guiado compartido con el nivel 5 (levels/SmashFlow.ts)
  constructor(private readonly m: MatchScene, private readonly sf: SmashFlow, private readonly gs: GuideShared) {}

  // ---------------------------------------------------------------- NIVEL 6 GUIADO (27-11-2026, usuario)
  /**
   * El partido empieza 2-2 (tu ULTI ya con 2 de 3 cargas). P1 = GANA 1 PUNTO usando DEFENSIVO o ESPECIAL (si no, se repite): cuenta (3-2) y la
   * ULTI queda lista. P2 = sacas; el rival devuelve a tu T y la pelota se para: vas a ella, reloj con ULTI DISPONIBLE / PRIMERO DEBES JUNTAR
   * 3 PUNTOS y luego USA LA ULTI: va al rival, que pierde la raqueta y no responde. P3 = saca el rival, lo respondes y te lanza SU ULTI (quieto:
   * ves cómo se siente). P2 y P3 se juegan pero NO suman (con el 2-2 el partido se acabaría). P4 = GANA 1 PUNTO.
   */
  g6St: 'free' | 'serve' | 'fly' | 'fed' | 'approach' | 'uwait' | 'ucine' | 'ufly' | 'stunp' | 'smash' | 'ret' | 'bfly' | 'bulti' | 'taken' | 'rpause' | 'rget' | 'bret' | 'bfed' | 'papp' | 'pfin' | 'done' = 'free';

  g6Hold: { x: number; y: number; z: number } | null = null;

  private g6Pin: { x: number; y: number } | null = null;

  private g6At = 0;

  private g6Clock?: Phaser.GameObjects.Container;

  /** P1: usaste DEFENSIVO o ESPECIAL en este punto */
  private g6Used = false;

  /** avisos de misión retrasados (P2: no saltan en el zoom); salen al empezar el punto siguiente */
  g6AlertQ: (() => void)[] = [];

  /** P2: el zoom al rival aturdido (pausa de 3 s) */
  g6Zoom() {
    return this.g6Point() === 1 && (this.g6St === 'ufly' || this.g6St === 'stunp'); // (27-11-2026, usuario) el zoom empieza antes del impacto
  }

  /** (paso 7, B) por el árbitro ('guide:l6'): sin guardar si estaba oculta (antes g6UiHidden) */
  private g6HideUi(hide: boolean) {
    if (this.m.ui.has('guide:l6') === hide) return;
    this.m.duelHideButtons(hide); // RENDIRSE, EMOTES y AUTO
    if (hide) this.m.ui.set('guide:l6', { joystick: false, dash: false, smash: false });
    else this.m.ui.release('guide:l6');
  }

  /** P1: el rival ya respondió tu saque */
  private g6Returned = false;

  /** P1: el punto se perdió por DESCONCENTRACIÓN (cuenta y el tutorial sigue) */
  private g6Desc = false;

  /** P1: el guion lleva al rival a tu saque (hasta que lo responde) */
  private g6P1Steer() {
    return this.g6Point() === 0 && this.m.server === 'player' && !this.g6Returned && (this.m.phase === 'rally' || this.m.phase === 'toss');
  }

  /** P3: la ULTI del rival ya salió y va hacia ti */
  private g6Aimed = false;

  /** zoom de la cámara al rival aturdido (0..1) */
  g6CamK = 0;

  /** aturdido del rival guardado en la pausa (no se le pasa mientras dura) */
  private g6BotStun = 0;

  private g6Vel: { vx: number; vy: number; vz: number } | null = null;

  /** la pelota ya se soltó en la pausa del aturdido (no se vuelve a parar) */
  private g6Released = false;

  g6Point(): 0 | 1 | 2 | null {
    if (this.m.guide !== 'l6' || this.m.score.played > 2) return null;
    return this.m.score.played as 0 | 1 | 2;
  }

  /** P2: se juega pero no suma al marcador (con el 3-2 terminaría el partido). (27-11-2026, usuario) el P3 (la ULTI del rival) sí suma: 3-3 */
  g6Practice() {
    // (27-11-2026, usuario) desde 0-0 todos los puntos guiados suman (P1, P2 y P3: 3-0) y el P4 cierra 4-0
    return false;
  }

  /** P1: marca que usaste una habilidad (DEFENSIVO o ESPECIAL) */
  g6Mark(ok: boolean) {
    if (ok && this.g6Point() === 0) this.g6Used = true;
    return ok;
  }

  /** P2: la ULTI solo se puede pulsar en su pausa y tras el reloj */
  g6UltiGate() {
    const pt = this.g6Point();
    if (pt === null || pt === 0) return true;
    return pt === 1 && this.g6St === 'uwait' && this.m.time.now - this.g6At >= G6_CLOCK_MS;
  }

  g6Reset() {
    if (this.g6St === 'stunp') {
      this.m.setSlowMo(1); // (27-11-2026) la cámara lenta del aturdido no pasa al punto siguiente
      for (const sp of spritesIn(this.m.bot.ch)) if (sp.anims) sp.anims.timeScale = 1;
      this.m.ball.sprite.setAlpha(1);
      this.m.ball.shadow.setAlpha(1);
    }
    const pt = this.g6Point();
    this.g6St = pt === 0 ? 'free' : pt === 1 ? 'serve' : pt === 2 ? 'ret' : 'done';
    this.g6At = this.m.time.now;
    this.g6Hold = null;
    this.g6Pin = null;
    this.g6Used = false;
    this.g6Returned = false;
    this.g6Desc = false;
    this.g6Aimed = false;
    this.sf.g6Smash = false;
    this.g6Vel = null;
    this.g6Released = false;
    this.g6HideUi(false);
    // (27-11-2026) los botones que se ocultaron sin raqueta (P3) vuelven (paso 7, B: se suelta el pedido; vuelven si nadie más los oculta)
    this.m.ui.release('guide:l6racket');
    const q = this.g6AlertQ;
    this.g6AlertQ = [];
    q.forEach((f, i) => this.m.time.delayedCall(400 + i * 700, () => this.m.sys.isActive() && f()));
    this.g6Clock?.destroy();
    this.g6Clock = undefined;
  }

  /** estados en los que al rival lo mueve el guion (no su cerebro) */
  g6BotScripted() {
    if (this.sf.g6Smash && this.m.phase !== 'rally') return false; // (27-11-2026, usuario) P2 terminado: va a buscar su raqueta
    if (this.g6P1Steer() && this.m.lastHitter === 'player') return true; // P1: va a tu saque
    const pt = this.g6Point();
    return pt !== null && pt !== 0 && ['serve', 'fly', 'fed', 'approach', 'uwait', 'ucine', 'ufly', 'stunp', 'smash', 'ret', 'bfly', 'bulti', 'taken', 'rpause', 'rget', 'bret', 'bfed', 'papp', 'pfin'].includes(this.g6St);
  }

  g6BlockHits(): boolean {
    const pt = this.g6Point();
    if (pt === 0 && this.g6P1Steer() && this.m.lastHitter === 'player') return true; // (27-11-2026) P1: tu saque lo devuelve el guion (junto a la pelota)
    if (pt === null || pt === 0) return false;
    if (this.g6St === 'ret') return this.m.lastHitter === 'player'; // tu RESTO del saque del rival
    if (this.g6St === 'bulti') return !(this.g6Aimed && this.m.lastHitter === 'bot'); // SU ULTI te llega (te aturde y te quita la raqueta)
    if (this.g6St === 'ufly') return false;
    if (this.g6St === 'smash') return false; // el SMASH lo regula g5BlockHits
    return this.g6St !== 'done';
  }

  private g6Freeze() {
    if (!this.g6Hold) return;
    const s = this.m.ball.s;
    Object.assign(s, this.g6Hold);
    s.vx = s.vy = s.vz = 0;
    this.m.bot.ch.freezePose();
  }

  /** P2: lanza tu ULTI con la pelota parada junto a ti (cinemática y golpe; luego va al rival) */
  private g6Fire() {
    const pl = this.m.player;
    const s = this.m.ball.s;
    this.g6Clock?.destroy();
    this.g6Clock = undefined;
    pl.ch.setCharging(false);
    for (const sp of spritesIn(pl.ch)) if (sp.anims?.isPaused) sp.anims.resume();
    if (this.g6Hold) Object.assign(s, this.g6Hold);
    this.g6Hold = null;
    this.g6Pin = null;
    this.g6St = 'ucine';
    if (!this.m.tryInferno()) this.m.startInferno({ x: pl.x, y: pl.y });
  }

  /** aviso LA ULTI TE ATURDE… (se quita al pedir ¡RECOGE TU RAQUETA!) */
  private g6TakenMsg?: Phaser.GameObjects.Text;

  private g6Msg(text: string, y = 0.3, color = '#ffd23f', dim = false) {
    const W = this.m.scale.width;
    const msg = this.m.add.text(W / 2, this.m.scale.height * y, text, { ...textStyle(40, color), stroke: '#2a1600', strokeThickness: 8, align: 'center' }).setOrigin(0.5).setScrollFactor(0).setDepth(6080).setScale(0.4);
    this.m.tweens.add({ targets: msg, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.m.tweens.add({ targets: msg, alpha: 0, delay: 2200, duration: 300, onComplete: () => msg.destroy() });
    if (dim) this.m.tutDirector.dim.guideMsgDim(msg);
    return msg;
  }

  tickG6(): string {
    const pt = this.g6Point();
    if (pt === null) return '';
    const s = this.m.ball.s;
    const pl = this.m.player;
    const now = this.m.time.now;
    if (this.g6Pin) {
      pl.x = this.g6Pin.x;
      pl.y = this.g6Pin.y;
    }
    // ---------------- P1: punto libre (con DEFENSIVO o ESPECIAL)
    if (pt === 0) {
      // (27-11-2026, usuario) DESCONCENTRACIÓN (el peloteo duró demasiado): pierdes el punto y el tutorial sigue (no se repite)
      if (this.m.phase === 'rally' && !this.m.serving && this.m.rallyRemaining === 0 && !this.g6Desc) {
        this.g6Desc = true;
        this.m.pointTo('bot', 'DESCONCENTRACIÓN', '#ff9aa3');
        return '';
      }
      // (27-11-2026, usuario) el rival SIEMPRE alcanza y responde tu saque (antes a veces no llegaba)
      if (this.m.lastHitter === 'bot') this.g6Returned = true;
      if (this.g6P1Steer() && this.m.lastHitter === 'player') {
        const bt = this.m.bot;
        let hit = false;
        if (this.m.serving) this.m.steerBotToBall(); // el saque aún en el aire: va a su sitio
        else {
          // (27-11-2026, usuario) ya botó: SUBE hacia la pelota (va a ella, no a un punto calculado) y golpea solo con la pelota junto a él
          const tx = clamp(s.x + 18, B_X[0], B_X[1]);
          const ty = clamp(s.y + (s.y > bt.y ? -14 : 14), Y_MIN, Y_MAX);
          const dx = tx - bt.x;
          const dy = ty - bt.y;
          const d = Math.hypot(dx, dy);
          const step = Math.min(d, this.m.ai.speed * 1.8 * (this.m.game.loop.delta / 1000));
          if (d > 0.5) {
            bt.x += (dx / d) * step;
            bt.y += (dy / d) * step;
          }
          this.m.botRun = { on: d > 2, dirX: Math.sign(dy) };
          const close = this.m.reachDist(bt, s) <= HIT_RANGE * 0.35 && s.z <= HIT_MAX_Z * 1.2; // (27-11-2026, usuario) más cerca de la pelota al golpear
          // se le pasa (o ya botó 2 veces): se coloca junto a ella y golpea igual
          const late = s.x > bt.x + 8 || this.m.bounces >= 2;
          if (late && !close) {
            bt.x = clamp(s.x + 14, B_X[0], B_X[1]);
            bt.y = clamp(s.y + (s.y > bt.y ? -16 : 16), Y_MIN, Y_MAX);
          }
          hit = close || late;
        }
        if (hit) {
          this.gs.g4Unfreeze();
          // (27-11-2026, usuario) su PRIMER golpe (el resto de tu saque) nunca falla: golpe seguro, alto sobre la red y dentro de tu campo
          this.m.botHitsPoint++; // cuenta para su fallo a propósito del golpe 3 a 5
          this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * rand(0.55, 0.8), ty: LAT_C + rand(-0.5, 0.5) * HALF_W * 0.7, speed: SHOT_SPEED * 0.95, kind: 'normal', margin: 24, intent: 'normal', quality: 1 }, false, 'fire');
          this.gs.spLate = false;
          this.g6Returned = true;
        }
      }
      return this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss') ? G6_TEXT.p1 : '';
    }
    if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) return SP_TEXT.serve;
    if (this.g6St === 'ret') {
      // P3: saca el rival (limpio) y lo respondes
      if (this.m.server === 'bot' && this.m.phase === 'serve' && this.m.serveCtl.state === 'POSITIONING' && now - this.g6At >= 1400) {
        this.m.botPlan.pressAt = Math.max(0, SERVE.tossVz / GRAVITY - this.m.bot.ch.serveContactDelay());
        this.m.beginToss('normal');
      }
      if (this.m.phase === 'rally' && !this.m.serving && this.m.lastHitter === 'player') this.g6St = 'bfly';
      else return SP_TEXT.returnServe;
    }
    if (this.m.phase !== 'rally') return '';
    // ---------------- P2: tu ULTI
    if (pt === 1) {
      if (this.g6St === 'fly' && this.m.lastHitter === 'player' && this.m.steerBotToBall()) {
        this.gs.g4Unfreeze();
        this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * 0.538, ty: LAT_C, speed: SHOT_SPEED, kind: 'normal', margin: 14, intent: 'normal', quality: 1 }, false, 'fire');
        this.m.lastHitter = 'bot';
        this.gs.spLate = false;
        this.g6St = 'fed';
      }
      const tT = NET_X - (NET_X - COURT.left) * 0.538;
      if (this.g6St === 'fed' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && (s.x <= tT - 45 || s.vz <= 0)) {
        this.g6St = 'approach';
        this.g6Hold = { x: s.x, y: s.y, z: s.z };
      }
      if (this.g6St === 'approach') {
        this.g6Freeze();
        // (27-11-2026, usuario) recién con la pelota bien junto a ti (más al centro; antes, viniendo de arriba, quedaba bajo tus pies)
        if (this.m.reachDist(pl, s) > HIT_RANGE * 0.5) return SP_TEXT.lobGo;
        this.g6St = 'uwait';
        this.g6Hold = { x: s.x, y: s.y, z: Math.max(30, s.z) };
        // y te acomoda: la pelota delante de ti, del lado de la raqueta
        const gx = clamp(s.x - 26, P_X[0], P_X[1]);
        const gy = clamp(s.y - 16, Y_MIN, Y_MAX);
        stopMotion(this.m.motion);
        this.m.tweens.killTweensOf(pl);
        this.g6Pin = null;
        this.m.tweens.add({ targets: pl, x: gx, y: gy, duration: 140, ease: 'Quad.easeOut', onComplete: () => { if (this.g6St === 'uwait') this.g6Pin = { x: gx, y: gy }; } });
        this.g6At = now;
        // la ULTI, lista (la cargaste con el punto del P1)
        if (!this.m.inferno.ready) {
          this.m.inferno.charge = INFERNO.pointsToCharge;
          this.m.inferno.phase = 'READY';
        }
        this.m.smashBtn.setMeter(this.m.inferno.charge, INFERNO.pointsToCharge);
        this.m.smashBtn.setInferno(true);
        this.g6Clock?.destroy();
        this.g6Clock = this.m.guideClock(G6_CLOCK_MS, this.m.scale.height * G6_INFO_Y + 110); // (27-11-2026, usuario) más arriba: no tapa al jugador
      }
      if (this.g6St === 'uwait') {
        this.g6Freeze();
        pl.ch.setCharging(true);
        if (now - this.g6At > 300) pl.ch.freezePose();
        const ready = now - this.g6At >= G6_CLOCK_MS;
        if (ready && this.m.inferno.armed) this.g6Fire();
        else if (now - this.g6At >= G6_CLOCK_MS + L2_DEF_AUTO_MS && this.m.armInferno()) this.g6Fire(); // 15 s: sale sola
        else return ready ? G6_TEXT.use : G6_TEXT.info;
        return '';
      }
      if (this.g6St === 'ucine' && this.m.lastHitter === 'player' && (this.m.shot.infernoFlight || this.m.ball.power)) {
        // tu ULTI va DERECHO al rival: lo aturde y pierde la raqueta (no te la puede devolver)
        aimShot(s, Math.min(this.m.bot.x - 70, COURT.right - 90), this.m.bot.y, SHOT_SPEED * 1.5, 10); // (27-11-2026, usuario) bota dentro de la cancha y luego le pega
        this.g6St = 'ufly';
        this.m.tutMission('tUlti');
      }
      // (27-11-2026, usuario) la ULTI no le pegaba (pasaba alta o él se movía): el rival quieto y, al llegarle, lo golpea sí o sí
      if (this.g6St === 'ufly' && this.m.lastHitter === 'player' && (this.m.shot.infernoFlight || this.m.ball.power) && (this.m.reachDist(this.m.bot, s) <= HIT_RANGE * 0.7 || s.x >= this.m.bot.x + 5)) {
        s.z = Math.max(s.z, G6_IMPACT_Z); // (27-11-2026, usuario) el impacto, en el cuerpo (no en los pies)
        this.m.fireImpact();
      }
      if (this.g6St === 'ufly' && this.m.lastHitter === 'bot') {
        // (27-11-2026, usuario) le llegó tu ULTI: aturdido y con la raqueta en el suelo. Todo en pausa 3 s (reloj) y la cámara se acerca a él
        if (this.m.bot.racket) this.m.tutMission('tRacket');
        // (27-11-2026, usuario) CÁMARA LENTA (los 4 s del reloj): se ve el aturdido sin raqueta, la raqueta volando y la pelota subiendo sobre
        // él; la pelota se queda en lo más alto hasta que termina el reloj (tiempo real: performance.now)
        this.g6St = 'stunp';
        this.g6Hold = null;
        this.g6Vel = null;
        this.g6Pin = { x: pl.x, y: pl.y };
        this.g6BotStun = this.m.bot.stun;
        this.g6At = performance.now();
        this.m.setSlowMo(G6_SLOW);
        this.g6Clock?.destroy();
        this.g6Clock = undefined; // (27-11-2026, usuario) primero se ve el IMPACTO (2 s, sin oscuro); luego el texto y el reloj
      }
      if (this.g6St === 'stunp') {
        this.g6HideUi(true);
        // (27-11-2026, usuario) la pelota opaca (lo que importa es el rival aturdido y la raqueta en el suelo)
        this.m.ball.sprite.setAlpha(0.35);
        this.m.ball.shadow.setAlpha(0.15);
        // la pelota sube en cámara lenta y se queda en lo más alto (sin congelar el sprite del rival: se ve su aturdido sin raqueta)
        if (!this.g6Hold && !this.g6Released && s.vz <= 0) {
          this.g6Hold = { x: s.x, y: s.y, z: s.z };
          this.g6Vel = { vx: s.vx, vy: s.vy, vz: s.vz };
        }
        const el0 = performance.now() - this.g6At;
        if (this.g6Hold && el0 >= G6_IMPACT_MS + G6_STUN_MS - G6_BALL_EARLY_MS) {
          // (27-11-2026, usuario) 1 s antes del final la pelota vuelve a andar (cámara lenta): al terminar el zoom ya va en camino
          Object.assign(s, this.g6Hold, this.g6Vel ?? {});
          this.g6Hold = null;
          this.g6Vel = null;
          this.g6Released = true;
        }
        if (this.g6Hold) {
          Object.assign(s, this.g6Hold);
          s.vx = s.vy = s.vz = 0;
        }
        this.m.bot.stun = Math.max(this.m.bot.stun, this.g6BotStun);
        // (27-11-2026, usuario) las estrellas del aturdido (su animación en bucle) aún más lentas en el zoom
        for (const sp of spritesIn(this.m.bot.ch)) if (sp.anims) sp.anims.timeScale = G6_STARS_K;
        pl.ch.freezePose();
        const el = performance.now() - this.g6At;
        if (el < G6_IMPACT_MS) return ''; // el impacto, sin oscuro ni texto
        if (!this.g6Clock) this.g6Clock = this.m.guideClock(G6_STUN_MS * G6_SLOW, this.m.scale.height * G6_STUN_Y + 110); // su tween va en cámara lenta: dura 4 s reales
        if (el < G6_IMPACT_MS + G6_STUN_MS) return G6_TEXT.stun;
        this.m.setSlowMo(1);
        this.m.ball.sprite.setAlpha(1);
        this.m.ball.shadow.setAlpha(1);
        for (const sp of spritesIn(this.m.bot.ch)) if (sp.anims) sp.anims.timeScale = 1;
        // (27-11-2026, usuario) ya no está aturdido: se queda sin raqueta (no la recoge en este punto)
        this.m.bot.stun = 0;
        this.m.bot.ch.endStun();
        // sigue: su globo flojo vuelve a ti y haces el SMASH del círculo (los pasos del nivel 5)
        if (this.g6Hold) Object.assign(s, this.g6Hold, this.g6Vel ?? {});
        this.g6Hold = null;
        this.g6Vel = null;
        this.g6Pin = null;
        this.gs.g4Unfreeze();
        for (const sp of spritesIn(pl.ch)) if (sp.anims?.isPaused) sp.anims.resume();
        this.g6St = 'smash';
        this.g6HideUi(false);
        const r = this.m.bot.racket;
        if (r) {
          // la raqueta vuelve a su profundidad en la cancha (por su pie)
          const rp = project(r.x, r.y);
          r.img.setDepth(rp.sy + 0.5);
          r.mark.setDepth(rp.sy - 0.5);
          r.shadow.setDepth(rp.sy - 0.6);
        }
        this.sf.g6Smash = true;
        this.sf.g5St = 'fed';
        this.sf.g5Hold = null;
        this.sf.g5Vel = null;
        this.sf.g5Pin = null;
        this.sf.g5RemAt = 0;
        this.sf.g5RemBall = null;
      }
      if (this.g6St === 'smash' && this.sf.g5St === 'done' && this.m.lastHitter === 'player' && this.m.phase === 'rally') {
        // (27-11-2026, usuario) tras tu SMASH el rival corre tras la pelota SIN raqueta (no la recoge): se ve que no puede responder
        this.m.steerBotToBall();
        return '';
      }
      if (this.g6St === 'smash' && (this.sf.g5St === 'fed' || (this.sf.g5St === 'go' && !this.m.remateCine))) {
        // (27-11-2026, usuario) ya sin aturdido y SIN raqueta: corre a su sitio para intentar tu SMASH (no va a buscarla)
        const bt = this.m.bot;
        const tx = (B_X[0] + B_X[1]) / 2;
        const ty = this.m.player.y > LAT_C ? LAT_C - 30 : LAT_C + 30;
        const dx = tx - bt.x;
        const dy = ty - bt.y;
        const d = Math.hypot(dx, dy);
        const step = Math.min(d, this.m.ai.speed * (this.m.game.loop.delta / 1000) * this.m.slowMo);
        if (d > 0.5) {
          bt.x += (dx / d) * step;
          bt.y += (dy / d) * step;
        }
        this.m.botRun = { on: d > 2, dirX: Math.sign(dy) };
      }
      if (this.g6St === 'smash') {
        if (this.sf.g5Pin) {
          pl.x = this.sf.g5Pin.x;
          pl.y = this.sf.g5Pin.y;
        }
        return this.sf.g5SmashFlow(-1, G6_TEXT.ring);
      }
      return '';
    }
    // ---------------- P3: la ULTI del rival
    if (this.g6St === 'bfly' && this.m.lastHitter === 'player' && this.m.steerBotToBall()) {
      this.gs.g4Unfreeze();
      this.g6Aimed = false;
      this.g6Pin = { x: pl.x, y: pl.y }; // tú quieto: la recibes
      this.gs.spLate = false;
      if (!this.m.botUlti(s, true)) this.m.botHit(true, this.m.botKit.inferno);
      this.g6St = 'bulti';
      return '';
    }
    if (this.g6St === 'bulti') {
      if (!this.g6Aimed && this.m.lastHitter === 'bot' && this.m.shot.infernoFlight) {
        aimShot(s, clamp(pl.x + 70, COURT.left + 30, NET_X - 60), pl.y, SHOT_SPEED * 1.5, 6);
        this.g6Aimed = true;
      }
      if (this.g6Aimed && this.m.lastHitter === 'bot' && this.m.shot.infernoFlight && s.x <= pl.x + 30) this.m.playerImpact(); // te alcanza sí o sí
      if (this.g6Aimed && this.m.lastHitter === 'player') {
        this.g6Pin = null;
        this.g6St = 'taken';
        this.g6TakenMsg = this.g6Msg(G6_TEXT.taken, G6_RACKET_Y, undefined, true); // (27-11-2026, usuario) cerca del centro (0.45 era muy abajo)
      }
    }
    // (27-11-2026, usuario) sin raqueta: los botones DEFENSIVO y ESPECIAL no se ven
    const noR = !!pl.racket;
    if (noR) this.m.ui.set('guide:l6racket', { dash: false, smash: false }); // (paso 7, B)
    else this.m.ui.release('guide:l6racket');
    // (27-11-2026, usuario) tu globo flojo va al rival: se PARA antes de que él le pegue (o al terminar tu aturdido)
    if (this.g6St === 'taken') {
      if (!this.g6Hold && (s.x >= this.m.bot.x - 90 || this.m.bounces > 0 || pl.stun <= 0)) {
        this.g6Hold = { x: s.x, y: s.y, z: s.z };
        this.g6Vel = { vx: s.vx, vy: s.vy, vz: s.vz };
      }
      if (this.g6Hold) {
        Object.assign(s, this.g6Hold);
        s.vx = s.vy = s.vz = 0;
        this.m.bot.ch.freezePose();
      }
      if (pl.stun <= 0 && this.g6Hold) {
        // sin aturdido: pausa con reloj (3 s) y ¡RECOGE TU RAQUETA!
        this.g6St = 'rpause';
        this.g6At = now;
        this.g6Pin = { x: pl.x, y: pl.y };
        if (this.g6TakenMsg?.active) this.g6TakenMsg.destroy();
        this.g6Clock?.destroy();
        this.g6Clock = this.m.guideClock(G6_RACKET_MS, this.m.scale.height * G6_RACKET_Y + 105); // (27-11-2026, usuario) bajo el texto (un poco más arriba)
        // quieto en el primer cuadro del reposo SIN raqueta hasta que termine el reloj
        pl.ch.endStun();
        pl.ch.setMoving(false, 0);
      }
      return '';
    }
    if (this.g6St === 'rpause' || this.g6St === 'rget') {
      if (this.g6Hold) {
        Object.assign(s, this.g6Hold);
        s.vx = s.vy = s.vz = 0;
      }
      this.m.bot.ch.freezePose();
      if (this.g6St === 'rpause') {
        pl.ch.freezePose();
        if (now - this.g6At < G6_RACKET_MS) return G6_TEXT.racket;
        // ya puedes ir por ella (la pelota y el rival siguen en pausa)
        this.g6Pin = null;
        for (const sp of spritesIn(pl.ch)) if (sp.anims?.isPaused) sp.anims.resume();
        this.g6St = 'rget';
      }
      if (pl.racket) return G6_TEXT.racket;
      // la recogiste: el rival le pega a su pelota (va a tu campo)
      if (this.g6Hold) Object.assign(s, this.g6Hold, this.g6Vel ?? {});
      this.g6Hold = null;
      this.g6Vel = null;
      this.gs.g4Unfreeze();
      this.gs.spLate = false;
      this.g6St = 'bret';
    }
    if (this.g6St === 'bret' && this.m.lastHitter === 'player' && this.m.steerBotToBall()) {
      this.gs.g4Unfreeze();
      this.m.applyBotShot({ tx: NET_X - (NET_X - COURT.left) * 0.538, ty: LAT_C, speed: SHOT_SPEED * 0.9, kind: 'normal', margin: 18, intent: 'normal', quality: 1 }, false, 'fire');
      this.m.lastHitter = 'bot';
      this.gs.spLate = false;
      this.g6St = 'bfed';
    }
    // tras su bote en tu campo se PARA: vas a ella con tu raqueta y le pegas (no la podrá responder)
    const tT6 = NET_X - (NET_X - COURT.left) * 0.538;
    if (this.g6St === 'bfed' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && (s.x <= tT6 - 45 || s.vz <= 0)) {
      this.g6St = 'papp';
      this.g6Hold = { x: s.x, y: s.y, z: Math.max(30, s.z) };
    }
    if (this.g6St === 'papp') {
      if (this.g6Hold) {
        Object.assign(s, this.g6Hold);
        s.vx = s.vy = s.vz = 0;
      }
      this.m.bot.ch.freezePose();
      if (!this.m.inReach(pl, s, HIT_RANGE * 1.1, Infinity)) return SP_TEXT.lobGo;
      this.g6Hold = null;
      this.gs.g4Unfreeze();
      this.m.playerHit();
      // lejos del rival: no la alcanza
      aimShot(s, COURT.right - 70, this.m.bot.y > LAT_C ? COURT.top + 50 : COURT.bottom - 50, SHOT_SPEED * 1.15, 18);
      this.m.ball.setKind('normal');
      this.m.lastHitter = 'player';
      this.g6St = 'pfin';
      return '';
    }
    return '';
  }

  /** punto del nivel 6 que termina antes de tiempo: P1 se repite hasta ganarlo con DEFENSIVO o ESPECIAL; P2 / P3 sin terminar: OTRA VEZ */
  g6Retry(w: Who) {
    const pt = this.g6Point();
    if (pt === null) return false;
    if (pt === 0 && this.g6Desc) return false; // DESCONCENTRACIÓN: el punto cuenta (para el rival) y sigue el P2
    if (pt === 0 && this.g6P1Steer() && w === 'player') {
      this.gs.spLate = true; // tu saque botó 2 veces antes de que llegara: el punto sigue y él la responde igual
      return true;
    }
    if (pt === 0 && w === 'player' && this.g6Used) return false;
    if (pt !== 0) {
      if (this.g6St === 'ufly' || this.g6St === 'pfin' || this.g6St === 'done') return false;
      if (this.g6St === 'taken' || this.g6St === 'rpause' || this.g6St === 'rget') return true; // la pelota está en pausa
      if (this.g6St === 'bret') {
        this.gs.spLate = true; // botó 2 veces antes de que llegara: él va a ella igual
        return true;
      }
      if (this.g6St === 'smash' && this.sf.g5St === 'done') return false; // tu SMASH: el rival sin raqueta no responde
      if (this.g6St === 'stunp') return true;
      if (this.g6St === 'fly' || this.g6St === 'bfly') {
        this.gs.spLate = true; // tu pelota botó 2 veces antes de que llegara: el punto sigue y él va a ella
        return true;
      }
      if (this.g6St === 'bulti' || this.g6St === 'ucine') return true; // su ULTI / la tuya siguen su camino
    }
    this.m.state.setPhase('pointover', 'L6.g6Retry');
    this.m.state.setFaults(0, 'L6.g6Retry');
    const h0 = this.m.headPos(this.m.player);
    this.m.popText(h0.x, h0.y - 10, pt === 0 && w === 'player' ? 'USA DEFENSIVO O ESPECIAL' : 'REPITAMOS EL PUNTO', '#ffc42e', 34);
    this.m.time.delayedCall(1300, () => this.m.startPoint(false));
    return true;
  }

}
