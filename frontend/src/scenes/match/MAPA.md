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

Medido: 2026-12-14 · campos: **569** · con 3+ temas (puntos calientes): **86** · sin escrituras (solo se leen o se inicializan): 24

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bounces` | 1351 | 32 | **2v2, bot, duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | applyAllyShot, allyImpact, create, devDuelTest, devSkyTest, devSkyMeTest … (+24) |
| `serving` | 1559 | 22 | **duelo, escena, golpes, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, resetPointRally … (+10) |
| `phase` | 509 | 33 | **duelo, escena, otros, poderes, puntos, red, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+20) |
| `netHit` | 1315 | 14 | **bot, duelo, escena, golpes, otros, poderes, red, saque** | create, slowmoShot, dogShot, fireImpact, playerImpact, duelAutoHit … (+7) |
| `infernoFlight` | 1506 | 18 | **2v2, bot, escena, otros, poderes, red** | applyAllyShot, allyImpact, create, devSkyTest, devSkyMeTest, infernoImpact … (+11) |
| `infernoBounced` | 1557 | 11 | **2v2, bot, golpes, otros, poderes, red** | applyAllyShot, allyImpact, infernoImpact, fireImpact, playerImpact, checkBackWall … (+5) |
| `serveClock` | 1580 | 9 | **duelo, escena, poderes, puntos, saque, tutorial** | create, devDuelTest, devSkyTest, devSkyMeTest, g9cStartAtCombo, startPoint … (+2) |
| `dashHit` | 1442 | 26 | **escena, golpes, otros, poderes, tutorial** | create, activateDashCore, startShadow, startJump, startWings, startMeteor … (+13) |
| `rivalChargeT` | 1618 | 19 | **bot, duelo, escena, poderes, red** | create, duelStart, duelChargeFx, duelEnd, botUlti, botChargeTick … (+3) |
| `infernoEl` | 1483 | 9 | **2v2, bot, escena, poderes, red** | applyAllyShot, create, infernoImpact, tickApocalipsis, legendFinalLaunch, legendFinish … (+3) |
| `bot` | 424 | 8 | **bot, escena, otros, puntos, red** | pickRival, create, startPoint, asBot, net2ApplyHit |
| `zonePushOn` | 1648 | 7 | **bot, combo, golpes, poderes, saque** | armComboPush, executeServe, resetPointZone, playerHit, applyBotShot |
| `duelDefend` | 1328 | 6 | **bot, duelo, escena, golpes, saque** | create, duelLaunchLob, botDuelLunge, placeForServe, playerHit, botHit |
| `maxLob` | 1435 | 6 | **duelo, escena, golpes, otros, red** | duelLaunchLob, checkBackWall, playerHit, tickG4, stageCamera, netApplyHit |
| `maxLobWide` | 1437 | 5 | **duelo, escena, golpes, otros, red** | duelLaunchLob, playerHit, tickG4, stageCamera, netApplyHit |
| `netHitPending` | 1273 | 5 | **bot, golpes, otros, red, saque** | recordHit, fireImpact, executeServe, applyBotShot, netFlushHit |
| `spSt` | 15778 | 18 | **bot, golpes, otros, tutorial** | resetPointTutorial, handleBounce, applyBotShot, spBotShot, spPlayerShot, spSmash … (+3) |
| `autoPlay` | 3171 | 14 | **escena, otros, tutorial, ui** | create, g9cStartAtCombo, makeAutoButton, resetPointTutorialRest, resetPointTutorialRedo, g9cStartReady … (+1) |
| `faults` | 1563 | 12 | **escena, puntos, red, tutorial** | create, startPoint, serviceFault, pointTo, g5Retry, g6Retry … (+5) |
| `returnShove` | 1646 | 8 | **golpes, otros, poderes, red** | recordHit, checkBackWall, resetPointZone, handleBounce, playerHit, net2ApplyHit … (+1) |
| `ai` | 429 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `brain` | 427 | 6 | **escena, otros, puntos, red** | pickRival, create, startPoint, net2ApplyHit |
| `diagStateAt` | 22272 | 6 | **duelo, escena, red, red-diag** | tickDuel, fluPause, netSetup, NetDiag.diagReset |
| `duelUsed` | 1322 | 5 | **duelo, escena, red, saque** | create, devDuelTest, duelStart, netRemoteDuelStart, placeForServe |
| `maxPushOn` | 1644 | 5 | **bot, golpes, poderes, red** | resetPointZone, playerHit, applyBotShot, netApplyHit |
| `remateRescue` | 1409 | 5 | **golpes, otros, poderes, saque** | placeForServe, remateRescueStart, stunRescueStart, recoverRacket |
| `remateWhiffed` | 1388 | 5 | **escena, golpes, saque, tutorial** | placeForServe, spBotShot, stageLob, cancelRemateForSmash, remateHit |
| `superFlight` | 1475 | 5 | **escena, golpes, otros, poderes** | create, ultiStart, checkBackWall, playerHit, stageRender |
| `zonePushLong` | 1650 | 5 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `botHitsPoint` | 12390 | 4 | **bot, golpes, otros, puntos** | recordHit, tutorialGuardPoint, botHit, tickG6 |
| `g8PushAt` | 17535 | 4 | **bot, escena, otros, tutorial** | create, applyBotShot, g8Reset, tickG8 |
| `netHitA` | 700 | 4 | **bot, otros, red, saque** | fireImpact, executeServe, applyBotShot, netFlushHit |
| `zonePushComboMs` | 1654 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `zonePushDistance` | 1652 | 4 | **bot, combo, golpes, poderes** | armComboPush, resetPointZone, playerHit, applyBotShot |
| `g5St` | 16135 | 22 | **golpes, otros, tutorial** | handleBounce, g5Reset, g5Special, tickG5, g5SmashFlow, tickG6 |
| `spLate` | 15787 | 21 | **bot, otros, tutorial** | resetPointTutorial, applyBotShot, tickG5, g5Retry, tickG6, g6Retry … (+6) |
| `g6St` | 16525 | 18 | **golpes, otros, tutorial** | handleBounce, g6Reset, g6Fire, tickG6 |
| `g4St` | 18269 | 17 | **golpes, otros, tutorial** | handleBounce, g4Reset, g4Special, tickG4 |
| `g7St` | 17076 | 15 | **golpes, otros, tutorial** | handleBounce, g7Reset, g7Dash, tickG7 |
| `legendFade` | 1543 | 14 | **escena, poderes, red** | create, startSlowmo, updateSlowmoHit, playDogDef, slowmoAbort, legendEnd … (+2) |
| `netCineSeen` | 1344 | 9 | **duelo, escena, poderes** | create, legendRallyStart, apocStart, legendEnd, duelIntroEnd, tickDuel … (+3) |
| `botRemateRoll` | 1405 | 8 | **bot, otros, saque** | placeForServe, tickG5, tickG7, tickG9c, canBotStartRemate, botRemateSteer … (+1) |
| `flashCineActive` | 1319 | 7 | **escena, poderes, red** | create, flashReturn, netRemoteFlash |
| `g5Clock` | 16141 | 7 | **golpes, otros, tutorial** | g5Reset, g5Special, tickG5, g5SmashFlow, tickRemate |
| `serveLet` | 1576 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, serveLetCall, stageBall, net2ApplyHit … (+1) |
| `serveNetLoss` | 1578 | 7 | **escena, red, saque** | create, resetPointServe, executeServe, stageBall, net2ApplyHit, netApplyHit |
| `botRun` | 15869 | 6 | **bot, otros, tutorial** | steerBotToBall, tickG6, tickG7, moveToGuidedServeRest |
| `comboArmed` | 1688 | 6 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, startComboAgilityCine, playerHit, tickG9c |
| `diagCause` | 22274 | 6 | **red, red-diag, saque** | placeForServe, netAnchor, netApplyHit, NetDiag.diagReset, NetDiag.diagTick |
| `l2Stage` | 268 | 6 | **golpes, otros, tutorial** | resetPointTutorial, handleBounce, checkHits, feedPracticeReturn, tickGuide |
| `missionShot` | 733 | 6 | **escena, golpes, otros** | recordHit, create, playerHit, tickG4 |
| `paused` | 482 | 6 | **escena, red, ui** | create, openSurrender, closeSurrender, netHold, netHoldEnd |
| `slowCam` | 1449 | 6 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit, updateSlowDash, stageCamera |
| `smashArmed` | 1352 | 6 | **escena, golpes, tutorial** | create, disarmUnusedSmash, activateSmash, playerHit, g5Special, g4Special |
| `comboBlockHeld` | 1802 | 5 | **combo, escena, otros** | create, comboReset, startComboPause, clearComboPause, playerImpact |
| `comboResponseSoundPending` | 1690 | 5 | **combo, golpes, otros** | comboActivate, comboReset, playerImpact, lungeShot, playerHit |
| `dashRun` | 1454 | 5 | **escena, golpes, poderes** | create, startDashSprint, updateDashSprint, aerialDefensiveSwing |
| `defensiveFxUntil` | 13359 | 5 | **golpes, otros, red** | forcedHit, alignDefensiveContact, hitFx, net2ApplyHit, netApplyHit |
| `dropZeroBack` | 12187 | 5 | **escena, golpes, puntos** | recordHit, checkDropZeroBack, pointTo, stageBall |
| `duelLungeRoll` | 1332 | 5 | **duelo, escena, saque** | create, duelLaunchLob, botDuelLunge, placeForServe |
| `fluSkip` | 1346 | 5 | **duelo, escena, red-diag** | create, tickDuel, fluPause, NetDiag.fluTick |
| `shotsThisPoint` | 529 | 5 | **golpes, otros, tutorial** | recordHit, g9cStartAtCombo, spBotShot, feedPracticeReturn, feedLessonBall |
| `dropZeroCameBack` | 12189 | 4 | **escena, golpes, puntos** | startPoint, handleBounce, stageBall |
| `g8PushHold` | 17536 | 4 | **escena, otros, tutorial** | create, g8Reset, tickG8 |
| `g9cSkipPending` | 3365 | 4 | **escena, otros, tutorial** | create, resetPointTutorialRest, tickG9c |
| `level2PauseArmed` | 254 | 4 | **golpes, puntos, tutorial** | resetMatchTutorial, startPoint, handleBounce, tickGuide |
| `netBallCatch` | 1287 | 4 | **escena, red, saque** | placeForServe, stageBall, netApplyHit |
| `netFlashSwing` | 1318 | 4 | **escena, poderes, red** | create, netRemoteDog, netRemoteFlash, consumeRemoteFlashSwing |
| `netSnap` | 1283 | 4 | **escena, red, saque** | create, placeForServe, netBotTick, netSlide |
| `rallyForcedShot` | 1588 | 4 | **golpes, puntos, red** | recordHit, resetRallyClock, net2ApplyHit, netApplyHit |
| `rallyOutMarkPending` | 1590 | 4 | **escena, golpes, puntos** | recordHit, create, startPoint, stageBall |
| `slowCamX` | 1452 | 4 | **combo, escena, poderes** | create, tickComboPause, updateSlowmoHit |
| `botDefTry` | 553 | 3 | **escena, golpes, puntos** | recordHit, pointTo, stageRival |
| `botServeFaultPlanned` | 1571 | 3 | **bot, escena, saque** | create, executeServe, planBotServe |
| `comboResistUntil` | 1704 | 3 | **combo, golpes, otros** | comboReset, playerImpact, playerHit |
| `evServeKind` | 1980 | 3 | **eventos, puntos, saque** | resetMatchEventos, startPoint, executeServe |
| `g5RemAt` | 16143 | 3 | **golpes, otros, tutorial** | g5Reset, tickG6, tickRemate |
| `g5RemBall` | 16144 | 3 | **golpes, otros, tutorial** | g5Reset, tickG6, tickRemate |
| `legendStunShownAt` | 1549 | 3 | **escena, poderes, red** | create, legendFinish, netBotStunned |
| `lessonAim` | 499 | 3 | **escena, golpes, otros** | init, lessonAuto, lessonPlayerHit |
| `netPlaced` | 1280 | 3 | **escena, puntos, saque** | create, placeForServe, pointTo |
| `remateRecover` | 1390 | 3 | **escena, golpes, saque** | placeForServe, stagePlayer, remateHit |
| `rivalComboArmed` | 3283 | 3 | **combo, escena, tutorial** | create, releaseBotCombo, resetPointTutorialRest |
| `rivalSpecialUsed` | 706 | 3 | **bot, poderes, puntos** | startPoint, botUlti, botHit |
| `rivalTestPending` | 17873 | 3 | **escena, otros, tutorial** | create, resetPointTutorialRest, tickG9c |
| `skinSwapping` | 1944 | 3 | **combo, escena, otros** | create, toggleSkinPicker, toggleRivalComboPicker |
| `g9cSt` | 17871 | 18 | otros, tutorial | g9cStartAtCombo, resetPointTutorialRest, g9cStartReady, tickG9c |
| `g5Pin` | 16138 | 13 | otros, tutorial | g5Reset, tickG5, g5SmashFlow, tickG6 |
| `g6Hold` | 16526 | 12 | otros, tutorial | g6Reset, g6Fire, tickG6 |
| `g7Pin` | 17081 | 12 | otros, tutorial | g7Reset, g7Dash, tickG7 |
| `netApplying` | 1271 | 12 | 2v2, red | applyAllyShot, allyImpact, net2ApplyHit, netApplyHit, netApplyAction, netApplyPoint |
| `spPin` | 15796 | 11 | otros, tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, tickScripted |
| `g6Pin` | 16527 | 10 | otros, tutorial | g6Reset, g6Fire, tickG6 |
| `spHold` | 15793 | 10 | otros, tutorial | resetPointTutorialRest, spPlayerShot, spSmash, tickDefSpecial, spDefDash, spRetry … (+1) |
| `g5Hold` | 16136 | 9 | otros, tutorial | g5Reset, tickG5, g5SmashFlow, tickG6 |
| `smashSnd` | 531 | 9 | golpes, tutorial | disarmUnusedSmash, activateSmash, resetPointSmash, playerHit, g5Special, g4Special |
| `g4Hold` | 18270 | 8 | otros, tutorial | g4Reset, g4HoldAtPlayer, tickG4 |
| `g7Clock` | 17080 | 8 | otros, tutorial | g7Reset, g7Clock0, g7Dash, tickG7, g7DuelTick |
| `netDeferred` | 1348 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `netRemoteCine` | 1317 | 8 | escena, red | create, netRemoteDog, netRemoteLegend, netRemoteDefensive, netEndRemoteCine, netRemoteFlash … (+2) |
| `spForceSpecial` | 15797 | 8 | otros, tutorial | spBotShot, tickG5, tickG9c, tickScripted |
| `g6Vel` | 16565 | 7 | otros, tutorial | g6Reset, tickG6 |
| `g7DuelPh` | 17408 | 7 | otros, tutorial | g7Reset, tickG7, g7DuelTick |
| `netLastMsgAt` | 22137 | 7 | escena, red | create, netSetup, netResume, net2OnState |
| `netRemote` | 1300 | 7 | poderes, red | playDogDef, netSetup, netRemoteDefensive, netRemoteWarp, netEndBotFly, netPlaceRemote … (+1) |
| `spClock` | 15792 | 7 | otros, tutorial | resetPointTutorialRest, spPlayerShot, tickDefSpecial, spDefDash, tickScripted |
| `ultiOwner` | 1512 | 7 | escena, poderes | create, ultiStart, ultiBlocked, ultiTick, ultiAcceptRemote, resetPointUlti |
| `g4Pin` | 18272 | 6 | otros, tutorial | g4Reset, tickG4 |
| `g6Clock` | 16529 | 6 | otros, tutorial | g6Reset, g6Fire, tickG6 |
| `g7At` | 17079 | 6 | otros, tutorial | g7Reset, tickG7 |
| `g9cHold` | 17868 | 6 | otros, tutorial | resetPointTutorial, resetPointTutorialRedo, g9cStartReady, tickG9c |
| `g9St` | 17771 | 6 | otros, tutorial | fireImpact, resetPointTutorial, guidedReturnServe, tickG9 |
| `l2Lock` | 258 | 6 | golpes, tutorial | recordHit, resetMatchTutorial, l2Dash, resetPointTutorial, handleBounce, checkHits |
| `allyDashBall` | 724 | 5 | 2v2, puntos | allyDefensiveCheck, applyAllyShot, allyImpact, startPoint |
| `g4At` | 18271 | 5 | otros, tutorial | g4Reset, g4ClockStart, tickG4 |
| `legendTodo` | 1551 | 5 | escena, poderes | create, legendCharge, legendRelease, legendFinish, legendEnd |
| `net2MateArmed` | 7523 | 5 | escena, red | create, resetPointNet, net2ApplyAction |
| `netRivalArmed` | 7519 | 5 | escena, red | create, resetPointNet, netApplyHit, netApplyAction |
| `netRivalSmashEl` | 1492 | 5 | escena, red | create, net2ApplyAction, netApplyAction, netRemoteSmashCine |
| `playerDizzy` | 1642 | 5 | otros, poderes | skyLaunch, playerImpact, renderActors, stunRescueStart |
| `slowCamHold` | 1450 | 5 | escena, poderes | create, updateSlowmoHit, slowmoAbort, updateSlowDash |
| `superArmed` | 1421 | 5 | escena, golpes | create, disarmUnusedSmash, activateSmash, playerHit, stageLob |
| `allyDash` | 723 | 4 | 2v2, puntos | allyMove, allyDefensive, allyImpact, startPoint |
| `allyRemote` | 694 | 4 | escena, red | create, net2MateAway, net2Promoted, net2MateBack |
| `apocVictim` | 1523 | 4 | escena, poderes | create, legendRelease, apocVictimTick |
| `autoServeT` | 3181 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 1497 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 1598 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `chargeFull` | 1599 | 4 | escena, golpes | create, toggleCharge, stopCharge, updateCharge |
| `comboAgilityDive` | 1692 | 4 | combo, golpes | comboActivate, comboReset, playerLunge, startComboAgilityCine |
| `comboGestureAim` | 1821 | 4 | combo, golpes | comboReset, resolveComboGesture, lungeShot, playerHit |
| `comboReadyPending` | 1835 | 4 | combo, tutorial | comboCharge, comboReady, comboReset, resetPointTutorialRest |
| `g5At` | 16139 | 4 | otros, tutorial | g5Reset, tickG5, g5SmashFlow |
| `g6At` | 16528 | 4 | otros, tutorial | g6Reset, tickG6 |
| `g8Clock` | 17532 | 4 | otros, tutorial | g8Reset, tickG8 |
| `g9HeldBall` | 17772 | 4 | otros, tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `g9ShotPlaced` | 17773 | 4 | otros, tutorial | resetPointTutorialRest, g9CheckHit, tickG9 |
| `guidedServeRestHeld` | 17537 | 4 | escena, tutorial | create, g8Reset, guidedReturnServe, holdGuidedServeRest |
| `guidePracticeStep` | 400 | 4 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial, playerHit |
| `l1TossWait` | 395 | 4 | saque, tutorial | resetMatchTutorial, beginToss, tickGuide |
| `netBotLockUntil` | 1304 | 4 | escena, red | create, netRemoteLunge, netRemoteDefensive, netRemoteWarp |
| `netForceAuthority` | 1275 | 4 | poderes, saque | tossFault, ballWatchdog |
| `netRemateGrade` | 23901 | 4 | red, saque | placeForServe, netApplyHit, netRemoteRemate |
| `netWeak` | 22139 | 4 | escena, red | create, netHold, netSignalTick |
| `playerCombo` | 1685 | 4 | combo, tutorial | comboCharge, comboActivate, comboReset, resetPointTutorialRest |
| `rallyRemaining` | 1587 | 4 | puntos, red | resetRallyClock, tickRallyClock, netApplyAction |
| `resistAura` | 9721 | 4 | escena, poderes | create, resistAuraFx, resistShieldClear, resistShieldBurst |
| `slowmoActive` | 7247 | 4 | escena, poderes | create, startSlowmo, updateSlowmoHit, slowmoAbort |
| `ultiLanded` | 1514 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `ultiVictim` | 1513 | 4 | escena, poderes | create, ultiStart, ultiHit, resetPointUlti |
| `wdAt` | 21796 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `apoc` | 1521 | 3 | escena, poderes | create, apocStart, legendEnd |
| `botDiveTo` | 4054 | 3 | bot, combo | startBotCombo, botAgilityDive |
| `botPlan` | 1572 | 3 | otros, puntos | startPoint, catchBall |
| `charging` | 1596 | 3 | escena, golpes | create, toggleCharge, stopCharge |
| `comboAgilitySide` | 1822 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `comboSpinSide` | 17932 | 3 | combo, golpes | resolveComboGesture, tickComboPause, playerHit |
| `comboStrengthSide` | 1819 | 3 | combo, golpes | comboReset, resolveComboGesture, playerHit |
| `defBallHold` | 5915 | 3 | otros, poderes | activateDash, releaseDefHold |
| `dialog` | 481 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `dogDef` | 1447 | 3 | escena, poderes | create, playDogDef, endDogDef |
| `duel` | 1321 | 3 | duelo, escena | create, duelStart, duelEnd |
| `duelCamK` | 1336 | 3 | duelo, escena | duelCamera, stageCamera |
| `finaleBall` | 12162 | 3 | escena, puntos | init, stepFinaleBall, pointTo |
| `g5BotAimed` | 16146 | 3 | otros, tutorial | g5Reset, tickG5 |
| `g5Vel` | 16137 | 3 | otros, tutorial | g5Reset, g5SmashFlow, tickG6 |
| `g6Aimed` | 16557 | 3 | otros, tutorial | g6Reset, tickG6 |
| `g6AlertQ` | 16533 | 3 | puntos, tutorial | pointTo, g6Reset, g7Reset |
| `g6Returned` | 16549 | 3 | otros, tutorial | g6Reset, tickG6 |
| `g8HiddenControls` | 17538 | 3 | escena, tutorial | create, g8HideControls |
| `g9cAt` | 17876 | 3 | otros, tutorial | g9cStartReady, tickG9c |
| `g9cClock` | 17877 | 3 | otros, tutorial | resetPointTutorialRedo, g9cStartReady, tickG9c |
| `infernoPending` | 1504 | 3 | escena, poderes | create, infernoImpact |
| `l1AtTop` | 393 | 3 | escena, tutorial | resetMatchTutorial, tickGuide, stageBall |
| `l2DefUsed` | 262 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `l2Hold` | 269 | 3 | golpes, tutorial | resetPointTutorial, checkHits, tickGuide |
| `l2Won` | 260 | 3 | golpes, tutorial | recordHit, resetMatchTutorial, resetPointTutorial |
| `lastDirAt` | 503 | 3 | escena, otros | tickG5, stagePlayer |
| `legend` | 1518 | 3 | escena, poderes | create, legendCharge, legendEnd |
| `likeSink` | 1948 | 3 | escena, otros | likeData, init |
| `lungeAt` | 13477 | 3 | golpes, puntos | resetPointRally, playerLunge, lungeShot |
| `netBotFly` | 1311 | 3 | bot, red | botFly, netRemoteDefensive, netEndBotFly |
| `netNextSecond` | 1277 | 3 | puntos, saque | startPoint, serveLetCall, serviceFault |
| `netPendingToss` | 1313 | 3 | puntos, red | startPoint, netResume, netApplyAction |
| `netPrevSmp` | 1285 | 3 | escena, red | create, netBotTick, netAnchor |
| `netRivalInferno` | 1485 | 3 | escena, red | create, net2ApplyAction, netApplyAction |
| `rallyElapsed` | 1586 | 3 | otros, puntos | resetRallyClock, tickG8, tickRallyClock |
| `remateWhiffBlock` | 1399 | 3 | golpes, saque | placeForServe, checkHits, remateHit |
| `remoteComboUntil` | 1827 | 3 | combo, red | netSetup, netRemoteComboPause, clearRemoteComboPause |
| `rivalChargeSnd` | 1626 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 3284 | 3 | combo, escena | create, toggleRivalComboPicker |
| `rivalSpinAim` | 3985 | 3 | bot, combo | startComboPause, applyBotShot |
| `serveContactDone` | 1561 | 3 | otros, saque | resetPointServe, executeServe, catchBall |
| `serveHint` | 1565 | 3 | escena, saque | create, showServeHint, hideServeHint |
| `serveReceiver` | 1006 | 3 | golpes, saque | recordHit, placeForServe |
| `skinPicker` | 3220 | 3 | escena, otros | create, toggleSkinPicker |
| `spBotPin` | 15789 | 3 | otros, tutorial | resetPointTutorial, spPlayerShot, tickDefSpecial |
| `_lastHitter` | 527 | 2 | golpes, saque | recordHit, tossFault |
| `ally` | 634 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 1415 | 2 | bot, escena | init, botHit |
| `botMissAt` | 12391 | 2 | otros, puntos | tutorialGuardPoint, tickG9c |
| `botName` | 418 | 2 | escena, red | init, netSetup |
| `botNetPoint` | 1413 | 2 | escena, saque | init, placeForServe |
| `botRemateGame` | 1407 | 2 | bot, escena | create, startBotRemate |
| `botRunTo` | 15829 | 2 | bot, escena | steerBotToBall, stageRival |
| `botServeFaults` | 1570 | 2 | escena, puntos | create, serviceFault |
| `comboSpinBulge` | 1810 | 2 | combo, golpes | resolveComboGesture, playerHit |
| `coverKey` | 21612 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 1335 | 2 | duelo, red | duelLaunchLob, netApplyHit |
| `ev` | 1976 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1977 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1978 | 2 | escena, eventos | resetMatchEventos, create |
| `g6Desc` | 16551 | 2 | otros, tutorial | g6Reset, tickG6 |
| `g6Released` | 16567 | 2 | otros, tutorial | g6Reset, tickG6 |
| `g6Smash` | 16560 | 2 | otros, tutorial | g6Reset, tickG6 |
| `g8DescDone` | 17528 | 2 | escena, otros | create, tickG8 |
| `g8PushShown` | 17534 | 2 | bot, escena | create, applyBotShot |
| `g8ZoneDone` | 17530 | 2 | escena, otros | create, tickG8 |
| `g9cBotTweensPaused` | 17909 | 2 | escena, tutorial | create, g9cRivalStill |
| `g9RacketLandedAt` | 17774 | 2 | otros, tutorial | resetPointTutorialRest, tickG9 |
| `guideCheckObjs` | 18978 | 2 | otros, tutorial | resetMatchGuideUi, keepCheckBehind |
| `lastActorBySide` | 1418 | 2 | escena, golpes | recordHit, create |
| `legendDropHitUntil` | 1547 | 2 | escena, poderes | create, legendFinish |
| `lessonAsked` | 497 | 2 | escena, otros | init, lessonOnFeed |
| `lessonStep` | 495 | 2 | escena, golpes | init, lessonPlayerHit |
| `netLastState` | 1297 | 2 | escena, red | create, netSendState |
| `netPingAt` | 22216 | 2 | escena, red | create, netPingTick |
| `netPlacedAt` | 1281 | 2 | escena, saque | create, placeForServe |
| `netPtOff` | 1291 | 2 | escena, red | create, netResume |
| `netRtt` | 22215 | 2 | escena, red | create, netOnPong |
| `netStopRepeat` | 1289 | 2 | escena, red | create, netSendState |
| `perfectStreak` | 1611 | 2 | escena, golpes | create, playerHit |
| `rallyDanger` | 1585 | 2 | escena, puntos | create, drawRallyDanger |
| `remoteComboActor` | 1828 | 2 | combo, red | netRemoteComboPause, clearRemoteComboPause |
| `remoteComboFrozen` | 23865 | 2 | combo, red | netRemoteComboPause, resumeRemoteComboFrozen |
| `remoteComboFx` | 23836 | 2 | combo, red | netRemoteComboPause, clearRemoteComboFx |
| `rivalActors` | 637 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 638 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 3282 | 2 | escena, tutorial | create, resetPointTutorialRest |
| `rivalRingGold` | 1617 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1679 | 2 | combo, escena | botComboContact, stageCamera |
| `serveControlsOn` | 417 | 2 | escena, saque | init, setServeUi |
| `skyBallHidden` | 2837 | 2 | poderes, saque | skyLaunch, placeForServe |
| `smashFlightEl` | 1489 | 2 | escena, golpes | create, setSmashFlight |
| `spDefVel` | 15784 | 2 | otros, tutorial | resetPointTutorial, tickDefSpecial |
| `spinCamOut` | 1677 | 2 | escena, golpes | playerHit, stageCamera |
| `tornadoImg` | 1530 | 2 | escena, poderes | create, tickHurricaneLift |
| `tutPointsWon` | 492 | 2 | escena, puntos | init, pointTo |
| `winGoalShown` | 15720 | 2 | puntos, tutorial | resetMatchTutorial, startPoint |
| `guideHand` | 413 | 11 | tutorial | resetMatchGuideUi, tickGuide |
| `g7DuelMsg` | 17410 | 6 | tutorial | g7Reset, g7DuelTick |
| `g7DuelDim` | 17413 | 5 | tutorial | g7Reset, g7DuelTick |
| `g4Clock` | 18273 | 4 | tutorial | g4Reset, g4ClockStart, g4ClockDone, g4Special |
| `g4Pulse` | 18274 | 4 | otros | tickG4 |
| `g7Hold` | 17077 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `g7Vel` | 17078 | 4 | tutorial | g7Reset, g7HoldBall, g7Release, g7Dash |
| `l2AimPause` | 273 | 4 | tutorial | l2AimStart, l2AimTick, l2AimRelease, resetPointTutorial |
| `l2Freeze` | 256 | 4 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial, tickGuide |
| `lobCurve` | 1439 | 4 | golpes | playerHit |
| `rallyStillT` | 19598 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 1630 | 3 | escena | preload, init, create |
| `autoContactT` | 3185 | 3 | otros | autoMoveVector |
| `birdPerch` | 3801 | 3 | otros | drawCourt, launchBird |
| `botChargeMove` | 15393 | 3 | bot | botChargeTick |
| `botChargeStill` | 15392 | 3 | bot | botChargeTick |
| `botDashFx` | 1308 | 3 | escena | stageRival |
| `botDefTrace` | 13289 | 3 | bot | botDefLog, botDefLogDecision |
| `chargeFullAt` | 1469 | 3 | golpes | toggleCharge, updateCharge, playerHit |
| `chargeSnd` | 1624 | 3 | golpes | toggleCharge, stopCharge |
| `comboAbsorbAt` | 1838 | 3 | combo | comboCharge, comboReady, comboReset |
| `comboReadyBurstToken` | 1831 | 3 | combo | comboActivate, comboReset, comboReadyBurst |
| `comboTapAt` | 4330 | 3 | golpes | hitTap |
| `comboWhiteToken` | 1829 | 3 | combo | comboWhitePulse, comboReadyBurst, clearComboWhite |
| `g7DuelMsg2` | 17411 | 3 | tutorial | g7Reset, g7DuelTick |
| `g7PauseAt` | 17409 | 3 | tutorial | g7DuelTick |
| `guideBotPose` | 404 | 3 | tutorial | resetMatchGuideUi, guideHits, tickGuide |
| `guideMove` | 251 | 3 | tutorial | resetMatchTutorial, tickGuide |
| `guideNotice` | 416 | 3 | tutorial | l2AimTick, resetMatchTutorial, tickGuide |
| `guideZonePts` | 412 | 3 | tutorial | resetMatchGuideUi, tickGuide |
| `guideZoneSuccess` | 18979 | 3 | tutorial | resetMatchGuideUi, guideCheck |
| `l2AimClock` | 276 | 3 | tutorial | l2AimStart, l2AimTick, l2AimRelease |
| `l2Running` | 264 | 3 | tutorial | resetMatchTutorial, l2Dash, resetPointTutorial |
| `legendGrow` | 1545 | 3 | poderes | tickLegend, legendEnd |
| `lobOwner` | 1356 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 1433 | 3 | escena | create, stageCamera |
| `netBotDash` | 1306 | 3 | red | netBotTick, netApplyAction |
| `rallyZeroT` | 19600 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 1397 | 3 | golpes | remateHit, endRemateFall, aerialDefensiveSwing |
| `rivalKits` | 712 | 3 | escena | preload |
| `rivalSpriteOn` | 1603 | 3 | golpes | rivalChargeFx |
| `serveAutoOnce` | 3183 | 3 | saque | tickServeClock |
| `serveDirect` | 1431 | 3 | saque | resetPointServe, onServeButton, executeServe |
| `slowDimA` | 7405 | 3 | poderes | resetMatchSlowDash, updateSlowDash |
| `spDefRunning` | 15785 | 3 | tutorial | resetPointTutorial, spDefDash |
| `spHoldAt` | 15794 | 3 | otros | tickDefSpecial, tickScripted |
| `allyKit` | 713 | 2 | escena | preload |
| `allyName` | 639 | 2 | escena | init |
| `apocJoyHidden` | 9420 | 2 | poderes | apocHideUi |
| `autoChargeWant` | 3186 | 2 | otros | autoTick |
| `ballHidden` | 2835 | 2 | escena | create, stageBall |
| `ballPulseAt` | 18954 | 2 | otros | tickBallPulse |
| `botChargeUsed` | 15391 | 2 | bot | botChargeTick |
| `botHoldBall` | 5947 | 2 | bot | botDefHeld |
| `botPoseHeld` | 402 | 2 | tutorial | tickGuide |
| `botPoseLocked` | 17965 | 2 | tutorial | g8Reset, tickGuide |
| `botRemate` | 1401 | 2 | bot | startBotRemate, endBotRemate |
| `chargeSpriteOn` | 1602 | 2 | golpes | toggleCharge, renderCharge |
| `comboControlsHidden` | 1823 | 2 | combo | startComboPause, clearComboPause |
| `comboFullAt` | 1837 | 2 | combo | comboCharge, comboReset |
| `comboGesturePerfect` | 1804 | 2 | combo | startComboPause, tickComboPause |
| `comboGestureSub` | 1825 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboGestureTitle` | 1824 | 2 | tutorial | showComboGestureTutorial, hideComboGestureTutorial |
| `comboPause` | 1706 | 2 | combo | startComboPause, clearComboPause |
| `comboReadyGlow` | 1833 | 2 | combo | startComboReadyGlow, stopComboReadyGlow |
| `contactClock` | 1467 | 2 | escena | create, stageBall |
| `defDimState` | 6953 | 2 | ui | defDim |
| `diagPausedLogged` | 22278 | 2 | escena | stagePause |
| `duelCtl` | 458 | 2 | duelo | duelControls |
| `duelFrozen` | 1330 | 2 | duelo | duelLaunchLob, releaseDuelActors |
| `duelHidden` | 436 | 2 | duelo | duelHideButtons |
| `duelHudK` | 1339 | 2 | duelo | duelHudSync |
| `duelZoomAmt` | 1338 | 2 | duelo | duelStart, duelCamera |
| `entering` | 2663 | 2 | otros | entranceWalk |
| `epicPoint` | 1327 | 2 | golpes | recordHit, playerHit |
| `flu` | 22269 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `g4HidBtns` | 18276 | 2 | tutorial | tickGuide |
| `g5Pulse` | 16140 | 2 | otros | tickG5 |
| `g5StunMsg` | 16148 | 2 | otros | tickG5 |
| `g6CamK` | 16562 | 2 | escena | stageCamera |
| `g6Used` | 16531 | 2 | tutorial | g6Mark, g6Reset |
| `g8At` | 17531 | 2 | otros | tickG8 |
| `g8DescTitle` | 408 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `g9cCtrlHidden` | 19428 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `g9cSkipAt` | 3366 | 2 | tutorial | resetPointTutorialRest |
| `guideDim` | 411 | 2 | tutorial | resetMatchTutorial, tickGuideDim |
| `guideRally` | 366 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideReadyAt` | 252 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideTapBox` | 415 | 2 | tutorial | resetMatchGuideUi, tickGuide |
| `guideText` | 407 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `guideZone` | 409 | 2 | tutorial | resetMatchTutorial, tickGuide |
| `l2AimPose` | 275 | 2 | tutorial | l2AimStart, l2AimRelease |
| `l2AimUntil` | 274 | 2 | tutorial | l2AimStart, l2AimTick |
| `lobOwnerRx` | 1357 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 1440 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 5918 | 2 | red | netSetup, netApplyAction |
| `netHoldUi` | 22062 | 2 | red | netHold, netHoldEnd |
| `netLungeAt` | 22183 | 2 | red | netRemoteLunge, netRemoteDefensive |
| `netRemateHoldUntil` | 23899 | 2 | red | netRemoteRemate |
| `netRemateOn` | 23799 | 2 | red | netRemoteRemate |
| `netRemateRing` | 23889 | 2 | red | netRemoteRemate |
| `netRemateT` | 23890 | 2 | red | netBotTick, netRemoteRemate |
| `prepBallHoldUntil` | 5920 | 2 | otros | startWings |
| `rallyZeroLogged` | 21792 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 1382 | 2 | golpes | startRemate, endRemate |
| `rematePoseAt` | 1392 | 2 | golpes | startRemate, tickRemate |
| `remateShot` | 1384 | 2 | golpes | remateHit |
| `ringGold` | 1600 | 2 | golpes | toggleCharge, renderCharge |
| `rival2Name` | 640 | 2 | escena | init |
| `rivalCueKey` | 4088 | 2 | combo | tickRivalComboCue, comboReset |
| `serveJumpState` | 1553 | 2 | saque | serveJump, tickServeJump |
| `shadowRun` | 6093 | 2 | poderes | startShadow, endShadowRun |
| `simClock` | 1463 | 2 | escena | create, stageSend |
| `simRealAt` | 1465 | 2 | escena | create, stageSend |
| `slowDash` | 7398 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `slowDim` | 7404 | 2 | poderes | resetMatchSlowDash, updateSlowDash |
| `smashImpactBounced` | 1490 | 2 | golpes | setSmashFlight, bounceFx |
| `spPulseAt` | 15790 | 2 | otros | tickScripted |
| `tornadoSnd` | 12974 | 2 | otros | tornadoSndStart, tornadoSndStop |
| `ultiSeenAt` | 1516 | 2 | poderes | ultiStart, ultiTick |
| `wdKey` | 21795 | 2 | poderes | ballWatchdog |
| `allyBrain` | 704 | 1 | escena | create |
| `allyDefKey` | 726 | 1 | 2v2 | allyDefensiveCheck |
| `allyTossAt` | 677 | 1 | puntos | startPoint |
| `ambientClock` | 15850 | 1 | escena | create |
| `ambienteFrame` | 1629 | 1 | otros | drawCourt |
| `ambienteKey` | 1627 | 1 | otros | drawCourt |
| `apocHidden` | 9419 | 1 | poderes | apocHideUi |
| `apocHudWas` | 9421 | 1 | poderes | apocHideUi |
| `aura` | 1594 | 1 | escena | create |
| `autoAbilFor` | 3188 | 1 | otros | autoTick |
| `autoAimAt` | 3179 | 1 | otros | autoTick |
| `autoBtn` | 3172 | 1 | escena | create |
| `autoGap` | 3180 | 1 | otros | autoMoveVector |
| `backWall` | 1459 | 1 | otros | drawCourt |
| `ball` | 425 | 1 | escena | create |
| `ballPulse` | 18953 | 1 | otros | tickBallPulse |
| `baseScrollX` | 500 | 1 | ui | layout |
| `board` | 1842 | 1 | ui | createHud |
| `botAura` | 1350 | 1 | escena | create |
| `botChargeKey` | 15390 | 1 | bot | botChargeTick |
| `botComboSlowUntil` | 4119 | 1 | combo | botComboContact |
| `botDefLogHead` | 13290 | 1 | bot | botDefLog |
| `botEmotes` | 1502 | 1 | escena | preload |
| `botHoldUntil` | 5946 | 1 | bot | botDefHeld |
| `botProd` | 1411 | 1 | escena | init |
| `botRank` | 1946 | 1 | escena | init |
| `botRollKey` | 14823 | 1 | bot | botSmashRoll |
| `botRollWant` | 14824 | 1 | bot | botSmashRoll |
| `botServeY` | 1573 | 1 | puntos | startPoint |
| `botSuperSmashAt` | 13386 | 1 | bot | showBotSuperSmash |
| `chargeAt` | 1470 | 1 | golpes | updateCharge |
| `chargeAura` | 1607 | 1 | escena | create |
| `chargeKind` | 1620 | 1 | escena | create |
| `chargeMeter` | 1606 | 1 | escena | create |
| `chargeRing` | 1604 | 1 | escena | create |
| `chargeSparks` | 1608 | 1 | escena | create |
| `chargeSprite` | 1621 | 1 | escena | create |
| `cine` | 1477 | 1 | escena | create |
| `coach` | 486 | 1 | escena | create |
| `colorStyle` | 21357 | 1 | escena | create |
| `comboActivatedAt` | 1694 | 1 | combo | comboActivate |
| `comboGestureHand` | 1826 | 1 | tutorial | hideComboGestureTutorial |
| `comboGestureScore` | 1806 | 1 | combo | tickComboPause |
| `comboHud` | 1683 | 1 | ui | createHud |
| `comboNoFigure` | 1808 | 1 | combo | tickComboPause |
| `comboSpinBulgeLast` | 1811 | 1 | golpes | playerHit |
| `controlsBackdrop` | 1840 | 1 | ui | layout |
| `controlsDim` | 13028 | 1 | ui | setControlsDim |
| `dashBtn` | 432 | 1 | escena | create |
| `dashFx` | 1455 | 1 | escena | create |
| `defHoldUntil` | 5916 | 1 | poderes | activateDash |
| `diag` | 22267 | 1 | red | netSetup |
| `diagDef` | 22276 | 1 | red | netRemoteDefensive |
| `dizzy` | 1631 | 1 | escena | create |
| `dizzyP` | 1633 | 1 | escena | create |
| `doubles` | 633 | 1 | escena | init |
| `dropZeroFx` | 1427 | 1 | escena | create |
| `duelAimPin` | 10600 | 1 | duelo | duelAimStart |
| `duelCamMid` | 1342 | 1 | duelo | duelStart |
| `duelTestBtn` | 3176 | 1 | escena | create |
| `duo` | 642 | 1 | escena | init |
| `elementFx` | 1425 | 1 | escena | create |
| `emotes` | 478 | 1 | escena | create |
| `energyCine` | 1519 | 1 | escena | create |
| `energyImpact` | 1526 | 1 | escena | create |
| `evMap` | 1975 | 1 | escena | init |
| `fire` | 1481 | 1 | escena | create |
| `fluStarved` | 22271 | 1 | red | netBotTick |
| `g6BotStun` | 16564 | 1 | otros | tickG6 |
| `g6TakenMsg` | 16663 | 1 | otros | tickG6 |
| `g6UiHidden` | 16539 | 1 | tutorial | g6HideUi |
| `g9cAimedShot` | 17930 | 1 | tutorial | g9cAssureReturn |
| `g9cRivalPose` | 406 | 1 | tutorial | g9cFreezeRivalPose |
| `g9PowerOk` | 1539 | 1 | otros | liveAbilityTick |
| `ghosts` | 1480 | 1 | escena | create |
| `guide` | 250 | 1 | escena | init |
| `guideFooterDim` | 19438 | 1 | tutorial | tickGuideUiDim |
| `guideUiDim` | 19426 | 1 | tutorial | resetMatchTutorial |
| `hitDbg` | 636 | 1 | escena | create |
| `hud` | 1682 | 1 | ui | createHud |
| `hurDash` | 1457 | 1 | escena | create |
| `inferno` | 1479 | 1 | escena | create |
| `initData` | 1943 | 1 | escena | init |
| `intro2v2` | 2665 | 1 | escena | init |
| `joy` | 431 | 1 | escena | create |
| `keys` | 507 | 1 | escena | create |
| `l1WaitAt` | 365 | 1 | tutorial | tickGuide |
| `l2FreezeAt` | 266 | 1 | tutorial | tickGuide |
| `l2ServeAt` | 270 | 1 | tutorial | resetPointTutorial |
| `lesson` | 494 | 1 | escena | init |
| `likeQueue` | 1949 | 1 | escena | init |
| `liveLock` | 1537 | 1 | otros | liveAbilityTick |
| `liveLockAt` | 1540 | 1 | otros | liveAbilityTick |
| `lob` | 1354 | 1 | escena | create |
| `lobMarker` | 1419 | 1 | escena | create |
| `lobVignette` | 1474 | 1 | escena | create |
| `missions` | 732 | 1 | escena | create |
| `net` | 1269 | 1 | escena | init |
| `net2BotSend` | 698 | 1 | escena | create |
| `net2HostHitAt` | 702 | 1 | red | netFlushHit |
| `net2MateEl` | 7524 | 1 | red | net2ApplyAction |
| `net2Rem` | 696 | 1 | escena | create |
| `net2ServeCache` | 679 | 1 | red | net2ServerIsHost |
| `netPrev` | 1298 | 1 | red | netSendState |
| `netRemateCz` | 23897 | 1 | red | netRemoteRemate |
| `netRemateDur` | 23891 | 1 | red | netRemoteRemate |
| `netRemateLabel` | 1403 | 1 | red | netRemoteRemate |
| `netStateAt` | 1278 | 1 | red | netSendState |
| `netTestOn` | 1341 | 1 | saque | placeForServe |
| `netView` | 1494 | 1 | otros | drawCourt |
| `passiveAgility` | 515 | 1 | escena | create |
| `passivePrecision` | 516 | 1 | escena | create |
| `passiveResistOn` | 522 | 1 | escena | create |
| `passiveSpin` | 520 | 1 | escena | create |
| `passiveStrength` | 518 | 1 | escena | create |
| `pets` | 423 | 1 | escena | create |
| `player` | 421 | 1 | escena | create |
| `pointStats` | 1417 | 1 | escena | create |
| `powerFooterDim` | 19439 | 1 | poderes | tickPowerUiDim |
| `racketArrow` | 21455 | 1 | poderes | drawRacketArrow |
| `rallyCountdown` | 1584 | 1 | escena | create |
| `rallyZeroAt` | 21794 | 1 | puntos | tickRallyClock |
| `rivalAura` | 1615 | 1 | escena | create |
| `rivalChargeKind` | 1622 | 1 | escena | create |
| `rivalChargeSprite` | 1623 | 1 | escena | create |
| `rivalComboBtn` | 3280 | 1 | escena | create |
| `rivalCover` | 809 | 1 | 2v2 | doublesTick |
| `rivalLevel` | 420 | 1 | escena | init |
| `rivalPick` | 644 | 1 | escena | init |
| `rivalRing` | 1616 | 1 | escena | create |
| `rivalSparks` | 1613 | 1 | escena | create |
| `rtestAimed` | 17875 | 1 | otros | tickG9c |
| `score` | 430 | 1 | escena | create |
| `serveAI` | 1568 | 1 | escena | create |
| `serveAim` | 1593 | 1 | escena | create |
| `serveBox` | 1564 | 1 | saque | computeServeBox |
| `serveClockText` | 1581 | 1 | escena | create |
| `serveCountdown` | 1583 | 1 | escena | create |
| `serveCtl` | 1567 | 1 | escena | create |
| `serveNormalBtn` | 1591 | 1 | escena | create |
| `server` | 510 | 1 | saque | placeForServe |
| `serveSpinBtn` | 1592 | 1 | escena | create |
| `serveTag` | 1429 | 1 | escena | create |
| `serveZone` | 1575 | 1 | puntos | startPoint |
| `sideScoreMarker` | 479 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 480 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 3392 | 1 | escena | create |
| `skyHidden` | 9414 | 1 | poderes | skyHideUi |
| `skyMeBtn` | 3174 | 1 | escena | create |
| `slowMo` | 1386 | 1 | poderes | setSlowMo |
| `smashBtn` | 433 | 1 | escena | create |
| `smashDim` | 21014 | 1 | golpes | rivalSmashDim |
| `smashEl` | 1487 | 1 | escena | create |
| `smashGlow` | 7521 | 1 | escena | create |
| `smoke` | 1423 | 1 | escena | create |
| `spectatorsCheer` | 12395 | 1 | otros | drawCourt |
| `stunFog` | 3175 | 1 | escena | create |
| `stunLockOn` | 1532 | 1 | escena | stagePlayer |
| `surrenderBtn` | 434 | 1 | escena | create |
| `testBtn` | 3173 | 1 | escena | create |
| `timingRing` | 1610 | 1 | escena | create |
| `tornado` | 1528 | 1 | escena | create |
| `tossFromDy` | 1555 | 1 | saque | beginToss |
| `tutMissions` | 488 | 1 | escena | init |
| `tutMissionsRequired` | 490 | 1 | escena | init |
| `tutorial` | 484 | 1 | escena | init |
| `tutorialBetMissAt` | 12392 | 1 | puntos | tutorialGuardPoint |
| `vertDir` | 505 | 1 | escena | stagePlayer |
| `vertSince` | 506 | 1 | escena | stagePlayer |
| `wallFx` | 1460 | 1 | escena | create |
| `windSphere` | 1541 | 1 | escena | create |
| `zone` | 512 | 1 | escena | create |
| `zoneFx` | 524 | 1 | escena | create |
| `zoneLevels` | 513 | 1 | escena | create |
| `zoneLook` | 526 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `autoAim`, `comboNameAt`, `starGlows`, `defFailAt`, `defFailText`, `iceTrails`, `uiFade`, `g8PausedPlayerSprites`, `g8PausedRivalSprites`, `frameData`, `pickingRackets`, `pickupVanish`, `diag2`, `netDiag`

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
