/**
 * TEMA: GANCHOS del tutorial (paso 5, docs/ANALISIS-PARTIR-MATCHSCENE.md C.5; paso 6, B1-B6): TODO lo que el partido NORMAL le pregunta
 *       al tutorial. En un partido sin guía la escena usa NO_TUTORIAL (valores neutros: el resultado de siempre); con guía, TutorialDirector,
 *       que responde con la condición o el bloque que antes estaba en la escena, tal cual. Cada gancho se llama por lo que el partido pregunta
 *       (ballFrozen, chargeAllowed, botSmashSpot…), no por el nivel. Los que empiezan por "on…" hacen algo (en NO_TUTORIAL, nada).
 * NO HACE: la lógica de cada nivel (levels/), los reinicios (MatchScene los llama directo en this.tutDirector: corren en todos los partidos).
 * ESTADO PROPIO (private): ninguno.
 * ESCRIBE COMPARTIDO: nada (NO_TUTORIAL no escribe; el director sí, en los "on…" y en los que lo hacían en la escena).
 * LEE: nada.
 * ETAPA del cuadro: todas las de MatchScene (jugador, rival, pelota, globo, dibujo, cámara, COMBO) y fuera del cuadro: saque, golpes, puntos,
 *      botones de las habilidades, duelo, raqueta. Lista por grupo en NOTAS-CLAUDE.txt (cambio 975).
 * CASOS: usuario ✔ · rival bot ✔ (botFrozen) · rival online — (no hay tutorial en red: siempre NO_TUTORIAL).
 * Regla: si el partido necesita saber algo del tutorial, se agrega un gancho aquí y su valor neutro en NO_TUTORIAL.
 */
