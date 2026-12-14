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

Medido: 2026-12-14 · campos: **467** · con 3+ temas (puntos calientes): **68** · sin escrituras (solo se leen o se inicializan): 25

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1193 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `phase` | 362 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, beginToss … (+21) |
| `serving` | 1401 | 22 | **duelo, escena, golpes, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, resetPointRally, executeServe … (+10) |
| `netHit` | 1157 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1348 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1399 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1422 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, startPoint, executeServe … (+2) |
| `maxLob` | 1277 | 6 | **duelo, escena, golpes, otros, red, tutorial** | duelLaunchLob, checkBackWall, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `dashHit` | 1284 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1460 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1325 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 285 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1490 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1170 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLobWide` | 1279 | 5 | **duelo, escena, golpes, red, tutorial** | duelLaunchLob, playerHit, stageCamera, netApplyHit, L4.tickG4 |
| `netHitPending` | 1115 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `faults` | 1405 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, netResume, L4.g4Retry, L5.g5Retry … (+5) |
| `returnShove` | 1488 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 290 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 288 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `comboArmed` | 1530 | 6 | **combo, golpes, otros, tutorial** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, L9c.tickG9c |
| `diagStateAt` | 18096 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1164 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1486 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1251 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1230 | 5 | **escena, golpes, saque, tutorial** | placeForServe, stageLob, cancelRemateForSmash, remateHit, Scripted.spBotShot |
| `superFlight` | 1317 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1492 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 11881 | 4 | **bot, golpes, puntos, tutorial** | recordHit, tutorialGuardPoint, botHit, L6.tickG6 |
| `netHitA` | 542 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1496 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1494 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `autoPlay` | 2819 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `legendFade` | 1385 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1186 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1247 | 8 | **bot, saque, tutorial** | placeForServe, canBotStartRemate, botRemateSteer, botSuperSmashSpot, L5.tickG5, L7.tickG7 … (+1) |
| `flashCineActive` | 1161 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `serveLet` | 1418 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1420 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `diagCause` | 18098 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `missionShot` | 575 | 6 | **escena, golpes, tutorial** | recordHit, create, playerHit, L4.tickG4 |
| `paused` | 335 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1291 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1194 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, L4.g4Special, L5.g5Special |
| `comboBlockHeld` | 1640 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1532 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1296 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 12756 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 11678 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1174 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1188 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `dropZeroCameBack` | 11680 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `netBallCatch` | 1129 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1160 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1125 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1430 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1432 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1294 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 406 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1413 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1546 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1817 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `legendStunShownAt` | 1391 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `netPlaced` | 1122 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1232 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 2931 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 548 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `skinSwapping` | 1781 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `netApplying` | 1113 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `smashSnd` | 384 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, L4.g4Special, L5.g5Special |
| `netDeferred` | 1190 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1159 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netLastMsgAt` | 17961 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1142 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `ultiOwner` | 1354 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `botRun` | 15158 | 6 | bot, tutorial | steerBotToBall, moveToGuidedServeRest, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 566 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `legendTodo` | 1393 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7054 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7050 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1334 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1484 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `shotsThisPoint` | 382 | 5 | golpes, tutorial | recordHit, feedLessonBall, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `slowCamHold` | 1292 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1263 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 565 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 536 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1365 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 2829 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1339 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1440 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1441 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1534 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1659 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1672 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 1146 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1117 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 19722 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 17963 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1527 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, TutorialDirector.resetPointRest |
| `rallyRemaining` | 1429 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9280 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 6825 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1356 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1355 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 17620 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1363 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 3666 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1414 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1438 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1660 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 15222 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1657 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5506 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 334 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1289 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1163 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1178 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 11653 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `infernoPending` | 1346 | 3 | escena, poderes | create, infernoImpact |
| `lastDirAt` | 356 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `legend` | 1360 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `lessonAim` | 352 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1785 | 3 | escena, otros | likeData, init |
| `lungeAt` | 12874 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1153 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1119 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1155 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1127 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1327 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1428 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateWhiffBlock` | 1241 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1664 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1468 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2932 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3597 | 3 | bot, combo | startComboPause, applyBotShot |
| `rivalTestPending` | 15220 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveContactDone` | 1403 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1407 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 848 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 2868 | 3 | escena, otros | create, toggleSkinPicker |
| `_lastHitter` | 380 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 476 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1257 | 2 | bot, escena | init, botHit |
| `botMissAt` | 11882 | 2 | puntos, tutorial | tutorialGuardPoint, L9c.tickG9c |
| `botName` | 279 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1255 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1249 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15118 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1412 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1648 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 17436 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1177 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1813 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1814 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1815 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 15423 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 1260 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1389 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 350 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 348 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 1139 | 2 | escena, red | create, netSendState |
| `netPingAt` | 18040 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1123 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1133 | 2 | escena, red | create, netResume |
| `netRtt` | 18039 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1131 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1453 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1427 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1665 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 19686 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 19658 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 479 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 480 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2930 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 1459 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1521 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 278 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2485 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1331 | 2 | escena, golpes | create, setSmashFlight |
| `spinCamOut` | 1519 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1372 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 345 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15061 | 2 | puntos, tutorial | startPoint, TutorialDirector.resetMatch |
| `guideHand` | 274 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 15168 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `lobCurve` | 1281 | 4 | golpes | playerHit |
| `rallyStillT` | 15477 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1472 | 3 | escena | preload, init, create |
| `autoContactT` | 2833 | 3 | otros | autoMoveVector |
| `birdPerch` | 3418 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 14739 | 3 | bot | botChargeTick |
| `botChargeStill` | 14738 | 3 | bot | botChargeTick |
| `botDashFx` | 1150 | 3 | escena | stageRival |
| `botDefTrace` | 12686 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1311 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1466 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1675 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1668 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 3942 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1666 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `guideNotice` | 277 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 273 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 15424 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `legendGrow` | 1387 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1198 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1275 | 3 | escena | create, stageCamera |
| `netBotDash` | 1148 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 15479 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1239 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 554 | 3 | escena | preload |
| `rivalSpriteOn` | 1445 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 2831 | 3 | saque | tickServeClock |
| `serveDirect` | 1273 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 6938 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `allyKit` | 555 | 2 | escena | preload |
| `allyName` | 481 | 2 | escena | init |
| `apocJoyHidden` | 8943 | 2 | poderes | apocHideUi |
| `apocUiReq` | 8949 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 2834 | 2 | otros | autoTick |
| `ballHidden` | 2483 | 2 | escena | create, stageBall |
| `ballPulseAt` | 15399 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 14737 | 2 | bot | botChargeTick |
| `botHoldBall` | 5538 | 2 | bot | botDefHeld |
| `botPoseHeld` | 268 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 15224 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 1243 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1444 | 2 | golpes | toggleCharge, renderCharge |
| `comboFullAt` | 1674 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1642 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1662 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1661 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1548 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1670 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1309 | 2 | escena | create, stageBall |
| `defDimState` | 6534 | 2 | ui | defDim |
| `diagPausedLogged` | 18102 | 2 | escena | stagePause |
| `duelFrozen` | 1172 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 297 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1181 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1180 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2467 | 2 | otros | entranceWalk |
| `epicPoint` | 1169 | 2 | golpes | recordHit, playerHit |
| `flu` | 18093 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 272 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 276 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 269 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 270 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 1199 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1282 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5509 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 17886 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 18007 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 19720 | 2 | red | netRemoteRemate |
| `netRemateOn` | 19623 | 2 | red | netRemoteRemate |
| `netRemateRing` | 19710 | 2 | red | netRemoteRemate |
| `netRemateT` | 19711 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5511 | 2 | otros | startWings |
| `rallyZeroLogged` | 17616 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1224 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1234 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1226 | 2 | golpes | remateHit |
| `ringGold` | 1442 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 482 | 2 | escena | init |
| `rivalCueKey` | 3700 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1395 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 5678 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1305 | 2 | escena | create, stageSend |
| `simRealAt` | 1307 | 2 | escena | create, stageSend |
| `slowDash` | 6931 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 6937 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1332 | 2 | golpes | setSmashFlight, bounceFx |
| `tornadoSnd` | 12404 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1358 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 17619 | 2 | poderes | ballWatchdog |
| `allyBrain` | 546 | 1 | escena | create |
| `allyDefKey` | 568 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 519 | 1 | puntos | startPoint |
| `ambientClock` | 15139 | 1 | escena | create |
| `ambienteFrame` | 1471 | 1 | otros | drawCourt |
| `ambienteKey` | 1469 | 1 | otros | drawCourt |
| `apocHidden` | 8942 | 1 | poderes | apocHideUi |
| `apocHudWas` | 8944 | 1 | poderes | apocHideUi |
| `aura` | 1436 | 1 | escena | create |
| `autoAbilFor` | 2836 | 1 | otros | autoTick |
| `autoAimAt` | 2827 | 1 | otros | autoTick |
| `autoBtn` | 2820 | 1 | escena | create |
| `autoGap` | 2828 | 1 | otros | autoMoveVector |
| `backWall` | 1301 | 1 | otros | drawCourt |
| `ball` | 286 | 1 | escena | create |
| `ballPulse` | 15398 | 1 | otros | tickBallPulse |
| `baseScrollX` | 353 | 1 | ui | layout |
| `board` | 1679 | 1 | ui | createHud |
| `botAura` | 1192 | 1 | escena | create |
| `botChargeKey` | 14736 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 3731 | 1 | combo | botComboContact |
| `botDefLogHead` | 12687 | 1 | bot | botDefLog |
| `botEmotes` | 1344 | 1 | escena | preload |
| `botHoldUntil` | 5537 | 1 | bot | botDefHeld |
| `botProd` | 1253 | 1 | escena | init |
| `botRank` | 1783 | 1 | escena | init |
| `botRollKey` | 14188 | 1 | bot | botSmashRoll |
| `botRollWant` | 14189 | 1 | bot | botSmashRoll |
| `botServeY` | 1415 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 12783 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1312 | 1 | golpes | updateCharge |
| `chargeAura` | 1449 | 1 | escena | create |
| `chargeKind` | 1462 | 1 | escena | create |
| `chargeMeter` | 1448 | 1 | escena | create |
| `chargeRing` | 1446 | 1 | escena | create |
| `chargeSparks` | 1450 | 1 | escena | create |
| `chargeSprite` | 1463 | 1 | escena | create |
| `cine` | 1319 | 1 | escena | create |
| `coach` | 339 | 1 | escena | create |
| `colorStyle` | 17181 | 1 | escena | create |
| `comboActivatedAt` | 1536 | 1 | combo | comboActivate |
| `comboGestureHand` | 1663 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1644 | 1 | combo | tickComboPause |
| `comboHud` | 1525 | 1 | ui | createHud |
| `comboNoFigure` | 1646 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1649 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1677 | 1 | ui | layout |
| `controlsDim` | 12458 | 1 | ui | setControlsDim |
| `dashBtn` | 293 | 1 | escena | create |
| `dashFx` | 1297 | 1 | escena | create |
| `defHoldUntil` | 5507 | 1 | poderes | activateDash |
| `diag` | 18091 | 1 | red | netSetup |
| `diagDef` | 18100 | 1 | red | netRemoteDefensive |
| `dizzy` | 1473 | 1 | escena | create |
| `dizzyP` | 1475 | 1 | escena | create |
| `doubles` | 475 | 1 | escena | init |
| `dropZeroFx` | 1269 | 1 | escena | create |
| `duelAimPin` | 10159 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1184 | 1 | duelo | duelStart |
| `duelTestBtn` | 2824 | 1 | escena | create |
| `duo` | 484 | 1 | escena | init |
| `elementFx` | 1267 | 1 | escena | create |
| `emotes` | 331 | 1 | escena | create |
| `energyCine` | 1361 | 1 | escena | create |
| `energyImpact` | 1368 | 1 | escena | create |
| `evMap` | 1812 | 1 | escena | init |
| `fire` | 1323 | 1 | escena | create |
| `fluStarved` | 18095 | 1 | red | netBotTick |
| `ghosts` | 1322 | 1 | escena | create |
| `guide` | 238 | 1 | escena | init |
| `guideFooterDim` | 15457 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 15447 | 1 | tutorial | TutorialDirector.resetMatch |
| `hitDbg` | 478 | 1 | escena | create |
| `hud` | 1524 | 1 | ui | createHud |
| `hurDash` | 1299 | 1 | escena | create |
| `inferno` | 1321 | 1 | escena | create |
| `initData` | 1780 | 1 | escena | init |
| `intro2v2` | 2469 | 1 | escena | init |
| `joy` | 292 | 1 | escena | create |
| `keys` | 360 | 1 | escena | create |
| `lesson` | 347 | 1 | escena | init |
| `likeQueue` | 1786 | 1 | escena | init |
| `liveLock` | 1379 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1382 | 1 | otros | liveAbilityTick |
| `lob` | 1196 | 1 | escena | create |
| `lobMarker` | 1261 | 1 | escena | create |
| `lobVignette` | 1316 | 1 | escena | create |
| `missions` | 574 | 1 | escena | create |
| `net` | 1111 | 1 | escena | init |
| `net2BotSend` | 540 | 1 | escena | create |
| `net2HostHitAt` | 544 | 1 | red | netFlushHit |
| `net2MateEl` | 7055 | 1 | red | net2ApplyAction |
| `net2Rem` | 538 | 1 | escena | create |
| `net2ServeCache` | 521 | 1 | red | net2ServerIsHost |
| `netPrev` | 1140 | 1 | red | netSendState |
| `netRemateCz` | 19718 | 1 | red | netRemoteRemate |
| `netRemateDur` | 19712 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1245 | 1 | red | netRemoteRemate |
| `netStateAt` | 1120 | 1 | red | netSendState |
| `netTestOn` | 1183 | 1 | saque | placeForServe |
| `netView` | 1336 | 1 | otros | drawCourt |
| `passiveAgility` | 368 | 1 | escena | create |
| `passivePrecision` | 369 | 1 | escena | create |
| `passiveResistOn` | 375 | 1 | escena | create |
| `passiveSpin` | 373 | 1 | escena | create |
| `passiveStrength` | 371 | 1 | escena | create |
| `pets` | 284 | 1 | escena | create |
| `player` | 282 | 1 | escena | create |
| `pointStats` | 1259 | 1 | escena | create |
| `powerFooterDim` | 15458 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 17279 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1426 | 1 | escena | create |
| `rallyZeroAt` | 17618 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1457 | 1 | escena | create |
| `rivalChargeKind` | 1464 | 1 | escena | create |
| `rivalChargeSprite` | 1465 | 1 | escena | create |
| `rivalComboBtn` | 2928 | 1 | escena | create |
| `rivalCover` | 651 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 281 | 1 | escena | init |
| `rivalPick` | 486 | 1 | escena | init |
| `rivalRing` | 1458 | 1 | escena | create |
| `rivalSparks` | 1455 | 1 | escena | create |
| `score` | 291 | 1 | escena | create |
| `serveAI` | 1410 | 1 | escena | create |
| `serveAim` | 1435 | 1 | escena | create |
| `serveBox` | 1406 | 1 | saque | computeServeBox |
| `serveClockText` | 1423 | 1 | escena | create |
| `serveCountdown` | 1425 | 1 | escena | create |
| `serveCtl` | 1409 | 1 | escena | create |
| `serveNormalBtn` | 1433 | 1 | escena | create |
| `server` | 363 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1434 | 1 | escena | create |
| `serveTag` | 1271 | 1 | escena | create |
| `serveZone` | 1417 | 1 | puntos | startPoint |
| `sideScoreMarker` | 332 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 333 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3009 | 1 | escena | create |
| `skyHidden` | 8937 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 2822 | 1 | escena | create |
| `slowMo` | 1228 | 1 | poderes | setSlowMo |
| `smashBtn` | 294 | 1 | escena | create |
| `smashDim` | 16837 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1329 | 1 | escena | create |
| `smashGlow` | 7052 | 1 | escena | create |
| `smoke` | 1265 | 1 | escena | create |
| `spectatorsCheer` | 11886 | 1 | otros | drawCourt |
| `stunFog` | 2823 | 1 | escena | create |
| `stunLockOn` | 1374 | 1 | escena | stagePlayer |
| `surrenderBtn` | 295 | 1 | escena | create |
| `testBtn` | 2821 | 1 | escena | create |
| `timingRing` | 1452 | 1 | escena | create |
| `tornado` | 1370 | 1 | escena | create |
| `tossFromDy` | 1397 | 1 | saque | beginToss |
| `tut` | 15571 | 1 | escena | init |
| `tutMissions` | 341 | 1 | escena | init |
| `tutMissionsRequired` | 343 | 1 | escena | init |
| `tutorial` | 337 | 1 | escena | init |
| `tutorialBetMissAt` | 11883 | 1 | puntos | tutorialGuardPoint |
| `tutPowerOk` | 1381 | 1 | otros | liveAbilityTick |
| `vertDir` | 358 | 1 | escena | stagePlayer |
| `vertSince` | 359 | 1 | escena | stagePlayer |
| `wallFx` | 1302 | 1 | escena | create |
| `windSphere` | 1383 | 1 | escena | create |
| `zone` | 365 | 1 | escena | create |
| `zoneFx` | 377 | 1 | escena | create |
| `zoneLevels` | 366 | 1 | escena | create |
| `zoneLook` | 379 | 1 | escena | create |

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
