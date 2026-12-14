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

Medido: 2026-12-14 · campos: **432** · con 3+ temas (puntos calientes): **59** · sin escrituras (solo se leen o se inicializan): 36

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1154 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, powers, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 349 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1436 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1109 | 14 | **bot, duelo, escena, golpes, otros, powers, red, saque** | create, fireImpact, playerImpact, duelAutoHit, duelLaunchLob, executeServe … (+7) |
| `infernoFlight` | 1339 | 18 | **2v2, bot, escena, otros, poderes, powers, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, fireImpact … (+11) |
| `dashHit` | 1245 | 25 | **escena, golpes, otros, poderes, powers, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startSkate … (+12) |
| `infernoBounced` | 1434 | 11 | **2v2, bot, golpes, otros, powers, red** | applyAllyShot, allyImpact, fireImpact, playerImpact, checkBackWall, handleBounce … (+5) |
| `serveClock` | 1457 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1238 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `rivalChargeT` | 1495 | 19 | **bot, duelo, escena, powers, red** | create, duelStart, duelChargeFx, duelEnd, botChargeTick, stageRival … (+3) |
| `infernoEl` | 1306 | 9 | **2v2, bot, escena, powers, red** | applyAllyShot, create, applyBotShot, net2ApplyHit, netApplyHit, ApocalipsisCtl.tickApocalipsis … (+3) |
| `bot` | 284 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `duelDefend` | 1132 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1240 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1067 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1440 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1527 | 8 | **golpes, otros, powers, red** | recordHit, checkBackWall, handleBounce, playerHit, net2ApplyHit, netApplyHit … (+1) |
| `ai` | 289 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 287 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1585 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 15282 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1126 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `remateRescue` | 1212 | 5 | **golpes, otros, powers, saque** | placeForServe, remateRescueStart, stunRescueStart, RacketLostCtl.recoverRacket |
| `remateWhiffed` | 1191 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1298 | 5 | **escena, golpes, otros, powers** | create, checkBackWall, playerHit, stageRender, UltiCtl.ultiStart |
| `botHitsPoint` | 9502 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 542 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `autoPlay` | 2870 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 1147 | 9 | **duelo, escena, powers** | create, duelIntroEnd, tickDuel, duelEnd, stageCine, stageTime … (+3) |
| `botRemateRoll` | 1208 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `netDeferred` | 1151 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `netRemoteCine` | 1111 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `serveLet` | 1453 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1455 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 15284 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 575 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 322 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `smashArmed` | 1155 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1695 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1587 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1272 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 10319 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 9297 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1136 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1149 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 9299 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1081 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netSnap` | 1077 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1465 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1467 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `botDefTry` | 406 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1448 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1601 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1871 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `netPlaced` | 1074 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1193 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2982 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 548 | 3 | **bot, powers, puntos** | startPoint, botHit, UltiCtl.botUlti |
| `skinSwapping` | 1835 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1065 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 384 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netLastMsgAt` | 15147 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1094 | 7 | powers, red | netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 12664 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 566 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `net2MateArmed` | 6475 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 6471 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1320 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1519 | 5 | otros, powers | playerImpact, renderActors, stunRescueStart, SkyCtl.skyLaunch |
| `shotsThisPoint` | 382 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `superArmed` | 1224 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 565 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 536 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `autoServeT` | 2880 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1325 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1475 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1476 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1589 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1714 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1727 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1098 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1069 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 16813 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 15149 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1582 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1464 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 6982 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `wdAt` | 14806 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `botDiveTo` | 3718 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1449 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1473 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1715 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 12728 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1712 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5560 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 321 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 1125 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1140 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 9272 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `lastDirAt` | 343 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `lessonAim` | 339 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1839 | 3 | escena, otros | likeData, init |
| `lungeAt` | 10436 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1105 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1071 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1107 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1079 | 3 | escena, red | create, netBotTick, netAnchor |
| `rallyElapsed` | 1463 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1202 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1719 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1503 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2983 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3649 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 12726 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1438 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1442 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 848 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2919 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 380 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 476 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1218 | 2 | bot, escena | init, botHit |
| `botMissAt` | 9503 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 278 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1216 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1210 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 12624 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1447 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1703 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 14622 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1139 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1867 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1868 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1869 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 12929 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1221 | 2 | escena, golpes | recordHit, create |
| `lessonAsked` | 337 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 335 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1091 | 2 | escena, red | create, netSendState |
| `netPingAt` | 15226 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1075 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1085 | 2 | escena, red | create, netResume |
| `netRtt` | 15225 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1083 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1488 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1462 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1720 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 16777 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 16749 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 479 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 480 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2981 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1494 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1576 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 277 | 2 | escena, saque | init, setServeUi |
| `smashFlightEl` | 1317 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1574 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1389 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 332 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 12567 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 273 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 12674 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1242 | 4 | golpes | playerHit |
| `rallyStillT` | 12973 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1507 | 3 | escena | preload, init, create |
| `autoContactT` | 2884 | 3 | otros | autoMoveVector |
| `birdPerch` | 3470 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 12245 | 3 | bot | botChargeTick |
| `botChargeStill` | 12244 | 3 | bot | botChargeTick |
| `botDashFx` | 1102 | 3 | escena | stageRival |
| `botDefTrace` | 10249 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1292 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1501 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1730 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1723 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 3997 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1721 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 276 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 272 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 12930 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 1159 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1236 | 3 | escena | create, stageCamera |
| `netBotDash` | 1100 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 12975 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1200 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 554 | 3 | escena | preload |
| `rivalSpriteOn` | 1480 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2882 | 3 | saque | tickServeClock |
| `serveDirect` | 1234 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `allyKit` | 555 | 2 | escena | preload |
| `allyName` | 481 | 2 | escena | init |
| `apocBallWatch` | 2529 | 2 | escena | stageRender |
| `autoChargeWant` | 2885 | 2 | otros | autoTick |
| `ballHidden` | 2527 | 2 | escena | create, stageBall |
| `ballPulseAt` | 12905 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 12243 | 2 | bot | botChargeTick |
| `botHoldBall` | 5596 | 2 | bot | botDefHeld |
| `botPoseHeld` | 267 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 12730 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1204 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1479 | 2 | golpes | toggleCharge, renderCharge |
| `comboFullAt` | 1729 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1697 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1717 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1716 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1603 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1725 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1290 | 2 | escena | create, stageBall |
| `diagPausedLogged` | 15288 | 2 | escena | stagePause |
| `duelFrozen` | 1134 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelZoomAmt` | 1142 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2511 | 2 | otros | entranceWalk |
| `epicPoint` | 1131 | 2 | golpes | recordHit, playerHit |
| `flu` | 15279 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 271 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 275 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 268 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 269 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1160 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1243 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5563 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 15072 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 15193 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 16811 | 2 | red | netRemoteRemate |
| `netRemateOn` | 16714 | 2 | red | netRemoteRemate |
| `netRemateRing` | 16801 | 2 | red | netRemoteRemate |
| `netRemateT` | 16802 | 2 | red | netBotTick, netRemoteRemate |
| `pickupHoldSent` | 5639 | 2 | otros | pickupBallHold |
| `prepBallHoldUntil` | 5565 | 2 | otros | startWings |
| `rallyZeroLogged` | 14802 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1185 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1195 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1187 | 2 | golpes | remateHit |
| `ringGold` | 1477 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 482 | 2 | escena | init |
| `rivalCueKey` | 3752 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1430 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5754 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1286 | 2 | escena | create, stageSend |
| `simRealAt` | 1288 | 2 | escena | create, stageSend |
| `smashImpactBounced` | 1318 | 2 | golpes | setSmashFlight, bounceFx |
| `wdKey` | 14805 | 2 | poderes | ballWatchdog |
| `allyBrain` | 546 | 1 | escena | create |
| `allyDefKey` | 568 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 519 | 1 | puntos | startPoint |
| `ambientClock` | 12645 | 1 | escena | create |
| `ambienteFrame` | 1506 | 1 | otros | drawCourt |
| `ambienteKey` | 1504 | 1 | otros | drawCourt |
| `aura` | 1471 | 1 | escena | create |
| `autoAbilFor` | 2887 | 1 | otros | autoTick |
| `autoAimAt` | 2878 | 1 | otros | autoTick |
| `autoBtn` | 2871 | 1 | escena | create |
| `autoGap` | 2879 | 1 | otros | autoMoveVector |
| `backWall` | 1282 | 1 | otros | drawCourt |
| `ball` | 285 | 1 | escena | create |
| `ballPulse` | 12904 | 1 | otros | tickBallPulse |
| `baseScrollX` | 340 | 1 | ui | layout |
| `board` | 1734 | 1 | ui | createHud |
| `botAura` | 1153 | 1 | escena | create |
| `botChargeKey` | 12242 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3783 | 1 | combo | botComboContact |
| `botDefLogHead` | 10250 | 1 | bot | botDefLog |
| `botEmotes` | 1330 | 1 | escena | preload |
| `botHoldUntil` | 5595 | 1 | bot | botDefHeld |
| `botProd` | 1214 | 1 | escena | init |
| `botRank` | 1837 | 1 | escena | init |
| `botRollKey` | 11693 | 1 | bot | botSmashRoll |
| `botRollWant` | 11694 | 1 | bot | botSmashRoll |
| `botServeY` | 1450 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 10346 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1293 | 1 | golpes | updateCharge |
| `chargeAura` | 1484 | 1 | escena | create |
| `chargeKind` | 1497 | 1 | escena | create |
| `chargeMeter` | 1483 | 1 | escena | create |
| `chargeRing` | 1481 | 1 | escena | create |
| `chargeSparks` | 1485 | 1 | escena | create |
| `chargeSprite` | 1498 | 1 | escena | create |
| `cine` | 1300 | 1 | escena | create |
| `coach` | 326 | 1 | escena | create |
| `colorStyle` | 14581 | 1 | escena | create |
| `comboActivatedAt` | 1591 | 1 | combo | comboActivate |
| `comboGestureHand` | 1718 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1699 | 1 | combo | tickComboPause |
| `comboHud` | 1580 | 1 | ui | createHud |
| `comboNoFigure` | 1701 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1704 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1732 | 1 | ui | layout |
| `dashBtn` | 292 | 1 | escena | create |
| `dashFx` | 1273 | 1 | escena | create |
| `defHoldUntil` | 5561 | 1 | poderes | activateDash |
| `diag` | 15277 | 1 | red | netSetup |
| `diagDef` | 15286 | 1 | red | netRemoteDefensive |
| `dizzy` | 1508 | 1 | escena | create |
| `dizzyP` | 1510 | 1 | escena | create |
| `doubles` | 475 | 1 | escena | init |
| `dropZeroFx` | 1230 | 1 | escena | create |
| `duelAimPin` | 7784 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1145 | 1 | duelo | duelStart |
| `duelTestBtn` | 2875 | 1 | escena | create |
| `duo` | 484 | 1 | escena | init |
| `elementFx` | 1228 | 1 | escena | create |
| `emotes` | 318 | 1 | escena | create |
| `energyCine` | 1368 | 1 | escena | create |
| `energyImpact` | 1385 | 1 | escena | create |
| `evMap` | 1866 | 1 | escena | init |
| `fire` | 1304 | 1 | escena | create |
| `fluStarved` | 15281 | 1 | red | netBotTick |
| `ghosts` | 1303 | 1 | escena | create |
| `guide` | 237 | 1 | escena | init |
| `hitDbg` | 478 | 1 | escena | create |
| `hud` | 1579 | 1 | ui | createHud |
| `inferno` | 1302 | 1 | escena | create |
| `initData` | 1834 | 1 | escena | init |
| `intro2v2` | 2513 | 1 | escena | init |
| `joy` | 291 | 1 | escena | create |
| `keys` | 347 | 1 | escena | create |
| `lesson` | 334 | 1 | escena | init |
| `likeQueue` | 1840 | 1 | escena | init |
| `liveLock` | 1396 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1399 | 1 | otros | liveAbilityTick |
| `lob` | 1157 | 1 | escena | create |
| `lobMarker` | 1222 | 1 | escena | create |
| `lobVignette` | 1297 | 1 | escena | create |
| `missions` | 574 | 1 | escena | create |
| `net` | 1063 | 1 | escena | init |
| `net2BotSend` | 540 | 1 | escena | create |
| `net2HostHitAt` | 544 | 1 | red | netFlushHit |
| `net2MateEl` | 6476 | 1 | red | net2ApplyAction |
| `net2Rem` | 538 | 1 | escena | create |
| `net2ServeCache` | 521 | 1 | red | net2ServerIsHost |
| `netPrev` | 1092 | 1 | red | netSendState |
| `netRemateCz` | 16809 | 1 | red | netRemoteRemate |
| `netRemateDur` | 16803 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1206 | 1 | red | netRemoteRemate |
| `netStateAt` | 1072 | 1 | red | netSendState |
| `netTestOn` | 1144 | 1 | saque | placeForServe |
| `netView` | 1322 | 1 | otros | drawCourt |
| `passiveAgility` | 360 | 1 | escena | create |
| `passivePrecision` | 361 | 1 | escena | create |
| `passiveResistOn` | 367 | 1 | escena | create |
| `passiveSpin` | 365 | 1 | escena | create |
| `passiveStrength` | 363 | 1 | escena | create |
| `pets` | 283 | 1 | escena | create |
| `player` | 281 | 1 | escena | create |
| `pointStats` | 1220 | 1 | escena | create |
| `rallyCountdown` | 1461 | 1 | escena | create |
| `rallyZeroAt` | 14804 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1492 | 1 | escena | create |
| `rivalChargeKind` | 1499 | 1 | escena | create |
| `rivalChargeSprite` | 1500 | 1 | escena | create |
| `rivalComboBtn` | 2979 | 1 | escena | create |
| `rivalCover` | 651 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 280 | 1 | escena | init |
| `rivalPick` | 486 | 1 | escena | init |
| `rivalRing` | 1493 | 1 | escena | create |
| `rivalSparks` | 1490 | 1 | escena | create |
| `score` | 290 | 1 | escena | create |
| `serveAI` | 1445 | 1 | escena | create |
| `serveAim` | 1470 | 1 | escena | create |
| `serveBox` | 1441 | 1 | saque | computeServeBox |
| `serveClockText` | 1458 | 1 | escena | create |
| `serveCountdown` | 1460 | 1 | escena | create |
| `serveCtl` | 1444 | 1 | escena | create |
| `serveNormalBtn` | 1468 | 1 | escena | create |
| `server` | 350 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1469 | 1 | escena | create |
| `serveTag` | 1232 | 1 | escena | create |
| `serveZone` | 1452 | 1 | puntos | startPoint |
| `sideScoreMarker` | 319 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 320 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3060 | 1 | escena | create |
| `skyMeBtn` | 2873 | 1 | escena | create |
| `slowMo` | 1189 | 1 | poderes | setSlowMo |
| `smashBtn` | 293 | 1 | escena | create |
| `smashDim` | 14381 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1315 | 1 | escena | create |
| `smashGlow` | 6473 | 1 | escena | create |
| `smoke` | 1226 | 1 | escena | create |
| `spectatorsCheer` | 9507 | 1 | otros | drawCourt |
| `stunFog` | 2874 | 1 | escena | create |
| `stunLockOn` | 1391 | 1 | escena | stagePlayer |
| `surrenderBtn` | 294 | 1 | escena | create |
| `testBtn` | 2872 | 1 | escena | create |
| `timingRing` | 1487 | 1 | escena | create |
| `tornado` | 1387 | 1 | escena | create |
| `tossFromDy` | 1432 | 1 | saque | beginToss |
| `tut` | 13067 | 1 | escena | init |
| `tutMissions` | 328 | 1 | escena | init |
| `tutMissionsRequired` | 330 | 1 | escena | init |
| `tutorial` | 324 | 1 | escena | init |
| `tutorialBetMissAt` | 9504 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1398 | 1 | otros | liveAbilityTick |
| `vertDir` | 345 | 1 | escena | stagePlayer |
| `vertSince` | 346 | 1 | escena | stagePlayer |
| `wallFx` | 1283 | 1 | escena | create |
| `windSphere` | 1400 | 1 | escena | create |
| `zone` | 352 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `comboNameAt`, `starGlows`, `defFailAt`, `defFailText`, `iceTrails`, `tutDirector`, `zoneCtl`, `racketCtl`, `slowCtl`, `meteorCtl`, `defDimCtl`, `samuraiCtl`, `hurricaneCtl`, `dogCtl`, `skyCtl`, `powerLift`, `apocCtl`, `legendCtl`, `infernoCtl`, `ultiCtl`, `ui`, `frameData`, `diag2`, `netDiag`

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
