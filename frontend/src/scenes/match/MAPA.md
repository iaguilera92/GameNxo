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

Medido: 2026-12-16 · campos: **357** · con 3+ temas (puntos calientes): **9** · sin escrituras (solo se leen o se inicializan): 62

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bot` | 192 | 8 | **bot, net, otros, rally, setup** | pickRival, asBot, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `maxLob` | 643 | 6 | **duel, net, rally, render, tutorial** | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, PointsCtl.checkBackWall, MatchView.stageCamera, L4.tickG4 |
| `maxLobWide` | 645 | 5 | **duel, net, rally, render, tutorial** | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, MatchView.stageCamera, L4.tickG4 |
| `netCineSeen` | 567 | 9 | **duel, escena, powers, setup** | stageCine, stageTime, DuelCtl.duelIntroEnd, DuelCtl.tickDuel, DuelCtl.duelEnd, ApocalipsisCtl.apocStart … (+3) |
| `ai` | 197 | 6 | **net, otros, rally, setup** | pickRival, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `brain` | 195 | 6 | **net, otros, rally, setup** | pickRival, Net2Ctl.net2ApplyHit, PointsCtl.startPoint, MatchSetupCtl.createActors |
| `autoPlay` | 1159 | 14 | **buttons, setup, tutorial** | ExtraButtonsCtl.makeAutoButton, MatchSetupCtl.createControls, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `paused` | 208 | 6 | **buttons, net, setup** | ExtraButtonsCtl.openSurrender, ExtraButtonsCtl.closeSurrender, NetLinkCtl.netHold, NetLinkCtl.netHoldEnd, MatchSetupCtl.resetForNewMatch, MatchSetupCtl.createControls |
| `skinSwapping` | 902 | 3 | **buttons, combo, setup** | ExtraButtonsCtl.toggleSkinPicker, RemoteComboCtl.toggleRivalComboPicker, MatchSetupCtl.resetForNewMatch |
| `netApplying` | 513 | 12 | doubles, net | DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, Net2Ctl.net2ApplyHit, NetLinkCtl.netApplyPoint, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction |
| `netLastMsgAt` | 2623 | 7 | net, setup | Net2Ctl.net2OnState, NetLinkCtl.netSetup, NetLinkCtl.netResume, MatchSetupCtl.createControls |
| `netRemote` | 534 | 7 | net, powers | NetLinkCtl.netSetup, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRemotePowersCtl.netEndBotFly, NetRemotePowersCtl.netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 1841 | 6 | bot, tutorial | moveToGuidedServeRest, BotDriver.steerBotToBall, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 363 | 5 | doubles, rally | DoublesCtl.allyDefensiveCheck, DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `netRivalSmashEl` | 675 | 5 | net, setup | Net2Ctl.net2ApplyAction, NetRemotePowersCtl.netRemoteSmashCine, NetRivalCtl.netApplyAction, MatchSetupCtl.createControls |
| `remateRescue` | 621 | 5 | powers, rally | RacketLostCtl.recoverRacket, RemateCtl.remateRescueStart, RemateCtl.stunRescueStart, ServeFlowCtl.placeForServe |
| `shotsThisPoint` | 257 | 5 | rally, tutorial | feedLessonBall, HitsCtl.recordHit, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `allyDash` | 362 | 4 | doubles, rally | DoublesCtl.allyMove, DoublesCtl.allyDefensive, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `allyRemote` | 337 | 4 | net, setup | Net2Ctl.net2MateAway, Net2Ctl.net2Promoted, Net2Ctl.net2MateBack, MatchSetupCtl.createActors |
| `botKit` | 679 | 4 | otros, setup | useRivalKit, MatchSetupCtl.preloadAssets |
| `charge` | 729 | 4 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge, MatchSetupCtl.resetForNewMatch |
| `chargeFull` | 730 | 4 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge, MatchSetupCtl.resetForNewMatch |
| `comboAgilityDive` | 780 | 4 | combo, rally | ComboCtl.comboActivate, ComboCtl.comboReset, ComboCtl.startComboAgilityCine, HitsCtl.playerLunge |
| `comboGestureAim` | 883 | 4 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.lungeShot, HitsCtl.playerHit |
| `comboReadyPending` | 890 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboReady, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `netBotLockUntil` | 538 | 4 | net, setup | NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRivalCtl.netRemoteLunge, MatchSetupCtl.createControls |
| `netForceAuthority` | 515 | 4 | poderes, rally | ballWatchdog, ServeFlowCtl.tossFault |
| `netRemateGrade` | 2710 | 4 | net, rally | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netWeak` | 2625 | 4 | net, setup | NetLinkCtl.netHold, NetLinkCtl.netSignalTick, MatchSetupCtl.createControls |
| `playerCombo` | 777 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboActivate, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `rallyOutMarkPending` | 721 | 4 | rally, setup | BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.startPoint, MatchSetupCtl.createServeAndFx |
| `rallyRemaining` | 719 | 4 | net, rally | NetRivalCtl.netApplyAction, PointsCtl.resetRallyClock, PointsCtl.tickRallyClock |
| `resistAura` | 1550 | 4 | powers, setup | SmashImpactCtl.resistAuraFx, SmashImpactCtl.resistShieldClear, SmashImpactCtl.resistShieldBurst, MatchSetupCtl.resetForNewMatch |
| `wdAt` | 2575 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `charging` | 727 | 3 | rally, setup | ChargeCtl.toggleCharge, ChargeCtl.stopCharge, MatchSetupCtl.resetForNewMatch |
| `comboAgilitySide` | 884 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboSpinSide` | 1896 | 3 | combo, rally | ComboCtl.tickComboPause, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboStrengthSide` | 881 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `dialog` | 207 | 3 | buttons, setup | ExtraButtonsCtl.openSurrender, ExtraButtonsCtl.closeSurrender, MatchSetupCtl.resetForNewMatch |
| `duel` | 549 | 3 | duel, setup | DuelCtl.duelStart, DuelCtl.duelEnd, MatchSetupCtl.createControls |
| `duelCamK` | 560 | 3 | duel, render | DuelCtl.duelCamera, MatchView.stageCamera |
| `evServeKind` | 938 | 3 | eventos, rally | resetMatchEventos, PointsCtl.startPoint, ServeFlowCtl.executeServe |
| `finaleBall` | 1662 | 3 | rally, setup | PointsCtl.stepFinaleBall, PointsCtl.pointTo, MatchSetupCtl.initScene |
| `lastDirAt` | 229 | 3 | rally, tutorial | MovementCtl.stagePlayer, L5.tickG5 |
| `lessonAim` | 225 | 3 | setup, tutorial | lessonAuto, lessonPlayerHit, MatchSetupCtl.initScene |
| `likeSink` | 906 | 3 | otros, setup | likeData, MatchSetupCtl.initScene |
| `lobZoomK` | 641 | 3 | render, setup | MatchView.stageCamera, MatchSetupCtl.createWorld |
| `netBotFly` | 545 | 3 | bot, net | BotDriver.botFly, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndBotFly |
| `netPendingToss` | 547 | 3 | net, rally | NetLinkCtl.netResume, NetRivalCtl.netApplyAction, PointsCtl.startPoint |
| `netPlaced` | 519 | 3 | rally, setup | PointsCtl.pointTo, ServeFlowCtl.placeForServe, MatchSetupCtl.createControls |
| `netPrevSmp` | 522 | 3 | net, setup | NetRivalCtl.netBotTick, NetRivalCtl.netAnchor, MatchSetupCtl.createControls |
| `rallyElapsed` | 718 | 3 | rally, tutorial | PointsCtl.resetRallyClock, PointsCtl.tickRallyClock, L8.tickG8 |
| `remoteComboUntil` | 887 | 3 | combo, net | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause, NetLinkCtl.netSetup |
| `rivalChargeSnd` | 752 | 3 | rally, setup | ChargeCtl.rivalChargeFx, MatchSetupCtl.createActors |
| `rivalComboPicker` | 1179 | 3 | combo, setup | RemoteComboCtl.toggleRivalComboPicker, MatchSetupCtl.resetForNewMatch |
| `rivalSpinAim` | 1208 | 3 | bot, combo | BotDriver.applyBotShot, ComboCtl.startComboPause |
| `rivalTestPending` | 1894 | 3 | setup, tutorial | MatchSetupCtl.resetForNewMatch, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveHint` | 703 | 3 | rally, setup | ServeFlowCtl.showServeHint, ServeFlowCtl.hideServeHint, MatchSetupCtl.resetForNewMatch |
| `skinPicker` | 1171 | 3 | buttons, setup | ExtraButtonsCtl.toggleSkinPicker, MatchSetupCtl.resetForNewMatch |
| `ally` | 289 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `ballHidden` | 1055 | 2 | rally, setup | BallFlightCtl.stageBall, MatchSetupCtl.createActors |
| `botDropZeroAt` | 627 | 2 | bot, setup | BotDriver.botHit, MatchSetupCtl.initScene |
| `botMissAt` | 1668 | 2 | rally, tutorial | PointsCtl.tutorialGuardPoint, L9c.tickG9c |
| `botName` | 186 | 2 | net, setup | NetLinkCtl.netSetup, MatchSetupCtl.initScene |
| `botNetPoint` | 625 | 2 | rally, setup | ServeFlowCtl.placeForServe, MatchSetupCtl.initScene |
| `botRemateGame` | 619 | 2 | bot, setup | BotRemateCtl.startBotRemate, MatchSetupCtl.createServeAndFx |
| `botRunTo` | 1836 | 2 | bot, rally | BotDriver.steerBotToBall, MovementCtl.stageRival |
| `botServeFaults` | 708 | 2 | rally, setup | ServeFlowCtl.serviceFault, MatchSetupCtl.createServeAndFx |
| `comboSpinBulge` | 880 | 2 | combo, rally | ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `contactClock` | 656 | 2 | rally, setup | BallFlightCtl.stageBall, MatchSetupCtl.createWorld |
| `coverKey` | 2537 | 2 | otros, setup | releaseCover, MatchSetupCtl.initScene |
| `duelLobUntil` | 559 | 2 | duel, net | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit |
| `ev` | 934 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `evFx` | 935 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `evHud` | 936 | 2 | eventos, setup | resetMatchEventos, MatchSetupCtl.createWorld |
| `guideCheckObjs` | 2097 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 630 | 2 | rally, setup | HitsCtl.recordHit, MatchSetupCtl.createServeAndFx |
| `lessonAsked` | 223 | 2 | setup, tutorial | lessonOnFeed, MatchSetupCtl.initScene |
| `lessonStep` | 221 | 2 | setup, tutorial | lessonPlayerHit, MatchSetupCtl.initScene |
| `netLastState` | 532 | 2 | net, setup | NetLinkCtl.netSendState, MatchSetupCtl.createControls |
| `netPingAt` | 2632 | 2 | net, setup | NetLinkCtl.netPingTick, MatchSetupCtl.createControls |
| `netPlacedAt` | 520 | 2 | rally, setup | ServeFlowCtl.placeForServe, MatchSetupCtl.createControls |
| `netPtOff` | 526 | 2 | net, setup | NetLinkCtl.netResume, MatchSetupCtl.createControls |
| `netRtt` | 2631 | 2 | net, setup | NetLinkCtl.netOnPong, MatchSetupCtl.createControls |
| `netStopRepeat` | 524 | 2 | net, setup | NetLinkCtl.netSendState, MatchSetupCtl.createControls |
| `perfectStreak` | 738 | 2 | rally, setup | HitsCtl.hitRewards, MatchSetupCtl.createWorld |
| `rallyDanger` | 717 | 2 | rally, setup | PointsCtl.drawRallyDanger, MatchSetupCtl.createServeAndFx |
| `rivalActors` | 292 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `rivalBrains` | 293 | 2 | 2v2, setup | resetMatchDoubles, MatchSetupCtl.createActors |
| `rivalComboTest` | 1178 | 2 | setup, tutorial | MatchSetupCtl.resetForNewMatch, TutorialDirector.resetPointRest |
| `rivalRingGold` | 744 | 2 | rally, setup | ChargeCtl.rivalChargeFx, MatchSetupCtl.createActors |
| `rivalSpinCamOut` | 771 | 2 | combo, render | RemoteComboCtl.botComboContact, MatchView.stageCamera |
| `serveControlsOn` | 185 | 2 | rally, setup | ServeFlowCtl.setServeUi, MatchSetupCtl.initScene |
| `simClock` | 652 | 2 | escena, setup | stageSend, MatchSetupCtl.createWorld |
| `simRealAt` | 654 | 2 | escena, setup | stageSend, MatchSetupCtl.createWorld |
| `smashFlightEl` | 672 | 2 | powers, setup | SmashImpactCtl.setSmashFlight, MatchSetupCtl.createControls |
| `smashImpactBounced` | 673 | 2 | powers, rally | SmashImpactCtl.setSmashFlight, HitFxCtl.bounceFx |
| `spinCamOut` | 769 | 2 | rally, render | HitsCtl.playerHit, MatchView.stageCamera |
| `tornadoImg` | 692 | 2 | powers, setup | PowerLift.tickHurricaneLift, MatchSetupCtl.createServeAndFx |
| `tutPointsWon` | 218 | 2 | rally, setup | PointsCtl.pointTo, MatchSetupCtl.initScene |
| `winGoalShown` | 1809 | 2 | rally, tutorial | PointsCtl.startPoint, TutorialDirector.resetMatch |
| `guideHand` | 181 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `dropZeroBack` | 1665 | 5 | rally | BallFlightCtl.stageBall, HitsCtl.recordHit, PointsCtl.checkDropZeroBack, PointsCtl.pointTo |
| `dropZeroCameBack` | 1667 | 4 | rally | BallFlightCtl.stageBall, PointsCtl.startPoint, PointsCtl.handleBounce |
| `guidedServeRestHeld` | 1842 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `ambienteHint` | 756 | 3 | setup | MatchSetupCtl.resetForNewMatch, MatchSetupCtl.preloadAssets, MatchSetupCtl.initScene |
| `botDashFx` | 542 | 3 | rally | MovementCtl.stageRival |
| `botDefTrace` | 1684 | 3 | bot | BotDriver.botDefLog, BotDriver.botDefLogDecision |
| `botDefTry` | 279 | 3 | rally | HitsCtl.recordHit, MovementCtl.stageRival, PointsCtl.pointTo |
| `botPlan` | 709 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.catchBall |
| `chargeFullAt` | 658 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.updateCharge, HitsCtl.playerHit |
| `chargeSnd` | 750 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboTapAt` | 1249 | 3 | golpes | hitTap |
| `defBallHold` | 1434 | 3 | powers | UserDefensiveCtl.activateDash, UserDefensiveCtl.releaseDefHold |
| `guideNotice` | 184 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 180 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 2098 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 576 | 3 | golpes | lobOwnerTick |
| `lungeAt` | 1776 | 3 | rally | HitsCtl.playerLunge, HitsCtl.lungeShot, PointsCtl.resetPointRally |
| `netBotDash` | 540 | 3 | net | NetRivalCtl.netBotTick, NetRivalCtl.netApplyAction |
| `netNextSecond` | 517 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.serveLetCall, ServeFlowCtl.serviceFault |
| `remateFall` | 613 | 3 | rally | RemateCtl.remateHit, RemateCtl.endRemateFall, RemateCtl.aerialDefensiveSwing |
| `remateRecover` | 608 | 3 | rally | MovementCtl.stagePlayer, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `remateWhiffBlock` | 615 | 3 | rally | HitsCtl.checkHits, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `rivalKits` | 351 | 3 | setup | MatchSetupCtl.preloadAssets |
| `serveReceiver` | 463 | 3 | rally | HitsCtl.recordHit, ServeFlowCtl.placeForServe |
| `_lastHitter` | 255 | 2 | rally | HitsCtl.recordHit, ServeFlowCtl.tossFault |
| `allyKit` | 352 | 2 | setup | MatchSetupCtl.preloadAssets |
| `allyName` | 294 | 2 | setup | MatchSetupCtl.initScene |
| `apocBallWatch` | 1057 | 2 | escena | stageRender |
| `ballPulseAt` | 2073 | 2 | otros | tickBallPulse |
| `botPoseHeld` | 175 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 1898 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 617 | 2 | bot | BotRemateCtl.startBotRemate, BotRemateCtl.endBotRemate |
| `comboGesturePerfect` | 874 | 2 | combo | ComboCtl.startComboPause, ComboCtl.tickComboPause |
| `comboGestureSub` | 886 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboGestureTitle` | 885 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboPause` | 782 | 2 | combo | ComboCtl.startComboPause, ComboCtl.clearComboPause |
| `diagPausedLogged` | 2643 | 2 | escena | stagePause |
| `duelFrozen` | 556 | 2 | duel | DuelCtl.duelLaunchLob, DuelCtl.releaseDuelActors |
| `duelZoomAmt` | 562 | 2 | duel | DuelCtl.duelStart, DuelCtl.duelCamera |
| `entering` | 1048 | 2 | otros | entranceWalk |
| `epicPoint` | 554 | 2 | rally | HitsCtl.recordHit, HitsCtl.playerHit |
| `flu` | 2637 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 179 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 183 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 176 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 177 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 577 | 2 | golpes | lobOwnerTick |
| `netBallHoldUntil` | 1437 | 2 | net | NetLinkCtl.netSetup, NetRivalCtl.netApplyAction |
| `netLungeAt` | 2628 | 2 | net | NetRemotePowersCtl.netRemoteDefensive, NetRivalCtl.netRemoteLunge |
| `netRemateHoldUntil` | 2708 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateOn` | 2699 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateRing` | 2704 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateT` | 2705 | 2 | net | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netBotTick |
| `prepBallHoldUntil` | 1439 | 2 | powers | UserDefensiveCtl.startWings |
| `remateCine` | 602 | 2 | rally | RemateCtl.startRemate, RemateCtl.endRemate |
| `remateShot` | 604 | 2 | rally | RemateCtl.remateHit |
| `remoteComboActor` | 888 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause |
| `remoteComboFrozen` | 2702 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.resumeRemoteComboFrozen |
| `rival2Name` | 295 | 2 | setup | MatchSetupCtl.initScene |
| `rivalCueKey` | 1209 | 2 | combo | ComboCtl.comboReset, RemoteComboCtl.tickRivalComboCue |
| `shadowRun` | 1442 | 2 | powers | UserDefensiveCtl.startShadow, UserDefensiveCtl.endShadowRun |
| `wdKey` | 2574 | 2 | poderes | ballWatchdog |
| `allyBrain` | 345 | 1 | setup | MatchSetupCtl.createActors |
| `allyTossAt` | 332 | 1 | rally | PointsCtl.startPoint |
| `ambientClock` | 1838 | 1 | setup | MatchSetupCtl.createWorld |
| `ambienteFrame` | 755 | 1 | render | MatchView.drawCourt |
| `ambienteKey` | 753 | 1 | render | MatchView.drawCourt |
| `aura` | 725 | 1 | setup | MatchSetupCtl.createActors |
| `autoBtn` | 1160 | 1 | setup | MatchSetupCtl.createControls |
| `backWall` | 648 | 1 | render | MatchView.drawCourt |
| `ball` | 193 | 1 | setup | MatchSetupCtl.createActors |
| `ballPulse` | 2072 | 1 | otros | tickBallPulse |
| `baseScrollX` | 226 | 1 | ui | layout |
| `board` | 894 | 1 | ui | createHud |
| `botAura` | 569 | 1 | setup | MatchSetupCtl.createControls |
| `botComboSlowUntil` | 1212 | 1 | combo | RemoteComboCtl.botComboContact |
| `botEmotes` | 684 | 1 | setup | MatchSetupCtl.preloadAssets |
| `botProd` | 623 | 1 | setup | MatchSetupCtl.initScene |
| `botRank` | 904 | 1 | setup | MatchSetupCtl.initScene |
| `botServeY` | 710 | 1 | rally | PointsCtl.startPoint |
| `botSuperSmashAt` | 1699 | 1 | bot | BotDriver.showBotSuperSmash |
| `chargeAura` | 734 | 1 | setup | MatchSetupCtl.createActors |
| `chargeKind` | 746 | 1 | setup | MatchSetupCtl.createActors |
| `chargeMeter` | 733 | 1 | setup | MatchSetupCtl.createActors |
| `chargeRing` | 731 | 1 | setup | MatchSetupCtl.createActors |
| `chargeSparks` | 735 | 1 | setup | MatchSetupCtl.createActors |
| `chargeSprite` | 747 | 1 | setup | MatchSetupCtl.createActors |
| `cine` | 664 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `coach` | 212 | 1 | setup | MatchSetupCtl.createControls |
| `colorStyle` | 2526 | 1 | setup | MatchSetupCtl.createActors |
| `comboGestureScore` | 876 | 1 | combo | ComboCtl.tickComboPause |
| `comboHud` | 775 | 1 | ui | createHud |
| `comboNoFigure` | 878 | 1 | combo | ComboCtl.tickComboPause |
| `controlsBackdrop` | 892 | 1 | ui | layout |
| `dashBtn` | 200 | 1 | setup | MatchSetupCtl.createControls |
| `dashFx` | 646 | 1 | setup | MatchSetupCtl.createWorld |
| `defHoldUntil` | 1435 | 1 | powers | UserDefensiveCtl.activateDash |
| `diag` | 2635 | 1 | net | NetLinkCtl.netSetup |
| `diagDef` | 2641 | 1 | net | NetRemotePowersCtl.netRemoteDefensive |
| `dizzy` | 757 | 1 | setup | MatchSetupCtl.createActors |
| `dizzyP` | 759 | 1 | setup | MatchSetupCtl.createActors |
| `doubles` | 288 | 1 | setup | MatchSetupCtl.initScene |
| `dropZeroFx` | 637 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `duelCamMid` | 565 | 1 | duel | DuelCtl.duelStart |
| `duelTestBtn` | 1164 | 1 | setup | MatchSetupCtl.createControls |
| `duo` | 297 | 1 | setup | MatchSetupCtl.initScene |
| `elementFx` | 635 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `emotes` | 204 | 1 | setup | MatchSetupCtl.createControls |
| `energyCine` | 685 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `energyImpact` | 688 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `evMap` | 933 | 1 | setup | MatchSetupCtl.initScene |
| `fire` | 668 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `fluStarved` | 2639 | 1 | net | NetRivalCtl.netBotTick |
| `ghosts` | 667 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `guide` | 145 | 1 | setup | MatchSetupCtl.initScene |
| `hitDbg` | 291 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `hud` | 774 | 1 | ui | createHud |
| `inferno` | 666 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `initData` | 901 | 1 | setup | MatchSetupCtl.initScene |
| `intro2v2` | 1050 | 1 | setup | MatchSetupCtl.initScene |
| `joy` | 199 | 1 | setup | MatchSetupCtl.createControls |
| `keys` | 233 | 1 | setup | MatchSetupCtl.bindInput |
| `lesson` | 220 | 1 | setup | MatchSetupCtl.initScene |
| `likeQueue` | 907 | 1 | setup | MatchSetupCtl.initScene |
| `lob` | 574 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `lobMarker` | 631 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `lobVignette` | 662 | 1 | setup | MatchSetupCtl.createWorld |
| `missions` | 369 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `net` | 511 | 1 | setup | MatchSetupCtl.initScene |
| `net2BotSend` | 341 | 1 | setup | MatchSetupCtl.createActors |
| `net2HostHitAt` | 343 | 1 | net | NetLinkCtl.netFlushHit |
| `net2MateEl` | 1449 | 1 | net | Net2Ctl.net2ApplyAction |
| `net2Rem` | 339 | 1 | setup | MatchSetupCtl.createActors |
| `netRemateDur` | 2706 | 1 | net | NetRemotePowersCtl.netRemoteRemate |
| `netTestOn` | 564 | 1 | rally | ServeFlowCtl.placeForServe |
| `netView` | 677 | 1 | render | MatchView.drawCourt |
| `passiveAgility` | 247 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passivePrecision` | 248 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveResistOn` | 254 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveSpin` | 252 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `passiveStrength` | 250 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `pets` | 191 | 1 | setup | MatchSetupCtl.createActors |
| `player` | 189 | 1 | setup | MatchSetupCtl.createActors |
| `pointStats` | 629 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `rallyCountdown` | 716 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `rallyZeroAt` | 2573 | 1 | rally | PointsCtl.tickRallyClock |
| `rivalAura` | 742 | 1 | setup | MatchSetupCtl.createActors |
| `rivalChargeKind` | 748 | 1 | setup | MatchSetupCtl.createActors |
| `rivalChargeSprite` | 749 | 1 | setup | MatchSetupCtl.createActors |
| `rivalComboBtn` | 1176 | 1 | setup | MatchSetupCtl.createControls |
| `rivalCover` | 445 | 1 | doubles | DoublesCtl.doublesTick |
| `rivalLevel` | 188 | 1 | setup | MatchSetupCtl.initScene |
| `rivalPick` | 299 | 1 | setup | MatchSetupCtl.initScene |
| `rivalRing` | 743 | 1 | setup | MatchSetupCtl.createActors |
| `rivalSparks` | 740 | 1 | setup | MatchSetupCtl.createActors |
| `score` | 198 | 1 | setup | MatchSetupCtl.createScoreAndZone |
| `serveAI` | 706 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveAim` | 724 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveBox` | 702 | 1 | rally | ServeFlowCtl.computeServeBox |
| `serveClockText` | 713 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveCountdown` | 715 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveCtl` | 705 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveNormalBtn` | 722 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveSpinBtn` | 723 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveTag` | 639 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `serveZone` | 712 | 1 | rally | PointsCtl.startPoint |
| `sideScoreMarker` | 205 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 206 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 1185 | 1 | setup | MatchSetupCtl.createControls |
| `skyMeBtn` | 1162 | 1 | setup | MatchSetupCtl.createControls |
| `slowMo` | 606 | 1 | poderes | setSlowMo |
| `smashBtn` | 201 | 1 | setup | MatchSetupCtl.createControls |
| `smashEl` | 670 | 1 | setup | MatchSetupCtl.createControls |
| `smashGlow` | 1448 | 1 | setup | MatchSetupCtl.resetForNewMatch |
| `smoke` | 633 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `spectatorsCheer` | 1672 | 1 | render | MatchView.drawCourt |
| `spectatorsServe` | 1673 | 1 | render | MatchView.drawCourt |
| `stunFog` | 1163 | 1 | setup | MatchSetupCtl.createControls |
| `surrenderBtn` | 202 | 1 | setup | MatchSetupCtl.createControls |
| `testBtn` | 1161 | 1 | setup | MatchSetupCtl.createControls |
| `timingRing` | 737 | 1 | setup | MatchSetupCtl.createWorld |
| `tornado` | 690 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `tossFromDy` | 695 | 1 | rally | ServeFlowCtl.beginToss |
| `tut` | 2153 | 1 | setup | MatchSetupCtl.initScene |
| `tutMissions` | 214 | 1 | setup | MatchSetupCtl.initScene |
| `tutMissionsRequired` | 216 | 1 | setup | MatchSetupCtl.initScene |
| `tutorial` | 210 | 1 | setup | MatchSetupCtl.initScene |
| `tutorialBetMissAt` | 1669 | 1 | rally | PointsCtl.tutorialGuardPoint |
| `vertDir` | 231 | 1 | rally | MovementCtl.stagePlayer |
| `vertSince` | 232 | 1 | rally | MovementCtl.stagePlayer |
| `wallFx` | 649 | 1 | setup | MatchSetupCtl.createWorld |
| `windSphere` | 693 | 1 | setup | MatchSetupCtl.createServeAndFx |
| `zone` | 245 | 1 | setup | MatchSetupCtl.createScoreAndZone |

Campos sin escrituras fuera de su declaración: `lastDir`, `state`, `shot`, `allyCover`, `serveFormation`, `netInterp`, `timing`, `motion`, `orbFocusBuf`, `botCombos`, `comboBotResistUntil`, `levelIntros`, `autoAim`, `starGlows`, `defFailText`, `iceTrails`, `tutDirector`, `zoneCtl`, `racketCtl`, `slowCtl`, `meteorCtl`, `defDimCtl`, `samuraiCtl`, `defEvoCtl`, `rivalAgilityCtl`, `extraButtons`, `setup`, `movement`, `ballFlight`, `view`, `smashImpact`, `userDef`, `serveFlow`, `pointsCtl`, `hitsCtl`, `hitFxCtl`, `chargeCtl`, `remateCtl`, `netLink`, `netRival`, `netRemotePowers`, `net2Ctl`, `botDriver`, `botRemateCtl`, `doublesCtl`, `duelCtl`, `comboCtl`, `comboGestureCtl`, `comboSplitCtl`, `remoteComboCtl`, `hurricaneCtl`, `dogCtl`, `skyCtl`, `powerLift`, `apocCtl`, `legendCtl`, `infernoCtl`, `ultiCtl`, `ui`, `frameData`, `diag2`, `netDiag`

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
