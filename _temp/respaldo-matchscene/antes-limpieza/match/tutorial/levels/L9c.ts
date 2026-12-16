/**
 * TEMA: NIVEL 9 del tutorial, P1 (COMBO): presentación de la barra, peloteo automático, pausa con la barra llena, la figura del COMBO
 *       (por pasiva), la prueba del COMBO del rival (rtest) y "saltar". Movido tal cual desde MatchScene.ts en el paso 6
 *       (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1). Nombres de antes (g9c…, tickG9c, rtest…).
 * NO HACE: el COMBO del partido (barra, pausa, figura, golpe: siguen en MatchScene y solo PREGUNTAN aquí por reenvío: g9cPoint, g9cSt,
 *          g9cBlocksCombo, g9cComboCorner, g9cRivalT, g9cSmashSpot), el P2 del nivel 9 (L9.ts), el botón PRUEBA del COMBO rival del partido
 *          (rivalComboTest / tutRivalComboTest siguen en la escena), los textos y el oscurecido (tickGuide / tickGuideDim).
 * ESTADO PROPIO (private): g9cRivalPose, g9cAt, g9cAimedShot, rtestAimed. Públicos (la escena los usa y reinicia por reenvío): g9cSt,
 *      g9cHold, g9cClock, g9cSkipPending, g9cSkipAt, g9cBotTweensPaused, g9cCtrlHidden.
 * ESCRIBE COMPARTIDO: la pelota, el bot (pose congelada y sus tweens en pausa: g9cFreezeRivalPose / g9cRivalStill), el COMBO (barra y
 *      pausa por los métodos de la escena) y m.tutDirector.sp.spForceSpecial (Scripted, por reenvío), como antes.
 * LEE: m.ball, m.bot, m.player, m.phase, m.lastHitter, m.score, m.comboPause, m.rivalComboArmed, m.rivalComboTest…; m.tutDirector.gs.guideBotSmash().
 * ETAPA del cuadro: 'tutorial' (tickGuide -> L9.tickG9 -> tickG9c) y, por reenvío, 'jugador', 'rival', 'comboHud' y 'render'.
 *      CICLO: resetPointTutorial / Rest / Redo y resetMatchTutorial reinician sus campos por reenvío.
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector, que tiene este nivel en `l9c` (L9 lo recibe en su constructor).
 */
import type { MatchScene } from '../../../MatchScene';
import Phaser from 'phaser';
import { COURT, HIT_MAX_Z, HIT_RANGE, LUNGE_RANGE, NET_X, SHOT_SPEED } from '../../../../config';
import { aimShot, stepBall } from '../../../../objects/Ball';
import { COMBO } from '../../../../logic/Combo';
import { getPlayer } from '../../../../domain/playerStore';
import { passiveOf } from '../../../../domain/characterPassives';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { LAT_C, rand, clamp, SP_TEXT, G9C_TEXT, G9C_INTRO_MS, G9C_FLY_MS, G9C_READY_MS, G9C_SMASH_DY, G9C_FEED_SPEED, G9C_PRECISION_PAST_T, G9C_SPIN_FEED_PAST_T, G9C_INTRO_UP, G9C_FEED_MARGIN, G9C_FEED_AHEAD, G9C_SMASH_PAST_T, G7_DIVE_DY } from '../../constants';
import { HALF_W } from '../../lane';

export class L9c {
  constructor(private readonly m: MatchScene) {}

  /** Nivel 9, P1: conserva el frame de respuesta del rival durante la pausa de la explicación del combo. */
  private g9cRivalPose: { sp: Phaser.GameObjects.Sprite; key: string; frame: string | number }[] = [];

  /**
   * (02-12-2026, usuario: "que no parta en el saque, que parta en el cargando combo") tras cambiar de personaje: el P1 empieza ya en el peloteo
   * AUTOMÁTICO (estado 'auto'): el rival te tira la pelota y la barra se va llenando
   */
  g9cSkipPending = false;

  g9cSkipAt = 0;

