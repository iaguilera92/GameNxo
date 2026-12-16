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

Medido: 2026-12-16 · campos: **435** · con 3+ temas (puntos calientes): **59** · sin escrituras (solo se leen o se inicializan): 38

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1156 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, powers, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 351 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1438 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1111 | 14 | **bot, duelo, escena, golpes, otros, powers, red, saque** | create, fireImpact, playerImpact, duelAutoHit, duelLaunchLob, executeServe … (+7) |
| `infernoFlight` | 1341 | 18 | **2v2, bot, escena, otros, poderes, powers, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, fireImpact … (+11) |
| `dashHit` | 1247 | 25 | **escena, golpes, otros, poderes, powers, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startSkate … (+12) |
| `infernoBounced` | 1436 | 11 | **2v2, bot, golpes, otros, powers, red** | applyAllyShot, allyImpact, fireImpact, playerImpact, checkBackWall, handleBounce … (+5) |
| `serveClock` | 1459 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1240 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `rivalChargeT` | 1497 | 19 | **bot, duelo, escena, powers, red** | create, duelStart, duelChargeFx, duelEnd, botChargeTick, stageRival … (+3) |
| `infernoEl` | 1308 | 9 | **2v2, bot, escena, powers, red** | applyAllyShot, create, applyBotShot, net2ApplyHit, netApplyHit, ApocalipsisCtl.tickApocalipsis … (+3) |
| `bot` | 286 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `duelDefend` | 1134 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1242 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1069 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1442 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1529 | 8 | **golpes, otros, powers, red** | recordHit, checkBackWall, handleBounce, playerHit, net2ApplyHit, netApplyHit … (+1) |
| `ai` | 291 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 289 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1587 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 15331 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1128 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `remateRescue` | 1214 | 5 | **golpes, otros, powers, saque** | placeForServe, remateRescueStart, stunRescueStart, RacketLostCtl.recoverRacket |
| `remateWhiffed` | 1193 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1300 | 5 | **escena, golpes, otros, powers** | create, checkBackWall, playerHit, stageRender, UltiCtl.ultiStart |
| `botHitsPoint` | 9525 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 544 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `autoPlay` | 2873 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 1149 | 9 | **duelo, escena, powers** | create, duelIntroEnd, tickDuel, duelEnd, stageCine, stageTime … (+3) |
| `botRemateRoll` | 1210 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `netDeferred` | 1153 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `netRemoteCine` | 1113 | 8 | **escena, powers, red** | create, netRemoteDefensive, netEndRemoteCine, netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `serveLet` | 1455 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1457 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 15333 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 577 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 324 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `smashArmed` | 1157 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1697 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1589 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1274 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 10344 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 9320 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1138 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1151 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 9322 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1083 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netSnap` | 1079 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1467 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1469 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `botDefTry` | 408 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1450 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1603 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1873 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `netPlaced` | 1076 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1195 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2985 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 550 | 3 | **bot, powers, puntos** | startPoint, botHit, UltiCtl.botUlti |
| `skinSwapping` | 1837 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1067 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 386 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netLastMsgAt` | 15196 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1096 | 7 | powers, red | netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 12707 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 568 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `net2MateArmed` | 6495 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 6491 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1322 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1521 | 5 | otros, powers | playerImpact, renderActors, stunRescueStart, SkyCtl.skyLaunch |
| `shotsThisPoint` | 384 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `superArmed` | 1226 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 567 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 538 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `autoServeT` | 2883 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1327 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1477 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1478 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1591 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1716 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1729 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1100 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1071 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 16863 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 15198 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1584 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1466 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 7003 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `wdAt` | 14855 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `botDiveTo` | 3722 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1451 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1475 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1717 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 12771 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1714 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5580 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 323 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 1127 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1142 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 9295 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `lastDirAt` | 345 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `lessonAim` | 341 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1841 | 3 | escena, otros | likeData, init |
| `lungeAt` | 10471 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1107 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1073 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1109 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1081 | 3 | escena, red | create, netBotTick, netAnchor |
| `rallyElapsed` | 1465 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1204 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1721 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1505 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2986 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3653 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 12769 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1440 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1444 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 850 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2922 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 382 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 478 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1220 | 2 | bot, escena | init, botHit |
| `botMissAt` | 9526 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 280 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1218 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1212 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 12667 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1449 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1705 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 14671 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1141 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1869 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1870 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1871 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 12972 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1223 | 2 | escena, golpes | recordHit, create |
| `lessonAsked` | 339 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 337 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1093 | 2 | escena, red | create, netSendState |
| `netPingAt` | 15275 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1077 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1087 | 2 | escena, red | create, netResume |
| `netRtt` | 15274 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1085 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1490 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1464 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1722 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 16827 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 16799 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 481 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 482 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2984 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1496 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1578 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 279 | 2 | escena, saque | init, setServeUi |
| `smashFlightEl` | 1319 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1576 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1391 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 334 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 12610 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 275 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 12717 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1244 | 4 | golpes | playerHit |
| `rallyStillT` | 13016 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1509 | 3 | escena | preload, init, create |
| `autoContactT` | 2887 | 3 | otros | autoMoveVector |
| `birdPerch` | 3474 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 12286 | 3 | bot | botChargeTick |
| `botChargeStill` | 12285 | 3 | bot | botChargeTick |
| `botDashFx` | 1104 | 3 | escena | stageRival |
| `botDefTrace` | 10274 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1294 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1503 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1732 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1725 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 4005 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1723 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 278 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 274 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 12973 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 1161 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1238 | 3 | escena | create, stageCamera |
| `netBotDash` | 1102 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 13018 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1202 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 556 | 3 | escena | preload |
| `rivalSpriteOn` | 1482 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2885 | 3 | saque | tickServeClock |
| `serveDirect` | 1236 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `allyKit` | 557 | 2 | escena | preload |
| `allyName` | 483 | 2 | escena | init |
| `apocBallWatch` | 2532 | 2 | escena | stageRender |
| `autoChargeWant` | 2888 | 2 | otros | autoTick |
| `ballHidden` | 2530 | 2 | escena | create, stageBall |
| `ballPulseAt` | 12948 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 12284 | 2 | bot | botChargeTick |
| `botHoldBall` | 5616 | 2 | bot | botDefHeld |
| `botPoseHeld` | 269 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 12773 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1206 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1481 | 2 | golpes | toggleCharge, renderCharge |
| `comboFullAt` | 1731 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1699 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1719 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1718 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1605 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1727 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1292 | 2 | escena | create, stageBall |
| `diagPausedLogged` | 15337 | 2 | escena | stagePause |
| `duelFrozen` | 1136 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelZoomAmt` | 1144 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2514 | 2 | otros | entranceWalk |
| `epicPoint` | 1133 | 2 | golpes | recordHit, playerHit |
| `flu` | 15328 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 273 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 277 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 270 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 271 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1162 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1245 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5583 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 15121 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 15242 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 16861 | 2 | red | netRemoteRemate |
| `netRemateOn` | 16764 | 2 | red | netRemoteRemate |
| `netRemateRing` | 16851 | 2 | red | netRemoteRemate |
| `netRemateT` | 16852 | 2 | red | netBotTick, netRemoteRemate |
| `pickupHoldSent` | 5659 | 2 | otros | pickupBallHold |
| `prepBallHoldUntil` | 5585 | 2 | otros | startWings |
| `rallyZeroLogged` | 14851 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1187 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1197 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1189 | 2 | golpes | remateHit |
| `ringGold` | 1479 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 484 | 2 | escena | init |
| `rivalCueKey` | 3760 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1432 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5774 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1288 | 2 | escena | create, stageSend |
| `simRealAt` | 1290 | 2 | escena | create, stageSend |
| `smashImpactBounced` | 1320 | 2 | golpes | setSmashFlight, bounceFx |
| `wdKey` | 14854 | 2 | poderes | ballWatchdog |
| `allyBrain` | 548 | 1 | escena | create |
| `allyDefKey` | 570 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 521 | 1 | puntos | startPoint |
| `ambientClock` | 12688 | 1 | escena | create |
| `ambienteFrame` | 1508 | 1 | otros | drawCourt |
| `ambienteKey` | 1506 | 1 | otros | drawCourt |
| `aura` | 1473 | 1 | escena | create |
| `autoAbilFor` | 2890 | 1 | otros | autoTick |
| `autoAimAt` | 2881 | 1 | otros | autoTick |
| `autoBtn` | 2874 | 1 | escena | create |
| `autoGap` | 2882 | 1 | otros | autoMoveVector |
| `backWall` | 1284 | 1 | otros | drawCourt |
| `ball` | 287 | 1 | escena | create |
| `ballPulse` | 12947 | 1 | otros | tickBallPulse |
| `baseScrollX` | 342 | 1 | ui | layout |
| `board` | 1736 | 1 | ui | createHud |
| `botAura` | 1155 | 1 | escena | create |
| `botChargeKey` | 12283 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3791 | 1 | combo | botComboContact |
| `botDefLogHead` | 10275 | 1 | bot | botDefLog |
| `botEmotes` | 1332 | 1 | escena | preload |
| `botHoldUntil` | 5615 | 1 | bot | botDefHeld |
| `botProd` | 1216 | 1 | escena | init |
| `botRank` | 1839 | 1 | escena | init |
| `botRollKey` | 11734 | 1 | bot | botSmashRoll |
| `botRollWant` | 11735 | 1 | bot | botSmashRoll |
| `botServeY` | 1452 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 10371 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1295 | 1 | golpes | updateCharge |
| `chargeAura` | 1486 | 1 | escena | create |
| `chargeKind` | 1499 | 1 | escena | create |
| `chargeMeter` | 1485 | 1 | escena | create |
| `chargeRing` | 1483 | 1 | escena | create |
| `chargeSparks` | 1487 | 1 | escena | create |
| `chargeSprite` | 1500 | 1 | escena | create |
| `cine` | 1302 | 1 | escena | create |
| `coach` | 328 | 1 | escena | create |
| `colorStyle` | 14630 | 1 | escena | create |
| `comboActivatedAt` | 1593 | 1 | combo | comboActivate |
| `comboGestureHand` | 1720 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1701 | 1 | combo | tickComboPause |
| `comboHud` | 1582 | 1 | ui | createHud |
| `comboNoFigure` | 1703 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1706 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1734 | 1 | ui | layout |
| `dashBtn` | 294 | 1 | escena | create |
| `dashFx` | 1275 | 1 | escena | create |
| `defHoldUntil` | 5581 | 1 | poderes | activateDash |
| `diag` | 15326 | 1 | red | netSetup |
| `diagDef` | 15335 | 1 | red | netRemoteDefensive |
| `dizzy` | 1510 | 1 | escena | create |
| `dizzyP` | 1512 | 1 | escena | create |
| `doubles` | 477 | 1 | escena | init |
| `dropZeroFx` | 1232 | 1 | escena | create |
| `duelAimPin` | 7805 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1147 | 1 | duelo | duelStart |
| `duelTestBtn` | 2878 | 1 | escena | create |
| `duo` | 486 | 1 | escena | init |
| `elementFx` | 1230 | 1 | escena | create |
| `emotes` | 320 | 1 | escena | create |
| `energyCine` | 1370 | 1 | escena | create |
| `energyImpact` | 1387 | 1 | escena | create |
| `evMap` | 1868 | 1 | escena | init |
| `fire` | 1306 | 1 | escena | create |
| `fluStarved` | 15330 | 1 | red | netBotTick |
| `ghosts` | 1305 | 1 | escena | create |
| `guide` | 239 | 1 | escena | init |
| `hitDbg` | 480 | 1 | escena | create |
| `hud` | 1581 | 1 | ui | createHud |
| `inferno` | 1304 | 1 | escena | create |
| `initData` | 1836 | 1 | escena | init |
| `intro2v2` | 2516 | 1 | escena | init |
| `joy` | 293 | 1 | escena | create |
| `keys` | 349 | 1 | escena | create |
| `lesson` | 336 | 1 | escena | init |
| `likeQueue` | 1842 | 1 | escena | init |
| `liveLock` | 1398 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1401 | 1 | otros | liveAbilityTick |
| `lob` | 1159 | 1 | escena | create |
| `lobMarker` | 1224 | 1 | escena | create |
| `lobVignette` | 1299 | 1 | escena | create |
| `missions` | 576 | 1 | escena | create |
| `net` | 1065 | 1 | escena | init |
| `net2BotSend` | 542 | 1 | escena | create |
| `net2HostHitAt` | 546 | 1 | red | netFlushHit |
| `net2MateEl` | 6496 | 1 | red | net2ApplyAction |
| `net2Rem` | 540 | 1 | escena | create |
| `net2ServeCache` | 523 | 1 | red | net2ServerIsHost |
| `netPrev` | 1094 | 1 | red | netSendState |
| `netRemateCz` | 16859 | 1 | red | netRemoteRemate |
| `netRemateDur` | 16853 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1208 | 1 | red | netRemoteRemate |
| `netStateAt` | 1074 | 1 | red | netSendState |
| `netTestOn` | 1146 | 1 | saque | placeForServe |
| `netView` | 1324 | 1 | otros | drawCourt |
| `passiveAgility` | 362 | 1 | escena | create |
| `passivePrecision` | 363 | 1 | escena | create |
| `passiveResistOn` | 369 | 1 | escena | create |
| `passiveSpin` | 367 | 1 | escena | create |
| `passiveStrength` | 365 | 1 | escena | create |
| `pets` | 285 | 1 | escena | create |
| `player` | 283 | 1 | escena | create |
| `pointStats` | 1222 | 1 | escena | create |
| `rallyCountdown` | 1463 | 1 | escena | create |
| `rallyZeroAt` | 14853 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1494 | 1 | escena | create |
| `rivalChargeKind` | 1501 | 1 | escena | create |
| `rivalChargeSprite` | 1502 | 1 | escena | create |
| `rivalComboBtn` | 2982 | 1 | escena | create |
| `rivalCover` | 653 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 282 | 1 | escena | init |
| `rivalPick` | 488 | 1 | escena | init |
| `rivalRing` | 1495 | 1 | escena | create |
| `rivalSparks` | 1492 | 1 | escena | create |
| `score` | 292 | 1 | escena | create |
| `serveAI` | 1447 | 1 | escena | create |
| `serveAim` | 1472 | 1 | escena | create |
| `serveBox` | 1443 | 1 | saque | computeServeBox |
| `serveClockText` | 1460 | 1 | escena | create |
| `serveCountdown` | 1462 | 1 | escena | create |
| `serveCtl` | 1446 | 1 | escena | create |
| `serveNormalBtn` | 1470 | 1 | escena | create |
| `server` | 352 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1471 | 1 | escena | create |
| `serveTag` | 1234 | 1 | escena | create |
| `serveZone` | 1454 | 1 | puntos | startPoint |
| `sideScoreMarker` | 321 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 322 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3063 | 1 | escena | create |
| `skyMeBtn` | 2876 | 1 | escena | create |
| `slowMo` | 1191 | 1 | poderes | setSlowMo |
| `smashBtn` | 295 | 1 | escena | create |
| `smashDim` | 14430 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1317 | 1 | escena | create |
| `smashGlow` | 6493 | 1 | escena | create |
| `smoke` | 1228 | 1 | escena | create |
| `spectatorsCheer` | 9530 | 1 | otros | drawCourt |
| `spectatorsServe` | 9531 | 1 | otros | drawCourt |
| `stunFog` | 2877 | 1 | escena | create |
| `stunLockOn` | 1393 | 1 | escena | stagePlayer |
| `surrenderBtn` | 296 | 1 | escena | create |
| `testBtn` | 2875 | 1 | escena | create |
| `timingRing` | 1489 | 1 | escena | create |
| `tornado` | 1389 | 1 | escena | create |
| `tossFromDy` | 1434 | 1 | saque | beginToss |
| `tut` | 13110 | 1 | escena | init |
| `tutMissions` | 330 | 1 | escena | init |
| `tutMissionsRequired` | 332 | 1 | escena | init |
| `tutorial` | 326 | 1 | escena | init |
| `tutorialBetMissAt` | 9527 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1400 | 1 | otros | liveAbilityTick |
| `vertDir` | 347 | 1 | escena | stagePlayer |
| `vertSince` | 348 | 1 | escena | stagePlayer |
| `wallFx` | 1285 | 1 | escena | create |
| `windSphere` | 1402 | 1 | escena | create |
| `zone` | 354 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `comboNameAt`, `starGlows`, `defFailAt`, `defFailText`, `iceTrails`, `tutDirector`, `zoneCtl`, `racketCtl`, `slowCtl`, `meteorCtl`, `defDimCtl`, `samuraiCtl`, `defEvoCtl`, `rivalAgilityCtl`, `hurricaneCtl`, `dogCtl`, `skyCtl`, `powerLift`, `apocCtl`, `legendCtl`, `infernoCtl`, `ultiCtl`, `ui`, `frameData`, `diag2`, `netDiag`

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
