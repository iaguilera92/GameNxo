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
| un nivel del tutorial | `tutorial/levels/L<n>.ts` | ✔ L1, L2, Scripted (nivel 3), L4, L5, L6, L7, L8, SmashFlow (5 y 6) y GuideShared (varios niveles) (paso 6); el 9, hoy en `MatchScene.ts` |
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

Medido: 2026-12-14 · campos: **484** · con 3+ temas (puntos calientes): **68** · sin escrituras (solo se leen o se inicializan): 25

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1461 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 619 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+21) |
| `serving` | 1669 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, resetPointRally … (+10) |
| `netHit` | 1425 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1616 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1667 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1690 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+2) |
| `maxLob` | 1545 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `dashHit` | 1552 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1728 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1593 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 534 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1758 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1438 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1547 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1383 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1673 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, guidePointEnd, netResume, L4.g4Retry … (+5) |
| `returnShove` | 1756 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 539 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 537 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1798 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, tickG9c |
| `diagStateAt` | 20276 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1432 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1754 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1519 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1498 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1585 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1760 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 12467 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 810 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1764 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1762 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 3283 | 14 | **escena, tutorial, ui** | create, g9cStartAtCombo, makeAutoButton, resetPointTutorialRest, resetPointTutorialRedo, g9cStartReady … (+1) |
| `legendFade` | 1653 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1454 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1515 | 8 | **bot, saque, tutorial** | placeForServe, tickG9c, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5 … (+1) |
| `flashCineActive` | 1429 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1686 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1688 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 20278 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 843 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 592 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1559 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1462 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1912 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1800 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1564 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 13405 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 12264 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1442 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1456 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 12266 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1397 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1428 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1393 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1698 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1700 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1562 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 663 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1681 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1814 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 2090 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1659 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1390 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1500 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 3395 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, resetPointTutorialRest |
| `rivalSpecialUsed` | 816 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 2054 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1381 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 641 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netDeferred` | 1458 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1427 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netLastMsgAt` | 20141 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1410 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1622 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 16008 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `g9St` | 16323 | 6 | otros, tutorial | fireImpact, resetPointTutorial, guidedReturnServe, tickG9 |
| `allyDashBall` | 834 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1661 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7600 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7596 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1602 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1752 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 639 | 5 | golpes, tutorial | recordHit, g9cStartAtCombo, feedLessonBall, L2.feedPracticeReturn, Scripted.spBotShot |
| `slowCamHold` | 1560 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1531 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 833 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 804 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1633 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 3293 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1607 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1708 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1709 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1802 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1931 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1945 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, resetPointTutorialRest |
| `g9cSkipPending` | 3477 | 4 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `guidedServeRestHeld` | 16233 | 4 | escena, tutorial | create, guidedReturnServe, holdGuidedServeRest, L8.g8Reset |
| `netBotLockUntil` | 1414 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1385 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 21905 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 20143 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1795 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, resetPointTutorialRest |
| `rallyRemaining` | 1697 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9798 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 7369 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1624 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1623 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 19800 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1631 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 4166 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1682 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1706 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1932 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 16484 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1929 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 6027 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 591 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1557 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1431 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1446 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 12239 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `infernoPending` | 1614 | 3 | escena, poderes | create, infernoImpact |
| `lastDirAt` | 613 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `legend` | 1628 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 609 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 2058 | 3 | escena, otros | likeData, init |
| `lungeAt` | 13523 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1421 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1387 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1423 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1395 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1595 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1696 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1509 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1937 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1736 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 3396 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 4097 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 16425 | 3 | escena, tutorial | create, resetPointTutorialRest, tickG9c |
| `serveContactDone` | 1671 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1675 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 1116 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 3332 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 637 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 744 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1525 | 2 | bot, escena | init, botHit |
| `botMissAt` | 12468 | 2 | puntos, tutorial | tutorialGuardPoint, tickG9c |
| `botName` | 528 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1523 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1517 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15968 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1680 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1920 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 19616 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1445 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 2086 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 2087 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 2088 | 2 | escena, eventos | resetMatchEventos, create |
| `g9cBotTweensPaused` | 16461 | 2 | escena, tutorial | create, g9cRivalStill |
| `guideCheckObjs` | 17048 | 2 | otros, tutorial | resetMatchGuideUi, keepCheckBehind |
| `lastActorBySide` | 1528 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1657 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 607 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 605 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1407 | 2 | escena, red | create, netSendState |
| `netPingAt` | 20220 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1391 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1401 | 2 | escena, red | create, netResume |
| `netRtt` | 20219 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1399 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1721 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1695 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1938 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 21869 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 21840 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 747 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 748 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 3394 | 2 | escena, tutorial | create, resetPointTutorialRest |
| `rivalRingGold` | 1727 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1789 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 527 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2949 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1599 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1787 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1640 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 602 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15823 | 2 | puntos, tutorial | resetMatchTutorial, startPoint |
| `g9cSt` | 16423 | 18 | tutorial | g9cStartAtCombo, resetPointTutorialRest, g9cStartReady, tickG9c |
| `guideHand` | 523 | 11 | tutorial | resetMatchGuideUi, tickGuide |
| `spForceSpecial` | 15936 | 8 | tutorial | tickG9c, L5.tickG5, Scripted.spBotShot, Scripted.tickScripted |
| `g9cHold` | 16420 | 6 | tutorial | resetPointTutorial, resetPointTutorialRedo, g9cStartReady, tickG9c |
| `g9HeldBall` | 16324 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `g9ShotPlaced` | 16325 | 4 | tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `lobCurve` | 1549 | 4 | golpes | playerHit |
| `rallyStillT` | 17605 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1740 | 3 | escena | preload, init, create |
| `autoContactT` | 3297 | 3 | otros | autoMoveVector |
| `birdPerch` | 3913 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 15501 | 3 | bot | botChargeTick |
| `botChargeStill` | 15500 | 3 | bot | botChargeTick |
| `botDashFx` | 1418 | 3 | escena | stageRival |
| `botDefTrace` | 13335 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1579 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1734 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1948 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1941 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 4442 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1939 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `g9cAt` | 16428 | 3 | tutorial | g9cStartReady, tickG9c |
| `g9cClock` | 16429 | 3 | tutorial | resetPointTutorialRedo, g9cStartReady, tickG9c |
| `guideNotice` | 526 | 3 | tutorial | resetMatchTutorial, tickGuide, L2.l2AimTick |
| `guideZonePts` | 522 | 3 | tutorial | resetMatchGuideUi, tickGuide |
| `guideZoneSuccess` | 17049 | 3 | tutorial | resetMatchGuideUi, guideCheck |
| `legendGrow` | 1655 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1466 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1543 | 3 | escena | create, stageCamera |
| `netBotDash` | 1416 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 17607 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1507 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 822 | 3 | escena | preload |
| `rivalSpriteOn` | 1713 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 3295 | 3 | saque | tickServeClock |
| `serveDirect` | 1541 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 7482 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `allyKit` | 823 | 2 | escena | preload |
| `allyName` | 749 | 2 | escena | init |
| `apocJoyHidden` | 9497 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 3298 | 2 | otros | autoTick |
| `ballHidden` | 2947 | 2 | escena | create, stageBall |
| `ballPulseAt` | 17024 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 15499 | 2 | bot | botChargeTick |
| `botHoldBall` | 6059 | 2 | bot | botDefHeld |
| `botPoseHeld` | 448 | 2 | tutorial | tickGuide |
| `botPoseLocked` | 16517 | 2 | tutorial | tickGuide, L8.g8Reset |
| `botRemate` | 1511 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1712 | 2 | golpes | toggleCharge, renderCharge |
| `comboControlsHidden` | 1933 | 2 | combo | startComboPause, clearComboPause |
| `comboFullAt` | 1947 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1914 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1935 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1934 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1816 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1943 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1577 | 2 | escena | create, stageBall |
| `defDimState` | 7075 | 2 | ui | defDim |
| `diagPausedLogged` | 20282 | 2 | escena | stagePause |
| `duelCtl` | 568 | 2 | duelo | duelControls |
| `duelFrozen` | 1440 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 546 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1449 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1448 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2775 | 2 | otros | entranceWalk |
| `epicPoint` | 1437 | 2 | golpes | recordHit, playerHit |
| `flu` | 20273 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `g9cCtrlHidden` | 17435 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `g9cSkipAt` | 3478 | 2 | tutorial | resetPointTutorialRest |
| `g9RacketLandedAt` | 16326 | 2 | tutorial | resetPointTutorialRest, tickG9 |
| `guideDim` | 521 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `guideTapBox` | 525 | 2 | tutorial | resetMatchGuideUi, tickGuide |
| `guideText` | 451 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideZone` | 519 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `lobOwnerRx` | 1467 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1550 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 6030 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 20066 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 20187 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 21903 | 2 | red | netRemoteRemate |
| `netRemateOn` | 21803 | 2 | red | netRemoteRemate |
| `netRemateRing` | 21893 | 2 | red | netRemoteRemate |
| `netRemateT` | 21894 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 6032 | 2 | otros | startWings |
| `rallyZeroLogged` | 19796 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1492 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1502 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1494 | 2 | golpes | remateHit |
| `ringGold` | 1710 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 750 | 2 | escena | init |
| `rivalCueKey` | 4200 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1663 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 6215 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1573 | 2 | escena | create, stageSend |
| `simRealAt` | 1575 | 2 | escena | create, stageSend |
| `slowDash` | 7475 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 7481 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1600 | 2 | golpes | setSmashFlight, bounceFx |
| `tornadoSnd` | 13053 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1626 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 19799 | 2 | poderes | ballWatchdog |
| `allyBrain` | 814 | 1 | escena | create |
| `allyDefKey` | 836 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 787 | 1 | puntos | startPoint |
| `ambientClock` | 15989 | 1 | escena | create |
| `ambienteFrame` | 1739 | 1 | otros | drawCourt |
| `ambienteKey` | 1737 | 1 | otros | drawCourt |
| `apocHidden` | 9496 | 1 | poderes | apocHideUi |
| `apocHudWas` | 9498 | 1 | poderes | apocHideUi |
| `aura` | 1704 | 1 | escena | create |
| `autoAbilFor` | 3300 | 1 | otros | autoTick |
| `autoAimAt` | 3291 | 1 | otros | autoTick |
| `autoBtn` | 3284 | 1 | escena | create |
| `autoGap` | 3292 | 1 | otros | autoMoveVector |
| `backWall` | 1569 | 1 | otros | drawCourt |
| `ball` | 535 | 1 | escena | create |
| `ballPulse` | 17023 | 1 | otros | tickBallPulse |
| `baseScrollX` | 610 | 1 | ui | layout |
| `board` | 1952 | 1 | ui | createHud |
| `botAura` | 1460 | 1 | escena | create |
| `botChargeKey` | 15498 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 4231 | 1 | combo | botComboContact |
| `botDefLogHead` | 13336 | 1 | bot | botDefLog |
| `botEmotes` | 1612 | 1 | escena | preload |
| `botHoldUntil` | 6058 | 1 | bot | botDefHeld |
| `botProd` | 1521 | 1 | escena | init |
| `botRank` | 2056 | 1 | escena | init |
| `botRollKey` | 14931 | 1 | bot | botSmashRoll |
| `botRollWant` | 14932 | 1 | bot | botSmashRoll |
| `botServeY` | 1683 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 13432 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1580 | 1 | golpes | updateCharge |
| `chargeAura` | 1717 | 1 | escena | create |
| `chargeKind` | 1730 | 1 | escena | create |
| `chargeMeter` | 1716 | 1 | escena | create |
| `chargeRing` | 1714 | 1 | escena | create |
| `chargeSparks` | 1718 | 1 | escena | create |
| `chargeSprite` | 1731 | 1 | escena | create |
| `cine` | 1587 | 1 | escena | create |
| `coach` | 596 | 1 | escena | create |
| `colorStyle` | 19361 | 1 | escena | create |
| `comboActivatedAt` | 1804 | 1 | combo | comboActivate |
| `comboGestureHand` | 1936 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1916 | 1 | combo | tickComboPause |
| `comboHud` | 1793 | 1 | ui | createHud |
| `comboNoFigure` | 1918 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1921 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1950 | 1 | ui | layout |
| `controlsDim` | 13107 | 1 | ui | setControlsDim |
| `dashBtn` | 542 | 1 | escena | create |
| `dashFx` | 1565 | 1 | escena | create |
| `defHoldUntil` | 6028 | 1 | poderes | activateDash |
| `diag` | 20271 | 1 | red | netSetup |
| `diagDef` | 20280 | 1 | red | netRemoteDefensive |
| `dizzy` | 1741 | 1 | escena | create |
| `dizzyP` | 1743 | 1 | escena | create |
| `doubles` | 743 | 1 | escena | init |
| `dropZeroFx` | 1537 | 1 | escena | create |
| `duelAimPin` | 10677 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1452 | 1 | duelo | duelStart |
| `duelTestBtn` | 3288 | 1 | escena | create |
| `duo` | 752 | 1 | escena | init |
| `elementFx` | 1535 | 1 | escena | create |
| `emotes` | 588 | 1 | escena | create |
| `energyCine` | 1629 | 1 | escena | create |
| `energyImpact` | 1636 | 1 | escena | create |
| `evMap` | 2085 | 1 | escena | init |
| `fire` | 1591 | 1 | escena | create |
| `fluStarved` | 20275 | 1 | red | netBotTick |
| `g9cAimedShot` | 16482 | 1 | tutorial | g9cAssureReturn |
| `g9cRivalPose` | 450 | 1 | tutorial | g9cFreezeRivalPose |
| `g9PowerOk` | 1649 | 1 | otros | liveAbilityTick |
| `ghosts` | 1590 | 1 | escena | create |
| `guide` | 248 | 1 | escena | init |
| `guideFooterDim` | 17445 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 17433 | 1 | tutorial | resetMatchTutorial |
| `hitDbg` | 746 | 1 | escena | create |
| `hud` | 1792 | 1 | ui | createHud |
| `hurDash` | 1567 | 1 | escena | create |
| `inferno` | 1589 | 1 | escena | create |
| `initData` | 2053 | 1 | escena | init |
| `intro2v2` | 2777 | 1 | escena | init |
| `joy` | 541 | 1 | escena | create |
| `keys` | 617 | 1 | escena | create |
| `lesson` | 604 | 1 | escena | init |
| `likeQueue` | 2059 | 1 | escena | init |
| `liveLock` | 1647 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1650 | 1 | otros | liveAbilityTick |
| `lob` | 1464 | 1 | escena | create |
| `lobMarker` | 1529 | 1 | escena | create |
| `lobVignette` | 1584 | 1 | escena | create |
| `missions` | 842 | 1 | escena | create |
| `net` | 1379 | 1 | escena | init |
| `net2BotSend` | 808 | 1 | escena | create |
| `net2HostHitAt` | 812 | 1 | red | netFlushHit |
| `net2MateEl` | 7601 | 1 | red | net2ApplyAction |
| `net2Rem` | 806 | 1 | escena | create |
| `net2ServeCache` | 789 | 1 | red | net2ServerIsHost |
| `netPrev` | 1408 | 1 | red | netSendState |
| `netRemateCz` | 21901 | 1 | red | netRemoteRemate |
| `netRemateDur` | 21895 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1513 | 1 | red | netRemoteRemate |
| `netStateAt` | 1388 | 1 | red | netSendState |
| `netTestOn` | 1451 | 1 | saque | placeForServe |
| `netView` | 1604 | 1 | otros | drawCourt |
| `passiveAgility` | 625 | 1 | escena | create |
| `passivePrecision` | 626 | 1 | escena | create |
| `passiveResistOn` | 632 | 1 | escena | create |
| `passiveSpin` | 630 | 1 | escena | create |
| `passiveStrength` | 628 | 1 | escena | create |
| `pets` | 533 | 1 | escena | create |
| `player` | 531 | 1 | escena | create |
| `pointStats` | 1527 | 1 | escena | create |
| `powerFooterDim` | 17446 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 19459 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1694 | 1 | escena | create |
| `rallyZeroAt` | 19798 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1725 | 1 | escena | create |
| `rivalChargeKind` | 1732 | 1 | escena | create |
| `rivalChargeSprite` | 1733 | 1 | escena | create |
| `rivalComboBtn` | 3392 | 1 | escena | create |
| `rivalCover` | 919 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 530 | 1 | escena | init |
| `rivalPick` | 754 | 1 | escena | init |
| `rivalRing` | 1726 | 1 | escena | create |
| `rivalSparks` | 1723 | 1 | escena | create |
| `rtestAimed` | 16427 | 1 | tutorial | tickG9c |
| `score` | 540 | 1 | escena | create |
| `serveAI` | 1678 | 1 | escena | create |
| `serveAim` | 1703 | 1 | escena | create |
| `serveBox` | 1674 | 1 | saque | computeServeBox |
| `serveClockText` | 1691 | 1 | escena | create |
| `serveCountdown` | 1693 | 1 | escena | create |
| `serveCtl` | 1677 | 1 | escena | create |
| `serveNormalBtn` | 1701 | 1 | escena | create |
| `server` | 620 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1702 | 1 | escena | create |
| `serveTag` | 1539 | 1 | escena | create |
| `serveZone` | 1685 | 1 | puntos | startPoint |
| `sideScoreMarker` | 589 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 590 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3504 | 1 | escena | create |
| `skyHidden` | 9491 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 3286 | 1 | escena | create |
| `slowMo` | 1496 | 1 | poderes | setSlowMo |
| `smashBtn` | 543 | 1 | escena | create |
| `smashDim` | 19018 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1597 | 1 | escena | create |
| `smashGlow` | 7598 | 1 | escena | create |
| `smoke` | 1533 | 1 | escena | create |
| `spectatorsCheer` | 12472 | 1 | otros | drawCourt |
| `stunFog` | 3287 | 1 | escena | create |
| `stunLockOn` | 1642 | 1 | escena | stagePlayer |
| `surrenderBtn` | 544 | 1 | escena | create |
| `testBtn` | 3285 | 1 | escena | create |
| `timingRing` | 1720 | 1 | escena | create |
| `tornado` | 1638 | 1 | escena | create |
| `tossFromDy` | 1665 | 1 | saque | beginToss |
| `tut` | 17695 | 1 | escena | init |
| `tutMissions` | 598 | 1 | escena | init |
| `tutMissionsRequired` | 600 | 1 | escena | init |
| `tutorial` | 594 | 1 | escena | init |
| `tutorialBetMissAt` | 12469 | 1 | puntos | tutorialGuardPoint |
| `vertDir` | 615 | 1 | escena | stagePlayer |
| `vertSince` | 616 | 1 | escena | stagePlayer |
| `wallFx` | 1570 | 1 | escena | create |
| `windSphere` | 1651 | 1 | escena | create |
| `zone` | 622 | 1 | escena | create |
| `zoneFx` | 634 | 1 | escena | create |
| `zoneLevels` | 623 | 1 | escena | create |
| `zoneLook` | 636 | 1 | escena | create |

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
