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
escribe con `recordHit`.

**Un solo dueño por dato compartido:** los campos son privados y se cambian solo con métodos del dueño (se leen libre):
- banderas del golpe en vuelo (`infernoFlight`, `superFlight`, `dashHit`, `netHit`…): `match/ShotFlags.ts` (`m.shot`): `launchInfernoBall(el?)`, `endInfernoBall()`, `setDashHit`, `setNetHit`…;
- empujón de la ZONA / COMBO pendiente (`zonePushOn`, `zonePushLong`, `zonePushDistance`, `zonePushComboMs`): `powers/ZoneCtl.ts`: `armZonePush`, `setZonePushOn`, `takeZonePush` (lo gasta quien devuelve);
- COMBO armado (`comboArmed`): `combo/ComboCtl.ts`: se arma al activarlo y se gasta con `disarmCombo()`.

Un dato nuevo compartido nace así: privado en su controlador, con getter y métodos con nombre.

## Cómo funciona un controlador

- Recibe la escena tipada (`m: MatchScene`) y puede LEER todo; su estado propio es `private`.
- Los campos de la escena que un controlador lee dejan de ser `private` (sin cambiar nada más).
- Lo de otro controlador se llama directo: `this.m.<controlador>.<método>()` (los reenvíos de la escena se borraron el 16-12-2026: no agregues nuevos).
- Callbacks de tweens / temporizadores / eventos: flechas `() =>`; para un `off`, la función guardada en un campo.

## Comprobaciones (desde `frontend/`)

- `npx tsc --noEmit` · `node tools/check-match.mjs` (tamaños, cabeceras, escrituras de interfaz) · `node tools/match-owners.mjs` (esta tabla).

## Tabla de dueños

Qué métodos (y de qué TEMA, por su nombre) escriben cada campo de `MatchScene`. Ordenada por cantidad de temas. Los
**puntos calientes** (3+ temas) son los que más errores dan: cada paso solo puede bajar ese número.

<!-- GENERADO: tabla de dueños (tools/match-owners.mjs). No editar a mano. -->