import type { BallState } from '../../../objects/Ball';
import type { Who, Actor, DuelState } from '../types';
import type { ServeController } from '../../../logic/ServeController';
import type { MatchScene } from '../../MatchScene';
import type { BotBrain } from '../../../ai/BotBrain';
/** el REMATE en curso del jugador (MatchScene.remateCine) */
export type RemateCine = NonNullable<MatchScene['remateCine']>;
/** el golpe planeado del rival (BotBrain.planShot) */
export type BotShot = ReturnType<BotBrain['planShot']>;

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
  // --- (B1, etapas del cuadro)
  /** stageBall, fase 'toss': pausas del lanzamiento (nivel 1 arriba del todo, nivel 2 apuntar); true = la pelota y el saque quietos */
  tossPaused(srv: Actor, s: BallState, ctl: ServeController): boolean;
  /** stageBall: el saque del bot no se golpea todavía (nivel 1, antes de terminar los pasos) */
  botServeHeld(): boolean;
  /** stageBall, peloteo: la pelota la tiene quieta el guion (empujón de la ZONA, pausas del nivel 7, pelota parada del nivel 9) */
  ballFrozen(): boolean;
  /** stageBall, subpasos de la pelota: cortar los subpasos que quedan (la guía la acaba de parar) */
  ballPaused(): boolean;
  /** stageBall con tu REMATE en curso: la pelota espera en el aro de la guía del SMASH (G5_RING_FROM) */
  remateRingPause(): boolean;
  /** stageLob / tutLowLevel: el SMASH del rival se enseña ahora (nivel 5, P4; nivel 7, P1) aunque el nivel sea bajo */
  botRemateLesson(): boolean;
  /** stageLob: el globo (y su círculo) quieto en una pausa de la guía (SMASH guiado de los niveles 5 y 6; rival aturdido del nivel 6, P2) */
  lobStunPause(): boolean;
  /** stagePlayer: sin la guardia al esperar la pelota (nivel 9, P2, antes de la ULTI) */
  readyPoseOff(): boolean;
  /** stagePlayer: la guardia se mantiene en la pausa del ESPECIAL (nivel 9, P2) */
  readyPoseHeld(): boolean;
  /** stageRival: el rival sin raqueta no va a por ella, espera tu ESPECIAL (y su aturdido corre igual) */
  botWaitsForPlayer(): boolean;
  /** stageRival: el rival no va a por su raqueta en el peloteo (nivel 6, P2) */
  racketFetchHeld(): boolean;
  /** stageRival: el cerebro del rival sin habilidades (práctica de devoluciones del nivel 2) */
  botAbilitiesOff(): boolean;
  /** stageRender: sin el aviso del turno de saque (nivel 8 en su explicación, nivel 9 P1) */
  serveTagHidden(): boolean;
  /** stageComboHud: la barra del COMBO se ve aunque no toque (presentación del nivel 9, P1) */
  comboHudForced(): boolean;
  /** stageComboHud: la barra del COMBO oculta (nivel 9, P1, antes del saque) */
  comboHudHidden(): boolean;
  // --- (B2, golpes y carga)
  /** recordHit: usaste el DEFENSIVO (nivel 2: la práctica lo cuenta y la devolución va lejos) */
  onPlayerDefensive(): void;
  /** activateSmash: null = la guía no decide; si no, lo que devuelve el ESPECIAL (niveles 4, 5 y 8) */
  specialPress(): boolean | null;
  /** lungeShot / playerHit: la esquina del guion para el COMBO (nivel 9, P1); null = sin esquina */
  comboCornerSpot(): { x: number; y: number } | null;
  /** lungeShot: la estirada devuelve un globo con círculo a este punto (nivel 9 P1 AMPLIO, nivel 7 P1) */
  lungeLobSpot(): { x: number; y: number } | null;
  /** checkHits: la devolución del rival la lleva el guion (nivel 2 P2, nivel 8, nivel 9 P1) */
  botReturnScripted(): boolean;
  /** checkHits / applyBotShot: la pelota del guion está en juego (globo / cortita / remate guiados): el rival llega más lejos y te la devuelve como pide el guion */
  guidedLobInPlay(): boolean;
  /** playerHit: tu golpe sale de la ESTIRADA guiada (nivel 7): la pelota no se sube */
  guidedDash(): boolean;
  /** playerHit: golpe cargado (nivel 2: paso de la práctica) */
  onChargedHit(charged: boolean, c: number): void;
  /** tickRemate: true = el reloj de la guía pone el tiempo del REMATE (nivel 5, aro cerrándose despacio) */
  remateRingClock(r: RemateCine): boolean;
  /** tickRemate: true = el aro está en la pausa de la guía (nivel 5) y este cuadro ya se dibujó */
  remateRingHold(r: RemateCine, p: number): boolean;
  /** toggleCharge con tu REMATE en curso: el toque no golpea mientras corre el reloj del aro (nivel 5) */
  remateClockRunning(): boolean;
  /** toggleCharge: la guía deja cargar aunque CARGANDO GOLPE no esté desbloqueado (niveles 2, 4 y 7) */
  chargeAllowed(): boolean;
  /** updateCharge: hasta dónde llega la carga (nivel 2); 0 = sin tope */
  chargeCap(): number;
  /** canStartRemate: el salto del SMASH no empieza antes ni durante la pausa CORRE AL CÍRCULO (niveles 5 y 6) */
  remateJumpHeld(): boolean;
  // --- (B2, métodos puente de la escena)
  /** defGuided: el DEFENSIVO está apagado a propósito por la guía (sin aviso de por qué no salió) */
  defensiveGuided(): boolean;
  /** tutNetGuard: punto con guion (globo, cortita, remate, ESPECIAL o DEFENSIVO guiados) */
  scriptedPoint(): boolean;
  /** doingGuidePoint: null = sin guía (decide el ejercicio por nivel); si no, si el punto es guiado */
  guidedPoint(): boolean | null;
  // --- (B3, rival)
  /** applyBotShot (con guidedLobInPlay): el golpe que el guion le pone al rival, y él va a su sitio */
  guidedFeedShot(shot: BotShot): BotShot;
  /** applyBotShot: el empujón de la ZONA se explica con pausa (nivel 8, P1, la primera vez) */
  zonePushLesson(): boolean;
  /** applyBotShot (con zonePushLesson): arma la pausa del empujón */
  onZonePushLesson(fxDelay: number): void;
  /** botChargeTick: el rival en la pose de carga mientras retiene la pelota (nivel 1) */
  botChargePose(): boolean;
  /** botHit: el ESPECIAL del rival sale sí o sí (puntos guiados y COMBO del nivel 9) */
  botSpecialForced(): boolean;
  /** botHit: el rival sin DROP SHOT 0 (nivel 2; nivel 6, P1) */
  botDropZeroOff(): boolean;
  /** steerBotToBall: tu pelota botó 2 veces antes de que llegara el rival y el punto sigue (va a por ella) */
  ballLate(): boolean;
  /** botSuperSmashSpot: dónde salta el rival a rematar (nivel 9, P1: en su T); null = donde siempre */
  botSmashSpot(): { x: number; y: number } | null;
  /** startBotRemate: el rival golpea al final del salto (niveles 5 P4, 7 P1 y 9 P1: para que se vea) */
  botRemateLate(): boolean;
  /** hitBotSmash: a dónde va el SMASH del rival (nivel 9, P1: lejos de ti, de lado); null = donde siempre */
  botSmashAim(): { x: number; y: number } | null;
  // --- (B4, saque y puntos)
  /** create / startPoint: cuántos puntos guiados tiene el nivel (0 = ninguno) */
  guidedPointCount(): number;
  /** startPoint: poderes que la guía deja listos al empezar el punto (nivel 9, P2: la ULTI llena) */
  onPointPowers(): void;
  /** onServeButton / tickServeClock: todavía no se saca (explicación de la ZONA del nivel 8, del COMBO del nivel 9) */
  serveHeld(): boolean;
  /** beginToss: el saque del rival va con el guion (nivel 1, cuadros del saque durante la subida) */
  botServeScripted(): boolean;
  /** beginToss: la pelota sigue en la mano del rival hasta su cuadro 2 (nivel 1); la guía congela la subida */
  botTossHandFirst(tutRival: boolean): boolean;
  /** beginToss (con botTossHandFirst): el clip del rival soltó la pelota */
  onBotTossRelease(): void;
  /** tickServeClock, reloj del saque en 0 tras una falta: la guía saca sola (nivel 2, P1; puntos guiados en que sacas tú) */
  autoServeOnFault(): boolean;
  /** placeForServe: el rival espera tu saque cerca de la red (nivel 8, P1; nivel 9, P2) */
  rivalWaitsAtNet(): boolean;
  /** pointTo, punto decidido: misiones de la guía (saque directo del nivel 1, DEFENSIVO del nivel 2, ZONA del nivel 8) */
  onPointMissions(w: Who): void;
  /** pointTo: avisos de misión que la guía guardó para el punto ganado (DESCONCENTRACIÓN del nivel 8, niveles 6 y 7) */
  onPointAlerts(w: Who): void;
  /** pointTo: el punto no suma en el marcador (práctica) */
  pointIsPractice(): boolean;
  /** pointTo: espera extra antes del punto siguiente (nivel 6: el rival va a por su raqueta) */
  nextPointExtraMs(): number;
  /** tickRallyClock: la cuenta del peloteo quieta (controles bloqueados por la guía del nivel 8) */
  rallyClockHeld(): boolean;
  /** tickRallyClock: con la cuenta en 0 falla también el golpe forzado (nivel 8, P2) */
  rallyZeroFails(): boolean;
  /** tutorialGuardPoint: tras cuántos golpes falla el rival en los puntos libres de la guía (niveles 6 y 8, P1); null = la regla de siempre */
  botMissAt(): number | null;
  /** announceServeSpeed: sin el aviso de la velocidad del saque (nivel 9, P1) */
  serveSpeedHidden(): boolean;
  // --- (B5, duelo, raqueta, poderes y COMBO)
  /** COMBO (barra, pausa, figura, AUTO, cue del rival): es la lección del COMBO (nivel 9, P1) */
  comboLesson(): boolean;
  /** autoTick: el AUTO pega recto (nivel 9, P1, salvo el golpe final) */
  autoAimStraight(): boolean;
  /** comboCanTap: el COMBO no se puede tocar todavía (nivel 9, P1, fuera de su momento) */
  comboTapBlocked(): boolean;
  /** comboOn: el COMBO ya está aunque el nivel sea bajo (nivel 9, desde el P2... y su P1 lo enseña) */
  comboTaughtNow(): boolean;
  /** duelAllRounds: el ganador del DUELO lo pone el guion (nivel 7); null = el de las rondas */
  duelWinner(): Who | null;
  /** duelRingOn: cuándo toca el rival en el DUELO (nivel 7); null = su cerebro */
  duelRivalTap(): number | null;
  /** duelTap: tu toque no cuenta (nivel 7, durante la explicación del DUELO) */
  duelTapIgnored(): boolean;
  /** tickDuel: true = la guía del DUELO (nivel 7) lleva este cuadro */
  duelTick(now: number, d: DuelState, dt: number): boolean;
  /** drawRacketArrow: la flecha a tu raqueta sobre el oscuro (nivel 6, P3) */
  racketArrowOnTop(): boolean;
  /** loseRacket: la raqueta sale más lejos y más alta (nivel 6: la del rival en el P2, la tuya en el P3) */
  racketFliesFar(a: Actor): boolean;
  /** racketPickup: el rival no recoge su raqueta en el peloteo (niveles 6 y 9) */
  rivalRacketLeft(): boolean;
  /** recoverRacket: el SMASH guiado del nivel 6 está en curso (al recoger su raqueta, el rival reacciona al punto) */
  rivalSmashLesson(): boolean;
  /** skyLaunch: mandaste al rival a las estrellas (nivel 9: su misión) */
  onRivalSkyLaunch(): void;
  /** zoneStart: la misión de la ZONA sale después, al ganar el punto (nivel 8, P1) */
  zoneMissionLater(): boolean;
  // --- (B6, interfaz y otros)
  /** clearComboPause: el marcador oculto (nivel 6, la cámara sobre el rival aturdido) */
  hudHidden(): boolean;
  /** fireImpact: a dónde va la devolución floja del rival aturdido (nivel 6, P2); null = al centro, como siempre */
  stunLobSpot(): { x: number; y: number } | null;
  /** fireImpact con tu ULTI: es la ULTI guiada del nivel 9, P2 (el rival pierde la raqueta y te la devuelve a ti) */
  ultiDisarmLesson(): boolean;
  /** fireImpact (solo con ultiDisarmLesson): tu jugador va bajo la T y la devolución va ahí */
  ultiDisarmSpot(): { x: number; y: number };
  /** fireImpact (solo con ultiDisarmLesson): el rival ya no tiene raqueta: sigue el ESPECIAL */
  onUltiDisarm(): void;
  /** inputVector, antes de todo (también del AUTO): sin moverte (nivel 8, explicaciones y empujón) */
  controlsBlocked(): boolean;
  /** inputVector, sin AUTO: quieto por la guía (nivel 9 P1, nivel 2, nivel 3 P3, nivel 6 P3) */
  inputFrozen(): boolean;
  /** liveAbilityTick: el ESPECIAL / la ULTI de la guía ya se puede pulsar (nivel 9, P2) */
  powerPressReady(): boolean;
  /** lockAbilities: el DEFENSIVO sigue apagado tras el saque (puntos guiados, nivel 4) */
  defensiveButtonOff(): boolean;
  /** noSideNotices: sin avisos laterales (nivel 8, P2: solo la cuenta del peloteo) */
  sideNoticesOff(): boolean;
  /** playerImpact: tu golpe defensivo se lee entero antes del aturdido (nivel 3, P4) */
  guidedDefContact(): boolean;
  /** playerImpact: el aviso de tu aturdido sobre el oscuro (nivel 6, P3) */
  stunTextOnTop(): boolean;
  /** playerImpact: el aviso de tu aturdido sale rápido (nivel 5, P4) */
  stunTextQuick(): boolean;
  /** renderActors: sin las estrellas de aturdido del rival (nivel 8) */
  dizzyHidden(): boolean;
  /** syncAbilityLock: el DEFENSIVO apagado por la guía (niveles 2, 4, 5, 6 y 9) */
  defensiveButtonLocked(): boolean;
  /** syncAbilityLock: el ESPECIAL / la ULTI apagados por la guía (niveles 7 y 9) */
  specialButtonLocked(): boolean;
  /** syncAbilityLock: el ESPECIAL / la ULTI que pide la guía se ve ENCENDIDO aunque otro bloqueo lo apague (niveles 4, 5, 6 y 9) */
  powerButtonForced(): boolean;
  /** unlocked: CARGANDO GOLPE lo controla la guía (nivel 4, sus puntos guiados) */
  chargeLessonNow(): boolean;
  // --- (B, create y guía que sigue en la escena)
  /** botones DEFENSIVO / ESPECIAL: la guía anota si lo usaste (nivel 6, P1); devuelve lo mismo */
  markPower(ok: boolean): boolean;
  /** botón ESPECIAL: null = la guía no decide; si no, lo que hizo el botón (nivel 9, P2) */
  guidedPowerPress(): boolean | null;
  /** botón ESPECIAL: la guía deja pulsarlo (nivel 6, P2: tras el reloj) */
  ultiGateOpen(): boolean;
  /** guidedReturnServe (niveles 8 y 9): nivel 9, tu jugador va bajo la T y la pelota va ahí; null = a ti */
  guidedReturnSpot(): { x: number; y: number } | null;
  /** botHit: el golpe del rival en el peloteo, cambiado por el guion (nivel 8, P1: a tu sitio bajo la T); `out` = es el que falla */
  botRallyShot(shot: BotShot, out: boolean): BotShot;
  /** guidedReturnServe: el rival devolvió el primer resto guiado (nivel 9: sigue la ULTI) */
  onGuidedReturn(): void;
  /** etapa 'tutorial': el guion de la guía de este cuadro */
  tick(): void;
  // --- (cambio 976, las 9 excepciones de la parte B)
  /** stageCamera: la cámara se acerca a lo que enseña la guía (nivel 6, P2: el rival aturdido y su raqueta) */
  cameraFocus(cam: Phaser.Cameras.Scene2D.Camera, dt: number): void;
  /** onServeButton: el saque está en la pausa de apuntar (nivel 1): el botón no hace nada */
  serveAimPaused(): boolean;
  /** onServeButton: tras lanzar, el golpe espera a la pausa del reloj (nivel 1, P2 y P3) */
  serveAimTooEarly(): boolean;
  /** onServeButton tras el reloj de apuntar: 'go' = se suelta y golpea, 'skip' = no era ese gesto; null = sin pausa */
  serveAimWait(fromTap: boolean): 'go' | 'skip' | null;
  // --- (paso 9, poderes)
  /** TIEMPO LENTO: el oscuro de la guía está a la vista (el poder no pone el suyo encima) */
  tutorialDimShown(): boolean;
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
  tossPaused: () => false,
  botServeHeld: () => false,
  ballFrozen: () => false,
  ballPaused: () => false,
  remateRingPause: () => false,
  botRemateLesson: () => false,
  lobStunPause: () => false,
  readyPoseOff: () => false,
  readyPoseHeld: () => false,
  botWaitsForPlayer: () => false,
  racketFetchHeld: () => false,
  botAbilitiesOff: () => false,
  serveTagHidden: () => false,
  comboHudForced: () => false,
  comboHudHidden: () => false,
  onPlayerDefensive: () => undefined,
  specialPress: () => null,
  comboCornerSpot: () => null,
  lungeLobSpot: () => null,
  botReturnScripted: () => false,
  guidedLobInPlay: () => false,
  guidedDash: () => false,
  onChargedHit: () => undefined,
  remateRingClock: () => false,
  remateRingHold: () => false,
  remateClockRunning: () => false,
  chargeAllowed: () => false,
  chargeCap: () => 0,
  remateJumpHeld: () => false,
  defensiveGuided: () => false,
  scriptedPoint: () => false,
  guidedPoint: () => null,
  guidedFeedShot: (shot) => shot,
  zonePushLesson: () => false,
  onZonePushLesson: () => undefined,
  botChargePose: () => false,
  botSpecialForced: () => false,
  botDropZeroOff: () => false,
  ballLate: () => false,
  botSmashSpot: () => null,
  botRemateLate: () => false,
  botSmashAim: () => null,
  guidedPointCount: () => 0,
  onPointPowers: () => undefined,
  serveHeld: () => false,
  botServeScripted: () => false,
  botTossHandFirst: () => false,
  onBotTossRelease: () => undefined,
  autoServeOnFault: () => false,
  rivalWaitsAtNet: () => false,
  onPointMissions: () => undefined,
  onPointAlerts: () => undefined,
  pointIsPractice: () => false,
  nextPointExtraMs: () => 0,
  rallyClockHeld: () => false,
  rallyZeroFails: () => false,
  botMissAt: () => null,
  serveSpeedHidden: () => false,
  comboLesson: () => false,
  autoAimStraight: () => false,
  comboTapBlocked: () => false,
  comboTaughtNow: () => false,
  duelWinner: () => null,
  duelRivalTap: () => null,
  duelTapIgnored: () => false,
  duelTick: () => false,
  racketArrowOnTop: () => false,
  racketFliesFar: () => false,
  rivalRacketLeft: () => false,
  rivalSmashLesson: () => false,
  onRivalSkyLaunch: () => undefined,
  zoneMissionLater: () => false,
  hudHidden: () => false,
  stunLobSpot: () => null,
  ultiDisarmLesson: () => false,
  ultiDisarmSpot: () => ({ x: 0, y: 0 }),
  onUltiDisarm: () => undefined,
  controlsBlocked: () => false,
  inputFrozen: () => false,
  powerPressReady: () => false,
  defensiveButtonOff: () => false,
  sideNoticesOff: () => false,
  guidedDefContact: () => false,
  stunTextOnTop: () => false,
  stunTextQuick: () => false,
  dizzyHidden: () => false,
  defensiveButtonLocked: () => false,
  specialButtonLocked: () => false,
  powerButtonForced: () => false,
  chargeLessonNow: () => false,
  markPower: (ok) => ok,
  guidedPowerPress: () => null,
  ultiGateOpen: () => true,
  guidedReturnSpot: () => null,
  botRallyShot: (shot) => shot,
  onGuidedReturn: () => undefined,
  tick: () => undefined,
  cameraFocus: () => undefined,
  serveAimPaused: () => false,
  serveAimTooEarly: () => false,
  serveAimWait: () => null,
  tutorialDimShown: () => false,
};
