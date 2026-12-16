# MAPA del partido (léelo antes de tocar el partido)

El partido es `src/scenes/MatchScene.ts`. Se está partiendo por pasos (plan: `docs/ANALISIS-PARTIR-MATCHSCENE.md`, secciones C y D).
Mientras dure, lo que todavía no se movió sigue en `MatchScene.ts`. Reglas para todas las IA: sección E.3 del análisis.

## ¿Dónde toco?

| Quiero cambiar… | Archivo | Estado |
|---|---|---|
| una constante del partido (tiempos, tamaños, textos de la guía) | `match/constants.ts` | ✔ paso 1 |
| un tipo del partido (`Actor`, `Who`, `Phase`…) | `match/types.ts` | ✔ paso 1 |
| el LOG de diagnóstico de red (1v1 y 2v2) | `match/net/NetDiag.ts` | ✔ paso 2 |
| el orden del cuadro | `match/frame.ts` (NO sin permiso del usuario); cada etapa es un método `stage…` de `MatchScene.ts` | ✔ paso 3 |
| el saque / golpes / puntos | `rally/ServeFlowCtl.ts` (saque) · `rally/HitsCtl.ts` (golpes, playerHit) · `rally/PointsCtl.ts` (startPoint, botes, pointTo, fin) · `rally/HitFxCtl.ts` (efectos) · `rally/ChargeCtl.ts` (tiro cargado, botones) · `rally/RemateCtl.ts` (tu remate) · `rally/MovementCtl.ts` (moverse: etapas jugador y rival) · `rally/BallFlightCtl.ts` (vuelo de la pelota: etapa pelota) | ✔ paso 14 |
| armar el partido (create: personajes, botones, HUD, efectos, teclado y toques, presentación) | `setup/MatchSetupCtl.ts` (8 pasos en orden fijo) | ✔ 16-12-2026 |
| tus DEFENSIVOS (SOMBRA, SUPERSALTO, ALAS, PATINAJE, PARPADEO, RAYO, DASH) | `powers/UserDefensiveCtl.ts` | ✔ paso 15 |
| tu ESPECIAL / SMASH, impactos, RESISTENCIA | `powers/SmashImpactCtl.ts` | ✔ paso 15 |
| el dibujo de la cancha, personajes y mascotas | `render/MatchView.ts` | ✔ paso 15 |
| qué se ve / opacidad / realce | `ui/UiArbiter.ts` (los demás solo hacen set/release) | pendiente: hoy en `MatchScene.ts` |
| lo que el partido le pregunta al tutorial | `tutorial/TutorialHooks.ts` (interfaz + NO_TUTORIAL) · `tutorial/TutorialDirector.ts` | ✔ paso 5 |
| un nivel del tutorial | `tutorial/levels/L<n>.ts` | ✔ L1, L2, Scripted (nivel 3), L4, L5, L6, L7, L8, SmashFlow (5 y 6) y GuideShared (varios niveles) (paso 6); el 9, hoy en `MatchScene.ts` |
| ancho de la cancha (HALF_W, Y_MIN, Y_MAX, setLane) | `match/lane.ts` | ✔ paso 6 |
| el COMBO | `combo/ComboCtl.ts` (barra, activación, pausa) · `combo/ComboGesture.ts` (figura, dedo, mira) · `combo/ComboSplit.ts` (pantalla dividida) · `combo/RemoteComboCtl.ts` (COMBO del bot y online) · `combo/RivalAgilityCtl.ts` | ✔ paso 8 |
| el DUELO EN LA RED | `duel/DuelCtl.ts` (usuario, bot y online) | ✔ paso 11 |
| el 2v2 sin red (aliado, rival que no recibe) | `doubles/DoublesCtl.ts` · la red 2v2 (`net2*`) sigue en `MatchScene.ts` | ✔ paso 11 |
| el rival bot (moverse, golpe, saque, DEFENSIVOS) | `bot/BotDriver.ts` · su remate: `bot/BotRemateCtl.ts` · su cuadro (ai.speed): `stageRival` en `rally/MovementCtl.ts` | ✔ paso 12 |
| un poder / una ULTI | `powers/<Nombre>Ctl.ts` | ✔ paso 9 |
| la red | `net/NetLinkCtl.ts` (conexión, envío, ping) · `net/NetRivalCtl.ts` (rival online en la cancha) · `net/NetRemotePowersCtl.ts` (sus poderes y cinemáticas) · `net/Net2Ctl.ts` (2v2 en red) | ✔ paso 13 |

## Estado compartido (MatchState)

