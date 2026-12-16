# Análisis y plan para partir `MatchScene.ts` (Claude, 14-12-2026)

Respuesta a `docs/PROPUESTA-PARTIR-MATCHSCENE.md`. Estado: **ANÁLISIS, sin tocar código**.
Medido con el compilador de TypeScript (AST), no a ojo: para cada campo de la clase se registró qué método lo escribe
(`this.x = …`, `+=`, `++`) y cada método se asignó a un tema por su nombre y, si no, por la sección `// -----` donde vive.
El script es reutilizable (ver E.3) para mantener al día la tabla de dueños.

| Medida | Valor |
|---|---|
| Líneas | 24.954 (la clase empieza en la 1.038) |
| Campos de estado | 574 |
| Métodos | 799 |
| `tweens.add` + `time.delayedCall` | 310 (código que corre FUERA de `update()`) |
| `performance.now()` | 114 (el partido no es determinista: importa para las pruebas) |
| `Math.random` | 33 en la escena + ~30 en `ai/` y `logic/` |

Métodos y líneas por tema:

| Tema | Métodos | Líneas |
|---|---|---|
| tutorial (`l1`, `l2`, `sp`, `g4`…`g9c`, `guide*`, `tick*Guide*`) | 163 | 4.251 |
| poderes (ULTI, INFERNO, LEGENDARIA, APOCALIPSIS, huracán, perro, tiempo lento, raqueta perdida, ZONA) | 134 | 3.727 |
| red 1v1 (`net*`, diagnóstico) | 104 | 2.601 |
| golpes (`checkHits`, `playerHit`, tiro cargado, remate) | 80 | 2.341 |
| COMBO (pausa, gesto, pantalla dividida, COMBO remoto) | 61 | 1.621 |
| saque | 47 | 1.026 |
| duelo en la red | 43 | 810 |
| bot | 40 | 788 |
| 2v2 | 34 | 805 |
| eventos / prueba / rendirse | 20 | 1.077 |
| puntos (`pointTo`, `startPoint`) | 17 | 641 |
| HUD / layout | 29 | 548 |
| `create` + `update` | 2 | 1.122 |

Métodos más largos: `update` 644, `playerHit` 553 (la propuesta no lo vio), `create` 478, `tickGuide` 347, `tickG6` 339,
`pointTo` 222, `tickG5` 207, `tickG9c` 201, `placeForServe` 196, `checkHits` 195, `startComboPause` 188, `executeServe` 188.

---

## A. Análisis

### A.1 Clasificación del estado

Cuántos temas escriben cada campo (sin contar `create` ni `update`):

| Temas que lo escriben | Campos | % |
|---|---|---|
| 0 (solo `create`/`update`, o nunca: referencias a objetos) | 142 | 25 % |
| 1 (dueño claro) | 279 | 49 % |
| 2 | 99 | 17 % |
| 3 o más (punto caliente) | 54 | 9 % |

**Conclusión: 3 de cada 4 campos ya tienen un dueño (o ninguno) y se pueden mover con su tema casi sin riesgo.**
El problema real está concentrado en ~54 campos y en 5 objetos visuales. Clasificación con ejemplos reales:

| Clase | Qué es | Ejemplos reales (quién escribe) | Qué hacer |
|---|---|---|---|
| **Compartido de verdad** | Lo que define el punto. Lo leen y escriben muchos por diseño | `phase` (saque, puntos, tutorial, red, eventos; 26 métodos), `serving` (7 temas), `bounces` (11 temas, 30 métodos), `lastHitter`, `server`, `faults`, `ball`, `player`/`bot` (`bot`, `brain`, `ai` se reemplazan en 2v2 y red), `score`, la cámara | Un objeto `MatchState` con **setters con nombre** (`setPhase`, `countBounce`, `resetBounces`). Se lee libre, se escribe solo por esos setters |
| **Dueño claro** | Un solo tema lo escribe | COMBO: `comboPause`, `comboGestureScore`, `comboNoFigure`, `comboActivatedAt` (16). Duelo: `duelCtl`, `duelFrozen`, `duelHudK`, `duelCamMid` (7). Red: `netPrev`, `netStateAt`, `netBallHoldUntil` (27+16). Bot: `botRemate`, `botHoldUntil`, `botDefTrace` (12). Poderes: `slowMo`, `legend`, `apoc`, `dogDef`, `skyHidden` (28). Tutorial: `l2FreezeAt`, `l2AimClock`, `guideDim`, `guideRally`, `g9cRivalPose` (81) | Pasa a ser estado `private` del controlador del tema: el compilador impide que otro lo escriba |
| **Ruido de reinicio** | Parece caliente porque `startPoint`/`pointTo`/`init` lo ponen a 0 | `duelUsed` (lo escribe "saque" y "eventos" solo para reiniciar), `serveClock`, `netCineSeen`, `zonePushLong`/`zonePushDistance`/`zonePushComboMs` (COMBO los arma; puntos/golpes/bot los limpian), `dropZeroBack` | Cada controlador tiene `resetPoint()`/`resetMatch()`; `startPoint` los llama en orden fijo. Así el reinicio deja de ser "otro tema escribiendo lo mío" |
| **Fuga del tutorial** | Estado del tutorial escrito desde el partido normal | `spSt` (puntos, golpes, bot), `l2Lock`, `l2Stage`, `l2Hold`, `level2PauseArmed` (puntos, golpes), `spLate` (bot), `botHitsPoint`, `g9St` (poderes), `botRemateRoll` | Se van detrás de los ganchos del tutorial (C.4) |
| **Estado de poder en vuelo** | Banderas de "este golpe es especial" que todo el rally consulta y limpia | `infernoFlight` (10 temas, 17 métodos), `infernoBounced`, `infernoEl`, `superFlight`, `dashHit` (19 métodos), `comboArmed` (combo, poderes, golpes, tutorial), `netHit`/`netHitPending`/`netHitA` (7 temas) | Van a un objeto `ShotFlags` del golpe en curso, dueño "golpes", con `clearOnHit()` / `clearOnBounce()` en un solo lugar |
| **Visual compartido** | Opacidad, visibilidad y realce. "Gana el último" | ver A.2 | Árbitro (C.5) |

### A.2 Puntos calientes (3+ temas)

**Interfaz** (llamadas reales encontradas):