Medido: 2026-12-16 · campos: **400** · con 3+ temas (puntos calientes): **43** · sin escrituras (solo se leen o se inicializan): 59

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `rivalChargeT` | 813 | 19 | **bot, duel, escena, net, powers** | create, stageRival, BotDriver.botChargeTick, DuelCtl.duelStart, DuelCtl.duelChargeFx, DuelCtl.duelEnd … (+3) |
| `serveClock` | 778 | 9 | **duel, escena, poderes, rally, tutorial** | create, devSkyTest, devSkyMeTest, DuelCtl.devDuelTest, PointsCtl.startPoint, ServeFlowCtl.executeServe … (+2) |
| `bot` | 220 | 8 | **bot, escena, net, otros, rally** | pickRival, create, asBot, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `maxLob` | 697 | 6 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, PointsCtl.checkBackWall, L4.tickG4 |
| `maxLobWide` | 699 | 5 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, L4.tickG4 |
| `ai` | 225 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `brain` | 223 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `diagStateAt` | 4484 | 6 | **duel, escena, net, red-diag** | fluPause, DuelCtl.tickDuel, NetDiag.diagReset, NetLinkCtl.netSetup |
| `duelDefend` | 595 | 6 | **bot, duel, escena, rally** | create, BotDriver.botHit, DuelCtl.duelLaunchLob, DuelCtl.botDuelLunge, HitsCtl.playerHit, ServeFlowCtl.placeForServe |
| `smashArmed` | 620 | 6 | **escena, powers, rally, tutorial** | create, SmashImpactCtl.disarmUnusedSmash, SmashImpactCtl.activateSmash, HitsCtl.playerHit, L4.g4Special, L5.g5Special |
| `defensiveFxUntil` | 2905 | 5 | **net, otros, powers, rally** | alignDefensiveContact, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, SmashImpactCtl.forcedHit, HitFxCtl.hitFx |
| `autoPlay` | 2027 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 610 | 9 | **duel, escena, powers** | create, stageCine, stageTime, DuelCtl.duelIntroEnd, DuelCtl.tickDuel, DuelCtl.duelEnd … (+3) |
| `smashSnd` | 287 | 9 | **powers, rally, tutorial** | SmashImpactCtl.disarmUnusedSmash, SmashImpactCtl.activateSmash, HitsCtl.playerHit, PointsCtl.resetPointSmash, L4.g4Special, L5.g5Special |
| `botRemateRoll` | 669 | 8 | **bot, rally, tutorial** | BotRemateCtl.canBotStartRemate, BotRemateCtl.botRemateSteer, BotRemateCtl.botSuperSmashSpot, ServeFlowCtl.placeForServe, L5.tickG5, L7.tickG7 … (+1) |
| `netDeferred` | 614 | 8 | **escena, net, powers** | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndRemoteCine, NetRemotePowersCtl.netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `netRemoteCine` | 586 | 8 | **escena, net, powers** | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndRemoteCine, NetRemotePowersCtl.netRemoteSmashCine, DogDefenseCtl.netRemoteDog, InfernoCtl.netRemoteInfernoCine … (+2) |
| `returnShove` | 839 | 8 | **net, powers, rally** | Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, ZoneCtl.resetPointZone, HitsCtl.recordHit, HitsCtl.playerHit, PointsCtl.checkBackWall … (+1) |
| `serveLet` | 774 | 7 | **escena, net, rally** | create, stageBall, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, ServeFlowCtl.resetPointServe, ServeFlowCtl.executeServe … (+1) |
| `serveNetLoss` | 776 | 7 | **escena, net, rally** | create, stageBall, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, ServeFlowCtl.resetPointServe, ServeFlowCtl.executeServe |
| `diagCause` | 4486 | 6 | **net, rally, red-diag** | NetDiag.diagReset, NetDiag.diagTick, NetRivalCtl.netAnchor, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `missionShot` | 402 | 6 | **escena, rally, tutorial** | create, HitsCtl.recordHit, HitsCtl.chooseShotTarget, HitsCtl.hitRewards, HitsCtl.playerHit, L4.tickG4 |
| `paused` | 236 | 6 | **escena, net, ui** | create, openSurrender, closeSurrender, NetLinkCtl.netHold, NetLinkCtl.netHoldEnd |
| `comboBlockHeld` | 949 | 5 | **combo, escena, powers** | create, ComboCtl.comboReset, ComboCtl.startComboPause, ComboCtl.clearComboPause, SmashImpactCtl.playerImpact |
| `comboResponseSoundPending` | 852 | 5 | **combo, powers, rally** | ComboCtl.comboActivate, ComboCtl.comboReset, SmashImpactCtl.playerImpact, HitsCtl.lungeShot, HitsCtl.playerHit |
| `dashRun` | 702 | 5 | **escena, powers, rally** | create, UserDefensiveCtl.startDashSprint, UserDefensiveCtl.updateDashSprint, RemateCtl.aerialDefensiveSwing |
| `duelLungeRoll` | 599 | 5 | **duel, escena, rally** | create, DuelCtl.duelLaunchLob, DuelCtl.botDuelLunge, ServeFlowCtl.placeForServe |
| `duelUsed` | 589 | 5 | **duel, escena, rally** | create, DuelCtl.devDuelTest, DuelCtl.duelStart, DuelCtl.netRemoteDuelStart, ServeFlowCtl.placeForServe |
| `fluSkip` | 612 | 5 | **duel, escena, red-diag** | create, fluPause, DuelCtl.tickDuel, NetDiag.fluTick |
| `net2MateArmed` | 2631 | 5 | **escena, net, rally** | create, Net2Ctl.net2ApplyAction, PointsCtl.resetPointNet |
| `netRivalArmed` | 2627 | 5 | **escena, net, rally** | create, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction, PointsCtl.resetPointNet |
| `playerDizzy` | 837 | 5 | **powers, rally, render** | SkyCtl.skyLaunch, SmashImpactCtl.playerImpact, RemateCtl.stunRescueStart, MatchView.renderActors |
| `remateWhiffed` | 656 | 5 | **escena, rally, tutorial** | stageLob, RemateCtl.cancelRemateForSmash, RemateCtl.remateHit, ServeFlowCtl.placeForServe, Scripted.spBotShot |
| `superArmed` | 685 | 5 | **escena, powers, rally** | create, stageLob, SmashImpactCtl.disarmUnusedSmash, SmashImpactCtl.activateSmash, HitsCtl.playerHit |
| `botHitsPoint` | 2864 | 4 | **bot, rally, tutorial** | BotDriver.botHit, HitsCtl.recordHit, PointsCtl.tutorialGuardPoint, L6.tickG6 |
| `netBallCatch` | 559 | 4 | **escena, net, rally** | stageBall, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netSnap` | 555 | 4 | **escena, net, rally** | create, NetRivalCtl.netBotTick, NetRivalCtl.netSlide, ServeFlowCtl.placeForServe |
| `rallyForcedShot` | 786 | 4 | **net, puntos, rally** | resetRallyClock, Net2Ctl.net2ApplyHit, NetRivalCtl.netApplyHit, HitsCtl.recordHit |
| `botServeFaultPlanned` | 769 | 3 | **bot, escena, rally** | create, BotDriver.planBotServe, ServeFlowCtl.executeServe |
| `comboResistUntil` | 855 | 3 | **combo, powers, rally** | ComboCtl.comboReset, SmashImpactCtl.playerImpact, HitsCtl.playerHit |
| `rivalComboArmed` | 2137 | 3 | **combo, escena, tutorial** | create, RemoteComboCtl.releaseBotCombo, TutorialDirector.resetPointRest |
| `rivalSpecialUsed` | 377 | 3 | **bot, powers, rally** | BotDriver.botHit, UltiCtl.botUlti, PointsCtl.startPoint |
| `skinSwapping` | 1072 | 3 | **combo, escena, otros** | create, toggleSkinPicker, RemoteComboCtl.toggleRivalComboPicker |
| `netApplying` | 546 | 12 | doubles, net | DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, Net2Ctl.net2ApplyHit, NetLinkCtl.netApplyPoint, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction |
| `netLastMsgAt` | 4467 | 7 | escena, net | create, Net2Ctl.net2OnState, NetLinkCtl.netSetup, NetLinkCtl.netResume |
| `netRemote` | 571 | 7 | net, powers | NetLinkCtl.netSetup, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRemotePowersCtl.netEndBotFly, NetRemotePowersCtl.netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 3157 | 6 | bot, tutorial | moveToGuidedServeRest, BotDriver.steerBotToBall, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 395 | 5 | doubles, rally | DoublesCtl.allyDefensiveCheck, DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `dropZeroBack` | 2860 | 5 | escena, rally | stageBall, HitsCtl.recordHit, PointsCtl.checkDropZeroBack, PointsCtl.pointTo |
| `netRivalSmashEl` | 732 | 5 | escena, net | create, Net2Ctl.net2ApplyAction, NetRemotePowersCtl.netRemoteSmashCine, NetRivalCtl.netApplyAction |
| `remateRescue` | 673 | 5 | powers, rally | RacketLostCtl.recoverRacket, RemateCtl.remateRescueStart, RemateCtl.stunRescueStart, ServeFlowCtl.placeForServe |
| `shotsThisPoint` | 285 | 5 | rally, tutorial | feedLessonBall, HitsCtl.recordHit, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `allyDash` | 394 | 4 | doubles, rally | DoublesCtl.allyMove, DoublesCtl.allyDefensive, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `allyRemote` | 367 | 4 | escena, net | create, Net2Ctl.net2MateAway, Net2Ctl.net2Promoted, Net2Ctl.net2MateBack |
| `autoServeT` | 2037 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 737 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 796 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `chargeFull` | 797 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `comboAgilityDive` | 854 | 4 | combo, rally | startComboAgilityCine, ComboCtl.comboActivate, ComboCtl.comboReset, HitsCtl.playerLunge |
| `comboGestureAim` | 960 | 4 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.lungeShot, HitsCtl.playerHit |
| `comboReadyPending` | 967 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboReady, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `dropZeroCameBack` | 2862 | 4 | escena, rally | stageBall, PointsCtl.startPoint, PointsCtl.handleBounce |
| `netBotLockUntil` | 575 | 4 | escena, net | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRivalCtl.netRemoteLunge |
| `netForceAuthority` | 548 | 4 | poderes, rally | ballWatchdog, ServeFlowCtl.tossFault |
| `netRemateGrade` | 4610 | 4 | net, rally | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netWeak` | 4469 | 4 | escena, net | create, NetLinkCtl.netHold, NetLinkCtl.netSignalTick |
| `playerCombo` | 849 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboActivate, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `rallyOutMarkPending` | 788 | 4 | escena, rally | create, stageBall, HitsCtl.recordHit, PointsCtl.startPoint |
| `rallyRemaining` | 785 | 4 | net, puntos | resetRallyClock, tickRallyClock, NetRivalCtl.netApplyAction |
| `resistAura` | 2733 | 4 | escena, powers | create, SmashImpactCtl.resistAuraFx, SmashImpactCtl.resistShieldClear, SmashImpactCtl.resistShieldBurst |
| `wdAt` | 4419 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `botDefTry` | 309 | 3 | escena, rally | stageRival, HitsCtl.recordHit, PointsCtl.pointTo |
| `charging` | 794 | 3 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboAgilitySide` | 961 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboSpinSide` | 3212 | 3 | combo, rally | ComboCtl.tickComboPause, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboStrengthSide` | 958 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `dialog` | 235 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 588 | 3 | duel, escena | create, DuelCtl.duelStart, DuelCtl.duelEnd |
| `duelCamK` | 603 | 3 | duel, escena | stageCamera, DuelCtl.duelCamera |
| `evServeKind` | 1108 | 3 | eventos, rally | resetMatchEventos, PointsCtl.startPoint, ServeFlowCtl.executeServe |
| `finaleBall` | 2857 | 3 | escena, rally | init, PointsCtl.stepFinaleBall, PointsCtl.pointTo |
| `lastDirAt` | 257 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `lessonAim` | 253 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1076 | 3 | escena, otros | likeData, init |
| `netBotFly` | 582 | 3 | bot, net | BotDriver.botFly, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndBotFly |
| `netPendingToss` | 584 | 3 | net, rally | NetLinkCtl.netResume, NetRivalCtl.netApplyAction, PointsCtl.startPoint |
| `netPlaced` | 552 | 3 | escena, rally | create, PointsCtl.pointTo, ServeFlowCtl.placeForServe |
| `netPrevSmp` | 557 | 3 | escena, net | create, NetRivalCtl.netBotTick, NetRivalCtl.netAnchor |
| `rallyElapsed` | 784 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateRecover` | 658 | 3 | escena, rally | stagePlayer, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `remoteComboUntil` | 964 | 3 | combo, net | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause, NetLinkCtl.netSetup |
| `rivalChargeSnd` | 821 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2138 | 3 | combo, escena | create, RemoteComboCtl.toggleRivalComboPicker |
| `rivalSpinAim` | 2387 | 3 | bot, combo | BotDriver.applyBotShot, ComboCtl.startComboPause |
| `rivalTestPending` | 3210 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveHint` | 763 | 3 | escena, rally | create, ServeFlowCtl.showServeHint, ServeFlowCtl.hideServeHint |
| `skinPicker` | 2074 | 3 | escena, otros | create, toggleSkinPicker |
| `ally` | 319 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 679 | 2 | bot, escena | init, BotDriver.botHit |
| `botMissAt` | 2865 | 2 | rally, tutorial | PointsCtl.tutorialGuardPoint, L9c.tickG9c |
| `botName` | 214 | 2 | escena, net | init, NetLinkCtl.netSetup |
| `botNetPoint` | 677 | 2 | escena, rally | init, ServeFlowCtl.placeForServe |
| `botRemateGame` | 671 | 2 | bot, escena | create, BotRemateCtl.startBotRemate |
| `botRunTo` | 3152 | 2 | bot, escena | stageRival, BotDriver.steerBotToBall |
| `botServeFaults` | 768 | 2 | escena, rally | create, ServeFlowCtl.serviceFault |
| `comboSpinBulge` | 957 | 2 | combo, rally | ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `coverKey` | 4373 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 602 | 2 | duel, net | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit |
| `ev` | 1104 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1105 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1106 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 3413 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 682 | 2 | escena, rally | create, HitsCtl.recordHit |
| `lessonAsked` | 251 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 249 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 569 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `netPingAt` | 4476 | 2 | escena, net | create, NetLinkCtl.netPingTick |
| `netPlacedAt` | 553 | 2 | escena, rally | create, ServeFlowCtl.placeForServe |
| `netPtOff` | 563 | 2 | escena, net | create, NetLinkCtl.netResume |
| `netRtt` | 4475 | 2 | escena, net | create, NetLinkCtl.netOnPong |
| `netStopRepeat` | 561 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `perfectStreak` | 806 | 2 | escena, rally | create, HitsCtl.hitRewards |
| `rallyDanger` | 783 | 2 | escena, puntos | create, drawRallyDanger |
| `rivalActors` | 322 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 323 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2136 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 812 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 843 | 2 | combo, escena | stageCamera, RemoteComboCtl.botComboContact |
| `serveControlsOn` | 213 | 2 | escena, rally | init, ServeFlowCtl.setServeUi |
| `smashFlightEl` | 729 | 2 | escena, powers | create, SmashImpactCtl.setSmashFlight |
| `smashImpactBounced` | 730 | 2 | powers, rally | SmashImpactCtl.setSmashFlight, HitFxCtl.bounceFx |
| `spinCamOut` | 841 | 2 | escena, rally | stageCamera, HitsCtl.playerHit |
| `tornadoImg` | 750 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 246 | 2 | escena, rally | init, PointsCtl.pointTo |
| `winGoalShown` | 3125 | 2 | rally, tutorial | PointsCtl.startPoint, TutorialDirector.resetMatch |
| `guideHand` | 209 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 3158 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `rallyStillT` | 3457 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 825 | 3 | escena | preload, init, create |
| `autoContactT` | 2039 | 3 | otros | autoMoveVector |
| `botDashFx` | 579 | 3 | escena | stageRival |
| `botDefTrace` | 2902 | 3 | bot | BotDriver.botDefLog, BotDriver.botDefLogDecision |
| `botPlan` | 770 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.catchBall |
| `chargeFullAt` | 715 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.updateCharge, HitsCtl.playerHit |
| `chargeSnd` | 819 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboTapAt` | 2428 | 3 | golpes | hitTap |
| `defBallHold` | 2613 | 3 | powers | UserDefensiveCtl.activateDash, UserDefensiveCtl.releaseDefHold |
| `guideNotice` | 212 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 208 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 3414 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 624 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 695 | 3 | escena | create, stageCamera |
| `lungeAt` | 3010 | 3 | rally | HitsCtl.playerLunge, HitsCtl.lungeShot, PointsCtl.resetPointRally |
| `netBotDash` | 577 | 3 | net | NetRivalCtl.netBotTick, NetRivalCtl.netApplyAction |
| `netNextSecond` | 550 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.serveLetCall, ServeFlowCtl.serviceFault |
| `rallyZeroT` | 3459 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 663 | 3 | rally | RemateCtl.remateHit, RemateCtl.endRemateFall, RemateCtl.aerialDefensiveSwing |
| `remateWhiffBlock` | 665 | 3 | rally | HitsCtl.checkHits, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `rivalKits` | 383 | 3 | escena | preload |
| `rivalSpriteOn` | 798 | 3 | golpes | rivalChargeFx |
| `serveReceiver` | 496 | 3 | rally | HitsCtl.recordHit, ServeFlowCtl.placeForServe |
| `_lastHitter` | 283 | 2 | rally | HitsCtl.recordHit, ServeFlowCtl.tossFault |
| `allyKit` | 384 | 2 | escena | preload |
| `allyName` | 324 | 2 | escena | init |
| `apocBallWatch` | 1755 | 2 | escena | stageRender |
| `autoChargeWant` | 2040 | 2 | otros | autoTick |
| `ballHidden` | 1753 | 2 | escena | create, stageBall |
| `ballPulseAt` | 3389 | 2 | otros | tickBallPulse |
| `botPoseHeld` | 203 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 3214 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 667 | 2 | bot | BotRemateCtl.startBotRemate, BotRemateCtl.endBotRemate |
| `comboGesturePerfect` | 951 | 2 | combo | ComboCtl.startComboPause, ComboCtl.tickComboPause |
| `comboGestureSub` | 963 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboGestureTitle` | 962 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboPause` | 857 | 2 | combo | ComboCtl.startComboPause, ComboCtl.clearComboPause |
| `contactClock` | 713 | 2 | escena | create, stageBall |
| `diagPausedLogged` | 4490 | 2 | escena | stagePause |
| `duelFrozen` | 597 | 2 | duel | DuelCtl.duelLaunchLob, DuelCtl.releaseDuelActors |
| `duelZoomAmt` | 605 | 2 | duel | DuelCtl.duelStart, DuelCtl.duelCamera |
| `entering` | 1746 | 2 | otros | entranceWalk |
| `epicPoint` | 594 | 2 | rally | HitsCtl.recordHit, HitsCtl.playerHit |
| `flu` | 4481 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 207 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 211 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 204 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 205 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 625 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 700 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 2616 | 2 | net | NetLinkCtl.netSetup, NetRivalCtl.netApplyAction |
| `netLungeAt` | 4472 | 2 | net | NetRemotePowersCtl.netRemoteDefensive, NetRivalCtl.netRemoteLunge |
| `netRemateHoldUntil` | 4608 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateOn` | 4599 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateRing` | 4604 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateT` | 4605 | 2 | net | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netBotTick |
| `prepBallHoldUntil` | 2618 | 2 | powers | UserDefensiveCtl.startWings |
| `rallyZeroLogged` | 4415 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 650 | 2 | rally | RemateCtl.startRemate, RemateCtl.endRemate |
| `remateShot` | 652 | 2 | rally | RemateCtl.remateHit |
| `remoteComboActor` | 965 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause |
| `remoteComboFrozen` | 4602 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.resumeRemoteComboFrozen |
| `rival2Name` | 325 | 2 | escena | init |
| `rivalCueKey` | 2388 | 2 | combo | ComboCtl.comboReset, RemoteComboCtl.tickRivalComboCue |
| `shadowRun` | 2621 | 2 | powers | UserDefensiveCtl.startShadow, UserDefensiveCtl.endShadowRun |
| `simClock` | 709 | 2 | escena | create, stageSend |
| `simRealAt` | 711 | 2 | escena | create, stageSend |
| `wdKey` | 4418 | 2 | poderes | ballWatchdog |
| `allyBrain` | 375 | 1 | escena | create |
| `allyTossAt` | 362 | 1 | rally | PointsCtl.startPoint |
| `ambientClock` | 3154 | 1 | escena | create |
| `ambienteFrame` | 824 | 1 | render | MatchView.drawCourt |
| `ambienteKey` | 822 | 1 | render | MatchView.drawCourt |
| `aura` | 792 | 1 | escena | create |
| `autoAbilFor` | 2042 | 1 | otros | autoTick |
| `autoAimAt` | 2035 | 1 | otros | autoTick |
| `autoBtn` | 2028 | 1 | escena | create |
| `autoGap` | 2036 | 1 | otros | autoMoveVector |
| `backWall` | 705 | 1 | render | MatchView.drawCourt |
| `ball` | 221 | 1 | escena | create |
| `ballPulse` | 3388 | 1 | otros | tickBallPulse |
| `baseScrollX` | 254 | 1 | ui | layout |
| `board` | 971 | 1 | ui | createHud |
| `botAura` | 616 | 1 | escena | create |
| `botComboSlowUntil` | 2391 | 1 | combo | RemoteComboCtl.botComboContact |
| `botEmotes` | 742 | 1 | escena | preload |
| `botProd` | 675 | 1 | escena | init |
| `botRank` | 1074 | 1 | escena | init |
| `botServeY` | 771 | 1 | rally | PointsCtl.startPoint |
| `botSuperSmashAt` | 2919 | 1 | bot | BotDriver.showBotSuperSmash |
| `chargeAura` | 802 | 1 | escena | create |
| `chargeKind` | 815 | 1 | escena | create |
| `chargeMeter` | 801 | 1 | escena | create |
| `chargeRing` | 799 | 1 | escena | create |
| `chargeSparks` | 803 | 1 | escena | create |
| `chargeSprite` | 816 | 1 | escena | create |
| `cine` | 721 | 1 | escena | create |
| `coach` | 240 | 1 | escena | create |
| `colorStyle` | 4362 | 1 | escena | create |
| `comboGestureScore` | 953 | 1 | combo | ComboCtl.tickComboPause |
| `comboHud` | 847 | 1 | ui | createHud |
| `comboNoFigure` | 955 | 1 | combo | ComboCtl.tickComboPause |
| `controlsBackdrop` | 969 | 1 | ui | layout |
| `dashBtn` | 228 | 1 | escena | create |
| `dashFx` | 703 | 1 | escena | create |
| `defHoldUntil` | 2614 | 1 | powers | UserDefensiveCtl.activateDash |
| `diag` | 4479 | 1 | net | NetLinkCtl.netSetup |
| `diagDef` | 4488 | 1 | net | NetRemotePowersCtl.netRemoteDefensive |
| `dizzy` | 826 | 1 | escena | create |
| `dizzyP` | 828 | 1 | escena | create |
| `doubles` | 318 | 1 | escena | init |
| `dropZeroFx` | 691 | 1 | escena | create |
| `duelCamMid` | 608 | 1 | duel | DuelCtl.duelStart |
| `duelTestBtn` | 2032 | 1 | escena | create |
| `duo` | 327 | 1 | escena | init |
| `elementFx` | 689 | 1 | escena | create |
| `emotes` | 232 | 1 | escena | create |
| `energyCine` | 743 | 1 | escena | create |
| `energyImpact` | 746 | 1 | escena | create |
| `evMap` | 1103 | 1 | escena | init |
| `fire` | 725 | 1 | escena | create |
| `fluStarved` | 4483 | 1 | net | NetRivalCtl.netBotTick |
| `ghosts` | 724 | 1 | escena | create |
| `guide` | 173 | 1 | escena | init |
| `hitDbg` | 321 | 1 | escena | create |
| `hud` | 846 | 1 | ui | createHud |
| `inferno` | 723 | 1 | escena | create |
| `initData` | 1071 | 1 | escena | init |
| `intro2v2` | 1748 | 1 | escena | init |
| `joy` | 227 | 1 | escena | create |
| `keys` | 261 | 1 | escena | create |
| `lesson` | 248 | 1 | escena | init |
| `likeQueue` | 1077 | 1 | escena | init |
| `lob` | 622 | 1 | escena | create |
| `lobMarker` | 683 | 1 | escena | create |
| `lobVignette` | 719 | 1 | escena | create |
| `missions` | 401 | 1 | escena | create |
| `net` | 544 | 1 | escena | init |
| `net2BotSend` | 371 | 1 | escena | create |
| `net2HostHitAt` | 373 | 1 | net | NetLinkCtl.netFlushHit |
| `net2MateEl` | 2632 | 1 | net | Net2Ctl.net2ApplyAction |
| `net2Rem` | 369 | 1 | escena | create |
| `netRemateDur` | 4606 | 1 | net | NetRemotePowersCtl.netRemoteRemate |
| `netTestOn` | 607 | 1 | rally | ServeFlowCtl.placeForServe |
| `netView` | 734 | 1 | render | MatchView.drawCourt |
| `passiveAgility` | 275 | 1 | escena | create |
| `passivePrecision` | 276 | 1 | escena | create |
| `passiveResistOn` | 282 | 1 | escena | create |
| `passiveSpin` | 280 | 1 | escena | create |
| `passiveStrength` | 278 | 1 | escena | create |
| `pets` | 219 | 1 | escena | create |
| `player` | 217 | 1 | escena | create |
| `pointStats` | 681 | 1 | escena | create |
| `rallyCountdown` | 782 | 1 | escena | create |
| `rallyZeroAt` | 4417 | 1 | puntos | tickRallyClock |
| `rivalAura` | 810 | 1 | escena | create |
| `rivalChargeKind` | 817 | 1 | escena | create |
| `rivalChargeSprite` | 818 | 1 | escena | create |
| `rivalComboBtn` | 2134 | 1 | escena | create |
| `rivalCover` | 478 | 1 | doubles | DoublesCtl.doublesTick |
| `rivalLevel` | 216 | 1 | escena | init |
| `rivalPick` | 329 | 1 | escena | init |
| `rivalRing` | 811 | 1 | escena | create |
| `rivalSparks` | 808 | 1 | escena | create |
| `score` | 226 | 1 | escena | create |
| `serveAI` | 766 | 1 | escena | create |
| `serveAim` | 791 | 1 | escena | create |
| `serveBox` | 762 | 1 | rally | ServeFlowCtl.computeServeBox |
| `serveClockText` | 779 | 1 | escena | create |
| `serveCountdown` | 781 | 1 | escena | create |
| `serveCtl` | 765 | 1 | escena | create |
| `serveNormalBtn` | 789 | 1 | escena | create |
| `serveSpinBtn` | 790 | 1 | escena | create |
| `serveTag` | 693 | 1 | escena | create |
| `serveZone` | 773 | 1 | rally | PointsCtl.startPoint |
| `sideScoreMarker` | 233 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 234 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 2144 | 1 | escena | create |
| `skyMeBtn` | 2030 | 1 | escena | create |
| `slowMo` | 654 | 1 | poderes | setSlowMo |
| `smashBtn` | 229 | 1 | escena | create |
| `smashEl` | 727 | 1 | escena | create |
| `smashGlow` | 2629 | 1 | escena | create |
| `smoke` | 687 | 1 | escena | create |
| `spectatorsCheer` | 2869 | 1 | render | MatchView.drawCourt |
| `spectatorsServe` | 2870 | 1 | render | MatchView.drawCourt |
| `stunFog` | 2031 | 1 | escena | create |
| `stunLockOn` | 752 | 1 | escena | stagePlayer |
| `surrenderBtn` | 230 | 1 | escena | create |
| `testBtn` | 2029 | 1 | escena | create |
| `timingRing` | 805 | 1 | escena | create |
| `tornado` | 748 | 1 | escena | create |
| `tossFromDy` | 755 | 1 | rally | ServeFlowCtl.beginToss |
| `tut` | 3551 | 1 | escena | init |
| `tutMissions` | 242 | 1 | escena | init |
| `tutMissionsRequired` | 244 | 1 | escena | init |
| `tutorial` | 238 | 1 | escena | init |
| `tutorialBetMissAt` | 2866 | 1 | rally | PointsCtl.tutorialGuardPoint |
| `vertDir` | 259 | 1 | escena | stagePlayer |
| `vertSince` | 260 | 1 | escena | stagePlayer |
| `wallFx` | 706 | 1 | escena | create |
| `windSphere` | 753 | 1 | escena | create |
| `zone` | 273 | 1 | escena | create |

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