`phase`, `server`, `serving`, `bounces`, `faults` viven en `match/MatchState.ts` (`m.state`): se leen libre (`m.phase`…) y se escriben
SOLO con sus setters (`m.state.setPhase(p, 'quién')`, `setServing`, `setBounces`, `setFaults`, `addFault`, `setServer`). `lastHitter` se
escribe con `recordHit`.

**Un solo dueño por dato compartido:** los campos son privados y se cambian solo con métodos del dueño (se leen libre):
- banderas del golpe en vuelo (`infernoFlight`, `superFlight`, `dashHit`, `netHit`…): `match/ShotFlags.ts` (`m.shot`): `launchInfernoBall(el?)`, `endInfernoBall()`, `setDashHit`, `setNetHit`…;
- empujón de la ZONA / COMBO pendiente (`zonePushOn`, `zonePushLong`, `zonePushDistance`, `zonePushComboMs`): `powers/ZoneCtl.ts`: `armZonePush`, `setZonePushOn`, `takeZonePush` (lo gasta quien devuelve);
- COMBO armado (`comboArmed`): `combo/ComboCtl.ts`: se arma al activarlo y se gasta con `disarmCombo()`.

- 34 campos más (16-12-2026) viven privados en su controlador, con getter y `set<Nombre>(v)`: la cabecera de cada controlador los lista en "DUEÑO ÚNICO" (p. ej. `serveClock`/`serveLet` en ServeFlowCtl, `smashArmed`/`superArmed` en SmashImpactCtl, `duelUsed` en DuelCtl, `netSnap` en NetRivalCtl).
- Siguen en la escena (son de ella): `bot`, `ai`, `brain`, `maxLob`, `maxLobWide`, `autoPlay`, `netCineSeen`, `paused`, `skinSwapping`.

Un dato nuevo compartido nace así: privado en su controlador, con getter y métodos con nombre. `node tools/check-match.mjs` da ERROR si la escena gana miembros, reenvíos o líneas de código.

## Cómo funciona un controlador

- Recibe la escena tipada (`m: MatchScene`) y puede LEER todo; su estado propio es `private`.
- Los campos de la escena que un controlador lee dejan de ser `private` (sin cambiar nada más).
- Lo de otro controlador se llama directo: `this.m.<controlador>.<método>()` (los reenvíos de la escena se borraron el 16-12-2026: no agregues nuevos).
- Callbacks de tweens / temporizadores / eventos: flechas `() =>`; para un `off`, la función guardada en un campo.

## Comprobaciones (desde `frontend/`)

- `npx tsc --noEmit` · `node tools/check-match.mjs` (tamaños, cabeceras, escrituras de interfaz) · `node tools/match-owners.mjs` (esta tabla).

## Tabla de dueños

Qué métodos (y de qué TEMA, por su nombre) escriben cada campo de `MatchScene`. Ordenada por cantidad de temas. Los
**puntos calientes** (3+ temas) son los que más errores dan: cada paso solo puede bajar ese número.

<!-- GENERADO: tabla de dueños (tools/match-owners.mjs). No editar a mano. -->

