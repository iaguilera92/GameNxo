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

Medido: 2026-12-15 · campos: **433** · con 3+ temas (puntos calientes): **59** · sin escrituras (solo se leen o se inicializan): 36

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1155 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, powers, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 350 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1437 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1110 | 14 | **bot, duelo, escena, golpes, otros, powers, red, saque** | create, fireImpact, playerImpact, duelAutoHit, duelLaunchLob, executeServe … (+7) |
| `infernoFlight` | 1340 | 18 | **2v2, bot, escena, otros, poderes, powers, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, fireImpact … (+11) |
| `dashHit` | 1246 | 25 | **escena, golpes, otros, poderes, powers, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startSkate … (+12) |
| `infernoBounced` | 1435 | 11 | **2v2, bot, golpes, otros, powers, red** | applyAllyShot, allyImpact, fireImpact, playerImpact, checkBackWall, handleBounce … (+5) |
| `serveClock` | 1458 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1239 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `rivalChargeT` | 1496 | 19 | **bot, duelo, escena, powers, red** | create, duelStart, duelChargeFx, duelEnd, botChargeTick, stageRival … (+3) |
| `infernoEl` | 1307 | 9 | **2v2, bot, escena, powers, red** | applyAllyShot, create, applyBotShot, net2ApplyHit, netApplyHit, ApocalipsisCtl.tickApocalipsis … (+3) |
| `bot` | 285 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `duelDefend` | 1133 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1241 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1068 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1441 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1528 | 8 | **golpes, otros, powers, red** | recordHit, checkBackWall, handleBounce, playerHit, net2ApplyHit, netApplyHit … (+1) |
| `ai` | 290 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 288 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1586 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 15301 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1127 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `remateRescue` | 1213 | 5 | **golpes, otros, powers, saque** | placeForServe, remateRescueStart, stunRescueStart, RacketLostCtl.recoverRacket |
| `remateWhiffed` | 1192 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1299 | 5 | **escena, golpes, otros, powers** | create, checkBackWall, playerHit, stageRender, UltiCtl.ultiStart |
| `botHitsPoint` | 9505 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 543 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `autoPlay` | 2871 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 1148 | 9 | **duelo, escena, powers** | create, duelIntroEnd, tickDuel, duelEnd, stageCine, stageTime … (+3) |
| `botRemateRoll` | 1209 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `netDeferred` | 1152 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `netRemoteCine` | 1112 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `serveLet` | 1454 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1456 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 15303 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 576 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 323 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `smashArmed` | 1156 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1696 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1588 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1273 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 10323 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 9300 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1137 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1150 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 9302 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1082 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netSnap` | 1078 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1466 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1468 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `botDefTry` | 407 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1449 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1602 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1872 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `netPlaced` | 1075 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1194 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2983 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 549 | 3 | **bot, powers, puntos** | startPoint, botHit, UltiCtl.botUlti |
| `skinSwapping` | 1836 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1066 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 385 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netLastMsgAt` | 15166 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1095 | 7 | powers, red | netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 12683 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 567 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `net2MateArmed` | 6477 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 6473 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1321 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1520 | 5 | otros, powers | playerImpact, renderActors, stunRescueStart, SkyCtl.skyLaunch |
| `shotsThisPoint` | 383 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `superArmed` | 1225 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 566 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 537 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `autoServeT` | 2881 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1326 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1476 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1477 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1590 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1715 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1728 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1099 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1070 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 16832 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 15168 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1583 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1465 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 6984 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `wdAt` | 14825 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `botDiveTo` | 3720 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1450 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1474 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1716 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 12747 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1713 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5562 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 322 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 1126 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1141 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 9275 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `lastDirAt` | 344 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `lessonAim` | 340 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1840 | 3 | escena, otros | likeData, init |
| `lungeAt` | 10450 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1106 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1072 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1108 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1080 | 3 | escena, red | create, netBotTick, netAnchor |
| `rallyElapsed` | 1464 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1203 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1720 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1504 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2984 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3651 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 12745 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1439 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1443 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 849 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2920 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 381 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 477 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1219 | 2 | bot, escena | init, botHit |
| `botMissAt` | 9506 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 279 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1217 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1211 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 12643 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1448 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1704 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 14641 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1140 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1868 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1869 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1870 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 12948 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1222 | 2 | escena, golpes | recordHit, create |
| `lessonAsked` | 338 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 336 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1092 | 2 | escena, red | create, netSendState |
| `netPingAt` | 15245 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1076 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1086 | 2 | escena, red | create, netResume |
| `netRtt` | 15244 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1084 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1489 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1463 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1721 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 16796 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 16768 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 480 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 481 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2982 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1495 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1577 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 278 | 2 | escena, saque | init, setServeUi |
| `smashFlightEl` | 1318 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1575 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1390 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 333 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 12586 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 274 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 12693 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1243 | 4 | golpes | playerHit |
| `rallyStillT` | 12992 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1508 | 3 | escena | preload, init, create |
| `autoContactT` | 2885 | 3 | otros | autoMoveVector |
| `birdPerch` | 3472 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 12262 | 3 | bot | botChargeTick |
| `botChargeStill` | 12261 | 3 | bot | botChargeTick |
| `botDashFx` | 1103 | 3 | escena | stageRival |
| `botDefTrace` | 10253 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1293 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1502 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1731 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1724 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 3999 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1722 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 277 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 273 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 12949 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 1160 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1237 | 3 | escena | create, stageCamera |
| `netBotDash` | 1101 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 12994 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1201 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 555 | 3 | escena | preload |
| `rivalSpriteOn` | 1481 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2883 | 3 | saque | tickServeClock |
| `serveDirect` | 1235 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `allyKit` | 556 | 2 | escena | preload |
| `allyName` | 482 | 2 | escena | init |
| `apocBallWatch` | 2530 | 2 | escena | stageRender |
| `autoChargeWant` | 2886 | 2 | otros | autoTick |
| `ballHidden` | 2528 | 2 | escena | create, stageBall |
| `ballPulseAt` | 12924 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 12260 | 2 | bot | botChargeTick |
| `botHoldBall` | 5598 | 2 | bot | botDefHeld |
| `botPoseHeld` | 268 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 12749 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1205 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1480 | 2 | golpes | toggleCharge, renderCharge |
| `comboFullAt` | 1730 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1698 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1718 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1717 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1604 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1726 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1291 | 2 | escena | create, stageBall |
| `diagPausedLogged` | 15307 | 2 | escena | stagePause |
| `duelFrozen` | 1135 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelZoomAmt` | 1143 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2512 | 2 | otros | entranceWalk |
| `epicPoint` | 1132 | 2 | golpes | recordHit, playerHit |
| `flu` | 15298 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 272 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 276 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 269 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 270 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1161 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1244 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5565 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 15091 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 15212 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 16830 | 2 | red | netRemoteRemate |
| `netRemateOn` | 16733 | 2 | red | netRemoteRemate |
| `netRemateRing` | 16820 | 2 | red | netRemoteRemate |
| `netRemateT` | 16821 | 2 | red | netBotTick, netRemoteRemate |
| `pickupHoldSent` | 5641 | 2 | otros | pickupBallHold |
| `prepBallHoldUntil` | 5567 | 2 | otros | startWings |
| `rallyZeroLogged` | 14821 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1186 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1196 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1188 | 2 | golpes | remateHit |
| `ringGold` | 1478 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 483 | 2 | escena | init |
| `rivalCueKey` | 3754 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1431 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5756 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1287 | 2 | escena | create, stageSend |
| `simRealAt` | 1289 | 2 | escena | create, stageSend |
| `smashImpactBounced` | 1319 | 2 | golpes | setSmashFlight, bounceFx |
| `wdKey` | 14824 | 2 | poderes | ballWatchdog |
| `allyBrain` | 547 | 1 | escena | create |
| `allyDefKey` | 569 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 520 | 1 | puntos | startPoint |
| `ambientClock` | 12664 | 1 | escena | create |
| `ambienteFrame` | 1507 | 1 | otros | drawCourt |
| `ambienteKey` | 1505 | 1 | otros | drawCourt |
| `aura` | 1472 | 1 | escena | create |
| `autoAbilFor` | 2888 | 1 | otros | autoTick |
| `autoAimAt` | 2879 | 1 | otros | autoTick |
| `autoBtn` | 2872 | 1 | escena | create |
| `autoGap` | 2880 | 1 | otros | autoMoveVector |
| `backWall` | 1283 | 1 | otros | drawCourt |
| `ball` | 286 | 1 | escena | create |
| `ballPulse` | 12923 | 1 | otros | tickBallPulse |
| `baseScrollX` | 341 | 1 | ui | layout |
| `board` | 1735 | 1 | ui | createHud |
| `botAura` | 1154 | 1 | escena | create |
| `botChargeKey` | 12259 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3785 | 1 | combo | botComboContact |
| `botDefLogHead` | 10254 | 1 | bot | botDefLog |
| `botEmotes` | 1331 | 1 | escena | preload |
| `botHoldUntil` | 5597 | 1 | bot | botDefHeld |
| `botProd` | 1215 | 1 | escena | init |
| `botRank` | 1838 | 1 | escena | init |
| `botRollKey` | 11710 | 1 | bot | botSmashRoll |
| `botRollWant` | 11711 | 1 | bot | botSmashRoll |
| `botServeY` | 1451 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 10350 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1294 | 1 | golpes | updateCharge |
| `chargeAura` | 1485 | 1 | escena | create |
| `chargeKind` | 1498 | 1 | escena | create |
| `chargeMeter` | 1484 | 1 | escena | create |
| `chargeRing` | 1482 | 1 | escena | create |
| `chargeSparks` | 1486 | 1 | escena | create |
| `chargeSprite` | 1499 | 1 | escena | create |
| `cine` | 1301 | 1 | escena | create |
| `coach` | 327 | 1 | escena | create |
| `colorStyle` | 14600 | 1 | escena | create |
| `comboActivatedAt` | 1592 | 1 | combo | comboActivate |
| `comboGestureHand` | 1719 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1700 | 1 | combo | tickComboPause |
| `comboHud` | 1581 | 1 | ui | createHud |
| `comboNoFigure` | 1702 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1705 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1733 | 1 | ui | layout |
| `dashBtn` | 293 | 1 | escena | create |
| `dashFx` | 1274 | 1 | escena | create |
| `defHoldUntil` | 5563 | 1 | poderes | activateDash |
| `diag` | 15296 | 1 | red | netSetup |
| `diagDef` | 15305 | 1 | red | netRemoteDefensive |
| `dizzy` | 1509 | 1 | escena | create |
| `dizzyP` | 1511 | 1 | escena | create |
| `doubles` | 476 | 1 | escena | init |
| `dropZeroFx` | 1231 | 1 | escena | create |
| `duelAimPin` | 7786 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1146 | 1 | duelo | duelStart |
| `duelTestBtn` | 2876 | 1 | escena | create |
| `duo` | 485 | 1 | escena | init |
| `elementFx` | 1229 | 1 | escena | create |
| `emotes` | 319 | 1 | escena | create |
| `energyCine` | 1369 | 1 | escena | create |
| `energyImpact` | 1386 | 1 | escena | create |
| `evMap` | 1867 | 1 | escena | init |
| `fire` | 1305 | 1 | escena | create |
| `fluStarved` | 15300 | 1 | red | netBotTick |
| `ghosts` | 1304 | 1 | escena | create |
| `guide` | 238 | 1 | escena | init |
| `hitDbg` | 479 | 1 | escena | create |
| `hud` | 1580 | 1 | ui | createHud |
| `inferno` | 1303 | 1 | escena | create |
| `initData` | 1835 | 1 | escena | init |
| `intro2v2` | 2514 | 1 | escena | init |
| `joy` | 292 | 1 | escena | create |
| `keys` | 348 | 1 | escena | create |
| `lesson` | 335 | 1 | escena | init |
| `likeQueue` | 1841 | 1 | escena | init |
| `liveLock` | 1397 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1400 | 1 | otros | liveAbilityTick |
| `lob` | 1158 | 1 | escena | create |
| `lobMarker` | 1223 | 1 | escena | create |
| `lobVignette` | 1298 | 1 | escena | create |
| `missions` | 575 | 1 | escena | create |
| `net` | 1064 | 1 | escena | init |
| `net2BotSend` | 541 | 1 | escena | create |
| `net2HostHitAt` | 545 | 1 | red | netFlushHit |
| `net2MateEl` | 6478 | 1 | red | net2ApplyAction |
| `net2Rem` | 539 | 1 | escena | create |
| `net2ServeCache` | 522 | 1 | red | net2ServerIsHost |
| `netPrev` | 1093 | 1 | red | netSendState |
| `netRemateCz` | 16828 | 1 | red | netRemoteRemate |
| `netRemateDur` | 16822 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1207 | 1 | red | netRemoteRemate |
| `netStateAt` | 1073 | 1 | red | netSendState |
| `netTestOn` | 1145 | 1 | saque | placeForServe |
| `netView` | 1323 | 1 | otros | drawCourt |
| `passiveAgility` | 361 | 1 | escena | create |
| `passivePrecision` | 362 | 1 | escena | create |
| `passiveResistOn` | 368 | 1 | escena | create |
| `passiveSpin` | 366 | 1 | escena | create |
| `passiveStrength` | 364 | 1 | escena | create |
| `pets` | 284 | 1 | escena | create |
| `player` | 282 | 1 | escena | create |
| `pointStats` | 1221 | 1 | escena | create |
| `rallyCountdown` | 1462 | 1 | escena | create |
| `rallyZeroAt` | 14823 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1493 | 1 | escena | create |
| `rivalChargeKind` | 1500 | 1 | escena | create |
| `rivalChargeSprite` | 1501 | 1 | escena | create |
| `rivalComboBtn` | 2980 | 1 | escena | create |
| `rivalCover` | 652 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 281 | 1 | escena | init |
| `rivalPick` | 487 | 1 | escena | init |
| `rivalRing` | 1494 | 1 | escena | create |
| `rivalSparks` | 1491 | 1 | escena | create |
| `score` | 291 | 1 | escena | create |
| `serveAI` | 1446 | 1 | escena | create |
| `serveAim` | 1471 | 1 | escena | create |
| `serveBox` | 1442 | 1 | saque | computeServeBox |
| `serveClockText` | 1459 | 1 | escena | create |
| `serveCountdown` | 1461 | 1 | escena | create |
| `serveCtl` | 1445 | 1 | escena | create |
| `serveNormalBtn` | 1469 | 1 | escena | create |
| `server` | 351 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1470 | 1 | escena | create |
| `serveTag` | 1233 | 1 | escena | create |
| `serveZone` | 1453 | 1 | puntos | startPoint |
| `sideScoreMarker` | 320 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 321 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3061 | 1 | escena | create |
| `skyMeBtn` | 2874 | 1 | escena | create |
| `slowMo` | 1190 | 1 | poderes | setSlowMo |
| `smashBtn` | 294 | 1 | escena | create |
| `smashDim` | 14400 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1316 | 1 | escena | create |
| `smashGlow` | 6475 | 1 | escena | create |
| `smoke` | 1227 | 1 | escena | create |
| `spectatorsCheer` | 9510 | 1 | otros | drawCourt |
| `spectatorsServe` | 9511 | 1 | otros | drawCourt |
| `stunFog` | 2875 | 1 | escena | create |
| `stunLockOn` | 1392 | 1 | escena | stagePlayer |
| `surrenderBtn` | 295 | 1 | escena | create |
| `testBtn` | 2873 | 1 | escena | create |
| `timingRing` | 1488 | 1 | escena | create |
| `tornado` | 1388 | 1 | escena | create |
| `tossFromDy` | 1433 | 1 | saque | beginToss |
| `tut` | 13086 | 1 | escena | init |
| `tutMissions` | 329 | 1 | escena | init |
| `tutMissionsRequired` | 331 | 1 | escena | init |
| `tutorial` | 325 | 1 | escena | init |
| `tutorialBetMissAt` | 9507 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1399 | 1 | otros | liveAbilityTick |
| `vertDir` | 346 | 1 | escena | stagePlayer |
| `vertSince` | 347 | 1 | escena | stagePlayer |
| `wallFx` | 1284 | 1 | escena | create |
| `windSphere` | 1401 | 1 | escena | create |
| `zone` | 353 | 1 | escena | create |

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
