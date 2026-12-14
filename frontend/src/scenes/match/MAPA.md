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

Medido: 2026-12-14 · campos: **467** · con 3+ temas (puntos calientes): **68** · sin escrituras (solo se leen o se inicializan): 24

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1198 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 367 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1406 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1162 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1353 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1404 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1427 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1282 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `dashHit` | 1289 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1465 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1330 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 282 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1495 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1175 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1284 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1120 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1410 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1493 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 287 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 285 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1535 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 18090 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1169 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1491 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1256 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1235 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1322 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1497 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 11872 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 547 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1501 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1499 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 2818 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `legendFade` | 1390 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1191 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1252 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `flashCineActive` | 1166 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1423 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1425 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 18092 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 580 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 340 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1296 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1199 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1649 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1537 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1301 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 12744 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 11669 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1179 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1193 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 11671 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1134 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1165 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1130 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1435 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1437 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1299 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 411 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1418 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1551 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1827 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1396 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1127 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1237 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2930 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 553 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 1791 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1118 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 389 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netDeferred` | 1195 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1164 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netLastMsgAt` | 17955 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1147 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1359 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 15146 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 571 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1398 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7083 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7079 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1339 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1489 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 387 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `slowCamHold` | 1297 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1268 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 570 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 541 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1370 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 2828 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1344 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1445 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1446 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1539 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1668 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1682 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1151 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1122 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 19719 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 17957 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1532 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1434 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9273 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 6852 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1361 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1360 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 17614 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1368 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 3665 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1419 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1443 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1669 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 15210 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1666 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5526 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 339 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1294 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1168 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1183 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 11644 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `infernoPending` | 1351 | 3 | escena, poderes | create, infernoImpact |
| `lastDirAt` | 361 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `legend` | 1365 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 357 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1795 | 3 | escena, otros | likeData, init |
| `lungeAt` | 12862 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1158 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1124 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1160 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1132 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1332 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1433 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1246 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1674 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1473 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2931 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3596 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 15208 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1408 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1412 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 853 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2867 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 385 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 481 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1262 | 2 | bot, escena | init, botHit |
| `botMissAt` | 11873 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 276 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1260 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1254 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15106 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1417 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1657 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 17430 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1182 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1823 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1824 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1825 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 15411 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1265 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1394 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 355 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 353 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1144 | 2 | escena, red | create, netSendState |
| `netPingAt` | 18034 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1128 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1138 | 2 | escena, red | create, netResume |
| `netRtt` | 18033 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1136 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1458 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1432 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1675 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 19683 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 19654 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 484 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 485 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2929 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1464 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1526 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 275 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2484 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1336 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1524 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1377 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 350 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15049 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 271 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 15156 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1286 | 4 | golpes | playerHit |
| `rallyStillT` | 15465 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1477 | 3 | escena | preload, init, create |
| `autoContactT` | 2832 | 3 | otros | autoMoveVector |
| `birdPerch` | 3417 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 14727 | 3 | bot | botChargeTick |
| `botChargeStill` | 14726 | 3 | bot | botChargeTick |
| `botDashFx` | 1155 | 3 | escena | stageRival |
| `botDefTrace` | 12674 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1316 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1471 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1685 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1678 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 3941 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1676 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 274 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 270 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 15412 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `legendGrow` | 1392 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1203 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1280 | 3 | escena | create, stageCamera |
| `netBotDash` | 1153 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 15467 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1244 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 559 | 3 | escena | preload |
| `rivalSpriteOn` | 1450 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2830 | 3 | saque | tickServeClock |
| `serveDirect` | 1278 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 6965 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `allyKit` | 560 | 2 | escena | preload |
| `allyName` | 486 | 2 | escena | init |
| `apocJoyHidden` | 8972 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 2833 | 2 | otros | autoTick |
| `ballHidden` | 2482 | 2 | escena | create, stageBall |
| `ballPulseAt` | 15387 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 14725 | 2 | bot | botChargeTick |
| `botHoldBall` | 5558 | 2 | bot | botDefHeld |
| `botPoseHeld` | 265 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 15212 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1248 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1449 | 2 | golpes | toggleCharge, renderCharge |
| `comboControlsHidden` | 1670 | 2 | combo | startComboPause, clearComboPause |
| `comboFullAt` | 1684 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1651 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1672 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1671 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1553 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1680 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1314 | 2 | escena | create, stageBall |
| `defDimState` | 6558 | 2 | ui | defDim |
| `diagPausedLogged` | 18096 | 2 | escena | stagePause |
| `duelCtl` | 316 | 2 | duelo | duelControls |
| `duelFrozen` | 1177 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 294 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1186 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1185 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2466 | 2 | otros | entranceWalk |
| `epicPoint` | 1174 | 2 | golpes | recordHit, playerHit |
| `flu` | 18087 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 269 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 273 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 266 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 267 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1204 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1287 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5529 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 17880 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 18001 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 19717 | 2 | red | netRemoteRemate |
| `netRemateOn` | 19617 | 2 | red | netRemoteRemate |
| `netRemateRing` | 19707 | 2 | red | netRemoteRemate |
| `netRemateT` | 19708 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5531 | 2 | otros | startWings |
| `rallyZeroLogged` | 17610 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1229 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1239 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1231 | 2 | golpes | remateHit |
| `ringGold` | 1447 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 487 | 2 | escena | init |
| `rivalCueKey` | 3699 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1400 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5698 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1310 | 2 | escena | create, stageSend |
| `simRealAt` | 1312 | 2 | escena | create, stageSend |
| `slowDash` | 6958 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 6964 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1337 | 2 | golpes | setSmashFlight, bounceFx |
| `tornadoSnd` | 12392 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1363 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 17613 | 2 | poderes | ballWatchdog |
| `allyBrain` | 551 | 1 | escena | create |
| `allyDefKey` | 573 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 524 | 1 | puntos | startPoint |
| `ambientClock` | 15127 | 1 | escena | create |
| `ambienteFrame` | 1476 | 1 | otros | drawCourt |
| `ambienteKey` | 1474 | 1 | otros | drawCourt |
| `apocHidden` | 8971 | 1 | poderes | apocHideUi |
| `apocHudWas` | 8973 | 1 | poderes | apocHideUi |
| `aura` | 1441 | 1 | escena | create |
| `autoAbilFor` | 2835 | 1 | otros | autoTick |
| `autoAimAt` | 2826 | 1 | otros | autoTick |
| `autoBtn` | 2819 | 1 | escena | create |
| `autoGap` | 2827 | 1 | otros | autoMoveVector |
| `backWall` | 1306 | 1 | otros | drawCourt |
| `ball` | 283 | 1 | escena | create |
| `ballPulse` | 15386 | 1 | otros | tickBallPulse |
| `baseScrollX` | 358 | 1 | ui | layout |
| `board` | 1689 | 1 | ui | createHud |
| `botAura` | 1197 | 1 | escena | create |
| `botChargeKey` | 14724 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3730 | 1 | combo | botComboContact |
| `botDefLogHead` | 12675 | 1 | bot | botDefLog |
| `botEmotes` | 1349 | 1 | escena | preload |
| `botHoldUntil` | 5557 | 1 | bot | botDefHeld |
| `botProd` | 1258 | 1 | escena | init |
| `botRank` | 1793 | 1 | escena | init |
| `botRollKey` | 14176 | 1 | bot | botSmashRoll |
| `botRollWant` | 14177 | 1 | bot | botSmashRoll |
| `botServeY` | 1420 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 12771 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1317 | 1 | golpes | updateCharge |
| `chargeAura` | 1454 | 1 | escena | create |
| `chargeKind` | 1467 | 1 | escena | create |
| `chargeMeter` | 1453 | 1 | escena | create |
| `chargeRing` | 1451 | 1 | escena | create |
| `chargeSparks` | 1455 | 1 | escena | create |
| `chargeSprite` | 1468 | 1 | escena | create |
| `cine` | 1324 | 1 | escena | create |
| `coach` | 344 | 1 | escena | create |
| `colorStyle` | 17175 | 1 | escena | create |
| `comboActivatedAt` | 1541 | 1 | combo | comboActivate |
| `comboGestureHand` | 1673 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1653 | 1 | combo | tickComboPause |
| `comboHud` | 1530 | 1 | ui | createHud |
| `comboNoFigure` | 1655 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1658 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1687 | 1 | ui | layout |
| `controlsDim` | 12446 | 1 | ui | setControlsDim |
| `dashBtn` | 290 | 1 | escena | create |
| `dashFx` | 1302 | 1 | escena | create |
| `defHoldUntil` | 5527 | 1 | poderes | activateDash |
| `diag` | 18085 | 1 | red | netSetup |
| `diagDef` | 18094 | 1 | red | netRemoteDefensive |
| `dizzy` | 1478 | 1 | escena | create |
| `dizzyP` | 1480 | 1 | escena | create |
| `doubles` | 480 | 1 | escena | init |
| `dropZeroFx` | 1274 | 1 | escena | create |
| `duelAimPin` | 10152 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1189 | 1 | duelo | duelStart |
| `duelTestBtn` | 2823 | 1 | escena | create |
| `duo` | 489 | 1 | escena | init |
| `elementFx` | 1272 | 1 | escena | create |
| `emotes` | 336 | 1 | escena | create |
| `energyCine` | 1366 | 1 | escena | create |
| `energyImpact` | 1373 | 1 | escena | create |
| `evMap` | 1822 | 1 | escena | init |
| `fire` | 1328 | 1 | escena | create |
| `fluStarved` | 18089 | 1 | red | netBotTick |
| `ghosts` | 1327 | 1 | escena | create |
| `guide` | 235 | 1 | escena | init |
| `guideFooterDim` | 15445 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 15435 | 1 | tutorial | TutorialDirector.resetMatch |
| `hitDbg` | 483 | 1 | escena | create |
| `hud` | 1529 | 1 | ui | createHud |
| `hurDash` | 1304 | 1 | escena | create |
| `inferno` | 1326 | 1 | escena | create |
| `initData` | 1790 | 1 | escena | init |
| `intro2v2` | 2468 | 1 | escena | init |
| `joy` | 289 | 1 | escena | create |
| `keys` | 365 | 1 | escena | create |
| `lesson` | 352 | 1 | escena | init |
| `likeQueue` | 1796 | 1 | escena | init |
| `liveLock` | 1384 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1387 | 1 | otros | liveAbilityTick |
| `lob` | 1201 | 1 | escena | create |
| `lobMarker` | 1266 | 1 | escena | create |
| `lobVignette` | 1321 | 1 | escena | create |
| `missions` | 579 | 1 | escena | create |
| `net` | 1116 | 1 | escena | init |
| `net2BotSend` | 545 | 1 | escena | create |
| `net2HostHitAt` | 549 | 1 | red | netFlushHit |
| `net2MateEl` | 7084 | 1 | red | net2ApplyAction |
| `net2Rem` | 543 | 1 | escena | create |
| `net2ServeCache` | 526 | 1 | red | net2ServerIsHost |
| `netPrev` | 1145 | 1 | red | netSendState |
| `netRemateCz` | 19715 | 1 | red | netRemoteRemate |
| `netRemateDur` | 19709 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1250 | 1 | red | netRemoteRemate |
| `netStateAt` | 1125 | 1 | red | netSendState |
| `netTestOn` | 1188 | 1 | saque | placeForServe |
| `netView` | 1341 | 1 | otros | drawCourt |
| `passiveAgility` | 373 | 1 | escena | create |
| `passivePrecision` | 374 | 1 | escena | create |
| `passiveResistOn` | 380 | 1 | escena | create |
| `passiveSpin` | 378 | 1 | escena | create |
| `passiveStrength` | 376 | 1 | escena | create |
| `pets` | 281 | 1 | escena | create |
| `player` | 279 | 1 | escena | create |
| `pointStats` | 1264 | 1 | escena | create |
| `powerFooterDim` | 15446 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 17273 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1431 | 1 | escena | create |
| `rallyZeroAt` | 17612 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1462 | 1 | escena | create |
| `rivalChargeKind` | 1469 | 1 | escena | create |
| `rivalChargeSprite` | 1470 | 1 | escena | create |
| `rivalComboBtn` | 2927 | 1 | escena | create |
| `rivalCover` | 656 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 278 | 1 | escena | init |
| `rivalPick` | 491 | 1 | escena | init |
| `rivalRing` | 1463 | 1 | escena | create |
| `rivalSparks` | 1460 | 1 | escena | create |
| `score` | 288 | 1 | escena | create |
| `serveAI` | 1415 | 1 | escena | create |
| `serveAim` | 1440 | 1 | escena | create |
| `serveBox` | 1411 | 1 | saque | computeServeBox |
| `serveClockText` | 1428 | 1 | escena | create |
| `serveCountdown` | 1430 | 1 | escena | create |
| `serveCtl` | 1414 | 1 | escena | create |
| `serveNormalBtn` | 1438 | 1 | escena | create |
| `server` | 368 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1439 | 1 | escena | create |
| `serveTag` | 1276 | 1 | escena | create |
| `serveZone` | 1422 | 1 | puntos | startPoint |
| `sideScoreMarker` | 337 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 338 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3008 | 1 | escena | create |
| `skyHidden` | 8966 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 2821 | 1 | escena | create |
| `slowMo` | 1233 | 1 | poderes | setSlowMo |
| `smashBtn` | 291 | 1 | escena | create |
| `smashDim` | 16831 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1334 | 1 | escena | create |
| `smashGlow` | 7081 | 1 | escena | create |
| `smoke` | 1270 | 1 | escena | create |
| `spectatorsCheer` | 11877 | 1 | otros | drawCourt |
| `stunFog` | 2822 | 1 | escena | create |
| `stunLockOn` | 1379 | 1 | escena | stagePlayer |
| `surrenderBtn` | 292 | 1 | escena | create |
| `testBtn` | 2820 | 1 | escena | create |
| `timingRing` | 1457 | 1 | escena | create |
| `tornado` | 1375 | 1 | escena | create |
| `tossFromDy` | 1402 | 1 | saque | beginToss |
| `tut` | 15555 | 1 | escena | init |
| `tutMissions` | 346 | 1 | escena | init |
| `tutMissionsRequired` | 348 | 1 | escena | init |
| `tutorial` | 342 | 1 | escena | init |
| `tutorialBetMissAt` | 11874 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1386 | 1 | otros | liveAbilityTick |
| `vertDir` | 363 | 1 | escena | stagePlayer |
| `vertSince` | 364 | 1 | escena | stagePlayer |
| `wallFx` | 1307 | 1 | escena | create |
| `windSphere` | 1388 | 1 | escena | create |
| `zone` | 370 | 1 | escena | create |
| `zoneFx` | 382 | 1 | escena | create |
| `zoneLevels` | 371 | 1 | escena | create |
| `zoneLook` | 384 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `comboNameAt`, `starGlows`, `defFailAt`, `defFailText`, `iceTrails`, `uiFade`, `tutDirector`, `frameData`, `pickingRackets`, `pickupVanish`, `diag2`, `netDiag`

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