Medido: 2026-12-16 · campos: **367** · con 3+ temas (puntos calientes): **9** · sin escrituras (solo se leen o se inicializan): 61

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bot` | 216 | 8 | **bot, net, otros, rally, setup** | pickRival, asBot, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `maxLob` | 667 | 6 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, PointsCtl.checkBackWall, L4.tickG4 |
| `maxLobWide` | 669 | 5 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, L4.tickG4 |
| `netCineSeen` | 591 | 9 | **duel, escena, powers, setup** | stageCine, stageTime, DuelCtl.duelIntroEnd, DuelCtl.tickDuel, DuelCtl.duelEnd, ApocalipsisCtl.apocStart … (+3) |
| `ai` | 221 | 6 | **net, otros, rally, setup** | pickRival, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `brain` | 219 | 6 | **net, otros, rally, setup** | pickRival, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `autoPlay` | 1514 | 14 | **setup, tutorial, ui** | makeAutoButton, MatchSetupCtl.createControls, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `paused` | 232 | 6 | **net, setup, ui** | openSurrender, closeSurrender, NetLinkCtl.netHold, NetLinkCtl.netHoldEnd, MatchSetupCtl.resetForNewMatch, MatchSetupCtl.createControls |
| `skinSwapping` | 1021 | 3 | **combo, otros, setup** | toggleSkinPicker, RemoteComboCtl.toggleRivalComboPicker, MatchSetupCtl.resetForNewMatch |
| `netApplying` | 537 | 12 | doubles, net | DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, Net2Ctl.net2ApplyHit, NetLinkCtl.netApplyPoint, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction |
| `netLastMsgAt` | 3533 | 7 | net, setup | Net2Ctl.net2OnState, NetLinkCtl.netSetup, NetLinkCtl.netResume, MatchSetupCtl.createControls |
| `netRemote` | 558 | 7 | net, powers | NetLinkCtl.netSetup, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRemotePowersCtl.netEndBotFly, NetRemotePowersCtl.netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 2602 | 6 | bot, tutorial | moveToGuidedServeRest, BotDriver.steerBotToBall, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 387 | 5 | doubles, rally | DoublesCtl.allyDefensiveCheck, DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `netRivalSmashEl` | 700 | 5 | net, setup | Net2Ctl.net2ApplyAction, NetRemotePowersCtl.netRemoteSmashCine, NetRivalCtl.netApplyAction, MatchSetupCtl.createControls |
| `remateRescue` | 645 | 5 | powers, rally | RacketLostCtl.recoverRacket, RemateCtl.remateRescueStart, RemateCtl.stunRescueStart, ServeFlowCtl.placeForServe |
| `shotsThisPoint` | 281 | 5 | rally, tutorial | feedLessonBall, HitsCtl.recordHit, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `allyDash` | 386 | 4 | doubles, rally | DoublesCtl.allyMove, DoublesCtl.allyDefensive, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `allyRemote` | 361 | 4 | net, setup | Net2Ctl.net2MateAway, Net2Ctl.net2Promoted, Net2Ctl.net2MateBack, MatchSetupCtl.createActors |
| `autoServeT` | 1524 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 704 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 754 | 4 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge, MatchSetupCtl.resetForNewMatch |
| `chargeFull` | 755 | 4 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge, MatchSetupCtl.resetForNewMatch |
| `comboAgilityDive` | 806 | 4 | combo, rally | startComboAgilityCine, ComboCtl.comboActivate, ComboCtl.comboReset, HitsCtl.playerLunge |
| `comboGestureAim` | 909 | 4 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.lungeShot, HitsCtl.playerHit |
| `comboReadyPending` | 916 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboReady, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 562 | 4 | net, setup | NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRivalCtl.netRemoteLunge, MatchSetupCtl.createControls |
| `netForceAuthority` | 539 | 4 | poderes, rally | ballWatchdog, ServeFlowCtl.tossFault |
| `netRemateGrade` | 3673 | 4 | net, rally | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netWeak` | 3535 | 4 | net, setup | NetLinkCtl.netHold, NetLinkCtl.netSignalTick, MatchSetupCtl.createControls |
| `playerCombo` | 803 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboActivate, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `rallyOutMarkPending` | 746 | 4 | rally, setup | BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.startPoint, MatchSetupCtl.createServeAndFx |
| `rallyRemaining` | 744 | 4 | net, puntos | resetRallyClock, tickRallyClock, NetRivalCtl.netApplyAction |
| `resistAura` | 2215 | 4 | powers, setup | SmashImpactCtl.resistAuraFx, SmashImpactCtl.resistShieldClear, SmashImpactCtl.resistShieldBurst, MatchSetupCtl.resetForNewMatch |
| `wdAt` | 3485 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `ambienteHint` | 782 | 3 | escena, setup | preload, init, MatchSetupCtl.resetForNewMatch |
| `charging` | 752 | 3 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, MatchSetupCtl.resetForNewMatch |
| `comboAgilitySide` | 910 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboSpinSide` | 2657 | 3 | combo, rally | ComboCtl.tickComboPause, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboStrengthSide` | 907 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `dialog` | 231 | 3 | setup, ui | openSurrender, closeSurrender, MatchSetupCtl.resetForNewMatch |
| `duel` | 573 | 3 | duel, setup | DuelCtl.duelStart, DuelCtl.duelEnd, MatchSetupCtl.createControls |
| `duelCamK` | 584 | 3 | duel, escena | stageCamera, DuelCtl.duelCamera |
| `evServeKind` | 1057 | 3 | eventos, rally | resetMatchEventos, PointsCtl.startPoint, ServeFlowCtl.executeServe |
| `finaleBall` | 2327 | 3 | escena, rally | init, PointsCtl.stepFinaleBall, PointsCtl.pointTo |
| `lastDirAt` | 253 | 3 | rally, tutorial | MovementCtl.stagePlayer, L5.tickG5 |
| `lessonAim` | 249 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1025 | 3 | escena, otros | likeData, init |
| `lobZoomK` | 665 | 3 | escena, setup | stageCamera, MatchSetupCtl.createWorld |
| `netBotFly` | 569 | 3 | bot, net | BotDriver.botFly, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndBotFly |
| `netPendingToss` | 571 | 3 | net, rally | NetLinkCtl.netResume, NetRivalCtl.netApplyAction, PointsCtl.startPoint |
| `netPlaced` | 543 | 3 | rally, setup | PointsCtl.pointTo, ServeFlowCtl.placeForServe, MatchSetupCtl.createControls |
| `netPrevSmp` | 546 | 3 | net, setup | NetRivalCtl.netBotTick, NetRivalCtl.netAnchor, MatchSetupCtl.createControls |
| `rallyElapsed` | 743 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remoteComboUntil` | 913 | 3 | combo, net | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause, NetLinkCtl.netSetup |
| `rivalChargeSnd` | 778 | 3 | golpes, setup | rivalChargeFx, MatchSetupCtl.createActors |
| `rivalComboPicker` | 1624 | 3 | combo, setup | RemoteComboCtl.toggleRivalComboPicker, MatchSetupCtl.resetForNewMatch |
| `rivalSpinAim` | 1873 | 3 | bot, combo | BotDriver.applyBotShot, ComboCtl.startComboPause |
| `rivalTestPending` | 2655 | 3 | setup, tutorial | MatchSetupCtl.resetForNewMatch, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveHint` | 728 | 3 | rally, setup | ServeFlowCtl.showServeHint, ServeFlowCtl.hideServeHint, MatchSetupCtl.resetForNewMatch |
| `skinPicker` | 1561 | 3 | otros, setup | toggleSkinPicker, MatchSetupCtl.resetForNewMatch |
| `ally` | 313 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `ballHidden` | 1240 | 2 | rally, setup | BallFlightCtl.stageBall, MatchSetupCtl.createActors |
| `botDropZeroAt` | 651 | 2 | bot, escena | init, BotDriver.botHit |
| `botMissAt` | 2333 | 2 | rally, tutorial | PointsCtl.tutorialGuardPoint, L9c.tickG9c |
| `botName` | 210 | 2 | escena, net | init, NetLinkCtl.netSetup |
| `botNetPoint` | 649 | 2 | escena, rally | init, ServeFlowCtl.placeForServe |
| `botRemateGame` | 643 | 2 | bot, setup | BotRemateCtl.startBotRemate, MatchSetupCtl.createServeAndFx |
| `botRunTo` | 2597 | 2 | bot, rally | BotDriver.steerBotToBall, MovementCtl.stageRival |
| `botServeFaults` | 733 | 2 | rally, setup | ServeFlowCtl.serviceFault, MatchSetupCtl.createServeAndFx |
| `comboSpinBulge` | 906 | 2 | combo, rally | ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `contactClock` | 681 | 2 | rally, setup | BallFlightCtl.stageBall, MatchSetupCtl.createWorld |
| `coverKey` | 3439 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 583 | 2 | duel, net | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit |
| `ev` | 1053 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `evFx` | 1054 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `evHud` | 1055 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `guideCheckObjs` | 2858 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 654 | 2 | rally, setup | HitsCtl.recordHit, MatchSetupCtl.createServeAndFx |
| `lessonAsked` | 247 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 245 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 556 | 2 | net, setup | NetLinkCtl.netSendState, MatchSetupCtl.createControls |
| `netPingAt` | 3542 | 2 | net, setup | NetLinkCtl.netPingTick, MatchSetupCtl.createControls |
| `netPlacedAt` | 544 | 2 | rally, setup | ServeFlowCtl.placeForServe, MatchSetupCtl.createControls |
| `netPtOff` | 550 | 2 | net, setup | NetLinkCtl.netResume, MatchSetupCtl.createControls |
| `netRtt` | 3541 | 2 | net, setup | NetLinkCtl.netOnPong, MatchSetupCtl.createControls |
| `netStopRepeat` | 548 | 2 | net, setup | NetLinkCtl.netSendState, MatchSetupCtl.createControls |
| `perfectStreak` | 764 | 2 | rally, setup | HitsCtl.hitRewards, MatchSetupCtl.createWorld |
| `rallyDanger` | 742 | 2 | puntos, setup | drawRallyDanger, MatchSetupCtl.createServeAndFx |
| `rivalActors` | 316 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `rivalBrains` | 317 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `rivalComboTest` | 1623 | 2 | setup, tutorial | MatchSetupCtl.resetForNewMatch, TutorialDirector.resetPointRest |
| `rivalRingGold` | 770 | 2 | golpes, setup | rivalChargeFx, MatchSetupCtl.createActors |
| `rivalSpinCamOut` | 797 | 2 | combo, escena | stageCamera, RemoteComboCtl.botComboContact |
| `serveControlsOn` | 209 | 2 | escena, rally | init, ServeFlowCtl.setServeUi |
| `simClock` | 677 | 2 | escena, setup | stageSend, MatchSetupCtl.createWorld |
| `simRealAt` | 679 | 2 | escena, setup | stageSend, MatchSetupCtl.createWorld |
| `smashFlightEl` | 697 | 2 | powers, setup | SmashImpactCtl.setSmashFlight, MatchSetupCtl.createControls |
| `smashImpactBounced` | 698 | 2 | powers, rally | SmashImpactCtl.setSmashFlight, HitFxCtl.bounceFx |
| `spinCamOut` | 795 | 2 | escena, rally | stageCamera, HitsCtl.playerHit |
| `tornadoImg` | 717 | 2 | powers, setup | PowerLift.tickHurricaneLift, MatchSetupCtl.createServeAndFx |
| `tutPointsWon` | 242 | 2 | escena, rally | init, PointsCtl.pointTo |
| `winGoalShown` | 2570 | 2 | rally, tutorial | PointsCtl.startPoint, TutorialDirector.resetMatch |
| `guideHand` | 205 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `dropZeroBack` | 2330 | 5 | rally | BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.checkDropZeroBack, PointsCtl.pointTo |
| `dropZeroCameBack` | 2332 | 4 | rally | BallFlightCtl.stageBall, PointsCtl.startPoint, PointsCtl.handleBounce |
| `guidedServeRestHeld` | 2603 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `rallyStillT` | 2902 | 4 | puntos | resetRallyClock, tickRallyClock |
| `autoContactT` | 1526 | 3 | otros | autoMoveVector |
| `botDashFx` | 566 | 3 | rally | MovementCtl.stageRival |
| `botDefTrace` | 2349 | 3 | bot | BotDriver.botDefLog, BotDriver.botDefLogDecision |
| `botDefTry` | 303 | 3 | rally | HitsCtl.recordHit, MovementCtl.stageRival, PointsCtl.pointTo |
| `botPlan` | 734 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.catchBall |
| `chargeFullAt` | 683 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.updateCharge, HitsCtl.playerHit |
| `chargeSnd` | 776 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboTapAt` | 1914 | 3 | golpes | hitTap |
| `defBallHold` | 2099 | 3 | powers | UserDefensiveCtl.activateDash, UserDefensiveCtl.releaseDefHold |
| `guideNotice` | 208 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 204 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 2859 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 600 | 3 | golpes | lobOwnerTick |
| `lungeAt` | 2455 | 3 | rally | HitsCtl.playerLunge, HitsCtl.lungeShot, PointsCtl.resetPointRally |
| `netBotDash` | 564 | 3 | net | NetRivalCtl.netBotTick, NetRivalCtl.netApplyAction |
| `netNextSecond` | 541 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.serveLetCall, ServeFlowCtl.serviceFault |
| `rallyZeroT` | 2904 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 637 | 3 | rally | RemateCtl.remateHit, RemateCtl.endRemateFall, RemateCtl.aerialDefensiveSwing |
| `remateRecover` | 632 | 3 | rally | MovementCtl.stagePlayer, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `remateWhiffBlock` | 639 | 3 | rally | HitsCtl.checkHits, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `rivalKits` | 375 | 3 | escena | preload |
| `rivalSpriteOn` | 756 | 3 | golpes | rivalChargeFx |
| `serveReceiver` | 487 | 3 | rally | HitsCtl.recordHit, ServeFlowCtl.placeForServe |
| `_lastHitter` | 279 | 2 | rally | HitsCtl.recordHit, ServeFlowCtl.tossFault |
| `allyKit` | 376 | 2 | escena | preload |
| `allyName` | 318 | 2 | escena | init |
| `apocBallWatch` | 1242 | 2 | escena | stageRender |
| `autoChargeWant` | 1527 | 2 | otros | autoTick |
| `ballPulseAt` | 2834 | 2 | otros | tickBallPulse |
| `botPoseHeld` | 199 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 2659 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 641 | 2 | bot | BotRemateCtl.startBotRemate, BotRemateCtl.endBotRemate |
| `comboGesturePerfect` | 900 | 2 | combo | ComboCtl.startComboPause, ComboCtl.tickComboPause |
| `comboGestureSub` | 912 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboGestureTitle` | 911 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboPause` | 808 | 2 | combo | ComboCtl.startComboPause, ComboCtl.clearComboPause |
| `diagPausedLogged` | 3553 | 2 | escena | stagePause |
| `duelFrozen` | 580 | 2 | duel | DuelCtl.duelLaunchLob, DuelCtl.releaseDuelActors |
| `duelZoomAmt` | 586 | 2 | duel | DuelCtl.duelStart, DuelCtl.duelCamera |
| `entering` | 1233 | 2 | otros | entranceWalk |
| `epicPoint` | 578 | 2 | rally | HitsCtl.recordHit, HitsCtl.playerHit |
| `flu` | 3547 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 203 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 207 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 200 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 201 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 601 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 670 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 2102 | 2 | net | NetLinkCtl.netSetup, NetRivalCtl.netApplyAction |
| `netLungeAt` | 3538 | 2 | net | NetRemotePowersCtl.netRemoteDefensive, NetRivalCtl.netRemoteLunge |
| `netRemateHoldUntil` | 3671 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateOn` | 3662 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateRing` | 3667 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateT` | 3668 | 2 | net | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netBotTick |
| `prepBallHoldUntil` | 2104 | 2 | powers | UserDefensiveCtl.startWings |
| `rallyZeroLogged` | 3481 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 626 | 2 | rally | RemateCtl.startRemate, RemateCtl.endRemate |
| `remateShot` | 628 | 2 | rally | RemateCtl.remateHit |
| `remoteComboActor` | 914 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause |
| `remoteComboFrozen` | 3665 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.resumeRemoteComboFrozen |
| `rival2Name` | 319 | 2 | escena | init |
| `rivalCueKey` | 1874 | 2 | combo | ComboCtl.comboReset, RemoteComboCtl.tickRivalComboCue |
| `shadowRun` | 2107 | 2 | powers | UserDefensiveCtl.startShadow, UserDefensiveCtl.endShadowRun |
| `wdKey` | 3484 | 2 | poderes | ballWatchdog |
| `allyBrain` | 369 | 1 | setup | MatchSetupCtl.createActors |
| `allyTossAt` | 356 | 1 | rally | PointsCtl.startPoint |
| `ambientClock` | 2599 | 1 | setup | MatchSetupCtl.createWorld |
| `ambienteFrame` | 781 | 1 | render | MatchView.drawCourt |
| `ambienteKey` | 779 | 1 | render | MatchView.drawCourt |
| `aura` | 750 | 1 | setup | MatchSetupCtl.createActors |
| `autoAbilFor` | 1529 | 1 | otros | autoTick |
| `autoAimAt` | 1522 | 1 | otros | autoTick |
| `autoBtn` | 1515 | 1 | setup | MatchSetupCtl.createControls |
| `autoGap` | 1523 | 1 | otros | autoMoveVector |
| `backWall` | 673 | 1 | render | MatchView.drawCourt |
| `ball` | 217 | 1 | setup | MatchSetupCtl.createActors |
| `ballPulse` | 2833 | 1 | otros | tickBallPulse |
| `baseScrollX` | 250 | 1 | ui | layout |
| `board` | 920 | 1 | ui | createHud |
| `botAura` | 593 | 1 | setup | MatchSetupCtl.createControls |
| `botComboSlowUntil` | 1877 | 1 | combo | RemoteComboCtl.botComboContact |
| `botEmotes` | 709 | 1 | escena | preload |
| `botProd` | 647 | 1 | escena | init |
| `botRank` | 1023 | 1 | escena | init |
| `botServeY` | 735 | 1 | rally | PointsCtl.startPoint |
| `botSuperSmashAt` | 2364 | 1 | bot | BotDriver.showBotSuperSmash |
| `chargeAura` | 760 | 1 | setup | MatchSetupCtl.createActors |
| `chargeKind` | 772 | 1 | setup | MatchSetupCtl.createActors |
| `chargeMeter` | 759 | 1 | setup | MatchSetupCtl.createActors |
| `chargeRing` | 757 | 1 | setup | MatchSetupCtl.createActors |
| `chargeSparks` | 761 | 1 | setup | MatchSetupCtl.createActors |
| `chargeSprite` | 773 | 1 | setup | MatchSetupCtl.createActors |
| `cine` | 689 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `coach` | 236 | 1 | setup | MatchSetupCtl.createControls |
| `colorStyle` | 3428 | 1 | setup | MatchSetupCtl.createActors |
| `comboGestureScore` | 902 | 1 | combo | ComboCtl.tickComboPause |
| `comboHud` | 801 | 1 | ui | createHud |
| `comboNoFigure` | 904 | 1 | combo | ComboCtl.tickComboPause |
| `controlsBackdrop` | 918 | 1 | ui | layout |
| `dashBtn` | 224 | 1 | setup | MatchSetupCtl.createControls |
| `dashFx` | 671 | 1 | setup | MatchSetupCtl.createWorld |
| `defHoldUntil` | 2100 | 1 | powers | UserDefensiveCtl.activateDash |
| `diag` | 3545 | 1 | net | NetLinkCtl.netSetup |
| `diagDef` | 3551 | 1 | net | NetRemotePowersCtl.netRemoteDefensive |
| `dizzy` | 783 | 1 | setup | MatchSetupCtl.createActors |
| `dizzyP` | 785 | 1 | setup | MatchSetupCtl.createActors |
| `doubles` | 312 | 1 | escena | init |
| `dropZeroFx` | 661 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `duelCamMid` | 589 | 1 | duel | DuelCtl.duelStart |
| `duelTestBtn` | 1519 | 1 | setup | MatchSetupCtl.createControls |
| `duo` | 321 | 1 | escena | init |
| `elementFx` | 659 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `emotes` | 228 | 1 | setup | MatchSetupCtl.createControls |
| `energyCine` | 710 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `energyImpact` | 713 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `evMap` | 1052 | 1 | escena | init |
| `fire` | 693 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `fluStarved` | 3549 | 1 | net | NetRivalCtl.netBotTick |
| `ghosts` | 692 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `guide` | 169 | 1 | escena | init |
| `hitDbg` | 315 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `hud` | 800 | 1 | ui | createHud |
| `inferno` | 691 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `initData` | 1020 | 1 | escena | init |
| `intro2v2` | 1235 | 1 | escena | init |
| `joy` | 223 | 1 | setup | MatchSetupCtl.createControls |
| `keys` | 257 | 1 | setup | MatchSetupCtl.bindInput |
| `lesson` | 244 | 1 | escena | init |
| `likeQueue` | 1026 | 1 | escena | init |
| `lob` | 598 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `lobMarker` | 655 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `lobVignette` | 687 | 1 | setup | MatchSetupCtl.createWorld |
| `missions` | 393 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `net` | 535 | 1 | escena | init |
| `net2BotSend` | 365 | 1 | setup | MatchSetupCtl.createActors |
| `net2HostHitAt` | 367 | 1 | net | NetLinkCtl.netFlushHit |
| `net2MateEl` | 2114 | 1 | net | Net2Ctl.net2ApplyAction |
| `net2Rem` | 363 | 1 | setup | MatchSetupCtl.createActors |
| `netRemateDur` | 3669 | 1 | net | NetRemotePowersCtl.netRemoteRemate |
| `netTestOn` | 588 | 1 | rally | ServeFlowCtl.placeForServe |
| `netView` | 702 | 1 | render | MatchView.drawCourt |
| `passiveAgility` | 271 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passivePrecision` | 272 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveResistOn` | 278 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveSpin` | 276 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveStrength` | 274 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `pets` | 215 | 1 | setup | MatchSetupCtl.createActors |
| `player` | 213 | 1 | setup | MatchSetupCtl.createActors |
| `pointStats` | 653 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `rallyCountdown` | 741 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `rallyZeroAt` | 3483 | 1 | puntos | tickRallyClock |
| `rivalAura` | 768 | 1 | setup | MatchSetupCtl.createActors |
| `rivalChargeKind` | 774 | 1 | setup | MatchSetupCtl.createActors |
| `rivalChargeSprite` | 775 | 1 | setup | MatchSetupCtl.createActors |
| `rivalComboBtn` | 1621 | 1 | setup | MatchSetupCtl.createControls |
| `rivalCover` | 469 | 1 | doubles | DoublesCtl.doublesTick |
| `rivalLevel` | 212 | 1 | escena | init |
| `rivalPick` | 323 | 1 | escena | init |
| `rivalRing` | 769 | 1 | setup | MatchSetupCtl.createActors |
| `rivalSparks` | 766 | 1 | setup | MatchSetupCtl.createActors |
| `score` | 222 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `serveAI` | 731 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveAim` | 749 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveBox` | 727 | 1 | rally | ServeFlowCtl.computeServeBox |
| `serveClockText` | 738 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveCountdown` | 740 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveCtl` | 730 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveNormalBtn` | 747 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveSpinBtn` | 748 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveTag` | 663 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveZone` | 737 | 1 | rally | PointsCtl.startPoint |
| `sideScoreMarker` | 229 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 230 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 1630 | 1 | setup | MatchSetupCtl.createControls |
| `skyMeBtn` | 1517 | 1 | setup | MatchSetupCtl.createControls |
| `slowMo` | 630 | 1 | poderes | setSlowMo |
| `smashBtn` | 225 | 1 | setup | MatchSetupCtl.createControls |
| `smashEl` | 695 | 1 | setup | MatchSetupCtl.createControls |
| `smashGlow` | 2113 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `smoke` | 657 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `spectatorsCheer` | 2337 | 1 | render | MatchView.drawCourt |
| `spectatorsServe` | 2338 | 1 | render | MatchView.drawCourt |
| `stunFog` | 1518 | 1 | setup | MatchSetupCtl.createControls |
| `surrenderBtn` | 226 | 1 | setup | MatchSetupCtl.createControls |
| `testBtn` | 1516 | 1 | setup | MatchSetupCtl.createControls |
| `timingRing` | 763 | 1 | setup | MatchSetupCtl.createWorld |
| `tornado` | 715 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `tossFromDy` | 720 | 1 | rally | ServeFlowCtl.beginToss |
| `tut` | 2996 | 1 | escena | init |
| `tutMissions` | 238 | 1 | escena | init |
| `tutMissionsRequired` | 240 | 1 | escena | init |
| `tutorial` | 234 | 1 | escena | init |
| `tutorialBetMissAt` | 2334 | 1 | rally | PointsCtl.tutorialGuardPoint |
| `vertDir` | 255 | 1 | rally | MovementCtl.stagePlayer |
| `vertSince` | 256 | 1 | rally | MovementCtl.stagePlayer |
| `wallFx` | 674 | 1 | setup | MatchSetupCtl.createWorld |
| `windSphere` | 718 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `zone` | 269 | 1 | setup | MatchSetupCtl.createScoreAndZone |

