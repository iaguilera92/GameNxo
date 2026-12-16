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
| el saque / golpes / puntos | `rally/ServeFlowCtl.ts` (saque) · `rally/HitsCtl.ts` (golpes, playerHit) · `rally/PointsCtl.ts` (startPoint, botes, pointTo, fin) · `rally/HitFxCtl.ts` (efectos) · `rally/ChargeCtl.ts` (tiro cargado, botones) · `rally/RemateCtl.ts` (tu remate) | ✔ paso 14 |
| tus DEFENSIVOS (SOMBRA, SUPERSALTO, ALAS, PATINAJE, PARPADEO, RAYO, DASH) | `powers/UserDefensiveCtl.ts` | ✔ paso 15 |
| tu ESPECIAL / SMASH, impactos, RESISTENCIA | `powers/SmashImpactCtl.ts` | ✔ paso 15 |
| el dibujo de la cancha, personajes y mascotas | `render/MatchView.ts` | ✔ paso 15 |
| qué se ve / opacidad / realce | `ui/UiArbiter.ts` (los demás solo hacen set/release) | pendiente: hoy en `MatchScene.ts` |
| lo que el partido le pregunta al tutorial | `tutorial/TutorialHooks.ts` (interfaz + NO_TUTORIAL) · `tutorial/TutorialDirector.ts` | ✔ paso 5 |
| un nivel del tutorial | `tutorial/levels/L<n>.ts` | ✔ L1, L2, Scripted (nivel 3), L4, L5, L6, L7, L8, SmashFlow (5 y 6) y GuideShared (varios niveles) (paso 6); el 9, hoy en `MatchScene.ts` |
| ancho de la cancha (HALF_W, Y_MIN, Y_MAX, setLane) | `match/lane.ts` | ✔ paso 6 |
| el COMBO | `combo/ComboCtl.ts` (barra, activación, pausa) · `combo/ComboGesture.ts` (figura, dedo, mira) · `combo/ComboSplit.ts` (pantalla dividida) · `combo/RemoteComboCtl.ts` (COMBO del bot y online) · `combo/RivalAgilityCtl.ts` | ✔ paso 8 |
| el DUELO EN LA RED | `duel/DuelCtl.ts` (usuario, bot y online) | ✔ paso 11 |
| el 2v2 sin red (aliado, rival que no recibe) | `doubles/DoublesCtl.ts` · la red 2v2 (`net2*`) sigue en `MatchScene.ts` | ✔ paso 11 |
| el rival bot (moverse, golpe, saque, DEFENSIVOS) | `bot/BotDriver.ts` · su remate: `bot/BotRemateCtl.ts` · su cuadro (ai.speed): `stageRival` en `MatchScene.ts` | ✔ paso 12 |
| un poder / una ULTI | `powers/<Nombre>Ctl.ts` | ✔ paso 9 |
| la red | `net/NetLinkCtl.ts` (conexión, envío, ping) · `net/NetRivalCtl.ts` (rival online en la cancha) · `net/NetRemotePowersCtl.ts` (sus poderes y cinemáticas) · `net/Net2Ctl.ts` (2v2 en red) | ✔ paso 13 |

## Estado compartido (MatchState)

`phase`, `server`, `serving`, `bounces`, `faults` viven en `match/MatchState.ts` (`m.state`): se leen libre (`m.phase`…) y se escriben
SOLO con sus setters (`m.state.setPhase(p, 'quién')`, `setServing`, `setBounces`, `setFaults`, `addFault`, `setServer`). `lastHitter` se
escribe con `recordHit`. Banderas del golpe en vuelo (`infernoFlight`, `superFlight`, `dashHit`, `netHit`…): `match/ShotFlags.ts` (`m.shot`). ✔ paso 10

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

