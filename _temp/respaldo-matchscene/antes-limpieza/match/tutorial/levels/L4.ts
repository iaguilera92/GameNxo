/**
 * TEMA: NIVEL 4 del tutorial (guiado): P1 = ESPECIAL (la pelota se para junto a ti: reloj y USA EL ESPECIAL), P2 = CARGANDO (cargas
 *       antes del saque del rival y apuntas a un lado), P3 = GLOBO CARGADO. Movido tal cual desde MatchScene.ts en el paso 6
 *       (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1). Los nombres (g4…) son los de antes.
 * NO HACE: el oscurecido, las manos y los textos de la guía (siguen en MatchScene: tickGuide / tickGuideDim); el ESPECIAL, el golpe ni
 *          el bote (los llama en la escena).
 * ESTADO PROPIO (private): g4Hold, g4At, g4Pin, g4Clock, g4Pulse. Públicos (la escena aún los lee por reenvío): g4St, g4HidBtns.
 * ESCRIBE COMPARTIDO: m.tutDirector.gs.spLate (también lo usan los puntos guiados y los niveles 5-8), y la pelota / el bot / la cámara del partido
 *      a través de los métodos de la escena (applyBotShot, playerHit, beginToss, startSmashCine…), como antes.
 * LEE: m.ball, m.bot, m.player, m.phase, m.lastHitter, m.score, m.serveCtl, m.smashBtn, m.joy…; m.g4Unfreeze() (sigue en la escena:
 *      la usan también los niveles 5-8 y los puntos guiados).
 * ETAPA del cuadro: 'tutorial' (MatchScene.tickGuide -> tickG4). CICLO: g4Reset() en cada punto (resetPointTutorial).
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector (match/tutorial/TutorialDirector.ts), que tiene este nivel en `l4`.
 */
import type { MatchScene } from '../../../MatchScene';
import type { GuideShared } from './GuideShared';
import Phaser from 'phaser';
import { COURT, HIT_RANGE, NET_X, GRAVITY, SERVE, SHOT_SPEED } from '../../../../config';
import { aimShot } from '../../../../objects/Ball';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { LAT_C, clamp, SP_TEXT, G4_TEXT, SP_LOB_CLOCK_MS, L2_DEF_AUTO_MS, MAX_LOB } from '../../constants';
import type { Who } from '../../types';
import { Y_MIN, Y_MAX } from '../../lane';

export class L4 {
  constructor(private readonly m: MatchScene, private readonly gs: GuideShared) {}

  // ---------------------------------------------------------------- NIVEL 4 GUIADO (26-11-2026, usuario)
  /**
   * P1 = ESPECIAL: sacas, el rival devuelve a tu T, la pelota se para; vas a ella, reloj y USA EL ESPECIAL (punto tuyo).
   * P2 = CARGANDO: saca el rival; antes de su lanzamiento, TOCA A LA DERECHA PARA CARGAR (cuadro azul) hasta el máximo; su saque se
   * para delante de ti y apuntas a un lado (punto tuyo).
   * P3 = GLOBO CARGADO: respondes su saque; el rival va a su T y tu pelota se para junto a él: CARGA otra vez; te la devuelve, se para
   * y JOYSTICK ARRIBA = globo cargado (punto tuyo).
   */
  g4St: 'serve' | 'fly' | 'fed' | 'approach' | 'wait' | 'cine' | 'pre' | 'charging' | 'tossed' | 'aim' | 'ret' | 'fly3' | 'charge3' | 'fed3' | 'lob3' | 'done' = 'serve';

  private g4Hold: { x: number; y: number; z: number } | null = null;

  private g4At = 0;

  private g4Pin: { x: number; y: number } | null = null;

  private g4Clock?: Phaser.GameObjects.Container;

  private g4Pulse = 0;

  /** (26-11-2026) nivel 4, P2: los botones de habilidad se ocultaron (se muestran otra vez al terminar) */
  g4HidBtns = false;

