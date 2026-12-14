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
| un nivel del tutorial | `tutorial/levels/L<n>.ts` | ✔ L4, L5, L6 y SmashFlow (SMASH guiado de los niveles 5 y 6) (paso 6); los demás, hoy en `MatchScene.ts` |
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

Medido: 2026-12-14 · campos: **536** · con 3+ temas (puntos calientes): **69** · sin escrituras (solo se leen o se inicializan): 25

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1343 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 501 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+21) |
| `serving` | 1551 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, resetPointRally … (+10) |
| `netHit` | 1307 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1498 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1549 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1572 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+2) |
| `maxLob` | 1427 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `dashHit` | 1434 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1610 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1475 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 416 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1640 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1320 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1429 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1265 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1555 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, guidePointEnd, g7Retry, g8Retry … (+5) |
| `returnShove` | 1638 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 421 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 419 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1680 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, tickG9c |
| `diagStateAt` | 21247 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1314 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1636 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1401 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1380 | 5 | **escena, golpes, saque, tutorial** | placeForServe, spBotShot, stageLob, cancelRemateForSmash, remateHit |
| `superFlight` | 1467 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1642 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 12394 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 692 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1646 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1644 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 3165 | 14 | **escena, tutorial, ui** | create, g9cStartAtCombo, makeAutoButton, resetPointTutorialRest, resetPointTutorialRedo, g9cStartReady … (+1) |
| `legendFade` | 1535 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1336 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1397 | 8 | **bot, saque, tutorial** | placeForServe, tickG7, tickG9c, canBotStartRemate, botRemateSteer, botSuperSmashSpot … (+1) |
| `flashCineActive` | 1311 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1568 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1570 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 21249 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 725 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 474 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1441 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1344 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1794 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1682 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1446 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 13338 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 12191 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1324 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1338 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 12193 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `g8PushAt` | 16800 | 4 | **bot, escena, tutorial** | create, applyBotShot, g8Reset, tickG8 |
| `netBallCatch` | 1279 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1310 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1275 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1580 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1582 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1444 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 545 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1563 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1696 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1972 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1541 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1272 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1382 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 3277 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, resetPointTutorialRest |
| `rivalSpecialUsed` | 698 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 1936 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `spLate` | 15828 | 21 | bot, tutorial | resetPointTutorial, applyBotShot, tickG7, g7Retry, spRetry, tickScripted … (+6) |
| `spSt` | 15819 | 18 | bot, tutorial | resetPointTutorial, guideServeBounce, applyBotShot, spBotShot, spPlayerShot, spSmash … (+3) |
| `netApplying` | 1263 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 523 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netDeferred` | 1340 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1309 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netLastMsgAt` | 21112 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1292 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1504 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 15910 | 6 | bot, tutorial | steerBotToBall, tickG7, moveToGuidedServeRest, L6.tickG6 |
| `g9St` | 17036 | 6 | otros, tutorial | fireImpact, resetPointTutorial, guidedReturnServe, tickG9 |
| `l2Lock` | 250 | 6 | golpes, tutorial | recordHit, resetMatchTutorial, l2Dash, resetPointTutorial, guideServeBounce, guideCheckHits |
| `allyDashBall` | 716 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1543 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7527 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7523 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1484 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1634 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 521 | 5 | golpes, tutorial | recordHit, g9cStartAtCombo, spBotShot, feedPracticeReturn, feedLessonBall |
| `slowCamHold` | 1442 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1413 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 715 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 686 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1515 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 3175 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1489 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1590 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1591 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1684 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1813 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1827 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, resetPointTutorialRest |
| `g8PushHold` | 16801 | 4 | escena, tutorial | create, g8Reset, tickG8 |
| `g9cSkipPending` | 3359 | 4 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `guidedServeRestHeld` | 16802 | 4 | escena, tutorial | create, g8Reset, guidedReturnServe, holdGuidedServeRest |
| `guidePracticeStep` | 392 | 4 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial, playerHit |
| `l1TossWait` | 387 | 4 | saque, tutorial | resetMatchTutorial, beginToss, tickGuide |
| `level2PauseArmed` | 246 | 4 | puntos, tutorial | resetMatchTutorial, startPoint, guideBounce, tickGuide |
| `netBotLockUntil` | 1296 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1267 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 22876 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 21114 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1677 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, resetPointTutorialRest |
| `rallyRemaining` | 1579 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9725 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 7251 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1506 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1505 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 20771 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1513 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 4048 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1564 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1588 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1814 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 17197 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1811 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5909 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 473 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1439 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1313 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1328 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 12166 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `g8HiddenControls` | 16803 | 3 | escena, tutorial | create, g8HideControls |
| `infernoPending` | 1496 | 3 | escena, poderes | create, infernoImpact |
| `l1AtTop` | 385 | 3 | escena, tutorial | resetMatchTutorial, tickGuide, stageBall |
| `l2DefUsed` | 254 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `l2Won` | 252 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `lastDirAt` | 495 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `legend` | 1510 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 491 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1940 | 3 | escena, otros | likeData, init |
| `lungeAt` | 13456 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1303 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1269 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1305 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1277 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1477 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1578 | 3 | puntos, tutorial | resetRallyClock, tickG8, tickRallyClock |
| `remateWhiffBlock` | 1391 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1819 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1618 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 3278 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3979 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 17138 | 3 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `serveContactDone` | 1553 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1557 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 998 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 3214 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 519 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 626 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1407 | 2 | bot, escena | init, botHit |
| `botMissAt` | 12395 | 2 | puntos, tutorial | tutorialGuardPoint, tickG9c |
| `botName` | 410 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1405 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1399 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15870 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1562 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1802 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 20587 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1327 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1968 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1969 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1970 | 2 | escena, eventos | resetMatchEventos, create |
| `g8DescDone` | 16793 | 2 | escena, tutorial | create, tickG8 |
| `g8PushShown` | 16799 | 2 | bot, escena | create, applyBotShot |
| `g8ZoneDone` | 16795 | 2 | escena, tutorial | create, tickG8 |
| `g9cBotTweensPaused` | 17174 | 2 | escena, tutorial | create, g9cRivalStill |
| `guideCheckObjs` | 17956 | 2 | otros, tutorial | resetMatchGuideUi, keepCheckBehind |
| `lastActorBySide` | 1410 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1539 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 489 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 487 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1289 | 2 | escena, red | create, netSendState |
| `netPingAt` | 21191 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1273 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1283 | 2 | escena, red | create, netResume |
| `netRtt` | 21190 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1281 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1603 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1577 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1820 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 22840 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 22811 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 629 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 630 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 3276 | 2 | escena, tutorial | create, resetPointTutorialRest |
| `rivalRingGold` | 1609 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1671 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 409 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2831 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1481 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1669 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1522 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 484 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15761 | 2 | puntos, tutorial | resetMatchTutorial, startPoint |
| `g9cSt` | 17136 | 18 | tutorial | g9cStartAtCombo, resetPointTutorialRest, g9cStartReady, tickG9c |
| `g7St` | 16341 | 15 | tutorial | guideServeBounce, g7Reset, g7Dash, tickG7 |
| `g7Pin` | 16346 | 12 | tutorial | g7Reset, g7Dash, tickG7 |
| `guideHand` | 405 | 11 | tutorial | resetMatchGuideUi, tickGuide |
| `spPin` | 15837 | 11 | tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, tickScripted |
| `spHold` | 15834 | 10 | tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, spRetry … (+1) |
| `g7Clock` | 16345 | 8 | tutorial | g7Reset, g7Clock0, g7Dash, tickG7, g7DuelTick |
| `spForceSpecial` | 15838 | 8 | tutorial | spBotShot, tickG9c, tickScripted, L5.tickG5 |
| `g7DuelPh` | 16673 | 7 | tutorial | g7Reset, tickG7, g7DuelTick |
| `spClock` | 15833 | 7 | tutorial | resetPointTutorialRest, spPlayerShot, tickDefSpecial, spDefDash, tickScripted |
| `g7At` | 16344 | 6 | tutorial | g7Reset, tickG7 |
| `g7DuelMsg` | 16675 | 6 | tutorial | g7Reset, g7DuelTick |
| `g9cHold` | 17133 | 6 | tutorial | resetPointTutorial, resetPointTutorialRedo, g9cStartReady, tickG9c |
| `l2Stage` | 260 | 6 | tutorial | resetPointTutorial, guideServeBounce, guideCheckHits, feedPracticeReturn, tickGuide |
| `g7DuelDim` | 16678 | 5 | tutorial | g7Reset, g7DuelTick |
| `g7Hold` | 16342 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `g7Vel` | 16343 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `g8Clock` | 16797 | 4 | tutorial | g8Reset, tickG8 |
| `g9HeldBall` | 17037 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `g9ShotPlaced` | 17038 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `l2AimPause` | 265 | 4 | tutorial | l2AimStart, l2AimTick, l2AimRelease, resetPointTutorial |
| `l2Freeze` | 248 | 4 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial, tickGuide |
| `lobCurve` | 1431 | 4 | golpes | playerHit |
| `rallyStillT` | 18576 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1622 | 3 | escena | preload, init, create |
| `autoContactT` | 3179 | 3 | otros | autoMoveVector |
| `birdPerch` | 3795 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 15434 | 3 | bot | botChargeTick |
| `botChargeStill` | 15433 | 3 | bot | botChargeTick |
| `botDashFx` | 1300 | 3 | escena | stageRival |
| `botDefTrace` | 13268 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1461 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1616 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1830 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1823 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 4324 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1821 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `g7DuelMsg2` | 16676 | 3 | tutorial | g7Reset, g7DuelTick |
| `g7PauseAt` | 16674 | 3 | tutorial | g7DuelTick |
| `g9cAt` | 17141 | 3 | tutorial | g9cStartReady, tickG9c |
| `g9cClock` | 17142 | 3 | tutorial | resetPointTutorialRedo, g9cStartReady, tickG9c |
| `guideBotPose` | 396 | 3 | tutorial | resetMatchGuideUi, guideHits, tickGuide |
| `guideMove` | 243 | 3 | tutorial | resetMatchTutorial, tickGuide |
| `guideNotice` | 408 | 3 | tutorial | l2AimTick, resetMatchTutorial, tickGuide |
| `guideZonePts` | 404 | 3 | tutorial | resetMatchGuideUi, tickGuide |
| `guideZoneSuccess` | 17957 | 3 | tutorial | resetMatchGuideUi, guideCheck |
| `l2AimClock` | 268 | 3 | tutorial | l2AimStart, l2AimTick, l2AimRelease |
| `l2Hold` | 261 | 3 | tutorial | resetPointTutorial, guideCheckHits, tickGuide |
| `l2Running` | 256 | 3 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial |
| `legendGrow` | 1537 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1348 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1425 | 3 | escena | create, stageCamera |
| `netBotDash` | 1298 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 18578 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1389 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 704 | 3 | escena | preload |
| `rivalSpriteOn` | 1595 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 3177 | 3 | saque | tickServeClock |
| `serveDirect` | 1423 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 7409 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `spBotPin` | 15830 | 3 | tutorial | resetPointTutorial, spPlayerShot, tickDefSpecial |
| `spDefRunning` | 15826 | 3 | tutorial | resetPointTutorial, spDefDash |
| `spHoldAt` | 15835 | 3 | tutorial | tickDefSpecial, tickScripted |
| `allyKit` | 705 | 2 | escena | preload |
| `allyName` | 631 | 2 | escena | init |
| `apocJoyHidden` | 9424 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 3180 | 2 | otros | autoTick |
| `ballHidden` | 2829 | 2 | escena | create, stageBall |
| `ballPulseAt` | 17932 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 15432 | 2 | bot | botChargeTick |
| `botHoldBall` | 5941 | 2 | bot | botDefHeld |
| `botPoseHeld` | 394 | 2 | tutorial | tickGuide |
| `botPoseLocked` | 17230 | 2 | tutorial | g8Reset, tickGuide |
| `botRemate` | 1393 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1594 | 2 | golpes | toggleCharge, renderCharge |
| `comboControlsHidden` | 1815 | 2 | combo | startComboPause, clearComboPause |
| `comboFullAt` | 1829 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1796 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1817 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1816 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1698 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1825 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1459 | 2 | escena | create, stageBall |
| `defDimState` | 6957 | 2 | ui | defDim |
| `diagPausedLogged` | 21253 | 2 | escena | stagePause |
| `duelCtl` | 450 | 2 | duelo | duelControls |
| `duelFrozen` | 1322 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 428 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1331 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1330 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2657 | 2 | otros | entranceWalk |
| `epicPoint` | 1319 | 2 | golpes | recordHit, playerHit |
| `flu` | 21244 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `g8At` | 16796 | 2 | tutorial | tickG8 |
| `g8DescTitle` | 400 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `g9cCtrlHidden` | 18406 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `g9cSkipAt` | 3360 | 2 | tutorial | resetPointTutorialRest |
| `g9RacketLandedAt` | 17039 | 2 | tutorial | resetPointTutorialRest, tickG9 |
| `guideDim` | 403 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `guideRally` | 358 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideReadyAt` | 244 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideTapBox` | 407 | 2 | tutorial | resetMatchGuideUi, tickGuide |
| `guideText` | 399 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideZone` | 401 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `l2AimPose` | 267 | 2 | tutorial | l2AimStart, l2AimRelease |
| `l2AimUntil` | 266 | 2 | tutorial | l2AimStart, l2AimTick |
| `lobOwnerRx` | 1349 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1432 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5912 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 21037 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 21158 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 22874 | 2 | red | netRemoteRemate |
| `netRemateOn` | 22774 | 2 | red | netRemoteRemate |
| `netRemateRing` | 22864 | 2 | red | netRemoteRemate |
| `netRemateT` | 22865 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5914 | 2 | otros | startWings |
| `rallyZeroLogged` | 20767 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1374 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1384 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1376 | 2 | golpes | remateHit |
| `ringGold` | 1592 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 632 | 2 | escena | init |
| `rivalCueKey` | 4082 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1545 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 6097 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1455 | 2 | escena | create, stageSend |
| `simRealAt` | 1457 | 2 | escena | create, stageSend |
| `slowDash` | 7402 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 7408 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1482 | 2 | golpes | setSmashFlight, bounceFx |
| `spDefVel` | 15825 | 2 | tutorial | resetPointTutorial, tickDefSpecial |
| `spPulseAt` | 15831 | 2 | tutorial | tickScripted |
| `tornadoSnd` | 12986 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1508 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 20770 | 2 | poderes | ballWatchdog |
| `allyBrain` | 696 | 1 | escena | create |
| `allyDefKey` | 718 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 669 | 1 | puntos | startPoint |
| `ambientClock` | 15891 | 1 | escena | create |
| `ambienteFrame` | 1621 | 1 | otros | drawCourt |
| `ambienteKey` | 1619 | 1 | otros | drawCourt |
| `apocHidden` | 9423 | 1 | poderes | apocHideUi |
| `apocHudWas` | 9425 | 1 | poderes | apocHideUi |
| `aura` | 1586 | 1 | escena | create |
| `autoAbilFor` | 3182 | 1 | otros | autoTick |
| `autoAimAt` | 3173 | 1 | otros | autoTick |
| `autoBtn` | 3166 | 1 | escena | create |
| `autoGap` | 3174 | 1 | otros | autoMoveVector |
| `backWall` | 1451 | 1 | otros | drawCourt |
| `ball` | 417 | 1 | escena | create |
| `ballPulse` | 17931 | 1 | otros | tickBallPulse |
| `baseScrollX` | 492 | 1 | ui | layout |
| `board` | 1834 | 1 | ui | createHud |
| `botAura` | 1342 | 1 | escena | create |
| `botChargeKey` | 15431 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 4113 | 1 | combo | botComboContact |
| `botDefLogHead` | 13269 | 1 | bot | botDefLog |
| `botEmotes` | 1494 | 1 | escena | preload |
| `botHoldUntil` | 5940 | 1 | bot | botDefHeld |
| `botProd` | 1403 | 1 | escena | init |
| `botRank` | 1938 | 1 | escena | init |
| `botRollKey` | 14864 | 1 | bot | botSmashRoll |
| `botRollWant` | 14865 | 1 | bot | botSmashRoll |
| `botServeY` | 1565 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 13365 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1462 | 1 | golpes | updateCharge |
| `chargeAura` | 1599 | 1 | escena | create |
| `chargeKind` | 1612 | 1 | escena | create |
| `chargeMeter` | 1598 | 1 | escena | create |
| `chargeRing` | 1596 | 1 | escena | create |
| `chargeSparks` | 1600 | 1 | escena | create |
| `chargeSprite` | 1613 | 1 | escena | create |
| `cine` | 1469 | 1 | escena | create |
| `coach` | 478 | 1 | escena | create |
| `colorStyle` | 20332 | 1 | escena | create |
| `comboActivatedAt` | 1686 | 1 | combo | comboActivate |
| `comboGestureHand` | 1818 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1798 | 1 | combo | tickComboPause |
| `comboHud` | 1675 | 1 | ui | createHud |
| `comboNoFigure` | 1800 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1803 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1832 | 1 | ui | layout |
| `controlsDim` | 13040 | 1 | ui | setControlsDim |
| `dashBtn` | 424 | 1 | escena | create |
| `dashFx` | 1447 | 1 | escena | create |
| `defHoldUntil` | 5910 | 1 | poderes | activateDash |
| `diag` | 21242 | 1 | red | netSetup |
| `diagDef` | 21251 | 1 | red | netRemoteDefensive |
| `dizzy` | 1623 | 1 | escena | create |
| `dizzyP` | 1625 | 1 | escena | create |
| `doubles` | 625 | 1 | escena | init |
| `dropZeroFx` | 1419 | 1 | escena | create |
| `duelAimPin` | 10604 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1334 | 1 | duelo | duelStart |
| `duelTestBtn` | 3170 | 1 | escena | create |
| `duo` | 634 | 1 | escena | init |
| `elementFx` | 1417 | 1 | escena | create |
| `emotes` | 470 | 1 | escena | create |
| `energyCine` | 1511 | 1 | escena | create |
| `energyImpact` | 1518 | 1 | escena | create |
| `evMap` | 1967 | 1 | escena | init |
| `fire` | 1473 | 1 | escena | create |
| `fluStarved` | 21246 | 1 | red | netBotTick |
| `g9cAimedShot` | 17195 | 1 | tutorial | g9cAssureReturn |
| `g9cRivalPose` | 398 | 1 | tutorial | g9cFreezeRivalPose |
| `g9PowerOk` | 1531 | 1 | otros | liveAbilityTick |
| `ghosts` | 1472 | 1 | escena | create |
| `guide` | 242 | 1 | escena | init |
| `guideFooterDim` | 18416 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 18404 | 1 | tutorial | resetMatchTutorial |
| `hitDbg` | 628 | 1 | escena | create |
| `hud` | 1674 | 1 | ui | createHud |
| `hurDash` | 1449 | 1 | escena | create |
| `inferno` | 1471 | 1 | escena | create |
| `initData` | 1935 | 1 | escena | init |
| `intro2v2` | 2659 | 1 | escena | init |
| `joy` | 423 | 1 | escena | create |
| `keys` | 499 | 1 | escena | create |
| `l1WaitAt` | 357 | 1 | tutorial | tickGuide |
| `l2FreezeAt` | 258 | 1 | tutorial | tickGuide |
| `l2ServeAt` | 262 | 1 | tutorial | resetPointTutorial |
| `lesson` | 486 | 1 | escena | init |
| `likeQueue` | 1941 | 1 | escena | init |
| `liveLock` | 1529 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1532 | 1 | otros | liveAbilityTick |
| `lob` | 1346 | 1 | escena | create |
| `lobMarker` | 1411 | 1 | escena | create |
| `lobVignette` | 1466 | 1 | escena | create |
| `missions` | 724 | 1 | escena | create |
| `net` | 1261 | 1 | escena | init |
| `net2BotSend` | 690 | 1 | escena | create |
| `net2HostHitAt` | 694 | 1 | red | netFlushHit |
| `net2MateEl` | 7528 | 1 | red | net2ApplyAction |
| `net2Rem` | 688 | 1 | escena | create |
| `net2ServeCache` | 671 | 1 | red | net2ServerIsHost |
| `netPrev` | 1290 | 1 | red | netSendState |
| `netRemateCz` | 22872 | 1 | red | netRemoteRemate |
| `netRemateDur` | 22866 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1395 | 1 | red | netRemoteRemate |
| `netStateAt` | 1270 | 1 | red | netSendState |
| `netTestOn` | 1333 | 1 | saque | placeForServe |
| `netView` | 1486 | 1 | otros | drawCourt |
| `passiveAgility` | 507 | 1 | escena | create |
| `passivePrecision` | 508 | 1 | escena | create |
| `passiveResistOn` | 514 | 1 | escena | create |
| `passiveSpin` | 512 | 1 | escena | create |
| `passiveStrength` | 510 | 1 | escena | create |
| `pets` | 415 | 1 | escena | create |
| `player` | 413 | 1 | escena | create |
| `pointStats` | 1409 | 1 | escena | create |
| `powerFooterDim` | 18417 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 20430 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1576 | 1 | escena | create |
| `rallyZeroAt` | 20769 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1607 | 1 | escena | create |
| `rivalChargeKind` | 1614 | 1 | escena | create |
| `rivalChargeSprite` | 1615 | 1 | escena | create |
| `rivalComboBtn` | 3274 | 1 | escena | create |
| `rivalCover` | 801 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 412 | 1 | escena | init |
| `rivalPick` | 636 | 1 | escena | init |
| `rivalRing` | 1608 | 1 | escena | create |
| `rivalSparks` | 1605 | 1 | escena | create |
| `rtestAimed` | 17140 | 1 | tutorial | tickG9c |
| `score` | 422 | 1 | escena | create |
| `serveAI` | 1560 | 1 | escena | create |
| `serveAim` | 1585 | 1 | escena | create |
| `serveBox` | 1556 | 1 | saque | computeServeBox |
| `serveClockText` | 1573 | 1 | escena | create |
| `serveCountdown` | 1575 | 1 | escena | create |
| `serveCtl` | 1559 | 1 | escena | create |
| `serveNormalBtn` | 1583 | 1 | escena | create |
| `server` | 502 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1584 | 1 | escena | create |
| `serveTag` | 1421 | 1 | escena | create |
| `serveZone` | 1567 | 1 | puntos | startPoint |
| `sideScoreMarker` | 471 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 472 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3386 | 1 | escena | create |
| `skyHidden` | 9418 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 3168 | 1 | escena | create |
| `slowMo` | 1378 | 1 | poderes | setSlowMo |
| `smashBtn` | 425 | 1 | escena | create |
| `smashDim` | 19989 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1479 | 1 | escena | create |
| `smashGlow` | 7525 | 1 | escena | create |
| `smoke` | 1415 | 1 | escena | create |
| `spectatorsCheer` | 12399 | 1 | otros | drawCourt |
| `stunFog` | 3169 | 1 | escena | create |
| `stunLockOn` | 1524 | 1 | escena | stagePlayer |
| `surrenderBtn` | 426 | 1 | escena | create |
| `testBtn` | 3167 | 1 | escena | create |
| `timingRing` | 1602 | 1 | escena | create |
| `tornado` | 1520 | 1 | escena | create |
| `tossFromDy` | 1547 | 1 | saque | beginToss |
| `tut` | 18666 | 1 | escena | init |
| `tutMissions` | 480 | 1 | escena | init |
| `tutMissionsRequired` | 482 | 1 | escena | init |
| `tutorial` | 476 | 1 | escena | init |
| `tutorialBetMissAt` | 12396 | 1 | puntos | tutorialGuardPoint |
| `vertDir` | 497 | 1 | escena | stagePlayer |
| `vertSince` | 498 | 1 | escena | stagePlayer |
| `wallFx` | 1452 | 1 | escena | create |
| `windSphere` | 1533 | 1 | escena | create |
| `zone` | 504 | 1 | escena | create |
| `zoneFx` | 516 | 1 | escena | create |
| `zoneLevels` | 505 | 1 | escena | create |
| `zoneLook` | 518 | 1 | escena | create |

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