  private g9cStartAtCombo() {
    if (!this.g9cPoint() || this.m.phase !== 'serve' || this.g9cSt !== 'serve') return;
    this.m.state.setPhase('rally', 'L9c.g9cStartAtCombo');
    this.m.state.setServing(false, 'L9c.g9cStartAtCombo');
    this.m.serveCtl.state = 'SERVE_RESULT';
    this.m.serveClock = 0;
    this.m.serveCountdown.hide();
    this.m.board?.setInfo(null);
    this.m.setServeUi(false);
    const s = this.m.ball.s;
    s.x = Math.max(NET_X + 90, this.m.bot.x - 15);
    s.y = this.m.bot.y;
    s.z = 45;
    this.m.bot.ch.swing();
    aimShot(s, this.g9cFeedX(), clamp(this.m.player.y, COURT.top + 60, COURT.bottom - 60), SHOT_SPEED * G9C_FEED_SPEED, G9C_FEED_MARGIN);
    this.m.ball.setKind('normal');
    this.m.ball.setPower(false);
    this.m.ball.setMaxCharge(false);
    this.m.lastHitter = 'bot';
    this.m.state.setBounces(0, 'L9c.g9cStartAtCombo');
    this.m.shotsThisPoint = Math.max(2, this.m.shotsThisPoint);
    this.m.ai.onBotHit();
    this.g9cSt = 'auto';
    this.m.autoPlay = true;
  }

  /** (cambio 939) PRUEBA del COMBO rival con AGILIDAD: tras tu golpe el rival espera quieto (se lanza con su COMBO al llegar la pelota) */
  rtestBotWaits() {
    return this.g9cPoint() && this.g9cSt === 'rtest' && this.m.rivalComboArmed && this.m.rivalComboTest === 'agility' && this.m.lastHitter === 'player';
  }

  g9cFreezeRivalPose(freeze: boolean) {
    if (freeze) {
      if (this.g9cRivalPose.length === 0) {
        for (const sp of spritesIn(this.m.bot.ch)) {
          this.g9cRivalPose.push({ sp, key: sp.texture.key, frame: sp.frame.name });
          sp.anims?.pause();
        }
      }
      // El freeze genérico puede haber cambiado el frame en un frame intermedio: lo restauramos siempre.
      for (const q of this.g9cRivalPose) {
        if (!q.sp.active) continue;
        q.sp.setTexture(q.key, q.frame);
        q.sp.anims?.pause();
      }
    } else {
      for (const q of this.g9cRivalPose) if (q.sp.active && q.sp.anims?.isPaused) q.sp.anims.resume();
      this.g9cRivalPose = [];
    }
  }

  /**
   * (02-12-2026, usuario) nivel 9, P1: el COMBO. intro (antes de sacar: ¡COMBO PASIVA! + reloj, barra al centro) -> fly (la barra va a su
   * lugar en 1,5 s) -> auto (peloteo AUTOMÁTICO: cada golpe tuyo llena 1/3) -> ready (llena: la pelota del rival se para en tu lado, reloj y los
   * fragmentos van a tu personaje) -> tap (cuadro azul + mano: toca a la derecha) -> go (sigue el AUTO hasta tu golpe con el COMBO) -> done
   */
  g9cHold: { x: number; y: number; z: number; vx: number; vy: number; vz: number } | null = null;

  // (02-12-2026, usuario) con AGILIDAD, tras llenar la barra: wide (la pelota del rival va lejos: te estiras) -> lob (tu globo: el rival hace su
  // SUPER SMASH lejos de ti) -> smash (al botar en tu lado: pausa 'ready') -> tap -> la estirada del COMBO llega y gana el punto
  g9cSt: 'serve' | 'intro' | 'fly' | 'meet' | 'auto' | 'wide' | 'lob' | 'smash' | 'ready' | 'tap' | 'go' | 'done' | 'rtest' = 'done';

  /** (cambio 935) AGILIDAD en la prueba: golpe tuyo ya redirigido cerca de la red */
  private rtestAimed = '';

  private g9cAt = 0;

  g9cClock?: Phaser.GameObjects.Container;

  g9cPoint() {
    return this.m.guide === 'l9' && this.m.score.played === 0;
  }

  /** el saque espera la explicación y el traslado de la barra */
  g9cServeHold() {
    return this.g9cPoint() && (this.g9cSt === 'intro' || this.g9cSt === 'fly');
  }

  /** (02-12-2026, usuario) desde el anuncio hasta tu golpe con el COMBO: sin joystick, sin botones ni carga (solo miras la barra) */
  g9cLocked() {
    // (02-12-2026) en la pausa de TU COMBO (PRECISIÓN / EFECTO) el joystick sirve para apuntar
    if (this.m.comboPause?.actor === this.m.player) return false;
    return this.g9cPoint() && this.g9cSt !== 'serve' && this.g9cSt !== 'done';
  }