| Objeto | Escrituras | Temas | Métodos |
|---|---|---|---|
| `ball.depthBoost =` | 19 | COMBO, poderes, tutorial, red | `startComboPause`, `clearComboPause`, `tickComboPause`, `startMeteor`, `defDim`, `updateSlowDash`, `tickApocalipsis`, `legendEnd`, `tickGuideDim`, `netRemoteComboPause`, `clearRemoteComboFx` |
| `smashBtn.setVisible` / `dashBtn.setVisible` | 12 / 10 | duelo, COMBO, saque, tutorial | `duelControls`, `clearComboPause`, `setServeUi`, `g6HideUi`, `g6Reset`, `tickG6`, `tickGuide`, `tickGuideDim` |
| `joy.setHidden` | 11 | duelo, eventos, COMBO, poderes, tutorial | `duelControls`, `entranceWalk`, `startComboPause`, `clearComboPause`, `apocHideUi`, `g6HideUi`, `g8HideControls`, `tickGuideDim` |
| `player.depthBoost =` | 10 | COMBO, poderes, tutorial | `startComboPause`, `clearComboPause`, `tickComboPause`, `updateSlowDash`, `guideMsgDim`, `tickGuideDim` |
| `hud.setAlpha` / `hud.setVisible` | 4 / 7 | COMBO, poderes, duelo, tutorial, saque | `clearComboPause`, `apocHideUi`, `duelHudSync`, `tickGuide`, `skyHideUi`, `skyLaunch`, `placeForServe`, `hudSafety` |
| `setControlsDim(k)` | 7 llamadas | ULTI, poderes, tutorial, puntos | ULTI (8449, 8513), `tickPowerUiDim`, `tickGuideDim` (0,35 y 0), `startPoint` |
| `comboHud.setVisible` | 4 | COMBO, duelo, `update` (con reglas de `g9cSt` dentro) | |
| cámara (zoom/scroll) | — | globo, GLOBO DISPARADO, COMBO de efecto, duelo, tiempo lento, nivel 6 | `lobZoomK`, `maxLobK`, `spinCamOut`, `rivalSpinCamOut`, `duelCamK`, `slowCam`, `g6CamK` |

**El mecanismo de los errores 905/959 no es solo "gana el último": es "guardar y restaurar".** Hay 4 implementaciones
distintas del mismo patrón:
- `duelControls(true)` guarda `duelCtl = { joy, dash, smash }` y al soltar restaura esos valores.
- `apocHideUi(true)` guarda `apocHidden.push({ o, was, a })` de 14 objetos y al soltar los restaura.
- `startComboPause` guarda `pause.depthBoost = { player, ball }` y `clearComboPause` lo restaura (5596).
- `g6HideUi` guarda `g6UiHidden`.

Si dos de ellos se solapan (COMBO durante el APOCALIPSIS, guía durante el duelo), el segundo guarda el valor que puso el
primero y al soltar lo **restaura encima**: el valor "viejo" queda pegado. Eso es exactamente el marcador transparente
del cambio 959. Y `hudSafety()` en `startPoint` es un parche que lo tapa una vez por punto. Además hay escrituras fuera del
cuadro: `guideMsgDim` escribe `player.depthBoost = 6000` en `PRE_RENDER` (17398) y `apocHideUi` en el `onComplete` de un
tween (10198).

**La cámara ya está bien resuelta** y sirve de modelo: cada fuente tiene su factor (`lobZoomK`, `maxLobK`, `duelCamK`,
`slowCam`) y un único `cam.setZoom(...)` al final de `update()` los compone (21014). El árbitro de interfaz debe copiar esto.

**Reglas del tutorial dentro del partido normal** (referencias a campos/métodos del tutorial desde métodos que NO son del
tutorial): 106 métodos, 1.622 referencias. Las peores:

| Método del partido | Refs. al tutorial | Ejemplos |
|---|---|---|
| `update` | 136 | `g9cPoint`, `g8ControlsBlocked`, `g5LobWait`, `g9HeldBall`, `g7Hold` |
| `startPoint` | 54 | `l2Freeze`, `l2Won`, `l2Stage`, `guidePracticeStep` |
| `init` | 50 | `tutMissions`, `lessonStep` |
| `pointTo` | 40 | `spRetry`, `g4Retry`…`g8Retry`, `g9cPoint` |
| `syncAbilityLock` | 32 | `g5St`, `g6UltiGate`, `g7DashReady` |
| `checkHits` | 29 | `g9cHold`, `g9CheckHit`, `guideHits` |
| `handleBounce` | 28 | `g4St`…`g7St` |
| `toggleCharge` | 21 | `g4ChargeOk`, `g7ChargeOk`, `g9cLocked` |
| `playerHit` | 19 | `guideTargetY`, `g9cComboCorner` |
| `activateDashCore` | 15 | `l2DefLocked`, `g4Point`…`g6Point` |

Solo la variable `frozen` de `update()` (20524-20553) tiene ~30 condiciones, 15 de ellas del tutorial.

### A.3 Cómo está ordenado `update()` (20393-21036)

Orden real, con las **salidas tempranas** marcadas (⛔ = `return`, el resto del cuadro no corre):

