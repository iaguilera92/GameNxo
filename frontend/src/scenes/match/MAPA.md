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
| el saque / golpes / puntos | `rally/ServeFlowCtl.ts` (saque) · `rally/HitsCtl.ts` (golpes, playerHit) · `rally/PointsCtl.ts` (startPoint, botes, pointTo, fin) · `rally/HitFxCtl.ts` (efectos) · `rally/ChargeCtl.ts` (tiro cargado, botones) · `rally/RemateCtl.ts` (tu remate) · `rally/MovementCtl.ts` (moverse: etapas jugador y rival) · `rally/BallFlightCtl.ts` (vuelo de la pelota: etapa pelota) | ✔ paso 14 |
| armar el partido (create: personajes, botones, HUD, efectos, teclado y toques, presentación) | `setup/MatchSetupCtl.ts` (8 pasos en orden fijo) | ✔ 16-12-2026 |
| AUTO, RENDIRSE, cambio de personaje (nivel 9) y botones de PRUEBA | `buttons/ExtraButtonsCtl.ts` | ✔ 16-12-2026 |
| reloj del punto (DESCONCENTRACIÓN) · cámara del cuadro · cinemática de AGILIDAD · carga del rival · preload / init | `rally/PointsCtl.ts` · `render/MatchView.ts` (stageCamera) · `combo/ComboCtl.ts` · `rally/ChargeCtl.ts` · `setup/MatchSetupCtl.ts` | ✔ 16-12-2026 |
| tus DEFENSIVOS (SOMBRA, SUPERSALTO, ALAS, PATINAJE, PARPADEO, RAYO, DASH) | `powers/UserDefensiveCtl.ts` | ✔ paso 15 |
| PELOTA QUIETA DEL DEFENSIVO: el que golpeó queda congelado mientras el otro retiene su pelota | `powers/DefHoldCtl.ts` | ✔ (16-12-2026) |
| tu ESPECIAL / SMASH, impactos, RESISTENCIA | `powers/SmashImpactCtl.ts` | ✔ paso 15 |
| el dibujo de la cancha, personajes y mascotas | `render/MatchView.ts` | ✔ paso 15 |
| qué se ve / opacidad / realce | `ui/UiArbiter.ts` (los demás solo hacen set/release) | pendiente: hoy en `MatchScene.ts` |
| lo que el partido le pregunta al tutorial | `tutorial/TutorialHooks.ts` (interfaz + NO_TUTORIAL) · `tutorial/TutorialDirector.ts` | ✔ paso 5 |
| un nivel del tutorial | `tutorial/levels/L<n>.ts` | ✔ L1, L2, Scripted (nivel 3), L4, L5, L6, L7, L8, SmashFlow (5 y 6) y GuideShared (varios niveles) (paso 6); el 9, hoy en `MatchScene.ts` |
| ancho de la cancha (HALF_W, Y_MIN, Y_MAX, setLane) | `match/lane.ts` | ✔ paso 6 |
| el COMBO | `combo/ComboCtl.ts` (barra, activación, pausa) · `combo/ComboGesture.ts` (figura, dedo, mira) · `combo/ComboSplit.ts` (pantalla dividida) · `combo/RemoteComboCtl.ts` (COMBO del bot y online) · `combo/RivalAgilityCtl.ts` | ✔ paso 8 |
| el DUELO EN LA RED | `duel/DuelCtl.ts` (usuario, bot y online) | ✔ paso 11 |
| el 2v2 sin red (aliado, rival que no recibe) | `doubles/DoublesCtl.ts` · la red 2v2 (`net2*`) sigue en `MatchScene.ts` | ✔ paso 11 |
| el rival bot (moverse, golpe, saque, DEFENSIVOS) | `bot/BotDriver.ts` · su remate: `bot/BotRemateCtl.ts` · su cuadro (ai.speed): `stageRival` en `rally/MovementCtl.ts` | ✔ paso 12 |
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