  /** (02-12-2026, usuario) tras tu golpe con el COMBO el rival se queda quieto y no responde (punto tuyo) */
  g9cBotStill() {
    return this.g9cPoint() && this.g9cSt === 'done' && this.m.lastHitter === 'player';
  }

  /** solo en el toque pedido se puede usar el COMBO */
  g9cBlocksCombo() {
    return this.g9cPoint() && this.g9cSt !== 'tap';
  }

  /** (02-12-2026, usuario) pausa con la barra llena: el rival no se mueve (ni sus animaciones ni sus tweens, p. ej. la caída del SMASH) */
  g9cRivalStill() {
    // (02-12-2026, usuario) también en la 1.ª pausa (¡COMBO PASIVA! y el traslado de la barra): en TODAS las pausas los sprites quietos
    const still = this.g9cPoint() && this.g9cHold !== null && (this.g9cSt === 'intro' || this.g9cSt === 'fly' || this.g9cSt === 'ready' || this.g9cSt === 'tap');
    if (still !== this.g9cBotTweensPaused) {
      this.g9cBotTweensPaused = still;
      for (const tw of this.m.tweens.getTweensOf(this.m.bot)) still ? tw.pause() : tw.resume();
    }
    return still;
  }

  g9cBotTweensPaused = false;

  /**
   * (02-12-2026, usuario: "en el AUTO no respondí el punto... siempre debemos responder") P1, peloteo automático: la pelota del rival va
   * hacia ti (a tu lado de la cancha, alcanzable) y, si aun así se te pasara, la devuelves igual (red de seguridad, sin teletransportar nada)
   */
  private g9cAssureReturn() {
    const s = this.m.ball.s;
    const pl = this.m.player;
    if (this.m.lastHitter !== 'bot' || s.vx >= 0 || this.m.ball.power || this.m.lungeAt || this.m.comboPause) return;
    if (this.g9cSt === 'auto' && this.g9cAimedShot !== `${this.m.score.played}-${this.m.shotsThisPoint}` && s.x > NET_X - 60) {
      this.g9cAimedShot = `${this.m.score.played}-${this.m.shotsThisPoint}`;
      this.m.ball.setKind('normal');
      this.m.lob.restart();
      aimShot(s, this.g9cFeedX(), clamp(pl.y + rand(-35, 35), COURT.top + 60, COURT.bottom - 60), SHOT_SPEED * G9C_FEED_SPEED, G9C_FEED_MARGIN);
    }
    if (s.x >= NET_X - 30) return;
    // se le pasa (ya detrás de él) o va a botar por 2.ª vez: golpea ahora si la tiene a mano
    const passing = s.x < pl.x - 10 || (this.m.bounces >= 1 && s.vz < 0 && s.z < 14);
    const reach = this.m.comboArmed && this.m.comboArmed !== 'agility' ? HIT_RANGE : HIT_RANGE * 2; // COMBO: solo con la pelota cerca (02-12-2026)
    if (passing && s.z <= HIT_MAX_Z * 1.3 && this.m.reachDist(pl, s) <= reach) this.m.playerHit();
  }

  private g9cAimedShot = '';

  /**
   * (02-12-2026, usuario: "el rival tira solo globos; golpes normales y un poco más rápidos") bote del golpe del rival en el P1: delante de ti
   * (no a tus pies: apuntar a pl.x + 60 desde el fondo rival, lento y con 30 de margen, salía bombeado como globo); sube y te llega a media altura
   */
  private g9cFeedX() {
    // (usuario) con EFECTO el rival le juega cerca de la T: sube MIENTRAS juega y en la pausa ya está un poco detrás de ella
    if (passiveOf(getPlayer().equipped.skin)?.id === 'spin') return clamp(this.m.guideServiceLine() + G9C_SPIN_FEED_PAST_T, COURT.left + 120, NET_X - 110);
    return clamp(this.m.player.x + G9C_FEED_AHEAD, COURT.left + 120, NET_X - 110);
  }

