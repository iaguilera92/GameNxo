/**
 * TEMA: DIRECTOR del tutorial (paso 5): implementa TutorialHooks con guía. Por ahora solo LLAMA a los mismos métodos y lee los mismos
 *       campos de MatchScene que el partido usaba en sus condiciones (cada gancho = la condición de antes, tal cual). Los niveles se
 *       mueven aquí detrás en el paso 6.
 * NO HACE: guardar estado ni decidir nada nuevo.
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: nada directamente. onServeBounce, onBounce, blockHits, defensive y onPointEnd llaman a métodos de la escena
 *      (guideServeBounce, guideBounce, guideCheckHits, guideDefensive, guidePointEnd) que sí escriben el estado de la guía, como antes.
 * LEE: m.g*Point(), m.g*St, m.spKind(), m.guide, m.score, m.server, m.phase, m.lastHitter… (los predicados son de solo lectura).
 * ETAPA del cuadro: 'jugador', 'rival'. CICLO: ninguno (MatchScene.init elige this.tut).
 * CASOS: usuario ✔ · rival bot ✔ · rival online — (sin tutorial en red).
 */
import type { MatchScene } from '../../MatchScene';
import type { BallState } from '../../../objects/Ball';
import type { Who } from '../types';
import type { TutorialHooks } from './TutorialHooks';
import { SP_LOB_CLOCK_MS } from '../constants';
import { L4 } from './levels/L4';
import { SmashFlow } from './levels/SmashFlow';
import { L5 } from './levels/L5';
import { L6 } from './levels/L6';

export class TutorialDirector implements TutorialHooks {
  constructor(private readonly m: MatchScene) {}
  /** (paso 6) los niveles ya separados (el resto sigue en la escena) */
  /** (paso 6) el SMASH guiado que comparten los niveles 5 y 6 */
  readonly smash = new SmashFlow(this.m);
  readonly l4 = new L4(this.m);
  readonly l5 = new L5(this.m, this.smash);
  readonly l6 = new L6(this.m, this.smash);

  playerFrozen() {
    const m = this.m;
    return (
      m.g8ControlsBlocked() ||
      this.l5.g5LobWait() ||
      m.g9cServeHold() || m.g9SpecialReady() ||
      (m.g9Point() && (m.g9St === 'feed' || m.g9St === 'racket') && m.lastHitter === 'bot' && m.phase === 'rally') ||
      (m.spSt === 'hold' && !!m.spKind()) ||
      (this.l4.g4Point() === 0 && (this.l4.g4St === 'wait' || this.l4.g4St === 'cine')) ||
      (this.l4.g4Point() === 1 && this.l4.g4St === 'pre') ||
      (this.l6.g6Point() !== null && (this.l6.g6St === 'uwait' || this.l6.g6St === 'bulti' || this.l6.g6St === 'rpause')) || (m.g7Point() !== null && (m.g7St === 'charge' || m.g7St === 'lmsg' || m.g7St === 'dwait' || m.g7St === 'duel3' || m.g7St === 'bsm')) ||
      (m.spKind() === 'defspecial' && (m.spSt === 'fed' || (m.spSt === 'defwait' && !m.spDefRunning))) ||
      m.l1HideControls() ||
      (m.guide === 'first' && m.score.played === 0 && m.guideMove === 3 && m.guideRally.st === 'fly')
    );
  }

  botFrozen() {
    const m = this.m;
    const g9BotWaiting = m.g9Point() && !m.g9RacketChase(); // la misma cuenta que hace la etapa 'rival'
    return (
      m.guideBotFrozen() || m.guideBotServeFrozen() || (m.guide === 'spin' && (m.score.played === 0 || m.practicingReturns() || m.l2Won)) || (!!m.spKind() && !m.spBotFree()) || this.l4.g4Point() !== null || (this.l5.g5Point() !== null && !(this.l5.g5Point() === 4 && this.smash.g5St === 'botlob')) || this.l6.g6BotScripted() || m.g7BotScripted() ||
      g9BotWaiting || m.g9cBotStill() || m.g9cSteering() || m.rtestBotWaits()
    );
  }

  abilityLock() {
    const m = this.m;
    const g5SpReady = this.l5.g5Point() === 3 && this.smash.g5St === 'spwait' && m.time.now - this.l5.g5At >= SP_LOB_CLOCK_MS;
    const g6Lock = (this.l6.g6Point() === 1 || this.l6.g6Point() === 2) && !(this.l6.g6Point() === 1 && this.l6.g6St === 'uwait' && this.l6.g6UltiGate());
    const g7Lock = (m.g7Point() !== null && !m.g7DashReady()) || m.g9cLocked();
    return (!!m.spKind() && !m.spDefWait()) || this.l4.g4LockAbilities() || (this.l5.g5Point() !== null && !g5SpReady) || g6Lock || g7Lock;
  }

  tapBlocked() {
    const m = this.m;
    return m.g8ControlsBlocked() || m.g9Point() || m.g9cLocked();
  }

  chargeBlocked() {
    const m = this.m;
    if (this.l4.g4Point() !== null && (!this.l4.g4ChargeOk() || m.charging)) return true;
    if ((this.l6.g6Point() === 1 || this.l6.g6Point() === 2) && !m.remateCine) return true;
    if (m.g7Point() !== null && !m.g7ChargeOk()) return true;
    return ((m.spSt === 'approach' || m.spSt === 'hold' || m.spSt === 'defwait' || m.spSt === 'approach2') && !!m.spKind()) || m.spSpecialLock();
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
    return this.m.g9cScripted();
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
    return this.m.g9cPoint();
  }

  autoRallyFast() {
    return this.m.g9cPoint() && this.m.g9cSt === 'auto';
  }

  onPointEnd(w: Who, reason: string) {
    return this.m.guidePointEnd(w, reason) ? ('retry' as const) : ('continue' as const);
  }
}