- 34 campos más (16-12-2026) viven privados en su controlador, con getter y `set<Nombre>(v)`: la cabecera de cada controlador los lista en "DUEÑO ÚNICO" (p. ej. `serveClock`/`serveLet` en ServeFlowCtl, `smashArmed`/`superArmed` en SmashImpactCtl, `duelUsed` en DuelCtl, `netSnap` en NetRivalCtl).
- Siguen en la escena (son de ella): `bot`, `ai`, `brain`, `maxLob`, `maxLobWide`, `autoPlay`, `netCineSeen`, `paused`, `skinSwapping`.

Un dato nuevo compartido nace así: privado en su controlador, con getter y métodos con nombre. `node tools/check-match.mjs` da ERROR si la escena gana miembros, reenvíos o líneas de código.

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

Medido: 2026-12-18 · campos: **356** · con 3+ temas (puntos calientes): **9** · sin escrituras (solo se leen o se inicializan): 63

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bot` | 193 | 8 | **bot, net, otros, rally, setup** | pickRival, asBot, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `maxLob` | 644 | 6 | **duel, net, rally, render, tutorial** | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, PointsCtl.checkBackWall, MatchView.stageCamera, L4.tickG4 |
| `maxLobWide` | 646 | 5 | **duel, net, rally, render, tutorial** | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, MatchView.stageCamera, L4.tickG4 |
| `netCineSeen` | 568 | 9 | **duel, escena, powers, setup** | stageCine, stageTime, DuelCtl.duelIntroEnd, DuelCtl.tickDuel, DuelCtl.duelEnd, ApocalipsisCtl.apocStart … (+3) |
| `ai` | 198 | 6 | **net, otros, rally, setup** | pickRival, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `brain` | 196 | 6 | **net, otros, rally, setup** | pickRival, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `autoPlay` | 1160 | 14 | **buttons, setup, tutorial** | ExtraButtonsCtl.makeAutoButton, MatchSetupCtl.createControls, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `paused` | 209 | 6 | **buttons, net, setup** | ExtraButtonsCtl.openSurrender, ExtraButtonsCtl.closeSurrender, NetLinkCtl.netHold, NetLinkCtl.netHoldEnd, MatchSetupCtl.resetForNewMatch, MatchSetupCtl.createControls |
| `skinSwapping` | 903 | 3 | **buttons, combo, setup** | ExtraButtonsCtl.toggleSkinPicker, RemoteComboCtl.toggleRivalComboPicker, MatchSetupCtl.resetForNewMatch |
| `netApplying` | 514 | 12 | doubles, net | DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, Net2Ctl.net2ApplyHit, NetLinkCtl.netApplyPoint, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction |
| `netLastMsgAt` | 2615 | 7 | net, setup | Net2Ctl.net2OnState, NetLinkCtl.netSetup, NetLinkCtl.netResume, MatchSetupCtl.createControls |
| `netRemote` | 535 | 7 | net, powers | NetLinkCtl.netSetup, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRemotePowersCtl.netEndBotFly, NetRemotePowersCtl.netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 1832 | 6 | bot, tutorial | moveToGuidedServeRest, BotDriver.steerBotToBall, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 364 | 5 | doubles, rally | DoublesCtl.allyDefensiveCheck, DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `netRivalSmashEl` | 676 | 5 | net, setup | Net2Ctl.net2ApplyAction, NetRemotePowersCtl.netRemoteSmashCine, NetRivalCtl.netApplyAction, MatchSetupCtl.createControls |
| `remateRescue` | 622 | 5 | powers, rally | RacketLostCtl.recoverRacket, RemateCtl.remateRescueStart, RemateCtl.stunRescueStart, ServeFlowCtl.placeForServe |
| `shotsThisPoint` | 258 | 5 | rally, tutorial | feedLessonBall, HitsCtl.recordHit, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `allyDash` | 363 | 4 | doubles, rally | DoublesCtl.allyMove, DoublesCtl.allyDefensive, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `allyRemote` | 338 | 4 | net, setup | Net2Ctl.net2MateAway, Net2Ctl.net2Promoted, Net2Ctl.net2MateBack, MatchSetupCtl.createActors |
| `botKit` | 680 | 4 | otros, setup | useRivalKit, MatchSetupCtl.preloadAssets |
| `charge` | 730 | 4 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge, MatchSetupCtl.resetForNewMatch |
| `chargeFull` | 731 | 4 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge, MatchSetupCtl.resetForNewMatch |
| `comboAgilityDive` | 781 | 4 | combo, rally | ComboCtl.comboActivate, ComboCtl.comboReset, ComboCtl.startComboAgilityCine, HitsCtl.playerLunge |
| `comboGestureAim` | 884 | 4 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.lungeShot, HitsCtl.playerHit |
| `comboReadyPending` | 891 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboReady, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 539 | 4 | net, setup | NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRivalCtl.netRemoteLunge, MatchSetupCtl.createControls |
| `netForceAuthority` | 516 | 4 | poderes, rally | ballWatchdog, ServeFlowCtl.tossFault |
| `netRemateGrade` | 2702 | 4 | net, rally | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netWeak` | 2617 | 4 | net, setup | NetLinkCtl.netHold, NetLinkCtl.netSignalTick, MatchSetupCtl.createControls |
| `playerCombo` | 778 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboActivate, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `rallyOutMarkPending` | 722 | 4 | rally, setup | BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.startPoint, MatchSetupCtl.createServeAndFx |
| `rallyRemaining` | 720 | 4 | net, rally | NetRivalCtl.netApplyAction, PointsCtl.resetRallyClock, PointsCtl.tickRallyClock |
| `resistAura` | 1541 | 4 | powers, setup | SmashImpactCtl.resistAuraFx, SmashImpactCtl.resistShieldClear, SmashImpactCtl.resistShieldBurst, MatchSetupCtl.resetForNewMatch |
| `wdAt` | 2567 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `charging` | 728 | 3 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, MatchSetupCtl.resetForNewMatch |
| `comboAgilitySide` | 885 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboSpinSide` | 1887 | 3 | combo, rally | ComboCtl.tickComboPause, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboStrengthSide` | 882 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `dialog` | 208 | 3 | buttons, setup | ExtraButtonsCtl.openSurrender, ExtraButtonsCtl.closeSurrender, MatchSetupCtl.resetForNewMatch |
| `duel` | 550 | 3 | duel, setup | DuelCtl.duelStart, DuelCtl.duelEnd, MatchSetupCtl.createControls |
| `duelCamK` | 561 | 3 | duel, render | DuelCtl.duelCamera, MatchView.stageCamera |
| `evServeKind` | 939 | 3 | eventos, rally | resetMatchEventos, PointsCtl.startPoint, ServeFlowCtl.executeServe |
| `finaleBall` | 1653 | 3 | rally, setup | PointsCtl.stepFinaleBall, PointsCtl.pointTo, MatchSetupCtl.initScene |
| `lastDirAt` | 230 | 3 | rally, tutorial | MovementCtl.stagePlayer, L5.tickG5 |
| `lessonAim` | 226 | 3 | setup, tutorial | lessonAuto, lessonPlayerHit, MatchSetupCtl.initScene |
| `likeSink` | 907 | 3 | otros, setup | likeData, MatchSetupCtl.initScene |
| `lobZoomK` | 642 | 3 | render, setup | MatchView.stageCamera, MatchSetupCtl.createWorld |
| `netBotFly` | 546 | 3 | bot, net | BotDriver.botFly, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndBotFly |
| `netPendingToss` | 548 | 3 | net, rally | NetLinkCtl.netResume, NetRivalCtl.netApplyAction, PointsCtl.startPoint |
| `netPlaced` | 520 | 3 | rally, setup | PointsCtl.pointTo, ServeFlowCtl.placeForServe, MatchSetupCtl.createControls |
| `netPrevSmp` | 523 | 3 | net, setup | NetRivalCtl.netBotTick, NetRivalCtl.netAnchor, MatchSetupCtl.createControls |
| `rallyElapsed` | 719 | 3 | rally, tutorial | PointsCtl.resetRallyClock, PointsCtl.tickRallyClock, L8.tickG8 |
| `remoteComboUntil` | 888 | 3 | combo, net | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause, NetLinkCtl.netSetup |
| `rivalChargeSnd` | 753 | 3 | rally, setup | ChargeCtl.rivalChargeFx, MatchSetupCtl.createActors |
| `rivalComboPicker` | 1180 | 3 | combo, setup | RemoteComboCtl.toggleRivalComboPicker, MatchSetupCtl.resetForNewMatch |
| `rivalSpinAim` | 1209 | 3 | bot, combo | BotDriver.applyBotShot, ComboCtl.startComboPause |
| `rivalTestPending` | 1885 | 3 | setup, tutorial | MatchSetupCtl.resetForNewMatch, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveHint` | 704 | 3 | rally, setup | ServeFlowCtl.showServeHint, ServeFlowCtl.hideServeHint, MatchSetupCtl.resetForNewMatch |
| `skinPicker` | 1172 | 3 | buttons, setup | ExtraButtonsCtl.toggleSkinPicker, MatchSetupCtl.resetForNewMatch |
| `ally` | 290 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `ballHidden` | 1056 | 2 | rally, setup | BallFlightCtl.stageBall, MatchSetupCtl.createActors |
| `botDropZeroAt` | 628 | 2 | bot, setup | BotDriver.botHit, MatchSetupCtl.initScene |
| `botMissAt` | 1659 | 2 | rally, tutorial | PointsCtl.tutorialGuardPoint, L9c.tickG9c |
| `botName` | 187 | 2 | net, setup | NetLinkCtl.netSetup, MatchSetupCtl.initScene |
| `botNetPoint` | 626 | 2 | rally, setup | ServeFlowCtl.placeForServe, MatchSetupCtl.initScene |
| `botRemateGame` | 620 | 2 | bot, setup | BotRemateCtl.startBotRemate, MatchSetupCtl.createServeAndFx |
| `botRunTo` | 1827 | 2 | bot, rally | BotDriver.steerBotToBall, MovementCtl.stageRival |
| `botServeFaults` | 709 | 2 | rally, setup | ServeFlowCtl.serviceFault, MatchSetupCtl.createServeAndFx |
| `comboSpinBulge` | 881 | 2 | combo, rally | ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `contactClock` | 657 | 2 | rally, setup | BallFlightCtl.stageBall, MatchSetupCtl.createWorld |
| `coverKey` | 2529 | 2 | otros, setup | releaseCover, MatchSetupCtl.initScene |
| `duelLobUntil` | 560 | 2 | duel, net | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit |
| `ev` | 935 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `evFx` | 936 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `evHud` | 937 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `guideCheckObjs` | 2088 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 631 | 2 | rally, setup | HitsCtl.recordHit, MatchSetupCtl.createServeAndFx |
| `lessonAsked` | 224 | 2 | setup, tutorial | lessonOnFeed, MatchSetupCtl.initScene |
| `lessonStep` | 222 | 2 | setup, tutorial | lessonPlayerHit, MatchSetupCtl.initScene |
| `netLastState` | 533 | 2 | net, setup | NetLinkCtl.netSendState, MatchSetupCtl.createControls |
| `netPingAt` | 2624 | 2 | net, setup | NetLinkCtl.netPingTick, MatchSetupCtl.createControls |
| `netPlacedAt` | 521 | 2 | rally, setup | ServeFlowCtl.placeForServe, MatchSetupCtl.createControls |
| `netPtOff` | 527 | 2 | net, setup | NetLinkCtl.netResume, MatchSetupCtl.createControls |
| `netRtt` | 2623 | 2 | net, setup | NetLinkCtl.netOnPong, MatchSetupCtl.createControls |
| `netStopRepeat` | 525 | 2 | net, setup | NetLinkCtl.netSendState, MatchSetupCtl.createControls |
| `perfectStreak` | 739 | 2 | rally, setup | HitsCtl.hitRewards, MatchSetupCtl.createWorld |
| `rallyDanger` | 718 | 2 | rally, setup | PointsCtl.drawRallyDanger, MatchSetupCtl.createServeAndFx |
| `rivalActors` | 293 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `rivalBrains` | 294 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `rivalComboTest` | 1179 | 2 | setup, tutorial | MatchSetupCtl.resetForNewMatch, TutorialDirector.resetPointRest |
| `rivalRingGold` | 745 | 2 | rally, setup | ChargeCtl.rivalChargeFx, MatchSetupCtl.createActors |
| `rivalSpinCamOut` | 772 | 2 | combo, render | RemoteComboCtl.botComboContact, MatchView.stageCamera |
| `serveControlsOn` | 186 | 2 | rally, setup | ServeFlowCtl.setServeUi, MatchSetupCtl.initScene |
| `simClock` | 653 | 2 | escena, setup | stageSend, MatchSetupCtl.createWorld |
| `simRealAt` | 655 | 2 | escena, setup | stageSend, MatchSetupCtl.createWorld |
| `smashFlightEl` | 673 | 2 | powers, setup | SmashImpactCtl.setSmashFlight, MatchSetupCtl.createControls |
| `smashImpactBounced` | 674 | 2 | powers, rally | SmashImpactCtl.setSmashFlight, HitFxCtl.bounceFx |
| `spinCamOut` | 770 | 2 | rally, render | HitsCtl.playerHit, MatchView.stageCamera |
| `tornadoImg` | 693 | 2 | powers, setup | PowerLift.tickHurricaneLift, MatchSetupCtl.createServeAndFx |
| `tutPointsWon` | 219 | 2 | rally, setup | PointsCtl.pointTo, MatchSetupCtl.initScene |
| `winGoalShown` | 1800 | 2 | rally, tutorial | PointsCtl.startPoint, TutorialDirector.resetMatch |
| `guideHand` | 182 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `dropZeroBack` | 1656 | 5 | rally | BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.checkDropZeroBack, PointsCtl.pointTo |
| `dropZeroCameBack` | 1658 | 4 | rally | BallFlightCtl.stageBall, PointsCtl.startPoint, PointsCtl.handleBounce |
| `guidedServeRestHeld` | 1833 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `ambienteHint` | 757 | 3 | setup | MatchSetupCtl.resetForNewMatch, MatchSetupCtl.preloadAssets, MatchSetupCtl.initScene |
| `botDashFx` | 543 | 3 | rally | MovementCtl.stageRival |
| `botDefTrace` | 1675 | 3 | bot | BotDriver.botDefLog, BotDriver.botDefLogDecision |
| `botDefTry` | 280 | 3 | rally | HitsCtl.recordHit, MovementCtl.stageRival, PointsCtl.pointTo |
| `botPlan` | 710 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.catchBall |
| `chargeFullAt` | 659 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.updateCharge, HitsCtl.playerHit |
| `chargeSnd` | 751 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboTapAt` | 1250 | 3 | golpes | hitTap |
| `guideNotice` | 185 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 181 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 2089 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 577 | 3 | golpes | lobOwnerTick |
| `lungeAt` | 1767 | 3 | rally | HitsCtl.playerLunge, HitsCtl.lungeShot, PointsCtl.resetPointRally |
| `netBotDash` | 541 | 3 | net | NetRivalCtl.netBotTick, NetRivalCtl.netApplyAction |
| `netNextSecond` | 518 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.serveLetCall, ServeFlowCtl.serviceFault |
| `remateFall` | 614 | 3 | rally | RemateCtl.remateHit, RemateCtl.endRemateFall, RemateCtl.aerialDefensiveSwing |
| `remateRecover` | 609 | 3 | rally | MovementCtl.stagePlayer, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `remateWhiffBlock` | 616 | 3 | rally | HitsCtl.checkHits, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `rivalKits` | 352 | 3 | setup | MatchSetupCtl.preloadAssets |
| `serveReceiver` | 464 | 3 | rally | HitsCtl.recordHit, ServeFlowCtl.placeForServe |
| `_lastHitter` | 256 | 2 | rally | HitsCtl.recordHit, ServeFlowCtl.tossFault |
| `allyKit` | 353 | 2 | setup | MatchSetupCtl.preloadAssets |
| `allyName` | 295 | 2 | setup | MatchSetupCtl.initScene |
| `apocBallWatch` | 1058 | 2 | escena | stageRender |
| `ballPulseAt` | 2064 | 2 | otros | tickBallPulse |
| `botPoseHeld` | 176 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 1889 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 618 | 2 | bot | BotRemateCtl.startBotRemate, BotRemateCtl.endBotRemate |
| `comboGesturePerfect` | 875 | 2 | combo | ComboCtl.startComboPause, ComboCtl.tickComboPause |
| `comboGestureSub` | 887 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboGestureTitle` | 886 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboPause` | 783 | 2 | combo | ComboCtl.startComboPause, ComboCtl.clearComboPause |
| `diagPausedLogged` | 2635 | 2 | escena | stagePause |
| `duelFrozen` | 557 | 2 | duel | DuelCtl.duelLaunchLob, DuelCtl.releaseDuelActors |
| `duelZoomAmt` | 563 | 2 | duel | DuelCtl.duelStart, DuelCtl.duelCamera |
| `entering` | 1049 | 2 | otros | entranceWalk |
| `epicPoint` | 555 | 2 | rally | HitsCtl.recordHit, HitsCtl.playerHit |
| `flu` | 2629 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 180 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 184 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 177 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 178 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 578 | 2 | golpes | lobOwnerTick |
| `netBallHoldUntil` | 1429 | 2 | net | NetLinkCtl.netSetup, NetRivalCtl.netApplyAction |
| `netLungeAt` | 2620 | 2 | net | NetRemotePowersCtl.netRemoteDefensive, NetRivalCtl.netRemoteLunge |
| `netRemateHoldUntil` | 2700 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateOn` | 2691 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateRing` | 2696 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateT` | 2697 | 2 | net | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netBotTick |
| `prepBallHoldUntil` | 1431 | 2 | powers | UserDefensiveCtl.startWings |
| `remateCine` | 603 | 2 | rally | RemateCtl.startRemate, RemateCtl.endRemate |
| `remateShot` | 605 | 2 | rally | RemateCtl.remateHit |
| `remoteComboActor` | 889 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause |
| `remoteComboFrozen` | 2694 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.resumeRemoteComboFrozen |
| `rival2Name` | 296 | 2 | setup | MatchSetupCtl.initScene |
| `rivalCueKey` | 1210 | 2 | combo | ComboCtl.comboReset, RemoteComboCtl.tickRivalComboCue |
| `shadowRun` | 1434 | 2 | powers | UserDefensiveCtl.startShadow, UserDefensiveCtl.endShadowRun |
| `wdKey` | 2566 | 2 | poderes | ballWatchdog |
| `allyBrain` | 346 | 1 | setup | MatchSetupCtl.createActors |
| `allyTossAt` | 333 | 1 | rally | PointsCtl.startPoint |
| `ambientClock` | 1829 | 1 | setup | MatchSetupCtl.createWorld |
| `ambienteFrame` | 756 | 1 | render | MatchView.drawCourt |
| `ambienteKey` | 754 | 1 | render | MatchView.drawCourt |
| `aura` | 726 | 1 | setup | MatchSetupCtl.createActors |
| `autoBtn` | 1161 | 1 | setup | MatchSetupCtl.createControls |
| `backWall` | 649 | 1 | render | MatchView.drawCourt |
| `ball` | 194 | 1 | setup | MatchSetupCtl.createActors |
| `ballPulse` | 2063 | 1 | otros | tickBallPulse |
| `baseScrollX` | 227 | 1 | ui | layout |
| `board` | 895 | 1 | ui | createHud |
| `botAura` | 570 | 1 | setup | MatchSetupCtl.createControls |
| `botComboSlowUntil` | 1213 | 1 | combo | RemoteComboCtl.botComboContact |
| `botEmotes` | 685 | 1 | setup | MatchSetupCtl.preloadAssets |
| `botProd` | 624 | 1 | setup | MatchSetupCtl.initScene |
| `botRank` | 905 | 1 | setup | MatchSetupCtl.initScene |
| `botServeY` | 711 | 1 | rally | PointsCtl.startPoint |
| `botSuperSmashAt` | 1690 | 1 | bot | BotDriver.showBotSuperSmash |
| `chargeAura` | 735 | 1 | setup | MatchSetupCtl.createActors |
| `chargeKind` | 747 | 1 | setup | MatchSetupCtl.createActors |
| `chargeMeter` | 734 | 1 | setup | MatchSetupCtl.createActors |
| `chargeRing` | 732 | 1 | setup | MatchSetupCtl.createActors |
| `chargeSparks` | 736 | 1 | setup | MatchSetupCtl.createActors |
| `chargeSprite` | 748 | 1 | setup | MatchSetupCtl.createActors |
| `cine` | 665 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `coach` | 213 | 1 | setup | MatchSetupCtl.createControls |
| `colorStyle` | 2518 | 1 | setup | MatchSetupCtl.createActors |
| `comboGestureScore` | 877 | 1 | combo | ComboCtl.tickComboPause |
| `comboHud` | 776 | 1 | ui | createHud |
| `comboNoFigure` | 879 | 1 | combo | ComboCtl.tickComboPause |
| `controlsBackdrop` | 893 | 1 | ui | layout |
| `dashBtn` | 201 | 1 | setup | MatchSetupCtl.createControls |
| `dashFx` | 647 | 1 | setup | MatchSetupCtl.createWorld |
| `diag` | 2627 | 1 | net | NetLinkCtl.netSetup |
| `diagDef` | 2633 | 1 | net | NetRemotePowersCtl.netRemoteDefensive |
| `dizzy` | 758 | 1 | setup | MatchSetupCtl.createActors |
| `dizzyP` | 760 | 1 | setup | MatchSetupCtl.createActors |
| `doubles` | 289 | 1 | setup | MatchSetupCtl.initScene |
| `dropZeroFx` | 638 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `duelCamMid` | 566 | 1 | duel | DuelCtl.duelStart |
| `duelTestBtn` | 1165 | 1 | setup | MatchSetupCtl.createControls |
| `duo` | 298 | 1 | setup | MatchSetupCtl.initScene |
| `elementFx` | 636 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `emotes` | 205 | 1 | setup | MatchSetupCtl.createControls |
| `energyCine` | 686 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `energyImpact` | 689 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `evMap` | 934 | 1 | setup | MatchSetupCtl.initScene |
| `fire` | 669 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `fluStarved` | 2631 | 1 | net | NetRivalCtl.netBotTick |
| `ghosts` | 668 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `guide` | 146 | 1 | setup | MatchSetupCtl.initScene |
| `hitDbg` | 292 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `hud` | 775 | 1 | ui | createHud |
| `inferno` | 667 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `initData` | 902 | 1 | setup | MatchSetupCtl.initScene |
| `intro2v2` | 1051 | 1 | setup | MatchSetupCtl.initScene |
| `joy` | 200 | 1 | setup | MatchSetupCtl.createControls |
| `keys` | 234 | 1 | setup | MatchSetupCtl.bindInput |
| `lesson` | 221 | 1 | setup | MatchSetupCtl.initScene |
| `likeQueue` | 908 | 1 | setup | MatchSetupCtl.initScene |
| `lob` | 575 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `lobMarker` | 632 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `lobVignette` | 663 | 1 | setup | MatchSetupCtl.createWorld |
| `missions` | 370 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `net` | 512 | 1 | setup | MatchSetupCtl.initScene |
| `net2BotSend` | 342 | 1 | setup | MatchSetupCtl.createActors |
| `net2HostHitAt` | 344 | 1 | net | NetLinkCtl.netFlushHit |
| `net2MateEl` | 1441 | 1 | net | Net2Ctl.net2ApplyAction |
| `net2Rem` | 340 | 1 | setup | MatchSetupCtl.createActors |
| `netRemateDur` | 2698 | 1 | net | NetRemotePowersCtl.netRemoteRemate |
| `netTestOn` | 565 | 1 | rally | ServeFlowCtl.placeForServe |
| `netView` | 678 | 1 | render | MatchView.drawCourt |
| `passiveAgility` | 248 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passivePrecision` | 249 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveResistOn` | 255 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveSpin` | 253 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveStrength` | 251 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `pets` | 192 | 1 | setup | MatchSetupCtl.createActors |
| `player` | 190 | 1 | setup | MatchSetupCtl.createActors |
| `pointStats` | 630 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `rallyCountdown` | 717 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `rallyZeroAt` | 2565 | 1 | rally | PointsCtl.tickRallyClock |
| `rivalAura` | 743 | 1 | setup | MatchSetupCtl.createActors |
| `rivalChargeKind` | 749 | 1 | setup | MatchSetupCtl.createActors |
| `rivalChargeSprite` | 750 | 1 | setup | MatchSetupCtl.createActors |
| `rivalComboBtn` | 1177 | 1 | setup | MatchSetupCtl.createControls |
| `rivalCover` | 446 | 1 | doubles | DoublesCtl.doublesTick |
| `rivalLevel` | 189 | 1 | setup | MatchSetupCtl.initScene |
| `rivalPick` | 300 | 1 | setup | MatchSetupCtl.initScene |
| `rivalRing` | 744 | 1 | setup | MatchSetupCtl.createActors |
| `rivalSparks` | 741 | 1 | setup | MatchSetupCtl.createActors |
| `score` | 199 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `serveAI` | 707 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveAim` | 725 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveBox` | 703 | 1 | rally | ServeFlowCtl.computeServeBox |
| `serveClockText` | 714 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveCountdown` | 716 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveCtl` | 706 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveNormalBtn` | 723 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveSpinBtn` | 724 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveTag` | 640 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveZone` | 713 | 1 | rally | PointsCtl.startPoint |
| `sideScoreMarker` | 206 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 207 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 1186 | 1 | setup | MatchSetupCtl.createControls |
| `skyMeBtn` | 1163 | 1 | setup | MatchSetupCtl.createControls |
| `slowMo` | 607 | 1 | poderes | setSlowMo |
| `smashBtn` | 202 | 1 | setup | MatchSetupCtl.createControls |
| `smashEl` | 671 | 1 | setup | MatchSetupCtl.createControls |
| `smashGlow` | 1440 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `smoke` | 634 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `spectatorsCheer` | 1663 | 1 | render | MatchView.drawCourt |
| `spectatorsServe` | 1664 | 1 | render | MatchView.drawCourt |
| `stunFog` | 1164 | 1 | setup | MatchSetupCtl.createControls |
| `surrenderBtn` | 203 | 1 | setup | MatchSetupCtl.createControls |
| `testBtn` | 1162 | 1 | setup | MatchSetupCtl.createControls |
| `timingRing` | 738 | 1 | setup | MatchSetupCtl.createWorld |
| `tornado` | 691 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `tossFromDy` | 696 | 1 | rally | ServeFlowCtl.beginToss |
| `tut` | 2144 | 1 | setup | MatchSetupCtl.initScene |
| `tutMissions` | 215 | 1 | setup | MatchSetupCtl.initScene |
| `tutMissionsRequired` | 217 | 1 | setup | MatchSetupCtl.initScene |
| `tutorial` | 211 | 1 | setup | MatchSetupCtl.initScene |
| `tutorialBetMissAt` | 1660 | 1 | rally | PointsCtl.tutorialGuardPoint |
| `vertDir` | 232 | 1 | rally | MovementCtl.stagePlayer |
| `vertSince` | 233 | 1 | rally | MovementCtl.stagePlayer |
| `wallFx` | 650 | 1 | setup | MatchSetupCtl.createWorld |
| `windSphere` | 694 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `zone` | 246 | 1 | setup | MatchSetupCtl.createScoreAndZone |

Campos sin escrituras fuera de su declaración: `lastDir`, `state`, `shot`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `starGlows`, `defFailText`, `iceTrails`, `tutDirector`, `zoneCtl`, `racketCtl`, `slowCtl`, `meteorCtl`, `defDimCtl`, `samuraiCtl`, `defEvoCtl`, `rivalAgilityCtl`, `defHoldCtl`, `extraButtons`, `setup`, `movement`, `ballFlight`, `view`, `smashImpact`, `userDef`, `serveFlow`, `pointsCtl`, `hitsCtl`, `hitFxCtl`, `chargeCtl`, `remateCtl`, `netLink`, `netRival`, `netRemotePowers`, `net2Ctl`, `botDriver`, `botRemateCtl`, `doublesCtl`, `duelCtl`, `comboCtl`, `comboGestureCtl`, `comboSplitCtl`, `remoteComboCtl`, `hurricaneCtl`, `dogCtl`, `skyCtl`, `powerLift`, `apocCtl`, `legendCtl`, `infernoCtl`, `ultiCtl`, `ui`, `frameData`, `diag2`, `netDiag`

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