  /** punto guiado del nivel 4 en curso (0, 1, 2) o null */
  g4Point(): 0 | 1 | 2 | null {
    if (this.m.guide !== 'l4' || this.m.score.played > 2) return null;
    return this.m.score.played as 0 | 1 | 2;
  }

  g4Reset() {
    this.g4St = this.g4Point() === 0 ? 'serve' : this.g4Point() === 1 ? 'pre' : 'ret';
    this.g4Hold = null;
    this.g4Pin = null;
    this.g4At = this.m.time.now;
    if (this.g4Point() === 0) this.m.smashBtn.reduceCooldown(999); // P1: el ESPECIAL listo
    this.g4Clock?.destroy();
    this.g4Clock = undefined;
  }

  private g4ClockStart() {
    this.g4At = this.m.time.now;
    this.g4Clock?.destroy();
    this.g4Clock = this.m.guideClock(SP_LOB_CLOCK_MS);
  }

  private g4ClockDone() {
    const done = this.m.time.now - this.g4At >= SP_LOB_CLOCK_MS;
    if (done && this.g4Clock) {
      this.g4Clock.destroy();
      this.g4Clock = undefined;
    }
    return done;
  }

  /** golpes: en los puntos guiados del nivel 4 los da el guion (salvo tu resto del saque en el P3) */
  g4BlockHits() {
    if (this.g4Point() === 2 && this.g4St === 'ret') return this.m.lastHitter === 'player';
    return true;
  }

  /** botones de habilidad apagados, salvo el ESPECIAL cuando se pide (P1) */
  g4LockAbilities() {
    return this.g4Point() !== null && !(this.g4Point() === 0 && this.g4St === 'wait');
  }

  /** la carga se permite en el nivel 4 solo cuando el guion la pide */
  g4ChargeOk() {
    return (this.g4Point() === 1 && this.g4St === 'pre') || (this.g4Point() === 2 && this.g4St === 'charge3');
  }

  /** P1: pulsaste ESPECIAL (o pasaron 15 s): se arma y sale su golpe sobre la pelota parada */
  g4Special(): boolean {
    if (this.g4Point() !== 0 || this.g4St !== 'wait' || !this.g4Hold) return false;
    if (!this.g4ClockDone()) return false;
    this.g4Clock?.destroy();
    this.g4Clock = undefined;
    this.m.player.ch.setCharging(false); // suelta la pose de carga: el golpe sigue desde ahí
    for (const sp of spritesIn(this.m.player.ch)) if (sp.anims?.isPaused) sp.anims.resume();
    // armado directo (sin las reglas del saque y su resto): sale su golpe ya
    this.m.smashArmed = true;
    this.m.smashBtn.setArmed(true);
    // (26-11-2026, usuario) los mismos sonidos que al armar el ESPECIAL (activateSmash): el de CARGANDO hasta el golpe
    this.m.smashSnd?.destroy();
    this.m.smashSnd = null;
    if (this.m.cache.audio.exists('cargando')) {
      this.m.smashSnd = this.m.sound.add('cargando', { volume: 0.7 });
      this.m.smashSnd.play();
    }
    this.g4St = 'cine';
    Object.assign(this.m.ball.s, this.g4Hold);
    if (!this.m.startSmashCine()) this.m.playerHit();
    return true;
  }

  /** el rival devuelve (desde donde está la pelota) hacia `tx, ty` con un golpe normal */
  private g4BotShot(tx: number, ty: number, speed: number) {
    this.gs.g4Unfreeze();
    this.m.applyBotShot({ tx, ty, speed, kind: 'normal', margin: 16, intent: 'normal', quality: 1 }, false, 'fire');
    this.m.lastHitter = 'bot';
    this.gs.spLate = false;
  }

  /** congela la pelota en `g4Hold` cada fotograma (y al rival en su pose) */
  private g4Freeze() {
    const s = this.m.ball.s;
    if (!this.g4Hold) return;
    Object.assign(s, this.g4Hold);
    s.vx = s.vy = s.vz = 0;
    this.m.bot.ch.freezePose();
  }

