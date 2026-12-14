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
| un nivel del tutorial | `tutorial/levels/L<n>.ts` | pendiente: hoy en `MatchScene.ts` |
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

Medido: 2026-12-14 · campos: **571** · con 3+ temas (puntos calientes): **69** · sin escrituras (solo se leen o se inicializan): 25

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1353 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 511 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+21) |
| `serving` | 1561 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, resetPointRally … (+10) |
| `netHit` | 1317 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1508 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1559 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1582 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+2) |
| `maxLob` | 1437 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, tickG4, stageCamera, netApplyHit |
| `dashHit` | 1444 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1620 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1485 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 426 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1650 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1330 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1439 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, tickG4, stageCamera, netApplyHit |
| `netHitPending` | 1275 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1565 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, guidePointEnd, g5Retry, g6Retry … (+5) |
| `returnShove` | 1648 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 431 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 429 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1690 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, tickG9c |
| `diagStateAt` | 22320 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1324 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1646 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1411 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1390 | 5 | **escena, golpes, saque, tutorial** | placeForServe, spBotShot, stageLob, cancelRemateForSmash, remateHit |
| `superFlight` | 1477 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1652 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 12404 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, tickG6 |
| `netHitA` | 702 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1656 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1654 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 3175 | 14 | **escena, tutorial, ui** | create, g9cStartAtCombo, makeAutoButton, resetPointTutorialRest, resetPointTutorialRedo, g9cStartReady … (+1) |
| `legendFade` | 1545 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1346 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1407 | 8 | **bot, saque, tutorial** | placeForServe, tickG5, tickG7, tickG9c, canBotStartRemate, botRemateSteer … (+1) |
| `flashCineActive` | 1321 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1578 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1580 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 22322 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 735 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, tickG4 |
| `paused` | 484 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1451 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1354 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, g5Special, g4Special |
| `comboBlockHeld` | 1804 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1692 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1456 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 13348 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 12201 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1334 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1348 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 12203 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `g8PushAt` | 17586 | 4 | **bot, escena, tutorial** | create, applyBotShot, g8Reset, tickG8 |
| `netBallCatch` | 1289 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1320 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1285 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1590 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1592 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1454 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 555 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1573 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1706 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1982 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1551 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1282 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1392 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 3287 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, resetPointTutorialRest |
| `rivalSpecialUsed` | 708 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 1946 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `spLate` | 15838 | 21 | bot, tutorial | resetPointTutorial, applyBotShot, tickG5, g5Retry, tickG6, g6Retry … (+6) |
| `spSt` | 15829 | 18 | bot, tutorial | resetPointTutorial, guideServeBounce, applyBotShot, spBotShot, spPlayerShot, spSmash … (+3) |
| `netApplying` | 1273 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 533 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, g5Special, g4Special |
| `netDeferred` | 1350 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1319 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `g5Clock` | 16192 | 7 | golpes, tutorial | g5Reset, g5Special, tickG5, g5SmashFlow, tickRemate |
| `netLastMsgAt` | 22185 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1302 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1514 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 15920 | 6 | bot, tutorial | steerBotToBall, tickG6, tickG7, moveToGuidedServeRest |
| `g9St` | 17822 | 6 | otros, tutorial | fireImpact, resetPointTutorial, guidedReturnServe, tickG9 |
| `l2Lock` | 260 | 6 | golpes, tutorial | recordHit, resetMatchTutorial, l2Dash, resetPointTutorial, guideServeBounce, guideCheckHits |
| `allyDashBall` | 726 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1553 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7537 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7533 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1494 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1644 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 531 | 5 | golpes, tutorial | recordHit, g9cStartAtCombo, spBotShot, feedPracticeReturn, feedLessonBall |
| `slowCamHold` | 1452 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1423 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 725 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 696 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1525 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 3185 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1499 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1600 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1601 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1694 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1823 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1837 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, resetPointTutorialRest |
| `g8PushHold` | 17587 | 4 | escena, tutorial | create, g8Reset, tickG8 |
| `g9cSkipPending` | 3369 | 4 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `guidedServeRestHeld` | 17588 | 4 | escena, tutorial | create, g8Reset, guidedReturnServe, holdGuidedServeRest |
| `guidePracticeStep` | 402 | 4 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial, playerHit |
| `l1TossWait` | 397 | 4 | saque, tutorial | resetMatchTutorial, beginToss, tickGuide |
| `level2PauseArmed` | 256 | 4 | puntos, tutorial | resetMatchTutorial, startPoint, guideBounce, tickGuide |
| `netBotLockUntil` | 1306 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1277 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 23949 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 22187 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1687 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, resetPointTutorialRest |
| `rallyRemaining` | 1589 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9735 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 7261 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1516 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1515 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 21844 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1523 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 4058 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1574 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1598 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1824 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 17983 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1821 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5919 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 483 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1449 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1323 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1338 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 12176 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `g5RemAt` | 16194 | 3 | golpes, tutorial | g5Reset, tickG6, tickRemate |
| `g5RemBall` | 16195 | 3 | golpes, tutorial | g5Reset, tickG6, tickRemate |
| `g6AlertQ` | 16584 | 3 | puntos, tutorial | pointTo, g6Reset, g7Reset |
| `g8HiddenControls` | 17589 | 3 | escena, tutorial | create, g8HideControls |
| `infernoPending` | 1506 | 3 | escena, poderes | create, infernoImpact |
| `l1AtTop` | 395 | 3 | escena, tutorial | resetMatchTutorial, tickGuide, stageBall |
| `l2DefUsed` | 264 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `l2Won` | 262 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `lastDirAt` | 505 | 3 | escena, tutorial | tickG5, stagePlayer |
| `legend` | 1520 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 501 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1950 | 3 | escena, otros | likeData, init |
| `lungeAt` | 13466 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1313 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1279 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1315 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1287 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1487 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1588 | 3 | puntos, tutorial | resetRallyClock, tickG8, tickRallyClock |
| `remateWhiffBlock` | 1401 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1829 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1628 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 3288 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3989 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 17924 | 3 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `serveContactDone` | 1563 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1567 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 1008 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 3224 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 529 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 636 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1417 | 2 | bot, escena | init, botHit |
| `botMissAt` | 12405 | 2 | puntos, tutorial | tutorialGuardPoint, tickG9c |
| `botName` | 420 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1415 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1409 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15880 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1572 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1812 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 21660 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1337 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1978 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1979 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1980 | 2 | escena, eventos | resetMatchEventos, create |
| `g8DescDone` | 17579 | 2 | escena, tutorial | create, tickG8 |
| `g8PushShown` | 17585 | 2 | bot, escena | create, applyBotShot |
| `g8ZoneDone` | 17581 | 2 | escena, tutorial | create, tickG8 |
| `g9cBotTweensPaused` | 17960 | 2 | escena, tutorial | create, g9cRivalStill |
| `guideCheckObjs` | 19029 | 2 | otros, tutorial | resetMatchGuideUi, keepCheckBehind |
| `lastActorBySide` | 1420 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1549 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 499 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 497 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1299 | 2 | escena, red | create, netSendState |
| `netPingAt` | 22264 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1283 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1293 | 2 | escena, red | create, netResume |
| `netRtt` | 22263 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1291 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1613 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1587 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1830 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 23913 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 23884 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 639 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 640 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 3286 | 2 | escena, tutorial | create, resetPointTutorialRest |
| `rivalRingGold` | 1619 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1681 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 419 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2841 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1491 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1679 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1532 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 494 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15771 | 2 | puntos, tutorial | resetMatchTutorial, startPoint |
| `g5St` | 16186 | 22 | tutorial | guideServeBounce, g5Reset, g5Special, tickG5, g5SmashFlow, tickG6 |
| `g6St` | 16576 | 18 | tutorial | guideServeBounce, g6Reset, g6Fire, tickG6 |
| `g9cSt` | 17922 | 18 | tutorial | g9cStartAtCombo, resetPointTutorialRest, g9cStartReady, tickG9c |
| `g4St` | 18320 | 17 | tutorial | guideServeBounce, g4Reset, g4Special, tickG4 |
| `g7St` | 17127 | 15 | tutorial | guideServeBounce, g7Reset, g7Dash, tickG7 |
| `g5Pin` | 16189 | 13 | tutorial | g5Reset, tickG5, g5SmashFlow, tickG6 |
| `g6Hold` | 16577 | 12 | tutorial | g6Reset, g6Fire, tickG6 |
| `g7Pin` | 17132 | 12 | tutorial | g7Reset, g7Dash, tickG7 |
| `guideHand` | 415 | 11 | tutorial | resetMatchGuideUi, tickGuide |
| `spPin` | 15847 | 11 | tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, tickScripted |
| `g6Pin` | 16578 | 10 | tutorial | g6Reset, g6Fire, tickG6 |
| `spHold` | 15844 | 10 | tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, spRetry … (+1) |
| `g5Hold` | 16187 | 9 | tutorial | g5Reset, tickG5, g5SmashFlow, tickG6 |
| `g4Hold` | 18321 | 8 | tutorial | g4Reset, g4HoldAtPlayer, tickG4 |
| `g7Clock` | 17131 | 8 | tutorial | g7Reset, g7Clock0, g7Dash, tickG7, g7DuelTick |
| `spForceSpecial` | 15848 | 8 | tutorial | spBotShot, tickG5, tickG9c, tickScripted |
| `g6Vel` | 16616 | 7 | tutorial | g6Reset, tickG6 |
| `g7DuelPh` | 17459 | 7 | tutorial | g7Reset, tickG7, g7DuelTick |
| `spClock` | 15843 | 7 | tutorial | resetPointTutorialRest, spPlayerShot, tickDefSpecial, spDefDash, tickScripted |
| `g4Pin` | 18323 | 6 | tutorial | g4Reset, tickG4 |
| `g6Clock` | 16580 | 6 | tutorial | g6Reset, g6Fire, tickG6 |
| `g7At` | 17130 | 6 | tutorial | g7Reset, tickG7 |
| `g7DuelMsg` | 17461 | 6 | tutorial | g7Reset, g7DuelTick |
| `g9cHold` | 17919 | 6 | tutorial | resetPointTutorial, resetPointTutorialRedo, g9cStartReady, tickG9c |
| `l2Stage` | 270 | 6 | tutorial | resetPointTutorial, guideServeBounce, guideCheckHits, feedPracticeReturn, tickGuide |
| `g4At` | 18322 | 5 | tutorial | g4Reset, g4ClockStart, tickG4 |
| `g7DuelDim` | 17464 | 5 | tutorial | g7Reset, g7DuelTick |
| `g4Clock` | 18324 | 4 | tutorial | g4Reset, g4ClockStart, g4ClockDone, g4Special |
| `g4Pulse` | 18325 | 4 | tutorial | tickG4 |
| `g5At` | 16190 | 4 | tutorial | g5Reset, tickG5, g5SmashFlow |
| `g6At` | 16579 | 4 | tutorial | g6Reset, tickG6 |
| `g7Hold` | 17128 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `g7Vel` | 17129 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `g8Clock` | 17583 | 4 | tutorial | g8Reset, tickG8 |
| `g9HeldBall` | 17823 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `g9ShotPlaced` | 17824 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `l2AimPause` | 275 | 4 | tutorial | l2AimStart, l2AimTick, l2AimRelease, resetPointTutorial |
| `l2Freeze` | 258 | 4 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial, tickGuide |
| `lobCurve` | 1441 | 4 | golpes | playerHit |
| `rallyStillT` | 19649 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1632 | 3 | escena | preload, init, create |
| `autoContactT` | 3189 | 3 | otros | autoMoveVector |
| `birdPerch` | 3805 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 15444 | 3 | bot | botChargeTick |
| `botChargeStill` | 15443 | 3 | bot | botChargeTick |
| `botDashFx` | 1310 | 3 | escena | stageRival |
| `botDefTrace` | 13278 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1471 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1626 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1840 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1833 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 4334 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1831 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `g5BotAimed` | 16197 | 3 | tutorial | g5Reset, tickG5 |
| `g5Vel` | 16188 | 3 | tutorial | g5Reset, g5SmashFlow, tickG6 |
| `g6Aimed` | 16608 | 3 | tutorial | g6Reset, tickG6 |
| `g6Returned` | 16600 | 3 | tutorial | g6Reset, tickG6 |
| `g7DuelMsg2` | 17462 | 3 | tutorial | g7Reset, g7DuelTick |
| `g7PauseAt` | 17460 | 3 | tutorial | g7DuelTick |
| `g9cAt` | 17927 | 3 | tutorial | g9cStartReady, tickG9c |
| `g9cClock` | 17928 | 3 | tutorial | resetPointTutorialRedo, g9cStartReady, tickG9c |
| `guideBotPose` | 406 | 3 | tutorial | resetMatchGuideUi, guideHits, tickGuide |
| `guideMove` | 253 | 3 | tutorial | resetMatchTutorial, tickGuide |
| `guideNotice` | 418 | 3 | tutorial | l2AimTick, resetMatchTutorial, tickGuide |
| `guideZonePts` | 414 | 3 | tutorial | resetMatchGuideUi, tickGuide |
| `guideZoneSuccess` | 19030 | 3 | tutorial | resetMatchGuideUi, guideCheck |
| `l2AimClock` | 278 | 3 | tutorial | l2AimStart, l2AimTick, l2AimRelease |
| `l2Hold` | 271 | 3 | tutorial | resetPointTutorial, guideCheckHits, tickGuide |
| `l2Running` | 266 | 3 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial |
| `legendGrow` | 1547 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1358 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1435 | 3 | escena | create, stageCamera |
| `netBotDash` | 1308 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 19651 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1399 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 714 | 3 | escena | preload |
| `rivalSpriteOn` | 1605 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 3187 | 3 | saque | tickServeClock |
| `serveDirect` | 1433 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 7419 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `spBotPin` | 15840 | 3 | tutorial | resetPointTutorial, spPlayerShot, tickDefSpecial |
| `spDefRunning` | 15836 | 3 | tutorial | resetPointTutorial, spDefDash |
| `spHoldAt` | 15845 | 3 | tutorial | tickDefSpecial, tickScripted |
| `allyKit` | 715 | 2 | escena | preload |
| `allyName` | 641 | 2 | escena | init |
| `apocJoyHidden` | 9434 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 3190 | 2 | otros | autoTick |
| `ballHidden` | 2839 | 2 | escena | create, stageBall |
| `ballPulseAt` | 19005 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 15442 | 2 | bot | botChargeTick |
| `botHoldBall` | 5951 | 2 | bot | botDefHeld |
| `botPoseHeld` | 404 | 2 | tutorial | tickGuide |
| `botPoseLocked` | 18016 | 2 | tutorial | g8Reset, tickGuide |
| `botRemate` | 1403 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1604 | 2 | golpes | toggleCharge, renderCharge |
| `comboControlsHidden` | 1825 | 2 | combo | startComboPause, clearComboPause |
| `comboFullAt` | 1839 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1806 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1827 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1826 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1708 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1835 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1469 | 2 | escena | create, stageBall |
| `defDimState` | 6967 | 2 | ui | defDim |
| `diagPausedLogged` | 22326 | 2 | escena | stagePause |
| `duelCtl` | 460 | 2 | duelo | duelControls |
| `duelFrozen` | 1332 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 438 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1341 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1340 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2667 | 2 | otros | entranceWalk |
| `epicPoint` | 1329 | 2 | golpes | recordHit, playerHit |
| `flu` | 22317 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `g4HidBtns` | 18327 | 2 | tutorial | tickGuide |
| `g5Pulse` | 16191 | 2 | tutorial | tickG5 |
| `g5StunMsg` | 16199 | 2 | tutorial | tickG5 |
| `g6CamK` | 16613 | 2 | escena | stageCamera |
| `g6Desc` | 16602 | 2 | tutorial | g6Reset, tickG6 |
| `g6Released` | 16618 | 2 | tutorial | g6Reset, tickG6 |
| `g6Smash` | 16611 | 2 | tutorial | g6Reset, tickG6 |
| `g6Used` | 16582 | 2 | tutorial | g6Mark, g6Reset |
| `g8At` | 17582 | 2 | tutorial | tickG8 |
| `g8DescTitle` | 410 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `g9cCtrlHidden` | 19479 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `g9cSkipAt` | 3370 | 2 | tutorial | resetPointTutorialRest |
| `g9RacketLandedAt` | 17825 | 2 | tutorial | resetPointTutorialRest, tickG9 |
| `guideDim` | 413 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `guideRally` | 368 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideReadyAt` | 254 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideTapBox` | 417 | 2 | tutorial | resetMatchGuideUi, tickGuide |
| `guideText` | 409 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideZone` | 411 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `l2AimPose` | 277 | 2 | tutorial | l2AimStart, l2AimRelease |
| `l2AimUntil` | 276 | 2 | tutorial | l2AimStart, l2AimTick |
| `lobOwnerRx` | 1359 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1442 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5922 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 22110 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 22231 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 23947 | 2 | red | netRemoteRemate |
| `netRemateOn` | 23847 | 2 | red | netRemoteRemate |
| `netRemateRing` | 23937 | 2 | red | netRemoteRemate |
| `netRemateT` | 23938 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5924 | 2 | otros | startWings |
| `rallyZeroLogged` | 21840 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1384 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1394 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1386 | 2 | golpes | remateHit |
| `ringGold` | 1602 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 642 | 2 | escena | init |
| `rivalCueKey` | 4092 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1555 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 6107 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1465 | 2 | escena | create, stageSend |
| `simRealAt` | 1467 | 2 | escena | create, stageSend |
| `slowDash` | 7412 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 7418 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1492 | 2 | golpes | setSmashFlight, bounceFx |
| `spDefVel` | 15835 | 2 | tutorial | resetPointTutorial, tickDefSpecial |
| `spPulseAt` | 15841 | 2 | tutorial | tickScripted |
| `tornadoSnd` | 12996 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1518 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 21843 | 2 | poderes | ballWatchdog |
| `allyBrain` | 706 | 1 | escena | create |
| `allyDefKey` | 728 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 679 | 1 | puntos | startPoint |
| `ambientClock` | 15901 | 1 | escena | create |
| `ambienteFrame` | 1631 | 1 | otros | drawCourt |
| `ambienteKey` | 1629 | 1 | otros | drawCourt |
| `apocHidden` | 9433 | 1 | poderes | apocHideUi |
| `apocHudWas` | 9435 | 1 | poderes | apocHideUi |
| `aura` | 1596 | 1 | escena | create |
| `autoAbilFor` | 3192 | 1 | otros | autoTick |
| `autoAimAt` | 3183 | 1 | otros | autoTick |
| `autoBtn` | 3176 | 1 | escena | create |
| `autoGap` | 3184 | 1 | otros | autoMoveVector |
| `backWall` | 1461 | 1 | otros | drawCourt |
| `ball` | 427 | 1 | escena | create |
| `ballPulse` | 19004 | 1 | otros | tickBallPulse |
| `baseScrollX` | 502 | 1 | ui | layout |
| `board` | 1844 | 1 | ui | createHud |
| `botAura` | 1352 | 1 | escena | create |
| `botChargeKey` | 15441 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 4123 | 1 | combo | botComboContact |
| `botDefLogHead` | 13279 | 1 | bot | botDefLog |
| `botEmotes` | 1504 | 1 | escena | preload |
| `botHoldUntil` | 5950 | 1 | bot | botDefHeld |
| `botProd` | 1413 | 1 | escena | init |
| `botRank` | 1948 | 1 | escena | init |
| `botRollKey` | 14874 | 1 | bot | botSmashRoll |
| `botRollWant` | 14875 | 1 | bot | botSmashRoll |
| `botServeY` | 1575 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 13375 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1472 | 1 | golpes | updateCharge |
| `chargeAura` | 1609 | 1 | escena | create |
| `chargeKind` | 1622 | 1 | escena | create |
| `chargeMeter` | 1608 | 1 | escena | create |
| `chargeRing` | 1606 | 1 | escena | create |
| `chargeSparks` | 1610 | 1 | escena | create |
| `chargeSprite` | 1623 | 1 | escena | create |
| `cine` | 1479 | 1 | escena | create |
| `coach` | 488 | 1 | escena | create |
| `colorStyle` | 21405 | 1 | escena | create |
| `comboActivatedAt` | 1696 | 1 | combo | comboActivate |
| `comboGestureHand` | 1828 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1808 | 1 | combo | tickComboPause |
| `comboHud` | 1685 | 1 | ui | createHud |
| `comboNoFigure` | 1810 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1813 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1842 | 1 | ui | layout |
| `controlsDim` | 13050 | 1 | ui | setControlsDim |
| `dashBtn` | 434 | 1 | escena | create |
| `dashFx` | 1457 | 1 | escena | create |
| `defHoldUntil` | 5920 | 1 | poderes | activateDash |
| `diag` | 22315 | 1 | red | netSetup |
| `diagDef` | 22324 | 1 | red | netRemoteDefensive |
| `dizzy` | 1633 | 1 | escena | create |
| `dizzyP` | 1635 | 1 | escena | create |
| `doubles` | 635 | 1 | escena | init |
| `dropZeroFx` | 1429 | 1 | escena | create |
| `duelAimPin` | 10614 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1344 | 1 | duelo | duelStart |
| `duelTestBtn` | 3180 | 1 | escena | create |
| `duo` | 644 | 1 | escena | init |
| `elementFx` | 1427 | 1 | escena | create |
| `emotes` | 480 | 1 | escena | create |
| `energyCine` | 1521 | 1 | escena | create |
| `energyImpact` | 1528 | 1 | escena | create |
| `evMap` | 1977 | 1 | escena | init |
| `fire` | 1483 | 1 | escena | create |
| `fluStarved` | 22319 | 1 | red | netBotTick |
| `g6BotStun` | 16615 | 1 | tutorial | tickG6 |
| `g6TakenMsg` | 16714 | 1 | tutorial | tickG6 |
| `g6UiHidden` | 16590 | 1 | tutorial | g6HideUi |
| `g9cAimedShot` | 17981 | 1 | tutorial | g9cAssureReturn |
| `g9cRivalPose` | 408 | 1 | tutorial | g9cFreezeRivalPose |
| `g9PowerOk` | 1541 | 1 | otros | liveAbilityTick |
| `ghosts` | 1482 | 1 | escena | create |
| `guide` | 252 | 1 | escena | init |
| `guideFooterDim` | 19489 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 19477 | 1 | tutorial | resetMatchTutorial |
| `hitDbg` | 638 | 1 | escena | create |
| `hud` | 1684 | 1 | ui | createHud |
| `hurDash` | 1459 | 1 | escena | create |
| `inferno` | 1481 | 1 | escena | create |
| `initData` | 1945 | 1 | escena | init |
| `intro2v2` | 2669 | 1 | escena | init |
| `joy` | 433 | 1 | escena | create |
| `keys` | 509 | 1 | escena | create |
| `l1WaitAt` | 367 | 1 | tutorial | tickGuide |
| `l2FreezeAt` | 268 | 1 | tutorial | tickGuide |
| `l2ServeAt` | 272 | 1 | tutorial | resetPointTutorial |
| `lesson` | 496 | 1 | escena | init |
| `likeQueue` | 1951 | 1 | escena | init |
| `liveLock` | 1539 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1542 | 1 | otros | liveAbilityTick |
| `lob` | 1356 | 1 | escena | create |
| `lobMarker` | 1421 | 1 | escena | create |
| `lobVignette` | 1476 | 1 | escena | create |
| `missions` | 734 | 1 | escena | create |
| `net` | 1271 | 1 | escena | init |
| `net2BotSend` | 700 | 1 | escena | create |
| `net2HostHitAt` | 704 | 1 | red | netFlushHit |
| `net2MateEl` | 7538 | 1 | red | net2ApplyAction |
| `net2Rem` | 698 | 1 | escena | create |
| `net2ServeCache` | 681 | 1 | red | net2ServerIsHost |
| `netPrev` | 1300 | 1 | red | netSendState |
| `netRemateCz` | 23945 | 1 | red | netRemoteRemate |
| `netRemateDur` | 23939 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1405 | 1 | red | netRemoteRemate |
| `netStateAt` | 1280 | 1 | red | netSendState |
| `netTestOn` | 1343 | 1 | saque | placeForServe |
| `netView` | 1496 | 1 | otros | drawCourt |
| `passiveAgility` | 517 | 1 | escena | create |
| `passivePrecision` | 518 | 1 | escena | create |
| `passiveResistOn` | 524 | 1 | escena | create |
| `passiveSpin` | 522 | 1 | escena | create |
| `passiveStrength` | 520 | 1 | escena | create |
| `pets` | 425 | 1 | escena | create |
| `player` | 423 | 1 | escena | create |
| `pointStats` | 1419 | 1 | escena | create |
| `powerFooterDim` | 19490 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 21503 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1586 | 1 | escena | create |
| `rallyZeroAt` | 21842 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1617 | 1 | escena | create |
| `rivalChargeKind` | 1624 | 1 | escena | create |
| `rivalChargeSprite` | 1625 | 1 | escena | create |
| `rivalComboBtn` | 3284 | 1 | escena | create |
| `rivalCover` | 811 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 422 | 1 | escena | init |
| `rivalPick` | 646 | 1 | escena | init |
| `rivalRing` | 1618 | 1 | escena | create |
| `rivalSparks` | 1615 | 1 | escena | create |
| `rtestAimed` | 17926 | 1 | tutorial | tickG9c |
| `score` | 432 | 1 | escena | create |
| `serveAI` | 1570 | 1 | escena | create |
| `serveAim` | 1595 | 1 | escena | create |
| `serveBox` | 1566 | 1 | saque | computeServeBox |
| `serveClockText` | 1583 | 1 | escena | create |
| `serveCountdown` | 1585 | 1 | escena | create |
| `serveCtl` | 1569 | 1 | escena | create |
| `serveNormalBtn` | 1593 | 1 | escena | create |
| `server` | 512 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1594 | 1 | escena | create |
| `serveTag` | 1431 | 1 | escena | create |
| `serveZone` | 1577 | 1 | puntos | startPoint |
| `sideScoreMarker` | 481 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 482 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3396 | 1 | escena | create |
| `skyHidden` | 9428 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 3178 | 1 | escena | create |
| `slowMo` | 1388 | 1 | poderes | setSlowMo |
| `smashBtn` | 435 | 1 | escena | create |
| `smashDim` | 21062 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1489 | 1 | escena | create |
| `smashGlow` | 7535 | 1 | escena | create |
| `smoke` | 1425 | 1 | escena | create |
| `spectatorsCheer` | 12409 | 1 | otros | drawCourt |
| `stunFog` | 3179 | 1 | escena | create |
| `stunLockOn` | 1534 | 1 | escena | stagePlayer |
| `surrenderBtn` | 436 | 1 | escena | create |
| `testBtn` | 3177 | 1 | escena | create |
| `timingRing` | 1612 | 1 | escena | create |
| `tornado` | 1530 | 1 | escena | create |
| `tossFromDy` | 1557 | 1 | saque | beginToss |
| `tut` | 19739 | 1 | escena | init |
| `tutMissions` | 490 | 1 | escena | init |
| `tutMissionsRequired` | 492 | 1 | escena | init |
| `tutorial` | 486 | 1 | escena | init |
| `tutorialBetMissAt` | 12406 | 1 | puntos | tutorialGuardPoint |
| `vertDir` | 507 | 1 | escena | stagePlayer |
| `vertSince` | 508 | 1 | escena | stagePlayer |
| `wallFx` | 1462 | 1 | escena | create |
| `windSphere` | 1543 | 1 | escena | create |
| `zone` | 514 | 1 | escena | create |
| `zoneFx` | 526 | 1 | escena | create |
| `zoneLevels` | 515 | 1 | escena | create |
| `zoneLook` | 528 | 1 | escena | create |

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
