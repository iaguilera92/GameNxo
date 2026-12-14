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

Medido: 2026-12-14 · campos: **431** · con 3+ temas (puntos calientes): **59** · sin escrituras (solo se leen o se inicializan): 36

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1152 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, powers, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 347 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1434 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1107 | 14 | **bot, duelo, escena, golpes, otros, powers, red, saque** | create, fireImpact, playerImpact, duelAutoHit, duelLaunchLob, executeServe … (+7) |
| `infernoFlight` | 1337 | 18 | **2v2, bot, escena, otros, poderes, powers, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, fireImpact … (+11) |
| `dashHit` | 1243 | 25 | **escena, golpes, otros, poderes, powers, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startSkate … (+12) |
| `infernoBounced` | 1432 | 11 | **2v2, bot, golpes, otros, powers, red** | applyAllyShot, allyImpact, fireImpact, playerImpact, checkBackWall, handleBounce … (+5) |
| `serveClock` | 1455 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1236 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `rivalChargeT` | 1493 | 19 | **bot, duelo, escena, powers, red** | create, duelStart, duelChargeFx, duelEnd, botChargeTick, stageRival … (+3) |
| `infernoEl` | 1304 | 9 | **2v2, bot, escena, powers, red** | applyAllyShot, create, applyBotShot, net2ApplyHit, netApplyHit, ApocalipsisCtl.tickApocalipsis … (+3) |
| `bot` | 282 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `duelDefend` | 1130 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1238 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1065 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1438 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1525 | 8 | **golpes, otros, powers, red** | recordHit, checkBackWall, handleBounce, playerHit, net2ApplyHit, netApplyHit … (+1) |
| `ai` | 287 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 285 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1583 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 15252 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1124 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `remateRescue` | 1210 | 5 | **golpes, otros, powers, saque** | placeForServe, remateRescueStart, stunRescueStart, RacketLostCtl.recoverRacket |
| `remateWhiffed` | 1189 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1296 | 5 | **escena, golpes, otros, powers** | create, checkBackWall, playerHit, stageRender, UltiCtl.ultiStart |
| `botHitsPoint` | 9489 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 540 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `autoPlay` | 2867 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 1145 | 9 | **duelo, escena, powers** | create, duelIntroEnd, tickDuel, duelEnd, stageCine, stageTime … (+3) |
| `botRemateRoll` | 1206 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `netDeferred` | 1149 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `netRemoteCine` | 1109 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `serveLet` | 1451 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1453 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 15254 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 573 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 320 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `smashArmed` | 1153 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1693 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1585 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1270 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 10301 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 9286 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1134 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1147 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 9288 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1079 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netSnap` | 1075 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1463 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1465 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `botDefTry` | 404 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1446 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1599 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1870 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `netPlaced` | 1072 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1191 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2979 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 546 | 3 | **bot, powers, puntos** | startPoint, botHit, UltiCtl.botUlti |
| `skinSwapping` | 1834 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1063 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 382 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netLastMsgAt` | 15117 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1092 | 7 | powers, red | netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 12645 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 564 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `net2MateArmed` | 6464 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 6460 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1318 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1517 | 5 | otros, powers | playerImpact, renderActors, stunRescueStart, SkyCtl.skyLaunch |
| `shotsThisPoint` | 380 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `superArmed` | 1222 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 563 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 534 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `autoServeT` | 2877 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1323 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1473 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1474 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1587 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1712 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1725 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1096 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1067 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 16783 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 15119 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1580 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1462 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 6971 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `wdAt` | 14776 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `botDiveTo` | 3714 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1447 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1471 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1713 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 12709 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1710 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5553 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 319 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 1123 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1138 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 9261 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `lastDirAt` | 341 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `lessonAim` | 337 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1838 | 3 | escena, otros | likeData, init |
| `lungeAt` | 10418 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1103 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1069 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1105 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1077 | 3 | escena, red | create, netBotTick, netAnchor |
| `rallyElapsed` | 1461 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1200 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1717 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1501 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2980 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3645 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 12707 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1436 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1440 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 846 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2916 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 378 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 474 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1216 | 2 | bot, escena | init, botHit |
| `botMissAt` | 9490 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 276 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1214 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1208 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 12605 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1445 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1701 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 14592 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1137 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1866 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1867 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1868 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 12910 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1219 | 2 | escena, golpes | recordHit, create |
| `lessonAsked` | 335 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 333 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1089 | 2 | escena, red | create, netSendState |
| `netPingAt` | 15196 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1073 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1083 | 2 | escena, red | create, netResume |
| `netRtt` | 15195 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1081 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1486 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1460 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1718 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 16747 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 16719 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 477 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 478 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2978 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1492 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1574 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 275 | 2 | escena, saque | init, setServeUi |
| `smashFlightEl` | 1315 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1572 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1387 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 330 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 12548 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 271 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 12655 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1240 | 4 | golpes | playerHit |
| `rallyStillT` | 12954 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1505 | 3 | escena | preload, init, create |
| `autoContactT` | 2881 | 3 | otros | autoMoveVector |
| `birdPerch` | 3466 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 12226 | 3 | bot | botChargeTick |
| `botChargeStill` | 12225 | 3 | bot | botChargeTick |
| `botDashFx` | 1100 | 3 | escena | stageRival |
| `botDefTrace` | 10231 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1290 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1499 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1728 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1721 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 3990 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1719 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 274 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 270 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 12911 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 1157 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1234 | 3 | escena | create, stageCamera |
| `netBotDash` | 1098 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 12956 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1198 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 552 | 3 | escena | preload |
| `rivalSpriteOn` | 1478 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2879 | 3 | saque | tickServeClock |
| `serveDirect` | 1232 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `allyKit` | 553 | 2 | escena | preload |
| `allyName` | 479 | 2 | escena | init |
| `autoChargeWant` | 2882 | 2 | otros | autoTick |
| `ballHidden` | 2526 | 2 | escena | create, stageBall |
| `ballPulseAt` | 12886 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 12224 | 2 | bot | botChargeTick |
| `botHoldBall` | 5585 | 2 | bot | botDefHeld |
| `botPoseHeld` | 265 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 12711 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1202 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1477 | 2 | golpes | toggleCharge, renderCharge |
| `comboFullAt` | 1727 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1695 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1715 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1714 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1601 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1723 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1288 | 2 | escena | create, stageBall |
| `diagPausedLogged` | 15258 | 2 | escena | stagePause |
| `duelFrozen` | 1132 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelZoomAmt` | 1140 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2510 | 2 | otros | entranceWalk |
| `epicPoint` | 1129 | 2 | golpes | recordHit, playerHit |
| `flu` | 15249 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 269 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 273 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 266 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 267 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1158 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1241 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5556 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 15042 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 15163 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 16781 | 2 | red | netRemoteRemate |
| `netRemateOn` | 16684 | 2 | red | netRemoteRemate |
| `netRemateRing` | 16771 | 2 | red | netRemoteRemate |
| `netRemateT` | 16772 | 2 | red | netBotTick, netRemoteRemate |
| `pickupHoldSent` | 5628 | 2 | otros | pickupBallHold |
| `prepBallHoldUntil` | 5558 | 2 | otros | startWings |
| `rallyZeroLogged` | 14772 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1183 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1193 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1185 | 2 | golpes | remateHit |
| `ringGold` | 1475 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 480 | 2 | escena | init |
| `rivalCueKey` | 3748 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1428 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5743 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1284 | 2 | escena | create, stageSend |
| `simRealAt` | 1286 | 2 | escena | create, stageSend |
| `smashImpactBounced` | 1316 | 2 | golpes | setSmashFlight, bounceFx |
| `wdKey` | 14775 | 2 | poderes | ballWatchdog |
| `allyBrain` | 544 | 1 | escena | create |
| `allyDefKey` | 566 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 517 | 1 | puntos | startPoint |
| `ambientClock` | 12626 | 1 | escena | create |
| `ambienteFrame` | 1504 | 1 | otros | drawCourt |
| `ambienteKey` | 1502 | 1 | otros | drawCourt |
| `aura` | 1469 | 1 | escena | create |
| `autoAbilFor` | 2884 | 1 | otros | autoTick |
| `autoAimAt` | 2875 | 1 | otros | autoTick |
| `autoBtn` | 2868 | 1 | escena | create |
| `autoGap` | 2876 | 1 | otros | autoMoveVector |
| `backWall` | 1280 | 1 | otros | drawCourt |
| `ball` | 283 | 1 | escena | create |
| `ballPulse` | 12885 | 1 | otros | tickBallPulse |
| `baseScrollX` | 338 | 1 | ui | layout |
| `board` | 1732 | 1 | ui | createHud |
| `botAura` | 1151 | 1 | escena | create |
| `botChargeKey` | 12223 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3779 | 1 | combo | botComboContact |
| `botDefLogHead` | 10232 | 1 | bot | botDefLog |
| `botEmotes` | 1328 | 1 | escena | preload |
| `botHoldUntil` | 5584 | 1 | bot | botDefHeld |
| `botProd` | 1212 | 1 | escena | init |
| `botRank` | 1836 | 1 | escena | init |
| `botRollKey` | 11675 | 1 | bot | botSmashRoll |
| `botRollWant` | 11676 | 1 | bot | botSmashRoll |
| `botServeY` | 1448 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 10328 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1291 | 1 | golpes | updateCharge |
| `chargeAura` | 1482 | 1 | escena | create |
| `chargeKind` | 1495 | 1 | escena | create |
| `chargeMeter` | 1481 | 1 | escena | create |
| `chargeRing` | 1479 | 1 | escena | create |
| `chargeSparks` | 1483 | 1 | escena | create |
| `chargeSprite` | 1496 | 1 | escena | create |
| `cine` | 1298 | 1 | escena | create |
| `coach` | 324 | 1 | escena | create |
| `colorStyle` | 14551 | 1 | escena | create |
| `comboActivatedAt` | 1589 | 1 | combo | comboActivate |
| `comboGestureHand` | 1716 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1697 | 1 | combo | tickComboPause |
| `comboHud` | 1578 | 1 | ui | createHud |
| `comboNoFigure` | 1699 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1702 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1730 | 1 | ui | layout |
| `dashBtn` | 290 | 1 | escena | create |
| `dashFx` | 1271 | 1 | escena | create |
| `defHoldUntil` | 5554 | 1 | poderes | activateDash |
| `diag` | 15247 | 1 | red | netSetup |
| `diagDef` | 15256 | 1 | red | netRemoteDefensive |
| `dizzy` | 1506 | 1 | escena | create |
| `dizzyP` | 1508 | 1 | escena | create |
| `doubles` | 473 | 1 | escena | init |
| `dropZeroFx` | 1228 | 1 | escena | create |
| `duelAimPin` | 7773 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1143 | 1 | duelo | duelStart |
| `duelTestBtn` | 2872 | 1 | escena | create |
| `duo` | 482 | 1 | escena | init |
| `elementFx` | 1226 | 1 | escena | create |
| `emotes` | 316 | 1 | escena | create |
| `energyCine` | 1366 | 1 | escena | create |
| `energyImpact` | 1383 | 1 | escena | create |
| `evMap` | 1865 | 1 | escena | init |
| `fire` | 1302 | 1 | escena | create |
| `fluStarved` | 15251 | 1 | red | netBotTick |
| `ghosts` | 1301 | 1 | escena | create |
| `guide` | 235 | 1 | escena | init |
| `hitDbg` | 476 | 1 | escena | create |
| `hud` | 1577 | 1 | ui | createHud |
| `inferno` | 1300 | 1 | escena | create |
| `initData` | 1833 | 1 | escena | init |
| `intro2v2` | 2512 | 1 | escena | init |
| `joy` | 289 | 1 | escena | create |
| `keys` | 345 | 1 | escena | create |
| `lesson` | 332 | 1 | escena | init |
| `likeQueue` | 1839 | 1 | escena | init |
| `liveLock` | 1394 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1397 | 1 | otros | liveAbilityTick |
| `lob` | 1155 | 1 | escena | create |
| `lobMarker` | 1220 | 1 | escena | create |
| `lobVignette` | 1295 | 1 | escena | create |
| `missions` | 572 | 1 | escena | create |
| `net` | 1061 | 1 | escena | init |
| `net2BotSend` | 538 | 1 | escena | create |
| `net2HostHitAt` | 542 | 1 | red | netFlushHit |
| `net2MateEl` | 6465 | 1 | red | net2ApplyAction |
| `net2Rem` | 536 | 1 | escena | create |
| `net2ServeCache` | 519 | 1 | red | net2ServerIsHost |
| `netPrev` | 1090 | 1 | red | netSendState |
| `netRemateCz` | 16779 | 1 | red | netRemoteRemate |
| `netRemateDur` | 16773 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1204 | 1 | red | netRemoteRemate |
| `netStateAt` | 1070 | 1 | red | netSendState |
| `netTestOn` | 1142 | 1 | saque | placeForServe |
| `netView` | 1320 | 1 | otros | drawCourt |
| `passiveAgility` | 358 | 1 | escena | create |
| `passivePrecision` | 359 | 1 | escena | create |
| `passiveResistOn` | 365 | 1 | escena | create |
| `passiveSpin` | 363 | 1 | escena | create |
| `passiveStrength` | 361 | 1 | escena | create |
| `pets` | 281 | 1 | escena | create |
| `player` | 279 | 1 | escena | create |
| `pointStats` | 1218 | 1 | escena | create |
| `rallyCountdown` | 1459 | 1 | escena | create |
| `rallyZeroAt` | 14774 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1490 | 1 | escena | create |
| `rivalChargeKind` | 1497 | 1 | escena | create |
| `rivalChargeSprite` | 1498 | 1 | escena | create |
| `rivalComboBtn` | 2976 | 1 | escena | create |
| `rivalCover` | 649 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 278 | 1 | escena | init |
| `rivalPick` | 484 | 1 | escena | init |
| `rivalRing` | 1491 | 1 | escena | create |
| `rivalSparks` | 1488 | 1 | escena | create |
| `score` | 288 | 1 | escena | create |
| `serveAI` | 1443 | 1 | escena | create |
| `serveAim` | 1468 | 1 | escena | create |
| `serveBox` | 1439 | 1 | saque | computeServeBox |
| `serveClockText` | 1456 | 1 | escena | create |
| `serveCountdown` | 1458 | 1 | escena | create |
| `serveCtl` | 1442 | 1 | escena | create |
| `serveNormalBtn` | 1466 | 1 | escena | create |
| `server` | 348 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1467 | 1 | escena | create |
| `serveTag` | 1230 | 1 | escena | create |
| `serveZone` | 1450 | 1 | puntos | startPoint |
| `sideScoreMarker` | 317 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 318 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3057 | 1 | escena | create |
| `skyMeBtn` | 2870 | 1 | escena | create |
| `slowMo` | 1187 | 1 | poderes | setSlowMo |
| `smashBtn` | 291 | 1 | escena | create |
| `smashDim` | 14351 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1313 | 1 | escena | create |
| `smashGlow` | 6462 | 1 | escena | create |
| `smoke` | 1224 | 1 | escena | create |
| `spectatorsCheer` | 9494 | 1 | otros | drawCourt |
| `stunFog` | 2871 | 1 | escena | create |
| `stunLockOn` | 1389 | 1 | escena | stagePlayer |
| `surrenderBtn` | 292 | 1 | escena | create |
| `testBtn` | 2869 | 1 | escena | create |
| `timingRing` | 1485 | 1 | escena | create |
| `tornado` | 1385 | 1 | escena | create |
| `tossFromDy` | 1430 | 1 | saque | beginToss |
| `tut` | 13048 | 1 | escena | init |
| `tutMissions` | 326 | 1 | escena | init |
| `tutMissionsRequired` | 328 | 1 | escena | init |
| `tutorial` | 322 | 1 | escena | init |
| `tutorialBetMissAt` | 9491 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1396 | 1 | otros | liveAbilityTick |
| `vertDir` | 343 | 1 | escena | stagePlayer |
| `vertSince` | 344 | 1 | escena | stagePlayer |
| `wallFx` | 1281 | 1 | escena | create |
| `windSphere` | 1398 | 1 | escena | create |
| `zone` | 350 | 1 | escena | create |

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
