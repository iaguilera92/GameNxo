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

Medido: 2026-12-16 · campos: **366** · con 3+ temas (puntos calientes): **9** · sin escrituras (solo se leen o se inicializan): 60

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bot` | 231 | 8 | **bot, escena, net, otros, rally** | pickRival, create, asBot, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `maxLob` | 682 | 6 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, PointsCtl.checkBackWall, L4.tickG4 |
| `maxLobWide` | 684 | 5 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, L4.tickG4 |
| `ai` | 236 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `brain` | 234 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `autoPlay` | 1991 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 606 | 9 | **duel, escena, powers** | create, stageCine, stageTime, DuelCtl.duelIntroEnd, DuelCtl.tickDuel, DuelCtl.duelEnd … (+3) |
| `paused` | 247 | 6 | **escena, net, ui** | create, openSurrender, closeSurrender, NetLinkCtl.netHold, NetLinkCtl.netHoldEnd |
| `skinSwapping` | 1036 | 3 | **combo, escena, otros** | create, toggleSkinPicker, RemoteComboCtl.toggleRivalComboPicker |
| `netApplying` | 552 | 12 | doubles, net | DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, Net2Ctl.net2ApplyHit, NetLinkCtl.netApplyPoint, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction |
| `netLastMsgAt` | 4009 | 7 | escena, net | create, Net2Ctl.net2OnState, NetLinkCtl.netSetup, NetLinkCtl.netResume |
| `netRemote` | 573 | 7 | net, powers | NetLinkCtl.netSetup, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRemotePowersCtl.netEndBotFly, NetRemotePowersCtl.netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 3079 | 6 | bot, tutorial | moveToGuidedServeRest, BotDriver.steerBotToBall, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 402 | 5 | doubles, rally | DoublesCtl.allyDefensiveCheck, DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `netRivalSmashEl` | 715 | 5 | escena, net | create, Net2Ctl.net2ApplyAction, NetRemotePowersCtl.netRemoteSmashCine, NetRivalCtl.netApplyAction |
| `remateRescue` | 660 | 5 | powers, rally | RacketLostCtl.recoverRacket, RemateCtl.remateRescueStart, RemateCtl.stunRescueStart, ServeFlowCtl.placeForServe |
| `shotsThisPoint` | 296 | 5 | rally, tutorial | feedLessonBall, HitsCtl.recordHit, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `allyDash` | 401 | 4 | doubles, rally | DoublesCtl.allyMove, DoublesCtl.allyDefensive, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `allyRemote` | 376 | 4 | escena, net | create, Net2Ctl.net2MateAway, Net2Ctl.net2Promoted, Net2Ctl.net2MateBack |
| `autoServeT` | 2001 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 719 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 769 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `chargeFull` | 770 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `comboAgilityDive` | 821 | 4 | combo, rally | startComboAgilityCine, ComboCtl.comboActivate, ComboCtl.comboReset, HitsCtl.playerLunge |
| `comboGestureAim` | 924 | 4 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.lungeShot, HitsCtl.playerHit |
| `comboReadyPending` | 931 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboReady, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 577 | 4 | escena, net | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRivalCtl.netRemoteLunge |
| `netForceAuthority` | 554 | 4 | poderes, rally | ballWatchdog, ServeFlowCtl.tossFault |
| `netRemateGrade` | 4149 | 4 | net, rally | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netWeak` | 4011 | 4 | escena, net | create, NetLinkCtl.netHold, NetLinkCtl.netSignalTick |
| `playerCombo` | 818 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboActivate, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `rallyOutMarkPending` | 761 | 4 | escena, rally | create, BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.startPoint |
| `rallyRemaining` | 759 | 4 | net, puntos | resetRallyClock, tickRallyClock, NetRivalCtl.netApplyAction |
| `resistAura` | 2692 | 4 | escena, powers | create, SmashImpactCtl.resistAuraFx, SmashImpactCtl.resistShieldClear, SmashImpactCtl.resistShieldBurst |
| `wdAt` | 3961 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `charging` | 767 | 3 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboAgilitySide` | 925 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboSpinSide` | 3134 | 3 | combo, rally | ComboCtl.tickComboPause, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboStrengthSide` | 922 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `dialog` | 246 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 588 | 3 | duel, escena | create, DuelCtl.duelStart, DuelCtl.duelEnd |
| `duelCamK` | 599 | 3 | duel, escena | stageCamera, DuelCtl.duelCamera |
| `evServeKind` | 1072 | 3 | eventos, rally | resetMatchEventos, PointsCtl.startPoint, ServeFlowCtl.executeServe |
| `finaleBall` | 2804 | 3 | escena, rally | init, PointsCtl.stepFinaleBall, PointsCtl.pointTo |
| `lastDirAt` | 268 | 3 | rally, tutorial | MovementCtl.stagePlayer, L5.tickG5 |
| `lessonAim` | 264 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1040 | 3 | escena, otros | likeData, init |
| `netBotFly` | 584 | 3 | bot, net | BotDriver.botFly, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndBotFly |
| `netPendingToss` | 586 | 3 | net, rally | NetLinkCtl.netResume, NetRivalCtl.netApplyAction, PointsCtl.startPoint |
| `netPlaced` | 558 | 3 | escena, rally | create, PointsCtl.pointTo, ServeFlowCtl.placeForServe |
| `netPrevSmp` | 561 | 3 | escena, net | create, NetRivalCtl.netBotTick, NetRivalCtl.netAnchor |
| `rallyElapsed` | 758 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remoteComboUntil` | 928 | 3 | combo, net | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause, NetLinkCtl.netSetup |
| `rivalChargeSnd` | 793 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2101 | 3 | combo, escena | create, RemoteComboCtl.toggleRivalComboPicker |
| `rivalSpinAim` | 2350 | 3 | bot, combo | BotDriver.applyBotShot, ComboCtl.startComboPause |
| `rivalTestPending` | 3132 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveHint` | 743 | 3 | escena, rally | create, ServeFlowCtl.showServeHint, ServeFlowCtl.hideServeHint |
| `skinPicker` | 2038 | 3 | escena, otros | create, toggleSkinPicker |
| `ally` | 328 | 2 | 2v2, escena | resetMatchDoubles, create |
| `ballHidden` | 1717 | 2 | escena, rally | create, BallFlightCtl.stageBall |
| `botDropZeroAt` | 666 | 2 | bot, escena | init, BotDriver.botHit |
| `botMissAt` | 2810 | 2 | rally, tutorial | PointsCtl.tutorialGuardPoint, L9c.tickG9c |
| `botName` | 225 | 2 | escena, net | init, NetLinkCtl.netSetup |
| `botNetPoint` | 664 | 2 | escena, rally | init, ServeFlowCtl.placeForServe |
| `botRemateGame` | 658 | 2 | bot, escena | create, BotRemateCtl.startBotRemate |
| `botRunTo` | 3074 | 2 | bot, rally | BotDriver.steerBotToBall, MovementCtl.stageRival |
| `botServeFaults` | 748 | 2 | escena, rally | create, ServeFlowCtl.serviceFault |
| `comboSpinBulge` | 921 | 2 | combo, rally | ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `contactClock` | 696 | 2 | escena, rally | create, BallFlightCtl.stageBall |
| `coverKey` | 3915 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 598 | 2 | duel, net | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit |
| `ev` | 1068 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1069 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1070 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 3335 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 669 | 2 | escena, rally | create, HitsCtl.recordHit |
| `lessonAsked` | 262 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 260 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 571 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `netPingAt` | 4018 | 2 | escena, net | create, NetLinkCtl.netPingTick |
| `netPlacedAt` | 559 | 2 | escena, rally | create, ServeFlowCtl.placeForServe |
| `netPtOff` | 565 | 2 | escena, net | create, NetLinkCtl.netResume |
| `netRtt` | 4017 | 2 | escena, net | create, NetLinkCtl.netOnPong |
| `netStopRepeat` | 563 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `perfectStreak` | 779 | 2 | escena, rally | create, HitsCtl.hitRewards |
| `rallyDanger` | 757 | 2 | escena, puntos | create, drawRallyDanger |
| `rivalActors` | 331 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 332 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2100 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 785 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 812 | 2 | combo, escena | stageCamera, RemoteComboCtl.botComboContact |
| `serveControlsOn` | 224 | 2 | escena, rally | init, ServeFlowCtl.setServeUi |
| `smashFlightEl` | 712 | 2 | escena, powers | create, SmashImpactCtl.setSmashFlight |
| `smashImpactBounced` | 713 | 2 | powers, rally | SmashImpactCtl.setSmashFlight, HitFxCtl.bounceFx |
| `spinCamOut` | 810 | 2 | escena, rally | stageCamera, HitsCtl.playerHit |
| `tornadoImg` | 732 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 257 | 2 | escena, rally | init, PointsCtl.pointTo |
| `winGoalShown` | 3047 | 2 | rally, tutorial | PointsCtl.startPoint, TutorialDirector.resetMatch |
| `guideHand` | 220 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `dropZeroBack` | 2807 | 5 | rally | BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.checkDropZeroBack, PointsCtl.pointTo |
| `dropZeroCameBack` | 2809 | 4 | rally | BallFlightCtl.stageBall, PointsCtl.startPoint, PointsCtl.handleBounce |
| `guidedServeRestHeld` | 3080 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `rallyStillT` | 3379 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 797 | 3 | escena | preload, init, create |
| `autoContactT` | 2003 | 3 | otros | autoMoveVector |
| `botDashFx` | 581 | 3 | rally | MovementCtl.stageRival |
| `botDefTrace` | 2826 | 3 | bot | BotDriver.botDefLog, BotDriver.botDefLogDecision |
| `botDefTry` | 318 | 3 | rally | HitsCtl.recordHit, MovementCtl.stageRival, PointsCtl.pointTo |
| `botPlan` | 749 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.catchBall |
| `chargeFullAt` | 698 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.updateCharge, HitsCtl.playerHit |
| `chargeSnd` | 791 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboTapAt` | 2391 | 3 | golpes | hitTap |
| `defBallHold` | 2576 | 3 | powers | UserDefensiveCtl.activateDash, UserDefensiveCtl.releaseDefHold |
| `guideNotice` | 223 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 219 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 3336 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 615 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 680 | 3 | escena | create, stageCamera |
| `lungeAt` | 2932 | 3 | rally | HitsCtl.playerLunge, HitsCtl.lungeShot, PointsCtl.resetPointRally |
| `netBotDash` | 579 | 3 | net | NetRivalCtl.netBotTick, NetRivalCtl.netApplyAction |
| `netNextSecond` | 556 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.serveLetCall, ServeFlowCtl.serviceFault |
| `rallyZeroT` | 3381 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 652 | 3 | rally | RemateCtl.remateHit, RemateCtl.endRemateFall, RemateCtl.aerialDefensiveSwing |
| `remateRecover` | 647 | 3 | rally | MovementCtl.stagePlayer, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `remateWhiffBlock` | 654 | 3 | rally | HitsCtl.checkHits, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `rivalKits` | 390 | 3 | escena | preload |
| `rivalSpriteOn` | 771 | 3 | golpes | rivalChargeFx |
| `serveReceiver` | 502 | 3 | rally | HitsCtl.recordHit, ServeFlowCtl.placeForServe |
| `_lastHitter` | 294 | 2 | rally | HitsCtl.recordHit, ServeFlowCtl.tossFault |
| `allyKit` | 391 | 2 | escena | preload |
| `allyName` | 333 | 2 | escena | init |
| `apocBallWatch` | 1719 | 2 | escena | stageRender |
| `autoChargeWant` | 2004 | 2 | otros | autoTick |
| `ballPulseAt` | 3311 | 2 | otros | tickBallPulse |
| `botPoseHeld` | 214 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 3136 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 656 | 2 | bot | BotRemateCtl.startBotRemate, BotRemateCtl.endBotRemate |
| `comboGesturePerfect` | 915 | 2 | combo | ComboCtl.startComboPause, ComboCtl.tickComboPause |
| `comboGestureSub` | 927 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboGestureTitle` | 926 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboPause` | 823 | 2 | combo | ComboCtl.startComboPause, ComboCtl.clearComboPause |
| `diagPausedLogged` | 4029 | 2 | escena | stagePause |
| `duelFrozen` | 595 | 2 | duel | DuelCtl.duelLaunchLob, DuelCtl.releaseDuelActors |
| `duelZoomAmt` | 601 | 2 | duel | DuelCtl.duelStart, DuelCtl.duelCamera |
| `entering` | 1710 | 2 | otros | entranceWalk |
| `epicPoint` | 593 | 2 | rally | HitsCtl.recordHit, HitsCtl.playerHit |
| `flu` | 4023 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 218 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 222 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 215 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 216 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 616 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 685 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 2579 | 2 | net | NetLinkCtl.netSetup, NetRivalCtl.netApplyAction |
| `netLungeAt` | 4014 | 2 | net | NetRemotePowersCtl.netRemoteDefensive, NetRivalCtl.netRemoteLunge |
| `netRemateHoldUntil` | 4147 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateOn` | 4138 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateRing` | 4143 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateT` | 4144 | 2 | net | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netBotTick |
| `prepBallHoldUntil` | 2581 | 2 | powers | UserDefensiveCtl.startWings |
| `rallyZeroLogged` | 3957 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 641 | 2 | rally | RemateCtl.startRemate, RemateCtl.endRemate |
| `remateShot` | 643 | 2 | rally | RemateCtl.remateHit |
| `remoteComboActor` | 929 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause |
| `remoteComboFrozen` | 4141 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.resumeRemoteComboFrozen |
| `rival2Name` | 334 | 2 | escena | init |
| `rivalCueKey` | 2351 | 2 | combo | ComboCtl.comboReset, RemoteComboCtl.tickRivalComboCue |
| `shadowRun` | 2584 | 2 | powers | UserDefensiveCtl.startShadow, UserDefensiveCtl.endShadowRun |
| `simClock` | 692 | 2 | escena | create, stageSend |
| `simRealAt` | 694 | 2 | escena | create, stageSend |
| `wdKey` | 3960 | 2 | poderes | ballWatchdog |
| `allyBrain` | 384 | 1 | escena | create |
| `allyTossAt` | 371 | 1 | rally | PointsCtl.startPoint |
| `ambientClock` | 3076 | 1 | escena | create |
| `ambienteFrame` | 796 | 1 | render | MatchView.drawCourt |
| `ambienteKey` | 794 | 1 | render | MatchView.drawCourt |
| `aura` | 765 | 1 | escena | create |
| `autoAbilFor` | 2006 | 1 | otros | autoTick |
| `autoAimAt` | 1999 | 1 | otros | autoTick |
| `autoBtn` | 1992 | 1 | escena | create |
| `autoGap` | 2000 | 1 | otros | autoMoveVector |
| `backWall` | 688 | 1 | render | MatchView.drawCourt |
| `ball` | 232 | 1 | escena | create |
| `ballPulse` | 3310 | 1 | otros | tickBallPulse |
| `baseScrollX` | 265 | 1 | ui | layout |
| `board` | 935 | 1 | ui | createHud |
| `botAura` | 608 | 1 | escena | create |
| `botComboSlowUntil` | 2354 | 1 | combo | RemoteComboCtl.botComboContact |
| `botEmotes` | 724 | 1 | escena | preload |
| `botProd` | 662 | 1 | escena | init |
| `botRank` | 1038 | 1 | escena | init |
| `botServeY` | 750 | 1 | rally | PointsCtl.startPoint |
| `botSuperSmashAt` | 2841 | 1 | bot | BotDriver.showBotSuperSmash |
| `chargeAura` | 775 | 1 | escena | create |
| `chargeKind` | 787 | 1 | escena | create |
| `chargeMeter` | 774 | 1 | escena | create |
| `chargeRing` | 772 | 1 | escena | create |
| `chargeSparks` | 776 | 1 | escena | create |
| `chargeSprite` | 788 | 1 | escena | create |
| `cine` | 704 | 1 | escena | create |
| `coach` | 251 | 1 | escena | create |
| `colorStyle` | 3904 | 1 | escena | create |
| `comboGestureScore` | 917 | 1 | combo | ComboCtl.tickComboPause |
| `comboHud` | 816 | 1 | ui | createHud |
| `comboNoFigure` | 919 | 1 | combo | ComboCtl.tickComboPause |
| `controlsBackdrop` | 933 | 1 | ui | layout |
| `dashBtn` | 239 | 1 | escena | create |
| `dashFx` | 686 | 1 | escena | create |
| `defHoldUntil` | 2577 | 1 | powers | UserDefensiveCtl.activateDash |
| `diag` | 4021 | 1 | net | NetLinkCtl.netSetup |
| `diagDef` | 4027 | 1 | net | NetRemotePowersCtl.netRemoteDefensive |
| `dizzy` | 798 | 1 | escena | create |
| `dizzyP` | 800 | 1 | escena | create |
| `doubles` | 327 | 1 | escena | init |
| `dropZeroFx` | 676 | 1 | escena | create |
| `duelCamMid` | 604 | 1 | duel | DuelCtl.duelStart |
| `duelTestBtn` | 1996 | 1 | escena | create |
| `duo` | 336 | 1 | escena | init |
| `elementFx` | 674 | 1 | escena | create |
| `emotes` | 243 | 1 | escena | create |
| `energyCine` | 725 | 1 | escena | create |
| `energyImpact` | 728 | 1 | escena | create |
| `evMap` | 1067 | 1 | escena | init |
| `fire` | 708 | 1 | escena | create |
| `fluStarved` | 4025 | 1 | net | NetRivalCtl.netBotTick |
| `ghosts` | 707 | 1 | escena | create |
| `guide` | 184 | 1 | escena | init |
| `hitDbg` | 330 | 1 | escena | create |
| `hud` | 815 | 1 | ui | createHud |
| `inferno` | 706 | 1 | escena | create |
| `initData` | 1035 | 1 | escena | init |
| `intro2v2` | 1712 | 1 | escena | init |
| `joy` | 238 | 1 | escena | create |
| `keys` | 272 | 1 | escena | create |
| `lesson` | 259 | 1 | escena | init |
| `likeQueue` | 1041 | 1 | escena | init |
| `lob` | 613 | 1 | escena | create |
| `lobMarker` | 670 | 1 | escena | create |
| `lobVignette` | 702 | 1 | escena | create |
| `missions` | 408 | 1 | escena | create |
| `net` | 550 | 1 | escena | init |
| `net2BotSend` | 380 | 1 | escena | create |
| `net2HostHitAt` | 382 | 1 | net | NetLinkCtl.netFlushHit |
| `net2MateEl` | 2591 | 1 | net | Net2Ctl.net2ApplyAction |
| `net2Rem` | 378 | 1 | escena | create |
| `netRemateDur` | 4145 | 1 | net | NetRemotePowersCtl.netRemoteRemate |
| `netTestOn` | 603 | 1 | rally | ServeFlowCtl.placeForServe |
| `netView` | 717 | 1 | render | MatchView.drawCourt |
| `passiveAgility` | 286 | 1 | escena | create |
| `passivePrecision` | 287 | 1 | escena | create |
| `passiveResistOn` | 293 | 1 | escena | create |
| `passiveSpin` | 291 | 1 | escena | create |
| `passiveStrength` | 289 | 1 | escena | create |
| `pets` | 230 | 1 | escena | create |
| `player` | 228 | 1 | escena | create |
| `pointStats` | 668 | 1 | escena | create |
| `rallyCountdown` | 756 | 1 | escena | create |
| `rallyZeroAt` | 3959 | 1 | puntos | tickRallyClock |
| `rivalAura` | 783 | 1 | escena | create |
| `rivalChargeKind` | 789 | 1 | escena | create |
| `rivalChargeSprite` | 790 | 1 | escena | create |
| `rivalComboBtn` | 2098 | 1 | escena | create |
| `rivalCover` | 484 | 1 | doubles | DoublesCtl.doublesTick |
| `rivalLevel` | 227 | 1 | escena | init |
| `rivalPick` | 338 | 1 | escena | init |
| `rivalRing` | 784 | 1 | escena | create |
| `rivalSparks` | 781 | 1 | escena | create |
| `score` | 237 | 1 | escena | create |
| `serveAI` | 746 | 1 | escena | create |
| `serveAim` | 764 | 1 | escena | create |
| `serveBox` | 742 | 1 | rally | ServeFlowCtl.computeServeBox |
| `serveClockText` | 753 | 1 | escena | create |
| `serveCountdown` | 755 | 1 | escena | create |
| `serveCtl` | 745 | 1 | escena | create |
| `serveNormalBtn` | 762 | 1 | escena | create |
| `serveSpinBtn` | 763 | 1 | escena | create |
| `serveTag` | 678 | 1 | escena | create |
| `serveZone` | 752 | 1 | rally | PointsCtl.startPoint |
| `sideScoreMarker` | 244 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 245 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 2107 | 1 | escena | create |
| `skyMeBtn` | 1994 | 1 | escena | create |
| `slowMo` | 645 | 1 | poderes | setSlowMo |
| `smashBtn` | 240 | 1 | escena | create |
| `smashEl` | 710 | 1 | escena | create |
| `smashGlow` | 2590 | 1 | escena | create |
| `smoke` | 672 | 1 | escena | create |
| `spectatorsCheer` | 2814 | 1 | render | MatchView.drawCourt |
| `spectatorsServe` | 2815 | 1 | render | MatchView.drawCourt |
| `stunFog` | 1995 | 1 | escena | create |
| `surrenderBtn` | 241 | 1 | escena | create |
| `testBtn` | 1993 | 1 | escena | create |
| `timingRing` | 778 | 1 | escena | create |
| `tornado` | 730 | 1 | escena | create |
| `tossFromDy` | 735 | 1 | rally | ServeFlowCtl.beginToss |
| `tut` | 3473 | 1 | escena | init |
| `tutMissions` | 253 | 1 | escena | init |
| `tutMissionsRequired` | 255 | 1 | escena | init |
| `tutorial` | 249 | 1 | escena | init |
| `tutorialBetMissAt` | 2811 | 1 | rally | PointsCtl.tutorialGuardPoint |
| `vertDir` | 270 | 1 | rally | MovementCtl.stagePlayer |
| `vertSince` | 271 | 1 | rally | MovementCtl.stagePlayer |
| `wallFx` | 689 | 1 | escena | create |
| `windSphere` | 733 | 1 | escena | create |
| `zone` | 284 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `state`, `shot`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `starGlows`, `defFailText`, `iceTrails`, `tutDirector`, `zoneCtl`, `racketCtl`, `slowCtl`, `meteorCtl`, `defDimCtl`, `samuraiCtl`, `defEvoCtl`, `rivalAgilityCtl`, `movement`, `ballFlight`, `view`, `smashImpact`, `userDef`, `serveFlow`, `pointsCtl`, `hitsCtl`, `hitFxCtl`, `chargeCtl`, `remateCtl`, `netLink`, `netRival`, `netRemotePowers`, `net2Ctl`, `botDriver`, `botRemateCtl`, `doublesCtl`, `duelCtl`, `comboCtl`, `comboGestureCtl`, `comboSplitCtl`, `remoteComboCtl`, `hurricaneCtl`, `dogCtl`, `skyCtl`, `powerLift`, `apocCtl`, `legendCtl`, `infernoCtl`, `ultiCtl`, `ui`, `frameData`, `diag2`, `netDiag`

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