  /**
   * (02-12-2026, usuario) P1: desde tu saque (en juego) hasta que el rival lo devuelve, el rival lo lleva el guion (steerBotToBall): corre a
   * donde le llegará la pelota, se para donde esté en la pausa y luego termina de llegar. Ni el cerebro ni el golpe automático.
   */
  g9cSteering() {
    return this.g9cPoint() && this.m.phase === 'rally' && this.m.lastHitter === 'player' && (this.g9cSt === 'serve' || this.g9cSt === 'meet');
  }

  /**
   * (02-12-2026, usuario) P1: peloteo AUTOMÁTICO (desde que sigue la pelota tras ¡COMBO PASIVA! hasta la pausa con la barra llena, también el
   * guion de AGILIDAD): todo opaco salvo los dos jugadores, la pelota y la barra del COMBO; tú no te mueves (inputVector)
   */
  g9cAutoDim() {
    return this.g9cPoint() && this.m.phase === 'rally' && (this.g9cSt === 'meet' || this.g9cSt === 'auto' || this.g9cSt === 'wide' || this.g9cSt === 'lob' || this.g9cSt === 'smash');
  }

  /**
   * (02-12-2026, usuario) P1: tu golpe con el COMBO (tocando a la derecha) va a una ESQUINA del fondo del rival, a la derecha o a la izquierda:
   * la del lado contrario a donde está él
   */
  g9cComboCorner() {
    const side = this.m.bot.y > LAT_C ? -1 : 1;
    return { x: NET_X + (COURT.right - NET_X) * rand(0.88, 0.93), y: LAT_C + side * rand(0.85, 0.92) * (HALF_W - 30) };
  }

  /** ¿pasiva AGILIDAD? (P1 con su guion propio) */
  private g9cAgility() {
    return passiveOf(getPlayer().equipped.skin)?.id === 'agility';
  }

  /** guion de AGILIDAD en marcha: los golpes los da tickG9c (checkHits no) */
  g9cScripted() {
    return this.g9cPoint() && (this.g9cSt === 'wide' || this.g9cSt === 'lob' || this.g9cSt === 'smash');
  }

  /**
   * dónde bota el SUPER SMASH del rival: de lado (hacia el centro), fuera de tu alcance. (02-12-2026, usuario) cerca de la RED, ANTES de tu T
   * (G9C_SMASH_PAST_T delante de la línea de saque): la pausa sale al subir del bote, así la pelota queda quieta antes de la T y la estirada
   * del COMBO de AGILIDAD llega más lejos (antes botaba pl.x + 70, ya pasada la T)
   */
  g9cSmashSpot() {
    const pl = this.m.player;
    const side = pl.y > LAT_C ? -1 : 1;
    return {
      x: clamp(this.m.guideServiceLine() + G9C_SMASH_PAST_T, COURT.left + 40, NET_X - 60),
      y: clamp(pl.y + side * G9C_SMASH_DY, COURT.top + 30, COURT.bottom - 30),
    };
  }

  /** pausa con la barra llena: la pelota queda quieta, reloj y los fragmentos van a tu personaje */
  private g9cStartReady(now: number): string {
    const s = this.m.ball.s;
    this.g9cHold = { x: s.x, y: s.y, z: Math.max(s.z, 30), vx: s.vx, vy: s.vy, vz: s.vz };
    s.vx = s.vy = s.vz = 0;
    this.m.autoPlay = false;
    stopMotion(this.m.motion);
    this.g9cSt = 'ready';
    this.g9cAt = now;
    this.g9cClock?.destroy();
    this.g9cClock = this.m.guideClock(G9C_READY_MS);
    // (el sonido de barra llena ya sonó al llenarse: comboCharge)
    this.m.comboHud.celebrateComplete(() => {
      if (this.m.comboReadyPending) this.m.comboReady();
    });
    return G9C_TEXT.ready;
  }

