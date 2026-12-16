/**
 * TEMA: DIRECTOR del tutorial: implementa TutorialHooks con guía (cada gancho = la condición o el bloque de antes de la escena, tal cual;
 *       paso 6, B1-B6: los ganchos del final, por grupo), onCreate / onCreateL8 (antes en MatchScene.create), tiene los niveles
 *       (l1, l2, l4…l9, l9c, sp, smash, gs) y el oscurecido (dim), y, desde el paso 6 (parte "guía"), lo que quedaba de la guía en la escena,
 *       movido tal cual: tickGuide (el texto de la guía de cada cuadro), guideCheckHits, guideServeBounce, guideBounce, guidePointEnd,
 *       guideDefensive, defGuided, guideMission, tutLowLevel, doingGuidePoint, guidedFirstReturn, tutNetGuard y los reinicios
 *       resetPoint (antes resetPointTutorial), resetPointRest (antes resetPointTutorialRest), resetPointRedo (antes resetPointTutorialRedo), resetMatch (antes resetMatchTutorial) y
 *       resetMatchUi (antes resetMatchGuideUi).
 * NO HACE: el guion de cada nivel (levels/), el oscurecido (GuideDim.ts), las lecciones del saque (guideServeLesson sigue en la escena: la
 *          usa el saque del partido) ni los avisos por nivel de los partidos sin guía (LevelIntros.ts). resetPointRest lee y limpia
 *          tutFlags (tutFlags.ts: las banderas que sobreviven al reinicio de la escena; las escriben el botón PRUEBA del COMBO rival y "saltar").
 * ESTADO PROPIO (private): ninguno; el estado de la guía sigue en la escena y en los niveles.
 * ESCRIBE COMPARTIDO: el estado de la guía (escena y niveles), la pelota, el bot, los controles y los textos por los métodos de la escena,
 *      como antes.
 * LEE: m.g*Point(), m.g*St (reenvíos), this.l*.…, m.guide, m.score, m.server, m.phase, m.lastHitter…
 * ETAPA del cuadro: 'tutorial' (stageTutorial -> this.tickGuide -> tickGuide), 'jugador', 'rival', el saque, los botes y los golpes (por los
 *      ganchos y los reenvíos de la escena). CICLO: resetMatch / resetMatchUi en MatchScene.init; resetPoint y resetPointRest en startPoint; resetPointRedo
 *      en guidePointEnd (siempre por los reenvíos de la escena, en el mismo lugar que antes).
 * CASOS: usuario ✔ · rival bot ✔ · rival online — (sin tutorial en red; los reinicios corren en todos los partidos, como antes).
 */
