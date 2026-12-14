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

Medido: 2026-12-14 · campos: **468** · con 3+ temas (puntos calientes): **68** · sin escrituras (solo se leen o se inicializan): 25

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1199 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 368 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1407 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1163 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1354 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1405 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1428 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1283 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `dashHit` | 1290 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1466 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1331 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 283 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1496 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1176 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1285 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1121 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1411 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1494 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 288 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 286 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1536 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 18055 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1170 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1492 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1257 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1236 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1323 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1498 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 11843 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 548 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1502 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1500 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 2816 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `legendFade` | 1391 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1192 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1253 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `flashCineActive` | 1167 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1424 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1426 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 18057 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 581 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 341 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1297 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1200 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1646 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1538 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1302 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 12715 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 11640 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1180 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1194 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 11642 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1135 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1166 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1131 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1436 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1438 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1300 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 412 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1419 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1552 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1824 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1397 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1128 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1238 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2928 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 554 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 1788 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1119 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 390 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netDeferred` | 1196 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1165 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netLastMsgAt` | 17920 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1148 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1360 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 15117 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 572 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1399 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7057 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7053 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1340 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1490 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 388 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `slowCamHold` | 1298 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1269 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 571 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 542 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1371 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 2826 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1345 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1446 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1447 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1540 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1665 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1679 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1152 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1123 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 19681 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 17922 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1533 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1435 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9247 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 6828 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1362 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1361 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 17579 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1369 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 3663 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1420 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1444 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1666 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 15181 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1663 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5509 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 340 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1295 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1169 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1184 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 11615 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `infernoPending` | 1352 | 3 | escena, poderes | create, infernoImpact |
| `lastDirAt` | 362 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `legend` | 1366 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 358 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1792 | 3 | escena, otros | likeData, init |
| `lungeAt` | 12833 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1159 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1125 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1161 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1133 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1333 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1434 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1247 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1671 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1474 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2929 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3594 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 15179 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1409 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1413 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 854 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2865 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 386 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 482 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1263 | 2 | bot, escena | init, botHit |
| `botMissAt` | 11844 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 277 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1261 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1255 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15077 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1418 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1654 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 17395 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1183 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1820 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1821 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1822 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 15382 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1266 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1395 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 356 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 354 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1145 | 2 | escena, red | create, netSendState |
| `netPingAt` | 17999 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1129 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1139 | 2 | escena, red | create, netResume |
| `netRtt` | 17998 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1137 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1459 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1433 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1672 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 19645 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 19617 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 485 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 486 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2927 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1465 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1527 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 276 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2482 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1337 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1525 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1378 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 351 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15020 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 272 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 15127 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1287 | 4 | golpes | playerHit |
| `rallyStillT` | 15436 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1478 | 3 | escena | preload, init, create |
| `autoContactT` | 2830 | 3 | otros | autoMoveVector |
| `birdPerch` | 3415 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 14698 | 3 | bot | botChargeTick |
| `botChargeStill` | 14697 | 3 | bot | botChargeTick |
| `botDashFx` | 1156 | 3 | escena | stageRival |
| `botDefTrace` | 12645 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1317 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1472 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1682 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1675 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 3939 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1673 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 275 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 271 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 15383 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `legendGrow` | 1393 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1204 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1281 | 3 | escena | create, stageCamera |
| `netBotDash` | 1154 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 15438 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1245 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 560 | 3 | escena | preload |
| `rivalSpriteOn` | 1451 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2828 | 3 | saque | tickServeClock |
| `serveDirect` | 1279 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 6941 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `allyKit` | 561 | 2 | escena | preload |
| `allyName` | 487 | 2 | escena | init |
| `apocJoyHidden` | 8946 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 2831 | 2 | otros | autoTick |
| `ballHidden` | 2480 | 2 | escena | create, stageBall |
| `ballPulseAt` | 15358 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 14696 | 2 | bot | botChargeTick |
| `botHoldBall` | 5541 | 2 | bot | botDefHeld |
| `botPoseHeld` | 266 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 15183 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1249 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1450 | 2 | golpes | toggleCharge, renderCharge |
| `comboControlsHidden` | 1667 | 2 | combo | startComboPause, clearComboPause |
| `comboFullAt` | 1681 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1648 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1669 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1668 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1554 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1677 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1315 | 2 | escena | create, stageBall |
| `defDimState` | 6537 | 2 | ui | defDim |
| `diagPausedLogged` | 18061 | 2 | escena | stagePause |
| `duelCtl` | 317 | 2 | duelo | duelControls |
| `duelFrozen` | 1178 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 295 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1187 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1186 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2464 | 2 | otros | entranceWalk |
| `epicPoint` | 1175 | 2 | golpes | recordHit, playerHit |
| `flu` | 18052 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 270 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 274 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 267 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 268 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1205 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1288 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5512 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 17845 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 17966 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 19679 | 2 | red | netRemoteRemate |
| `netRemateOn` | 19582 | 2 | red | netRemoteRemate |
| `netRemateRing` | 19669 | 2 | red | netRemoteRemate |
| `netRemateT` | 19670 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5514 | 2 | otros | startWings |
| `rallyZeroLogged` | 17575 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1230 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1240 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1232 | 2 | golpes | remateHit |
| `ringGold` | 1448 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 488 | 2 | escena | init |
| `rivalCueKey` | 3697 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1401 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5681 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1311 | 2 | escena | create, stageSend |
| `simRealAt` | 1313 | 2 | escena | create, stageSend |
| `slowDash` | 6934 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 6940 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1338 | 2 | golpes | setSmashFlight, bounceFx |
| `tornadoSnd` | 12363 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1364 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 17578 | 2 | poderes | ballWatchdog |
| `allyBrain` | 552 | 1 | escena | create |
| `allyDefKey` | 574 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 525 | 1 | puntos | startPoint |
| `ambientClock` | 15098 | 1 | escena | create |
| `ambienteFrame` | 1477 | 1 | otros | drawCourt |
| `ambienteKey` | 1475 | 1 | otros | drawCourt |
| `apocHidden` | 8945 | 1 | poderes | apocHideUi |
| `apocHudWas` | 8947 | 1 | poderes | apocHideUi |
| `aura` | 1442 | 1 | escena | create |
| `autoAbilFor` | 2833 | 1 | otros | autoTick |
| `autoAimAt` | 2824 | 1 | otros | autoTick |
| `autoBtn` | 2817 | 1 | escena | create |
| `autoGap` | 2825 | 1 | otros | autoMoveVector |
| `backWall` | 1307 | 1 | otros | drawCourt |
| `ball` | 284 | 1 | escena | create |
| `ballPulse` | 15357 | 1 | otros | tickBallPulse |
| `baseScrollX` | 359 | 1 | ui | layout |
| `board` | 1686 | 1 | ui | createHud |
| `botAura` | 1198 | 1 | escena | create |
| `botChargeKey` | 14695 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3728 | 1 | combo | botComboContact |
| `botDefLogHead` | 12646 | 1 | bot | botDefLog |
| `botEmotes` | 1350 | 1 | escena | preload |
| `botHoldUntil` | 5540 | 1 | bot | botDefHeld |
| `botProd` | 1259 | 1 | escena | init |
| `botRank` | 1790 | 1 | escena | init |
| `botRollKey` | 14147 | 1 | bot | botSmashRoll |
| `botRollWant` | 14148 | 1 | bot | botSmashRoll |
| `botServeY` | 1421 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 12742 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1318 | 1 | golpes | updateCharge |
| `chargeAura` | 1455 | 1 | escena | create |
| `chargeKind` | 1468 | 1 | escena | create |
| `chargeMeter` | 1454 | 1 | escena | create |
| `chargeRing` | 1452 | 1 | escena | create |
| `chargeSparks` | 1456 | 1 | escena | create |
| `chargeSprite` | 1469 | 1 | escena | create |
| `cine` | 1325 | 1 | escena | create |
| `coach` | 345 | 1 | escena | create |
| `colorStyle` | 17140 | 1 | escena | create |
| `comboActivatedAt` | 1542 | 1 | combo | comboActivate |
| `comboGestureHand` | 1670 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1650 | 1 | combo | tickComboPause |
| `comboHud` | 1531 | 1 | ui | createHud |
| `comboNoFigure` | 1652 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1655 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1684 | 1 | ui | layout |
| `controlsDim` | 12417 | 1 | ui | setControlsDim |
| `dashBtn` | 291 | 1 | escena | create |
| `dashFx` | 1303 | 1 | escena | create |
| `defHoldUntil` | 5510 | 1 | poderes | activateDash |
| `diag` | 18050 | 1 | red | netSetup |
| `diagDef` | 18059 | 1 | red | netRemoteDefensive |
| `dizzy` | 1479 | 1 | escena | create |
| `dizzyP` | 1481 | 1 | escena | create |
| `doubles` | 481 | 1 | escena | init |
| `dropZeroFx` | 1275 | 1 | escena | create |
| `duelAimPin` | 10126 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1190 | 1 | duelo | duelStart |
| `duelTestBtn` | 2821 | 1 | escena | create |
| `duo` | 490 | 1 | escena | init |
| `elementFx` | 1273 | 1 | escena | create |
| `emotes` | 337 | 1 | escena | create |
| `energyCine` | 1367 | 1 | escena | create |
| `energyImpact` | 1374 | 1 | escena | create |
| `evMap` | 1819 | 1 | escena | init |
| `fire` | 1329 | 1 | escena | create |
| `fluStarved` | 18054 | 1 | red | netBotTick |
| `ghosts` | 1328 | 1 | escena | create |
| `guide` | 236 | 1 | escena | init |
| `guideFooterDim` | 15416 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 15406 | 1 | tutorial | TutorialDirector.resetMatch |
| `hitDbg` | 484 | 1 | escena | create |
| `hud` | 1530 | 1 | ui | createHud |
| `hurDash` | 1305 | 1 | escena | create |
| `inferno` | 1327 | 1 | escena | create |
| `initData` | 1787 | 1 | escena | init |
| `intro2v2` | 2466 | 1 | escena | init |
| `joy` | 290 | 1 | escena | create |
| `keys` | 366 | 1 | escena | create |
| `lesson` | 353 | 1 | escena | init |
| `likeQueue` | 1793 | 1 | escena | init |
| `liveLock` | 1385 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1388 | 1 | otros | liveAbilityTick |
| `lob` | 1202 | 1 | escena | create |
| `lobMarker` | 1267 | 1 | escena | create |
| `lobVignette` | 1322 | 1 | escena | create |
| `missions` | 580 | 1 | escena | create |
| `net` | 1117 | 1 | escena | init |
| `net2BotSend` | 546 | 1 | escena | create |
| `net2HostHitAt` | 550 | 1 | red | netFlushHit |
| `net2MateEl` | 7058 | 1 | red | net2ApplyAction |
| `net2Rem` | 544 | 1 | escena | create |
| `net2ServeCache` | 527 | 1 | red | net2ServerIsHost |
| `netPrev` | 1146 | 1 | red | netSendState |
| `netRemateCz` | 19677 | 1 | red | netRemoteRemate |
| `netRemateDur` | 19671 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1251 | 1 | red | netRemoteRemate |
| `netStateAt` | 1126 | 1 | red | netSendState |
| `netTestOn` | 1189 | 1 | saque | placeForServe |
| `netView` | 1342 | 1 | otros | drawCourt |
| `passiveAgility` | 374 | 1 | escena | create |
| `passivePrecision` | 375 | 1 | escena | create |
| `passiveResistOn` | 381 | 1 | escena | create |
| `passiveSpin` | 379 | 1 | escena | create |
| `passiveStrength` | 377 | 1 | escena | create |
| `pets` | 282 | 1 | escena | create |
| `player` | 280 | 1 | escena | create |
| `pointStats` | 1265 | 1 | escena | create |
| `powerFooterDim` | 15417 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 17238 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1432 | 1 | escena | create |
| `rallyZeroAt` | 17577 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1463 | 1 | escena | create |
| `rivalChargeKind` | 1470 | 1 | escena | create |
| `rivalChargeSprite` | 1471 | 1 | escena | create |
| `rivalComboBtn` | 2925 | 1 | escena | create |
| `rivalCover` | 657 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 279 | 1 | escena | init |
| `rivalPick` | 492 | 1 | escena | init |
| `rivalRing` | 1464 | 1 | escena | create |
| `rivalSparks` | 1461 | 1 | escena | create |
| `score` | 289 | 1 | escena | create |
| `serveAI` | 1416 | 1 | escena | create |
| `serveAim` | 1441 | 1 | escena | create |
| `serveBox` | 1412 | 1 | saque | computeServeBox |
| `serveClockText` | 1429 | 1 | escena | create |
| `serveCountdown` | 1431 | 1 | escena | create |
| `serveCtl` | 1415 | 1 | escena | create |
| `serveNormalBtn` | 1439 | 1 | escena | create |
| `server` | 369 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1440 | 1 | escena | create |
| `serveTag` | 1277 | 1 | escena | create |
| `serveZone` | 1423 | 1 | puntos | startPoint |
| `sideScoreMarker` | 338 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 339 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3006 | 1 | escena | create |
| `skyHidden` | 8940 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 2819 | 1 | escena | create |
| `slowMo` | 1234 | 1 | poderes | setSlowMo |
| `smashBtn` | 292 | 1 | escena | create |
| `smashDim` | 16796 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1335 | 1 | escena | create |
| `smashGlow` | 7055 | 1 | escena | create |
| `smoke` | 1271 | 1 | escena | create |
| `spectatorsCheer` | 11848 | 1 | otros | drawCourt |
| `stunFog` | 2820 | 1 | escena | create |
| `stunLockOn` | 1380 | 1 | escena | stagePlayer |
| `surrenderBtn` | 293 | 1 | escena | create |
| `testBtn` | 2818 | 1 | escena | create |
| `timingRing` | 1458 | 1 | escena | create |
| `tornado` | 1376 | 1 | escena | create |
| `tossFromDy` | 1403 | 1 | saque | beginToss |
| `tut` | 15530 | 1 | escena | init |
| `tutMissions` | 347 | 1 | escena | init |
| `tutMissionsRequired` | 349 | 1 | escena | init |
| `tutorial` | 343 | 1 | escena | init |
| `tutorialBetMissAt` | 11845 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1387 | 1 | otros | liveAbilityTick |
| `vertDir` | 364 | 1 | escena | stagePlayer |
| `vertSince` | 365 | 1 | escena | stagePlayer |
| `wallFx` | 1308 | 1 | escena | create |
| `windSphere` | 1389 | 1 | escena | create |
| `zone` | 371 | 1 | escena | create |
| `zoneFx` | 383 | 1 | escena | create |
| `zoneLevels` | 372 | 1 | escena | create |
| `zoneLook` | 385 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `comboNameAt`, `starGlows`, `defFailAt`, `defFailText`, `iceTrails`, `uiFade`, `tutDirector`, `ui`, `frameData`, `pickingRackets`, `pickupVanish`, `diag2`, `netDiag`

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
