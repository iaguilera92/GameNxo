# Análisis: precisión visual de los golpes (raqueta del sprite vs pelota)

Fecha: 25-11-2026. Solo análisis + herramienta de medida. **No cambia reglas, física ni balance.**
Sin la bandera `dev.hitDebug` el juego no cambia (la herramienta ni se crea).

## 0. Cómo se midió

- Herramienta nueva `frontend/src/fx/hitDebug.ts` (ver §5). Por cada golpe registra: quién, clip real, camino del golpe,
  distancia en pantalla entre la cabeza de la raqueta y la pelota visible **en el frame de impacto del sprite**, diferencia
  de altura, ms hasta el impacto, salto de posición en el frame del golpe y lado de la raqueta.
- Medido en **navegador (Chrome sin ventana, 720×1280)**, no en teléfono. 4 partidos con AUTO contra el bot (niveles 8, 8, 4
  y 2): usuario **MAI de espaldas** contra **MAT de frente**. 216 golpes.
- **Rival online: no medido** (hace falta otro teléfono). Lo de la red sale del código (§2, C8).
- Las distancias van en **px de mundo** (resolución de diseño, 720 de ancho; en el teléfono escalan igual). El personaje de
  espaldas mide ~200 px y el rival ~90 px.
- La cabeza de la raqueta es un punto **medido a ojo sobre las tiras** (las hojas no traen el punto de contacto): MAI de
  espaldas y NXO/MAT de frente, el cuadro con el destello (índice 5). Para otros personajes el punto es aproximado. Las
  capturas de comprobación están en `_temp/hitdbg-shots/`.
- Nota: bien = ≤25 px, ≤40 ms de desfase y sin salto; regular = ≤55 px; mal = >55 px, cuadro de impacto equivocado, salto
  >25 o raqueta del lado contrario.

## 1. Resultados por tipo de golpe

Usuario (MAI, de espaldas):

| Golpe | n | Distancia media / máx (px) | Altura raqueta − pelota (z) | Raqueta llega (ms tras el golpe) | Desfase con el destello | Salto medio / máx | Lado mal | Nota |
|---|---|---|---|---|---|---|---|---|
| Derecha | 10 | 85 / 152 | −41 | 67 | −13 ms | 1 / 5 | 1 | **mal**: los 10 paran en el cuadro 6 (contacto dibujado en el 5) |
| Revés | 18 | 49 / 116 | −14 | 67 | −13 ms | 0 / 6 | 0 | regular |
| Derecha cargada | 26 | 58 / 88 | −19 | 14 | −4 ms | 0 / 0 | 0 | regular (punto aproximado) |
| Revés cargado | 16 | 57 / 104 | −12 | 16 | −5 ms | 0 / 0 | 0 | regular (punto aproximado) |
| Remate | 12 | 61 / 107 | −22 | 44 | −12 ms | 0 / 0 | 0 | regular / mal (punto aproximado) |
| ULTI (golpe) | 4 | 31 / 62 | −1 | 17 | −5 ms | 0 / 0 | 0 | regular |

Rival bot (MAT, de frente):

| Golpe | n | Distancia media / máx (px) | Altura raqueta − pelota (z) | Raqueta llega (ms) | Desfase | Salto medio / máx | Lado mal | Nota |
|---|---|---|---|---|---|---|---|---|
| Derecha | 38 | 50 / 89 | +22 | 67 | −13 ms | 2 / 6 | **21 (55 %)** | **mal**: raqueta dibujada a la izquierda con la pelota a la derecha |
| Derecha con snap | 2 | 76 / 84 | +86 | 67 | −13 ms | 8 / 9 | 2 | mal |
| Revés | 27 | 31 / 82 | +27 | 67 | −13 ms | 2 / 6 | 0 | regular |
| Revés con snap | 2 | 14 / 16 | +9 | 67 | −13 ms | 9 / 10 | 0 | bien |
| Derecha cargada | 4 | 43 / 53 | +26 | 0 | 0 | 0 / 0 | 1 | regular |
| REMATE del globo (smash-power) | 6 | 288 / 316 | — | 100 | +100 ms | 0 / 0 | 0 | **mal**: golpea con la pelota a 264 de alcance (3,4 × HIT_RANGE). **Corregido (P8, §6)** |