| # | Bloque | Qué hace |
|---|---|---|
| 1 | Siempre | `diag2Frame`; apaga estelas del COMBO si `phase !== 'rally'`; `netFlushHit()` |
| 2 | ⛔ `paused` | menú de pausa / segundo plano |
| 3 | | `netPingTick`; visibilidad de `comboHud` (con reglas de `g9cSt`, `skyHidden`, `apocHidden`) |
| 4 | ⛔ `comboPause` | `tickComboPause` (y reinicia el log de fluidez) |
| 5 | ⛔ COMBO remoto | `tickRemoteComboFx`; si terminó: `clearRemoteComboPause` / `clearRemoteComboFx` |
| 6 | | `coach.tick`, `tickRallyClock` (si no hay `flashCineActive`); `ultiTick`, `apocVictimTick`, `tickPowerUiDim` |
| 7 | ⛔ `cine.active` | cinemática del SMASH: todo congelado |
| 8 | ⛔ `legend` | ULTI LEGENDARIA |
| 9 | ⛔ `duel` | recargas + `tickDuel` |
| 10 | | `remateAtFrameStart`, `realDt`, `dt = realDt * slowMo`; reancla al rival si salió de una cinemática (`netCineSeen`); `netView`, `syncAbilityLock`, recargas de botones |
| 11 | Jugador | `updateDashSprint`, `updateSlowDash`, `updateShadowRun`, `frozen`, aturdido, `liveAbilityTick`, entrada, `updateCharge`, inercia, `setReady` |
| 12 | Rival | `net2Tick` / `netBotTick`+`netSignalTick` / `netBotFlyTick` / `brain.tick` (≈120 líneas; **modifica `ai.speed` y lo restaura** en el mismo bloque) |
| 13 | | `keepDuelActorsFrozen`, `doublesTick`, `racketPickup` |
| 14 | | **`tickGuide()`**, `tickServeClock`, `ballWatchdog` |
| 15 | Pelota | por fase: `serve`/`intro` (en la mano), `toss` (pausas `l1`/`l2`, `executeServe`), `over`, `rally` (3 subpasos: `stepBall` → red/bote → `pointTo`/`handleBounce` → `checkHits` → `checkDropZeroBack` → `checkBackWall`); ⛔ `cineLock` |
| 16 | | `ai.homeX`; `duelCheck`; ⛔ si empezó el duelo (`renderActors` y sale) |
| 17 | Globo | `lob.update`, `lobOwnerTick`, `smashBtn.setHint`, `lobMarker.render` |
| 18 | | `tickRemate`/`tickBotRemate`, `ball.render`, humo, fuego, `tickRemateFall`, `autoTick`, `tickServeJump`, **`renderActors`**, `evFrame`, brillos, `serveTag` |
| 19 | Cámara | compone globo, GLOBO DISPARADO, COMBO de efecto, duelo, tiempo lento y nivel 6 |
| 20 | Final | `simClock += dt`; `netFlushHit()`; **`netSendState()`** |

**Dependencias de orden que hay que conservar sí o sí:**
1. Jugador → rival → `tickGuide` → pelota: `checkHits` usa las posiciones de ESTE cuadro, y el tutorial puede retener la
   pelota (`g7Hold`, `g9HeldBall`, `g8PushAt`) antes de que se mueva.
2. `remateAtFrameStart` se toma ANTES de la pelota: un remate que empieza en este cuadro avanza con `dt` 0.
3. `ai.speed` se cambia (ZONA, lava, COMBO lento, remate) y se restaura dentro del bloque del rival: no partirlo en dos.
4. `netFlushHit()` va al principio (golpes de temporizadores) y al final, justo antes de `netSendState()`.
5. Las salidas 4, 5, 7, 8, 9 y ⛔`cineLock`/⛔duelo **saltan `netSendState()` y `simClock`**. Es a propósito (en las
   cinemáticas no se manda estado) y el otro teléfono depende de eso: no "arreglarlo" al partir.
6. `frozen` se calcula antes de restar el aturdido; `syncAbilityLock` antes de las recargas.
7. `comboHud` se decide antes de la salida de `comboPause`.
8. La cámara usa la posición del jugador ya movida (`pp`), después de `renderActors`.
9. `contactClock = simClock + fracción del subpaso`: `simClock` debe sumarse al final.

Fuera de `update()` hay otro orden que tampoco debe cambiar: 310 tweens/temporizadores, los mensajes de red
(`netApplyHit`, `netApplyAction`… se aplican en cuanto llegan, entre cuadros), la entrada táctil y 16 `events.on/once`.

---

## B. Crítica de la propuesta

**Está bien:**
- Cortar por tema y no por tamaño; una cabecera fija por archivo; `MAPA.md` como puerta de entrada.
- Ver que la opacidad y la visibilidad necesitan un solo dueño (árbitro).
- Un nivel del tutorial = un archivo, con ganchos en vez de `if (this.g9cPoint())` dentro del partido.
- Pasos chicos, un commit por paso, "nadie más edita `MatchScene.ts` mientras dura el paso".

**Lo que cambiaría:**
1. **El tutorial NO es "riesgo medio, solo corre en el tutorial".** Está metido en 106 métodos del partido normal
   (1.622 referencias; `update` 136, `startPoint` 54, `pointTo` 40, `checkHits` 29). Si se mueven los niveles antes de
   poner los ganchos, cada nivel movido deja `this.tut.l6.xxx` repartido por el partido y se empeora. Orden correcto:
   primero los ganchos con un "tutorial nulo" para el partido normal, después los niveles.
2. **`MatchCtx` estrecha desde el primer día es cara y no protege lo que importa.** Un nivel como `tickG6` usa más de
   100 miembros de la escena: la interfaz crece en cada paso y las IA la seguirán ensanchando. Lo que causa los errores son
   las **escrituras**, no las lecturas. Propongo: el controlador recibe la escena tipada (`m: MatchScene`), puede LEER todo,
   y su estado propio es `private` (el compilador impide que otro lo escriba). Lo compartido se escribe solo por setters de
   `MatchState`. Estrechar a una interfaz se hace al final, solo si sirve.
3. **Falta partir `update()` como primer paso estructural** (la pregunta 4 quedó abierta). Sin eso, cada controlador
   nuevo se engancha "donde caiga". Ver C.3: etapas con nombre en `frame.ts`.
4. **El árbitro "pedir cada cuadro y `apply()` al final de `update()`" falla con este código:** `update()` tiene 8 salidas
   tempranas (el `apply()` no correría en el COMBO ni en las cinemáticas, justo cuando más importa), muchas fuentes son
   por evento (`startComboPause`/`clearComboPause`), no por cuadro, y hay escrituras desde tweens y `PRE_RENDER`.
   Necesita: peticiones que duran hasta soltarse, `apply()` en un `finally`, y que el árbitro sea dueño de los fundidos.
   Y **reglas de composición** (mínimo, Y lógico, máximo) en vez de una lista de prioridades (C.5).
5. **Falta el "ruido de reinicio":** `startPoint`/`pointTo`/`init` reinician estado de todos los temas. Sin
   `resetPoint()` por controlador, el módulo "puntos" seguirá escribiendo el estado del COMBO (`zonePush*`) y del duelo.
6. **Falta `playerHit` (553 líneas)**, el segundo método más grande y con reglas del tutorial; y la cámara como salida
   compartida (aunque ya está bien centralizada).
