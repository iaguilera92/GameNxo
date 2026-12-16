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

Medido: 2026-12-16 · campos: **366** · con 3+ temas (puntos calientes): **9** · sin escrituras (solo se leen o se inicializan): 59

| Campo | Línea | Escrituras | Temas | Quién escribe (hasta 6) |
|---|---|---|---|---|
| `bot` | 229 | 8 | **bot, escena, net, otros, rally** | pickRival, create, asBot, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `maxLob` | 680 | 6 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, PointsCtl.checkBackWall, L4.tickG4 |
| `maxLobWide` | 682 | 5 | **duel, escena, net, rally, tutorial** | stageCamera, DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit, HitsCtl.chooseShotTarget, L4.tickG4 |
| `ai` | 234 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `brain` | 232 | 6 | **escena, net, otros, rally** | pickRival, create, Net2Ctl.net2ApplyHit, PointsCtl.startPoint |
| `autoPlay` | 1992 | 14 | **escena, tutorial, ui** | create, makeAutoButton, L9c.g9cStartAtCombo, L9c.g9cStartReady, L9c.tickG9c, TutorialDirector.resetPointRedo … (+1) |
| `netCineSeen` | 604 | 9 | **duel, escena, powers** | create, stageCine, stageTime, DuelCtl.duelIntroEnd, DuelCtl.tickDuel, DuelCtl.duelEnd … (+3) |
| `paused` | 245 | 6 | **escena, net, ui** | create, openSurrender, closeSurrender, NetLinkCtl.netHold, NetLinkCtl.netHoldEnd |
| `skinSwapping` | 1037 | 3 | **combo, escena, otros** | create, toggleSkinPicker, RemoteComboCtl.toggleRivalComboPicker |
| `netApplying` | 550 | 12 | doubles, net | DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, Net2Ctl.net2ApplyHit, NetLinkCtl.netApplyPoint, NetRivalCtl.netApplyHit, NetRivalCtl.netApplyAction |
| `netLastMsgAt` | 4423 | 7 | escena, net | create, Net2Ctl.net2OnState, NetLinkCtl.netSetup, NetLinkCtl.netResume |
| `netRemote` | 571 | 7 | net, powers | NetLinkCtl.netSetup, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRemotePowersCtl.netEndBotFly, NetRemotePowersCtl.netPlaceRemote, DogDefenseCtl.playDogDef … (+1) |
| `botRun` | 3113 | 6 | bot, tutorial | moveToGuidedServeRest, BotDriver.steerBotToBall, L6.tickG6, L7.tickG7 |
| `allyDashBall` | 400 | 5 | doubles, rally | DoublesCtl.allyDefensiveCheck, DoublesCtl.applyAllyShot, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `dropZeroBack` | 2820 | 5 | escena, rally | stageBall, HitsCtl.recordHit, PointsCtl.checkDropZeroBack, PointsCtl.pointTo |
| `netRivalSmashEl` | 713 | 5 | escena, net | create, Net2Ctl.net2ApplyAction, NetRemotePowersCtl.netRemoteSmashCine, NetRivalCtl.netApplyAction |
| `remateRescue` | 658 | 5 | powers, rally | RacketLostCtl.recoverRacket, RemateCtl.remateRescueStart, RemateCtl.stunRescueStart, ServeFlowCtl.placeForServe |
| `shotsThisPoint` | 294 | 5 | rally, tutorial | feedLessonBall, HitsCtl.recordHit, L2.feedPracticeReturn, L9c.g9cStartAtCombo, Scripted.spBotShot |
| `allyDash` | 399 | 4 | doubles, rally | DoublesCtl.allyMove, DoublesCtl.allyDefensive, DoublesCtl.allyImpact, PointsCtl.startPoint |
| `allyRemote` | 374 | 4 | escena, net | create, Net2Ctl.net2MateAway, Net2Ctl.net2Promoted, Net2Ctl.net2MateBack |
| `autoServeT` | 2002 | 4 | otros, ui | makeAutoButton, autoTick |
| `botKit` | 718 | 4 | escena, otros | useRivalKit, preload |
| `charge` | 770 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `chargeFull` | 771 | 4 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge, ChargeCtl.updateCharge |
| `comboAgilityDive` | 822 | 4 | combo, rally | startComboAgilityCine, ComboCtl.comboActivate, ComboCtl.comboReset, HitsCtl.playerLunge |
| `comboGestureAim` | 925 | 4 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.lungeShot, HitsCtl.playerHit |
| `comboReadyPending` | 932 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboReady, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `dropZeroCameBack` | 2822 | 4 | escena, rally | stageBall, PointsCtl.startPoint, PointsCtl.handleBounce |
| `netBotLockUntil` | 575 | 4 | escena, net | create, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netRemoteWarp, NetRivalCtl.netRemoteLunge |
| `netForceAuthority` | 552 | 4 | poderes, rally | ballWatchdog, ServeFlowCtl.tossFault |
| `netRemateGrade` | 4563 | 4 | net, rally | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netApplyHit, ServeFlowCtl.placeForServe |
| `netWeak` | 4425 | 4 | escena, net | create, NetLinkCtl.netHold, NetLinkCtl.netSignalTick |
| `playerCombo` | 819 | 4 | combo, tutorial | ComboCtl.comboCharge, ComboCtl.comboActivate, ComboCtl.comboReset, TutorialDirector.resetPointRest |
| `rallyOutMarkPending` | 762 | 4 | escena, rally | create, stageBall, HitsCtl.recordHit, PointsCtl.startPoint |
| `rallyRemaining` | 760 | 4 | net, puntos | resetRallyClock, tickRallyClock, NetRivalCtl.netApplyAction |
| `resistAura` | 2693 | 4 | escena, powers | create, SmashImpactCtl.resistAuraFx, SmashImpactCtl.resistShieldClear, SmashImpactCtl.resistShieldBurst |
| `wdAt` | 4375 | 4 | otros, poderes | ballWatchdog, wdTouch |
| `botDefTry` | 316 | 3 | escena, rally | stageRival, HitsCtl.recordHit, PointsCtl.pointTo |
| `charging` | 768 | 3 | escena, rally | create, ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboAgilitySide` | 926 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboSpinSide` | 3168 | 3 | combo, rally | ComboCtl.tickComboPause, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `comboStrengthSide` | 923 | 3 | combo, rally | ComboCtl.comboReset, ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `dialog` | 244 | 3 | escena, ui | create, openSurrender, closeSurrender |
| `duel` | 586 | 3 | duel, escena | create, DuelCtl.duelStart, DuelCtl.duelEnd |
| `duelCamK` | 597 | 3 | duel, escena | stageCamera, DuelCtl.duelCamera |
| `evServeKind` | 1073 | 3 | eventos, rally | resetMatchEventos, PointsCtl.startPoint, ServeFlowCtl.executeServe |
| `finaleBall` | 2817 | 3 | escena, rally | init, PointsCtl.stepFinaleBall, PointsCtl.pointTo |
| `lastDirAt` | 266 | 3 | escena, tutorial | stagePlayer, L5.tickG5 |
| `lessonAim` | 262 | 3 | escena, tutorial | init, lessonAuto, lessonPlayerHit |
| `likeSink` | 1041 | 3 | escena, otros | likeData, init |
| `netBotFly` | 582 | 3 | bot, net | BotDriver.botFly, NetRemotePowersCtl.netRemoteDefensive, NetRemotePowersCtl.netEndBotFly |
| `netPendingToss` | 584 | 3 | net, rally | NetLinkCtl.netResume, NetRivalCtl.netApplyAction, PointsCtl.startPoint |
| `netPlaced` | 556 | 3 | escena, rally | create, PointsCtl.pointTo, ServeFlowCtl.placeForServe |
| `netPrevSmp` | 559 | 3 | escena, net | create, NetRivalCtl.netBotTick, NetRivalCtl.netAnchor |
| `rallyElapsed` | 759 | 3 | puntos, tutorial | resetRallyClock, tickRallyClock, L8.tickG8 |
| `remateRecover` | 645 | 3 | escena, rally | stagePlayer, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `remoteComboUntil` | 929 | 3 | combo, net | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause, NetLinkCtl.netSetup |
| `rivalChargeSnd` | 794 | 3 | escena, golpes | create, rivalChargeFx |
| `rivalComboPicker` | 2102 | 3 | combo, escena | create, RemoteComboCtl.toggleRivalComboPicker |
| `rivalSpinAim` | 2351 | 3 | bot, combo | BotDriver.applyBotShot, ComboCtl.startComboPause |
| `rivalTestPending` | 3166 | 3 | escena, tutorial | create, L9c.tickG9c, TutorialDirector.resetPointRest |
| `serveHint` | 744 | 3 | escena, rally | create, ServeFlowCtl.showServeHint, ServeFlowCtl.hideServeHint |
| `skinPicker` | 2039 | 3 | escena, otros | create, toggleSkinPicker |
| `ally` | 326 | 2 | 2v2, escena | resetMatchDoubles, create |
| `botDropZeroAt` | 664 | 2 | bot, escena | init, BotDriver.botHit |
| `botMissAt` | 2823 | 2 | rally, tutorial | PointsCtl.tutorialGuardPoint, L9c.tickG9c |
| `botName` | 223 | 2 | escena, net | init, NetLinkCtl.netSetup |
| `botNetPoint` | 662 | 2 | escena, rally | init, ServeFlowCtl.placeForServe |
| `botRemateGame` | 656 | 2 | bot, escena | create, BotRemateCtl.startBotRemate |
| `botRunTo` | 3108 | 2 | bot, escena | stageRival, BotDriver.steerBotToBall |
| `botServeFaults` | 749 | 2 | escena, rally | create, ServeFlowCtl.serviceFault |
| `comboSpinBulge` | 922 | 2 | combo, rally | ComboGesture.resolveComboGesture, HitsCtl.playerHit |
| `coverKey` | 4329 | 2 | escena, otros | init, releaseCover |
| `duelLobUntil` | 596 | 2 | duel, net | DuelCtl.duelLaunchLob, NetRivalCtl.netApplyHit |
| `ev` | 1069 | 2 | escena, eventos | resetMatchEventos, create |
| `evFx` | 1070 | 2 | escena, eventos | resetMatchEventos, create |
| `evHud` | 1071 | 2 | escena, eventos | resetMatchEventos, create |
| `guideCheckObjs` | 3369 | 2 | otros, tutorial | keepCheckBehind, TutorialDirector.resetMatchUi |
| `lastActorBySide` | 667 | 2 | escena, rally | create, HitsCtl.recordHit |
| `lessonAsked` | 260 | 2 | escena, tutorial | init, lessonOnFeed |
| `lessonStep` | 258 | 2 | escena, tutorial | init, lessonPlayerHit |
| `netLastState` | 569 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `netPingAt` | 4432 | 2 | escena, net | create, NetLinkCtl.netPingTick |
| `netPlacedAt` | 557 | 2 | escena, rally | create, ServeFlowCtl.placeForServe |
| `netPtOff` | 563 | 2 | escena, net | create, NetLinkCtl.netResume |
| `netRtt` | 4431 | 2 | escena, net | create, NetLinkCtl.netOnPong |
| `netStopRepeat` | 561 | 2 | escena, net | create, NetLinkCtl.netSendState |
| `perfectStreak` | 780 | 2 | escena, rally | create, HitsCtl.hitRewards |
| `rallyDanger` | 758 | 2 | escena, puntos | create, drawRallyDanger |
| `rivalActors` | 329 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalBrains` | 330 | 2 | 2v2, escena | resetMatchDoubles, create |
| `rivalComboTest` | 2101 | 2 | escena, tutorial | create, TutorialDirector.resetPointRest |
| `rivalRingGold` | 786 | 2 | escena, golpes | create, rivalChargeFx |
| `rivalSpinCamOut` | 813 | 2 | combo, escena | stageCamera, RemoteComboCtl.botComboContact |
| `serveControlsOn` | 222 | 2 | escena, rally | init, ServeFlowCtl.setServeUi |
| `smashFlightEl` | 710 | 2 | escena, powers | create, SmashImpactCtl.setSmashFlight |
| `smashImpactBounced` | 711 | 2 | powers, rally | SmashImpactCtl.setSmashFlight, HitFxCtl.bounceFx |
| `spinCamOut` | 811 | 2 | escena, rally | stageCamera, HitsCtl.playerHit |
| `tornadoImg` | 731 | 2 | escena, powers | create, PowerLift.tickHurricaneLift |
| `tutPointsWon` | 255 | 2 | escena, rally | init, PointsCtl.pointTo |
| `winGoalShown` | 3081 | 2 | rally, tutorial | PointsCtl.startPoint, TutorialDirector.resetMatch |
| `guideHand` | 218 | 11 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guidedServeRestHeld` | 3114 | 4 | tutorial | guidedReturnServe, holdGuidedServeRest, L8.g8Reset, TutorialDirector.onCreateL8 |
| `rallyStillT` | 3413 | 4 | puntos | resetRallyClock, tickRallyClock |
| `ambienteHint` | 798 | 3 | escena | preload, init, create |
| `autoContactT` | 2004 | 3 | otros | autoMoveVector |
| `botDashFx` | 579 | 3 | escena | stageRival |
| `botDefTrace` | 2860 | 3 | bot | BotDriver.botDefLog, BotDriver.botDefLogDecision |
| `botPlan` | 750 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.catchBall |
| `chargeFullAt` | 696 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.updateCharge, HitsCtl.playerHit |
| `chargeSnd` | 792 | 3 | rally | ChargeCtl.toggleCharge, ChargeCtl.stopCharge |
| `comboTapAt` | 2392 | 3 | golpes | hitTap |
| `defBallHold` | 2577 | 3 | powers | UserDefensiveCtl.activateDash, UserDefensiveCtl.releaseDefHold |
| `guideNotice` | 221 | 3 | tutorial | L2.l2AimTick, TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZonePts` | 217 | 3 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideZoneSuccess` | 3370 | 3 | tutorial | guideCheck, TutorialDirector.resetMatchUi |
| `lobOwner` | 613 | 3 | golpes | lobOwnerTick |
| `lobZoomK` | 678 | 3 | escena | create, stageCamera |
| `lungeAt` | 2966 | 3 | rally | HitsCtl.playerLunge, HitsCtl.lungeShot, PointsCtl.resetPointRally |
| `netBotDash` | 577 | 3 | net | NetRivalCtl.netBotTick, NetRivalCtl.netApplyAction |
| `netNextSecond` | 554 | 3 | rally | PointsCtl.startPoint, ServeFlowCtl.serveLetCall, ServeFlowCtl.serviceFault |
| `rallyZeroT` | 3415 | 3 | puntos | resetRallyClock, tickRallyClock |
| `remateFall` | 650 | 3 | rally | RemateCtl.remateHit, RemateCtl.endRemateFall, RemateCtl.aerialDefensiveSwing |
| `remateWhiffBlock` | 652 | 3 | rally | HitsCtl.checkHits, RemateCtl.remateHit, ServeFlowCtl.placeForServe |
| `rivalKits` | 388 | 3 | escena | preload |
| `rivalSpriteOn` | 772 | 3 | golpes | rivalChargeFx |
| `serveReceiver` | 500 | 3 | rally | HitsCtl.recordHit, ServeFlowCtl.placeForServe |
| `_lastHitter` | 292 | 2 | rally | HitsCtl.recordHit, ServeFlowCtl.tossFault |
| `allyKit` | 389 | 2 | escena | preload |
| `allyName` | 331 | 2 | escena | init |
| `apocBallWatch` | 1720 | 2 | escena | stageRender |
| `autoChargeWant` | 2005 | 2 | otros | autoTick |
| `ballHidden` | 1718 | 2 | escena | create, stageBall |
| `ballPulseAt` | 3345 | 2 | otros | tickBallPulse |
| `botPoseHeld` | 212 | 2 | tutorial | TutorialDirector.tickGuide |
| `botPoseLocked` | 3170 | 2 | tutorial | L8.g8Reset, TutorialDirector.tickGuide |
| `botRemate` | 654 | 2 | bot | BotRemateCtl.startBotRemate, BotRemateCtl.endBotRemate |
| `comboGesturePerfect` | 916 | 2 | combo | ComboCtl.startComboPause, ComboCtl.tickComboPause |
| `comboGestureSub` | 928 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboGestureTitle` | 927 | 2 | combo | ComboGesture.showComboGestureTutorial, ComboGesture.hideComboGestureTutorial |
| `comboPause` | 824 | 2 | combo | ComboCtl.startComboPause, ComboCtl.clearComboPause |
| `contactClock` | 694 | 2 | escena | create, stageBall |
| `diagPausedLogged` | 4443 | 2 | escena | stagePause |
| `duelFrozen` | 593 | 2 | duel | DuelCtl.duelLaunchLob, DuelCtl.releaseDuelActors |
| `duelZoomAmt` | 599 | 2 | duel | DuelCtl.duelStart, DuelCtl.duelCamera |
| `entering` | 1711 | 2 | otros | entranceWalk |
| `epicPoint` | 591 | 2 | rally | HitsCtl.recordHit, HitsCtl.playerHit |
| `flu` | 4437 | 2 | red-diag | NetDiag.fluTick, NetDiag.diagReset |
| `guideDim` | 216 | 2 | tutorial | GuideDim.tickGuideDim, TutorialDirector.resetMatch |
| `guideTapBox` | 220 | 2 | tutorial | TutorialDirector.resetMatchUi, TutorialDirector.tickGuide |
| `guideText` | 213 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `guideZone` | 214 | 2 | tutorial | TutorialDirector.resetMatch, TutorialDirector.tickGuide |
| `lobOwnerRx` | 614 | 2 | golpes | lobOwnerTick |
| `maxLobK` | 683 | 2 | escena | stageCamera |
| `netBallHoldUntil` | 2580 | 2 | net | NetLinkCtl.netSetup, NetRivalCtl.netApplyAction |
| `netLungeAt` | 4428 | 2 | net | NetRemotePowersCtl.netRemoteDefensive, NetRivalCtl.netRemoteLunge |
| `netRemateHoldUntil` | 4561 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateOn` | 4552 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateRing` | 4557 | 2 | net | NetRemotePowersCtl.netRemoteRemate |
| `netRemateT` | 4558 | 2 | net | NetRemotePowersCtl.netRemoteRemate, NetRivalCtl.netBotTick |
| `prepBallHoldUntil` | 2582 | 2 | powers | UserDefensiveCtl.startWings |
| `rallyZeroLogged` | 4371 | 2 | puntos | resetRallyClock, tickRallyClock |
| `remateCine` | 639 | 2 | rally | RemateCtl.startRemate, RemateCtl.endRemate |
| `remateShot` | 641 | 2 | rally | RemateCtl.remateHit |
| `remoteComboActor` | 930 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.clearRemoteComboPause |
| `remoteComboFrozen` | 4555 | 2 | combo | RemoteComboCtl.netRemoteComboPause, RemoteComboCtl.resumeRemoteComboFrozen |
| `rival2Name` | 332 | 2 | escena | init |
| `rivalCueKey` | 2352 | 2 | combo | ComboCtl.comboReset, RemoteComboCtl.tickRivalComboCue |
| `shadowRun` | 2585 | 2 | powers | UserDefensiveCtl.startShadow, UserDefensiveCtl.endShadowRun |
| `simClock` | 690 | 2 | escena | create, stageSend |
| `simRealAt` | 692 | 2 | escena | create, stageSend |
| `wdKey` | 4374 | 2 | poderes | ballWatchdog |
| `allyBrain` | 382 | 1 | escena | create |
| `allyTossAt` | 369 | 1 | rally | PointsCtl.startPoint |
| `ambientClock` | 3110 | 1 | escena | create |
| `ambienteFrame` | 797 | 1 | render | MatchView.drawCourt |
| `ambienteKey` | 795 | 1 | render | MatchView.drawCourt |
| `aura` | 766 | 1 | escena | create |
| `autoAbilFor` | 2007 | 1 | otros | autoTick |
| `autoAimAt` | 2000 | 1 | otros | autoTick |
| `autoBtn` | 1993 | 1 | escena | create |
| `autoGap` | 2001 | 1 | otros | autoMoveVector |
| `backWall` | 686 | 1 | render | MatchView.drawCourt |
| `ball` | 230 | 1 | escena | create |
| `ballPulse` | 3344 | 1 | otros | tickBallPulse |
| `baseScrollX` | 263 | 1 | ui | layout |
| `board` | 936 | 1 | ui | createHud |
| `botAura` | 606 | 1 | escena | create |
| `botComboSlowUntil` | 2355 | 1 | combo | RemoteComboCtl.botComboContact |
| `botEmotes` | 723 | 1 | escena | preload |
| `botProd` | 660 | 1 | escena | init |
| `botRank` | 1039 | 1 | escena | init |
| `botServeY` | 751 | 1 | rally | PointsCtl.startPoint |
| `botSuperSmashAt` | 2875 | 1 | bot | BotDriver.showBotSuperSmash |
| `chargeAura` | 776 | 1 | escena | create |
| `chargeKind` | 788 | 1 | escena | create |
| `chargeMeter` | 775 | 1 | escena | create |
| `chargeRing` | 773 | 1 | escena | create |
| `chargeSparks` | 777 | 1 | escena | create |
| `chargeSprite` | 789 | 1 | escena | create |
| `cine` | 702 | 1 | escena | create |
| `coach` | 249 | 1 | escena | create |
| `colorStyle` | 4318 | 1 | escena | create |
| `comboGestureScore` | 918 | 1 | combo | ComboCtl.tickComboPause |
| `comboHud` | 817 | 1 | ui | createHud |
| `comboNoFigure` | 920 | 1 | combo | ComboCtl.tickComboPause |
| `controlsBackdrop` | 934 | 1 | ui | layout |
| `dashBtn` | 237 | 1 | escena | create |
| `dashFx` | 684 | 1 | escena | create |
| `defHoldUntil` | 2578 | 1 | powers | UserDefensiveCtl.activateDash |
| `diag` | 4435 | 1 | net | NetLinkCtl.netSetup |
| `diagDef` | 4441 | 1 | net | NetRemotePowersCtl.netRemoteDefensive |
| `dizzy` | 799 | 1 | escena | create |
| `dizzyP` | 801 | 1 | escena | create |
| `doubles` | 325 | 1 | escena | init |
| `dropZeroFx` | 674 | 1 | escena | create |
| `duelCamMid` | 602 | 1 | duel | DuelCtl.duelStart |
| `duelTestBtn` | 1997 | 1 | escena | create |
| `duo` | 334 | 1 | escena | init |
| `elementFx` | 672 | 1 | escena | create |
| `emotes` | 241 | 1 | escena | create |
| `energyCine` | 724 | 1 | escena | create |
| `energyImpact` | 727 | 1 | escena | create |
| `evMap` | 1068 | 1 | escena | init |
| `fire` | 706 | 1 | escena | create |
| `fluStarved` | 4439 | 1 | net | NetRivalCtl.netBotTick |
| `ghosts` | 705 | 1 | escena | create |
| `guide` | 182 | 1 | escena | init |
| `hitDbg` | 328 | 1 | escena | create |
| `hud` | 816 | 1 | ui | createHud |
| `inferno` | 704 | 1 | escena | create |
| `initData` | 1036 | 1 | escena | init |
| `intro2v2` | 1713 | 1 | escena | init |
| `joy` | 236 | 1 | escena | create |
| `keys` | 270 | 1 | escena | create |
| `lesson` | 257 | 1 | escena | init |
| `likeQueue` | 1042 | 1 | escena | init |
| `lob` | 611 | 1 | escena | create |
| `lobMarker` | 668 | 1 | escena | create |
| `lobVignette` | 700 | 1 | escena | create |
| `missions` | 406 | 1 | escena | create |
| `net` | 548 | 1 | escena | init |
| `net2BotSend` | 378 | 1 | escena | create |
| `net2HostHitAt` | 380 | 1 | net | NetLinkCtl.netFlushHit |
| `net2MateEl` | 2592 | 1 | net | Net2Ctl.net2ApplyAction |
| `net2Rem` | 376 | 1 | escena | create |
| `netRemateDur` | 4559 | 1 | net | NetRemotePowersCtl.netRemoteRemate |
| `netTestOn` | 601 | 1 | rally | ServeFlowCtl.placeForServe |
| `netView` | 715 | 1 | render | MatchView.drawCourt |
| `passiveAgility` | 284 | 1 | escena | create |
| `passivePrecision` | 285 | 1 | escena | create |
| `passiveResistOn` | 291 | 1 | escena | create |
| `passiveSpin` | 289 | 1 | escena | create |
| `passiveStrength` | 287 | 1 | escena | create |
| `pets` | 228 | 1 | escena | create |
| `player` | 226 | 1 | escena | create |
| `pointStats` | 666 | 1 | escena | create |
| `rallyCountdown` | 757 | 1 | escena | create |
| `rallyZeroAt` | 4373 | 1 | puntos | tickRallyClock |
| `rivalAura` | 784 | 1 | escena | create |
| `rivalChargeKind` | 790 | 1 | escena | create |
| `rivalChargeSprite` | 791 | 1 | escena | create |
| `rivalComboBtn` | 2099 | 1 | escena | create |
| `rivalCover` | 482 | 1 | doubles | DoublesCtl.doublesTick |
| `rivalLevel` | 225 | 1 | escena | init |
| `rivalPick` | 336 | 1 | escena | init |
| `rivalRing` | 785 | 1 | escena | create |
| `rivalSparks` | 782 | 1 | escena | create |
| `score` | 235 | 1 | escena | create |
| `serveAI` | 747 | 1 | escena | create |
| `serveAim` | 765 | 1 | escena | create |
| `serveBox` | 743 | 1 | rally | ServeFlowCtl.computeServeBox |
| `serveClockText` | 754 | 1 | escena | create |
| `serveCountdown` | 756 | 1 | escena | create |
| `serveCtl` | 746 | 1 | escena | create |
| `serveNormalBtn` | 763 | 1 | escena | create |
| `serveSpinBtn` | 764 | 1 | escena | create |
| `serveTag` | 676 | 1 | escena | create |
| `serveZone` | 753 | 1 | rally | PointsCtl.startPoint |
| `sideScoreMarker` | 242 | 1 | poderes | flashSideScoreMarker |
| `sideScoreMarkerTimer` | 243 | 1 | poderes | flashSideScoreMarker |
| `skinBtn` | 2108 | 1 | escena | create |
| `skyMeBtn` | 1995 | 1 | escena | create |
| `slowMo` | 643 | 1 | poderes | setSlowMo |
| `smashBtn` | 238 | 1 | escena | create |
| `smashEl` | 708 | 1 | escena | create |
| `smashGlow` | 2591 | 1 | escena | create |
| `smoke` | 670 | 1 | escena | create |
| `spectatorsCheer` | 2827 | 1 | render | MatchView.drawCourt |
| `spectatorsServe` | 2828 | 1 | render | MatchView.drawCourt |
| `stunFog` | 1996 | 1 | escena | create |
| `stunLockOn` | 733 | 1 | escena | stagePlayer |
| `surrenderBtn` | 239 | 1 | escena | create |
| `testBtn` | 1994 | 1 | escena | create |
| `timingRing` | 779 | 1 | escena | create |
| `tornado` | 729 | 1 | escena | create |
| `tossFromDy` | 736 | 1 | rally | ServeFlowCtl.beginToss |
| `tut` | 3507 | 1 | escena | init |
| `tutMissions` | 251 | 1 | escena | init |
| `tutMissionsRequired` | 253 | 1 | escena | init |
| `tutorial` | 247 | 1 | escena | init |
| `tutorialBetMissAt` | 2824 | 1 | rally | PointsCtl.tutorialGuardPoint |
| `vertDir` | 268 | 1 | escena | stagePlayer |
| `vertSince` | 269 | 1 | escena | stagePlayer |
| `wallFx` | 687 | 1 | escena | create |
| `windSphere` | 734 | 1 | escena | create |
| `zone` | 282 | 1 | escena | create |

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