Rival online: sin medir. Usa el mismo sprite que el bot (C1, C2 y C3 le afectan igual) más lo de C8.

Lo que se ve en los números:
- El **tiempo** está bien. La raqueta llega 67 ms después del golpe físico (14–17 ms en los cargados), 13 ms antes que el
  destello, y `ball.holdVisual` deja la pelota quieta en el punto de contacto hasta 200 ms. El ojo no ve ese desfase.
- Los **saltos** de posición son pequeños en estas partidas (máx 10). `snapToBall` saltó 4 veces y `dashBall` ninguna: AUTO
  casi no usó defensivos contra golpes de poder. Esos caminos siguen sin medir de verdad (C5).
- El error viene del **dibujo**: cuadro equivocado, lado equivocado y altura.

## 2. Causas, de más a menos visibles

**C1. Rival de frente: la raqueta queda del lado contrario a la pelota.** En las tiras de frente (`nxo-front-v2`,
`mat-front-v2`) la derecha **y** el revés tocan la pelota a la **izquierda de la pantalla**, con la mano derecha. El juego elige
derecha cuando la pelota está a la derecha de la pantalla (`MatchScene.updateFacing`: `facing = s.y > a.y ? 1 : -1`, y
`NxoActor.swing`: `facing > 0 → forehand`). Resultado: 55 % de las derechas del bot con la raqueta a ~0,3 cuerpos del otro
lado de la pelota. Afecta al **bot** y al **rival online**: los dos son la vista de frente y el facing se decide en tu teléfono.
No afecta al usuario.

**C2. La derecha se para un cuadro tarde.** `tools/build-moves.mjs` pone `fhImpact: 6` (comentario: "contacto en el frame 7").
En `mai-v2` y `nxo-front-v2` el cuadro con el destello es el **5**. En el 6 la raqueta ya cruzó al otro lado del cuerpo (en MAI
de espaldas la raqueta está a la izquierda con la pelota a la derecha). Los JSON generados con esa regla tienen `forehand.impact
= 6`: `mai-hits`, `mai-front-hits`, `nxo-hits`, `nxo-front-hits`. Los demás packs (mat, jun, zac, isa, flo, net) aún tienen 5.
Afecta al **usuario** (MAI, NXO) y al **rival** (MAI y NXO de frente; bot y online). En las mediciones: 10 de 10 derechas
normales del usuario, media 85 px.

**C3. Altura: la pelota no está a la altura de la raqueta.** `reachDist` (`MatchScene` ~8350) ignora `z`. `inReach` solo
exige `s.z < HIT_MAX_Z` (135), pero la raqueta dibujada está a ~0,63–0,79 de la altura del personaje. Usuario: la pelota pasa
**por encima** de la raqueta (−14 a −41 z de media). Bot: **por debajo** (+22 a +27; en el snap +86, a la altura de las
rodillas). Afecta a los tres casos.

**C4. Contacto lateral fijo.** El punto de contacto lógico es `a.x + a.dir*15`, el mismo para derecha y revés. La raqueta real
está a ±0,3 cuerpos hacia un lado. `atContact` cierra cuando la distancia deja de bajar (alcance medio medido 31–43, máximo
lógico 78), así que una pelota que pasa por el centro del cuerpo cuenta como golpe. Afecta a los tres casos.

**C5. Teletransportes y defensivos sin aproximación (medido poco).** Estos caminos colocan al personaje de golpe junto a la
pelota y golpean en ese mismo frame:
- `snapToBall`, instantáneo, ±18 de lado (±8 contra poder);
- la rama `dashBall` del bot (`bot.x = s.x+14`);
- el golpe garantizado del DASH (`guaranteeStep`, `leash` 45);
- BLINK y RELÁMPAGO, que llegan a `plan.y+36`;
- la estirada de TIEMPO LENTO, a `LUNGE_ARM` 90 de lado y sin validar el contacto;
- `botBlink`/`botFly`, que van al punto previsto por la IA (`ai.target`) y no a la pelota real.

En estas partidas el salto máximo fue 10. Hay que medirlo en el teléfono con defensivos (§5). Afecta al usuario (defensivos) y
al bot. En red, el salto se ve suavizado por `netSnap` (110 ms).