7. **Riesgos que no ve:**
   - `this` en callbacks: los 310 `tweens`/`delayedCall` y los `events.on(..., this.metodo)` que luego hacen `off` con la
     MISMA función. Al mover un método a otra clase, un `off` con otra referencia deja el oyente vivo. Las flechas
     `() =>` sobreviven al movimiento; las referencias a métodos no.
   - Red: el refactor no debe tocar `net/protocol.ts` ni encolar mensajes; los dos teléfonos deben tener la misma versión
     al probar (un teléfono con el código viejo y otro con el nuevo prueba otra cosa).
   - Nombres repetidos: ya existen `logic/NetDuel.ts`, `logic/Combo.ts`, `logic/InfernoDrive.ts`, `tutorial/MatchCoach.ts`.
     Una IA que busca "NetDuel" encontrará dos. Convención: `logic/` = reglas puras sin Phaser; `scenes/match/` = estado y
     dibujo del partido; los controladores terminan en `Ctl`.
   - "Comparar con el comportamiento de antes" es subjetivo: hace falta una lista fija por paso y comprobaciones
     automáticas (D.0).
   - Partir es en sí "dos agentes en el mismo archivo" al máximo: lo debe hacer un solo agente a la vez, con el archivo
     congelado para los demás.

---

## C. Propuesta

### C.1 Carpetas y tamaños

Meta: **300-1.200 líneas por archivo, máximo duro 1.500**; `MatchScene.ts` ≤ 2.000 (solo `create`, cableado y `update`
delegando). Los tamaños son los medidos hoy.

```
frontend/src/scenes/
  MatchScene.ts                ≤2.000  create(), cableado de controladores, update() = runFrame()
  match/
    MAPA.md                            índice + tabla de dueños (E.1). Lo primero que se lee
    frame.ts                    ~300   ORDEN del cuadro: lista de etapas (C.3). Ningún comportamiento propio
    MatchState.ts               ~300   estado compartido + setters con nombre (C.4)
    ShotFlags.ts                ~200   banderas del golpe en vuelo (infernoFlight, superFlight, dashHit, netHit…)
    constants.ts / types.ts     ~1.000 las 214 constantes de módulo y los tipos (Phase, Who, ComboKind…)
    ui/
      UiArbiter.ts              ~300   ÚNICO que escribe alpha/visible/depthBoost de HUD, joystick, botones, realce
      Footer.ts                 ~600   layout de botones y joystick (setServeUi, paintLocks)
      Hud.ts                    ~500   marcador, avisos laterales, serveTag
      CameraRig.ts              ~250   el bloque 19 de update(), tal cual
    rally/
      PlayerMove.ts             ~400   bloque 11 (sin las reglas del tutorial: van por gancho)
      BallStep.ts               ~400   bloque 15 (subpasos, red, bote)
      ServeCtl.ts               ~1.000 placeForServe, executeServe, saque manual, toss
      HitsCtl.ts                ~1.400 checkHits, playerHit (partido en pasos), tiro cargado
      RemateCtl.ts              ~700   remate del globo (21038-21492)
      PointsCtl.ts              ~650   pointTo, startPoint, handleBounce, fin de punto
    bot/
      BotDriver.ts              ~400   bloque 12 de update() (ai.speed se cambia y restaura aquí)
      BotRemateCtl.ts           ~350
      BotDefLog.ts              ~300   LOG del DEFENSIVO (solo localhost)
    combo/
      ComboCtl.ts               ~700   barra, activación, pausa
      ComboGesture.ts           ~500   figuras, dedo, juicio
      ComboSplit.ts             ~400   pantalla dividida
      RemoteComboCtl.ts         ~300   COMBO del rival (bot y red)
    powers/
      UltiCtl.ts, InfernoCtl.ts, LegendCtl.ts, ApocalipsisCtl.ts, HurricaneCtl.ts, MeteorCtl.ts,
      SlowDashCtl.ts, RacketLostCtl.ts, ZoneCtl.ts        300-900 cada uno
    duel/NetDuelCtl.ts          ~850
    doubles/DoublesCtl.ts, Doubles2OnlineCtl.ts            ~400 cada uno
    net/
      NetMatchCtl.ts            ~1.400 1v1 en red (netSetup, netApplyHit, netBotTick, netSendState)
      NetRemoteFx.ts            ~600   netRemoteDefensive, remates del rival
      NetDiag.ts                ~400   LOG de diagnóstico y LOG 2v2
    events/EventosCtl.ts, PruebaCtl.ts, SurrenderCtl.ts
    tutorial/
      TutorialHooks.ts          ~150   interfaz de ganchos + NO_TUTORIAL (C.4)
      TutorialDirector.ts       ~600   elige el nivel; hoy tickGuide (sin los niveles)
      GuideDim.ts               ~300   oscuro + realce (hoy tickGuideDim, guideMsgDim) -> pide al árbitro
      levels/L1.ts, L2.ts, Scripted.ts (sp), L4.ts … L9.ts, L9c.ts, Exercises34.ts   300-1.000 cada uno
```

### C.2 El patrón: comparación

| | Claridad para una IA que lee 1 archivo | Riesgo de cambiar el comportamiento | Costo de migrar | Tipado TS |
|---|---|---|---|---|
| **1. Controladores con estado `private`, reciben `m: MatchScene`** (recomendado) | Alta: el archivo tiene su estado y sus métodos; la cabecera dice qué escribe | Bajo si se mueve tal cual (`this.x` propio queda `this.x`; lo ajeno pasa a `this.m.x`) | Medio: mecánico, se puede automatizar | Bueno: lo propio es `private` → el compilador impide que otro tema lo escriba |
| 2. Controladores con `MatchCtx` estrecha desde el inicio (la propuesta) | Muy alta en teoría | Medio: hay que reescribir accesos al pasar por la interfaz | Alto: la interfaz crece en cada paso | Muy bueno, pero caro de mantener |
| 3. Funciones sueltas `tickG6(m)` + estado en sub-objetos `m.g6State` | Media: el estado vive en otro archivo que el código | Bajo | Bajo | Débil: cualquiera escribe `m.g6State.x` |
| 4. Mixins / `declare` + `Object.assign(MatchScene.prototype, …)` | Baja: la IA no ve de dónde sale cada método; `this` es todo | Muy bajo (casi sin tocar `this.`) | Muy bajo | Malo: no hay dueños, todo sigue siendo público |
| 5. Sistemas + bus de eventos (ECS) | Baja: el orden se esconde en las suscripciones | Alto: el orden del cuadro es lo más delicado (A.3) | Muy alto: reescritura | Medio |