import type { MatchScene } from '../../MatchScene';
import type { BallState } from '../../../objects/Ball';
import type { Who, DuelState } from '../types';
import type { TutorialHooks, RemateCine, BotShot } from './TutorialHooks';
import { SP_LOB_CLOCK_MS, G5_RING_FROM, G6_FETCH_WAIT_MS, G6_ZOOM, G6_FOCUS_LIFT } from '../constants';
import { L1 } from './levels/L1';
import { L2 } from './levels/L2';
import { L4 } from './levels/L4';
import { SmashFlow } from './levels/SmashFlow';
import { GuideShared } from './levels/GuideShared';
import { GuideDim } from './GuideDim';
import { L5 } from './levels/L5';
import { L6 } from './levels/L6';
import { L7 } from './levels/L7';
import { L8 } from './levels/L8';
import { Scripted } from './levels/Scripted';
import { L9c } from './levels/L9c';
import { L9 } from './levels/L9';
import { COURT, HIT_MAX_Z, HIT_RANGE, NET_X, GRAVITY, SERVE, SHOT_SPEED } from '../../../config';
import { aimShot } from '../../../objects/Ball';
import { tapHint } from '../../../ui/guideFocus';
import { textStyle } from '../../../ui/theme';
import { VIEW, project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { missionDef, missionReward, type MissionId } from '../../../domain/matchMissions';
import { showMissionAlert } from '../../../fx/missionAlert';
import { LAT_C, clamp, L1_CUE_TEXT, L1_AIM_TEXT, L1_CUE_Y, L1_AIM_Y, L1_P1_TEXT_Y, L1_P1_TEXTS, SP_TEXT, G8_TEXT, G8_P1_TEXT_Y, G9_TEXT, G9C_TEXT, G9C_INTRO_UP, G7_TEXT, G6_TEXT, G6_STUN_Y, G5_RING_TEXT_Y, G6_INFO_Y, G6_USE_Y, G5_CIRCLE_Y, G6_RACKET_Y, G5_TEXT, G4_TEXT, GUIDE_TITLES, L2_DEF_AUTO_MS, GUIDE_HOLD_Z } from '../constants';
import { Y_MIN, Y_MAX, HALF_W } from '../lane';
import { newCombo } from '../../../logic/Combo';
import { tutFlags } from './tutFlags';
import { APEX_T, type ServeController } from '../../../logic/ServeController';
import { SERVE_CUE_S, L1_P2_PAUSE_LEAD_S } from '../constants';
import type { Actor } from '../types';
import Phaser from 'phaser';
import { INFERNO } from '../../../logic/InfernoDrive';

export class TutorialDirector implements TutorialHooks {
  constructor(private readonly m: MatchScene) {}
  /** (paso 6) los niveles ya separados (el resto sigue en la escena) */
  /** (paso 6) el SMASH guiado que comparten los niveles 5 y 6 */
  /** (paso 6) lo que comparten varios niveles (g4Unfreeze, spLate, spBotSpot) */
  /** (paso 6) el oscurecido de la guía (tickGuideDim, guideMsgDim) */
  readonly dim = new GuideDim(this.m);
  readonly gs = new GuideShared(this.m);
  readonly smash = new SmashFlow(this.m, this.gs);
  readonly l1 = new L1(this.m);
  readonly l2 = new L2(this.m);
  readonly l4 = new L4(this.m, this.gs);
  readonly l5 = new L5(this.m, this.smash, this.gs);
  readonly l6 = new L6(this.m, this.smash, this.gs);
  readonly l7 = new L7(this.m, this.l6, this.gs);
  readonly l8 = new L8(this.m, this.gs);
  readonly l9c = new L9c(this.m);
  readonly l9 = new L9(this.m, this.l8, this.l9c);
  /** puntos guiados (nivel 3 y el globo del nivel 2) */
  readonly sp = new Scripted(this.m, this.gs);

  playerFrozen() {
    const m = this.m;
    return (
      // (B1) antes en MatchScene.stagePlayer, al principio del ||
      this.l9.g9HeldBall ||
      this.l9c.g9cHold !== null ||
      this.l7.g7St === 'dash' ||
      (this.smash.g5Sm() && (this.smash.g5St === 'charge' || this.smash.g5St === 'drop' || this.smash.g5St === 'circle' || this.smash.g5St === 'spwait' || this.smash.g5St === 'spcine' || this.smash.g5St === 'botsp')) ||
      this.l8.g8ControlsBlocked() ||
      this.l8.g8Held() || // (cambio 985) nivel 8, P1: tomado bajo la T mientras llega la pelota del rival
      this.l5.g5LobWait() ||
      this.l9c.g9cServeHold() || this.l9.g9SpecialReady() ||
      (this.l9.g9Point() && (this.l9.g9St === 'feed' || this.l9.g9St === 'racket') && m.lastHitter === 'bot' && m.phase === 'rally') ||
      (this.sp.spSt === 'hold' && !!this.sp.spKind()) ||
      (this.l4.g4Point() === 0 && (this.l4.g4St === 'wait' || this.l4.g4St === 'cine')) ||
      (this.l4.g4Point() === 1 && this.l4.g4St === 'pre') ||
      (this.l6.g6Point() !== null && (this.l6.g6St === 'uwait' || this.l6.g6St === 'bulti' || this.l6.g6St === 'rpause')) || (this.l7.g7Point() !== null && (this.l7.g7St === 'charge' || this.l7.g7St === 'lmsg' || this.l7.g7St === 'dwait' || this.l7.g7St === 'duel3' || this.l7.g7St === 'bsm')) ||
      (this.sp.spKind() === 'defspecial' && (this.sp.spSt === 'fed' || (this.sp.spSt === 'defwait' && !this.sp.spDefRunning))) ||
      this.l1.l1HideControls() ||
      (m.guide === 'first' && m.score.played === 0 && this.l1.guideMove === 3 && this.l1.guideRally.st === 'fly')
    );
  }

  botFrozen() {
    const m = this.m;
    const g9BotWaiting = this.l9.g9Point() && !this.l9.g9RacketChase(); // la misma cuenta que hace la etapa 'rival'
    return (
      this.l8.g8BotScripted() || this.l9c.g9cHold !== null || // (cambio 976) antes en MatchScene.stageRival, delante de este gancho
      this.l1.guideBotFrozen() || this.l1.guideBotServeFrozen() || (m.guide === 'spin' && (m.score.played === 0 || this.l2.practicingReturns() || this.l2.l2Won)) || (!!this.sp.spKind() && !this.sp.spBotFree()) || this.l4.g4Point() !== null || (this.l5.g5Point() !== null && !(this.l5.g5Point() === 4 && this.smash.g5St === 'botlob')) || this.l6.g6BotScripted() || this.l7.g7BotScripted() ||
      g9BotWaiting || this.l9c.g9cBotStill() || this.l9c.g9cSteering() || this.l9c.rtestBotWaits()
    );
  }

  abilityLock() {
    const m = this.m;
    const g5SpReady = this.l5.g5Point() === 3 && this.smash.g5St === 'spwait' && m.time.now - this.l5.g5At >= SP_LOB_CLOCK_MS;
    const g6Lock = (this.l6.g6Point() === 1 || this.l6.g6Point() === 2) && !(this.l6.g6Point() === 1 && this.l6.g6St === 'uwait' && this.l6.g6UltiGate());
    const g7Lock = (this.l7.g7Point() !== null && !this.l7.g7DashReady()) || this.l9c.g9cLocked();
    return (!!this.sp.spKind() && !this.sp.spDefWait()) || this.l4.g4LockAbilities() || (this.l5.g5Point() !== null && !g5SpReady) || g6Lock || g7Lock;
  }

  tapBlocked() {
    return this.l8.g8ControlsBlocked() || this.l9.g9Point() || this.l9c.g9cLocked();
  }

  chargeBlocked() {
    const m = this.m;
    // (B2) antes en MatchScene.toggleCharge, justo antes de este gancho: nivel 5, cargar solo cuando se pide (el toque del REMATE sí pasa)
    if (this.smash.g5Sm() && !m.remateCine && (this.smash.g5St !== 'charge' || m.charging)) return true;
    if (this.l4.g4Point() !== null && (!this.l4.g4ChargeOk() || m.charging)) return true;
    if ((this.l6.g6Point() === 1 || this.l6.g6Point() === 2) && !m.remateCine) return true;
    if (this.l7.g7Point() !== null && !this.l7.g7ChargeOk()) return true;
    return ((this.sp.spSt === 'approach' || this.sp.spSt === 'hold' || this.sp.spSt === 'defwait' || this.sp.spSt === 'approach2') && !!this.sp.spKind()) || this.sp.spSpecialLock();
  }

  defensive() {
    return this.guideDefensive();
  }

  onServeBounce() {
    return this.guideServeBounce();
  }

  onBounce() {
    return this.guideBounce() ? ('handled' as const) : null;
  }

  ballHeld() {
    return this.l9c.g9cHold !== null || this.l9c.g9cScripted(); // (B2) g9cHold estaba antes en MatchScene.checkHits
  }

  serveRestGuided() {
    return this.guidedFirstReturn();
  }

  blockHits(s: BallState) {
    return this.guideCheckHits(s);
  }

  dropZeroAllowed() {
    return this.m.guide !== 'spin';
  }

  comboCorner() {
    return this.l9c.g9cPoint();
  }

  autoRallyFast() {
    return this.l9c.g9cPoint() && this.l9c.g9cSt === 'auto';
  }

  onPointEnd(w: Who, reason: string) {
    return this.guidePointEnd(w, reason) ? ('retry' as const) : ('continue' as const);
  }
  /** (paso 4) reinicio: estado de la guía del tutorial al empezar el partido (la escena se reutiliza). Antes, líneas de init (mismo orden, mismo lugar). */
  resetMatch() {
    this.l1.guideMove = 0;
    this.l1.guideReadyAt = 0;
    this.l2.level2PauseArmed = false;
    this.l2.l2Freeze = null;
    this.l2.l2Lock = false;
    this.l2.l2Won = false;
    this.l2.l2DefUsed = false;
    this.l2.l2Running = false;
    this.l1.guideRally = { k: 0, st: 'serve' };
    this.l1.l1AtTop = false; // (cambio 836) la escena se reutiliza: el nivel 1 empieza sin la pelota arriba
    this.m.bot?.ch?.setForceBackhand(false);
    this.l1.l1TossWait = false;
    this.l2.guidePracticeStep = 0;
    this.m.winGoalShown = false;
    this.m.guideNotice = '';
    this.m.guideText = undefined;
    this.l8.g8DescTitle = undefined;
    this.m.guideZone = undefined;
    this.m.guideDim = undefined;
    this.l9c.g9cCtrlHidden = false; // (cambio 894)
    // (cambio 976, usuario) lo que podía traer un valor de un partido anterior (la escena se reutiliza; antes solo lo limpiaba startPoint o nadie)
    this.l6.g6CamK = 0; // zoom del nivel 6 (g6Zoom mira g6Point: con esto ya no deja zoom viejo)
    this.l2.l2AimPause = 'none'; // pausa del saque (apuntar) del nivel 1
    this.smash.g6Smash = false; // SMASH guiado (g5Sm) y su paso
    this.smash.g5St = 'serve';
    this.l8.g8PushAt = null; // empujón de la ZONA del nivel 8 (g8BotScripted)
    this.l8.g8PushHold = null;
    this.l8.g8HiddenControls = null; // controles ocultos del nivel 8 (los objetos viejos ya no existen)
    this.l9c.g9cHold = null; // pelota del COMBO del nivel 9
  }
  /** (paso 4) reinicio: dibujos de la guía del tutorial (cuadros, check, mano, poses del bot). Antes, líneas de init (mismo orden, mismo lugar). */
  resetMatchUi() {
    this.m.guideZonePts = [];
    this.m.guideZoneSuccess = undefined;
    this.m.guideCheckObjs = [];
    this.m.guideHand = undefined;
    this.m.guideTapBox = undefined;
    this.l1.guideBotPose = [];
  }
  /**
   * (paso 5) el DEFENSIVO en la guía (antes, las primeras líneas de activateDashCore, tal cual): lo que devuelve el DEFENSIVO, o null si la
   * guía no decide. Lo llama TutorialDirector.defensive
   */
  guideDefensive(): boolean | null {
    if (this.l8.g8ControlsBlocked() || this.l9.g9Point()) return false;
    if (this.l2.l2Freeze) return this.l2.l2Dash();
    // (29-11-2026, usuario) nivel 2, P1: el DEFENSIVO SOLO cuando sale la instrucción (pelota congelada); antes, bloqueado (usarlo antes dejaba un bug)
    if (this.l2.l2DefLocked()) return false;
    if (this.l4.g4Point() !== null || this.l5.g5Point() !== null) return false; // (26-11-2026) niveles 4 y 5 guiados: sin DEFENSIVO
    if (this.l6.g6Point() === 1 || this.l6.g6Point() === 2) return false; // (27-11-2026) nivel 6, P2 y P3: sin DEFENSIVO
    if (this.l7.g7Point() !== null) return this.l7.g7Dash(); // (27-11-2026) nivel 7: solo el de las pausas (su SMASH en el P1, su globo en el P3)
    if (this.sp.spKind()) return this.sp.spKind() === 'defspecial' && this.sp.spSt === 'defwait' ? this.sp.spDefDash() : false; // (26-11-2026, usuario) puntos guiados: sin DEFENSIVO, salvo el del nivel 3, P4
    return null;
  }
  /** (paso 4) reinicio: tutorial (niveles 2 a 9): estado de cada guía al empezar el punto. Sigue en startPoint, justo después, resistShieldClear() (COMBO de RESISTENCIA): quedó en su lugar. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  resetPoint(secondServe: boolean) {
    if (!secondServe) this.l2.guidePracticeStep = 0;
    this.l2.l2Freeze = null;
    this.l2.l2Won = false;
    this.l2.l2DefUsed = false;
    this.l2.l2Running = false;
    this.l2.l2Lock = false; // (25-11-2026) nivel 2: quieto solo tras tu devolución (el bot te tira al otro lado)
    this.l2.l2Stage = 'serve';
    this.l2.l2Hold = null;
    this.l2.l2ServeAt = this.m.time.now + 1400;
    this.l2.l2AimRelease();
    this.l2.l2AimPause = 'none';
    this.sp.spSt = 'serve';
    this.sp.spBotPin = null;
    this.gs.spLate = false;
    this.sp.spDefVel = null;
    this.sp.spDefRunning = false;
    this.l4.g4Reset();
    this.l5.g5Reset();
    this.l6.g6Reset();
    this.l7.g7Reset();
    this.l8.g8Reset();
    this.l9.g9St = 'serve';
    this.l9c.g9cHold = null;
  }
  /**
   * (paso 5) fin de punto en la guía (antes, en pointTo, tal cual): repite el punto, lo deja seguir o lo resuelve el guion. true = pointTo
   * termina ahí (antes `return`). Lo llama TutorialDirector.onPointEnd
   */
  guidePointEnd(w: Who, reason: string): boolean {
    if (this.l2.practicingReturns()) {
      // (25-11-2026, usuario) DOBLE FALTA en la práctica: no hay pelota que devolver (antes el bot "respondía" el saque fallado y
      // quedaban dos pelotas): se repite el saque desde el primero
      if (reason === 'DOBLE FALTA') {
        this.m.state.setPhase('pointover', 'TutorialDirector.guidePointEnd');
        this.m.state.setFaults(0, 'TutorialDirector.guidePointEnd');
        this.m.time.delayedCall(1100, () => this.m.startPoint(false));
        return true;
      }
      this.l2.feedPracticeReturn();
      return true;
    }
    if (this.sp.spRetry(w)) return true;
    if (this.l4.g4Retry(w)) return true;
    if (this.l6.g6Retry(w)) return true; // (27-11-2026, usuario) nivel 6 guiado
    if (this.l7.g7Retry()) return true; // (27-11-2026, usuario) nivel 7 guiado
    if (w === 'player' && this.guidedFirstReturn() && !this.m.serving) {
      this.m.holdGuidedServeRest();
      return true;
    }
    if (this.l8.g8Retry(w)) return true; // (27-11-2026, usuario) nivel 8 guiado
    // (02-12-2026, usuario: "si perdemos el P1 por doble falta no se muestra el tutorial") P1 (COMBO): punto sin terminar el guion o perdido
    // (doble falta, pelota fuera…): REPITAMOS EL PUNTO, como en el P2
    const g9cRedo = this.l9c.g9cPoint() && (this.l9c.g9cSt !== 'done' || w === 'bot');
    if (g9cRedo) {
      this.resetPointRedo();
    }
    if ((this.l9.g9Point() && !this.m.bot.launched) || g9cRedo) {
      this.m.state.setPhase('pointover', 'TutorialDirector.guidePointEnd');
      this.m.state.setFaults(0, 'TutorialDirector.guidePointEnd');
      const h = this.m.headPos(this.m.player);
      this.m.popText(h.x, h.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 34);
      this.m.time.delayedCall(1300, () => this.m.startPoint());
      return true;
    }
    if (this.l5.g5Retry()) return true; // (26-11-2026, usuario) nivel 5 guiado sin terminar // (26-11-2026, usuario) nivel 4 guiado sin terminar: OTRA VEZ // (25-11-2026, usuario) punto guiado sin terminar: el bot la tira otra vez
    return false;
  }
  /** (paso 4) reinicio: nivel 9, P1: se repite el punto (sin reloj, pausa ni AUTO). Antes, líneas de pointTo (mismo orden, mismo lugar). */
  private resetPointRedo() {
    this.l9c.g9cClock?.destroy();
    this.l9c.g9cClock = undefined;
    this.l9c.g9cHold = null;
    this.m.autoPlay = false;
  }
  /**
   * (paso 5) bote del SAQUE en su cuadro durante la guía (antes, el principio del else-if de handleBounce, tal cual). true = lo hizo la guía.
   * Lo llama TutorialDirector.onServeBounce
   */
  guideServeBounce(): boolean {
    if (this.l4.g4Point() === 0 && this.m.server === 'player') this.l4.g4St = 'fly'; // (26-11-2026, usuario) nivel 4, P1
    else if (this.l5.g5Point() !== null && this.m.server === 'player') this.smash.g5St = 'fly'; // (26-11-2026, usuario) nivel 5
    else if (this.l6.g6Point() === 1 && this.m.server === 'player') this.l6.g6St = 'fly'; // (27-11-2026, usuario) nivel 6, P2
    else if (this.l7.g7Point() !== null && this.m.server === 'player') this.l7.g7St = 'fly'; // (27-11-2026, usuario) nivel 7
    else if (this.sp.spKind() && this.m.server === 'player') this.sp.spSt = 'fly'; // (25-11-2026, usuario) punto guiado: tu saque va al bot (tickScripted)
    else if (this.l2.practicingReturns() && this.m.server === 'player') {
      // (25-11-2026, usuario) nivel 2, P1: tu saque va al bot (tickGuide 'fly') y te tira fuerte al otro lado (quieto: solo queda el DEFENSIVO)
      if (this.m.guide === 'spin') { this.l2.l2Stage = 'fly'; this.l2.l2Lock = true; }
      else this.l2.feedPracticeReturn();
    }
    else return false;
    return true;
  }
  /**
   * (paso 5) bote en el peloteo durante la guía, niveles 1 y 2 (antes, en handleBounce tras el saque, tal cual). true = handleBounce
   * termina ahí (antes `return`). Lo llama TutorialDirector.onBounce
   */
  guideBounce(): boolean {
    const s = this.m.ball.s;
    // (25-11-2026, usuario) nivel 2: el tiro esquinado del bot bota en tu lado y el tiempo se para (pausa del DEFENSIVO)
    // (se arma en el bote y se para cuando la pelota ya se levanta: tickGuide)
    if (this.m.guide === 'spin' && this.l2.practicingReturns() && this.l2.l2Stage === 'fed' && this.m.lastHitter === 'bot' && s.x < NET_X && this.m.bounces === 0) this.l2.level2PauseArmed = true;
    if (this.m.guide === 'first' && this.m.score.played === 0) {
      const r = this.l1.guideRally;
      // tu golpe va derecho a la raqueta del bot (tickGuide la detiene en lo alto de su bote, delante de él): su bote no cuenta
      if (this.l1.guideMove === 3 && r.st === 'fly') {
        if (s.x > NET_X) r.bounced = true;
        return true;
      }
      if (this.l1.guideMove === 3 && r.st === 'wait') return true;
      // (10-12-2026) Nivel 1 P1: el primer bote del saque del bot arma la pausa guiada;
      // no debe entrar aquí como pelota no alcanzada y producir un segundo golpe inmediato.
      if (this.l1.guideMove === 3 && r.st === 'serve' && this.m.lastHitter === 'bot' && this.m.bounces > 0) return true;
      // no le pegaste (dio 2 botes en tu lado): el bot la tira otra vez al mismo sitio
      if (this.l1.guideMove === 3 && (r.st === 'serve' || r.st === 'feed') && this.m.bounces > 0) {
        this.l1.guideFeed(this.l1.guideRallyZone(Math.max(1, r.k)));
        r.st = 'feed';
        return true;
      }
    }
    if (this.m.guide === 'first' && this.m.score.played === 2 && this.m.lastHitter === 'player' && this.m.bounces > 0) {
      this.l1.guideDirectReturn();
      return true;
    }
    return false;
  }
  /**
   * (paso 5) golpes en la guía (antes, en checkHits tras el saque, tal cual): true = checkHits termina ahí (antes `return`). Lo llama
   * TutorialDirector.blockHits
   */
  guideCheckHits(s: BallState): boolean {
    if (this.guidedFirstReturn()) {
      if (s.x >= this.m.rivalWallLimit() - 30 || s.y <= Y_MIN + 18 || s.y >= Y_MAX - 18) this.m.holdGuidedServeRest();
      return true;
    }
    if (this.l9.g9Point()) {
      this.l9.g9CheckHit();
      return true;
    }
    if (this.m.guide === 'first' && this.m.score.played <= 2 && this.l1.guideHits()) return true;
    if (this.l4.g4Point() !== null && this.l4.g4BlockHits()) return true; // (26-11-2026, usuario) nivel 4 guiado
    if (this.smash.g5Sm() && this.l5.g5BlockHits(s)) return true; // (26-11-2026, usuario) nivel 5 guiado (y el SMASH del nivel 6)
    if (this.l6.g6BlockHits()) return true; // (27-11-2026, usuario) nivel 6 guiado
    if (this.l7.g7BlockHits()) return true; // (27-11-2026, usuario) nivel 7 guiado
    if (this.sp.spKind() && this.sp.spBlockHits(s)) return true; // (25-11-2026, usuario) puntos guiados: globo, cortita, remate, ESPECIAL del rival
    // (25-11-2026, usuario) nivel 2, P2: el saque del bot quieto en el aire; al llegar le pegas y va al bot
    if (this.m.guide === 'spin' && this.l2.practicingReturns() && this.l2.l2Stage === 'held') {
      if (this.m.inReach(this.m.player, s, HIT_RANGE, HIT_MAX_Z * 1.3)) { // (25-11-2026, usuario) antes 1,7: golpeaba muy antes de llegar
        this.l2.l2Hold = null;
        this.m.playerHit();
        aimShot(s, this.m.bot.x - 200, this.m.bot.y, 620, 24);
        this.l2.l2Stage = 'fly';
        this.l2.l2Lock = true; // te quedas quieto: el bot te tirará al otro lado
      }
      return true;
    }
    if (this.l2.practicingReturns()) {
      const limit = this.l2.practiceChargeLimit();
      const aim = this.m.shotFromJoystick();
      const directionReady = this.m.score.played === 1 || (this.l2.guidePracticeStep === 0 ? aim === 'lob' : aim === 'left' || aim === 'right');
      if (limit && this.m.charging && this.m.charge >= limit && directionReady && s.vx < 0 && this.m.inReach(this.m.player, s)) this.m.playerHit();
      return true;
    }
    return false;
  }
  /**
   * (25-11-2026, usuario) tutorial antes del DUELO RED (nivel 11): si subes a la RED, el rival NO te gana el peloteo (antes: voleas
   * infinitas, sobre todo con los dos en la red): su golpe se va fuera / a la red y no se devuelve. Ni en los golpes guiados ni con su ESPECIAL.
   */
  doingGuidePoint() {
    // (02-12-2026, usuario) el P1 del nivel 9 (COMBO) también es guiado: todas las pelotas entran. Sin esto corrían la cuenta de la
    // DESCONCENTRACIÓN (sigue en las pausas y en 0 el que golpea falla), la guardia de red del tutorial (tutNetGuard: el rival falla
    // si te acercas a la red) y el duelo en la red; el rival tiraba fuera su devolución
    if (this.l9.g9Point() || this.l9c.g9cPoint()) return true;
    if (this.m.guide === 'l4') return this.m.score.played < 3; // (26-11-2026, usuario) nivel 4 guiado
    if (this.m.guide === 'l7') return this.m.score.played < 3; // (27-11-2026) nivel 7 guiado: sin reloj del peloteo (pausas largas)
    return this.m.guide === 'first' ? this.m.score.played < 3 : this.m.guide === 'spin' ? this.l2.practicingReturns() : this.m.lessonPractice();
  }
  /** Primer resto guiado del rival en los niveles 8 y 9. */
  guidedFirstReturn() {
    return (this.l8.g8Point() === 0 || (this.l9.g9Point() && this.l9.g9St === 'serve')) && this.m.phase === 'rally' && this.m.lastHitter === 'player' && this.m.shotsThisPoint === 1;
  }
  guideMission(id: MissionId, alertTitle?: string) {
    if (this.m.missions.done.includes(id)) return;
    if (this.m.tutMissions && !this.m.tutMissions.includes(id)) return;
    this.m.missions.done.push(id);
    const mission = missionDef(id);
    // (27-11-2026, usuario) nivel 6, P2: el aviso no salta durante la ULTI ni el zoom al rival: espera al siguiente punto
    if ((this.l6.g6Point() === 1 && ['ucine', 'ufly', 'stunp', 'smash'].includes(this.l6.g6St)) || (this.l7.g7Point() === 1 && (this.l7.g7St === 'duel' || this.l7.g7St === 'end2'))) { // (27-11-2026) nivel 7: Gana un Duelo, tras el punto
      this.l6.g6AlertQ.push(() => showMissionAlert(this.m, alertTitle ?? mission.title, missionReward(mission)));
      return;
    }
    showMissionAlert(this.m, alertTitle ?? mission.title, missionReward(mission));
  }
  tickGuide() {
    if (!this.m.guide) return;
    this.m.keepCheckBehind();
    // (26-11-2026, usuario) nivel 5, P3: con el reloj del ESPECIAL, joystick bloqueado
    this.m.joy.setLocked((this.l1.l1PreServe() && !this.l1.l1AtTop) || this.l9c.g9cLocked() || this.l9.g9SpecialReady() || (this.m.guide === 'spin' && this.l2.l2Lock) || this.sp.spSpecialLock() || (this.l5.g5Point() === 3 && (this.smash.g5St === 'spwait' || this.smash.g5St === 'spcine')) || (this.l6.g6Point() === 1 && this.l6.g6St === 'uwait') || (this.l6.g6Point() === 2 && this.l6.g6St === 'rpause')); // (27-11-2026) nivel 6, P3: quieto con el reloj de la raqueta
    // (26-11-2026, usuario) nivel 4, P2: sin DEFENSIVO ni ESPECIAL a la vista (solo se ve cómo funciona el CARGANDO)
    if (this.l4.g4Point() === 1) {
      this.m.ui.set('guide:l4', { dash: false, smash: false }); // (paso 7, B)
      this.l4.g4HidBtns = true;
    } else if (this.l4.g4HidBtns && !this.m.serveUiOn()) {
      this.l4.g4HidBtns = false;
      this.m.ui.release('guide:l4');
    }
    // (25-11-2026, usuario) nivel 1, P2/P3: al lanzar la pelota desaparece el botón de SAQUE DIRECTO (pantalla limpia para leer); después del reloj se golpea tocando
    if (this.m.aimPausePoint() && this.m.phase === 'toss') {
      // P3 (saque directo): tras el reloj el botón vuelve (se golpea con él)
      const want = this.l2.l2AimPause === 'wait' && this.m.guideServeLesson() === 'direct';
      // (paso 7, B) por el árbitro: oculto mientras no toque; al volver, lo que diga el saque (el estado base)
      if (want) this.m.ui.release('guide:serveAim');
      else this.m.ui.set('guide:serveAim', { serveNormal: false });
      // (25-11-2026, usuario) la mano también se va al lanzar; vuelve con el botón / el cuadro tras el reloj
      if (this.l2.l2AimPause !== 'wait' && this.m.guideHand) {
        this.m.guideHand.destroy();
        this.m.guideHand = undefined;
      }
    } // (25-11-2026, usuario) nivel 2: se ve que el joystick está bloqueado
    let text = '';
    let zone: ReturnType<MatchScene['guideZoneRect']> | null = null;
    // (26-11-2026, usuario) nivel 1, al empezar (pausa del joystick, antes de su saque): el sprite del rival QUIETO (sin animarse)
    const holdBot = this.m.guide === 'first' && this.m.score.played === 0 && this.l1.guideMove < 3 && !this.m.entering && this.m.phase !== 'intro' && this.m.phase !== 'toss'; // (cambio 827) su lanzamiento se ve entero
    if (holdBot) {
      for (const sp of spritesIn(this.m.bot.ch)) if (sp.anims?.isPlaying && !sp.anims.isPaused) sp.anims.pause();
      this.m.botPoseHeld = true;
    } else if (this.m.botPoseHeld) {
      this.m.botPoseHeld = false;
      // (cambio 820, usuario) P1: el saque del rival espera quieto en el frame 3 hasta su golpe; esta suelta de la pausa del inicio lo
      // reanudaba al empezar el lanzamiento y el clip corría entero antes del golpe
      if (!this.m.bot.ch.serveHeld()) for (const sp of spritesIn(this.m.bot.ch)) if (sp.anims?.isPaused) sp.anims.resume();
    }
    if (this.m.guide === 'first' && this.m.score.played === 0 && (this.m.phase === 'serve' || this.m.phase === 'toss' || this.m.phase === 'rally')) {
      // (25-11-2026, usuario) 1) izquierda (check) 2) derecha (misión) 3) el bot saca a tu derecha y le pegas 4) te la tira arriba a la
      // izquierda, 5) arriba a la derecha y 6) a todo el rectángulo de abajo (misión). Ese último golpe es punto tuyo.
      const step = this.l1.guideMove;
      const r = this.l1.guideRally;
      const p = this.m.player;
      // (cambio 827, usuario) terminan de caminar los dos y el rival SACA normal (la pelota sube, frames 1-3); tú quieto y sin instrucción.
      // Con la pelota arriba y el rival en el frame 3, la pantalla queda en pausa (l1EarlyServeHold) y sale MUEVE EL JOYSTICK A LA DERECHA
      if (step < 3 && this.m.phase === 'serve' && this.m.server === 'bot' && this.m.serveCtl.state === 'POSITIONING' && !this.m.entering) {
        this.l1.l1AtTop = false;
        this.l1.l1TossWait = false;
        this.m.botPlan.pressAt = Math.max(0, SERVE.tossVz / GRAVITY - this.m.bot.ch.serveContactDelay());
        this.m.beginToss('normal');
      }
      // (25-11-2026, usuario) empiezas a la izquierda: 1) a la DERECHA (check) 2) el bot saca a tu IZQUIERDA y vas allí (check + misión)
      if (this.l1.l1PreServe() && !this.l1.l1AtTop) {
        // (cambio 827) el rival está lanzando: sin instrucción y tú quieto (joystick bloqueado) hasta que la pelota llegue arriba
      } else if (step <= 1) {
        zone = this.m.guideZoneRect(0, 1);
        text = 'MUEVE EL JOYSTICK A LA DERECHA';
        p.y = clamp(p.y, COURT.top + 24, COURT.bottom - 24);
        p.x = clamp(p.x, COURT.left - 68, zone.x1 - 14);
        if (this.m.inGuideZone(zone)) {
          this.m.guideCheck(zone);
          zone = null;
          text = '';
          // El rival debe arrancar apenas el cuadro cambia a verde; no dejar una espera adicional de preparación.
          this.l1.guideReadyAt = this.m.time.now;
          this.l1.guideMove = 2;
        }
      } else if (step === 2) {
        if (this.m.time.now >= this.l1.guideReadyAt) {
          this.l1.guideMove = 3;
          this.l1.guideRally = { k: 0, st: 'serve' };
          // (25-11-2026, usuario) el bot le pega en lo MÁS ALTO del lanzamiento (contacto = cuando la pelota deja de subir)
          this.m.botPlan.pressAt = Math.max(0, SERVE.tossVz / GRAVITY - this.m.bot.ch.serveContactDelay());
          this.m.beginToss('normal');
        }
      } else if (r.k === 0) {
        // (25-11-2026, usuario) el saque del bot: tras su bote la pelota se QUEDA QUIETA (en lo alto del bote) hasta que llegues a ella
        const s = this.m.ball.s;
        // (25-11-2026, usuario) se queda pegada JUSTO tras el bote (sube un poco, sin avanzar mucho: sigue en el cuadro)
        // (25-11-2026, usuario) avanza tras el bote hasta CASI el final del cuadro de saque (la línea de saque) y ahí se pega
        if (r.st === 'serve' && !this.m.serving && this.m.bounces > 0 && (s.x <= this.m.guideServiceLine() - 60 || (s.vz <= 0 && s.z <= GUIDE_HOLD_Z))) { // (25-11-2026, usuario) avanza un poco más (pasa la línea de saque): no choca con el texto
          r.st = 'held';
          r.hold = { x: s.x, y: s.y, z: Math.max(GUIDE_HOLD_Z, s.z) };
          // (25-11-2026, usuario) tiempo pausado tras SU SAQUE: el bot se queda quieto en la pose que tenga en ese momento (no la del golpe)
          this.l1.guideBotPose = spritesIn(this.m.bot.ch).map((sp) => ({ sp, key: sp.texture.key, frame: sp.frame.name }));
          for (const q of this.l1.guideBotPose) q.sp.anims?.pause();
        }
        if (r.st === 'held') {
          for (const q of this.l1.guideBotPose) {
            if (!q.sp.active) continue;
            if (q.sp.anims?.isPlaying && !q.sp.anims.isPaused) q.sp.anims.pause();
            if (q.sp.texture.key !== q.key || q.sp.frame.name !== q.frame) q.sp.setTexture(q.key, q.frame);
          }
        }
        if (r.st === 'held' && r.hold) {
          s.x = r.hold.x;
          s.y = r.hold.y;
          s.z = r.hold.z;
          s.vx = s.vy = s.vz = 0;
          text = 'MUEVE EL JOYSTICK HACIA LA PELOTA';
        }
      } else if (r.k >= 1 && r.st !== 'done') {
        const target = this.l1.guideRallyZone(r.k);
        // (cambio 847, usuario) mientras tu pelota va al rival (fly): quieto y sin instrucción; el cuadro y IZQUIERDA / ARRIBA salen con la pausa (wait)
        if (r.st === 'wait') zone = target;
        // (25-11-2026, usuario) primero solo izquierda/derecha (arriba/abajo, más adelante)
        text = r.st === 'fly' ? '' : r.k <= 1 ? 'MUEVE EL JOYSTICK A LA IZQUIERDA' : 'MUEVE EL JOYSTICK HACIA ARRIBA';
        const s = this.m.ball.s;
        // (25-11-2026, usuario) la que te tira el bot se QUEDA QUIETA en el cuadro (en lo alto de su bote) hasta que le pegues, como el saque
        if (r.st === 'feed' && this.m.bounces > 0 && s.x < NET_X && (s.x <= target.x0 + (target.x1 - target.x0) * 0.2 || s.vz <= 0)) {
          r.st = 'held';
          r.hold = { x: s.x, y: s.y, z: Math.max(GUIDE_HOLD_Z, s.z) };
        }
        if (r.st === 'held' && r.hold) {
          s.x = r.hold.x;
          s.y = r.hold.y;
          s.z = r.hold.z;
          s.vx = s.vy = s.vz = 0;
          text = 'MUEVE EL JOYSTICK HACIA LA PELOTA';
        }
        // (25-11-2026, usuario) la pelota llega a la raqueta del bot: él se queda QUIETO en la pose del golpe y la pelota, quieta, hasta que
        // llegues al cuadro; entonces le pega
        // (se para en lo alto del bote en su campo, o antes de tocarle: si llegara a su cuerpo, contaría como punto)
        if (r.st === 'fly' && ((r.bounced && s.vz <= 0) || s.x >= this.m.bot.x - 90)) {
          r.st = 'wait';
          r.hold = { x: s.x, y: s.y, z: Math.max(20, s.z) };
          // (cambio 822, usuario) en la pausa el rival queda en su POSE DE CARGA (raqueta atrás), no en el frame del golpe: el golpe se ve
          // de verdad al soltar la pausa (guideFeed). En nivel 1 y 2 solo la pose del sprite, sin el efecto de CARGANDO GOLPE (botChargeTick).
          this.m.bot.ch.facing = -1;
          this.m.bot.ch.setForceBackhand(true); // (cambio 846, usuario) en esta pausa, su pose de carga de REVÉS (golpes-4), y golpea con ella
          this.m.bot.ch.setCharging(true);
          this.l1.l1WaitAt = this.m.time.now;
        }
        if (r.st === 'wait') {
          // (02-12-2026, usuario) en la pausa el rival QUIETO: su pose de cargar congelada (como el nivel 4) hasta que llegas al cuadro
          if (this.m.time.now - this.l1.l1WaitAt > 300) this.m.bot.ch.freezePose();
          const h = r.hold ?? { x: this.m.bot.x - 30, y: this.m.bot.y, z: 40 };
          s.x = h.x;
          s.y = h.y;
          s.z = h.z;
          s.vx = s.vy = s.vz = 0;
          if (this.m.inGuideZone(target)) {
            this.m.bot.ch.releaseFollowThrough();
            this.m.guideCheck(target);
            // (cambio 822) el golpe sale DESDE la pose de carga (swing con la guardia recién puesta); después se suelta la carga
            for (const sp of spritesIn(this.m.bot.ch)) if (sp.anims?.isPaused) sp.anims.resume();
            this.l1.guideFeed(target, true);
            this.m.bot.ch.setCharging(false);
            this.m.bot.ch.setForceBackhand(false);
            r.st = 'feed';
            zone = null;
          }
        }
      }
    } else if (this.l4.g4Point() !== null) {
      text = this.l4.tickG4();
    } else if (this.l5.g5Point() !== null) {
      text = this.l5.tickG5();
    } else if (this.l6.g6Point() !== null) {
      text = this.l6.tickG6(); // (27-11-2026, usuario) nivel 6 guiado
    } else if (this.l7.g7Point() !== null) {
      text = this.l7.tickG7(); // (27-11-2026, usuario) nivel 7 guiado
    } else if (this.l8.g8Point() !== null) {
      text = this.l8.tickG8(); // (27-11-2026, usuario) nivel 8 guiado
    } else if (this.l9.g9Point() || this.l9c.g9cPoint()) {
      text = this.l9.tickG9();
    } else if (this.sp.spKind()) {
      text = this.sp.tickScripted();
    } else if (this.m.guide === 'spin' && this.l2.practicingReturns()) {
      // (25-11-2026, usuario) nivel 2: primero SACAS (con su instrucción); el DEFENSIVO lo explica la pausa del entrenador
      // (25-11-2026, usuario) P2: saca el bot; su saque se queda quieto en lo alto del bote hasta que le pegas; tu devolución va al bot y él te
      // tira FUERTE al lado contrario (quieto: solo queda el DEFENSIVO)
      const bs0 = this.m.ball.s;
      if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) text = 'TU TURNO'; // (25-11-2026, usuario) P1: saque normal o directo
      if (this.l2.l2Stage === 'serve' && this.m.server === 'bot' && this.m.phase === 'serve' && this.m.serveCtl.state === 'POSITIONING' && this.m.time.now >= this.l2.l2ServeAt) this.m.beginToss('normal');
      if (this.l2.l2Stage === 'serve' && this.m.phase === 'rally' && !this.m.serving && this.m.bounces > 0 && this.m.lastHitter === 'bot' && bs0.vz <= 0) {
        this.l2.l2Stage = 'held';
        this.l2.l2Hold = { x: bs0.x, y: bs0.y, z: Math.max(25, bs0.z) };
      }
      if (this.l2.l2Stage === 'held' && this.l2.l2Hold) {
        Object.assign(bs0, this.l2.l2Hold);
        bs0.vx = bs0.vy = bs0.vz = 0;
        text = 'MUEVE EL JOYSTICK HACIA LA PELOTA';
      }
      // (25-11-2026, usuario) P1: el bot va a tu pelota y la devuelve cuando le llega (la misma, sin sacarla de su raqueta)
      if (this.l2.l2Stage === 'fly' && this.m.phase === 'rally' && this.m.steerBotToBall()) {
        this.l2.l2Stage = 'fed';
        this.l2.feedPracticeReturn(true);
      }
      // el tiro del bot ya botó en tu lado: al levantarse un poco, se para el tiempo (pelota en el aire, el bot en su golpe)
      const bs = this.m.ball.s;
      if (this.l2.level2PauseArmed && (bs.vz <= 0 || bs.z >= 25)) {
        this.l2.level2PauseArmed = false;
        this.l2.l2Freeze = { x: bs.x, y: bs.y, z: bs.z, vx: bs.vx, vy: bs.vy, vz: bs.vz };
        this.l2.l2FreezeAt = this.m.time.now;
        this.m.bot.ch.facing = -1;
        this.m.bot.ch.swing(true);
        this.m.bot.ch.holdFollowThrough(4);
      }
      if (this.l2.l2Freeze) {
        const f = this.l2.l2Freeze;
        bs.x = f.x;
        bs.y = f.y;
        bs.z = f.z;
        bs.vx = bs.vy = bs.vz = 0;
        text = this.l2.l2Running ? '' : 'USA EL DEFENSIVO';
        if (!this.l2.l2Running && this.m.time.now - this.l2.l2FreezeAt >= L2_DEF_AUTO_MS) this.l2.l2Dash(); // (25-11-2026, usuario) 15 s sin pulsarlo: lo usa solo
      }
    } else if (this.l2.practicingReturns() && this.m.phase === 'rally' && !this.m.serving) {
      if (this.m.score.played === 1) {
        text = this.l2.guidePracticeStep === 0 ? 'PULSA DEFENSIVO PARA LLEGAR A LA PELOTA' : 'TOCA EL LADO DERECHO PARA CARGAR AL 50 %';
      } else {
        text = !this.m.charging ? 'TOCA EL LADO DERECHO PARA CARGAR AL 100 %'
          : this.l2.guidePracticeStep === 0 ? 'JOYSTICK ARRIBA PARA EL GLOBO MÁXIMO' : 'JOYSTICK A UN LADO PARA EL TIRO MÁXIMO';
      }
    } else if (this.m.meServes && (this.m.phase === 'serve' || this.m.phase === 'toss')) {
      const lesson = this.m.guideServeLesson();
      const second = this.m.phase === 'toss';
      // (cambio 829, usuario) P2 explica las 6 zonas; P3 (saque directo), el DESTELLO
      if (this.l2.l2AimPause === 'on' || this.l2.l2AimPause === 'wait') text = lesson === 'direct' ? L1_CUE_TEXT : L1_AIM_TEXT;
      else if (lesson === 'tap') text = second ? '' : 'TOCA EL LADO DERECHO PARA SACAR'; // (cambio 841, usuario) sin 'GOLPEA / toca a la derecha otra vez': salía muy poco
      else if (lesson === 'direct') text = 'USA SAQUE DIRECTO'; // (25-11-2026, usuario) corto
      else if (lesson === 'spin') text = 'USA SAQUE CON EFECTO'; // (25-11-2026, usuario) corto; la mano sigue en el botón morado
    }
    const g8Blocked = this.l8.g8ControlsBlocked();
    this.l8.g8HideControls(g8Blocked || this.l1.l1HideControls()); // (cambio 836) nivel 1: ocultos hasta la primera instrucción
    this.l8.g8FreezeActor(this.m.player, this.l8.g8PausedPlayerSprites, g8Blocked || text === G9_TEXT.ulti || text === G9_TEXT.special || this.l9c.g9cServeHold()); // (02-12-2026, usuario) nivel 9, P1: quieto en ¡COMBO PASIVA! // (02-12-2026, usuario) nivel 9: quieto en un cuadro en USA LA ULTI y en ¡RIVAL SIN RAQUETA!
    // (02-12-2026, usuario) en TODAS las pausas el rival queda quieto en un cuadro. Además de las de siempre: nivel 1 APUNTA, nivel 2 su saque
    // parado, la pausa del aro del remate (niveles 5 y 6) y la explicación de la DESCONCENTRACIÓN (nivel 8, P2). Fuera a propósito: nivel 7
    // SUBE A LA RED (el rival corre a su red) y el aturdido del nivel 6 (en cámara lenta)
    // (cambio 832, usuario) nivel 1: en MUEVE EL JOYSTICK HACIA LA PELOTA (pelota quieta) el rival también QUIETO con su frame detenido
    const rivalPause = text === L1_AIM_TEXT || text === L1_CUE_TEXT || (this.m.guide === 'first' && text === 'MUEVE EL JOYSTICK HACIA LA PELOTA') || (this.m.guide === 'spin' && this.l2.l2Stage === 'held' && !!this.l2.l2Hold)
      || text === G5_TEXT.ring || text === G6_TEXT.ring || text === G8_TEXT.desc;
    const g9cResponsePause = this.l9c.g9cRivalStill();
    this.m.botPoseLocked = rivalPause || text === G8_TEXT.zone || text === G9_TEXT.special || text === G9_TEXT.ulti || g9cResponsePause;
    // En la pausa de la explicación del P1 no usamos freezePose(): ese método
    // cambia al frame quieto y borra el frame de respuesta que el rival ya tenía.
    this.l9c.g9cFreezeRivalPose(g9cResponsePause);
    this.l8.g8FreezeActor(this.m.bot, this.l8.g8PausedRivalSprites, this.m.botPoseLocked && !g9cResponsePause); // (02-12-2026, usuario) nivel 9, P1: el rival quieto en la pausa del COMBO // (02-12-2026, usuario) nivel 9, P2: el rival sin raqueta también quieto (y en la pausa de la ULTI, igual)
    // La pulsación solo existe en tutorial y solo mientras la pelota está realmente congelada.
    // Incluye P1 nivel 1, cuyo texto es distinto al resto: "MUEVE EL JOYSTICK HACIA LA PELOTA".
    const ballPauseInstruction = this.m.tutorial && (
      text === 'MUEVE EL JOYSTICK HACIA LA PELOTA' ||
      text === SP_TEXT.lobGo ||
      text === SP_TEXT.lob ||
      text === SP_TEXT.drop ||
      text === SP_TEXT.defensive ||
      text === G7_TEXT.net
    );
    this.m.tickBallPulse(ballPauseInstruction, text === G7_TEXT.net ? 1800 : 0); // SUBE A LA RED: la pelota late 2 veces
    this.m.dashBtn.setHint(!!this.l2.l2Freeze || this.sp.spDefWait() || this.l7.g7DashReady());
    this.m.dashBtn.setDepth(this.l2.l2Freeze || this.sp.spDefWait() || (this.l7.g7Point() !== null && this.l7.g7St === 'dwait') ? 5610 : 5000);
    const g9PowerHint = text === G9_TEXT.ulti || text === G9_TEXT.special;
    const powerButtonFocus = g9PowerHint || text === G6_TEXT.use;
    this.m.smashBtn.setDepth(powerButtonFocus || (this.l4.g4Point() === 0 && this.l4.g4St === 'wait') || (this.l5.g5Point() === 3 && this.smash.g5St === 'spwait') || (this.l6.g6Point() === 1 && this.l6.g6St === 'uwait') ? 5610 : 5000);
    // La ULTI de P2 y el ESPECIAL contra el rival sin raqueta deben quedar plenamente visibles sobre el oscurecido.
    if (powerButtonFocus) {
      this.m.ui.set('guide:focus', { focus: ['smash'] }); // (paso 7, B) visible aunque otro lo oculte
      this.m.smashBtn.setEnabled(true);
    } else this.m.ui.release('guide:focus'); // al irse el texto, el botón vuelve a lo que digan los demás (también su opacidad)
    if (zone) {
      this.m.guideZonePts = this.m.guideZonePoints(zone);
      this.m.guideZone ??= this.m.add.graphics().setDepth(1.5);
      this.m.drawGuideZone(this.m.guideZone.setVisible(true), this.m.guideZonePts, 0xffd23f);
    } else {
      this.m.guideZonePts = [];
      this.m.guideZone?.setVisible(false);
    }
    this.dim.tickGuideDim(text);
    // (25-11-2026, usuario) pausas del tutorial: el ambiente también se detiene
    // (26-11-2026, usuario) en TODA pausa del tutorial (con el oscurecido) el ambiente también se para: paseantes, espectadores, pájaro…
    const g4Pause = this.l4.g4Point() !== null && ['pre', 'approach', 'wait', 'cine', 'aim', 'charge3', 'lob3'].includes(this.l4.g4St);
    this.m.setAmbientPaused((this.m.guide === 'spin' && !!this.l2.l2Freeze) || (!!this.sp.spKind() && (this.sp.spSt === 'approach' || this.sp.spSt === 'hold' || this.sp.spSt === 'defwait' || this.sp.spSt === 'approach2')) || g4Pause || this.l2.l2AimPause === 'on' || this.l2.l2AimPause === 'wait' || (!!this.m.guide && !!this.m.guideDim?.visible));
    // (25-11-2026, usuario) el marcador se ve siempre, salvo con el oscurecido de una instrucción
    const hudA = this.l6.g6Zoom() || this.m.comboPause?.gesture ? 0 : this.m.guideDim?.visible ? 0.3 : 1; // (cambio 897) al deslizar la figura del COMBO, sin marcador // (27-11-2026, usuario) nivel 6: en el zoom al rival, sin marcador
    this.m.ui.set('guide:hud', { hud: hudA }); // (paso 7, C) el árbitro: la más baja gana; la vuelta suave tras el COMBO dividido la hace su fundido
    if (text === this.m.guideNotice) return;
    this.m.guideNotice = text;
    this.m.guideText ??= this.m.add.text(this.m.scale.width / 2, 320, '', { ...textStyle(27, '#fff3bb'), align: 'center', wordWrap: { width: this.m.scale.width - 56 } }).setOrigin(0.5).setScrollFactor(0).setDepth(6070);
    const split = GUIDE_TITLES.get(text);
    this.m.guideText.setText(split ? split[1] : text).setVisible(!!text);
    // (25-11-2026, usuario) MUEVE EL JOYSTICK A LA DERECHA: el joystick hace UNA pulsación hacia la derecha (un poco después de salir el texto, para que se vea)
    if (text === SP_TEXT.lob || text === SP_TEXT.drop) {
      const dir = text === SP_TEXT.drop ? 'down' : 'up';
      this.m.time.delayedCall(450, () => this.m.guideNotice === text && this.m.joy.pulse(dir));
    }
    if (this.m.guide === 'first' && (text === 'MUEVE EL JOYSTICK A LA DERECHA' || text === 'MUEVE EL JOYSTICK A LA IZQUIERDA' || text === 'MUEVE EL JOYSTICK HACIA ARRIBA')) {
      const dir: -1 | 1 | 'up' = text.endsWith('DERECHA') ? 1 : text.endsWith('ARRIBA') ? 'up' : -1;
      this.m.time.delayedCall(450, () => this.m.guideNotice === text && this.m.joy.pulse(dir));
    }
    // nivel 1: el aviso, grande y a media pantalla (sobre el oscurecido); los demás, arriba como siempre
    // (25-11-2026, usuario) nivel 1, saque del bot: "HACIA LA PELOTA" más arriba (no tapa la pelota)
    const upper = (this.m.guide === 'first' && this.m.score.played === 0 && this.l1.guideRally.k === 0 && text === 'MUEVE EL JOYSTICK HACIA LA PELOTA') || (this.m.guide === 'l3' && text === SP_TEXT.drop) || text === G5_TEXT.drop; // (10-12-2026) también el DROP SHOT del nivel 3; (26-11-2026) DROP SHOT 0 del nivel 5
    const l1p1 = this.m.guide === 'first' && this.m.score.played === 0 && L1_P1_TEXTS.has(text); // (cambio 840) todos alineados
    const g5y = (this.m.guide === 'l5' && this.l5.g5Point() !== null) || (this.m.guide === 'l6' && this.l6.g6Point() !== null) || (this.m.guide === 'l7' && this.l7.g7Point() !== null) || (this.m.guide === 'l8' && this.l8.g8Point() !== null); // (27-11-2026) niveles 6, 7 y 8 igual // (26-11-2026, usuario) nivel 5: todos sus textos a la misma altura
    if (this.m.guide) this.m.guideText.setPosition(this.m.scale.width / 2, this.m.scale.height * (g5y ? (text === G5_TEXT.ring ? G5_RING_TEXT_Y : text === G6_TEXT.ring ? 0.45 : text === G6_TEXT.racket ? G6_RACKET_Y : text === G6_TEXT.use ? G6_USE_Y : text === G6_TEXT.info ? G6_INFO_Y : text === G6_TEXT.stun ? G6_STUN_Y : text === G5_TEXT.circle ? G5_CIRCLE_Y : text === G8_TEXT.zone || text === G8_TEXT.push ? G8_P1_TEXT_Y : 0.4) : l1p1 ? L1_P1_TEXT_Y : text === G9C_TEXT.intro ? 0.46 - G9C_INTRO_UP : upper ? 0.34 : text === L1_CUE_TEXT ? L1_CUE_Y : text === L1_AIM_TEXT ? L1_AIM_Y : 0.46)).setFontSize(text === G6_TEXT.p1 || text === G6_TEXT.use || text === G6_TEXT.racket || text === G8_TEXT.push ? 46 : text === SP_TEXT.serve || text === G5_TEXT.circle || text === SP_TEXT.returnServe || text === G7_TEXT.net ? 44 : 36); // (27-11-2026, usuario) TU TURNO y CORRE AL CÍRCULO más grandes
    else this.m.guideText.setPosition(this.m.scale.width / 2, 320).setFontSize(27);
    // (02-12-2026, usuario) nivel 8: DESCONCENTRACIÓN y ¡ZONA ACTIVA! con el mismo estilo: título grande en amarillo y el texto en blanco debajo
    const g8Title = split?.[0] ?? null;
    this.m.guideText.setColor(text === G6_TEXT.use || g8Title ? '#ffffff' : '#fff3bb');
    if (g8Title) {
      this.l8.g8DescTitle ??= this.m.add.text(0, 0, '', textStyle(62, '#ffd23f')) // (02-12-2026, usuario) destaca más
        .setOrigin(0.5, 1).setScrollFactor(0).setDepth(6070);
      this.l8.g8DescTitle.setText(g8Title);
      if (this.l8.g8DescTitle.width > this.m.scale.width - 40) this.l8.g8DescTitle.setScale((this.m.scale.width - 40) / this.l8.g8DescTitle.width);
      else this.l8.g8DescTitle.setScale(1);
      // sin texto blanco: el título va solo, donde iba el texto
      const alone = !split?.[1];
      this.l8.g8DescTitle.setPosition(this.m.guideText.x, alone ? this.m.guideText.y + this.l8.g8DescTitle.displayHeight / 2 : this.m.guideText.y - this.m.guideText.height / 2 - 8).setVisible(true);
    } else {
      this.l8.g8DescTitle?.setVisible(false);
    }
    // nivel 1, saque tocando: la mano toca el lado derecho de la pantalla
    this.m.guideHand?.destroy();
    this.m.guideHand = undefined;
    if (this.l7.g7Point() !== null && text === SP_TEXT.defensive) this.m.guideHand = tapHint(this.m, this.m.dashBtn.x, this.m.dashBtn.y, 6060); // (27-11-2026) nivel 7, P3
    else if (text === G4_TEXT.special || text === G6_TEXT.use || g9PowerHint) this.m.guideHand = tapHint(this.m, this.m.smashBtn.x, this.m.smashBtn.y, 6060); // (26-11-2026) nivel 4
    else if (text === G4_TEXT.charge || text === G5_TEXT.tapRight || text === G9C_TEXT.tap) this.m.guideHand = tapHint(this.m, this.m.scale.width * 0.72, this.m.scale.height * 0.62, 6060, text === G9C_TEXT.tap ? 2 : 1);
    else if (this.m.guide === 'spin' && this.l2.l2Freeze && text) this.m.guideHand = tapHint(this.m, this.m.dashBtn.x, this.m.dashBtn.y, 6060); // la mano, en el botón DEFENSIVO
    // (25-11-2026, usuario) nivel 2, P1 (TE TOCA SACAR): sin mano al sacar (solo la del DEFENSIVO, más adelante)
    else if (text && this.m.meServes && !(this.m.guide === 'spin' && this.m.score.played === 0) && this.l2.l2AimPause !== 'on' && (this.m.phase === 'serve' || this.m.phase === 'toss')) {
      const ls = this.m.guideServeLesson();
      // (25-11-2026, usuario) nivel 1, P2/P3 con la pelota en el aire: sin mano hasta que pase el reloj; luego, tocar a la derecha
      if (this.m.aimPausePoint() && this.m.phase === 'toss') {
        if (this.l2.l2AimPause === 'wait') this.m.guideHand = ls === 'direct' ? tapHint(this.m, this.m.serveNormalBtn.x, this.m.serveNormalBtn.y, 6060) : tapHint(this.m, this.m.scale.width * 0.72, this.m.scale.height * 0.62, 6060);
      } else if ((this.m.guide === 'first' && ls === 'tap') || (this.m.guide === 'spin' && this.l2.practicingReturns()) || !!this.sp.spKind()) this.m.guideHand = tapHint(this.m, this.m.scale.width * 0.72, this.m.scale.height * 0.62, 6060);
      // (25-11-2026, usuario) saque directo / con efecto: la mano en el botón que hay que pulsar
      else if (ls === 'direct') this.m.guideHand = tapHint(this.m, this.m.serveNormalBtn.x, this.m.serveNormalBtn.y, 6060);
      else if (ls === 'spin') this.m.guideHand = tapHint(this.m, this.m.serveSpinBtn.x, this.m.serveSpinBtn.y, 6060);
    }
    // (25-11-2026, usuario) nivel 1, tu PRIMER saque: un cuadro azul con borde en la PANTALLA, donde está la mano (dónde tocar)
    this.m.guideTapBox?.clear();
    if (text === G4_TEXT.charge || text === G9C_TEXT.tap || (text && this.m.guide === 'first' && this.m.meServes && this.m.guideServeLesson() === 'tap' && (this.m.phase === 'serve' || (this.m.phase === 'toss' && this.l2.l2AimPause === 'wait')))) { // (25-11-2026, usuario) al lanzar desaparece; vuelve con la mano tras el reloj
      // (25-11-2026, usuario) toda la zona que de verdad se puede tocar (de 0,55 W a la derecha), de la red hacia abajo
      const W = this.m.scale.width, H = this.m.scale.height;
      const cam = this.m.cameras.main;
      const netY = clamp((project(NET_X, LAT_C).sy - cam.worldView.y) * cam.zoom, 40, H * 0.6);
      const x0 = W * 0.55 + 6, x1 = W - 10, y0 = netY, y1 = H - 10;
      this.m.guideTapBox ??= this.m.add.graphics().setScrollFactor(0).setDepth(6055);
      this.m.guideTapBox.fillStyle(0x3aa0ff, 0.22).fillRoundedRect(x0, y0, x1 - x0, y1 - y0, 22);
      this.m.guideTapBox.lineStyle(5, 0x3aa0ff, 1).strokeRoundedRect(x0, y0, x1 - x0, y1 - y0, 22);
    }
  }
  // ---------------------------------------------------------------- REMATE del BOT (sin red)
  /**
   * ¿El BOT empieza su REMATE? Tu globo cae dentro de su campo, él está cerca de donde cae (el bot se coloca para
   * interceptar: tolerancia mayor que el círculo), la pelota baja y está a la altura de inicio. Si lo intenta se decide
   * una vez por globo según su nivel (55 % … 100 %).
   */
  /** (paso 4) reinicio: tutorial, 2.ª parte (tras el escudo): nivel 9 (P1 COMBO, P2 ULTI), nivel 8 (rival sin errores), nivel 3 (puntos guiados). Antes, líneas de startPoint (mismo orden, mismo lugar). */
  /** (paso 6, B) antes en MatchScene.create, al principio (mismo orden): lo que quedó del partido anterior (la escena se reutiliza) */
  onCreate() {
    this.l8.g8PausedPlayerSprites.clear(); // (02-12-2026, error "isPaused") ni los sprites congelados del partido anterior
    this.l8.g8PausedRivalSprites.clear();
    this.l9c.g9cBotTweensPaused = false;
    this.l9c.g9cSkipPending = false; // (antes dos líneas más abajo, tras resistAura y comboBlockHeld, que no tienen que ver)
  }
  /** (paso 6, B) antes en MatchScene.create, dentro de "if (guide === 'l8')" (mismo orden): las explicaciones del nivel 8 vuelven a salir */
  onCreateL8() {
    this.l8.g8ZoneDone = false;
    this.l8.g8DescDone = false;
    this.l8.g8PushShown = false;
    this.l8.g8PushAt = null;
    this.l8.g8PushHold = null;
    this.m.guidedServeRestHeld = false;
    this.l8.g8HiddenControls = null;
    this.l8.g8PausedPlayerSprites.clear();
    this.l8.g8PausedRivalSprites.clear();
  }
  /** (paso 6, B4) antes una línea de MatchScene.startPoint (tras fixedServer): nivel 2, la pausa del saque se arma de nuevo */
  resetPointPause() {
    this.l2.level2PauseArmed = false;
  }
  resetPointRest() {
    this.l9c.g9cSt = 'done';
    if (this.m.guide === 'l9') this.m.autoPlay = false; // (02-12-2026) el AUTO del P1 no sigue en el punto siguiente
    this.m.brain.safeFeed = this.l9c.g9cPoint(); // (02-12-2026, usuario) nivel 9, P1: el rival devuelve siempre bien hasta tu COMBO
    this.m.brain.noErrors = this.l8.g8Point() === 1; // (02-12-2026, usuario) nivel 8, P2: el rival solo falla cuando la DESCONCENTRACIÓN llega a 0
    if (this.l9c.g9cPoint()) {
      // (02-12-2026, usuario) P1: sacas tú; el anuncio del COMBO sale DESPUÉS de un saque bueno (tickG9c, estado 'serve')
      this.l9c.g9cSt = 'serve';
      // (02-12-2026, usuario) recién cambiado de personaje con el botón PJ: directo al peloteo que carga el COMBO
      if (tutFlags.skipToCombo) {
        tutFlags.skipToCombo = false;
        this.l9c.g9cSkipPending = true; // lo hace tickG9c en cuanto estés colocado para sacar
        this.l9c.g9cSkipAt = this.m.time.now;
      }
      // (cambio 934) PRUEBA del COMBO rival: mismo arranque (peloteo automático), pero el rival usa el COMBO elegido
      if (tutFlags.rivalComboTest) {
        this.m.rivalComboTest = tutFlags.rivalComboTest;
        this.m.rivalComboArmed = true;
        tutFlags.rivalComboTest = null;
        this.m.rivalTestPending = true;
        this.l9c.g9cSkipPending = true;
        this.l9c.g9cSkipAt = this.m.time.now;
      }
      this.m.playerCombo = newCombo();
      this.m.comboReadyPending = false;
      this.m.comboHud.setEnergy(0);
    }
    this.l9.g9HeldBall = false;
    this.l9.g9ShotPlaced = false;
    this.l9.g9RacketLandedAt = null;
    this.sp.spClock?.destroy();
    this.sp.spClock = undefined;
    this.sp.spHold = null;
    this.sp.spPin = null;
  }
  // --- ganchos (B1, etapas del cuadro): cada uno es la condición o el bloque de antes de la escena, tal cual
  tossPaused(srv: Actor, s: BallState, ctl: ServeController): boolean {
    const m = this.m;
    const ls1 = m.guideServeLesson();
    const aimAt = ls1 === 'tap' ? ctl.t >= APEX_T - SERVE_CUE_S / 2 - L1_P2_PAUSE_LEAD_S
      : ls1 === 'direct' ? ctl.t >= APEX_T - srv.ch.serveContactDelay() : s.vz <= 0;
    if (m.aimPausePoint() && m.meServes && this.l2.l2AimPause === 'none' && aimAt) this.l2.l2AimStart(srv);
    if (this.l2.l2AimPause === 'on' || this.l2.l2AimPause === 'wait') this.l2.l2AimTick();
    if (this.l1.l1PreServe() && !this.l1.l1AtTop && !this.l1.l1TossWait && s.vz <= 0) {
      this.l1.l1AtTop = true; // (cambio 827) llegó arriba: pausa con el rival en el frame 3
      s.vz = 0;
    }
    return this.l2.l2AimPause === 'on' || this.l2.l2AimPause === 'wait' || this.l1.l1EarlyServeHold() || this.l1.l1TossWait; // (cambio 826) nivel 1: arriba hasta el paso 3
  }
  botServeHeld() {
    return this.l1.l1PreServe();
  }
  ballFrozen() {
    const g7BallHeld = this.l7.g7Hold && (this.l7.g7St === 'dwait' || this.l7.g7St === 'dash' || (this.l7.g7St === 'net' && this.l7.g7Point() === 2));
    return this.l8.g8PushAt !== null || !!this.l8.g8PushHold || !!g7BallHeld || this.l9.g9HeldBall;
  }
  ballPaused() {
    return this.l8.g8PushAt !== null || this.l9.g9HeldBall;
  }
  remateRingPause() {
    return this.smash.g5Sm() && this.smash.g5St === 'go';
  }
  botRemateLesson() {
    return this.l5.g5Point() === 4 || this.l7.g7Point() === 0;
  }
  lobStunPause() {
    return (this.smash.g5Sm() && (this.smash.g5St === 'circle' || this.smash.g5St === 'run')) || (this.l6.g6Point() === 1 && this.l6.g6St === 'stunp' && !!this.l6.g6Hold); // (cambio 976) el g5 estaba en la escena
  }
  readyPoseOff() {
    return this.l9.g9Point() && (this.l9.g9St === 'serve' || this.l9.g9St === 'feed') && !this.m.inferno.armed;
  }
  readyPoseHeld() {
    return this.l9.g9Point() && this.l9.g9HeldBall && this.l9.g9St === 'racket' && !this.m.smashArmed;
  }
  botWaitsForPlayer() {
    return this.l9.g9Point() && !this.l9.g9RacketChase();
  }
  racketFetchHeld() {
    return this.l6.g6Point() === 1 && this.m.phase === 'rally';
  }
  botAbilitiesOff() {
    return this.l2.practicingReturns();
  }
  serveTagHidden() {
    return this.l8.g8ServeHold() || (this.l9c.g9cPoint() && this.l9c.g9cSt !== 'done');
  }
  comboHudForced() {
    return this.l9c.g9cPoint() && (this.l9c.g9cSt === 'intro' || this.l9c.g9cSt === 'fly');
  }
  comboHudHidden() {
    return this.l9c.g9cPoint() && this.l9c.g9cSt === 'serve';
  }
  // --- ganchos (B2, golpes y carga): cada uno es la condición o el bloque de antes de la escena, tal cual
  onPlayerDefensive() {
    if (!this.l2.practicingReturns()) return;
    // (25-11-2026, usuario) nivel 2: una sola vez, la haces tú; la devolución va lejos del bot y el punto es tuyo
    this.l2.guidePracticeStep = 2;
    this.l2.l2Lock = false;
    this.l2.l2Won = true;
    // (25-11-2026, usuario) la misión del DEFENSIVO se cumple al GANAR el punto (pointTo, antes del marcador), no al usarlo
    this.l2.l2DefUsed = true;
    this.m.time.delayedCall(0, () => {
      if (!this.l2.l2Won || this.m.phase !== 'rally') return;
      aimShot(this.m.ball.s, COURT.right - 70, this.m.bot.y < LAT_C ? COURT.bottom - 45 : COURT.top + 45, 700, 20);
    });
  }
  specialPress(): boolean | null {
    if (this.l8.g8ControlsBlocked()) return false;
    if (this.l4.g4Point() !== null) return this.l4.g4Point() === 0 && this.l4.g4St === 'wait' ? this.l4.g4Special() : false; // (26-11-2026, usuario) nivel 4 guiado
    if (this.l5.g5Point() !== null) return this.l5.g5Point() === 3 && this.smash.g5St === 'spwait' ? this.l5.g5Special() : false;
    return null;
  }
  comboCornerSpot() {
    return this.l9c.g9cPoint() ? this.l9c.g9cComboCorner() : null;
  }
  lungeLobSpot() {
    if (this.l9c.g9cPoint() && this.l9c.g9cSt === 'wide') return { x: this.l9c.g9cRivalT(), y: LAT_C };
    if (this.l7.g7Point() === 0) return { x: NET_X + (COURT.right - NET_X) * 0.5, y: LAT_C };
    return null;
  }
  botReturnScripted() {
    return (this.m.guide === 'spin' && this.m.score.played === 1) || this.l8.g8BotScripted() || this.l9c.g9cBotStill() || this.l9c.g9cSteering();
  }
  guidedLobInPlay() {
    return this.sp.spLobPlays();
  }
  guidedDash() {
    return this.l7.g7St === 'dash';
  }
  onChargedHit(charged: boolean, c: number) {
    const practiceLimit = this.l2.practiceChargeLimit();
    if (practiceLimit && charged && c >= practiceLimit) this.l2.guidePracticeStep++;
  }
  remateRingClock(r: RemateCine) {
    if (!(this.smash.g5RemAt && this.smash.g5Sm() && this.smash.g5St === 'go')) return false;
    r.t = r.T * Math.min(1, G5_RING_FROM + (1 - G5_RING_FROM) * ((performance.now() - this.smash.g5RemAt) / 2000));
    return true;
  }
  remateRingHold(r: RemateCine, p: number) {
    const m = this.m;
    if (!(this.smash.g5Sm() && this.smash.g5St === 'go' && (p >= G5_RING_FROM || this.smash.g5RemAt))) return false;
    const slowP = this.smash.g5RemAt ? p : G5_RING_FROM;
    if (!this.smash.g5RemAt) {
      r.t = r.T * G5_RING_FROM;
      this.smash.g5RemAt = performance.now();
      this.smash.g5RemBall = { ...m.ball.s };
      m.setSlowMo(1); // el reloj corre en tiempo real
      r.ring.setDepth(5606);
      r.g.setDepth(5604); // (26-11-2026, usuario) los 4 cuadros donde apuntar, también sobre el oscuro
      this.l5.g5Clock?.destroy();
      this.l5.g5Clock = m.guideClock(2000, m.scale.height * 0.46 + 106); // (27-11-2026, usuario) un poco más arriba
    }
    m.drawRemateAim(r);
    m.drawRemateRing(r.ring, slowP);
    if (performance.now() - this.smash.g5RemAt >= 2000 && this.l5.g5Clock) {
      this.l5.g5Clock.destroy();
      this.l5.g5Clock = undefined;
    }
    if (performance.now() - this.smash.g5RemAt >= 2000 + L2_DEF_AUTO_MS) m.remateHit(); // 15 s: sale solo
    return true;
  }
  remateClockRunning() {
    return !!this.smash.g5RemAt && performance.now() - this.smash.g5RemAt < 2000;
  }
  chargeAllowed() {
    return !!this.l2.practiceChargeLimit() || this.l4.g4ChargeOk() || this.l7.g7ChargeOk();
  }
  chargeCap() {
    return this.l2.practiceChargeLimit();
  }
  remateJumpHeld() {
    return (this.smash.g5St === 'fed' || this.smash.g5St === 'circle' || this.smash.g5St === 'run') && !(this.l5.g5Point() === null && !this.smash.g6Smash);
  }
  // --- ganchos (B2, métodos puente de la escena): cada uno es la condición o el bloque de antes de la escena, tal cual
  defensiveGuided() {
    return !!(this.l8.g8ControlsBlocked() || this.l9.g9Point() || this.l2.l2Freeze || this.l2.l2DefLocked() || this.l4.g4Point() !== null || this.l5.g5Point() !== null ||
      this.l6.g6Point() === 1 || this.l6.g6Point() === 2 || this.l7.g7Point() !== null || this.sp.spKind());
  }
  scriptedPoint() {
    return !!this.sp.spKind();
  }
  guidedPoint(): boolean | null {
    return this.doingGuidePoint();
  }
  // --- ganchos (B3, rival): cada uno es la condición o el bloque de antes de la escena, tal cual
  guidedFeedShot(shot: BotShot): BotShot {
    const m = this.m;
    // (25-11-2026, usuario) el tiro bota en la T de TU lado (centro de la línea de saque)
    const tT = NET_X - (NET_X - COURT.left) * 0.538;
    const fk = this.sp.spKind();
    // (25-11-2026, usuario) nivel 3, P2 REMATE: globo CORTO hacia tu red (se parará en el aire cerca de ella)
    if (fk === 'remate') shot = { ...shot, power: false, kind: 'normal', intent: 'normal', tx: NET_X - 110, /* (26-11-2026, usuario) NO globo: sin el círculo del remate; pelota algo alta para el smash en la red */ ty: clamp(m.player.y, COURT.top + 60, COURT.bottom - 60), speed: 430, margin: 110 };
    else shot = { ...shot, power: false, kind: 'normal', intent: 'normal', tx: tT, ty: LAT_C, speed: SHOT_SPEED * 1.1, margin: 14 };
    this.sp.spSt = 'fed'; // (25-11-2026, usuario) te mueves libre hasta que la pelota se para
    this.gs.spLate = false;
    // y él va a su sitio antes de que se pare la pelota (globo: SUBE a su T; cortita: se queda ATRÁS)
    const spot = this.gs.spBotSpot(fk === 'drop' || fk === 'remate' ? fk : 'lob');
    m.time.delayedCall(150, () => {
      m.tweens.killTweensOf(m.bot);
      m.tweens.add({ targets: m.bot, x: spot.x, y: spot.y, duration: 550, ease: 'Sine.easeOut' });
    });
    return shot;
  }
  zonePushLesson() {
    return this.l8.g8Point() === 0 && !this.l8.g8PushShown;
  }
  onZonePushLesson(fxDelay: number) {
    this.l8.g8PushShown = true;
    this.l8.g8PushAt = this.m.time.now + fxDelay + this.m.game.loop.delta;
  }
  botChargePose() {
    return this.l1.guideBotFrozen() && this.l1.guideRally.st === 'wait';
  }
  botSpecialForced() {
    return this.sp.spForceSpecial;
  }
  botDropZeroOff() {
    return this.m.guide === 'spin' || this.l6.g6Point() === 0;
  }
  ballLate() {
    return this.gs.spLate;
  }
  botSmashSpot() {
    return this.l9c.g9cPoint() ? { x: this.l9c.g9cRivalT(), y: LAT_C } : null;
  }
  botRemateLate() {
    return this.l5.g5Point() === 4 || this.l7.g7Point() === 0 || this.l9c.g9cPoint();
  }
  botSmashAim() {
    return this.l9c.g9cPoint() ? this.l9c.g9cSmashSpot() : null;
  }
  // --- ganchos (B4, saque y puntos): cada uno es la condición o el bloque de antes de la escena, tal cual
  guidedPointCount() {
    return this.l2.guidePracticeCount();
  }
  onPointPowers() {
    const m = this.m;
    if (this.l9.g9Point()) {
      m.inferno.charge = INFERNO.pointsToCharge;
      m.smashBtn.setInferno(false);
      m.smashBtn.reduceCooldown(999);
      m.smashBtn.setMeter(m.inferno.charge, INFERNO.pointsToCharge);
      m.smashBtn.setInferno(true);
    }
  }
  serveHeld() {
    return this.l8.g8ServeHold() || this.l9c.g9cServeHold();
  }
  botServeScripted() {
    return this.l1.guideBotServeFrozen();
  }
  botTossHandFirst(tutRival: boolean) {
    const handFirst = tutRival && this.l1.l1PreServe();
    this.l1.l1TossWait = handFirst;
    return handFirst;
  }
  onBotTossRelease() {
    this.l1.l1TossWait = false;
  }
  autoServeOnFault() {
    return (this.m.guide === 'spin' && this.m.score.played === 0) || (!!this.sp.spKind() && this.m.meServes);
  }
  rivalWaitsAtNet() {
    return this.l8.g8Point() === 0 || this.l9.g9Point();
  }
  onPointMissions(w: Who) {
    const m = this.m;
    if (m.guide === 'first' && m.score.played === 2 && w === 'player') this.guideMission('guideDirectServe');
    // (25-11-2026, usuario) nivel 2, P1: la alerta "Usar defensivo" al ganar el punto, antes del marcador
    if (m.guide === 'spin' && m.score.played === 0 && w === 'player' && this.l2.l2DefUsed) m.tutMission('t02Def', 'Usar defensivo');
    // (29-11-2026, usuario) nivel 8, P1: la misión "Entra en ZONA" sale al ganar el punto (antes, al entrar en ZONA antes de sacar)
    if (this.l8.g8Point() === 0 && w === 'player' && m.zone.active('player')) m.tutMission('tZone');
  }
  onPointAlerts(w: Who) {
    const m = this.m;
    if (w === 'player' && this.l8.g8Point() === 1 && m.rallyRemaining === 0) m.tutMission('tDescon'); // (27-11-2026, usuario) nivel 8
    if ((this.smash.g6Smash || this.l7.g7Point() === 1) && w === 'player') {
      // (27-11-2026, usuario) nivel 6: los avisos de misión del P2 (Usar Ulti…) salen al ganar ese punto
      const q = this.l6.g6AlertQ;
      this.l6.g6AlertQ = [];
      q.forEach((f, i) => m.time.delayedCall(500 + i * 700, () => m.sys.isActive() && f()));
    }
  }
  pointIsPractice() {
    return this.l6.g6Practice();
  }
  nextPointExtraMs() {
    return this.smash.g6Smash ? G6_FETCH_WAIT_MS : 0;
  }
  rallyClockHeld() {
    return this.l8.g8ControlsBlocked();
  }
  rallyZeroFails() {
    return this.l8.g8Point() === 1;
  }
  botMissAt(): number | null {
    return this.l6.g6Point() === 0 ? Phaser.Math.Between(3, 5) : this.l8.g8Point() === 0 ? Phaser.Math.Between(2, 3) : null;
  }
  serveSpeedHidden() {
    return this.l9c.g9cPoint();
  }
  // --- ganchos (B5, duelo, raqueta, poderes y COMBO): cada uno es la condición o el bloque de antes de la escena, tal cual
  comboLesson() {
    return this.l9c.g9cPoint();
  }
  autoAimStraight() {
    return this.l9c.g9cPoint() && this.l9c.g9cSt !== 'go';
  }
  comboTapBlocked() {
    return this.l9c.g9cBlocksCombo();
  }
  comboTaughtNow() {
    return this.m.guide === 'l9' && !this.l9.g9Point();
  }
  duelWinner() {
    return this.l7.g7DuelWinner();
  }
  duelRivalTap() {
    return this.l7.g7RivalTap();
  }
  duelTapIgnored() {
    return this.l7.g7DuelPh === 'explain';
  }
  duelTick(now: number, d: DuelState, dt: number) {
    return this.l7.g7DuelTick(now, d, dt);
  }
  racketArrowOnTop() {
    return this.l6.g6Point() === 2 && (this.l6.g6St === 'rpause' || this.l6.g6St === 'rget');
  }
  racketFliesFar(a: Actor) {
    return (a === this.m.bot && this.l6.g6Point() === 1) || (a === this.m.player && this.l6.g6Point() === 2);
  }
  rivalRacketLeft() {
    return this.l6.g6Point() === 1 || this.smash.g6Smash || (this.l9.g9Point() && !this.l9.g9RacketChase());
  }
  rivalSmashLesson() {
    return this.smash.g6Smash;
  }
  onRivalSkyLaunch() {
    if (this.l9.g9Point()) this.m.tutMission('tSky');
  }
  zoneMissionLater() {
    return this.l8.g8Point() === 0;
  }
  // --- ganchos (B6, interfaz y otros): cada uno es la condición o el bloque de antes de la escena, tal cual
  hudHidden() {
    return this.l6.g6Zoom();
  }
  stunLobSpot() {
    if (this.l6.g6Point() !== 1) return null;
    // (27-11-2026, usuario) nivel 6, P2: al otro lado del jugador (se mueve un poco y el rival, sin raqueta, alcanza a correr)
    return { x: NET_X - (NET_X - COURT.left) * 0.5, y: this.m.player.y > LAT_C ? LAT_C - HALF_W * 0.45 : LAT_C + HALF_W * 0.45 };
  }
  ultiDisarmLesson() {
    return this.l9.g9Point() && (this.l9.g9St === 'ultiAim' || this.l9.g9St === 'ultiFlight');
  }
  ultiDisarmSpot() {
    return this.l9.g9GoBelowT();
  }
  onUltiDisarm() {
    this.l9.g9St = 'racket';
    this.m.smashBtn.reduceCooldown(999);
    this.m.tutMission('tUlti');
  }
  controlsBlocked() {
    return this.l8.g8ControlsBlocked();
  }
  inputFrozen() {
    if (this.l9c.g9cLocked()) return true;
    return this.l2.l2Lock || this.sp.spSpecialLock() || (this.l6.g6Point() === 2 && this.l6.g6St === 'rpause');
  }
  powerPressReady() {
    return this.l9.g9Point() && this.l9.g9CanPressPower();
  }
  defensiveButtonOff() {
    return (!!this.sp.spKind() && !this.sp.spDefWait()) || this.l4.g4Point() !== null;
  }
  sideNoticesOff() {
    return this.l8.g8Point() === 1;
  }
  guidedDefContact() {
    return this.m.guide === 'l3' && this.sp.spKind() === 'defspecial';
  }
  stunTextOnTop() {
    return this.l6.g6Point() === 2;
  }
  stunTextQuick() {
    return this.l5.g5Point() === 4;
  }
  dizzyHidden() {
    return this.l8.g8Point() !== null;
  }
  defensiveButtonLocked() {
    return this.l9.g9Point() || this.l2.l2DefLocked() || this.l4.g4Point() !== null || this.l5.g5Point() !== null || this.l6.g6Point() === 1 || this.l6.g6Point() === 2 || (this.m.guide === 'l5' && !!this.m.remateCine);
  }
  specialButtonLocked() {
    return this.l7.g7Point() !== null || (this.l9.g9Point() && !this.l9.g9CanPressPower());
  }
  powerButtonForced() {
    const m = this.m;
    // (26-11-2026, usuario) nivel 5, P3: el ESPECIAL se enciende recién al terminar el reloj
    const g5SpReady = this.l5.g5Point() === 3 && this.smash.g5St === 'spwait' && m.time.now - this.l5.g5At >= SP_LOB_CLOCK_MS;
    // (26-11-2026, usuario) nivel 4, P1: el ESPECIAL se ve ENCENDIDO al pedirlo (aunque sea el resto del saque)
    const g6UltiReady = this.l6.g6Point() === 1 && this.l6.g6St === 'uwait' && this.l6.g6UltiGate();
    const g4Spec = (this.l4.g4Point() === 0 && this.l4.g4St === 'wait') || g5SpReady || this.l9.g9SpecialReady(); // (02-12-2026, usuario) nivel 9: ESPECIAL encendido en ¡RIVAL SIN RAQUETA!
    const tutorialPowerFocus = g6UltiReady || this.l9.g9SpecialReady();
    return g4Spec || tutorialPowerFocus;
  }
  chargeLessonNow() {
    return this.l4.g4Point() !== null;
  }
  // --- ganchos (B, create y guía que sigue en la escena): cada uno es la condición o el bloque de antes de la escena, tal cual
  markPower(ok: boolean) {
    return this.l6.g6Mark(ok);
  }
  guidedPowerPress(): boolean | null {
    return this.l9.g9Point() ? this.l9.g9PowerPressed() : null;
  }
  ultiGateOpen() {
    return this.l6.g6UltiGate();
  }
  /** (cambio 985) nivel 8, P1: los golpes del rival van a tu sitio bajo la T */
  botRallyShot(shot: BotShot, out: boolean): BotShot {
    return this.l8.g8RallyShot(shot, out);
  }
  guidedReturnSpot() {
    if (this.l8.g8Point() === 0) return this.l8.g8Spot(); // (cambio 985) nivel 8, P1: la primera devolución también va bajo la T (tickG8 te lleva)
    return this.l9.g9Point() ? this.l9.g9GoBelowT() : null;
  }
  onGuidedReturn() {
    if (this.l9.g9Point()) this.l9.g9St = 'feed';
  }
  tick() {
    this.tickGuide();
  }
  // --- ganchos (cambio 976, las 9 excepciones de la parte B): cada uno es la condición o el bloque de antes de la escena, tal cual
  cameraFocus(cam: Phaser.Cameras.Scene2D.Camera, dt: number) {
    const m = this.m;
    const l6 = this.l6;
    const gw = l6.g6Zoom() ? 1 : 0; // (27-11-2026, usuario) se acerca desde que la ULTI va hacia él
    l6.g6CamK += (gw - l6.g6CamK) * Math.min(1, dt * (gw ? 3 : 2.5));
    if (l6.g6CamK < 0.002) l6.g6CamK = 0;
    if (l6.g6CamK > 0) {
      const gk = l6.g6CamK * l6.g6CamK * (3 - 2 * l6.g6CamK);
      const r6 = m.bot.racket;
      const bp = project(r6 ? (m.bot.x + r6.x) / 2 : m.bot.x, r6 ? (m.bot.y + r6.y) / 2 : m.bot.y); // (27-11-2026, usuario) el rival y su raqueta
      cam.setZoom(cam.zoom * (1 + G6_ZOOM * gk));
      cam.scrollX += (m.baseScrollX + (bp.sx - VIEW.W / 2) - cam.scrollX) * gk;
      cam.scrollY += (bp.sy - G6_FOCUS_LIFT - m.scale.height / 2 - cam.scrollY) * gk;
    }
  }
  serveAimPaused() {
    return this.l2.l2AimPause === 'on';
  }
  serveAimTooEarly() {
    return this.m.aimPausePoint() && this.m.phase === 'toss' && this.l2.l2AimPause === 'none';
  }
  serveAimWait(fromTap: boolean): 'go' | 'skip' | null {
    if (this.l2.l2AimPause !== 'wait') return null;
    const ls = this.m.guideServeLesson();
    if ((ls === 'tap' && !fromTap) || (ls === 'direct' && fromTap)) return 'skip';
    this.l2.l2AimRelease();
    return 'go';
  }
  // --- ganchos (paso 9, poderes): cada uno es la condición o el bloque de antes de la escena, tal cual
  tutorialDimShown() {
    return !!this.m.guideDim?.visible;
  }
}