**C6. El REMATE del globo del bot golpea lejos (era el clip `smash-power`, no el ESPECIAL).** `botRemateSteer` lo paraba en el
círculo del BOTE y salta en el sitio, pero golpea cuando la pelota baja a `REMATE.contactZ` (290), muy antes del bote: alcance
medio 264. Además el golpe empezaba 0,13 s antes y la raqueta pasaba antes que la pelota. Solo el bot (el online no remata así:
`canBotStartRemate` sale con `this.net`). **Corregido (P8, §6).**

**C7. Tiempo (bien).** No hay adelanto del golpe: el swing arranca cuando se aplica el golpe. Con `maxImpactMs` 80 y el
`holdVisual` de hasta 200 ms no se nota. El desfase raqueta/destello es −13 ms (un frame a 60 fps, la raqueta primero).

**C8. Rival online (desde el código, sin medir).**
- El sprite se dibuja 100 ms en el pasado (`RemoteInterp(100)`).
- Al llegar el golpe se desliza 110 ms hasta `h.x` (`netSnap`, solo si el desfase es menor de 220).
- El swing arranca al **recibir** el mensaje.
- La pelota se copia de `h.ball` y se adelanta `netHitDelay` (hasta 70 ms de golpe y el resto con `netBallCatch`).
- El facing lo decide tu teléfono: el lado del golpe puede no coincidir con el que vio el otro jugador, además de C1.

Esperable: 1–2 cuadros más de desfase que el bot y un deslizamiento visible si el lag es alto.

## 3. Propuestas

Riesgo de juego = si puede cambiar que un golpe se alcance o no. **Ninguna de las visuales lo cambia.**

| # | Propuesta | Dónde | Tipo | Riesgo de juego | Casos |
|---|---|---|---|---|---|
| P1 | Punto de contacto por clip: que `build-moves` escriba en cada JSON `contact: { frame, dx, z }` (como ya hace con `serveRacket`), medido sobre la tira. Lo usarían P3, P4 y la herramienta. | `frontend/tools/build-moves.mjs`, `tools/characters.mjs` (solo si un pack necesita corte a mano), `NxoActor` (leerlo) | solo visual (datos) | ninguno | los tres |
| P2 | Corregir el cuadro de impacto de la derecha: `K.fhImpact` 6 → 5 y regenerar `mai`, `mai-front`, `nxo`, `nxo-front` (antes, comprobar el destello de cada tira). | `tools/build-moves.mjs` (`K`), JSON regenerados | solo visual | ninguno (el destello sale ~16 ms antes) | los tres |
| P3 | **Hecho temporal (03-12-2026)**: de frente, pelota a la derecha = DERECHA EN ESPEJO (`NxoActor.swing`, `swingMirror`); pelota a la izquierda = derecha normal. Lo definitivo sigue siendo redibujar el revés. Rival de frente: que el revés de frente toque la pelota a la **derecha** de la pantalla. Lo correcto según las reglas de sprites es **redibujar la hoja** (contrato: misma fila, mismo movimiento). Mientras tanto, opción temporal: elegir derecha/revés por el lado DIBUJADO (P1) y no por `facing`. | hojas `public/personajes/<P>/rival/`; temporal: `NxoActor.swing` | solo visual | ninguno | bot y online |
| P4 | **Quitado (03-12-2026, usuario: la pelota hacía una curva para acomodarse)**: ya no hay ancla a la raqueta. `Ball.holdVisual` deja la pelota quieta en el contacto y luego repite EXACTAMENTE el camino real un poco más rápido (REPLAY_RATE) hasta alcanzarlo: nunca se corre de su trayectoria. El golpe asegurado del DEFENSIVO no sale si la pelota no está junto al personaje. Antes: Que la pelota visible espere en la raqueta: en `hitFxAt`, `holdVisual` con el punto de contacto del clip (P1) en vez del de la física. La física ya salió y se suelta en 45 ms como hoy. | `MatchScene.hitFxAt`, `Ball.holdVisual` | solo visual | ninguno (la pelota se ve hasta ~50 px corrida durante ≤200 ms) | los tres |
| P5 | **Hecho (snap y dashBall), §6.** Snap/dashBall/defensivos suaves: dejar el salto lógico como está y desplazar solo el dibujo (`renderActors`), con un offset que se apaga en 2–4 frames ANTES del cuadro de impacto (no un tween al golpear, que se probó y quedaba lejos). | `MatchScene.snapToBall`, rama `dashBall` de `checkHits`, `renderActors` | solo visual | ninguno | usuario y bot (online ya tiene `netSnap`) |
| P6 | Altura en el contacto: que `atContact` prefiera el instante en que `s.z` está en la franja de la raqueta (~0,6–0,8 H) dentro del mismo alcance. | `MatchScene.atContact` | **lógica** | bajo: no cambia el alcance, pero sí el instante del golpe (puede variar la dirección y la velocidad de salida) | los tres |
| P7 | Red: enviar en `HitMsg` el lado (facing) y el clip, y que el otro teléfono los repita (espejados). Antes de tocar el protocolo hay que leer `docs/BASE-DE-DATOS.md`. | `net` HitMsg, `MatchScene.netApplyHit` | **lógica / protocolo** | ninguno en el alcance; requiere las dos versiones de la app | online |
| P8 | REMATE del globo del bot (C6): pararse bajo el punto del golpe, golpe a tiempo. **Hecho, §6.** | `MatchScene.botRemateSteer`, `canBotStartRemate`, `botRemateSpot`, `botRemateMove`, `botRemateHit`; `LobSmash.predictAtHeight`; `NxoActor.msToImpact` | posición de la IA + visual | bajo: puede rematar algo menos (ver §6) | bot |