Recomendación: **1**, con estas reglas:
- **Leer de todos, escribir solo lo tuyo.** Lo compartido, por los setters de `MatchState`; lo visual, por el árbitro.
- Movimiento mecánico: el método se mueve igual; en la escena queda un **reenvío** temporal
  (`private tickG6() { this.tut.l6.tick(); }`) para no tocar a quien lo llama en el mismo paso. Los reenvíos se borran
  en un paso posterior propio.
- Callbacks: al mover, todo `events.on(…, this.fn)` pasa a una flecha guardada en un campo (misma referencia para `off`).
- Sin eventos para la lógica del cuadro: el orden lo dice `frame.ts`. Eventos solo para cosas sin orden (sonidos, log).

### C.3 `update()` en etapas con nombre (primer paso estructural)

```ts
// match/frame.ts — EL ORDEN DEL CUADRO. Cambiar el orden = cambiar el juego: pedir permiso.
export interface Frame { deltaMs: number; realDt: number; dt: number; remateAtFrameStart: Remate | null;
  frozen: boolean; lob: LobState; insideLob: boolean; pp: Projected }
type Stage = (m: MatchScene, f: Frame) => void | 'stop';
export const STAGES: [string, Stage][] = [
  ['siempre',          m => m.preFrame()],                 // A.3 #1
  ['pausa',            m => m.paused ? 'stop' : undefined], // #2 (+ log de pausa)
  ['comboHud',         m => m.combo.syncHud()],            // #3
  ['pausaCombo',       m => m.combo.pauseGate()],          // #4  'stop'
  ['comboRemoto',      m => m.remoteCombo.gate()],         // #5  'stop'
  ['relojes',          m => m.clocks.tick()],              // #6
  ['cinematica',       m => m.cineGate()],                 // #7  'stop'
  ['legendaria',       m => m.legend.gate()],              // #8  'stop'
  ['duelo',            m => m.duel.gate()],                // #9  'stop'
  ['tiempo',           (m, f) => m.computeDt(f)],          // #10
  ['jugador',          (m, f) => m.playerMove.tick(f)],    // #11
  ['rival',            (m, f) => m.botDriver.tick(f)],     // #12
  ['apoyo',            (m, f) => m.supportTick(f)],        // #13
  ['tutorial',         (m, f) => m.tut.tick(f)],           // #14
  ['pelota',           (m, f) => m.ballStep.tick(f)],      // #15 'stop' si cineLock
  ['dueloCheck',       (m, f) => m.duel.check(f)],         // #16 'stop'
  ['globo',            (m, f) => m.lobTick(f)],            // #17
  ['dibujo',           (m, f) => m.renderFrame(f)],        // #18
  ['camara',           (m, f) => m.camera.tick(f)],        // #19
  ['enviar',           (m, f) => m.netEnd(f)],             // #20
];
// MatchScene.update(): for (const [, s] of STAGES) if (s(this, f) === 'stop') break;  finally ui.apply()
```

El reinicio del log de fluidez (`flu.lastFrame = 0; flu.at = 0; …`) está copiado 4 veces en las salidas: se vuelve una
función `fluPause()` en el mismo paso (mismo efecto).

### C.4 Estado compartido sin volver a lo de hoy

```ts
// match/MatchState.ts
export class MatchState {
  private _phase: Phase = 'intro';
  get phase() { return this._phase; }
  setPhase(p: Phase, why: string) { this._phase = p; /* dev: log del cambio con `why` */ }
  private _bounces = 0;
  get bounces() { return this._bounces; }
  countBounce() { this._bounces++; }  resetBounces(why: string) { this._bounces = 0; }
  // serving, server, lastHitter, faults… igual
}
```
- Los 26 métodos que escriben `phase` pasan a `setPhase(p, 'pointTo')`: se ve en el log quién cambió la fase.
- `ShotFlags` agrupa `infernoFlight`, `infernoBounced`, `infernoEl`, `superFlight`, `dashHit`, `netHit*` con
  `onHit()`, `onBounce()`, `onPointEnd()`: dejan de limpiarse desde 10 temas.
- **Ciclo de vida fijo** en cada controlador: `resetMatch()`, `resetPoint()`, `onPointEnd(winner)`. `startPoint` llama
  `for (const c of this.ctls) c.resetPoint()` en el MISMO orden en que hoy están las líneas de reinicio.

### C.5 Sacar el tutorial del partido normal

Un **objeto nulo**: en el partido normal `this.tut = NO_TUTORIAL`, cuyos ganchos devuelven siempre lo neutro. Así el
partido normal no puede depender de un nivel.

```ts
// tutorial/TutorialHooks.ts
export interface TutorialHooks {
  playerFrozen(): boolean;          // hoy: las 15 condiciones g*/l1/sp de `frozen` en update()
  botFrozen(): boolean;             // hoy: guideBotFrozen, g4Point, g6BotScripted… en el bloque del rival
  ballHeld(): boolean;              // g7Hold, g9HeldBall, g8PushAt, guidedServeRestHeld
  abilityLock(k: 'defensive' | 'special' | 'charge'): boolean;  // syncAbilityLock, toggleCharge, activateDashCore
  onHit(h: HitInfo): HitOverride | null;   // playerHit: guideTargetY, g9cComboCorner
  onBounce(b: BounceInfo): 'handled' | null;  // handleBounce: g4St…g7St
  onPointEnd(w: Who): 'retry' | 'continue';   // pointTo: spRetry, g4Retry…g8Retry
  tick(f: Frame): void;             // hoy tickGuide
  ui(): UiRequest | null;           // hoy tickGuideDim -> al árbitro
}
export const NO_TUTORIAL: TutorialHooks = { playerFrozen: () => false, botFrozen: () => false, ballHeld: () => false,
  abilityLock: () => false, onHit: () => null, onBounce: () => null, onPointEnd: () => 'continue', tick() {}, ui: () => null };
```
- `TutorialDirector` implementa `TutorialHooks` y reparte al nivel activo (`levels/L6.ts` implementa los mismos ganchos).
- **Cuidado con el cortocircuito:** `frozen = a || b || g5LobWait() || …` hoy deja de evaluar al primer `true`. Antes de
  agrupar, revisar que los predicados del tutorial (`g5LobWait`, `g9cServeHold`, `g8ControlsBlocked`…) no escriban
  estado. Si alguno escribe, se deja en su posición original.
