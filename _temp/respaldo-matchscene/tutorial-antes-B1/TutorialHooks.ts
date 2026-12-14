/**
 * TEMA: GANCHOS del tutorial (paso 5, docs/ANALISIS-PARTIR-MATCHSCENE.md C.5): lo que el partido NORMAL le pregunta al tutorial. En un
 *       partido sin guía la escena usa NO_TUTORIAL (valores neutros: el resultado de siempre); con guía, TutorialDirector.
 * NO HACE: la lógica de cada nivel (sigue en MatchScene.ts: tickG4…tickG9c, g*Retry…; se mueve en el paso 6).
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: nada.
 * LEE: nada.
 * ETAPA del cuadro: 'jugador' (playerFrozen), 'rival' (botFrozen); fuera del cuadro: syncAbilityLock, toggleCharge, activateDashCore,
 *      handleBounce, checkHits, playerHit, pointTo.
 * CASOS: usuario ✔ · rival bot ✔ (botFrozen) · rival online — (no hay tutorial en red: siempre NO_TUTORIAL).
 * Regla: si el partido necesita saber algo del tutorial, se agrega un gancho aquí y su valor neutro en NO_TUTORIAL.
 */
import type { BallState } from '../../../objects/Ball';
import type { Who } from '../types';

export interface TutorialHooks {
  /** etapa 'jugador': el jugador no se mueve por la guía (parte de `frozen`) */
  playerFrozen(): boolean;
  /** etapa 'rival': el rival lo lleva el guion (sin el cerebro) */
  botFrozen(): boolean;
  /** syncAbilityLock: habilidades apagadas por la guía */
  abilityLock(): boolean;
  /** toggleCharge, antes de todo: el toque no hace nada */
  tapBlocked(): boolean;
  /** toggleCharge, tras el duelo: no se carga ni se cancela la carga */
  chargeBlocked(): boolean;
  /** activateDashCore: null = la guía no decide; si no, lo que devuelve el DEFENSIVO */
  defensive(): boolean | null;
  /** handleBounce, saque que bota en su cuadro: true = la guía se ocupó del bote */
  onServeBounce(): boolean;
  /** handleBounce, bote en el peloteo: 'handled' = la guía se ocupó (no sigue el bote normal) */
  onBounce(): 'handled' | null;
  /** checkHits, al empezar: la pelota la lleva el guion (nadie golpea) */
  ballHeld(): boolean;
  /** checkHits, saque en vuelo: el resto lo lleva la guía (no se mira si el saque toca a alguien) */
  serveRestGuided(): boolean;
  /** checkHits: true = la guía dio (o bloqueó) el golpe de este momento */
  blockHits(s: BallState): boolean;
  /** playerHit: el DROP SHOT 0 se puede hacer (no en el nivel 2) */
  dropZeroAllowed(): boolean;
  /** playerHit: el COMBO va a la esquina del guion (nivel 9, P1) */
  comboCorner(): boolean;
  /** playerHit: peloteo automático del COMBO más rápido (nivel 9, P1) */
  autoRallyFast(): boolean;
  /** pointTo: 'retry' = la guía se ocupó del punto (lo repite, lo sigue…); el punto no se cuenta aquí */
  onPointEnd(w: Who, reason: string): 'retry' | 'continue';
}

/** Partido sin guía: lo neutro (exactamente lo que el partido normal hacía con las condiciones del tutorial en falso). */
export const NO_TUTORIAL: TutorialHooks = {
  playerFrozen: () => false,
  botFrozen: () => false,
  abilityLock: () => false,
  tapBlocked: () => false,
  chargeBlocked: () => false,
  defensive: () => null,
  onServeBounce: () => false,
  onBounce: () => null,
  ballHeld: () => false,
  serveRestGuided: () => false,
  blockHits: () => false,
  dropZeroAllowed: () => true,
  comboCorner: () => false,
  autoRallyFast: () => false,
  onPointEnd: () => 'continue',
};