Orden recomendado: P2 y P1 (baratos, arreglan C2 y dan los datos), P3 (C1, el más visible del rival), P4, P5. P6 y P7 solo si después
sigue notándose.

P2 y P3 tocan hojas o herramientas de sprites: siguen `docs/COMO-TRABAJAR-SPRITES-MOVIMIENTOS.md` (respaldo, regenerar,
`npx tsc --noEmit`, `npm run build`, comprobar los demás packs, actualizar el documento). Ahí trabaja Codex: hay que coordinarlo.

## 4. Pendiente de medir

- En el **teléfono**, con la bandera: los defensivos (DASH, DESTELLO, RELÁMPAGO, SOMBRA, SALTO, PATINAJE, TIEMPO LENTO), la
  estirada y el ESPECIAL/ULTI del bot.
- El **rival online** (dos teléfonos, la bandera en uno).
- Otros personajes: hay que medir su punto de contacto en las tiras o esperar a P1.

## 5. La herramienta

Activar (consola del navegador o WebView depurado):

```js
localStorage.setItem('dev.hitDebug', '1');       // medir y dibujar
localStorage.setItem('dev.hitDebugPause', '1');  // además, congelar el partido en cada impacto; __hitResume() sigue
```

En el partido, en cada impacto:
- **punto amarillo** = cabeza de la raqueta estimada;
- **punto celeste** = pelota visible;
- la línea entre los dos es verde (≤25 px), amarilla (≤55) o roja.

Cada golpe escribe una línea `[hit] …` en la consola. `__hitLog` guarda todos los golpes y `__hitSummary()` muestra una tabla por
quién / clip / camino. El campo `why` dice si hubo `snapN` (salto de N), `dashBall`, `forced`, `lunge`, `slowmo` o `impact`.

Archivos:
- `frontend/src/fx/hitDebug.ts` (nuevo): la medida, la tabla `CONTACT` y el dibujo.
- `MatchScene.ts`: se crea en `create()` solo con la bandera. Llamadas `this.hitDbg?.…` en `update` (posiciones al empezar el
  frame), `hitFxAt` (cada golpe), `snapToBall`, `forcedHit`, `lungeShot`, `slowmoShot`, `fireImpact` y la rama `dashBall`
  (etiquetas), más `hitDbgActors()`.
- `NxoActor.ts`: `onSwingImpact` (se llama en el frame de impacto; sin la bandera es `undefined`) y `debugPoint()`.
- `Character.ts`: los dos anteriores, reenviados.

Scripts de medida (fuera del APK): `_temp/hitdbg.mjs <segundos> <nivel>` (partido con AUTO en Chrome sin ventana),
`_temp/hitdbg-shots.mjs <n>` (capturas congeladas en el impacto) y `_temp/hitdbg-stats.mjs <logs…>` (tabla).

## 6. Hecho (25-11-2026)