  /** la pelota del rival, ya botada en tu lado, llega a ti: true = se para aquí */
  private g4Arrived() {
    const s = this.m.ball.s;
    // (26-11-2026, usuario) se para MÁS CERCA de ti (antes a 1,3 veces el alcance: quedaba muy atrás)
    return this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && (this.m.inReach(this.m.player, s, HIT_RANGE * 0.7) || s.x <= this.m.player.x + 22);
  }

  /** congela la pelota JUNTO a tu raqueta (si pasó un poco de lado, se acerca a ti) */
  private g4HoldAtPlayer() {
    const s = this.m.ball.s;
    const near = this.m.inReach(this.m.player, s, HIT_RANGE * 0.7);
    this.g4Hold = { x: near ? s.x : this.m.player.x + 26, y: near ? s.y : this.m.player.y + (s.y > this.m.player.y ? 24 : -24), z: Math.max(30, s.z) };
  }

  /** cada fotograma del nivel 4 guiado: devuelve el texto */
  tickG4(): string {
    const pt = this.g4Point();
    if (pt === null) return '';
    const s = this.m.ball.s;
    const now = this.m.time.now;
    const pl = this.m.player;
    if (this.g4Pin) {
      pl.x = this.g4Pin.x;
      pl.y = this.g4Pin.y;
    }
    // ---------------- P1: ESPECIAL
    if (pt === 0) {
      if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) return SP_TEXT.serve;
      if (this.m.phase !== 'rally') return '';
      const chase = this.m.lastHitter === 'player' && this.g4St === 'fly';
      if (chase && this.m.steerBotToBall()) {
        this.g4BotShot(NET_X - (NET_X - COURT.left) * 0.538, LAT_C, SHOT_SPEED); // a tu T
        this.g4St = 'fed';
      }
      // (26-11-2026, usuario) se para un poco DESPUÉS de la T (antes, en lo alto del bote: muy atrás)
      const tT = NET_X - (NET_X - COURT.left) * 0.538;
      if (this.g4St === 'fed' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces > 0 && (s.x <= tT - 45 || s.vz <= 0)) {
        this.g4St = 'approach';
        this.g4Hold = { x: s.x, y: s.y, z: s.z };
      }
      if (this.g4St === 'approach') {
        this.g4Freeze();
        if (this.m.reachDist(pl, s) <= HIT_RANGE * 0.5) { // (27-11-2026, usuario) bien encima de la pelota
          this.g4St = 'wait';
          this.g4Pin = null;
          this.m.guideSnapToBall((p) => {
            if (this.g4St === 'wait') this.g4Pin = p;
          });
          this.g4ClockStart();
        } else return SP_TEXT.lobGo;
      }
      if (this.g4St === 'wait') {
        this.g4Freeze();
        // (26-11-2026, usuario) quieto en la pose de CARGAR golpe (sin temblar) hasta pulsar ESPECIAL
        pl.ch.setCharging(true);
        if (now - this.g4At > 300) pl.ch.freezePose();
        if (this.g4ClockDone() && now - this.g4At >= SP_LOB_CLOCK_MS + L2_DEF_AUTO_MS) this.g4Special(); // 15 s: sale solo
        return G4_TEXT.special;
      }
      if (this.g4St === 'cine') {
        if (this.m.lastHitter === 'player') {
          this.g4St = 'done';
          this.m.tutMission('tSpecial');
          this.g4Pin = null;
          this.g4Hold = null;
        } else this.g4Freeze();
      }
      return '';
    }
    // ---------------- P2: CARGANDO
    if (pt === 1) {
      if (this.g4St === 'pre' || this.g4St === 'charging') {
        // el rival espera con la pelota en la mano (su saque no empieza hasta que la carga está llena)
        this.m.bot.ch.freezePose();
        if (this.m.charging && this.g4St === 'pre') this.g4St = 'charging';
        if (this.g4St === 'charging' && !this.m.charging) this.g4St = 'pre'; // la soltaste: otra vez
        if (this.g4St === 'charging' && this.m.chargeFull) {
          this.g4St = 'tossed';
          this.m.botPlan.pressAt = Math.max(0, SERVE.tossVz / GRAVITY - this.m.bot.ch.serveContactDelay());
          this.m.time.delayedCall(350, () => {
            if (this.g4Point() !== 1 || this.m.phase !== 'serve' || this.m.serveCtl.state !== 'POSITIONING') return;
            this.gs.g4Unfreeze();
            this.m.beginToss('normal');
          });
          return '';
        }
        return this.g4St === 'charging' ? G4_TEXT.charging : G4_TEXT.charge;
      }
      if (this.g4St === 'tossed' && this.m.phase === 'rally' && !this.m.serving && this.g4Arrived()) {
        this.g4St = 'aim';
        this.g4HoldAtPlayer();
        this.g4At = now;
        this.g4Pulse = 0;
      }
      if (this.g4St === 'aim') {
        this.g4Freeze();
        const v = this.m.inputVector();
        if (now - this.g4Pulse > 1100) {
          this.g4Pulse = now;
          this.m.joy.pulse(Math.floor(now / 1100) % 2 ? 1 : -1);
        }
        const side = Math.abs(v.x) > 0.5 ? Math.sign(v.x) : now - this.g4At > L2_DEF_AUTO_MS ? 1 : 0;
        if (side) {
          Object.assign(s, this.g4Hold);
          this.g4Hold = null;
          this.m.playerHit();
          // a la esquina de ese lado (en pantalla derecha = +y), fuerte y dentro
          aimShot(s, COURT.right - 70, side > 0 ? COURT.bottom - 45 : COURT.top + 45, SHOT_SPEED * 1.35, 10);
          this.m.tutMission('tCharge');
          this.m.lastHitter = 'player';
          this.g4St = 'done';
          return '';
        }
        return G4_TEXT.aim;
      }
      return '';
    }
    // ---------------- P3: GLOBO CARGADO
    if (this.g4St === 'ret') {
      // saca el rival (limpio, en lo más alto del lanzamiento)
      if (this.m.server === 'bot' && this.m.phase === 'serve' && this.m.serveCtl.state === 'POSITIONING' && now - this.g4At >= 1400) {
        this.m.botPlan.pressAt = Math.max(0, SERVE.tossVz / GRAVITY - this.m.bot.ch.serveContactDelay());
        this.m.beginToss('normal');
      }
      if (this.m.phase === 'rally' && !this.m.serving && this.m.lastHitter === 'player') {
        this.g4St = 'fly3';
        // el rival se va a SU T
        const t = this.gs.spBotSpot('lob');
        // (26-11-2026, usuario) tu resto va SIEMPRE a su T (el rival no tiene que ir a buscarla)
        aimShot(s, t.x, t.y, SHOT_SPEED, 16);
        this.m.tweens.killTweensOf(this.m.bot);
        this.m.tweens.add({ targets: this.m.bot, x: t.x, y: t.y, duration: 500, ease: 'Sine.easeOut' });
      } else return SP_TEXT.returnServe;
    }
    if (this.m.phase !== 'rally') return '';
    if (this.g4St === 'fly3' && this.m.lastHitter === 'player' && s.x > NET_X && s.x >= this.m.bot.x - 140) {
      // tu pelota llega al rival: se PARA junto a él; carga otra vez
      this.g4St = 'charge3';
      this.g4At = now;
      this.g4Hold = { x: s.x, y: s.y, z: Math.max(30, s.z) };
      this.m.tweens.killTweensOf(this.m.bot);
      this.m.bot.y = clamp(s.y, Y_MIN, Y_MAX); // (02-12-2026, usuario) al instante (antes se deslizaba 250 ms ya en la pausa): en las pausas, quieto
      this.g4Pin = { x: pl.x, y: pl.y };
    }
    if (this.g4St === 'charge3') {
      if (this.g4Hold) {
        Object.assign(s, this.g4Hold);
        s.vx = s.vy = s.vz = 0;
      }
      // (26-11-2026, usuario) el rival, junto a tu pelota, quieto en su pose de CARGAR golpe (congelada) hasta devolverla
      this.m.bot.ch.setCharging(true);
      if (now - this.g4At > 300) this.m.bot.ch.freezePose();
      if (this.m.chargeFull) {
        Object.assign(s, this.g4Hold);
        this.g4Hold = null;
        this.m.bot.ch.setCharging(false);
        this.gs.g4Unfreeze();
        this.m.bot.ch.swing();
        // (26-11-2026, usuario) DIRECTA a ti (más plana y justo a tus pies)
        this.g4BotShot(clamp(pl.x + 25, COURT.left + 18, NET_X - 55), clamp(pl.y, COURT.top + 30, COURT.bottom - 30), SHOT_SPEED * 0.95);
        this.g4St = 'fed3';
        return '';
      }
      return this.m.charging ? G4_TEXT.charging : G4_TEXT.charge;
    }
    if (this.g4St === 'fed3' && this.g4Arrived()) {
      this.g4St = 'lob3';
      this.g4HoldAtPlayer();
      this.g4At = now;
      this.g4Pulse = 0;
    }
    if (this.g4St === 'lob3') {
      this.g4Freeze();
      if (now - this.g4Pulse > 1100) {
        this.g4Pulse = now;
        this.m.joy.pulse('up');
      }
      const v = this.m.inputVector();
      if (v.y < -0.5 || now - this.g4At > L2_DEF_AUTO_MS) {
        Object.assign(s, this.g4Hold);
        this.g4Hold = null;
        this.g4Pin = null;
        this.m.playerHit();
        // GLOBO DISPARADO: alto y al fondo, por encima del rival en su T
        // (26-11-2026, usuario) el de CARGA MÁXIMA de verdad: rápido y altísimo, pelota brillante con rayos y la cámara alejándose (maxLob)
        const ltx = COURT.right - 70;
        const lty = this.m.bot.y > LAT_C ? COURT.top + 70 : COURT.bottom - 70;
        aimShot(s, ltx, lty, SHOT_SPEED * MAX_LOB.speed, MAX_LOB.margin);
        this.m.curveLob(s, ltx, lty);
        this.m.highLob(s, (ltx - s.x) / s.vx);
        this.m.ball.setKind('lob', true, this.m.trailLook);
        this.m.ball.setMaxCharge(true);
        this.m.maxLob = { hitter: 'player' };
        this.m.maxLobWide = false;
        this.m.missionShot = 'maxLob';
        const hh = this.m.headPos(this.m.player);
        this.m.popText(hh.x, hh.y - 10, '¡GLOBO!', '#ffe680', 30);
        this.m.tutMission('tChargedLob');
        this.m.lastHitter = 'player';
        this.g4St = 'done';
        // (26-11-2026, usuario) el rival se QUEDA en su T (no va a buscarla): el globo le pasa por encima y pierde el punto
        this.m.tweens.killTweensOf(this.m.bot);
        this.gs.g4Unfreeze();
        return '';
      }
      return G4_TEXT.lob;
    }
    return '';
  }

  /** punto del nivel 4 que termina antes de tiempo: no cuenta (se repite) o sigue (la pelota la va a buscar el rival) */
  g4Retry(w: Who) {
    const pt = this.g4Point();
    if (pt === null || this.g4St === 'done') return false;
    if (pt === 0 && this.g4St === 'fly') {
      this.gs.spLate = true; // tu saque botó 2 veces antes de que llegara: el punto sigue y él va a ella
      return true;
    }
    void w;
    this.m.state.setPhase('pointover', 'L4.g4Retry');
    this.m.state.setFaults(0, 'L4.g4Retry');
    const h0 = this.m.headPos(this.m.player);
    this.m.popText(h0.x, h0.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 36);
    this.m.time.delayedCall(1100, () => this.m.startPoint(false));
    return true;
  }

}