  tickG9c(): string {
    this.m.tickResistAura();
    const now = this.m.time.now;
    const s = this.m.ball.s;
    // (cambio 934) PRUEBA del COMBO rival: devuelves siempre en AUTO; cuando ya devolviste su golpe del COMBO, vuelves a jugar tú
    if (this.g9cSt === 'rtest') {
      if (this.m.phase !== 'rally') return '';
      if (!this.m.rivalComboArmed && this.m.lastHitter === 'player' && !this.m.comboPause) {
        this.m.autoPlay = false;
        this.g9cSt = 'done';
        return '';
      }
      this.m.autoPlay = true;
      this.g9cAssureReturn();
      // (cambio 935, usuario) AGILIDAD: tu golpe AUTO va CERCA DE LA RED y lejos del rival (de lado), para que se estire con su COMBO (antes la
      // pelota le llegaba directo)
      const key = `${this.m.score.played}-${this.m.shotsThisPoint}`;
      if (this.m.rivalComboArmed && this.m.rivalComboTest === 'agility' && this.m.lastHitter === 'player' && s.vx * this.m.player.dir > 0 && this.rtestAimed !== key && !this.m.comboPause) {
        this.rtestAimed = key;
        // (cambio 939, usuario) a un costado del rival, a distancia de ESTIRADA (fuera de su alcance normal), por delante de él: el rival se queda
        // quieto (rtestBotWaits) y se lanza con su COMBO, así se ve el alcance
        const bt = this.m.bot;
        const side = bt.y >= LAT_C ? -1 : 1; // hacia donde hay más cancha
        const tx = clamp(bt.x + this.m.player.dir * -70, NET_X + 60, COURT.right - 20);
        const ty = clamp(bt.y + side * LUNGE_RANGE * 1.35, COURT.top + 20, COURT.bottom - 20);
        this.m.ball.setKind('normal');
        this.m.lob.restart();
        aimShot(s, tx, ty, SHOT_SPEED * 0.85, 30);
      }
      return '';
    }
    if (this.g9cSt === 'serve') {
      if (this.g9cSkipPending && this.m.phase === 'serve' && !this.m.entering && this.m.time.now - this.g9cSkipAt > 450) {
        this.g9cSkipPending = false;
        this.g9cStartAtCombo();
        if (this.m.rivalTestPending && (this.g9cSt as string) === 'auto') {
          this.m.rivalTestPending = false;
          this.g9cSt = 'rtest'; // (cambio 934) sin el guion del COMBO tuyo: tú en AUTO, el rival juega y usa su COMBO
        }
        return '';
      }
      if (this.g9cSkipPending && this.m.phase === 'serve') return '';
      if (this.m.phase === 'serve' || this.m.phase === 'toss') return SP_TEXT.serve;
      // (02-12-2026, usuario) saque BUENO (botó en el cuadro del rival; si va a la red o fuera, se repite y no sale): pausa al subir del bote
      if (this.m.phase === 'rally' && this.m.lastHitter === 'player' && this.m.bounces >= 1 && s.x > NET_X && s.vz > 0 && s.z >= 18) {
        this.g9cHold = { x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz };
        s.vx = s.vy = s.vz = 0;
        stopMotion(this.m.motion);
        this.g9cSt = 'intro';
        this.g9cAt = now;
        // (02-12-2026, usuario) el rival se queda DONDE ESTABA y con el cuadro que tenía (corriendo hacia la pelota): g9cRivalStill congela
        // sus sprites y botPoseLocked evita que cambie de clip. Al seguir, termina de llegar y la devuelve (estado 'meet')
        // (usuario) título, texto, barra y reloj un 8 % de la pantalla más arriba
        this.m.comboHud.presentAt(this.m.scale.width / 2, this.m.scale.height * (0.5 - G9C_INTRO_UP));
        this.g9cClock?.destroy();
        this.g9cClock = this.m.guideClock(G9C_INTRO_MS, this.m.scale.height * (0.5 - G9C_INTRO_UP) + 110);
        return G9C_TEXT.intro;
      }
      // (02-12-2026, usuario) mientras va tu saque, el rival ya corre a donde le llegará la pelota (para responder)
      if (this.g9cSteering()) this.m.steerBotToBall();
      return '';
    }
    if ((this.g9cSt === 'intro' || this.g9cSt === 'fly') && this.g9cHold) {
      Object.assign(s, { x: this.g9cHold.x, y: this.g9cHold.y, z: this.g9cHold.z, vx: 0, vy: 0, vz: 0 });
      if (this.g9cSt === 'intro') {
        if (now - this.g9cAt < G9C_INTRO_MS) return G9C_TEXT.intro;
        this.g9cSt = 'fly';
        this.g9cAt = now;
        this.m.comboHud.flyHome(G9C_FLY_MS);
        return '';
      }
      if (now - this.g9cAt < G9C_FLY_MS) return '';
      // la pelota sigue: el rival termina de llegar a ella ('meet') y la DEVUELVE hacia ti (sí o sí); empieza el peloteo automático
      Object.assign(s, this.g9cHold);
      this.g9cHold = null;
      this.g9cSt = 'meet';
      this.m.autoPlay = true;
      return '';
    }
    if (this.g9cSt === 'meet') {
      if (this.m.phase !== 'rally' || this.m.lastHitter !== 'player' || !this.m.steerBotToBall()) return '';
      this.g9cSt = 'auto';
      this.m.bot.ch.facing = s.y >= this.m.bot.y ? 1 : -1;
      this.m.applyBotShot({
        tx: this.g9cFeedX(),
        ty: clamp(this.m.player.y, COURT.top + 60, COURT.bottom - 60),
        speed: SHOT_SPEED * G9C_FEED_SPEED,
        kind: 'normal',
        margin: G9C_FEED_MARGIN,
        intent: 'normal',
        quality: 1,
      }, false, 'fire');
      return '';
    }
    if (this.m.phase !== 'rally') return '';
    if (this.g9cSt === 'auto') {
      const full = this.m.playerCombo.energy >= COMBO.max;
      // (02-12-2026, usuario) pasiva AGILIDAD: el golpe que LLENA la barra ya es el GLOBO (con círculo): el rival va a su SUPER SMASH sin la
      // estirada de antes (un turno menos mirando). La rama 'wide' de abajo queda solo por si la barra se llenara con la pelota del rival
      if (full && this.g9cAgility() && this.m.lastHitter === 'player' && s.vx > 0) {
        this.m.autoPlay = false;
        stopMotion(this.m.motion);
        s.z = Math.max(s.z, 18);
        this.m.smashableLob(s, this.g9cRivalT(), LAT_C); // (cambio 896) el círculo del SMASH en la T del rival
        this.m.raiseLobForBot(s);
        this.m.ball.setPower(false);
        this.m.ball.setKind('lob');
        // (02-12-2026, usuario: "el rival hizo un cargando golpe en vez del SUPER SMASH") el seguidor del globo ya había tomado este golpe
        // como normal (en el fotograma del golpe) y al cambiar la trayectoria lo descartaba: sin globo activo el rival no remata. Se reevalúa
        this.m.lob.restart();
        this.m.botRemateRoll = null;
        this.g9cSt = 'lob';
        return '';
      }
      // (02-12-2026, usuario) pasiva AGILIDAD: con la barra llena la devolución del rival va LEJOS de ti (de lado): te estiras y le dejas un globo
      if (full && this.g9cAgility() && this.m.lastHitter === 'bot' && s.vx < 0) {
        const pl = this.m.player;
        this.m.autoPlay = false;
        stopMotion(this.m.motion);
        const side = pl.y > LAT_C ? -1 : 1;
        aimShot(s, clamp(pl.x + 40, COURT.left + 40, NET_X - 60), clamp(pl.y + side * G7_DIVE_DY * (1 + this.m.passiveAgility), COURT.top + 20, COURT.bottom - 20), SHOT_SPEED * 0.85, 20);
        this.g9cSt = 'wide';
        return '';
      }
      // (02-12-2026, usuario) pasiva RESISTENCIA: con la barra llena el rival responde con su ESPECIAL (el COMBO te defiende de él)
      if (full && this.m.lastHitter === 'player' && passiveOf(getPlayer().equipped.skin)?.id === 'resistance') {
        this.m.brain.safeFeed = false;
        this.m.tutDirector.sp.spForceSpecial = true;
      }
      if (this.m.lastHitter === 'bot' && this.m.tutDirector.sp.spForceSpecial) this.m.tutDirector.sp.spForceSpecial = false;
      this.g9cAssureReturn();
      // ahora sí: la barra celebra y sus fragmentos van a tu personaje
      // (02-12-2026, usuario) la pausa cuando la pelota del rival llega a tu T (línea de saque), no recién pasada la red: el COMBO es como un
      // ESPECIAL, se usa con la pelota cerca. Todas menos AGILIDAD (su guion propio) y RESISTENCIA (se usa antes, contra el ESPECIAL del rival)
      const pid = passiveOf(getPlayer().equipped.skin)?.id;
      // PRECISIÓN: avanza un poco más (G9C_PRECISION_PAST_T por detrás de la T) antes de la pausa
      // (02-12-2026, usuario) RESISTENCIA también hasta la T (su ESPECIAL se paraba recién pasada la red)
      const pauseX = pid && pid !== 'agility' ? this.m.guideServiceLine() - (pid === 'precision' ? G9C_PRECISION_PAST_T : 0) : NET_X - 40;
      if (full && this.m.lastHitter === 'bot' && s.x < pauseX && s.vx < 0) return this.g9cStartReady(now);
      return G9C_TEXT.fill; // (02-12-2026, usuario) mientras juega solo: mira cómo se llena la barra
    }
    // ---- AGILIDAD: la estirada (sí o sí) con globo, como el nivel 7
    if (this.g9cSt === 'wide') {
      const pl = this.m.player;
      if (!this.m.lungeAt && this.m.lastHitter === 'bot' && this.m.bounces > 0 && s.x <= pl.x + 60) {
        const f = { ...s };
        for (let k = 0; k < 24; k++) stepBall(f, 1 / 120);
        this.m.playerLunge({ t: 0.2, x: f.x, y: f.y, z: Math.max(20, f.z) });
      }
      if (this.m.lungeAt && now >= this.m.lungeAt) this.m.lungeShot();
      if (this.m.lastHitter === 'player') this.g9cSt = 'lob';
      return '';
    }
    // tu globo: el rival va al círculo y hace su SUPER SMASH (lejos de ti: g9cSmashSpot)
    if (this.g9cSt === 'lob') {
      if (this.m.lob.state.active && this.m.lob.state.receiver === 'bot') this.m.botRemateRoll = true;
      this.m.tutDirector.gs.guideBotSmash(s);
      if (this.m.lastHitter === 'bot' && !this.m.botRemate) this.g9cSt = 'smash';
      return '';
    }
    // su SUPER SMASH bota en tu lado: pausa con la barra llena
    if (this.g9cSt === 'smash') {
      // (usuario: "que pare antes") apenas bota (antes esperaba a que subiera 18)
      if (this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces >= 1 && s.vz > 0 && s.z >= 3) return this.g9cStartReady(now);
      return '';
    }
    if (this.g9cHold && (this.g9cSt === 'ready' || this.g9cSt === 'tap')) {
      Object.assign(s, { x: this.g9cHold.x, y: this.g9cHold.y, z: this.g9cHold.z, vx: 0, vy: 0, vz: 0 });
      if (this.g9cSt === 'ready') {
        if (now - this.g9cAt < G9C_READY_MS) return G9C_TEXT.ready;
        this.g9cSt = 'tap';
      }
      if (!this.m.comboArmed) return G9C_TEXT.tap;
      // tocaste: la pelota sigue, el AUTO te lleva a ella, tu golpe sale con el COMBO y el rival falla el siguiente
      Object.assign(s, this.g9cHold);
      this.g9cHold = null;
      if (this.m.comboArmed === 'agility') {
        // (02-12-2026, usuario) AGILIDAD: la estirada del COMBO (sprite entero) llega a su SUPER SMASH; el rival ya no responde (punto tuyo)
        this.g9cSt = 'done';
        this.m.brain.safeFeed = false;
        this.m.startComboAgilityCine({ t: 0, x: s.x, y: s.y, z: Math.max(20, s.z) });
        if (!this.m.comboPause) {
          this.m.lungeShot(true);
          this.m.comboArmed = null;
        }
        return '';
      }
      this.g9cSt = 'go';
      this.m.autoPlay = true;
      this.m.botMissAt = this.m.botHitsPoint + 1;
      this.m.brain.forceOut = 0;
      this.m.brain.safeFeed = false; // tras tu golpe con el COMBO el rival ya no llega bien (falla)
      return '';
    }
    if (this.g9cSt === 'go') this.g9cAssureReturn();
    if (this.g9cSt === 'go' && this.m.lastHitter === 'player') {
      this.m.autoPlay = false;
      this.g9cSt = 'done';
    }
    return '';
  }

  /** (cambio 896) la T del rival (su línea de saque, espejo de la tuya): nivel 9, P1, el círculo de su SUPER SMASH */
  g9cRivalT() {
    return NET_X + (COURT.right - NET_X) * 0.538;
  }

  /** (cambio 894) joystick oculto por ¡COMBO PASIVA! (nivel 9, P1) */
  g9cCtrlHidden = false;

}