Probado en el **navegador** (Chrome sin ventana, AUTO contra el bot de nivel 8). **No en teléfono.** `npx tsc --noEmit` OK. Sin build.

**P8: REMATE del globo del bot.**
- `LobSmash.predictAtHeight(ball, z)` (nuevo): dónde estará la pelota al bajar a esa altura (misma física, sobre una copia).
- `MatchScene.botRemateSpot`: ese punto a `REMATE.contactZ`, o el bote si no hay predicción. `botRemateSteer` lleva al bot ahí
  (+15, el punto de la raqueta), y `canBotStartRemate` mide la distancia contra ese punto con la misma tolerancia de antes
  (`LOB_SMASH.radius × 1,8`). Sigue saltando en el sitio.
- `BOT_REMATE_LEAD_S` 0,13 → 0,05: el smash-power llega al impacto en ~48 ms.
- `botRemateHit`: si la raqueta aún no llegó, `fxDelay = bot.ch.msToImpact()` (nuevo en `NxoActor`/`Character`, máx 200 ms).
  La pelota la espera en el punto del golpe y el destello sale cuando llega. La física no cambia.
- `botRemateMove`: en un remate TARDE el dibujo baja con la pelota (`lift` es solo dibujo).
- Resultado: alcance medio 264 → 63; 4 de 6 remates "bien" (10–25 px, raqueta 17–33 ms antes del golpe).
  Los 2 malos (alcance 150–167) son remates en los que el bot no llegó del todo al punto.
- Riesgo: el bot se coloca antes del bote (más cerca de la red), con menos tiempo para llegar. Puede rematar algo menos a menudo.
  No cambia qué golpes valen ni la fuerza.

**P5: llegada suave tras saltar a la pelota (usuario y bot; online no, ya tiene `netSnap`).**
- `Actor.snapVis`, `snapVisFrom` y `snapVisRest`: tras `snapToBall` o la rama `dashBall`, la posición lógica salta igual que
  antes, pero el sprite se dibuja corrido hacia donde estaba y llega en `ms` con curva.
- `hitFxAt` ajusta `ms` al `fxDelay` del golpe (entre 34 y 80 ms): el sprite llega en el frame de impacto de la raqueta, mientras
  la pelota espera en el punto de contacto (`holdVisual`).
- Se aplica en `renderActorPose` (se suma, se dibuja y se resta). No cambia el alcance, el golpe ni la red.
- Comprobado que el resto baja a 0 en 80 ms (−37 → −20 → −8 → −2 → 0). En AUTO casi no hubo snaps (2–4 por partido, de 4–8
  unidades), así que **falta verlo en el teléfono con defensivos**.
- Si se nota raro: `SNAP_VIS_MAX_MS = 0` lo apaga.

## 9. CÍRCULO INTERNO del personaje (14-12-2026, usuario)
Tus golpes NORMALES y con CARGANDO GOLPE ahora piden, además del alcance en el suelo (`inReach`), que la pelota (como se ve, con su altura) toque un
círculo dentro del dibujo del personaje: centro al 55 % del alto de pie desde los pies y radio del 40 % (`frontend/src/scenes/match/rally/innerCircle.ts`,
`INNER_CIRCLE`). La estirada, el DEFENSIVO, el remate por arriba y el saque siguen con su alcance de siempre. El rival bot y el aliado no cambian; el rival
online usa la misma regla en su teléfono.
- Medido con AUTO contra el bot (Chrome sin ventana; ~5 min por prueba): sin el círculo, 81 % de tus golpes con la pelota dentro (fuera: z 110-115 sobre la
  cabeza o z 0-15 pegada al suelo; el más lejano a 2,1 radios). Con el círculo, 88-89 % dentro y el más lejano a 1,1-1,2 (los que quedan fuera son remates
  por arriba). Pelotas a tu alcance que se pasaron: 3 de 13 puntos sin círculo, 2 de 12 con él: no se pierden más pelotas.
- El rival bot golpea con la pelota fuera de su círculo ~30-40 % de las veces, casi siempre al costado o abajo: su posición lógica salta a la pelota
  (snapToBall) y el dibujo llega deslizándose (snapVis). No se tocó.
- Para comparar: `localStorage['dev.circuloInterno'] = '0'` lo apaga.