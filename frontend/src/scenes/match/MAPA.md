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
| el saque / golpes / puntos | `rally/ServeCtl.ts` · `rally/HitsCtl.ts` · `rally/PointsCtl.ts` | pendiente: hoy en `MatchScene.ts` |
| qué se ve / opacidad / realce | `ui/UiArbiter.ts` (los demás solo hacen set/release) | pendiente: hoy en `MatchScene.ts` |
| lo que el partido le pregunta al tutorial | `tutorial/TutorialHooks.ts` (interfaz + NO_TUTORIAL) · `tutorial/TutorialDirector.ts` | ✔ paso 5 |
| un nivel del tutorial | `tutorial/levels/L<n>.ts` | ✔ L4 (paso 6); los demás, hoy en `MatchScene.ts` |
| ancho de la cancha (HALF_W, Y_MIN, Y_MAX, setLane) | `match/lane.ts` | ✔ paso 6 |
| el COMBO | `combo/…` | pendiente: hoy en `MatchScene.ts` |
| una ULTI | `powers/<Nombre>Ctl.ts` | pendiente: hoy en `MatchScene.ts` |
| la red 1v1 | `net/NetMatchCtl.ts` | pendiente: hoy en `MatchScene.ts` |

## Estado compartido (MatchState)

`phase`, `server`, `serving`, `bounces`, `lastHitter`, `faults`, `score`, `ball`, actores (`player`, `bot`, `ally`, `rivalActors`).
Se lee libre. Cuando exista `MatchState` (paso 10) se escribirá solo por sus setters; hasta entonces, ver la tabla de dueños.

## Cómo funciona un controlador

- Recibe la escena tipada (`m: MatchScene`) y puede LEER todo; su estado propio es `private`.
- Los campos de la escena que un controlador lee dejan de ser `private` (sin cambiar nada más).
- En `MatchScene.ts` queda un método de **reenvío** con el mismo nombre, para no tocar a quien lo llama. Se borran en el paso 15.
- Callbacks de tweens / temporizadores / eventos: flechas `() =>`; para un `off`, la función guardada en un campo.

## Comprobaciones (desde `frontend/`)

- `npx tsc --noEmit` · `node tools/check-match.mjs` (tamaños, cabeceras, escrituras de interfaz) · `node tools/match-owners.mjs` (esta tabla).

## Tabla de dueños

Qué métodos (y de qué TEMA, por su nombre) escriben cada campo de `MatchScene`. Ordenada por cantidad de temas. Los
**puntos calientes** (3+ temas) son los que más errores dan: cada paso solo puede bajar ese número.

<!-- GENERADO: tabla de dueños (tools/match-owners.mjs). No editar a mano. -->