- `pointTo` y `startPoint`: las ramas `if (this.g4Retry…)` se vuelven `if (this.tut.onPointEnd(w) === 'retry') return …`
  en el mismo lugar del método.

### C.6 La interfaz la decide un solo lugar

```ts
// ui/UiArbiter.ts — el ÚNICO archivo con setAlpha/setVisible/setHidden/depthBoost de la interfaz del partido.
type Source = 'combo' | 'remoteCombo' | 'apoc' | 'sky' | 'duel' | 'ulti' | 'power' | 'guide' | 'serve' | 'intro' | 'g6' | 'g8';
interface UiRequest { hud?: number; joystick?: boolean; dash?: boolean; smash?: boolean; serveBtns?: boolean;
  emotes?: boolean; controlsDim?: number; playerBoost?: number; ballBoost?: number; rivalBoost?: number;
  focus?: ('smash' | 'dash' | 'joy' | 'serve')[]; fadeMs?: number }
class UiArbiter {
  set(src: Source, r: UiRequest) { … }     // dura hasta release(src)
  release(src: Source, fadeMs?: number) { … }
  releaseCinematics() { … }                // en resetPoint(): reemplaza a hudSafety()
  apply(dtMs: number) { … }                // en el finally de update(): corre SIEMPRE
}
```
Reglas de composición, todas en `apply()` (sin prioridades que recordar):
- **opacidad** (`hud`, `controlsDim`) = el **mínimo** de lo pedido (el que más oculta gana); sin peticiones = 1.
- **visible** (`joystick`, `dash`, `smash`, `emotes`) = **Y lógico**: si alguien lo oculta, queda oculto.
- **realce** (`playerBoost`, `ballBoost`) = el **máximo**.
- **excepción única:** lo que la guía pone en `focus` queda a 1 y visible (el error 905).
- los fundidos los hace el árbitro (interpola hacia el objetivo con `fadeMs`): nadie más crea tweens de alpha de la UI.

Con esto desaparece "guardar y restaurar": `duelControls`, `apocHideUi`, `g6HideUi` y la pausa del COMBO solo hacen
`set`/`release`. Que el APOCALIPSIS suelte no puede volver a mostrar lo que el COMBO sigue ocultando.

**Ojo: esto sí puede cambiar casos límite** (hoy gana el último; mañana gana el que más oculta). Esos casos límite son
justamente los errores, pero se migra **una propiedad por paso** (realce → joystick → botones → marcador) y se
prueban las combinaciones de la lista D.0.

---

## D. Plan de migración

Regla de cada paso: un solo agente, `MatchScene.ts` congelado para los demás, mover sin cambiar, `npx tsc --noEmit` en
`frontend/` con 0 errores nuevos, la prueba de humo de los casos que toca, un commit por paso (el usuario los hace).

### D.0 Antes de mover nada (red de seguridad)

1. **`frontend/tools/match-owners.mjs`**: el script de este análisis. Escribe la tabla de dueños (campo → temas que lo
   escriben) en `match/MAPA.md`. Se corre al final de cada paso: el número de campos con 3+ temas solo puede bajar.
2. **`frontend/tools/check-match.mjs`** (comprobación estática, 0 errores para cerrar un paso):
   - ningún archivo de `scenes/match/` pasa de 1.500 líneas; todos tienen la cabecera (E.2);
   - `setAlpha(`, `setVisible(`, `setHidden(`, `depthBoost =` sobre `hud`/`joy`/`dashBtn`/`smashBtn`/`player`/`ball`
     solo en `ui/UiArbiter.ts` (cuando ese paso esté hecho; antes, solo cuenta y no deja subir el número);
   - nombres del tutorial (`/\b(g[4-9]c?|l[12]|sp)[A-Z]\w*|\bguide[A-Z]/`) solo en `tutorial/`;
   - `net/protocol.ts` sin cambios en pasos de refactor (`git diff --quiet`).
3. **Traza de eventos (solo `MODO DESARROLLO`)**: `dev.trace` registra por cuadro el nombre de las etapas que corrieron
   y los eventos del punto (golpe: quién, tipo; bote; red; punto: ganador y motivo; cambio de `phase`). No se puede
   comparar posiciones exactas (114 `performance.now()` y `Math.random`), pero sí **la secuencia de etapas y de
   eventos** de un partido AUTO contra el bot antes y después de cada paso.
4. **Pruebas unitarias puras** (sin Phaser, `node --test` con `tsx`): las reglas de composición del árbitro y que
   `NO_TUTORIAL` devuelve lo neutro. Baratas y son las que más evitan regresiones en los pasos 6-7.
5. **Prueba de humo fija** (5 min por caso):
   - **Usuario + rival bot:** saque normal y con efecto, falta, globo + SMASH del círculo, DEFENSIVO, ESPECIAL, tiro
     cargado, COMBO (una pasiva con pantalla dividida y RESISTENCIA), una ULTI, punto, fin de partido.
   - **Rival online (dos teléfonos con la MISMA versión):** lo mismo, mirando los dos teléfonos (espejado, punto
     decidido por quien corresponde, cinemáticas sincronizadas, reconexión).
   - **2v2** si el paso toca rival, red o puntos. **El nivel del tutorial** si el paso toca el tutorial.
   - **Combinaciones de interfaz** (pasos 6-7): COMBO durante APOCALIPSIS, guía durante el duelo, ULTI y fin de punto
     encadenados: al terminar, marcador, joystick y botones a la vista y opacos.

### D.1 Pasos