Campos sin escrituras fuera de su declaración: `lastDir`, `state`, `shot`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `starGlows`, `defFailText`, `iceTrails`, `tutDirector`, `zoneCtl`, `racketCtl`, `slowCtl`, `meteorCtl`, `defDimCtl`, `samuraiCtl`, `defEvoCtl`, `rivalAgilityCtl`, `setup`, `movement`, `ballFlight`, `view`, `smashImpact`, `userDef`, `serveFlow`, `pointsCtl`, `hitsCtl`, `hitFxCtl`, `chargeCtl`, `remateCtl`, `netLink`, `netRival`, `netRemotePowers`, `net2Ctl`, `botDriver`, `botRemateCtl`, `doublesCtl`, `duelCtl`, `comboCtl`, `comboGestureCtl`, `comboSplitCtl`, `remoteComboCtl`, `hurricaneCtl`, `dogCtl`, `skyCtl`, `powerLift`, `apocCtl`, `legendCtl`, `infernoCtl`, `ultiCtl`, `ui`, `frameData`, `diag2`, `netDiag`

<!-- /GENERADO -->

## Orden del cuadro

Copia de `match/frame.ts` (si cambia allá, cambia aquí). ⛔ = la etapa puede devolver 'stop': el resto del cuadro no corre (tampoco 'enviar').

