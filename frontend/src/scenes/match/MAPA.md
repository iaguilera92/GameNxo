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

Medido: 2026-12-14 · campos: **455** · con 3+ temas (puntos calientes): **68** · sin escrituras (solo se leen o se inicializan): 24

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1180 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 350 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1388 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1145 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1335 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1386 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1409 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1264 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `dashHit` | 1271 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1447 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1312 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 285 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1477 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1158 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1266 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1103 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1392 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1475 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 290 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 288 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1517 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 17979 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1152 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1473 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1238 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1217 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1304 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1479 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 11776 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 530 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1483 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1481 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 2800 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `legendFade` | 1372 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1173 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1234 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `flashCineActive` | 1149 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1405 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1407 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 17981 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 563 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 323 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1278 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1181 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1627 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1519 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1283 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 12643 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 11573 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1162 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1175 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 11575 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1117 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1148 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1113 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1417 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1419 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1281 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 394 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1400 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1533 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1804 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1378 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1110 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1219 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2912 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 536 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 1768 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1101 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 372 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netDeferred` | 1177 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1147 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netLastMsgAt` | 17844 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1130 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1341 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 15045 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 554 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1380 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7031 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7027 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1321 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1471 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 370 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `slowCamHold` | 1279 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1250 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 553 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 524 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1352 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 2810 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1326 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1427 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1428 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1521 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1646 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1659 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1134 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1105 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 19605 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 17846 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1514 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1416 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9177 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 6802 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1343 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1342 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 17503 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1350 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 3647 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1401 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1425 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1647 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 15109 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1644 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5483 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 322 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1276 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1151 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1166 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 11548 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `infernoPending` | 1333 | 3 | escena, poderes | create, infernoImpact |
| `lastDirAt` | 344 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `legend` | 1347 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 340 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1772 | 3 | escena, otros | likeData, init |
| `lungeAt` | 12761 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1141 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1107 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1143 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1115 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1314 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1415 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1228 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1651 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1455 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2913 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3578 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 15107 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1390 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1394 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 836 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2849 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 368 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 464 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1244 | 2 | bot, escena | init, botHit |
| `botMissAt` | 11777 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 279 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1242 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1236 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15005 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1399 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1635 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 17319 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1165 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1800 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1801 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1802 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 15310 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1247 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1376 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 338 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 336 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1127 | 2 | escena, red | create, netSendState |
| `netPingAt` | 17923 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1111 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1121 | 2 | escena, red | create, netResume |
| `netRtt` | 17922 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1119 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1440 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1414 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1652 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 19569 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 19541 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 467 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 468 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2911 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1446 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1508 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 278 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2466 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1318 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1506 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1359 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 333 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 14948 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 274 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 15055 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1268 | 4 | golpes | playerHit |
| `rallyStillT` | 15354 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1459 | 3 | escena | preload, init, create |
| `autoContactT` | 2814 | 3 | otros | autoMoveVector |
| `birdPerch` | 3399 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 14626 | 3 | bot | botChargeTick |
| `botChargeStill` | 14625 | 3 | bot | botChargeTick |
| `botDashFx` | 1138 | 3 | escena | stageRival |
| `botDefTrace` | 12573 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1298 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1453 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1662 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1655 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 3923 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1653 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 277 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 273 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 15311 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `legendGrow` | 1374 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1185 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1262 | 3 | escena | create, stageCamera |
| `netBotDash` | 1136 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 15356 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1226 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 542 | 3 | escena | preload |
| `rivalSpriteOn` | 1432 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2812 | 3 | saque | tickServeClock |
| `serveDirect` | 1260 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 6915 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `allyKit` | 543 | 2 | escena | preload |
| `allyName` | 469 | 2 | escena | init |
| `autoChargeWant` | 2815 | 2 | otros | autoTick |
| `ballHidden` | 2464 | 2 | escena | create, stageBall |
| `ballPulseAt` | 15286 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 14624 | 2 | bot | botChargeTick |
| `botHoldBall` | 5515 | 2 | bot | botDefHeld |
| `botPoseHeld` | 268 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 15111 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1230 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1431 | 2 | golpes | toggleCharge, renderCharge |
| `comboFullAt` | 1661 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1629 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1649 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1648 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1535 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1657 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1296 | 2 | escena | create, stageBall |
| `defDimState` | 6511 | 2 | ui | defDim |
| `diagPausedLogged` | 17985 | 2 | escena | stagePause |
| `duelFrozen` | 1160 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelZoomAmt` | 1168 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2448 | 2 | otros | entranceWalk |
| `epicPoint` | 1157 | 2 | golpes | recordHit, playerHit |
| `flu` | 17976 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 272 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 276 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 269 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 270 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1186 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1269 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5486 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 17769 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 17890 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 19603 | 2 | red | netRemoteRemate |
| `netRemateOn` | 19506 | 2 | red | netRemoteRemate |
| `netRemateRing` | 19593 | 2 | red | netRemoteRemate |
| `netRemateT` | 19594 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5488 | 2 | otros | startWings |
| `rallyZeroLogged` | 17499 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1211 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1221 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1213 | 2 | golpes | remateHit |
| `ringGold` | 1429 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 470 | 2 | escena | init |
| `rivalCueKey` | 3681 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1382 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5655 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1292 | 2 | escena | create, stageSend |
| `simRealAt` | 1294 | 2 | escena | create, stageSend |
| `slowDash` | 6908 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 6914 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1319 | 2 | golpes | setSmashFlight, bounceFx |
| `tornadoSnd` | 12299 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1345 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 17502 | 2 | poderes | ballWatchdog |
| `allyBrain` | 534 | 1 | escena | create |
| `allyDefKey` | 556 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 507 | 1 | puntos | startPoint |
| `ambientClock` | 15026 | 1 | escena | create |
| `ambienteFrame` | 1458 | 1 | otros | drawCourt |
| `ambienteKey` | 1456 | 1 | otros | drawCourt |
| `aura` | 1423 | 1 | escena | create |
| `autoAbilFor` | 2817 | 1 | otros | autoTick |
| `autoAimAt` | 2808 | 1 | otros | autoTick |
| `autoBtn` | 2801 | 1 | escena | create |
| `autoGap` | 2809 | 1 | otros | autoMoveVector |
| `backWall` | 1288 | 1 | otros | drawCourt |
| `ball` | 286 | 1 | escena | create |
| `ballPulse` | 15285 | 1 | otros | tickBallPulse |
| `baseScrollX` | 341 | 1 | ui | layout |
| `board` | 1666 | 1 | ui | createHud |
| `botAura` | 1179 | 1 | escena | create |
| `botChargeKey` | 14623 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3712 | 1 | combo | botComboContact |
| `botDefLogHead` | 12574 | 1 | bot | botDefLog |
| `botEmotes` | 1331 | 1 | escena | preload |
| `botHoldUntil` | 5514 | 1 | bot | botDefHeld |
| `botProd` | 1240 | 1 | escena | init |
| `botRank` | 1770 | 1 | escena | init |
| `botRollKey` | 14075 | 1 | bot | botSmashRoll |
| `botRollWant` | 14076 | 1 | bot | botSmashRoll |
| `botServeY` | 1402 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 12670 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1299 | 1 | golpes | updateCharge |
| `chargeAura` | 1436 | 1 | escena | create |
| `chargeKind` | 1449 | 1 | escena | create |
| `chargeMeter` | 1435 | 1 | escena | create |
| `chargeRing` | 1433 | 1 | escena | create |
| `chargeSparks` | 1437 | 1 | escena | create |
| `chargeSprite` | 1450 | 1 | escena | create |
| `cine` | 1306 | 1 | escena | create |
| `coach` | 327 | 1 | escena | create |
| `colorStyle` | 17064 | 1 | escena | create |
| `comboActivatedAt` | 1523 | 1 | combo | comboActivate |
| `comboGestureHand` | 1650 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1631 | 1 | combo | tickComboPause |
| `comboHud` | 1512 | 1 | ui | createHud |
| `comboNoFigure` | 1633 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1636 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1664 | 1 | ui | layout |
| `dashBtn` | 293 | 1 | escena | create |
| `dashFx` | 1284 | 1 | escena | create |
| `defHoldUntil` | 5484 | 1 | poderes | activateDash |
| `diag` | 17974 | 1 | red | netSetup |
| `diagDef` | 17983 | 1 | red | netRemoteDefensive |
| `dizzy` | 1460 | 1 | escena | create |
| `dizzyP` | 1462 | 1 | escena | create |
| `doubles` | 463 | 1 | escena | init |
| `dropZeroFx` | 1256 | 1 | escena | create |
| `duelAimPin` | 10056 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1171 | 1 | duelo | duelStart |
| `duelTestBtn` | 2805 | 1 | escena | create |
| `duo` | 472 | 1 | escena | init |
| `elementFx` | 1254 | 1 | escena | create |
| `emotes` | 319 | 1 | escena | create |
| `energyCine` | 1348 | 1 | escena | create |
| `energyImpact` | 1355 | 1 | escena | create |
| `evMap` | 1799 | 1 | escena | init |
| `fire` | 1310 | 1 | escena | create |
| `fluStarved` | 17978 | 1 | red | netBotTick |
| `ghosts` | 1309 | 1 | escena | create |
| `guide` | 238 | 1 | escena | init |
| `hitDbg` | 466 | 1 | escena | create |
| `hud` | 1511 | 1 | ui | createHud |
| `hurDash` | 1286 | 1 | escena | create |
| `inferno` | 1308 | 1 | escena | create |
| `initData` | 1767 | 1 | escena | init |
| `intro2v2` | 2450 | 1 | escena | init |
| `joy` | 292 | 1 | escena | create |
| `keys` | 348 | 1 | escena | create |
| `lesson` | 335 | 1 | escena | init |
| `likeQueue` | 1773 | 1 | escena | init |
| `liveLock` | 1366 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1369 | 1 | otros | liveAbilityTick |
| `lob` | 1183 | 1 | escena | create |
| `lobMarker` | 1248 | 1 | escena | create |
| `lobVignette` | 1303 | 1 | escena | create |
| `missions` | 562 | 1 | escena | create |
| `net` | 1099 | 1 | escena | init |
| `net2BotSend` | 528 | 1 | escena | create |
| `net2HostHitAt` | 532 | 1 | red | netFlushHit |
| `net2MateEl` | 7032 | 1 | red | net2ApplyAction |
| `net2Rem` | 526 | 1 | escena | create |
| `net2ServeCache` | 509 | 1 | red | net2ServerIsHost |
| `netPrev` | 1128 | 1 | red | netSendState |
| `netRemateCz` | 19601 | 1 | red | netRemoteRemate |
| `netRemateDur` | 19595 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1232 | 1 | red | netRemoteRemate |
| `netStateAt` | 1108 | 1 | red | netSendState |
| `netTestOn` | 1170 | 1 | saque | placeForServe |
| `netView` | 1323 | 1 | otros | drawCourt |
| `passiveAgility` | 356 | 1 | escena | create |
| `passivePrecision` | 357 | 1 | escena | create |
| `passiveResistOn` | 363 | 1 | escena | create |
| `passiveSpin` | 361 | 1 | escena | create |
| `passiveStrength` | 359 | 1 | escena | create |
| `pets` | 284 | 1 | escena | create |
| `player` | 282 | 1 | escena | create |
| `pointStats` | 1246 | 1 | escena | create |
| `racketArrow` | 17162 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1413 | 1 | escena | create |
| `rallyZeroAt` | 17501 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1444 | 1 | escena | create |
| `rivalChargeKind` | 1451 | 1 | escena | create |
| `rivalChargeSprite` | 1452 | 1 | escena | create |
| `rivalComboBtn` | 2909 | 1 | escena | create |
| `rivalCover` | 639 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 281 | 1 | escena | init |
| `rivalPick` | 474 | 1 | escena | init |
| `rivalRing` | 1445 | 1 | escena | create |
| `rivalSparks` | 1442 | 1 | escena | create |
| `score` | 291 | 1 | escena | create |
| `serveAI` | 1397 | 1 | escena | create |
| `serveAim` | 1422 | 1 | escena | create |
| `serveBox` | 1393 | 1 | saque | computeServeBox |
| `serveClockText` | 1410 | 1 | escena | create |
| `serveCountdown` | 1412 | 1 | escena | create |
| `serveCtl` | 1396 | 1 | escena | create |
| `serveNormalBtn` | 1420 | 1 | escena | create |
| `server` | 351 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1421 | 1 | escena | create |
| `serveTag` | 1258 | 1 | escena | create |
| `serveZone` | 1404 | 1 | puntos | startPoint |
| `sideScoreMarker` | 320 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 321 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 2990 | 1 | escena | create |
| `skyMeBtn` | 2803 | 1 | escena | create |
| `slowMo` | 1215 | 1 | poderes | setSlowMo |
| `smashBtn` | 294 | 1 | escena | create |
| `smashDim` | 16720 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1316 | 1 | escena | create |
| `smashGlow` | 7029 | 1 | escena | create |
| `smoke` | 1252 | 1 | escena | create |
| `spectatorsCheer` | 11781 | 1 | otros | drawCourt |
| `stunFog` | 2804 | 1 | escena | create |
| `stunLockOn` | 1361 | 1 | escena | stagePlayer |
| `surrenderBtn` | 295 | 1 | escena | create |
| `testBtn` | 2802 | 1 | escena | create |
| `timingRing` | 1439 | 1 | escena | create |
| `tornado` | 1357 | 1 | escena | create |
| `tossFromDy` | 1384 | 1 | saque | beginToss |
| `tut` | 15448 | 1 | escena | init |
| `tutMissions` | 329 | 1 | escena | init |
| `tutMissionsRequired` | 331 | 1 | escena | init |
| `tutorial` | 325 | 1 | escena | init |
| `tutorialBetMissAt` | 11778 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1368 | 1 | otros | liveAbilityTick |
| `vertDir` | 346 | 1 | escena | stagePlayer |
| `vertSince` | 347 | 1 | escena | stagePlayer |
| `wallFx` | 1289 | 1 | escena | create |
| `windSphere` | 1370 | 1 | escena | create |
| `zone` | 353 | 1 | escena | create |
| `zoneFx` | 365 | 1 | escena | create |
| `zoneLevels` | 354 | 1 | escena | create |
| `zoneLook` | 367 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `comboNameAt`, `starGlows`, `defFailAt`, `defFailText`, `iceTrails`, `tutDirector`, `ui`, `frameData`, `pickingRackets`, `pickupVanish`, `diag2`, `netDiag`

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