Medido: 2026-12-16 · campos: **401** · con 3+ temas (puntos calientes): **44** · sin escrituras (solo se leen o se inicializan): 59

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `rivalChargeT` | 984 | 19 | **bot, duel, escena, net, powers** | create, stageRival, BotDriver.botChargeTick, DuelCtl.duelStart, DuelCtl.duelChargeFx, DuelCtl.duelEnd … (+3) |
| `serveClock` | 949 | 9 | **duel, escena, poderes, rally, tutorial** | create, devSkyTest, devSkyMeTest, DuelCtl.devDuelTest, PointsCtl.startPoint, ServeFlowCtl.executeServe … (+2) |
| `bot` | 221 | 8 | **bot, escena, net, otros, rally** | pickRival, create, asBot, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `maxLob` | 752 | 6 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, PointsCtl.checkBackWall, L4.tickG4 |
| `maxLobWide` | 754 | 5 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, L4.tickG4 |
| `ai` | 226 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `brain` | 224 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `comboArmed` | 1059 | 6 | **combo, powers, rally, tutorial** | startComboAgilityCine, ComboCtl.comboActivate, ComboCtl.comboReset, SmashImpactCtl.playerImpact, HitsCtl.playerHit, L9c.tickG9c |
| `diagStateAt` | 5611 | 6 | **duel, escena, net, red-diag** | fluPause, DuelCtl.tickDuel, NetDiag.diagReset, NetLinkCtl.netSetup |
| `duelDefend` | 650 | 6 | **bot, duel, escena, rally** | create, BotDriver.botHit, DuelCtl.duelLaunchLob, DuelCtl.botDuelLunge, HitsCtl.playerHit, ServeFlowCtl.placeForServe |
| `smashArmed` | 675 | 6 | **escena, powers, rally, tutorial** | create, SmashImpactCtl.disarmUnusedSmash, SmashImpactCtl.activateSmash, HitsCtl.playerHit, L4.g4Special, L5.g5Special |
| `defensiveFxUntil` | 3764 | 5 | **net, otros, powers, rally** | alignDefensiveContact, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, SmashImpactCtl.forcedHit, HitFxCtl.hitFx |
| `autoPlay` | 2261 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 665 | 9 | **duel, escena, powers** | create, stageCine, stageTime, DuelCtl.duelIntroEnd, DuelCtl.tickDuel, DuelCtl.duelEnd … (+3) |
| `smashSnd` | 309 | 9 | **powers, rally, tutorial** | SmashImpactCtl.disarmUnusedSmash, SmashImpactCtl.activateSmash, HitsCtl.playerHit, PointsCtl.resetPointSmash, L4.g4Special, L5.g5Special |
| `botRemateRoll` | 724 | 8 | **bot, rally, tutorial** | BotRemateCtl.canBotStartRemate, BotRemateCtl.botRemateSteer, BotRemateCtl.botSuperSmashSpot, ServeFlowCtl.placeForServe, L5.tickG5, L7.tickG7 … (+1) |
| `netDeferred` | 669 | 8 | **escena, net, powers** | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndRemoteCine, NetRemotePowersCtl.netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `netRemoteCine` | 629 | 8 | **escena, net, powers** | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndRemoteCine, NetRemotePowersCtl.netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `returnShove` | 1016 | 8 | **net, powers, rally** | Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, ZoneCtl.resetPointZone, HitsCtl.recordHit, HitsCtl.playerHit, PointsCtl.checkBackWall … (+1) |
| `serveLet` | 945 | 7 | **escena, net, rally** | create, stageBall, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, ServeFlowCtl.resetPointServe, ServeFlowCtl.executeServe … (+1) |
| `serveNetLoss` | 947 | 7 | **escena, net, rally** | create, stageBall, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, ServeFlowCtl.resetPointServe, ServeFlowCtl.executeServe |
| `diagCause` | 5613 | 6 | **net, rally, red-diag** | NetDiag.diagReset, NetDiag.diagTick, NetRivalCtl.netAnchor, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `missionShot` | 430 | 6 | **escena, rally, tutorial** | create, HitsCtl.recordHit, HitsCtl.chooseShotTarget, HitsCtl.hitRewards, HitsCtl.playerHit, L4.tickG4 |
| `paused` | 240 | 6 | **escena, net, ui** | create, openSurrender, closeSurrender, NetLinkCtl.netHold, NetLinkCtl.netHoldEnd |
| `comboBlockHeld` | 1161 | 5 | **combo, escena, powers** | create, ComboCtl.comboReset, ComboCtl.startComboPause, ComboCtl.clearComboPause, SmashImpactCtl.playerImpact |
| `comboResponseSoundPending` | 1061 | 5 | **combo, powers, rally** | ComboCtl.comboActivate, ComboCtl.comboReset, SmashImpactCtl.playerImpact, HitsCtl.lungeShot, HitsCtl.playerHit |
| `dashRun` | 782 | 5 | **escena, powers, rally** | create, UserDefensiveCtl.startDashSprint, UserDefensiveCtl.updateDashSprint, RemateCtl.aerialDefensiveSwing |
| `duelLungeRoll` | 654 | 5 | **duel, escena, rally** | create, DuelCtl.duelLaunchLob, DuelCtl.botDuelLunge, ServeFlowCtl.placeForServe |
| `duelUsed` | 644 | 5 | **duel, escena, rally** | create, DuelCtl.devDuelTest, DuelCtl.duelStart, DuelCtl.netRemoteDuelStart, ServeFlowCtl.placeForServe |
| `fluSkip` | 667 | 5 | **duel, escena, red-diag** | create, fluPause, DuelCtl.tickDuel, NetDiag.fluTick |
| `net2MateArmed` | 3091 | 5 | **escena, net, rally** | create, Net2Ctl.net2ApplyAction, PointsCtl.resetPointNet |
| `netRivalArmed` | 3087 | 5 | **escena, net, rally** | create, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction, PointsCtl.resetPointNet |
| `playerDizzy` | 1008 | 5 | **powers, rally, render** | SkyCtl.skyLaunch, SmashImpactCtl.playerImpact, RemateCtl.stunRescueStart, MatchView.renderActors |
| `remateWhiffed` | 711 | 5 | **escena, rally, tutorial** | stageLob, RemateCtl.cancelRemateForSmash, RemateCtl.remateHit, ServeFlowCtl.placeForServe, Scripted.spBotShot |
| `superArmed` | 740 | 5 | **escena, powers, rally** | create, stageLob, SmashImpactCtl.disarmUnusedSmash, SmashImpactCtl.activateSmash, HitsCtl.playerHit |
| `botHitsPoint` | 3629 | 4 | **bot, rally, tutorial** | BotDriver.botHit, HitsCtl.recordHit, PointsCtl.tutorialGuardPoint, L6.tickG6 |
| `netBallCatch` | 602 | 4 | **escena, net, rally** | stageBall, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netSnap` | 598 | 4 | **escena, net, rally** | create, NetRivalCtl.netBotTick, NetRivalCtl.netSlide, ServeFlowCtl.placeForServe |
| `rallyForcedShot` | 957 | 4 | **net, puntos, rally** | resetRallyClock, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, HitsCtl.recordHit |
| `botServeFaultPlanned` | 940 | 3 | **bot, escena, rally** | create, BotDriver.planBotServe, ServeFlowCtl.executeServe |
| `comboResistUntil` | 1067 | 3 | **combo, powers, rally** | ComboCtl.comboReset, SmashImpactCtl.playerImpact, HitsCtl.playerHit |
| `rivalComboArmed` | 2371 | 3 | **combo, escena, tutorial** | create, RemoteComboCtl.releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 405 | 3 | **bot, powers, rally** | BotDriver.botHit, UltiCtl.botUlti, PointsCtl.startPoint |
| `skinSwapping` | 1284 | 3 | **combo, escena, otros** | create, toggleSkinPicker, RemoteComboCtl.toggleRivalComboPicker |
| `netApplying` | 589 | 12 | doubles, net | DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, Net2Ctl.net2ApplyHit, NetLinkCtl.netApplyPoint, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction |
| `netLastMsgAt` | 5588 | 7 | escena, net | create, Net2Ctl.net2OnState, NetLinkCtl.netSetup, NetLinkCtl.netResume |
| `netRemote` | 614 | 7 | net, powers | NetLinkCtl.netSetup, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRemotePowersCtl.netEndBotFly, NetRemotePowersCtl.netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 4152 | 6 | bot, tutorial | moveToGuidedServeRest, BotDriver.steerBotToBall, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 423 | 5 | doubles, rally | DoublesCtl.allyDefensiveCheck, DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `dropZeroBack` | 3607 | 5 | escena, rally | stageBall, HitsCtl.recordHit, PointsCtl.checkDropZeroBack, PointsCtl.pointTo |
| `netRivalSmashEl` | 826 | 5 | escena, net | create, Net2Ctl.net2ApplyAction, NetRemotePowersCtl.netRemoteSmashCine, NetRivalCtl.netApplyAction |
| `remateRescue` | 728 | 5 | powers, rally | RacketLostCtl.recoverRacket, RemateCtl.remateRescueStart, RemateCtl.stunRescueStart, ServeFlowCtl.placeForServe |
| `shotsThisPoint` | 307 | 5 | rally, tutorial | feedLessonBall, HitsCtl.recordHit, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `allyDash` | 422 | 4 | doubles, rally | DoublesCtl.allyMove, DoublesCtl.allyDefensive, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `allyRemote` | 395 | 4 | escena, net | create, Net2Ctl.net2MateAway, Net2Ctl.net2Promoted, Net2Ctl.net2MateBack |
| `autoServeT` | 2271 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 831 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 967 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `chargeFull` | 968 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `comboAgilityDive` | 1063 | 4 | combo, rally | startComboAgilityCine, ComboCtl.comboActivate, ComboCtl.comboReset, HitsCtl.playerLunge |
| `comboGestureAim` | 1172 | 4 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.lungeShot, HitsCtl.playerHit |
| `comboReadyPending` | 1179 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboReady, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `dropZeroCameBack` | 3609 | 4 | escena, rally | stageBall, PointsCtl.startPoint, PointsCtl.handleBounce |
| `netBotLockUntil` | 618 | 4 | escena, net | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRivalCtl.netRemoteLunge |
| `netForceAuthority` | 591 | 4 | poderes, rally | ballWatchdog, ServeFlowCtl.tossFault |
| `netRemateGrade` | 5830 | 4 | net, rally | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netWeak` | 5590 | 4 | escena, net | create, NetLinkCtl.netHold, NetLinkCtl.netSignalTick |
| `playerCombo` | 1056 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboActivate, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `rallyOutMarkPending` | 959 | 4 | escena, rally | create, stageBall, HitsCtl.recordHit, PointsCtl.startPoint |
| `rallyRemaining` | 956 | 4 | net, puntos | resetRallyClock, tickRallyClock, NetRivalCtl.netApplyAction |
| `resistAura` | 3347 | 4 | escena, powers | create, SmashImpactCtl.resistAuraFx, SmashImpactCtl.resistShieldClear, SmashImpactCtl.resistShieldBurst |
| `wdAt` | 5528 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `botDefTry` | 331 | 3 | escena, rally | stageRival, HitsCtl.recordHit, PointsCtl.pointTo |
| `charging` | 965 | 3 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboAgilitySide` | 1173 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboSpinSide` | 4210 | 3 | combo, rally | ComboCtl.tickComboPause, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboStrengthSide` | 1170 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `dialog` | 239 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 643 | 3 | duel, escena | create, DuelCtl.duelStart, DuelCtl.duelEnd |
| `duelCamK` | 658 | 3 | duel, escena | stageCamera, DuelCtl.duelCamera |
| `evServeKind` | 1320 | 3 | eventos, rally | resetMatchEventos, PointsCtl.startPoint, ServeFlowCtl.executeServe |
| `finaleBall` | 3601 | 3 | escena, rally | init, PointsCtl.stepFinaleBall, PointsCtl.pointTo |
| `lastDirAt` | 261 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `lessonAim` | 257 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1288 | 3 | escena, otros | likeData, init |
| `netBotFly` | 625 | 3 | bot, net | BotDriver.botFly, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndBotFly |
| `netPendingToss` | 627 | 3 | net, rally | NetLinkCtl.netResume, NetRivalCtl.netApplyAction, PointsCtl.startPoint |
| `netPlaced` | 595 | 3 | escena, rally | create, PointsCtl.pointTo, ServeFlowCtl.placeForServe |
| `netPrevSmp` | 600 | 3 | escena, net | create, NetRivalCtl.netBotTick, NetRivalCtl.netAnchor |
| `rallyElapsed` | 955 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateRecover` | 713 | 3 | escena, rally | stagePlayer, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `remoteComboUntil` | 1176 | 3 | combo, net | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause, NetLinkCtl.netSetup |
| `rivalChargeSnd` | 992 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2372 | 3 | combo, escena | create, RemoteComboCtl.toggleRivalComboPicker |
| `rivalSpinAim` | 2642 | 3 | bot, combo | BotDriver.applyBotShot, ComboCtl.startComboPause |
| `rivalTestPending` | 4208 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveHint` | 934 | 3 | escena, rally | create, ServeFlowCtl.showServeHint, ServeFlowCtl.hideServeHint |
| `skinPicker` | 2308 | 3 | escena, otros | create, toggleSkinPicker |
| `ally` | 344 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 734 | 2 | bot, escena | init, BotDriver.botHit |
| `botMissAt` | 3630 | 2 | rally, tutorial | PointsCtl.tutorialGuardPoint, L9c.tickG9c |
| `botName` | 215 | 2 | escena, net | init, NetLinkCtl.netSetup |
| `botNetPoint` | 732 | 2 | escena, rally | init, ServeFlowCtl.placeForServe |
| `botRemateGame` | 726 | 2 | bot, escena | create, BotRemateCtl.startBotRemate |
| `botRunTo` | 4144 | 2 | bot, escena | stageRival, BotDriver.steerBotToBall |
| `botServeFaults` | 939 | 2 | escena, rally | create, ServeFlowCtl.serviceFault |
| `comboSpinBulge` | 1169 | 2 | combo, rally | ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `coverKey` | 5479 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 657 | 2 | duel, net | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit |
| `ev` | 1316 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1317 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1318 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 4411 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 737 | 2 | escena, rally | create, HitsCtl.recordHit |
| `lessonAsked` | 255 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 253 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 612 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `netPingAt` | 5600 | 2 | escena, net | create, NetLinkCtl.netPingTick |
| `netPlacedAt` | 596 | 2 | escena, rally | create, ServeFlowCtl.placeForServe |
| `netPtOff` | 606 | 2 | escena, net | create, NetLinkCtl.netResume |
| `netRtt` | 5599 | 2 | escena, net | create, NetLinkCtl.netOnPong |
| `netStopRepeat` | 604 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `perfectStreak` | 977 | 2 | escena, rally | create, HitsCtl.hitRewards |
| `rallyDanger` | 954 | 2 | escena, puntos | create, drawRallyDanger |
| `rivalActors` | 347 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 348 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2370 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 983 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 1050 | 2 | combo, escena | stageCamera, RemoteComboCtl.botComboContact |
| `serveControlsOn` | 214 | 2 | escena, rally | init, ServeFlowCtl.setServeUi |
| `smashFlightEl` | 823 | 2 | escena, powers | create, SmashImpactCtl.setSmashFlight |
| `smashImpactBounced` | 824 | 2 | powers, rally | SmashImpactCtl.setSmashFlight, HitFxCtl.bounceFx |
| `spinCamOut` | 1048 | 2 | escena, rally | stageCamera, HitsCtl.playerHit |
| `tornadoImg` | 893 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 250 | 2 | escena, rally | init, PointsCtl.pointTo |
| `winGoalShown` | 4114 | 2 | rally, tutorial | PointsCtl.startPoint, TutorialDirector.resetMatch |
| `guideHand` | 210 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 4156 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `rallyStillT` | 4455 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 996 | 3 | escena | preload, init, create |
| `autoContactT` | 2273 | 3 | otros | autoMoveVector |
| `botDashFx` | 622 | 3 | escena | stageRival |
| `botDefTrace` | 3743 | 3 | bot | BotDriver.botDefLog, BotDriver.botDefLogDecision |
| `botPlan` | 941 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.catchBall |
| `chargeFullAt` | 802 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.updateCharge, HitsCtl.playerHit |
| `chargeSnd` | 990 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboTapAt` | 2713 | 3 | golpes | hitTap |
| `defBallHold` | 2949 | 3 | powers | UserDefensiveCtl.activateDash, UserDefensiveCtl.releaseDefHold |
| `guideNotice` | 213 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 209 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 4412 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 679 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 750 | 3 | escena | create, stageCamera |
| `lungeAt` | 3878 | 3 | rally | HitsCtl.playerLunge, HitsCtl.lungeShot, PointsCtl.resetPointRally |
| `netBotDash` | 620 | 3 | net | NetRivalCtl.netBotTick, NetRivalCtl.netApplyAction |
| `netNextSecond` | 593 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.serveLetCall, ServeFlowCtl.serviceFault |
| `rallyZeroT` | 4457 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 718 | 3 | rally | RemateCtl.remateHit, RemateCtl.endRemateFall, RemateCtl.aerialDefensiveSwing |
| `remateWhiffBlock` | 720 | 3 | rally | HitsCtl.checkHits, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `rivalKits` | 411 | 3 | escena | preload |
| `rivalSpriteOn` | 969 | 3 | golpes | rivalChargeFx |
| `serveReceiver` | 530 | 3 | rally | HitsCtl.recordHit, ServeFlowCtl.placeForServe |
| `_lastHitter` | 305 | 2 | rally | HitsCtl.recordHit, ServeFlowCtl.tossFault |
| `allyKit` | 412 | 2 | escena | preload |
| `allyName` | 349 | 2 | escena | init |
| `apocBallWatch` | 1979 | 2 | escena | stageRender |
| `autoChargeWant` | 2274 | 2 | otros | autoTick |
| `ballHidden` | 1977 | 2 | escena | create, stageBall |
| `ballPulseAt` | 4387 | 2 | otros | tickBallPulse |
| `botPoseHeld` | 204 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 4212 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 722 | 2 | bot | BotRemateCtl.startBotRemate, BotRemateCtl.endBotRemate |
| `comboGesturePerfect` | 1163 | 2 | combo | ComboCtl.startComboPause, ComboCtl.tickComboPause |
| `comboGestureSub` | 1175 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboGestureTitle` | 1174 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboPause` | 1069 | 2 | combo | ComboCtl.startComboPause, ComboCtl.clearComboPause |
| `contactClock` | 800 | 2 | escena | create, stageBall |
| `diagPausedLogged` | 5617 | 2 | escena | stagePause |
| `duelFrozen` | 652 | 2 | duel | DuelCtl.duelLaunchLob, DuelCtl.releaseDuelActors |
| `duelZoomAmt` | 660 | 2 | duel | DuelCtl.duelStart, DuelCtl.duelCamera |
| `entering` | 1961 | 2 | otros | entranceWalk |
| `epicPoint` | 649 | 2 | rally | HitsCtl.recordHit, HitsCtl.playerHit |
| `flu` | 5608 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 208 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 212 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 205 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 206 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 680 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 755 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 2952 | 2 | net | NetLinkCtl.netSetup, NetRivalCtl.netApplyAction |
| `netLungeAt` | 5596 | 2 | net | NetRemotePowersCtl.netRemoteDefensive, NetRivalCtl.netRemoteLunge |
| `netRemateHoldUntil` | 5828 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateOn` | 5801 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateRing` | 5824 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateT` | 5825 | 2 | net | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netBotTick |
| `prepBallHoldUntil` | 2954 | 2 | powers | UserDefensiveCtl.startWings |
| `rallyZeroLogged` | 5524 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 705 | 2 | rally | RemateCtl.startRemate, RemateCtl.endRemate |
| `remateShot` | 707 | 2 | rally | RemateCtl.remateHit |
| `remoteComboActor` | 1177 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause |
| `remoteComboFrozen` | 5813 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.resumeRemoteComboFrozen |
| `rival2Name` | 350 | 2 | escena | init |
| `rivalCueKey` | 2649 | 2 | combo | ComboCtl.comboReset, RemoteComboCtl.tickRivalComboCue |
| `shadowRun` | 2975 | 2 | powers | UserDefensiveCtl.startShadow, UserDefensiveCtl.endShadowRun |
| `simClock` | 796 | 2 | escena | create, stageSend |
| `simRealAt` | 798 | 2 | escena | create, stageSend |
| `wdKey` | 5527 | 2 | poderes | ballWatchdog |
| `allyBrain` | 403 | 1 | escena | create |
| `allyTossAt` | 387 | 1 | rally | PointsCtl.startPoint |
| `ambientClock` | 4146 | 1 | escena | create |
| `ambienteFrame` | 995 | 1 | render | MatchView.drawCourt |
| `ambienteKey` | 993 | 1 | render | MatchView.drawCourt |
| `aura` | 963 | 1 | escena | create |
| `autoAbilFor` | 2276 | 1 | otros | autoTick |
| `autoAimAt` | 2269 | 1 | otros | autoTick |
| `autoBtn` | 2262 | 1 | escena | create |
| `autoGap` | 2270 | 1 | otros | autoMoveVector |
| `backWall` | 792 | 1 | render | MatchView.drawCourt |
| `ball` | 222 | 1 | escena | create |
| `ballPulse` | 4386 | 1 | otros | tickBallPulse |
| `baseScrollX` | 258 | 1 | ui | layout |
| `board` | 1183 | 1 | ui | createHud |
| `botAura` | 671 | 1 | escena | create |
| `botComboSlowUntil` | 2655 | 1 | combo | RemoteComboCtl.botComboContact |
| `botEmotes` | 836 | 1 | escena | preload |
| `botProd` | 730 | 1 | escena | init |
| `botRank` | 1286 | 1 | escena | init |
| `botServeY` | 942 | 1 | rally | PointsCtl.startPoint |
| `botSuperSmashAt` | 3781 | 1 | bot | BotDriver.showBotSuperSmash |
| `chargeAura` | 973 | 1 | escena | create |
| `chargeKind` | 986 | 1 | escena | create |
| `chargeMeter` | 972 | 1 | escena | create |
| `chargeRing` | 970 | 1 | escena | create |
| `chargeSparks` | 974 | 1 | escena | create |
| `chargeSprite` | 987 | 1 | escena | create |
| `cine` | 808 | 1 | escena | create |
| `coach` | 244 | 1 | escena | create |
| `colorStyle` | 5438 | 1 | escena | create |
| `comboGestureScore` | 1165 | 1 | combo | ComboCtl.tickComboPause |
| `comboHud` | 1054 | 1 | ui | createHud |
| `comboNoFigure` | 1167 | 1 | combo | ComboCtl.tickComboPause |
| `controlsBackdrop` | 1181 | 1 | ui | layout |
| `dashBtn` | 229 | 1 | escena | create |
| `dashFx` | 783 | 1 | escena | create |
| `defHoldUntil` | 2950 | 1 | powers | UserDefensiveCtl.activateDash |
| `diag` | 5606 | 1 | net | NetLinkCtl.netSetup |
| `diagDef` | 5615 | 1 | net | NetRemotePowersCtl.netRemoteDefensive |
| `dizzy` | 997 | 1 | escena | create |
| `dizzyP` | 999 | 1 | escena | create |
| `doubles` | 343 | 1 | escena | init |
| `dropZeroFx` | 746 | 1 | escena | create |
| `duelCamMid` | 663 | 1 | duel | DuelCtl.duelStart |
| `duelTestBtn` | 2266 | 1 | escena | create |
| `duo` | 352 | 1 | escena | init |
| `elementFx` | 744 | 1 | escena | create |
| `emotes` | 236 | 1 | escena | create |
| `energyCine` | 872 | 1 | escena | create |
| `energyImpact` | 889 | 1 | escena | create |
| `evMap` | 1315 | 1 | escena | init |
| `fire` | 812 | 1 | escena | create |
| `fluStarved` | 5610 | 1 | net | NetRivalCtl.netBotTick |
| `ghosts` | 811 | 1 | escena | create |
| `guide` | 174 | 1 | escena | init |
| `hitDbg` | 346 | 1 | escena | create |
| `hud` | 1053 | 1 | ui | createHud |
| `inferno` | 810 | 1 | escena | create |
| `initData` | 1283 | 1 | escena | init |
| `intro2v2` | 1963 | 1 | escena | init |
| `joy` | 228 | 1 | escena | create |
| `keys` | 265 | 1 | escena | create |
| `lesson` | 252 | 1 | escena | init |
| `likeQueue` | 1289 | 1 | escena | init |
| `lob` | 677 | 1 | escena | create |
| `lobMarker` | 738 | 1 | escena | create |
| `lobVignette` | 806 | 1 | escena | create |
| `missions` | 429 | 1 | escena | create |
| `net` | 587 | 1 | escena | init |
| `net2BotSend` | 399 | 1 | escena | create |
| `net2HostHitAt` | 401 | 1 | net | NetLinkCtl.netFlushHit |
| `net2MateEl` | 3092 | 1 | net | Net2Ctl.net2ApplyAction |
| `net2Rem` | 397 | 1 | escena | create |
| `netRemateDur` | 5826 | 1 | net | NetRemotePowersCtl.netRemoteRemate |
| `netTestOn` | 662 | 1 | rally | ServeFlowCtl.placeForServe |
| `netView` | 828 | 1 | render | MatchView.drawCourt |
| `passiveAgility` | 285 | 1 | escena | create |
| `passivePrecision` | 286 | 1 | escena | create |
| `passiveResistOn` | 292 | 1 | escena | create |
| `passiveSpin` | 290 | 1 | escena | create |
| `passiveStrength` | 288 | 1 | escena | create |
| `pets` | 220 | 1 | escena | create |
| `player` | 218 | 1 | escena | create |
| `pointStats` | 736 | 1 | escena | create |
| `rallyCountdown` | 953 | 1 | escena | create |
| `rallyZeroAt` | 5526 | 1 | puntos | tickRallyClock |
| `rivalAura` | 981 | 1 | escena | create |
| `rivalChargeKind` | 988 | 1 | escena | create |
| `rivalChargeSprite` | 989 | 1 | escena | create |
| `rivalComboBtn` | 2368 | 1 | escena | create |
| `rivalCover` | 506 | 1 | doubles | DoublesCtl.doublesTick |
| `rivalLevel` | 217 | 1 | escena | init |
| `rivalPick` | 354 | 1 | escena | init |
| `rivalRing` | 982 | 1 | escena | create |
| `rivalSparks` | 979 | 1 | escena | create |
| `score` | 227 | 1 | escena | create |
| `serveAI` | 937 | 1 | escena | create |
| `serveAim` | 962 | 1 | escena | create |
| `serveBox` | 933 | 1 | rally | ServeFlowCtl.computeServeBox |
| `serveClockText` | 950 | 1 | escena | create |
| `serveCountdown` | 952 | 1 | escena | create |
| `serveCtl` | 936 | 1 | escena | create |
| `serveNormalBtn` | 960 | 1 | escena | create |
| `serveSpinBtn` | 961 | 1 | escena | create |
| `serveTag` | 748 | 1 | escena | create |
| `serveZone` | 944 | 1 | rally | PointsCtl.startPoint |
| `sideScoreMarker` | 237 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 238 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 2381 | 1 | escena | create |
| `skyMeBtn` | 2264 | 1 | escena | create |
| `slowMo` | 709 | 1 | poderes | setSlowMo |
| `smashBtn` | 230 | 1 | escena | create |
| `smashEl` | 821 | 1 | escena | create |
| `smashGlow` | 3089 | 1 | escena | create |
| `smoke` | 742 | 1 | escena | create |
| `spectatorsCheer` | 3634 | 1 | render | MatchView.drawCourt |
| `spectatorsServe` | 3635 | 1 | render | MatchView.drawCourt |
| `stunFog` | 2265 | 1 | escena | create |
| `stunLockOn` | 895 | 1 | escena | stagePlayer |
| `surrenderBtn` | 231 | 1 | escena | create |
| `testBtn` | 2263 | 1 | escena | create |
| `timingRing` | 976 | 1 | escena | create |
| `tornado` | 891 | 1 | escena | create |
| `tossFromDy` | 926 | 1 | rally | ServeFlowCtl.beginToss |
| `tut` | 4549 | 1 | escena | init |
| `tutMissions` | 246 | 1 | escena | init |
| `tutMissionsRequired` | 248 | 1 | escena | init |
| `tutorial` | 242 | 1 | escena | init |
| `tutorialBetMissAt` | 3631 | 1 | rally | PointsCtl.tutorialGuardPoint |
| `vertDir` | 263 | 1 | escena | stagePlayer |
| `vertSince` | 264 | 1 | escena | stagePlayer |
| `wallFx` | 793 | 1 | escena | create |
| `windSphere` | 896 | 1 | escena | create |
| `zone` | 277 | 1 | escena | create |

Campos sin escrituras fuera de su declaración: `lastDir`, `state`, `shot`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `netCrossing`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `starGlows`, `defFailText`, `iceTrails`, `tutDirector`, `zoneCtl`, `racketCtl`, `slowCtl`, `meteorCtl`, `defDimCtl`, `samuraiCtl`, `defEvoCtl`, `rivalAgilityCtl`, `view`, `smashImpact`, `userDef`, `serveFlow`, `pointsCtl`, `hitsCtl`, `hitFxCtl`, `chargeCtl`, `remateCtl`, `netLink`, `netRival`, `netRemotePowers`, `net2Ctl`, `botDriver`, `botRemateCtl`, `doublesCtl`, `duelCtl`, `comboCtl`, `comboGestureCtl`, `comboSplitCtl`, `remoteComboCtl`, `hurricaneCtl`, `dogCtl`, `skyCtl`, `powerLift`, `apocCtl`, `legendCtl`, `infernoCtl`, `ultiCtl`, `ui`, `frameData`, `diag2`, `netDiag`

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