| # | Paso | Qué se mueve (sin cambiar lógica) | Riesgo | Validación extra |
|---|---|---|---|---|
| 1 | Constantes y tipos | 214 constantes → `match/constants.ts`, tipos → `types.ts` | Muy bajo | tsc |
| 2 | Logs | `NetDiag.ts` (22878-23273), `BotDefLog.ts` (14001-…) | Bajo | humo online (que el log siga llegando) |
| 3 | **Etapas de `update()`** | extraer cada bloque de A.3 a un método de la MISMA clase y `frame.ts` con la lista; `fluPause()` | Medio | traza de etapas idéntica |
| 4 | Ciclo de vida | juntar las líneas de reinicio de `startPoint`/`pointTo`/`init` en `resetPoint()` por tema (todavía en la escena), mismo orden | Medio | humo bot + online |
| 5 | Ganchos del tutorial | `TutorialHooks` + `NO_TUTORIAL`; reemplazar los `if (g…)` de `update`, `startPoint`, `pointTo`, `checkHits`, `handleBounce`, `playerHit`, `syncAbilityLock`, `toggleCharge`, `activateDashCore` por ganchos que, por ahora, llaman a los mismos métodos | Medio | todos los niveles 1-9 + partido normal |
| 6 | Niveles del tutorial | uno por paso: `L4` → `L5` → … → `L9c`, `Scripted`, `L1`, `L2`, `Exercises34` | Medio | el nivel movido |
| 7 | Árbitro de interfaz | `UiArbiter` + `apply()` en `finally`; migrar realce → joystick → botones → marcador → `controlsDim`; borrar `duelCtl`, `apocHidden`, `pause.depthBoost`, `g6UiHidden`, `hudSafety` | Medio-alto | combinaciones de interfaz + pruebas unitarias |
| 8 | COMBO | `ComboCtl`, `ComboGesture`, `ComboSplit`, `RemoteComboCtl` (cuando otro agente no esté en el COMBO) | Medio | COMBO bot y online, las 4 pasivas |
| 9 | Poderes | uno por paso: ZONA, raqueta perdida, tiempo lento, meteoro, huracán, APOCALIPSIS, LEGENDARIA, INFERNO, ULTI | Medio | ese poder en los 3 casos |
| 10 | `MatchState` y `ShotFlags` | setters de `phase`, `bounces`, `serving`, `lastHitter`; banderas del golpe | Alto | humo completo |
| 11 | Duelo y 2v2 | `NetDuelCtl`, `DoublesCtl`, `Doubles2OnlineCtl` | Alto | duelo bot/online, 2v2 offline y online |
| 12 | Bot | `BotDriver` (bloque 12 entero, con su `ai.speed`), `BotRemateCtl` | Alto | bot + 2v2 |
| 13 | Red 1v1 | `NetMatchCtl`, `NetRemoteFx` | Alto | dos teléfonos, reconexión, cinemáticas |
| 14 | Saque, golpes, puntos | `ServeCtl`, `HitsCtl` (partir `playerHit` en pasos internos), `RemateCtl`, `PointsCtl`, `BallStep`, `PlayerMove`, `CameraRig` | Alto | humo completo, los 3 casos |
| 15 | Limpieza | borrar reenvíos temporales; estrechar a interfaces solo donde ayude | Bajo | tsc + check-match |

Respuestas a las preguntas de la propuesta: (1) controladores, pero con la escena tipada y estado `private`, no
`MatchCtx` estrecha al inicio; (2) ver A.1; (3) el árbitro **después** de los ganchos y de mover los niveles, porque
`tickGuideDim`/`guideMsgDim` son la fuente que más escribe; (4) etapas con nombre en `frame.ts`, paso 3; (5) sí:
`check-match.mjs`, la traza de eventos y pruebas unitarias del árbitro, antes del paso 3.

---

## E. Reglas para las IA

### E.1 `scenes/match/MAPA.md`

```md
# MAPA del partido (léelo antes de tocar el partido)
## ¿Dónde toco?
| Quiero cambiar… | Archivo |
| el orden del cuadro | frame.ts (NO sin permiso del usuario) |
| el saque / golpes / puntos | rally/ServeCtl.ts · rally/HitsCtl.ts · rally/PointsCtl.ts |
| qué se ve / opacidad / realce | ui/UiArbiter.ts (los demás solo hacen set/release) |
| un nivel del tutorial | tutorial/levels/L<n>.ts |
| el COMBO | combo/… · una ULTI: powers/<Nombre>Ctl.ts · la red 1v1: net/NetMatchCtl.ts |
## Estado compartido (MatchState): phase, server, serving, bounces, lastHitter, faults, score, ball, actores.
Se lee libre; se escribe solo por sus setters.
## Tabla de dueños (GENERADA por tools/match-owners.mjs: no editar a mano)
## Orden del cuadro (copia de frame.ts con una línea por etapa y sus salidas ⛔)
## Quién está editando (una línea por agente: archivo, desde cuándo). Si tu archivo está tomado, espera.
```

### E.2 Cabecera de cada archivo

```ts
/**
 * TEMA: COMBO — pausa de 1 s al activar, barra y fin de la pausa.
 * NO HACE: la figura del dedo (ComboGesture.ts), la pantalla dividida (ComboSplit.ts), el COMBO del rival (RemoteComboCtl.ts).
 * ESTADO PROPIO (private): pause, armed, activatedAt, resistUntil.
 * ESCRIBE COMPARTIDO: ninguno. INTERFAZ: ui.set('combo', …) / ui.release('combo').
 * LEE: m.state.phase, m.player, m.ball, m.net.
 * ETAPA del cuadro: 'comboHud', 'pausaCombo' (frame.ts). CICLO: resetPoint() limpia pause y armed.
 * CASOS: usuario ✔ · rival bot ✔ (RemoteComboCtl) · rival online ✔ (netRemoteComboPause).
 */
```

### E.3 Reglas (a `AGENTS.md` y `.kiro/steering/partido.md`)

1. Antes de tocar el partido: leer `scenes/match/MAPA.md` y la cabecera del archivo. No hace falta leer más.
2. **Escribe solo tu estado.** Lo compartido, por los setters de `MatchState`. Lo de otro tema, por un método público suyo.
3. **No escribas opacidad, visibilidad ni realce**: `ui.set(fuente, …)` / `ui.release(fuente)`.
4. **Nada del tutorial fuera de `tutorial/`**: si el partido necesita saber algo del tutorial, se agrega un gancho a
   `TutorialHooks` y su valor neutro en `NO_TUTORIAL`.
5. **El orden del cuadro vive en `frame.ts`**; una lógica nueva va en una etapa existente o se pide una nueva.
6. Callbacks de tweens/temporizadores/eventos: flechas `() =>`; para `off`, guarda la función en un campo.
7. Tema nuevo = archivo nuevo con su cabecera; ningún archivo pasa de 1.500 líneas; `MatchScene.ts` no crece.
8. Al cerrar: `npx tsc --noEmit`, `node tools/check-match.mjs` y `node tools/match-owners.mjs` (actualiza el MAPA), y
   decir en el reporte si se probó usuario / rival bot / rival online.