| # | Etapa | Método | Salida |
|---|---|---|---|
| 1 | siempre | stageAlways | |
| 2 | pausa | stagePause | ⛔ en pausa |
| 3 | comboHud | stageComboHud | |
| 4 | pausaCombo | stageComboPause | ⛔ pausa del COMBO |
| 5 | comboRemoto | stageRemoteCombo | ⛔ COMBO del rival |
| 6 | relojes | stageClocks | |
| 7 | cinematica | stageCine | ⛔ cinemática del SMASH |
| 8 | legendaria | stageLegend | ⛔ ULTI LEGENDARIA |
| 9 | duelo | stageDuel | ⛔ DUELO EN LA RED |
| 10 | tiempo | stageTime | |
| 11 | jugador | stagePlayer | |
| 12 | rival | stageRival | |
| 13 | apoyo | stageSupport | |
| 14 | tutorial | stageTutorial | |
| 15 | pelota | stageBall | ⛔ si cineLock |
| 16 | dueloCheck | stageDuelCheck | ⛔ si empezó el duelo |
| 17 | globo | stageLob | |
| 18 | dibujo | stageRender | |
| 19 | camara | stageCamera | |
| 20 | enviar | stageSend | |

Lo que pasa de una etapa a otra va en `Frame` (`frame.ts`): deltaMs, realDt, dt, remateAtFrameStart, frozen, pl, bt, lob, insideLob, pp.

## Quién está editando

Una línea por agente: archivo, desde cuándo. Si tu archivo está tomado, espera.

- (libre)