Medido: 2026-12-14 · campos: **564** · con 3+ temas (puntos calientes): **69** · sin escrituras (solo se leen o se inicializan): 25

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1340 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 498 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+21) |
| `serving` | 1548 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, resetPointRally … (+10) |
| `netHit` | 1304 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1495 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1546 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1569 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+2) |
| `maxLob` | 1424 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `dashHit` | 1431 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1607 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1472 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 413 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1637 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1317 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1426 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1262 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1552 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, guidePointEnd, g5Retry, g6Retry … (+5) |
| `returnShove` | 1635 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 418 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 416 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1677 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, tickG9c |
| `diagStateAt` | 22020 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1311 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1633 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1398 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1377 | 5 | **escena, golpes, saque, tutorial** | placeForServe, spBotShot, stageLob, cancelRemateForSmash, remateHit |
| `superFlight` | 1464 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1639 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 12391 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, tickG6 |
| `netHitA` | 689 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1643 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1641 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 3162 | 14 | **escena, tutorial, ui** | create, g9cStartAtCombo, makeAutoButton, resetPointTutorialRest, resetPointTutorialRedo, g9cStartReady … (+1) |
| `legendFade` | 1532 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1333 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1394 | 8 | **bot, saque, tutorial** | placeForServe, tickG5, tickG7, tickG9c, canBotStartRemate, botRemateSteer … (+1) |
| `flashCineActive` | 1308 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1565 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1567 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 22022 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 722 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 471 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1438 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1341 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, g5Special, L4.g4Special |
| `comboBlockHeld` | 1791 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1679 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1443 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 13335 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 12188 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1321 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1335 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 12190 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `g8PushAt` | 17573 | 4 | **bot, escena, tutorial** | create, applyBotShot, g8Reset, tickG8 |
| `netBallCatch` | 1276 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1307 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1272 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1577 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1579 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1441 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 542 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1560 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1693 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1969 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1538 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1269 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1379 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 3274 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, resetPointTutorialRest |
| `rivalSpecialUsed` | 695 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 1933 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `spLate` | 15825 | 21 | bot, tutorial | resetPointTutorial, applyBotShot, tickG5, g5Retry, tickG6, g6Retry … (+6) |
| `spSt` | 15816 | 18 | bot, tutorial | resetPointTutorial, guideServeBounce, applyBotShot, spBotShot, spPlayerShot, spSmash … (+3) |
| `netApplying` | 1260 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 520 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, g5Special, L4.g4Special |
| `netDeferred` | 1337 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1306 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `g5Clock` | 16179 | 7 | golpes, tutorial | g5Reset, g5Special, tickG5, g5SmashFlow, tickRemate |
| `netLastMsgAt` | 21885 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1289 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1501 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 15907 | 6 | bot, tutorial | steerBotToBall, tickG6, tickG7, moveToGuidedServeRest |
| `g9St` | 17809 | 6 | otros, tutorial | fireImpact, resetPointTutorial, guidedReturnServe, tickG9 |
| `l2Lock` | 247 | 6 | golpes, tutorial | recordHit, resetMatchTutorial, l2Dash, resetPointTutorial, guideServeBounce, guideCheckHits |
| `allyDashBall` | 713 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1540 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7524 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7520 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1481 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1631 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 518 | 5 | golpes, tutorial | recordHit, g9cStartAtCombo, spBotShot, feedPracticeReturn, feedLessonBall |
| `slowCamHold` | 1439 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1410 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 712 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 683 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1512 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 3172 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1486 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1587 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1588 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1681 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1810 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1824 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, resetPointTutorialRest |
| `g8PushHold` | 17574 | 4 | escena, tutorial | create, g8Reset, tickG8 |
| `g9cSkipPending` | 3356 | 4 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `guidedServeRestHeld` | 17575 | 4 | escena, tutorial | create, g8Reset, guidedReturnServe, holdGuidedServeRest |
| `guidePracticeStep` | 389 | 4 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial, playerHit |
| `l1TossWait` | 384 | 4 | saque, tutorial | resetMatchTutorial, beginToss, tickGuide |
| `level2PauseArmed` | 243 | 4 | puntos, tutorial | resetMatchTutorial, startPoint, guideBounce, tickGuide |
| `netBotLockUntil` | 1293 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1264 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 23649 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 21887 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1674 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, resetPointTutorialRest |
| `rallyRemaining` | 1576 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9722 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 7248 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1503 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1502 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 21544 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1510 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 4045 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1561 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1585 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1811 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 17970 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1808 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5906 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 470 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1436 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1310 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1325 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 12163 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `g5RemAt` | 16181 | 3 | golpes, tutorial | g5Reset, tickG6, tickRemate |
| `g5RemBall` | 16182 | 3 | golpes, tutorial | g5Reset, tickG6, tickRemate |
| `g6AlertQ` | 16571 | 3 | puntos, tutorial | pointTo, g6Reset, g7Reset |
| `g8HiddenControls` | 17576 | 3 | escena, tutorial | create, g8HideControls |
| `infernoPending` | 1493 | 3 | escena, poderes | create, infernoImpact |
| `l1AtTop` | 382 | 3 | escena, tutorial | resetMatchTutorial, tickGuide, stageBall |
| `l2DefUsed` | 251 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `l2Won` | 249 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `lastDirAt` | 492 | 3 | escena, tutorial | tickG5, stagePlayer |
| `legend` | 1507 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 488 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1937 | 3 | escena, otros | likeData, init |
| `lungeAt` | 13453 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1300 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1266 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1302 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1274 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1474 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1575 | 3 | puntos, tutorial | resetRallyClock, tickG8, tickRallyClock |
| `remateWhiffBlock` | 1388 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1816 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1615 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 3275 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3976 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 17911 | 3 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `serveContactDone` | 1550 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1554 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 995 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 3211 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 516 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 623 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1404 | 2 | bot, escena | init, botHit |
| `botMissAt` | 12392 | 2 | puntos, tutorial | tutorialGuardPoint, tickG9c |
| `botName` | 407 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1402 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1396 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15867 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1559 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1799 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 21360 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1324 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1965 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1966 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1967 | 2 | escena, eventos | resetMatchEventos, create |
| `g8DescDone` | 17566 | 2 | escena, tutorial | create, tickG8 |
| `g8PushShown` | 17572 | 2 | bot, escena | create, applyBotShot |
| `g8ZoneDone` | 17568 | 2 | escena, tutorial | create, tickG8 |
| `g9cBotTweensPaused` | 17947 | 2 | escena, tutorial | create, g9cRivalStill |
| `guideCheckObjs` | 18729 | 2 | otros, tutorial | resetMatchGuideUi, keepCheckBehind |
| `lastActorBySide` | 1407 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1536 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 486 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 484 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1286 | 2 | escena, red | create, netSendState |
| `netPingAt` | 21964 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1270 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1280 | 2 | escena, red | create, netResume |
| `netRtt` | 21963 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1278 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1600 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1574 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1817 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 23613 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 23584 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 626 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 627 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 3273 | 2 | escena, tutorial | create, resetPointTutorialRest |
| `rivalRingGold` | 1606 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1668 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 406 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2828 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1478 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1666 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1519 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 481 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15758 | 2 | puntos, tutorial | resetMatchTutorial, startPoint |
| `g5St` | 16173 | 22 | tutorial | guideServeBounce, g5Reset, g5Special, tickG5, g5SmashFlow, tickG6 |
| `g6St` | 16563 | 18 | tutorial | guideServeBounce, g6Reset, g6Fire, tickG6 |
| `g9cSt` | 17909 | 18 | tutorial | g9cStartAtCombo, resetPointTutorialRest, g9cStartReady, tickG9c |
| `g7St` | 17114 | 15 | tutorial | guideServeBounce, g7Reset, g7Dash, tickG7 |
| `g5Pin` | 16176 | 13 | tutorial | g5Reset, tickG5, g5SmashFlow, tickG6 |
| `g6Hold` | 16564 | 12 | tutorial | g6Reset, g6Fire, tickG6 |
| `g7Pin` | 17119 | 12 | tutorial | g7Reset, g7Dash, tickG7 |
| `guideHand` | 402 | 11 | tutorial | resetMatchGuideUi, tickGuide |
| `spPin` | 15834 | 11 | tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, tickScripted |
| `g6Pin` | 16565 | 10 | tutorial | g6Reset, g6Fire, tickG6 |
| `spHold` | 15831 | 10 | tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, spRetry … (+1) |
| `g5Hold` | 16174 | 9 | tutorial | g5Reset, tickG5, g5SmashFlow, tickG6 |
| `g7Clock` | 17118 | 8 | tutorial | g7Reset, g7Clock0, g7Dash, tickG7, g7DuelTick |
| `spForceSpecial` | 15835 | 8 | tutorial | spBotShot, tickG5, tickG9c, tickScripted |
| `g6Vel` | 16603 | 7 | tutorial | g6Reset, tickG6 |
| `g7DuelPh` | 17446 | 7 | tutorial | g7Reset, tickG7, g7DuelTick |
| `spClock` | 15830 | 7 | tutorial | resetPointTutorialRest, spPlayerShot, tickDefSpecial, spDefDash, tickScripted |
| `g6Clock` | 16567 | 6 | tutorial | g6Reset, g6Fire, tickG6 |
| `g7At` | 17117 | 6 | tutorial | g7Reset, tickG7 |
| `g7DuelMsg` | 17448 | 6 | tutorial | g7Reset, g7DuelTick |
| `g9cHold` | 17906 | 6 | tutorial | resetPointTutorial, resetPointTutorialRedo, g9cStartReady, tickG9c |
| `l2Stage` | 257 | 6 | tutorial | resetPointTutorial, guideServeBounce, guideCheckHits, feedPracticeReturn, tickGuide |
| `g7DuelDim` | 17451 | 5 | tutorial | g7Reset, g7DuelTick |
| `g5At` | 16177 | 4 | tutorial | g5Reset, tickG5, g5SmashFlow |
| `g6At` | 16566 | 4 | tutorial | g6Reset, tickG6 |
| `g7Hold` | 17115 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `g7Vel` | 17116 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `g8Clock` | 17570 | 4 | tutorial | g8Reset, tickG8 |
| `g9HeldBall` | 17810 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `g9ShotPlaced` | 17811 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `l2AimPause` | 262 | 4 | tutorial | l2AimStart, l2AimTick, l2AimRelease, resetPointTutorial |
| `l2Freeze` | 245 | 4 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial, tickGuide |
| `lobCurve` | 1428 | 4 | golpes | playerHit |
| `rallyStillT` | 19349 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1619 | 3 | escena | preload, init, create |
| `autoContactT` | 3176 | 3 | otros | autoMoveVector |
| `birdPerch` | 3792 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 15431 | 3 | bot | botChargeTick |
| `botChargeStill` | 15430 | 3 | bot | botChargeTick |
| `botDashFx` | 1297 | 3 | escena | stageRival |
| `botDefTrace` | 13265 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1458 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1613 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1827 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1820 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 4321 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1818 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `g5BotAimed` | 16184 | 3 | tutorial | g5Reset, tickG5 |
| `g5Vel` | 16175 | 3 | tutorial | g5Reset, g5SmashFlow, tickG6 |
| `g6Aimed` | 16595 | 3 | tutorial | g6Reset, tickG6 |
| `g6Returned` | 16587 | 3 | tutorial | g6Reset, tickG6 |
| `g7DuelMsg2` | 17449 | 3 | tutorial | g7Reset, g7DuelTick |
| `g7PauseAt` | 17447 | 3 | tutorial | g7DuelTick |
| `g9cAt` | 17914 | 3 | tutorial | g9cStartReady, tickG9c |
| `g9cClock` | 17915 | 3 | tutorial | resetPointTutorialRedo, g9cStartReady, tickG9c |
| `guideBotPose` | 393 | 3 | tutorial | resetMatchGuideUi, guideHits, tickGuide |
| `guideMove` | 240 | 3 | tutorial | resetMatchTutorial, tickGuide |
| `guideNotice` | 405 | 3 | tutorial | l2AimTick, resetMatchTutorial, tickGuide |
| `guideZonePts` | 401 | 3 | tutorial | resetMatchGuideUi, tickGuide |
| `guideZoneSuccess` | 18730 | 3 | tutorial | resetMatchGuideUi, guideCheck |
| `l2AimClock` | 265 | 3 | tutorial | l2AimStart, l2AimTick, l2AimRelease |
| `l2Hold` | 258 | 3 | tutorial | resetPointTutorial, guideCheckHits, tickGuide |
| `l2Running` | 253 | 3 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial |
| `legendGrow` | 1534 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1345 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1422 | 3 | escena | create, stageCamera |
| `netBotDash` | 1295 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 19351 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1386 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 701 | 3 | escena | preload |
| `rivalSpriteOn` | 1592 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 3174 | 3 | saque | tickServeClock |
| `serveDirect` | 1420 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 7406 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `spBotPin` | 15827 | 3 | tutorial | resetPointTutorial, spPlayerShot, tickDefSpecial |
| `spDefRunning` | 15823 | 3 | tutorial | resetPointTutorial, spDefDash |
| `spHoldAt` | 15832 | 3 | tutorial | tickDefSpecial, tickScripted |
| `allyKit` | 702 | 2 | escena | preload |
| `allyName` | 628 | 2 | escena | init |
| `apocJoyHidden` | 9421 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 3177 | 2 | otros | autoTick |
| `ballHidden` | 2826 | 2 | escena | create, stageBall |
| `ballPulseAt` | 18705 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 15429 | 2 | bot | botChargeTick |
| `botHoldBall` | 5938 | 2 | bot | botDefHeld |
| `botPoseHeld` | 391 | 2 | tutorial | tickGuide |
| `botPoseLocked` | 18003 | 2 | tutorial | g8Reset, tickGuide |
| `botRemate` | 1390 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1591 | 2 | golpes | toggleCharge, renderCharge |
| `comboControlsHidden` | 1812 | 2 | combo | startComboPause, clearComboPause |
| `comboFullAt` | 1826 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1793 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1814 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1813 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1695 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1822 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1456 | 2 | escena | create, stageBall |
| `defDimState` | 6954 | 2 | ui | defDim |
| `diagPausedLogged` | 22026 | 2 | escena | stagePause |
| `duelCtl` | 447 | 2 | duelo | duelControls |
| `duelFrozen` | 1319 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 425 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1328 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1327 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2654 | 2 | otros | entranceWalk |
| `epicPoint` | 1316 | 2 | golpes | recordHit, playerHit |
| `flu` | 22017 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `g5Pulse` | 16178 | 2 | tutorial | tickG5 |
| `g5StunMsg` | 16186 | 2 | tutorial | tickG5 |
| `g6CamK` | 16600 | 2 | escena | stageCamera |
| `g6Desc` | 16589 | 2 | tutorial | g6Reset, tickG6 |
| `g6Released` | 16605 | 2 | tutorial | g6Reset, tickG6 |
| `g6Smash` | 16598 | 2 | tutorial | g6Reset, tickG6 |
| `g6Used` | 16569 | 2 | tutorial | g6Mark, g6Reset |
| `g8At` | 17569 | 2 | tutorial | tickG8 |
| `g8DescTitle` | 397 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `g9cCtrlHidden` | 19179 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `g9cSkipAt` | 3357 | 2 | tutorial | resetPointTutorialRest |
| `g9RacketLandedAt` | 17812 | 2 | tutorial | resetPointTutorialRest, tickG9 |
| `guideDim` | 400 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `guideRally` | 355 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideReadyAt` | 241 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideTapBox` | 404 | 2 | tutorial | resetMatchGuideUi, tickGuide |
| `guideText` | 396 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideZone` | 398 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `l2AimPose` | 264 | 2 | tutorial | l2AimStart, l2AimRelease |
| `l2AimUntil` | 263 | 2 | tutorial | l2AimStart, l2AimTick |
| `lobOwnerRx` | 1346 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1429 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5909 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 21810 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 21931 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 23647 | 2 | red | netRemoteRemate |
| `netRemateOn` | 23547 | 2 | red | netRemoteRemate |
| `netRemateRing` | 23637 | 2 | red | netRemoteRemate |
| `netRemateT` | 23638 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5911 | 2 | otros | startWings |
| `rallyZeroLogged` | 21540 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1371 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1381 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1373 | 2 | golpes | remateHit |
| `ringGold` | 1589 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 629 | 2 | escena | init |
| `rivalCueKey` | 4079 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1542 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 6094 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1452 | 2 | escena | create, stageSend |
| `simRealAt` | 1454 | 2 | escena | create, stageSend |
| `slowDash` | 7399 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 7405 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1479 | 2 | golpes | setSmashFlight, bounceFx |
| `spDefVel` | 15822 | 2 | tutorial | resetPointTutorial, tickDefSpecial |
| `spPulseAt` | 15828 | 2 | tutorial | tickScripted |
| `tornadoSnd` | 12983 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1505 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 21543 | 2 | poderes | ballWatchdog |
| `allyBrain` | 693 | 1 | escena | create |
| `allyDefKey` | 715 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 666 | 1 | puntos | startPoint |
| `ambientClock` | 15888 | 1 | escena | create |
| `ambienteFrame` | 1618 | 1 | otros | drawCourt |
| `ambienteKey` | 1616 | 1 | otros | drawCourt |
| `apocHidden` | 9420 | 1 | poderes | apocHideUi |
| `apocHudWas` | 9422 | 1 | poderes | apocHideUi |
| `aura` | 1583 | 1 | escena | create |
| `autoAbilFor` | 3179 | 1 | otros | autoTick |
| `autoAimAt` | 3170 | 1 | otros | autoTick |
| `autoBtn` | 3163 | 1 | escena | create |
| `autoGap` | 3171 | 1 | otros | autoMoveVector |
| `backWall` | 1448 | 1 | otros | drawCourt |
| `ball` | 414 | 1 | escena | create |
| `ballPulse` | 18704 | 1 | otros | tickBallPulse |
| `baseScrollX` | 489 | 1 | ui | layout |
| `board` | 1831 | 1 | ui | createHud |
| `botAura` | 1339 | 1 | escena | create |
| `botChargeKey` | 15428 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 4110 | 1 | combo | botComboContact |
| `botDefLogHead` | 13266 | 1 | bot | botDefLog |
| `botEmotes` | 1491 | 1 | escena | preload |
| `botHoldUntil` | 5937 | 1 | bot | botDefHeld |
| `botProd` | 1400 | 1 | escena | init |
| `botRank` | 1935 | 1 | escena | init |
| `botRollKey` | 14861 | 1 | bot | botSmashRoll |
| `botRollWant` | 14862 | 1 | bot | botSmashRoll |
| `botServeY` | 1562 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 13362 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1459 | 1 | golpes | updateCharge |
| `chargeAura` | 1596 | 1 | escena | create |
| `chargeKind` | 1609 | 1 | escena | create |
| `chargeMeter` | 1595 | 1 | escena | create |
| `chargeRing` | 1593 | 1 | escena | create |
| `chargeSparks` | 1597 | 1 | escena | create |
| `chargeSprite` | 1610 | 1 | escena | create |
| `cine` | 1466 | 1 | escena | create |
| `coach` | 475 | 1 | escena | create |
| `colorStyle` | 21105 | 1 | escena | create |
| `comboActivatedAt` | 1683 | 1 | combo | comboActivate |
| `comboGestureHand` | 1815 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1795 | 1 | combo | tickComboPause |
| `comboHud` | 1672 | 1 | ui | createHud |
| `comboNoFigure` | 1797 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1800 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1829 | 1 | ui | layout |
| `controlsDim` | 13037 | 1 | ui | setControlsDim |
| `dashBtn` | 421 | 1 | escena | create |
| `dashFx` | 1444 | 1 | escena | create |
| `defHoldUntil` | 5907 | 1 | poderes | activateDash |
| `diag` | 22015 | 1 | red | netSetup |
| `diagDef` | 22024 | 1 | red | netRemoteDefensive |
| `dizzy` | 1620 | 1 | escena | create |
| `dizzyP` | 1622 | 1 | escena | create |
| `doubles` | 622 | 1 | escena | init |
| `dropZeroFx` | 1416 | 1 | escena | create |
| `duelAimPin` | 10601 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1331 | 1 | duelo | duelStart |
| `duelTestBtn` | 3167 | 1 | escena | create |
| `duo` | 631 | 1 | escena | init |
| `elementFx` | 1414 | 1 | escena | create |
| `emotes` | 467 | 1 | escena | create |
| `energyCine` | 1508 | 1 | escena | create |
| `energyImpact` | 1515 | 1 | escena | create |
| `evMap` | 1964 | 1 | escena | init |
| `fire` | 1470 | 1 | escena | create |
| `fluStarved` | 22019 | 1 | red | netBotTick |
| `g6BotStun` | 16602 | 1 | tutorial | tickG6 |
| `g6TakenMsg` | 16701 | 1 | tutorial | tickG6 |
| `g6UiHidden` | 16577 | 1 | tutorial | g6HideUi |
| `g9cAimedShot` | 17968 | 1 | tutorial | g9cAssureReturn |
| `g9cRivalPose` | 395 | 1 | tutorial | g9cFreezeRivalPose |
| `g9PowerOk` | 1528 | 1 | otros | liveAbilityTick |
| `ghosts` | 1469 | 1 | escena | create |
| `guide` | 239 | 1 | escena | init |
| `guideFooterDim` | 19189 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 19177 | 1 | tutorial | resetMatchTutorial |
| `hitDbg` | 625 | 1 | escena | create |
| `hud` | 1671 | 1 | ui | createHud |
| `hurDash` | 1446 | 1 | escena | create |
| `inferno` | 1468 | 1 | escena | create |
| `initData` | 1932 | 1 | escena | init |
| `intro2v2` | 2656 | 1 | escena | init |
| `joy` | 420 | 1 | escena | create |
| `keys` | 496 | 1 | escena | create |
| `l1WaitAt` | 354 | 1 | tutorial | tickGuide |
| `l2FreezeAt` | 255 | 1 | tutorial | tickGuide |
| `l2ServeAt` | 259 | 1 | tutorial | resetPointTutorial |
| `lesson` | 483 | 1 | escena | init |
| `likeQueue` | 1938 | 1 | escena | init |
| `liveLock` | 1526 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1529 | 1 | otros | liveAbilityTick |
| `lob` | 1343 | 1 | escena | create |
| `lobMarker` | 1408 | 1 | escena | create |
| `lobVignette` | 1463 | 1 | escena | create |
| `missions` | 721 | 1 | escena | create |
| `net` | 1258 | 1 | escena | init |
| `net2BotSend` | 687 | 1 | escena | create |
| `net2HostHitAt` | 691 | 1 | red | netFlushHit |
| `net2MateEl` | 7525 | 1 | red | net2ApplyAction |
| `net2Rem` | 685 | 1 | escena | create |
| `net2ServeCache` | 668 | 1 | red | net2ServerIsHost |
| `netPrev` | 1287 | 1 | red | netSendState |
| `netRemateCz` | 23645 | 1 | red | netRemoteRemate |
| `netRemateDur` | 23639 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1392 | 1 | red | netRemoteRemate |
| `netStateAt` | 1267 | 1 | red | netSendState |
| `netTestOn` | 1330 | 1 | saque | placeForServe |
| `netView` | 1483 | 1 | otros | drawCourt |
| `passiveAgility` | 504 | 1 | escena | create |
| `passivePrecision` | 505 | 1 | escena | create |
| `passiveResistOn` | 511 | 1 | escena | create |
| `passiveSpin` | 509 | 1 | escena | create |
| `passiveStrength` | 507 | 1 | escena | create |
| `pets` | 412 | 1 | escena | create |
| `player` | 410 | 1 | escena | create |
| `pointStats` | 1406 | 1 | escena | create |
| `powerFooterDim` | 19190 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 21203 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1573 | 1 | escena | create |
| `rallyZeroAt` | 21542 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1604 | 1 | escena | create |
| `rivalChargeKind` | 1611 | 1 | escena | create |
| `rivalChargeSprite` | 1612 | 1 | escena | create |
| `rivalComboBtn` | 3271 | 1 | escena | create |
| `rivalCover` | 798 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 409 | 1 | escena | init |
| `rivalPick` | 633 | 1 | escena | init |
| `rivalRing` | 1605 | 1 | escena | create |
| `rivalSparks` | 1602 | 1 | escena | create |
| `rtestAimed` | 17913 | 1 | tutorial | tickG9c |
| `score` | 419 | 1 | escena | create |
| `serveAI` | 1557 | 1 | escena | create |
| `serveAim` | 1582 | 1 | escena | create |
| `serveBox` | 1553 | 1 | saque | computeServeBox |
| `serveClockText` | 1570 | 1 | escena | create |
| `serveCountdown` | 1572 | 1 | escena | create |
| `serveCtl` | 1556 | 1 | escena | create |
| `serveNormalBtn` | 1580 | 1 | escena | create |
| `server` | 499 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1581 | 1 | escena | create |
| `serveTag` | 1418 | 1 | escena | create |
| `serveZone` | 1564 | 1 | puntos | startPoint |
| `sideScoreMarker` | 468 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 469 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3383 | 1 | escena | create |
| `skyHidden` | 9415 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 3165 | 1 | escena | create |
| `slowMo` | 1375 | 1 | poderes | setSlowMo |
| `smashBtn` | 422 | 1 | escena | create |
| `smashDim` | 20762 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1476 | 1 | escena | create |
| `smashGlow` | 7522 | 1 | escena | create |
| `smoke` | 1412 | 1 | escena | create |
| `spectatorsCheer` | 12396 | 1 | otros | drawCourt |
| `stunFog` | 3166 | 1 | escena | create |
| `stunLockOn` | 1521 | 1 | escena | stagePlayer |
| `surrenderBtn` | 423 | 1 | escena | create |
| `testBtn` | 3164 | 1 | escena | create |
| `timingRing` | 1599 | 1 | escena | create |
| `tornado` | 1517 | 1 | escena | create |
| `tossFromDy` | 1544 | 1 | saque | beginToss |
| `tut` | 19439 | 1 | escena | init |
| `tutMissions` | 477 | 1 | escena | init |
| `tutMissionsRequired` | 479 | 1 | escena | init |
| `tutorial` | 473 | 1 | escena | init |
| `tutorialBetMissAt` | 12393 | 1 | puntos | tutorialGuardPoint |
| `vertDir` | 494 | 1 | escena | stagePlayer |
| `vertSince` | 495 | 1 | escena | stagePlayer |
| `wallFx` | 1449 | 1 | escena | create |
| `windSphere` | 1530 | 1 | escena | create |
| `zone` | 501 | 1 | escena | create |
| `zoneFx` | 513 | 1 | escena | create |
| `zoneLevels` | 502 | 1 | escena | create |
| `zoneLook` | 515 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `autoAim`, `comboNameAt`, `starGlows`, `defFailAt`, `defFailText`, `iceTrails`, `uiFade`, `g8PausedPlayerSprites`, `g8PausedRivalSprites`, `tutDirector`, `frameData`, `pickingRackets`, `pickupVanish`, `diag2`, `netDiag`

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
