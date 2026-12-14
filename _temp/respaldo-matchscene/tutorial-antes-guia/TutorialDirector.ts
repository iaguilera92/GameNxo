/**
 * TEMA: DIRECTOR del tutorial (paso 5): implementa TutorialHooks con guía. Por ahora solo LLAMA a los mismos métodos y lee los mismos
 *       campos de MatchScene que el partido usaba en sus condiciones (cada gancho = la condición de antes, tal cual). Los niveles se
 *       mueven aquí detrás en el paso 6.
 * NO HACE: guardar estado ni decidir nada nuevo.
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: nada directamente. onServeBounce, onBounce, blockHits, defensive y onPointEnd llaman a métodos de la escena
 *      (guideServeBounce, guideBounce, guideCheckHits, guideDefensive, guidePointEnd) que sí escriben el estado de la guía, como antes.
 * LEE: m.g*Point(), m.g*St, this.sp.spKind(), m.guide, m.score, m.server, m.phase, m.lastHitter… (los predicados son de solo lectura).
 * ETAPA del cuadro: 'jugador', 'rival'. CICLO: ninguno (MatchScene.init elige this.tut).
 * CASOS: usuario ✔ · rival bot ✔ · rival online — (sin tutorial en red).
 */
import type { MatchScene } from '../../MatchScene';
import type { BallState } from '../../../objects/Ball';
import type { Who } from '../types';
import type { TutorialHooks } from './TutorialHooks';
import { SP_LOB_CLOCK_MS } from '../constants';
import { L1 } from './levels/L1';
import { L2 } from './levels/L2';
import { L4 } from './levels/L4';
import { SmashFlow } from './levels/SmashFlow';
import { GuideShared } from './levels/GuideShared';
import { L5 } from './levels/L5';
import { L6 } from './levels/L6';
import { L7 } from './levels/L7';
import { L8 } from './levels/L8';
import { Scripted } from './levels/Scripted';
import { L9c } from './levels/L9c';
import { L9 } from './levels/L9';

export class TutorialDirector implements TutorialHooks {
  constructor(private readonly m: MatchScene) {}
  /** (paso 6) los niveles ya separados (el resto sigue en la escena) */
  /** (paso 6) el SMASH guiado que comparten los niveles 5 y 6 */
  /** (paso 6) lo que comparten varios niveles (g4Unfreeze, spLate, spBotSpot) */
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
      this.l8.g8ControlsBlocked() ||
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
    if (this.l4.g4Point() !== null && (!this.l4.g4ChargeOk() || m.charging)) return true;
    if ((this.l6.g6Point() === 1 || this.l6.g6Point() === 2) && !m.remateCine) return true;
    if (this.l7.g7Point() !== null && !this.l7.g7ChargeOk()) return true;
    return ((this.sp.spSt === 'approach' || this.sp.spSt === 'hold' || this.sp.spSt === 'defwait' || this.sp.spSt === 'approach2') && !!this.sp.spKind()) || this.sp.spSpecialLock();
  }

  defensive() {
    return this.m.guideDefensive();
  }

  onServeBounce() {
    return this.m.guideServeBounce();
  }

  onBounce() {
    return this.m.guideBounce() ? ('handled' as const) : null;
  }

  ballHeld() {
    return this.l9c.g9cScripted();
  }

  serveRestGuided() {
    return this.m.guidedFirstReturn();
  }

  blockHits(s: BallState) {
    return this.m.guideCheckHits(s);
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
    return this.m.guidePointEnd(w, reason) ? ('retry' as const) : ('continue' as const);
  }
}