9. Un refactor no cambia comportamiento y un arreglo no mueve código: nunca los dos en el mismo cambio.

---

## Estado al 14-12-2026 (noche) y PRÓXIMOS PASOS (prioridad, se siguen el 15-12-2026)

Hecho y probado: pasos 1-7 (constantes, logs, etapas de `update()`, reinicios, ganchos y niveles del tutorial, árbitro de
interfaz completo) y poderes ZONA, raqueta perdida, TIEMPO LENTO, METEORO, SAMURAI, HURACÁN y PERRO. `MatchScene.ts`:
24.953 → 18.577 líneas. En curso (Kiro): poderes grandes (¡A LAS ESTRELLAS!, APOCALIPSIS, LEGENDARIA, INFERNO, ULTI):
validar su informe antes de probar.

Pendientes, en orden:
1. ~~**COMBO**~~ ✔ 16-12-2026 (Claude): `combo/` (ComboCtl, ComboGesture, ComboSplit, RemoteComboCtl). `MatchScene.ts` 16.408 → 15.086 líneas. Sin probar en juego.
2. ✔ 16-12-2026 (Claude, sin probar; falta juntar la limpieza de ShotFlags en onHit/onBounce) **Estado compartido** → `MatchState` (phase, bounces, serving, lastHitter…, con setters) y `ShotFlags`
   (infernoFlight, infernoBounced, infernoEl, superFlight, dashHit, netHit*).
3. ✔ 16-12-2026 (Claude, sin probar; MatchScene 13.678 líneas; net2* queda para la red) **Duelo y 2v2** (~1.400) → `duel/`, `doubles/`.
4. ✔ 16-12-2026 (Claude, sin probar; MatchScene 12.948 líneas) **Bot** (~800) → `bot/` (BotDriver con su `ai.speed`, BotRemateCtl).
5. ✔ 16-12-2026 (Claude, sin probar; MatchScene 11.022 líneas; incluye net2*) **Red 1v1** (~2.450) → `net/`. Probar con los dos teléfonos.
6. ✔ 16-12-2026 (Claude, sin probar; MatchScene 7.532 líneas; playerHit movido entero, sin partir) **Saque, golpes y puntos** (~4.000) → `rally/` (partir `playerHit`).
6b. ✔ 16-12-2026 (Claude, sin probar): DEFENSIVOS del usuario (powers/UserDefensiveCtl), ESPECIAL e impactos (powers/SmashImpactCtl), dibujo (render/MatchView) y playerHit partido en 4 (300 líneas). MatchScene 5.847 líneas.
7. ✔ 16-12-2026 (Claude, sin probar) **Limpieza** (sección F): reenvíos borrados, código muerto del saque y marcas de historial de los comentarios. MatchScene 4.623 líneas; para llegar a 2.000-3.000 falta sacar create (479), las etapas del cuadro, globos, botones de prueba, eventos y lecciones del tutorial.
8. ✔ 16-12-2026 (Claude, sin probar) **Un solo dueño** (primera parte): ShotFlags privados con métodos (launchInfernoBall, endInfernoBall, set…), empujón de la ZONA en ZoneCtl (armZonePush / setZonePushOn / takeZonePush), comboArmed en ComboCtl (disarmCombo). Segunda parte: 34 campos más movidos a su controlador (privados, getter + set<Nombre>). Quedan 9 con 3+ temas, todos de la escena (bot, ai, brain, maxLob, maxLobWide, autoPlay, netCineSeen, paused, skinSwapping). MatchScene 4.565 líneas.
9. ✔ 16-12-2026 (Claude, sin probar) **Etapas del cuadro**: 'jugador' y 'rival' a rally/MovementCtl.ts, 'pelota' (con holdBall y capFlight) a rally/BallFlightCtl.ts; frame.ts las llama directo (mismo orden). MatchScene 4.160 líneas (3.125 de código). Sigue: partir create (472).
10. ✔ 16-12-2026 (Claude, sin probar) **create**: partido en 8 pasos en orden fijo (resetForNewMatch, createWorld, createActors, createScoreAndZone, createControls, createServeAndFx, bindInput, startMatch) en setup/MatchSetupCtl.ts; create() solo los llama. MatchScene 3.684 líneas (2.727 de código).
11. ✔ 16-12-2026 (Claude, sin probar) **Restos medianos**: AUTO, rendirse, cambio de personaje y pruebas → buttons/ExtraButtonsCtl.ts; reloj del punto → PointsCtl; stageCamera + makeVignette → MatchView; cinemática de AGILIDAD → ComboCtl; rivalChargeFx → ChargeCtl; preload / init → MatchSetupCtl (la escena conserva init / preload / create / update de Phaser, que solo llaman al armado). MatchScene 2.711 líneas (1.929 de código).
Meta: `MatchScene.ts` en 2.000-3.000 líneas.

## F. PENDIENTE para DESPUÉS de partir el archivo (pedido del usuario, 14-12-2026)

No empezar hasta que el usuario lo pida. Se hace por archivo ya partido, uno por pedido, sin cambiar el juego.

1. **Limpiar comentarios con historial.** Medido el 14-12-2026 en `MatchScene.ts`: 1.142 comentarios con fecha o número de
   cambio (`(02-12-2026, usuario)`, `(cambio 847)`), algunas líneas con 3-4 fechas pegadas; 3.294 líneas solo de comentario.
   - Cada comentario: **poco texto**, que diga **qué hace y por qué** (lo justo para que una IA entienda la función,
     el campo o la condición). Sin fechas, sin "usuario", sin número de cambio: la historia queda en git y `NOTAS-CLAUDE.txt`.
   - Una línea `/** … */` por función y por campo que no se explique solo por su nombre.
   - Conservar los avisos que evitan errores ("no cambiar el orden", "vale para usuario / bot / online", "en red lo decide…").
   - Meta: ~1.500 líneas menos en total.
2. **Borrar código muerto**: por ejemplo `const still = false;` y lo que solo depende de él en el saque (`setServeIdle(… && still)`),
   y los reenvíos de `MatchScene` que ya nadie llame. Verificar con `tsc` y búsqueda de usos antes de borrar.
