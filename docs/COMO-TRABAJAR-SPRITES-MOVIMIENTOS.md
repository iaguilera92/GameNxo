# Sprites de los personajes: hojas fuente, filas y cómo se cortan

Contrato de las hojas de sprites. Léelo antes de tocar una imagen de `frontend/public/personajes/`, las
herramientas `frontend/tools/build-moves.mjs` / `build-ulti.mjs` / `characters.mjs` o las tiras de `frontend/public/assets/characters/`.
Si cambias una hoja, una fila o una herramienta, actualiza este documento en el mismo cambio.

**Protección de los sprites fuente.** Conserva todos los archivos de `frontend/public/personajes/`, incluidas las
hojas antiguas, variantes y respaldos. Sirven para generar y rehacer tiras aunque el juego nunca los cargue.
Solo se pueden borrar si el usuario lo pide expresamente. Para reducir el tamaño de la entrega, Vite excluye
las hojas fuente de la copia generada en `frontend/dist/personajes/`.

Última actualización: 14-11-2026 (sprites en alta, ver ★ abajo).

## ★ NUEVO (14-11-2026): sprites en ALTA, UNA IMAGEN POR ANIMACIÓN — LEER PRIMERO (Kiro, Claude)

**Decisión del usuario ("que se vea bien en la cancha, lo mejor posible"):** todos los personajes se redibujan en alta,
empezando por NXO de espaldas. Ya **no** se pide la hoja entera de 8 × 8 en una imagen: en 1536 × 1024 con 8 filas el
personaje mide ~110-120 px y el teléfono lo agranda 3-4 veces, así que se ve borroso.

- **Formato nuevo:** cada **fila** de las hojas de siempre (= una animación, 8 frames) es **una imagen de 1536 × 1024**, con
  los 8 frames en **2 filas × 4 columnas** (orden de lectura). El personaje sale de ~300 px. Las animaciones, sus nombres,
  el orden de los frames y los frames clave son los MISMOS de `ROWS_NXO` (§5): no cambia nada del juego.
- **Archivos:** `frontend/public/personajes/<Personaje>/jugador/<clip>.png` (p. ej. `Nxo/jugador/forehand.png`). Fondo verde croma
  `#00FF00` liso; vista de espaldas para el jugador.
- **Herramienta:** `node tools/build-hd.mjs <pack>` (p. ej. `nxo`). Croma, recorte por casilla, escala y suelo común; escribe las
  tiras de siempre en `assets/characters/<pack>-v2/` y en los JSON del pack solo cambia `cell`, `origin` y `standHeight`.
  **Se puede ir de a poco:** las animaciones sin imagen HD se reaprovechan de la tira actual (agrandada).
- **Tamaño final:** el personaje de pie queda en **190 px** (`--stand=N`; antes 115). El juego escala por `standHeight`, así
  que se ve del mismo tamaño pero nítido. **Memoria:** cada tira ocupa ~2,7 veces más en la GPU; no subir de ~200.
- **Regla de los golpes (usuario, 14-11-2026):** las poses de ESPERA y de CARGA (las que el juego congela) van SOLO con el
  personaje: sin humo, polvo, destellos ni líneas de movimiento. Los efectos, solo en el swing y el contacto.
- **`serveRacket.normal` de NXO espaldas = dx 22, z 159** (14-11-2026, medido sobre `serve.webp` HD, frame 5: centro del aro
  rojo; el salto dibujado ya va incluido en z, así que `serveJump` no lo duplica). `spin` = dx −4, z 158 (`nxo-golpes-6`,
  pies en el suelo: el salto del saque con efecto lo pone el código, `JUMP_ARC`).
- Si un JSON necesita un ajuste a mano (p. ej. `holdForehand`), `build-hd` lo respeta (no toca esos campos); `build-moves` sí
  los pisaría.
- **Celda POR ANIMACIÓN (14-11-2026):** `build-hd` recorta cada tira a lo que dibuja y escribe `cell` y `origin` en la
  entrada de esa animación del JSON (el grupo conserva los del reposo). `NxoActor` los usa (`loadStrip` / `ORIGIN_OF`).
  NXO de espaldas bajó de ~119 MB a ~51 MB de memoria gráfica con la hoja 1 en HD. No volver a una celda común.
- **`build-moves.mjs` sigue para las hojas 8 × 8 de siempre** (y ahora también acepta hojas grandes: `--stand`, por defecto
  170). No mezclar: si un pack ya pasó a `build-hd`, correr `build-moves` encima lo devuelve a las hojas viejas.
- **Prompts:** `docs/PROMPTS-NXO-ESPALDAS-HD.md` (bloque común + uno por animación).
- Al cambiar `serve`, `serve-spin` o `serve-bounce` hay que volver a medir `serveRacket` y `BOUNCE` (§5); la herramienta avisa.
- **Reestructuración (usuario, 14-11-2026): se prefiere la CALIDAD** aunque `personajes/<Personaje>/jugador/` se llene de imágenes
  (una por animación; ~27 por vista). Las hojas viejas `pj-<id>-1..4.png` quedan solo como referencia para ChatGPT.
- **Carpeta y nombres (usuario, 14-11-2026):** las imágenes nuevas del jugador van en `personajes/<Personaje>/jugador/` con el
  nombre `<pack>-<hoja>-<n>.png`, donde `n` es el número de la animación entre las que SE HACEN de esa hoja, **en orden y sin
  huecos** (las filas ⛔ no cuentan). Hoja 1 = `movimientos`: `nxo-movimientos-1` idle · `-2` run · `-3` runstop · `-4`
  victory · `-5` brake-turn · `-6` dash · `-7` defeat · `-8` walk · `-9` dive-right · `-10` dive-left · `-11`
  recover-right · `-12` recover-left en el contrato original (las dos vistas de NXO y los demás personajes con hoja nueva
  reutilizan `-11` para el paso lateral de cinco cuadros; ya no usan recover-right). Walk y las estiradas son de las hojas 4 y 3, pero el usuario las cuenta como movimiento;
  en su hoja original NO se cuentan: `APPEND` en `tools/build-hd.mjs`). Hoja 2 = `golpes`: `-1` forehand · `-2` backhand ·
  `-3` forehand-power · `-4` backhand-power · `-5` serve · `-6` serve-spin · `-7` smash · `-8` smash-power. Hoja 3 =
  `reacciones`: `-1` stunned · `-2` point-won · `-3` point-lost. Hoja 4 = `extras`: `-1` **walk-intro** (caminata lenta de la ENTRADA al partido, clip nuevo;
  `build-hd` lo crea en `nxo-extra.json`; `NxoActor.runKey` lo usa durante `walkFor`) · `-2` inferno-hit · `-3` volley.
  (19-11-2026, usuario) `nxo-extras-1` rehecha: ciclo de caminata de 8 poses DISTINTAS (antes la fila 2 repetía la 1), paso corto y
  suelto, raqueta relajada hacia abajo en la mano derecha. Su celda creció a 170 × 208 (la raqueta sale hacia la derecha). Anterior en
  `_temp/respaldo_oficial/Nxo/nxo-extras-1-antes-19-11-2026.png`.
  **`serve-toss` (lanzamiento) = `golpes-9`** (usuario: es parte del saque; `APPEND` en `build-hd`).
  **Pero NXO espaldas ya NO lo usa (14-11-2026):** `ownToss: false` en `PACKS.nxo` (NxoActor): el lanzamiento es el principio
  del propio saque (frames 1-3 de `serve`/`serve-spin`, se detiene en el trofeo hasta golpear). `golpes-9` no hace falta.
  **`serve-bounce` (bote antes de sacar) DESCARTADO (usuario, 14-11-2026):** NXO espaldas tiene `bounce: null` (espera en reposo, como Mai). También vale `<clip>.png`. Las hojas viejas de la carpeta NO se tocan
  (el usuario las borra al terminar).
- **Hecho:** `Nxo/jugador/idle.png` (hoja 1 fila 1) instalada el 14-11-2026; NXO de espaldas quedó con `standHeight` 190 y celda
  374 × 242 (el resto de sus clips, de la tira vieja agrandada hasta tener su imagen nueva).
- **ULTI en alta (14-11-2026):** `node tools/build-hd.mjs nxo --ulti`. Una imagen VERTICAL de 1024 × 1536 por animación, rejilla
  3 × 3 (9 frames): `nxo-ulti-1` inferno-swing · `-2` ulti-hit · `-3` ulti-stun · `-4` idle-nr · `-5` run-nr · `-6` pickup, en
  `personajes/Nxo/jugador/`. Salida en `assets/characters/nxo-inferno/` con celda COMÚN (así la carga `NxoActor`); los frames
  clave del JSON (`hold`, `preStrike`, `strikeFrom`, `impact`, `pickupGrab`) no cambian.
- **Helicóptero de NXO.** La hoja `Nxo/jugador/nxo-golpe-helicoptero.png` tiene 8 cuadros en rejilla de 4 × 2.
  Los cuadros 1–4 se repiten durante la aproximación con NXO ladeado y la cabeza hacia la derecha. Los cuadros 5–6 son la carga invertida, el 7 coincide con el contacto
  invertido y el 8 acompaña el giro de vuelta a la vertical y la caída. El juego orienta el sprite y alinea el cordaje con la pelota.
  La vista de espaldas se mide por la cabeza respecto a la guardia y al despegue. El ancla vertical cae en las suelas (234 px dentro de la celda).
  `node tools/build-helicopter-rival.mjs back` genera `assets/characters/nxo-v2/helicopter.webp` con transparencia y celdas de 260 × 260.
- **ULTI Tornado.** Las hojas de Mai, Mat, Isa, Jun, Net, Zac, Flo y Rin siguen el orden de los ocho cuadros de NXO en cada vista. Las fuentes son `<id>-golpe-helicoptero.png` en `jugador/` y `<id>-rival-golpe-helicoptero.png` en `rival/hd/`. `node tools/build-helicopter-rival.mjs <back|front> <id>` genera la tira `helicopter.webp` del paquete. Mat usa croma magenta. Los centros del cordaje en `frontend/src/characters/helicopter.ts` alinean el contacto del remate. Los cuatro cuadros de `tornado-spin-lightning.webp` se centran en el eje de giro del cuerpo a su altura de vuelo y usan el centro visible de cada celda como origen.
- **Polvo del despegue de Tornado.** La fuente `frontend/art/tornado-takeoff-dust.png` tiene cuatro cuadros transparentes en 2 × 2. La tira `frontend/public/assets/tornado-takeoff-dust.webp` usa cuatro celdas consecutivas de 256 × 128 con el suelo a 96 px. El efecto se fija a `hop.from` en `lift.t0` y dura 160 ms. El giro comienza 220 ms después del despegue en `hop.spinAt`. El partido y la demo comparten la tira.
- **Carga inicial de Huracán.** `frontend/art/cargando/ulti-charge.png` es la fuente transparente en 4 × 2. `frontend/public/assets/ulti-charge.webp` tiene ocho celdas de 192 × 256. `SmashCinematic` tiñe la espiral de dorado, la reproduce a 14 fps y la oculta al primer golpe. En el partido y en la demo, el sprite reemplaza los aros y las partículas de la carga de Huracán.
- **¡A LAS ESTRELLAS! de NXO.** Las fuentes son `frontend/art/nxo-aturdido-espaldas.png` y `frontend/art/nxo-aturdido-rival-v2.png`.
  Las tiras `sky-launch.webp` de `nxo-v2` y `nxo-front-v2` usan transparencia y tres celdas centradas de 512 × 512 a 0°, 120° y 240°.
  El juego elige el cuadro según el ángulo del vuelo y compensa el giro que ya trae dibujado cada cuadro.
- **¡A LAS ESTRELLAS! de Mai.** Las fuentes son `frontend/art/mai-aturdida-espaldas.png` y `frontend/art/mai-aturdida-rival.png`.
  Las tiras `sky-launch.webp` de `mai-v2` y `mai-front-v2` usan el mismo formato de tres celdas. Se componen desde el alfa original para conservar las hojas verdes del loto de su gorra.
- **¡A LAS ESTRELLAS! de Mat, Isa, Jun, Net, Zac, Rin y Flo.** Las dos hojas por personaje están en `frontend/art/`, con sufijos `-espaldas.png` y `-rival.png`. Cada paquete usa su propia tira `sky-launch.webp` de 1536 × 512 con alfa y tres celdas centradas. `SKY_LAUNCH_ART` registra la altura del personaje en el cuadro de 0° para conservar su escala en cancha.
- **Carrera de Jun de espaldas (02-12-2026).** `Jun/jugador/jun-movimientos-2.png` usa zancadas más cortas y alterna el pie de apoyo.
  La tira `assets/characters/jun-v2/run.webp` tiene 8 cuadros de 140 × 200 y se repite a 14 fps.
- **Entrada de Jun y Zac de espaldas (02-12-2026; Jun rehecho el 12-12-2026).** `Jun/jugador/jun-extras-1.png` y `Zac/jugador/zac-extras-1.png` muestran una caminata hacia la izquierda en vista de tres cuartos, con la raqueta baja en la mano derecha. Jun usa `nxo-extras-1` como referencia exclusiva de paso, alternancia de piernas y giro; la mano libre izquierda va cerrada y flexionada. La secuencia de Zac se rehízo con los pasos de NXO como referencia. Generar Jun con `node tools/build-hd.mjs jun --clip=walk-intro --no-old --stand=190`.
  Las tiras `walk-intro.webp` de `jun-v2` y `zac-v2` tienen 8 cuadros a 8 fps, de 156 × 199 y 132 × 178 respectivamente. `NxoActor` las voltea cuando la entrada va hacia la derecha.
- **Entrada de Mat de espaldas (02-12-2026).** `Mat/jugador/mat-extras-1.png` usa los pasos de NXO como referencia y muestra a Mat caminando hacia la izquierda con la raqueta en la mano derecha. La chaqueta, las franjas y las zapatillas llevan el verde original de Mat, y el aro de la raqueta es verde lima. `node tools/build-hd.mjs mat --clip=walk-intro --no-old --stand=190` genera `mat-v2/walk-intro.webp` con ocho cuadros de 146 × 197 a 8 fps. `NxoActor` voltea la tira si la entrada va hacia la derecha.
- **Entrada de Isa y Mai de espaldas (02-12-2026).** `Isa/jugador/isa-extras-1.png` y `Mai/jugador/mai-extras-1.png` toman los pasos de NXO como referencia. Caminan hacia la izquierda en ocho cuadros a 8 fps con la raqueta en la mano derecha. La raqueta rosa de Isa lleva cordaje blanco y la de Mai, cordaje dorado. `NxoActor` voltea las tiras cuando la entrada va hacia la derecha.
- **Entrada de NXO de espaldas (02-12-2026).** `Nxo/jugador/nxo-extras-1.png` muestra pasos cortos hacia la izquierda, con la raqueta roja baja en la mano derecha. `node tools/build-hd.mjs nxo --clip=walk-intro --no-old --stand=190` genera `nxo-v2/walk-intro.webp` con ocho cuadros de 160 × 197 a 8 fps. `NxoActor` voltea la tira cuando la entrada va hacia la derecha.
- **Bloqueo de Resistencia de Jun rival.** `Jun/rival/hd/combo-block.png` muestra la guardia de brazos cruzados con una rodilla en el suelo. La tira `assets/characters/jun-front-v2/combo-block.webp` tiene tres cuadros de 112 × 143 a 12 fps y se reproduce al recibir un Especial con la Resistencia del Combo activa.
- **Bloqueo de Resistencia de Jun de espaldas.** `Jun/jugador/combo-block.png` tiene tres cuadros en una fila, con la rodilla derecha apoyada y una ligera flexión en el cuadro central. `node tools/build-hd.mjs jun --clip=combo-block` genera `jun-v2/combo-block.webp` y registra el clip en `jun-extra.json`. La tira usa celdas de 124 × 182 y 12 fps.
- **Bloqueo de Resistencia de Flo.** `Flo/jugador/combo-block.png` y `Flo/rival/hd/combo-block.png` usan la misma secuencia de tres cuadros a 12 fps. Se generan con `node tools/build-hd.mjs flo --clip=combo-block` y `node tools/build-hd.mjs flo-front --clip=combo-block`. Las celdas miden 118 × 182 de espaldas y 96 × 145 de frente.
- **Combo de Efecto de Isa de espaldas.** `Isa/jugador/combo-passive.png` sigue la secuencia de Mat: carga baja a la derecha, impacto arriba a la izquierda en el quinto cuadro y seguimiento. `node tools/build-hd.mjs isa --clip=combo-passive` genera la tira de ocho cuadros a 8 fps, con celdas de 168 × 212.
- **Combo de Efecto de Isa rival (12-12-2026).** `Isa/rival/hd/combo-passive.png` sigue la secuencia de ocho poses del adjunto de MAT, adaptada a la apariencia y paleta de Isa; el cuadro 8 repite exactamente el 1. La tira frontal se regenera con `node tools/build-hd.mjs isa-front --clip=combo-passive`.
- **Combo de Efecto de MAT rival (12-12-2026).** La primera fila de `Mat/rival/hd/combo-passive.png` se sustituyó por cuatro poses de MAT: guardia con la raqueta cruzada, preparación con la raqueta elevada, alcance hacia delante y remate sobre la cabeza. En la segunda fila, el quinto cuadro usa el remate con la boca cerrada; el cuadro 5 anterior pasó al 6 y el antiguo 6 se eliminó. El séptimo conserva el seguimiento bajo. Los cuadros 1 y 8 usan la misma pose de guardia del adjunto, para cerrar el ciclo. Regenerar la tira frontal con `node tools/build-hd.mjs mat-front --clip=combo-passive`.
- **Combo de Precisión de Mai de espaldas.** `Mai/jugador/combo-precision-hold.png` es el cuadro independiente que se muestra al apuntar durante la pausa de Precisión. Al reanudarse, se reproduce la derecha cargada original (`forehand-power`, fuente `mai-golpes-3.png`) desde el cuadro 5, con contacto en el 6. Regenerar la pose con `node tools/build-hd.mjs mai --clip=combo-precision-hold`.
- **Combo de Precisión de Mai de frente.** `Mai/rival/hd/combo-precision-hold.png` muestra a Mai apuntando con el índice izquierdo, con ambos pies en el suelo y la raqueta en la derecha. Durante la pausa lo usan el bot y el rival online. Al reanudarse, sigue la derecha cargada original de frente desde el cuadro 5, con contacto en el 6. Regenerar con `node tools/build-hd.mjs mai-front --clip=combo-precision-hold`.
- **Combo de Agilidad de NXO de espaldas.** El cuadro 5 de `Nxo/jugador/nxo-combo-agilidad.png` lleva un destello azul y blanco sobre la raqueta durante el giro. El cordaje queda uniforme en los ocho cuadros y el aro conserva su color rojo. La textura de juego `nxo-v2/combo-agility.png` usa celdas de 448 × 512, con 32 px de margen a la izquierda respecto de la fuente en ese cuadro.
- **Propuesta de Agilidad de RIN de frente.** `Rin/rival/hd/rin-combo-agilidad.png` es una hoja de 1536 × 1024, en 4 × 2 cuadros. Sigue la secuencia aprobada para NXO: salto en el 2, giro en 3–4, espera en 5, impacto en 6, seguimiento en 7 y guardia en 8. Es una propuesta independiente; la hoja activa `Rin/rival/hd/combo-agility.png` se conserva.
- **Combo de Agilidad de NXO de frente (16-12-2026).** Fuente: `Nxo/rival/hd/nxo-combo-agilidad.png` (1536 × 1024, 4 × 2, ocho cuadros en orden de lectura), copiada como `Nxo/rival/hd/combo-agility.png`. El cuadro 3 usa la pose aprobada de vuelo con una mano hacia el suelo y la raqueta levantada (`frontend/art/propuestas/nxo-combo-agilidad-frame3-celda-propuesta-v2.png`). Es el arte de AGILIDAD del rival; el Helicóptero (`nxo-rival-golpe-helicoptero.png`) no se toca. `node tools/build-hd.mjs nxo-front --clip=combo-agility` genera `nxo-front-v2/combo-agility.webp` y registra el clip en `nxo-front-extra.json` (`scale` 1.09, a mano, para que el cuadro 8 mida como la guardia de `idle`; la herramienta lo conserva). Secuencia en `NxoActor` `COMBO_AGILITY_TIMING.nxof`: salta con el 2, sigue por 3 y 4, se queda quieto en el 5 mientras espera el golpe, el 6 al contactar la pelota, el 7 durante 0,2 s y termina en el 8; el 1 no se usa. La hoja va hacia la izquierda de la pantalla y se refleja hacia la derecha. NXO de espaldas mantiene su secuencia propia (sostiene el 6 con temblor).
- **Guardia de Zac de espaldas (02-12-2026).** `Zac/jugador/zac-movimientos-1.png` toma como referencia la guardia de NXO: Zac sostiene la raqueta con ambas manos delante del torso en los ocho cuadros. `node tools/build-hd.mjs zac --clip=idle --no-old --stand=170` genera `zac-v2/idle.webp` con celdas de 112 × 178 a 8 fps.
- **Combo de Fuerza de Zac.** Se congela en el cuadro 4 durante la pausa, golpea en el 5 y su dibujo avanza hacia la red en el 6 y el 7. En la hoja de espaldas (`Zac/jugador/combo-passive.png`), Zac carga con la palma izquierda en el suelo y la raqueta en la derecha. El cuadro 6 completa el giro con un arco dorado y el 7 muestra la raqueta al lado del hombro izquierdo. La vista de frente usa sus propios cuadros con la misma sincronización. Regenerar la hoja de espaldas con `node tools/build-hd.mjs zac --clip=combo-passive --no-old` para escalar desde la guardia del primer cuadro.
- **Zac rival.** `Zac/rival/hd/combo-passive.png` muestra el mismo impulso de frente. En el cuadro 4, la mano izquierda apoyada se ve a la derecha de la pantalla y la raqueta en la mano derecha se ve a la izquierda. Zac aprieta los dientes en los cuadros 4, 5 y 6. Regenerar con `node tools/build-hd.mjs zac-front --clip=combo-passive --no-old`.
- **Combo de Fuerza de NET.** Las hojas `Net/jugador/combo-passive.png` y `Net/rival/hd/combo-passive.png` siguen la misma secuencia de ocho cuadros a 8 fps. NET apoya la palma izquierda en el cuadro 4, golpea en el 5 y su dibujo avanza en el 6 y el 7. De frente aprieta los dientes en los cuadros 4, 5 y 6. Regenerar con `node tools/build-hd.mjs net --clip=combo-passive --no-old` y `node tools/build-hd.mjs net-front --clip=combo-passive --no-old`.
- **Smash de NXO de espaldas.** En el cuadro 4 de `Nxo/jugador/nxo-golpes-7.png`, NXO arquea el torso y eleva el codo derecho. Sostiene la raqueta detrás de la cabeza con el aro hacia abajo. Tras el impacto del 5, inclina el torso a la izquierda, extiende la pierna derecha hacia atrás y baja la raqueta con una estela corta en el 6. En el 7 aterriza con ambos pies y la raqueta cruzada. La tira `nxo-v2/smash.webp` tiene ocho celdas de 194 × 279 a 14 fps.
- **Derecha cargada de NXO de espaldas.** En el cuadro 4 de `Nxo/jugador/nxo-golpes-3.png`, NXO flexiona las rodillas, lleva la mano izquierda abierta con un alcance ligeramente más corto y levanta la raqueta en diagonal con la derecha. La tira `nxo-v2/forehand-power.webp` tiene ocho celdas de 240 × 255 a 15 fps.
- **Variante del especial de derecha de NXO.** `Nxo/jugador/nxo-golpes-10.png` usa las poses de inicio y cierre de la hoja 3, con el cuadro 8 ajustado de tamaño respecto de los demás. Los cuadros 2 a 5 preparan el golpe con salto, el impacto visual va en el 6 y el 7 muestra la caída. Los cuadros 2 a 7 toman el color del pelo del 1 y el cordaje se dibuja sin la marca circular roja. La tira `nxo-v2/forehand-power-alt.webp` alterna con la original para el especial de derecha del jugador NXO visto de espaldas.
- **Variante del especial de derecha de NXO rival.** `Nxo/rival/hd/nxo-rival-golpes-10.png` adapta la secuencia a la vista frontal. Usa las poses de guardia y cierre de la hoja 3, con boca cerrada y bigote unido a la barba en los cuadros 1 a 4 y 8. NXO aprieta los dientes en los cuadros 5 a 7 y el impacto sigue en el 6. El juego carga `nxo-front-v2/forehand-power-alt.webp` y la alterna con el especial frontal original.
- **Variante del revés cargado de los hombres (14-12-2026).** `Nxo`, `Mat`, `Jun`, `Zac` y `Gus` tienen `jugador/<id>-golpes-11.png` con su propio diseño. El cuadro 5 sigue la pose de NXO de perfil, con la raqueta extendida a la izquierda y la pierna derecha levantada; el 6 sigue su pose de espaldas con la raqueta arriba y el arco blanco. Gus usa `gus-extras-1.png` como referencia de identidad: hombre mayor, corpulento, con barba gris abundante y gorra hacia atrás. `impact: 5` conserva el contacto en el cuadro 6. Regenerar las variantes nuevas con `node tools/build-hd.mjs <id> --clip=backhand-power-alt --no-old` para mantener estable la escala. La variante alterna con el revés cargado original; Samurai conserva la excepción que la desactiva.
- **Variante del revés cargado de las mujeres (14-12-2026).** `Mai`, `Isa`, `Net`, `Flo` y `Rin` tienen `jugador/<id>-golpes-11.png` de ocho cuadros, usando su hoja `extras-1` como referencia de identidad. El cuadro 4 reproduce la preparación lateral de NXO, con la cara de cada personaje visible, ambas manos en la raqueta alta, rodilla delantera flexionada y pierna trasera extendida. Los cuadros 5 y 6 siguen las poses aprobadas de NXO: golpe de perfil con la pierna levantada y continuación de espaldas con la raqueta arriba y el arco blanco. Se conservan vestuario, pelo y color de raqueta de cada personaje. `impact: 5` deja el contacto en el cuadro 6. Regenerar con `node tools/build-hd.mjs <id> --clip=backhand-power-alt --no-old`; las tiras resultantes se registran en `<id>-hits.json` y alternan con el revés cargado original.
- **Variante del revés cargado de NXO rival (15-12-2026).** `Nxo/rival/hd/nxo-rival-golpes-11.png` usa la misma progresión aprobada del jugador, adaptada a la vista frontal: guardia, carga, impacto de revés, seguimiento con arco blanco y recuperación, en ocho cuadros. La tira `nxo-front-v2/backhand-power-alt.webp` queda registrada en `nxo-front-hits.json`, con `impact: 5`, y se usa SIEMPRE (sin alternar) en el rival de frente cuando carga fuerte o usa un ESPECIAL con la pelota a la derecha de la pantalla (acing > 0; antes ahí iba la derecha en espejo). Secuencia (BACK_ALT, objects/NxoActor.ts): cuadros 1-3 normales, el 4 quieto lo que dure la carga (o la pausa del ESPECIAL: specialCineWindup), 5 y 6, el 6 (contacto) se queda 0,5 s, y 7 y 8 normales hasta volver al estado habitual. No vale para golpes normales, derechas, remate, volea, ULTI, combo ni el peloteo de la BOLA DE ENERGÍA; SAMURAI (
- **Revés cargado de NXO rival, hoja nueva (16-12-2026, usuario).** `Nxo/rival/hd/nxo-rival-golpes-11.png` (antes también copiada como `backhand-power-alt.png`, que ya no existe; ver la nota siguiente) se reemplazó por la hoja nueva del usuario (1448 × 1086, 4 × 2, croma verde): guardia, agachado con la raqueta al frente, carga, giro de espaldas, impacto, seguimiento arriba, brazo libre abierto y guardia. `node tools/build-hd.mjs nxo-front --clip=backhand-power-alt --no-old --stand=150` regeneró la tira (8 cuadros, 15 fps, celda 150 × 179, `impact: 5`).
- **Carpeta de NXO rival limpia (17-12-2026, usuario).** Se borraron de `Nxo/rival/hd/` las copias `backhand-power-alt.png` (byte a byte igual a `nxo-rival-golpes-11.png`), `combo-agility.png` (misma hoja que `nxo-combo-agilidad.png`, con pequeñas diferencias de color) y `walk-short.png` / `walk-short-pendiente-5poses.png` (`walk-short` lee `nxo-rival-movimientos-11.png`). `build-hd` lee `<pack>-golpes-11` para `backhand-power-alt` en TODOS los personajes (jugador: `<id>-golpes-11.png`; rival: `<id>-rival-golpes-11.png`; `golpes-11` = el 11.º de la hoja 2 tras `serve-toss` y `forehand-power-alt`) y `nxo-combo-agilidad` para `combo-agility` de NXO rival; si falta, cae a `<clip>.png`. (17-12-2026, usuario) Los 20 `backhand-power-alt.png` (10 personajes × jugador y rival) se renombraron así, sin cambiar su contenido: ya no existen con el nombre viejo. Respaldo en `frontend/_temp/respaldo_oficial/Nxo/2026-12-17-limpieza-rival/`. Las tiras de `public/assets/characters/` no se tocaron. Lo que dicen más arriba sobre `combo-agility.png` y `backhand-power-alt.png` de NXO rival quedó reemplazado por esta nota.
oBackhandAlt) conserva su excepción.
- **Mano del cuadro 5 (14-12-2026).** `Rin` es la referencia para el golpe de revés con la raqueta en la mano derecha y la izquierda libre hacia atrás. Se corrigieron los brazos y el agarre de `Flo`, `Isa` y `Zac` en sus hojas `<id>-golpes-11.png` / `<id>-rival-golpes-11.png` y se regeneraron sus tiras.
- **Pendiente tras terminar NXO.** Aplicar al resto del elenco la corrección del remate potenciado, usando `nxo-golpes-8.png` para la vista de espaldas y `nxo-rival-golpes-8.png` para la frontal.
- **Smash normal del resto del elenco de espaldas.** Las hojas `<id>-golpes-7.png` de Gus, Jun, Zac, Mat, Mai, Isa, Net, Rin y Flo siguen `nxo-golpes-7`. El cuadro 4 carga con el aro hacia abajo, el 5 muestra el impacto, el 6 baja la raqueta con la pierna derecha extendida y el 7 aterriza sobre ambos pies. Las tiras `smash.webp` conservan ocho cuadros a 14 fps.
- **Smash potenciado de NXO de espaldas.** En `Nxo/jugador/nxo-golpes-8.png`, el cuadro 6 muestra el final del golpe con los dos pies aún en el aire y la raqueta cruzada hacia abajo. En el 7 NXO apoya el pie izquierdo y eleva la otra pierna. El impacto sigue en el 5. La tira `nxo-v2/smash-power.webp` tiene ocho celdas de 196 × 285 a 14 fps.
- **Smash potenciado de Mat de espaldas.** `Mat/jugador/mat-golpes-8.png` sigue la secuencia de NXO. En el cuadro 6 baja la raqueta con los dos pies en el aire y en el 7 aterriza sobre el izquierdo con la pierna derecha levantada. La tira `mat-v2/smash-power.webp` tiene ocho celdas de 196 × 250 a 14 fps.
- **Smash potenciado del resto del elenco de espaldas.** Gus, Jun, Zac, Mai, Isa, Net, Rin y Flo siguen la secuencia de `nxo-golpes-8`. El destello y el impacto coinciden en el cuadro 5 (`impact: 4`), la raqueta baja cruzada en el 6 y el personaje apoya el pie izquierdo con la pierna derecha levantada en el 7. Las tiras `smash-power.webp` conservan ocho cuadros a 14 fps. Jun usa celdas de 242 × 305 y una escala de 0,88 para mantener el tamaño en guardia.
- **Rival de frente en alta (14-11-2026, Claude: NXO rival; Kiro: Mai):** `node tools/build-hd.mjs nxo-front` (y `--ulti`). Imágenes
  en `personajes/Nxo/rival/hd/` con prefijo `nxo-rival-` (`nxo-rival-movimientos-1`, `nxo-rival-golpes-1`, `nxo-rival-ulti-1`…),
  misma numeración que el de espaldas. Alto final por defecto 150 (el rival se ve más chico al fondo). Raqueta en su mano derecha
  = a la IZQUIERDA de la imagen.
  - (19-11-2026, usuario) `nxo-rival-golpes-1` (derecha) rehecha: cara SERIA y dientes apretados al pegar (cuadros 4-7), cuadro 4 = máximo
    de la preparación con la raqueta a la izquierda de la imagen (como espejo del revés `golpes-2`). El cuadro 8 se pegó de otra imagen
    (escalado ×1,9: algo menos nítido). Anterior en `_temp/respaldo_oficial/Nxo/nxo-rival-golpes-1-antes-19-11-2026.png`.
  - `nxo-rival-golpes-8` (SMASH potenciado) muestra a NXO de frente al golpear, con los dientes apretados. Tras el impacto, en los cuadros
    6 y 7 la raqueta cruza a la derecha de la imagen. La hoja anterior al 19-11-2026 está en
    `_temp/respaldo_oficial/Nxo/nxo-rival-golpes-8-antes-19-11-2026.png`.
  - En el cuadro 7 actualizado, NXO aterriza sobre un solo pie y levanta el otro hacia atrás, con la raqueta cruzada abajo.
    La tira `nxo-front-v2/smash-power.webp` conserva sus celdas de 152 × 211, el impacto en el cuadro 5 y los 14 fps.
  - En el cuadro 2, NXO empieza a girar y a flexionar las rodillas mientras levanta la raqueta. En el 3, completa la carga de perfil con
    ambos pies apoyados y la mano libre arriba. En el 4, despega con el torso arqueado y la raqueta detrás del hombro.
  - Los cuadros 1 y 8 usan la misma guardia, con la raqueta delante del torso y los pies a la misma altura en la tira del juego.
    El cuadro 1 sirve de referencia para el pelo, la mirada y las proporciones en los cuadros 2 y 3, y para el tono negro
    de la chaqueta y el short del cuadro 4. Los cuadros 2 y 3 apoyan los pies al nivel de la guardia y el 4 conserva la altura del despegue.
- **⛔ FILAS QUE NO SE HACEN (no se piden a ChatGPT ni se dibujan; decisión del usuario 14-11-2026):**

  | Hoja | Fila | Animación | Motivo |
  |---|---|---|---|
  | 1 | 6 | `run-left` | no se reproduce (se voltea `run`); solo es marca del getter `v2` |
  | 3 | 8 | `wait` | sin uso |
  | 4 | 6 | `dropshot` | sin uso (el DROP SHOT 0 usa el golpe normal) |
  | 4 | 7 | `intro` | sin uso |
  | 4 | 8 | `greet` | sin uso |
  | 4 | 1 | `serve-bounce` | descartado en HD (14-11-2026): NXO espera el saque en reposo (`bounce: null`) |

- **NO crear sprites que no se usen.** Solo se generan en HD las animaciones que el juego reproduce. Hoy **no se piden**:
  `wait`, `dropshot`, `intro`, `greet` (ningún código las reproduce) y `run-left` (no se reproduce: solo sirve de marca
  en el getter `v2` de `NxoActor.ts`, que mira si existe). `build-hd` las deja con su tira actual. Antes de pedir una animación
  nueva o usar una de estas, conectarla en el código en el mismo cambio y actualizar esta lista.

## 0. Reglas para las IA (resumen; el detalle está en las secciones siguientes)

**Carga por personaje (25-11-2026, usuario).** Las tiras ya NO se cargan todas al arrancar (eran ~250 MB de memoria gráfica y
crecían con cada personaje). `NxoActor.queueNxoSpriteLoads(load, ids)` encola solo las hojas pedidas (`sheetsOf([[skin, vista]])`) y
`releaseCharacterSprites(scene, keep)` libera las demás. Arranque, menú y PERSONALIZAR: tu personaje de espaldas y de frente.
Búsqueda y partido: además el rival de frente (y en el 2v2 tu compañero de espaldas). El menú libera al volver (nunca con un partido
abierto). Un pack nuevo en `PACKS` entra solo en este sistema (`sheetEntries`); si una pantalla nueva dibuja a otro personaje, tiene
que pedir su hoja en su `preload` y llamar a `registerNxoAnims` en su `create`.

1. **Fuente única.** Los sprites de un personaje salen SIEMPRE de sus hojas en `frontend/public/personajes/<Personaje>/`
   (el rival, en `rival/`). Una imagen nueva (de Descargas, de un chat…) se deja primero ahí, con el nombre exacto que
   lee la herramienta. Nunca se copia directo a `assets/characters/`.
2. **Flujo.** Hoja fuente (`personajes/`) → herramienta (`tools/build-moves.mjs`, `build-ulti.mjs`) → tiras en
   `frontend/public/assets/characters/<pack>/` y JSON en `frontend/src/characters/`. El juego solo carga las tiras.
   Tiras y JSON son generados: no se editan a mano, se regeneran desde la hoja.
3. **Contrato antes de instalar.** Comparar la hoja con las secciones 4 y 5 (rejilla 8 × 8, fondo liso, raqueta en la
   mano derecha, sin pelota, frame 1 de pie, filas en su orden). Avisar al usuario de lo que no cumpla. Una hoja que no
   sigue el contrato no se instala sin preguntar.
4. **Tiras en WebP** (decidido el 12-11-2026). Todas las tiras de `assets/characters/` van en `.webp` con transparencia (pesan unas 4 veces menos en el APK).
   `build-moves.mjs` y `build-ulti.mjs` escriben cada tira en PNG, la convierten con `tools/convert-image.mjs` (calidad 0,92), borran el PNG
   y dejan los JSON apuntando a `.webp`. Revisar de cerca los bordes; si queda un halo, subir la calidad. La conversión abre Chrome
   headless por tira: el corte tarda un par de minutos. Todas las herramientas guardan con el mismo helper, `tools/image-out.mjs` (`saveWebp`):
5. **Tamaño del frame.** WebP no baja la memoria del teléfono: cada frame ocupa ancho × alto × 4 bytes en la GPU,
   sea PNG o WebP. La celda tiene que ser la justa para lo que dibuja, sin aire de más. La del rival NXO bajó de
   250 × 206 a 178 × 136 con las hojas 1-3 del 12-11-2026.
6. **Al terminar.** Mover la hoja anterior a `_temp/respaldo_oficial/<Personaje>/`, regenerar, leer el log, mirar las tiras, correr
   `npx tsc --noEmit` y `npm run build`, comprobar que los demás packs no cambian y actualizar este documento.
   Las propuestas y visores de prueba van en `frontend/_tmp/` (ignorado por Git); en `frontend/public/` quedan solo las fuentes y tiras activas que se incluyen en la app.
7. **Solo dos herramientas y un registro.** `build-moves.mjs <id|all>` (movimientos) y `build-ulti.mjs <id|all>` (ULTI) sirven
   para cualquier personaje; lo que cambia de uno a otro vive en `tools/characters.mjs`. No se crea una herramienta por
   personaje ni se meten excepciones en las herramientas.
8. **Contrato único.** Todos los personajes y vistas traen las mismas hojas y filas; solo cambia el diseño. Si una hoja no
   lo cumple, se redibuja (queda en la §8) y no se añade una excepción al registro. Las de hoy (`MAI_LEGACY_MOVES`) son
   temporales.
9. **Personaje nuevo, en orden.** a) Hojas en `personajes/<Personaje>/` con los nombres `pj-<id>-1..4.png` y
   `pj-<id>-ulti.png`; b) comparar con el contrato (regla 3); c) entrada nueva en `tools/characters.mjs`; d) correr los dos
   builds y revisar log y tiras; e) conectar el pack en el juego, a mano (hoy no se deduce solo): en `src/objects/NxoActor.ts`, importar sus JSON (`<id>-hits/move/special/extra/inferno`) y añadir su entrada en `PACKS`
   (`bounce: null` si no trae bote del saque; si lo trae, medir su propio `BOUNCE`); en `src/characters/sheets.ts`, importar `<id>-sprites.json` y añadirlo a `SheetId` y `SHEETS`;
   en `src/characters/catalog.ts`, la entrada del personaje; y, si la tarjeta del resultado usa poses fijas (`MatchEndScene.ts` `MAI_END`), revisarlas. El nombre del rival se deduce solo: `<id>` → `<id>-front`;
   f) mirada y retrato vienen del arte; g) `tsc`, `npm run build`, probar en partido y actualizar este documento.
10. **En el juego.** No poner preFX/postFX en los sprites del personaje: están dentro de un Container y en el APK se rompe
   el dibujo. El estilo de color usa su propio pipeline de dibujo (`fx/CharColorFx.ts`).

11. **Efectos del juego** (impactos, polvo, rebote, aterrizaje, carga, aturdir…) no son hojas de personaje: van por **hoja chica** en
   `public/assets/fx/` o por **código**, según la §9. La fuente PNG va en `frontend/art/` (nunca en `public/`: llegaría al APK) y la
   hoja se convierte a WebP. Regla de memoria: la celda de cada cuadro, lo más justa posible.

## 1. Dónde están las imágenes

Las imágenes con las que trabajamos los sprites están **siempre** en `frontend/public/personajes/<Personaje>/`:
una carpeta por personaje, y la vista de frente (rival) en su subcarpeta `rival/`.

```
frontend/public/personajes/
├── Nxo/
│   ├── pj-nxo.png                      arte del retrato sobre fondo NEGRO liso (fuente; 21-11-2026, 2.ª versión)
│   ├── pj-nxo.webp                     retrato sin el fondo: menú, PERSONAJE y VS  (la carga el juego)
│   ├── pj-nxo-mirada.webp              franja de los ojos del INFERNO              (la carga el juego)
│   ├── jugador/                        imágenes HD de espaldas (una por animación; nxo-movimientos-N, nxo-golpes-N, nxo-ulti-N…)
│   ├── emojis/                         nxo-risa, nxo-pensando, nxo-enojado         (fuentes: el juego usa assets/emotes/)
│   └── rival/                          pj-nxo-rival-1..4.png / -ulti.png (hojas antiguas de frente) y hd/ (las de ahora)
├── Mai/
│   ├── pj-mai.png                      arte del retrato sobre verde croma (fuente; 21-11-2026)
│   ├── pj-mai-mirada.webp              franja de los ojos del INFERNO              (la carga el juego)
│   ├── jugador/  emotes/               HD de espaldas y fuentes de sus emotes
│   └── rival/                          pj-mai-rival-1..4.png / -ulti.png (antiguas) y hd/ (las de ahora)
├── Jun/
│   ├── pj-jun.png                      fuente del retrato del Pase de Batalla
│   ├── jugador/                        32 hojas HD de espaldas
│   └── rival/hd/                       32 hojas HD de frente
├── Isa/
│   ├── pj-isa.png                      diseño oficial del personaje
│   ├── jugador/                        32 fuentes HD de espaldas (isa-*.png)
│   └── rival/hd/                       32 fuentes HD de frente (isa-rival-*.png)
├── Mat/
│   ├── pj-mat.png                      diseño oficial del personaje
│   ├── jugador/                       fuentes HD mat-movimientos-1..10, mat-golpes-1..9, mat-reacciones-1..5, mat-extras-1..3 y mat-ulti-1..6
│   └── rival/hd/                      fuentes HD mat-rival-: movimientos 1–10, golpes 1–8, reacciones 1–5, extras 1–3 y ULTI 1–6
└── Net/
    ├── pj-net.png                      diseño oficial del personaje sobre verde croma
    ├── jugador/                       29 hojas fuente HD de espaldas (net-*.png)
    └── rival/hd/                       32 hojas fuente HD de frente (net-rival-*.png)
```

**Net.** `Net/pj-net.png` define el pelo castaño ondulado, el buzo morado con franjas blancas y la raqueta fucsia con cordaje blanco. El retrato del selector está en `assets/characters/net_portrait.webp` (`characters/passPortrait.ts`, `NET_PORTRAIT`).

**Net Jugador.** `Net/jugador/` contiene 10 movimientos, ocho golpes, cinco reacciones, tres extras y seis clips de la ULTI. Las hojas horizontales son de 1536 × 1024 con ocho cuadros en 4 × 2. `net-ulti-2` a `-5` son verticales de 1024 × 1536 con nueve cuadros en 3 × 3. Ambos saques tienen el destello de contacto en el cuadro 5. La ULTI se prepara hasta el cuadro 4 y el destello de impacto aparece en el 6. Al recibirla, NET suelta la raqueta en el cuadro 3. En `net-ulti-6` (recogida), la raqueta entra en la mano en el cuadro 4.

`net-movimientos-1` mantiene ambos pies apoyados durante la guardia. (11-12-2026) Se rehízo con `nxo-movimientos-1` como referencia de ritmo, escala y cambio sutil de peso. (12-12-2026) La guardia se ajustó para sostener la raqueta con ambas manos en todos los cuadros, siguiendo a Nxo; conserva el diseño de Net, el cordaje fucsia y los pies apoyados. Generar con `node tools/build-hd.mjs net --clip=idle --no-old --stand=190`. `net-movimientos-8` (arranque) y `net-extras-1` (entrada) alternan la pierna de apoyo entre las dos filas. NET y Zac usan sus hojas de caminata con la raqueta en la mano derecha en ambas vistas, incluso cuando se desplazan hacia la izquierda.

Para `net-ulti-4` (reposo sin raqueta), `net-ulti-5` (carrera sin raqueta) y `net-ulti-6` (recogida) se usó ImageGen con la guardia de NET de espaldas como referencia de diseño y las tres hojas de Isa Jugador para la secuencia de poses. Se pidió cámara trasera fija, buzo magenta con franjas blancas, zapatos morados y blancos, pelo castaño ondulado, croma verde y cada silueta dentro de su celda. La recogida conserva las manos vacías en los cuadros 1–3 y la raqueta fucsia en la mano derecha del cuadro 4 al 8.

`node tools/build-hd.mjs net` genera las 26 tiras de cancha y `node tools/build-hd.mjs net --ulti` las seis de la ULTI. Se puede equipar desde **Personalizar → Cambiar personaje** si NET está en propiedad. Las compras anteriores de `skin:net` valen para equiparla.

**Net Rival.** `Net/rival/hd/` contiene las 32 hojas fuente con prefijo `net-rival-`: 10 movimientos, ocho golpes, cinco reacciones, tres extras y seis clips de la ULTI. Las horizontales miden 1536 × 1024 con ocho cuadros en 4 × 2. `net-rival-ulti-2` a `-6` miden 1024 × 1536 con nueve cuadros en 3 × 3. Para generarlas se usó el reposo frontal de Net como referencia de diseño y la hoja correspondiente de Isa Rival como referencia cuadro a cuadro de cámara, poses, dirección, expresión y efectos. Mantener fondo verde croma, cordaje blanco y la silueta completa dentro de cada celda. Las estiradas incluyen la levantada en los cuadros 6–8. El destello del saque normal está en el cuadro 6 y el del saque con efecto en el 5. La ULTI espera sin efectos en el cuadro 5 y el destello principal está en el 7. En la recogida, la raqueta aparece en el suelo desde el cuadro 3 y está en la mano en el 5.

`node tools/build-hd.mjs net-front` genera las 26 tiras de cancha y `node tools/build-hd.mjs net-front --ulti` las seis de la ULTI. NET lanza la pelota desde la mano libre, a la derecha de la pantalla en ambos saques. Los centros del cordaje son `normal {dx: -3, z: 152}` en el cuadro 6 y `spin {dx: 15, z: 154}` en el cuadro 5. Al recibir la ULTI, la raqueta sale en el cuadro 3 de la reacción y en la recogida se retira la raqueta externa desde el cuadro 3, cuando ya aparece dibujada en el suelo. NET entra como rival en 1v1 fuera del tutorial y en 2v2 contra bots.

**Zac Rival.** `Zac/rival/hd/` contiene las diez hojas `zac-rival-movimientos-1..10.png` y las ocho hojas `zac-rival-golpes-1..8.png`. Se generaron con ImageGen usando primero `Zac/pj-zac.png` y luego la guardia aprobada para el diseño de Zac. Las hojas de Jun Rival guiaron el encuadre y los cambios de pose. Todas usan croma verde y ocho cuadros en 4 × 2 a 1536 × 1024. La raqueta amarilla con cordaje blanco va en la mano derecha, a la izquierda de la pantalla en la guardia. Las estiradas terminan de pie en el cuadro 8.

En los golpes de Zac, el destello está en el cuadro 6 para la derecha, el revés, sus versiones potentes y el saque con efecto. Está en el cuadro 5 para el saque normal y ambos remates. Los golpes potentes dejan limpio el cuadro 4 de carga, y el saque con efecto y ambos remates dejan limpio el cuadro 3 de preparación.

El cuadro 1 de `zac-rival-movimientos-1` fija la guardia a dos manos, con el aro de la raqueta a la derecha de la pantalla. Se usa en los cuadros 1 y 8 de `golpes-1`, `-2`, `-3` y `-7`, y en el cuadro 1 de `golpes-4`, `-5`, `-6` y `-10`. Abre las cinco reacciones y las hojas `ulti-1` y `ulti-2`. También cierra las reacciones `-1`, `-2`, `-3` y `-5`. En `ulti-6`, los cuadros 7 y 8 reproducen la transición de la recogida de NXO y el cuadro 9 vuelve a la guardia de Zac. En las tiras del juego, la guardia de `idle.webp` se alinea con el ancla de cada animación y se adapta a la escala de la ULTI.

Las cinco hojas `zac-rival-reacciones-1..5.png` cubren aturdimiento, punto ganado, punto perdido, incredulidad y celebración de rodillas. Las tres hojas `zac-rival-extras-1..3.png` cubren caminata de entrada, pelotazo de la ULTI y volea. Se generaron con ImageGen usando la guardia de Zac y las poses de Jun Rival. Las ocho hojas conservan el formato 4 × 2 con croma verde. El pelotazo destella en el cuadro 2 y Zac queda sin raqueta desde el 3, para que el juego dibuje la que sale volando. En la volea, el destello aparece en el cuadro 4 y los tres cuadros de preparación quedan limpios.

Las seis hojas `zac-rival-ulti-1..6.png` completan las fuentes frontales. Se generaron con ImageGen a partir de la guardia de Zac y las poses de Jun Rival. La primera es horizontal de 1536 × 1024 con ocho cuadros en 4 × 2. Las otras cinco son verticales de 1024 × 1536 con nueve cuadros en 3 × 3. El golpe de la ULTI deja limpio el cuadro 3 de espera, enciende la estela en el 4 y destella en el 6. El pelotazo destella en el cuadro 2 y Zac queda sin raqueta desde el 3. El aturdimiento, el reposo y la carrera se dibujan sin raqueta. En la recogida aparece en el suelo en el cuadro 3 y Zac la agarra en el 4.

`node tools/build-hd.mjs zac-front` genera las 26 tiras de cancha y `node tools/build-hd.mjs zac-front --ulti` las seis de la ULTI. Zac entra en la rotación de rivales, incluida la de hombres en los niveles impares del tutorial. Su raqueta suelta es amarilla y sale en el cuadro 3 del pelotazo (`racketFree: 2`). En el cuadro 3 de la recogida (`pickupGrab: 2`) el juego quita inmediatamente la raqueta del suelo, justo cuando el sprite empieza a dibujarla.

**Zac Jugador.** Las diez hojas `Zac/jugador/zac-movimientos-1..10.png` cubren guardia, carrera, frenada, victoria, giro con frenada, dash, derrota, caminata y ambas estiradas. Todas tienen ocho cuadros en 4 × 2 a 1536 × 1024, con croma verde. ImageGen tomó el diseño de Zac Rival y las poses de Jun Jugador. La guardia muestra los rizos cobrizos, el nudo de la cinta a la derecha de la pantalla y la raqueta amarilla con cordaje blanco en la mano derecha. Esa guardia fija el diseño para el resto de las hojas de espaldas. La estirada izquierda cruza la raqueta por delante del cuerpo, de revés. Las dos estiradas recuperan la guardia en el cuadro 8.

Las ocho hojas `zac-golpes-1..8.png` se hicieron con ImageGen a partir de la guardia de Zac Jugador y las poses de Jun Jugador. Mantienen los ocho cuadros en 4 × 2 y el croma verde. El destello cae en el cuadro 6 en derecha, revés, sus versiones potentes y el remate potente, y en el 5 en ambos saques y el remate normal. El cuadro 4 de carga de los golpes potentes y el cuadro 3 de preparación de los saques y remates quedan sin destello. El saque con efecto usa una estela azul durante el golpe y el juego dibuja la pelota de ambos saques.

Las cinco hojas `zac-reacciones-1..5.png` cubren aturdimiento con raqueta, punto ganado, punto perdido, incredulidad y celebración de rodillas. Las tres hojas `zac-extras-1..3.png` cubren caminata de entrada, pelotazo de la ULTI y volea. Se hicieron con ImageGen usando la guardia de Zac Jugador y las poses de Jun Jugador, a 1536 × 1024 con ocho cuadros en 4 × 2 y croma verde. El pelotazo destella en el cuadro 2 con la raqueta todavía en la mano. Desde el cuadro 3 Zac queda desarmado para que el juego dibuje la raqueta suelta. La volea destella en el cuadro 5, tras cuatro cuadros de preparación y avance del brazo sin efectos.

Las seis hojas `zac-ulti-1..6.png` completan las fuentes de espaldas. Se hicieron con ImageGen usando la guardia de Zac Jugador y las poses de Jun Jugador. El golpe y la recogida llevan ocho cuadros en 4 × 2 a 1536 × 1024. Las otras cuatro hojas llevan nueve cuadros en 3 × 3 a 1024 × 1536. El golpe espera en el cuadro 4, se prepara en el 5 y destella en el 6 (`hold: 3`, `preStrike: 4`, `strikeFrom: 4`, `impact: 5`). Al recibir la ULTI, el pelotazo destella en el cuadro 2 y la raqueta sale desde el 3 (`racketFree: 2`). El aturdimiento, la guardia y la carrera se dibujan sin raqueta. En la recogida, el sprite muestra la raqueta en el suelo en el cuadro 4 y Zac la levanta en el 5. Al integrar, quitar la raqueta del suelo en el cuadro 4 (`pickupGrab: 3`) para evitar que se vea doble.

`node tools/build-hd.mjs zac` genera las 26 tiras de cancha y `node tools/build-hd.mjs zac --ulti` las seis de la ULTI. Zac se puede elegir al crear el perfil y equipar desde CAMBIAR PERSONAJE cuando se tiene en propiedad. Los dos saques usan el cuadro 5 de contacto. El cordaje se midió en `normal {dx: 24, z: 148}` y `spin {dx: 25, z: 153}`. El cambio de raqueta en la recogida está configurado en el cuadro 4.

**Flo Jugador (29-11-2026).** Las fuentes en `Flo/jugador/` cubren diez movimientos, ocho golpes, cinco reacciones, tres extras y seis clips de la ULTI. ImageGen usó `Flo/pj-flo.png` y la guardia de espaldas como referencias de diseño. Las hojas de Isa Jugador guiaron la cámara, las poses y el ritmo cuadro a cuadro. El prompt común pidió conservar el pelo corto naranja, la camiseta crema con franjas verde azulado, los shorts desgastados, los calcetines distintos y la raqueta verde azulada con cordaje blanco en la mano derecha. Las hojas usan croma `#00FF00`, ocho cuadros en 4 × 2 en formato horizontal y nueve en 3 × 3 en formato vertical.

`node tools/build-hd.mjs flo` genera las 26 tiras de cancha y `node tools/build-hd.mjs flo --ulti` las seis de la ULTI. Los saques hacen contacto en el cuadro 5. El cordaje se midió en `normal {dx: 26, z: 158}` y `spin {dx: 28, z: 160}`. Flo se puede elegir al crear el perfil y equipar desde **Personalizar → Cambiar personaje** al tener `skin:flo`. Usa la pasiva Resistencia.

**Flo Rival (30-11-2026).** Las 32 hojas fuente están en `Flo/rival/hd/`. `node tools/build-hd.mjs flo-front` genera las 26 tiras de cancha y `node tools/build-hd.mjs flo-front --ulti` las seis de la ULTI. La derecha normal hace contacto en el cuadro 7 y el revés en el 6. El saque normal contacta en el 6 con `normal {dx: -4, z: 148}` y el saque con efecto en el 5 con `spin {dx: 13, z: 148}`. La ULTI hace contacto en el cuadro 7. Al recibirla, la raqueta sale en el cuadro 3 y la raqueta externa se retira en el cuadro 3 de la recogida, cuando aparece en el suelo en la hoja. Flo participa en la rotación de rivales de 1v1, tutorial y 2v2.

La hoja `flo-rival-ulti-1.png` sigue las ocho poses de `mai-rival-ulti-1.png`. El cuadro 4 muestra la preparación baja con la raqueta sobre la cabeza, el 5 enciende el aura y el 7 muestra el destello de contacto. La demo de Zona usa el cuadro 4 y toma el ojo izquierdo de la pantalla como punto de salida del rayo.

**Isa (25-11-2026).** Hay 32 hojas fuente por vista, en `Isa/jugador/` y `Isa/rival/hd/`, con croma verde `#00FF00`. Cada vista incluye 10 movimientos, ocho golpes, cinco reacciones, tres extras y seis clips de la ULTI. Se usó a Mai como referencia de poses, expresiones y efectos. Para `isa-rival-movimientos-8.png` (caminata) se usó a NXO rival. La raqueta fucsia conserva el cordaje blanco. Las hojas horizontales miden 1536 × 1024 y tienen ocho cuadros. Las verticales de la ULTI miden 1024 × 1536 y tienen nueve cuadros (Jugador 2–5, Rival 2–6).

`node tools/build-hd.mjs isa` y `node tools/build-hd.mjs isa-front` generan 26 tiras de cancha cada uno. Con `--ulti` se generan las seis tiras adicionales por vista. Isa se equipa desde CAMBIAR PERSONAJE cuando está desbloqueada y es el rival automático de Mat. En ambas vistas la raqueta suelta es fucsia y sale a los 143 ms, cuando empieza el cuadro 3 de la reacción al impacto. La recogida frontal retira la raqueta del suelo desde el cuadro 3 (`pickupGrab: 2`) porque ya se ve en la hoja. En la vista de espaldas se retira en el cuadro 4 (`pickupGrab: 3`). Se calibró el centro del cordaje del saque frontal normal en el cuadro 6 `{dx: -5, z: 149}`, y en el cuadro 5 para el frontal con efecto `{dx: 14, z: 155}` y ambos saques de espaldas (`normal {dx: 28, z: 161}`, `spin {dx: 27, z: 167}`).

**Jun Jugador (25-11-2026).** Las 32 hojas fuente en `Jun/jugador/` cubren 10 movimientos, ocho golpes, cinco reacciones, tres extras y seis clips de la ULTI. Las hojas horizontales tienen ocho cuadros en 4 × 2 y las verticales (`jun-ulti-2` a `jun-ulti-5`) tienen nueve en 3 × 3. Todas usan croma verde. El retrato `Jun/pj-jun.png` define la ropa naranja y blanca, la coronilla calva y la raqueta naranja con cordaje blanco. Para el reposo se tomó la postura y el encuadre de Mat. Para las demás hojas se pidió conservar el Jun de ese reposo y seguir las poses y efectos de la animación correspondiente de Isa. En `jun-ulti-2`, Jun queda desarmado tras el segundo cuadro. En `jun-ulti-6`, la raqueta vuelve a su mano en el cuarto.

**Jun Rival (25-11-2026).** Las 32 hojas fuente de frente están en `Jun/rival/hd/`, con prefijo `jun-rival-`. El retrato de Jun define su cara y el uniforme naranja y blanco. El reposo fija la raqueta naranja en la mano derecha, a la izquierda de la pantalla. Las otras hojas siguen las poses, los efectos y las expresiones de NXO Rival. Hay ocho cuadros por hoja horizontal y nueve por hoja vertical (`jun-rival-ulti-2` a `jun-rival-ulti-6`). En el pelotazo la raqueta sale de la mano en el cuadro 2 y desaparece desde el 3. En la recogida se dibuja en el suelo en el cuadro 3 y Jun la agarra en el 4. Para la integración, retirar la raqueta independiente al entrar en el cuadro 3 de la recogida.
- (27-11-2026, usuario) `jun-rival-extras-1` (caminata de entrada, `walk-intro`) rehecha: ocho pasos de frente, raqueta naranja colgando en la mano derecha (izquierda de la imagen), croma verde, 4 × 2. Anterior en `_temp/respaldo_oficial/Jun/jun-rival-extras-1-antes-27-11-2026.png`. Regenerado con `node tools/build-hd.mjs jun-front`: `walk-intro` queda en 848 × 159 (8 cuadros); como la escala es común al pack, el resto de las celdas de `jun-front` cambió 1-2 px. `serveRacket` de Jun rival no se volvió a medir (el cambio de escala es de ~1 %).

- (09-12-2026) El cuadro 1 de `jun-rival-movimientos-1` se reutiliza en los cuadros 1 y 8 de `jun-rival-golpes-1` a `-3` y en el cuadro 1 de `jun-rival-golpes-4` a `-7`. Las siete tiras se regeneraron por separado con `node tools/build-hd.mjs jun-front --clip=<clip>`.
- (09-12-2026) La misma guardia abre `jun-rival-reacciones-1` a `-5` y `jun-rival-ulti-1` y `-2`. También cierra las reacciones `-2`, `-3` y `-5`. El primer cuadro de `ulti-hit.webp` se tomó de `idle.webp`, alineando sus anclas, para mantener la raqueta suelta y la estela en el cuadro 2. En `jun-rival-ulti-6`, los cuadros 7 a 9 siguen la vuelta a la guardia de NXO rival con la raqueta naranja de Jun. Regenerar `pickup` con `node tools/build-hd.mjs jun-front --ulti --clip=pickup`.

Los packs `jun` y `jun-front` se generan con `node tools/build-hd.mjs`, 26 tiras de cancha y seis más con `--ulti` para cada vista. El cordaje del saque de espaldas se midió en el cuadro 5 para ambas variantes (`normal {dx: 25, z: 168}`, `spin {dx: 27, z: 171}`). De frente se midió el normal en el cuadro 5 (`{dx: 9, z: 163}`) y el saque con efecto en el cuadro 6 (`{dx: -4, z: 161}`). El cálculo del saque con efecto suma la altura de salto del cuadro de impacto. En la ULTI frontal la espera se congela en el cuadro 3. El cuadro 4 de `jun-rival-ulti-1.png` muestra la pose con la raqueta arriba sin aura. La estela del golpe aparece en el cuadro 5 y el destello de contacto en el 6.

**Mat Jugador (25-11-2026).** Hay 33 hojas fuente de 1536 × 1024, con 8 cuadros en 4 × 2. Se tomó la hoja correspondiente de NXO como referencia de cada animación. La ULTI completa incluye `inferno-swing`, `ulti-hit`, `ulti-stun`, `idle-nr`, `run-nr` y `pickup`, en ese orden. En `ulti-hit` la raqueta se suelta en el cuadro 2 y desaparece de la hoja desde el 3. En `pickup` aparece en la mano de Mat en el cuadro 4. Las hojas de Mat usan croma magenta `#FF00FF` para conservar el verde de la ropa y la raqueta. Se conservan las primeras versiones generadas.

`node tools/build-hd.mjs mat` recorta las 27 tiras de cancha y `node tools/build-hd.mjs mat --ulti` recorta las seis de la ULTI. El registro activa el croma magenta. El recorte por componentes separa el polvo y los arcos que cruzan casillas. En los casos donde dos efectos se tocan, el corte coincide con el límite de la casilla. Si Chrome no puede convertir a WebP, `GAMENXO_IMAGE_PYTHON` permite usar un ejecutable de Python con Pillow y soporte WebP.

Mat se equipa desde CAMBIAR PERSONAJE y usa las tiras en la vista Jugador. La raqueta suelta de Mat tiene el aro verde. Se midieron los saques sobre el centro del cordaje del quinto cuadro, con coordenadas locales `normal {dx: 21, z: 157}` y `spin {dx: -5, z: 160}`. El destello de Inferno Drive coincide con el sexto cuadro (`impact: 5`).

**Mat Rival (25-11-2026).** Las 32 hojas fuente en `Mat/rival/hd/` siguen la numeración de NXO rival. Cada archivo mide 1536 × 1024, con ocho cuadros en 4 × 2 y croma magenta. Se usó cada hoja frontal de NXO como referencia de poses, expresiones y efectos. En `golpes-1` Mat mantiene la boca cerrada al preparar el golpe y aprieta los dientes en los cuadros 4 a 7. El remate potenciado conserva el gesto de esfuerzo y el destello sobre la raqueta.

Los cuadros 6, 7 y 8 de la derrota (`mat-rival-movimientos-7.png`, `defeat.webp`) muestran a Mat de rodillas sin nube sobre la cabeza.

`node tools/build-hd.mjs mat-front` genera 26 tiras de cancha y `node tools/build-hd.mjs mat-front --ulti` genera seis de la ULTI. El recorte usa croma magenta y un alto de pie de 150 px. Las tiras se usan en cancha y en las tarjetas de resultados. En la rotación automática, Mat es el rival de Mai. En `ulti-hit` la raqueta deja de aparecer desde el cuadro 2 (`racketFree: 1`, 71 ms a 14 fps). La recogida conserva el agarre en el cuadro 4. Los centros del cordaje de los saques frontales en el quinto cuadro son `normal {dx: 18, z: 173}` y `spin {dx: 8, z: 161}`. El destello del golpe de derecha aparece en el sexto cuadro (`impact: 5`).

En CAMBIAR PERSONAJE (PERSONALIZAR, 21-11-2026) salen los 4 personajes: NXO y MAI (jugables) y JUN y NET bloqueados. Sus retratos de JUN y NET se piden al abrir el diálogo.

**Limpieza del 21-11-2026 (usuario):** se borraron las hojas ANTIGUAS de espaldas `pj-nxo-1..4.png`, `pj-nxo-ulti.png`, `pj-mai-1..4.png` y
`pj-mai-ulti.png` y la carpeta `Mai/Old sprites/` (todo sigue en el historial de git). Las animaciones de espaldas salen de `jugador/` con
`build-hd.mjs`; `build-moves.mjs nxo|mai` YA NO funciona (no tiene sus hojas) y no hace falta. El retrato del juego es `pj-nxo.webp` (Nxo, en
`personajes/`) y `assets/characters/mai_portrait.webp` (Mai): se hacen quitando el verde de `pj-<id>.png` (croma de `build-hd.mjs`; en Mai se conserva la
hoja verde de la flor de la gorra) y pasando a WebP con `tools/convert-image.mjs`; sus medidas (`w`, `h`, caja visible) están en `characters/portrait.ts`
y `characters/passPortrait.ts`: si se cambia el retrato, volver a medirlas.
**Retrato de Nxo sobre fondo NEGRO (21-11-2026):** la 2.ª versión de `pj-nxo.png` llegó sin croma verde y sin transparencia (fondo casi negro, canales 0-2). El
croma de `build-hd.mjs` no sirve: se quitó el fondo con un flood-fill desde el borde sobre los píxeles de brillo ≤ 2 (con borde suave hasta 14; con un umbral
mayor se comía el pelo, la chaqueta y el short, que también son negros) y los huecos de negro puro dentro de la malla de la raqueta se hicieron transparentes.
Es un proceso aproximado: lo ideal es entregar el retrato sobre VERDE croma o ya con transparencia. El respaldo del retrato anterior está en
`_temp/respaldo_oficial/Nxo/pj-nxo-retrato-anterior.webp`. Caja visible nueva: 153, 2, 1016, 1359 (de 1122 × 1402).

**Retrato de Nxo, 3.ª versión (20-11-2026):** nuca más corta y cuerdas rectas, sobre verde croma (1024 × 1535). Se quitó el verde (dominancia del verde) y, solo DENTRO del aro de la raqueta, también las manchas negras y verde oscuro entre las cuerdas. Caja visible: 136, 11, 992, 1396. Respaldo: `_temp/respaldo_oficial/Nxo/pj-nxo-antes-20-11.*`. El `pj-nxo.png` (fuente) no se pudo reemplazar (archivo bloqueado).

**Retrato actual de Nxo (08-12-2026):** se actualizó `Nxo/pj-nxo.png` (1024 × 1535, verde croma) y se regeneró `Nxo/pj-nxo.webp`, que carga el juego en los retratos de menú, selección, perfil y VS. Se quitó el croma verde con el mismo despill de `build-hd.mjs`; los huecos verdes del encordado quedan transparentes. Caja visible: 118, 15, 992, 1439. Respaldo del WebP anterior: `_temp/respaldo_oficial/Nxo/pj-nxo-antes-08-12-2026.webp`.

Los respaldos de hojas NO viven en `personajes/`: están fuera de `frontend/public/`, en `_temp/respaldo_oficial/`
(en la raíz del repo), con la misma estructura (`Nxo/`, `Nxo/rival/`, `Mai/`, `Mai/rival/`), para que nunca lleguen al APK.
Ahí también están `assets-sin-uso/`, `ui-png-originales/` y `tools-viejas/`.

Reglas:

- Son imágenes **fuente**: el juego no las carga. Las herramientas las cortan en tiras
  (`public/assets/characters/<carpeta>/`) y escriben los JSON (`src/characters/`). Tiras y JSON son
  archivos generados: no se editan a mano, se regeneran.
- `npm run build` quita de `dist/` (y del APK) todo `personajes/` salvo lo que lista `KEEP_IN_PERSONAJES` en
  `frontend/vite.config.ts` (el retrato de Nxo y las miradas del roster). Para sumar una mirada nueva, añade su
  carpeta a `GAZE_CHARACTERS`.
- Las fuentes de los emojis viven en `<Personaje>/emojis/` (en `Mai/emotes/` para Mai).
  `node tools/build-emote-thumbs.mjs` genera las miniaturas de 160 px en `public/assets/emotes/`. Los argumentos
  `mat`, `isa`, `jun`, `net`, `zac`, `rin` y `flo` permiten regenerar solo las del personaje indicado. Esos personajes tienen cuatro expresiones (risa, pensando,
  enojo y llanto) y dos legendarios (Lentes y Tesoro) hechos con ImageGen a partir de las poses de NXO y del retrato
  de cada personaje. Los legendarios se recortan con
  `node tools/build-anim-sheet.mjs <fuente.png> <salida.webp> --alpha` para conservar la transparencia y los colores.
  Lentes de Mai usa ese mismo proceso. Su fuente está en `Mai/emotes/animados/mai-legendario-lentes.png`.
- Para cambiar una hoja: mover la anterior a `_temp/respaldo_oficial/<Personaje>/` con un sufijo (`pj-nxo-rival-2-antes-new.png`),
  dejar la nueva con el nombre exacto que lee la herramienta (sin `-new`) y regenerar (sección 3).
- Patrón de nombres (igual para todos los personajes): `pj-<id>-1..4.png` (movimientos), `pj-<id>-ulti.png` (ULTI), `pj-<id>-mirada.webp` y, en
  `rival/`, `pj-<id>-rival-1..4.png` y `pj-<id>-rival-ulti.png`.

## 2. Qué hojas tiene cada personaje

Por personaje y por vista (espaldas = jugador, frente = rival):

- **4 hojas de movimientos** (hojas 1 a 4) de 8 filas cada una. Más adelante habrá más hojas (5, 6…): ver la
  sección 7.
- **1 hoja de la ULTI**, completa: todos los personajes y vistas la traen en el mismo formato
  (6 filas × 9: golpe, recibir el pelotazo, aturdido, reposo y carrera sin raqueta y recogerla; sección 5).
- Imágenes sueltas: mirada (`-mirada.webp`), retrato y emojis.

| Pack | Vista | Hojas 1-4 | INFERNO | Tiras que carga el juego | JSON (`src/characters/`) |
|---|---|---|---|---|---|
| `nxo` | espaldas | `Nxo/jugador/nxo-*.png` (HD, `build-hd.mjs`; las hojas `pj-nxo-1..4.png` se borraron el 21-11-2026) | `Nxo/jugador/nxo-ulti-1..6.png` (HD, `--ulti`; `pj-nxo-ulti.png` borrada) | `nxo-v2/`, `nxo-inferno/` | `nxo-{sprites,hits,move,special,extra,inferno}.json` |
| `nxo-front` | frente | `Nxo/rival/pj-nxo-rival-1..4.png` | `Nxo/rival/pj-nxo-rival-ulti.png` (6 × 9, tiras WebP) | `nxo-front-v2/`, `nxo-front-inferno/` | `nxo-front-*.json` |
| `mai` | espaldas | `Mai/jugador/mai-*.png` (HD, `build-hd.mjs`; las hojas `pj-mai-1..4.png` se borraron el 21-11-2026) | `Mai/jugador/mai-ulti-1..6.png` (HD, `--ulti`; `pj-mai-ulti.png` borrada) | `mai-v2/`, `mai-inferno/` | `mai-*.json` |
| `mai-front` | frente | `Mai/rival/hd/mai-rival-*.png` (HD, `build-hd.mjs`, 17-11-2026) | `Mai/rival/hd/mai-rival-ulti-1..6.png` (HD, `--ulti`) | `mai-front-v2/`, `mai-front-inferno/` | `mai-front-*.json` |
| `mat` | espaldas | `Mat/jugador/mat-{movimientos,golpes,reacciones,extras}-*.png` | `Mat/jugador/mat-ulti-1..6.png` (HD, `--ulti`) | `mat-v2/`, `mat-inferno/` | `mat-*.json` |
| `mat-front` | frente | `Mat/rival/hd/mat-rival-{movimientos,golpes,reacciones,extras}-*.png` | `Mat/rival/hd/mat-rival-ulti-1..6.png` (HD, `--ulti`) | `mat-front-v2/`, `mat-front-inferno/` | `mat-front-*.json` |
| `isa` | espaldas | `Isa/jugador/isa-{movimientos,golpes,reacciones,extras}-*.png` | `Isa/jugador/isa-ulti-1..6.png` (HD, `--ulti`) | `isa-v2/`, `isa-inferno/` | `isa-*.json` |
| `isa-front` | frente | `Isa/rival/hd/isa-rival-{movimientos,golpes,reacciones,extras}-*.png` | `Isa/rival/hd/isa-rival-ulti-1..6.png` (HD, `--ulti`) | `isa-front-v2/`, `isa-front-inferno/` | `isa-front-*.json` |
| `jun` | espaldas | `Jun/jugador/jun-{movimientos,golpes,reacciones,extras}-*.png` | `Jun/jugador/jun-ulti-1..6.png` (HD, `--ulti`) | `jun-v2/`, `jun-inferno/` | `jun-*.json` |
| `jun-front` | frente | `Jun/rival/hd/jun-rival-{movimientos,golpes,reacciones,extras}-*.png` | `Jun/rival/hd/jun-rival-ulti-1..6.png` (HD, `--ulti`) | `jun-front-v2/`, `jun-front-inferno/` | `jun-front-*.json` |

Qué pack usa cada personaje: `src/characters/catalog.ts`. Carga de los packs: `PACKS` en
`src/objects/NxoActor.ts`.

Archivos del código que mueven las animaciones (rescatado de `MOVIMIENTOS-PERSONAJES.txt`, borrado el 12-11-2026):

| Archivo | Qué hace |
|---|---|
| `src/characters/sheets.ts` | registro de las hojas antiguas (`SHEET_IDS`) y sus JSON |
| `src/characters/catalog.ts` | qué pack usa cada personaje en cada vista |
| `src/characters/*.json` | celda, ancla, alto de pie, fps, bucle y fotogramas clave de cada tira (generados) |
| `src/objects/NxoActor.ts` | carga las tiras (`queueNxoSpriteLoads`, desde `BootScene`), registra las animaciones y es la máquina de estados que reproduce cada clip |
| `src/objects/Character.ts` | puente entre `MatchScene` y `NxoActor` (`swing`, `serve`, `victory`, `defeat`…) |
| `src/scenes/MatchScene.ts` | decide **cuándo** se llama cada animación |
| `src/scenes/MatchEndScene.ts` | poses de la tarjeta del resultado (`endClips`, silueta medida, `defeatHoldKey`) |

## 3. Cómo se generan

Desde `frontend/`:

```powershell
# Movimientos (hojas 1-4): un personaje por vez, o todos
node tools/build-moves.mjs nxo          # NXO de espaldas: hojas 1-4 -> nxo-v2/ + nxo-*.json
node tools/build-moves.mjs nxo-front    # NXO rival:       hojas 1-4 -> nxo-front-v2/ + nxo-front-*.json
node tools/build-moves.mjs mai          # MAI de espaldas: hojas 1-4 -> mai-v2/ + mai-*.json
node tools/build-moves.mjs all          # todos los que tienen hojas de movimientos

# ULTI (hoja de 6 × 9): lo mismo
node tools/build-ulti.mjs nxo           # -> nxo-inferno/*.webp + nxo-inferno.json
node tools/build-ulti.mjs nxo-front     # -> nxo-front-inferno/
node tools/build-ulti.mjs mai           # -> mai-inferno/
node tools/build-hd.mjs mai-front       # MAI rival en alta (17-11-2026): -> mai-front-v2/ + mai-front-*.json (con --ulti: mai-front-inferno/)
node tools/build-ulti.mjs all           # todos los que tienen ULTI

npx tsc --noEmit
npm run build
```

**Contrato único:** todos los personajes y vistas traen las mismas 4 hojas (8 filas × 8 frames, mismo orden de filas, mismos movimientos); solo cambia el diseño. Hoy NXO lo cumple y **las hojas 3 y 4 de MAI no** (aturdido en la fila 4 de la hoja 3, sin recuperación izquierda, hoja 4 con 9 columnas y sus filas 1-2 sin bote ni lanzamiento): esas diferencias están marcadas como TEMPORALES en `tools/characters.mjs` (`MAI_LEGACY_MOVES`) y se borran cuando lleguen sus hojas nuevas con el orden de NXO. Solo hay DOS herramientas, y valen para cualquier personaje: `build-moves.mjs` (las 4 hojas de movimientos) y `build-ulti.mjs` (la ULTI). Lo que cambia de un personaje a otro (carpeta de las hojas, nombre de las hojas, orden de filas, columnas, cortes a mano, espejos, posición de la raqueta en el saque) vive en **`tools/characters.mjs`**, una entrada por pack (`nxo`, `nxo-front`, `mai`, `mai-front`); las herramientas no se tocan.

**APK limpio.** El APK de debug se actualiza sobre el archivo anterior y arrastra espacio muerto (el 12-11-2026 pasó de 26,9 MB reales a
101,9 MB). Tras quitar o cambiar muchos assets, borrar `android/app/build/outputs/apk/` antes de `npm run apk`.

`build-moves.mjs`, por hoja:

1. Quita el fondo: verde de croma (con limpieza del reflejo verde en el borde) o blanco casi puro. El blanco se
   quita rellenando desde el borde de la imagen, así que lo blanco encerrado en el dibujo (camiseta, cordaje) se
   conserva. El fondo negro ya no se admite (`blackToAlpha` se quitó el 12-11-2026, cuando la hoja 2 del rival
   llegó en verde).
2. Divide la hoja en 8 filas y N columnas iguales (N = 8; la hoja 4 de Mai, 9). La celda sale del tamaño real de
   la imagen: una hoja puede medir 1536×1024, 1254×1254 o 1330×1182.
3. Separa las piezas conexas y asigna cada una a su celda por la posición de los pies. Entre filas corta por la
   línea más vacía de cada columna, buscando entre 40 px por encima y 16 px por debajo del límite nominal. Si dos
   frames se tocan más abajo, la línea se pone a mano en `cutAt` (`tools/characters.mjs`) (hoja → `'fila de arriba/frame'` → y en px de la
   hoja). Las piezas sueltas (raqueta, estrellas, polvo) van con el cuerpo más cercano de su columna, y un trozo
   que ese corte separó de un cuerpo vuelve a su cuerpo.
4. Apoya cada fila en su suelo (mediana de la base de sus frames) y la escala para que su **frame 1, de pie**,
   mida lo mismo que la guardia de referencia. Todas las hojas se igualan a la más pequeña (solo reduce, nunca
   amplía).
5. Escribe una tira por animación, con la misma celda para todas y el ancla en el centro del cuerpo, a la altura
   del suelo, y los JSON con fps y fotogramas clave. El juego escala cada pack por su `standHeight`: una hoja
   dibujada más grande da más resolución, no un personaje más grande.

`build-ulti.mjs` corta la hoja de la ULTI por **rejilla fija** (celda = ancho/9 × alto/6, vale cualquier tamaño): pasa el verde
a alfa, y cada pieza (alfa conexa) va entera a la celda donde cae su centro, así un efecto que roza el borde no se corta; las
manchas de menos de 30 px se ignoran. Una sola escala para todas las filas (el frame 1 de la fila 1, de pie, mide 140 px),
cada fila apoyada en la mediana de sus suelos y el ancla en el centro del cuerpo (píxeles oscuros: las estrellas y destellos
no lo mueven). Escribe una textura de 3 × 3 por clip, todas con la misma celda, en WebP (con `png` como 2.º argumento,
`node tools/build-ulti.mjs <id> png`, las deja en PNG para probar). Las hojas antiguas de 1 fila ya no se procesan: su herramienta
está en `_temp/respaldo_oficial/tools-viejas/`.

### Todas las herramientas de `frontend/tools/` que tocan imágenes

| Herramienta | Qué hace | Estado |
|---|---|---|
| `build-moves.mjs` | Corta las hojas 1-4 (8 filas × 8) de NXO espaldas / rival / Mai en tiras WebP + JSON. | **En uso** |
| `build-ulti.mjs` | Corta la ULTI (6 × 9) de cualquier personaje en tiras WebP + JSON. | **En uso** |
| `characters.mjs` | Registro de personajes: qué hojas, filas, columnas y ajustes tiene cada pack. Lo leen las dos herramientas. | **En uso** |
| `image-out.mjs` | Helper de salida: `saveWebp()` guarda cualquier imagen como WebP (convierte con Chrome, comprueba el tamaño, falla con error claro) y `webpToPng()` para leer un WebP. Lo usan todas las herramientas de imágenes. | **En uso** |
| `convert-image.mjs` | Convierte PNG ↔ WebP con Chrome headless (puerto al azar y cierra el árbol de procesos). Lo llama `image-out.mjs`. | **En uso** |
| `build-nxo-sprites.mjs` | Primera generación: la hoja NO tenía rejilla fija, así que mide filas y frames (valles de la proyección, componentes conexas), escala por fila y escribe `<id>-sprites/*.webp` + `<id>-sprites.json`. | **Sin uso** desde el 17-11-2026 (Mai rival pasó a `build-hd.mjs`). El juego carga sus tiras desde `assets/characters/mai-front-v2/`. |
| `paste-row.mjs` | Pega una animación suelta (frames en cuadrícula) como fila de una hoja de NXO. | Auxiliar para armar hojas. |
| `keep-enclosed-green.mjs` | Conserva los detalles verdes encerrados en el personaje (hojas de la gorra de Mai) al quitar el croma. | Auxiliar de `build-moves.mjs`. |
| `build-end-poses.mjs` | Poses de la pantalla de resultado para un personaje de frente sin hoja nueva (`mai-front-end/`). | En uso para Mai rival. |
| `png-lite.mjs` | Lector/escritor PNG mínimo, sin dependencias. | Librería interna. |
| `build-inferno-ball.mjs`, `build-power-ball.mjs`, `build-trail-ball.mjs` | Hojas de las bolas del INFERNO (fuego, hielo, viento, rayo, tulipán). | En uso. Salen en WebP. |
| `build-girasol-art.mjs` | Lee `art/especiales/girasol-flight.png` (6 cuadros, 3 × 2) y `art/fx/girasol-impact.png` (8 cuadros, 4 × 2); limpia la neblina casi transparente y genera `assets/ball-girasol.webp` y `assets/fx/girasol-impact.webp`. La flor en vuelo usa los cuadros 3–6 en vaivén; la flor de impacto brota **solo al alcanzar a un jugador**, una vez por contacto. El golpe inicial y el bote usan los destellos comunes. | En uso. Ejecutar desde `frontend/` con `node tools/build-girasol-art.mjs`. |
| `build-cometa-ball.py` | Lee `art/especiales/cometa-flight-preview.png` (6 cuadros, 3 × 2), limpia el halo casi transparente, CENTRA la roca en cada cuadro (de 400) y genera `assets/ball-cometa.webp` (como la LAVA, `lead: 0`); la cola azul y las estrellas vienen en la misma hoja. El dibujo anterior por código queda de respaldo si falta la textura. | En uso. Ejecutar desde `frontend/` con `python tools/build-cometa-ball.py`. |
| `build-charge-fx.mjs` | Hoja del aro de carga bajo el jugador (10 cuadros, 5 × 2). TIEMPO ya no pasa por aquí (09-12-2026). | En uso. |
| `build-charge-sheet.py <id>` | Cargando golpe con la estructura NUEVA: 8 cuadros (4 × 2) sobre verde, negro o alfa -> `assets/charge-<id>.webp` con alfa (misma caja para todos, imprime los valores de `CHARGE_ART`). Hoy: todas las hojas 2 × 4 (`--cols 2 --rows 4 --fw 360`; WebP calidad 85 por defecto, `--q`). | En uso (Python + Pillow). |
| `build-stun-fx.py`, `build-special-fx.py` | Variantes de COLOR (tono HSV) de los impactos de aturdir, del golpe del ESPECIAL y del golpe de la ULTI (`assets/fx/*-<color>.webp`). | En uso (Python + Pillow). |
| `build-bounce-fx.py`, `build-landing-fx.py` | Recortan la franja baja de cada cuadro del rebote de la pelota y del aterrizaje del salto (menos memoria) -> `assets/fx/rebote-suelo.webp`, `aterrizaje.webp`. | En uso (Python + Pillow). |
| `build-paloma.mjs`, `make-button-sprites.mjs` | Paloma del ambiente y botones ligeros del partido (`assets/ui/*.webp`, leen el original `.webp`). | En uso. Salen en WebP. |
| `build-emote-thumbs.mjs`, `make-android-icons.mjs` | Miniaturas de emotes (`assets/emotes/*.png`) e íconos de la app (PNG, los exige Android). | En uso. Siguen en PNG a propósito. |
| `preview-char-colors.mjs` | Vista previa de los estilos de color (`fx/CharColorFx.ts`). | Auxiliar. |

**Valores fijos del contrato** (iguales para todos los personajes; si cambian, cambian en la herramienta y aquí, no en el registro):
- `build-moves.mjs`: celda de la hoja = ancho/columnas × alto/8; el cuerpo se detecta por píxeles oscuros (RGB < 70: pelo y ropa oscuros) y los pies caen al 95 % de la altura de la celda; `fps`, bucles y frames clave de cada clip (bloque `K` y `write(...)`), `RUN_LIKE` y `LAST_STAND` para igualar escalas. Un personaje de pelo y ropa claros no tendría "cuerpo" con esa regla y el corte fallaría: si aparece uno, el umbral pasa a ser un campo del registro.
- `build-ulti.mjs`: `STAND_H = 140` (alto del guardia), fps y bucle de las 6 filas (`GRID_CLIPS`), 9 columnas × 6 filas, misma detección de cuerpo por píxeles oscuros.
## 4. Reglas de dibujo (valen para todas las hojas)

- **Rejilla**: 8 filas × 8 frames, repartidos de forma uniforme. Un personaje por celda. Hay que dejar aire entre
  filas: los pies de una fila no deben tocar la cabeza ni la raqueta de la fila de abajo.
- **Fondo**: liso, de un solo color: verde croma intenso (tipo `#00FF00`), blanco o negro. Nada verde en el
  personaje (las hojas de la flor de la gorra de Mai se recuperan con un caso especial:
  `tools/keep-enclosed-green.mjs`).
- **Mano**: la raqueta siempre en la mano **derecha**. De espaldas queda a la derecha de la imagen; de frente
  (rival), a la **izquierda** de la imagen. Si una hoja llega con la raqueta en la mano izquierda, la herramienta
  puede espejarla (sección 6), pero es mejor pedirla bien.
- **Sin pelota**: el juego dibuja la suya (en el bote del saque la mueve con la mano). Sí se dibujan el polvo,
  las estrellas y los destellos que forman parte del movimiento.
- **Frame 1 de cada fila, de pie** en guardia y a la altura del reposo: la herramienta lo usa para medir y escalar
  la fila. Excepciones: las filas que empiezan corriendo (`runstop`, `brake-turn`, `run-left`, `dash`) se miden
  con la carrera, y las recuperaciones (`recover-*`) con su último frame, que tiene que ser de pie.
- **Mismo tamaño** de personaje en toda la fila. Entre hojas puede variar (la herramienta lo iguala), dentro de
  una fila no.
- **Direcciones de pantalla**: "derecha" e "izquierda" son de la imagen, no del personaje. Las carreras se dibujan
  hacia la derecha de la imagen y el juego las voltea para ir a la izquierda (`run`, `walk`, `runstop`, `dash`).
  Las estiradas no se voltean: `dive-right` se tira hacia la derecha de la pantalla y `dive-left` hacia la
  izquierda. El juego usa `forehand` cuando la pelota llega por la derecha de la pantalla y `backhand` por la
  izquierda, en las dos vistas (`facing` en `NxoActor`).
- **Fotogramas clave**: en este documento van contados desde 1, como en la hoja. En los JSON van desde 0 (el
  frame 5 de la hoja es `4` en el JSON).

## 5. Qué es cada fila

"Sin uso todavía" = la fila se corta y se carga, pero ningún código la reproduce. Las filas son de 8 frames salvo
donde se indica.

### Hoja 1: movimiento

| Fila | Clip | fps | Qué se dibuja | Uso en el juego |
|---|---|---|---|---|
| 1 | `idle` | 8, bucle | reposo en guardia | parado |
| 2 | `run` | 14, bucle | correr hacia la derecha | correr (volteado hacia la izquierda), al ritmo de la velocidad real |
| 3 | `runstop` | 14 | frenada desde la carrera hasta la guardia | soltar el joystick corriendo rápido |
| 4 | `victory` | 10 | celebración; la última pose se mantiene | partido ganado. La última pose de la vista de frente sale en la tarjeta del resultado |
| 5 | `brake-turn` | 14 | frenada y giro: de correr a la derecha a correr a la izquierda | cambio de sentido corriendo; los frames 2-5, frenada al acabar el DASH |
| 6 | `run-left` | 14, bucle | correr hacia la izquierda | no se reproduce (se voltea `run`), pero tiene que existir: activa las hojas nuevas en `NxoActor` |
| 7 | `dash` | 18, bucle | sprint del DASH hacia la derecha | DASH (volteado hacia la izquierda) |
| 8 | `defeat` | 10 | derrota; la última pose se mantiene | partido perdido. Igual que `victory` en la tarjeta del resultado |

### Hoja 2: golpes

El golpe se reproduce desde su frame de espera (o el siguiente, si ya estaba esperando): los frames anteriores
no se ven en el golpe. Desde la hoja 2 del rival del 12-11-2026, espaldas y rival usan los mismos frames clave.

| Fila | Clip | fps | Qué se dibuja | Frames clave | Uso en el juego |
|---|---|---|---|---|---|
| 1 | `forehand` | 15 | derecha: golpe por el lado de la raqueta | espera 2 · impacto 7 | golpe normal, pelota por la derecha |
| 2 | `backhand` | 15 | revés | espera 2 · impacto 6 | golpe normal, pelota por la izquierda |
| 3 | `forehand-power` | 15 | derecha cargada | carga 4 · impacto 6 | golpe cargado de derecha; el frame de carga es la pose mientras se carga |
| 4 | `backhand-power` | 15 | revés cargado | carga 4 · impacto 6 | golpe cargado de revés |
| 5 | `serve` | 12 | saque normal | trofeo (espera la pelota) 3 · impacto 5 | saque normal: arranca en el trofeo, tras `serve-toss` |
| 6 | `serve-spin` | 12 | saque con efecto | trofeo 3 · impacto 5 | saque con efecto; el juego le suma un salto por código en los frames 3-6 (`JUMP_ARC`) |
| 7 | `smash` | 14 | remate | arranca en 3 · impacto 5 | pelota alta |
| 8 | `smash-power` | 14 | remate del SMASH potenciado, con salto | arranca en 3 · impacto 5 | ataque especial SMASH |

**Tiempo del saque.** El instante del contacto físico depende del clip: `NxoActor.serveContactDelay()` =
(frame de impacto − frame de espera) / fps de `serve` o `serve-spin`, y `MatchScene.beginSwing` lo usa para el golpe y
el salto (`serveJump`), junto con `SERVE` de `config.ts`. Cambiar los frames o los fps del saque mueve el contacto:
retocar ambos juntos.

**Dónde queda la raqueta en el impacto del saque (`serveRacket`).** En el frame de impacto de `serve` y de
`serve-spin` (frame 5, índice 4) el juego pone la pelota en el centro del cordaje: la altura a la que salta el
sacador (`MatchScene.serveJump`) y el lado en el que sube la pelota salen de ahí. Está medido sobre cada tira y se
guarda en `src/characters/<pack>-hits.json` como `serveRacket: { normal: { dx, z }, spin: { dx, z } }`, en
unidades del personaje (alto 150): `z` = altura del centro del cordaje sobre los pies y `dx` = desplazamiento lateral
(+ = derecha de la pantalla). Lo escribe `tools/build-moves.mjs` (constante `K.serveRacket`). **Si se cambia la
hoja 2 (filas 5 o 6) o la hoja del saque de un personaje hay que volver a medirlo**: abrir el frame 5 de la tira,
anotar el centro del óvalo de la raqueta en píxeles (sobre los pies y respecto al centro de la celda) y multiplicar por
`150 / standHeight`. Valores actuales: NXO espaldas 147 / 143 (z normal / efecto; dx −25 / −33, hoja 2 del 12-11-2026), NXO rival 148 / 146 (dx −10 / −19,
raqueta a la izquierda de la imagen; medido el 12-11-2026), MAI 173 / 175 (dx 30 / 29, HD, 16-11-2026).

### Hoja 3: estiradas y reacciones

| Fila | Clip | fps | Qué se dibuja | Uso en el juego |
|---|---|---|---|---|
| 1 | `dive-right` | 18 | estirada hacia la derecha de la pantalla: se lanza y cae | estirada (`lunge`) a por una pelota lejana por la derecha; en red, también la del rival |
| 2 | `dive-left` | 18 | lo mismo hacia la izquierda | estirada por la izquierda |
| 3 | `recover-right` | 14 (×1,4) | se levanta tras `dive-right`: empieza tumbado y termina de pie | justo después de `dive-right`; moverse la corta |
| 4 | `recover-left` | 14 (×1,4) | se levanta tras `dive-left` | justo después de `dive-left` |
| 5 | `stunned` | 12, bucle | aturdido: estrellas y mareo | le impacta el ataque especial SMASH (dura `POWER_IMPACT.stunMs`) |
| 6 | `point-won` | 12 | celebra el punto | al acabar un punto ganado |
| 7 | `point-lost` | 10 | se lamenta | al acabar un punto perdido |
| 8 | `wait` | 10, bucle | espera activa (NXO: las marcas "( )" sueltas se quitan al cortar) | sin uso todavía |

La estirada y la recuperación se encadenan: el último frame de `dive-*` debería enlazar con el primero de
`recover-*` (en el suelo). La hoja 3 del rival NXO (12-11-2026) ya lo cumple: la estirada termina tumbada y la
recuperación empieza tumbada. En las hojas de espaldas el frame 8 de la estirada vuelve a estar de pie y se nota
un salto al empezar la recuperación; en las hojas nuevas conviene terminar la estirada en el suelo.

El contacto de la estirada es fijo en el tiempo (`LUNGE_CONTACT_S` = 0,2 s a 18 fps → frame 4), así que el alcance
máximo tiene que dibujarse en el frame 4 (o 4-5).

### Hoja 4: saque y extras

| Fila | Clip | fps | Qué se dibuja | Uso en el juego |
|---|---|---|---|---|
| 1 | `serve-bounce` | 12, bucle | bota la pelota antes de sacar (sin pelota dibujada) | sacador quieto antes de lanzar. Solo en los packs con `bounce` (NXO de espaldas: `BOUNCE`; NXO rival de frente: `BOUNCE_FRONT`, medido a ojo con la raqueta): la pelota sigue la mano con esas alturas en `NxoActor.ts`, que hay que volver a medir si cambia esta fila |
| 2 | `serve-toss` | 14 | lanza la pelota y arma el brazo; la última pose se mantiene | al pulsar sacar, hasta el golpe (`serve` / `serve-spin` desde el trofeo) |
| 3 | `walk` | 10, bucle | caminar hacia la derecha | los primeros 500 ms al empezar a moverse (`WALK_MS`), luego `run` |
| 4 | `inferno-hit` | 14 | recibe el INFERNO y la raqueta sale despedida | recibe un INFERNO. Desde el frame 3 la mano queda vacía: la raqueta que vuela la dibuja el juego |
| 5 | `volley` | 16 | volea | golpe en la red, desde el frame 2 · impacto 5 |
| 6 | `dropshot` | 14 | dejada | sin uso todavía (impacto 5 en el JSON) |
| 7 | `intro` | 10 | presentación al empezar el partido | sin uso todavía |
| 8 | `greet` | 10 | saludo | sin uso todavía |

### Frames del golpe del INFERNO (fila 1 de la ULTI)

9 frames, raqueta en la mano derecha y sin pelota. Es la fila 1 de la hoja de la ULTI (tabla de abajo).

| Frame | Qué se dibuja | Uso en el juego |
|---|---|---|
| 1 | de pie, en guardia | mide la escala (140 px de alto); no se muestra |
| 2-4 | preparación | hoy no se muestran |
| 5 | concentración: raqueta atrás y la otra mano señalando | pose congelada mientras dura la cinemática (`hold`) |
| 6 | justo antes del golpe | últimos ms de la espera (`preStrike`); el golpe arranca aquí (`strikeFrom`) |
| 7 | impacto | contacto con la pelota (`impact`) |
| 8-9 | seguimiento y final | final del golpe |

### Hoja de la ULTI completa (6 filas × 9)

NXO de espaldas (`Nxo/pj-nxo-ulti.png`) y NXO rival de frente (`Nxo/rival/pj-nxo-rival-ulti.png`, sin espejo), del 12-11-2026. Mai de espaldas y de frente (`Mai/pj-mai-ulti.png`, `Mai/rival/pj-mai-rival-ulti.png`) también, todas del 12-11-2026; las hojas antiguas de 1 fila están en `_temp/respaldo_oficial/`. Llegaron de 1254×1254 (celda 139×209): la herramienta corta por ancho/9 × alto/6, así que vale cualquier tamaño.
Rejilla fija de 9 columnas × 6 filas, celdas iguales, fondo verde croma liso. Los efectos dibujados (estela,
estallido, sudor, estrellas, polvo, brillos) van en blanco o amarillo, nunca en verde, y son parte del frame. El
frame 1 de la fila 1 de pie, como en las otras hojas. Sin pelota.

| Fila | Clip | Frames | fps | Bucle | Qué se dibuja | Uso en el juego |
|---|---|---|---|---|---|---|
| 1 | `inferno-swing` | 9 | 15 | no | golpe de la ULTI con estela; poses como la tabla de arriba | ULTI propia: `hold` 5, `preStrike` / `strikeFrom` 6 (el destello: el golpe arranca ahí al contacto), `impact` 7 (0-based 4 / 5 / 6, igual de frente sin espejo) |
| 2 | `ulti-hit` | 9 | 14 | no | recibe el pelotazo: la raqueta se suelta en el frame 2; desde el 3, mano vacía | ULTI recibida. La raqueta que vuela la dibuja `MatchScene.loseRacket` a los `RACKET_LOSS.launchMs` (143 ms = 2 frames a 14 fps) |
| 3 | `ulti-stun` | 9 | 12 | sí | aturdido sin raqueta, con las estrellas dibujadas | tras `ulti-hit`, en bucle hasta que acaba el aturdido. La escena no pone sus estrellas encima |
| 4 | `idle-nr` | 9 | 8 | sí | reposo sin raqueta | parado mientras la raqueta está en el suelo |
| 5 | `run-nr` | 9 | 14 | sí | corre hacia la derecha sin raqueta | correr sin raqueta (volteado hacia la izquierda); sin `walk` ni frenada |
| 6 | `pickup` | 9 | 14 | no | se agacha, toma la raqueta del suelo (la mano la toma en el frame 4) y termina en guardia con ella | al pasar por encima de la raqueta: quieto mientras dura; en el frame 4 (`pickupGrab`, 0-based 3) se va la raqueta del suelo |

- **(usuario, cuadros de la ULTI de FRENTE, rival)** la carga congelada es el cuadro 4 (raqueta arriba, `hold` 3, 0-based), el golpe sigue por el 5 y el 6 (`preStrike` / `strikeFrom` 4) y el contacto es el 7 (`impact` 6) en mat, nxo, isa, flo, mai y net de frente (antes `hold` 4: la pose con fuego). Jun y Zac de frente: carga en el 4 y contacto en el 6 (`hold` 3, `preStrike` 4, `impact` 5). Rin de frente ya estaba así; Gus de frente tiene otro dibujo (sin cambios). Ajustado en los `<pack>-inferno.json` (`build-hd` respeta esos campos) y en `tools/characters.mjs` (`nxo-front`, `mai-front`) para `build-ulti`.

En el juego (`NxoActor`): `impactStun('inferno')` reproduce `ulti-hit` y encadena `ulti-stun`; `setNoRacket(true)`
(desde `MatchScene.loseRacket`) cambia el reposo y la carrera a `idle-nr` / `run-nr`; `pickupRacket()` reproduce
`pickup` y devuelve su duración. Al terminar el punto (`clearRacket`, `resetPose`) vuelve a tener raqueta sin
animación. Los packs sin estos clips (ninguno hoy) siguen con `inferno-hit` / `stunned` y sus clips con
raqueta. En red, el rival muestra lo mismo cuando llega la acción `racket` (perdida o recogida).

La mirada (`pj-<id>-mirada.webp`) es una franja WebP transparente de 2172 × 724. Cruza la pantalla al empezar el
INFERNO y se usa en el Duelo Red, donde la del rival se espeja. `GAZE_ARTS` en `src/fx/infernoGaze.ts` guarda el
centro vertical de la franja (`eyeFy`) y la posición de las pupilas (`eyes`), de donde salen los rayos. Si cambia
la imagen, hay que volver a medirlas.

Las miradas de Mat, Isa, Jun, Net, Zac, Rin y Flo se hicieron con ImageGen usando `pj-nxo-mirada.webp` para el
encuadre y el retrato de cada personaje para sus rasgos. Cada una se guarda en `public/personajes/<Personaje>/`.

### Primer plano de los hombres en la VS de 2v2

La hoja oficial `Nxo/pj-nxo-intro-2.png` y las de Jun, Zac, Mat y Gus tienen ocho cuadros en dos filas de cuatro.
NXO entra con los ojos cerrados desde el primer cuadro, con el desenfoque horizontal de entrada.
El cuadro 4 abre los ojos, el 5 inicia el movimiento con la raqueta aún levantada y el 6 completa el gesto de apuntar.
En el cuadro 5 de NXO, la mano libre queda oculta detrás del torso.
Mat oculta la mano libre en los cuadros 5 a 8 y mantiene la boca cerrada en el cuadro 7.
Las hojas usan croma verde. La de Mat usa magenta para conservar su raqueta y chaqueta verdes.
`build-intro-2v2.mjs` genera las tiras transparentes de ocho cuadros en `assets/characters/intro-2/`.

La hoja `Net/pj-net-intro-2.png` conserva el lunar en los cuadros 4, 6, 7 y 8. En el cuadro 8 el lunar
acompaña el desenfoque de salida.

## 6. Diferencias por personaje y vista

Las secciones 4 y 5 son el contrato. Estas son las excepciones que la herramienta ya conoce
(`tools/build-moves.mjs`):

**MAI de espaldas** (`ROWS_MAI`, `derived`, `scaleAs` en `characters.mjs`):

- Hojas 1 y 2: igual que NXO.
- Hoja 3: 1 `dive-right` · 2 `dive-left` (ya se levanta en los frames 7-8) · 3 `recover-right` · 4 `stunned` ·
  5 `point-won` · 6 `point-lost` (se agacha hasta el suelo y se levanta) · 7 salto, sin uso · 8 `wait`.
  `recover-left` se arma con los frames 7-8 de `dive-left` y `stunned` usa la escala de `point-won`, porque empieza
  agachada.
- Hoja 4, de 9 frames por fila: filas 1 y 2 sin uso (no son el bote ni el lanzamiento) · 3 `walk` ·
  4 `inferno-hit` · 5 `volley` · 6 `dropshot` · 7 `intro` · 8 `greet`. Sin bote ni lanzamiento propios, su pack va
  con `bounce: false` y el saque (filas 5 y 6 de la hoja 2) arranca en su frame 1 y se pausa en el trofeo.
- Las hojas verdes de la flor de la gorra se recuperan después del croma (`keep-enclosed-green.mjs`, solo Mai).

**NXO de espaldas** (`nxo`):

- Hoja 2 nueva del 12-11-2026 (1254×1254, fondo verde; la anterior en `_temp/respaldo_oficial/Nxo/pj-nxo-sprites-2-antes-new.png`).
  Instalada a pedido aunque no cumple la mano: en las filas 2-8 el frame 1 lleva la raqueta a la **izquierda** de la
  imagen (mano izquierda) y en varias filas cambia de lado entre frames. El golpe arranca en su frame de espera, así que
  el frame 1 no se ve, pero puede notarse el cambio de mano desde el reposo. `serveRacket` medido de nuevo.
- Tiras en WebP desde esta hoja (celda 222×142).
- **Reposo más chico (23-11-2026, usuario: "al pasar de quieto a correr cambia mucho el tamaño")**: la tira `idle` (`nxo-movimientos-1`) salía un 10 % más grande que los demás cuadros de pie (cuadro 1: 244 px de alto en la tira; revés 220, caminata 222, volea 215, remate 217). Se arregla con `"scale": 0.9` en `idle` de `src/characters/nxo-sprites.json` (`NxoActor.fitTo`, `SCALE_OF`), como el `1.1` de `stunned`. `build-hd.mjs` no toca `scale`. Si se redibuja `nxo-movimientos-1`, volver a medir (`_temp/medir-tiras-nxo.mjs`) y quitar o ajustar este 0.9. Las estiradas copian la escala de `idle` en `build-hd` (no del `scale` del JSON), así que no cambian.
- **Paso lateral de NXO (15-12-2026).** `Nxo/jugador/nxo-movimientos-11.png` es una nueva hoja de cinco cuadros en una fila: guardia, paso a un lado, pies juntos, paso al otro y guardia abierta. El antiguo `movimientos-11` de recuperación derecha se había retirado (ver sección 8); este nombre queda asignado al paso. `node tools/build-hd.mjs nxo --clip=walk-short --no-old --stand=190` genera `nxo-v2/walk-short.webp` y la entrada `walk-short` en `nxo-extra.json` (5 cuadros, 12 fps, una vez). Al empezar a moverse desde `idle`, `NxoActor` usa este clip durante sus ~417 ms y pasa a `run` solo si sigue en movimiento; al soltar vuelve a `idle`. Se conserva la orientación de la raqueta hacia la derecha incluso si se desplaza a la izquierda. La relación de escala 1,22 en `build-hd.mjs` deja su altura visible próxima al `idle` que lleva `scale: 0.9`.
- **Paso lateral de NXO rival (15-12-2026).** `Nxo/rival/hd/nxo-rival-movimientos-11.png` traslada los mismos cinco pasos a la vista frontal, con la guardia, rostro y raqueta del rival. `node tools/build-hd.mjs nxo-front --clip=walk-short --no-old --stand=150` genera `nxo-front-v2/walk-short.webp` (5 cuadros, 12 fps, una vez); la relación de escala 1,4 aproxima su altura visible a `nxo-front-v2/idle.webp`. Ambos NXO conservan la raqueta a la derecha de la imagen durante el paso corto, también si van hacia la izquierda. Las antiguas fuentes `walk-short.png` y `walk-short-pendiente-5poses.png` permanecen como referencia; la herramienta ahora lee `nxo-rival-movimientos-11.png`.
- **Paso lateral de los hombres rivales (15-12-2026).** Mat, Jun, Zac y Gus tienen su propia hoja frontal `<id>-rival-movimientos-11.png` en `personajes/<Nombre>/rival/hd/`, con la misma secuencia de cinco cuadros de NXO rival y el diseño, ropa y raqueta de cada personaje. Mat usa croma magenta por su ropa verde; los demás, verde. `node tools/build-hd.mjs <id>-front --clip=walk-short --no-old --stand=150` genera `walk-short.webp` y registra 5 cuadros a 12 fps en `<id>-front-extra.json`. La herramienta iguala el alto del paso al primer cuadro de `idle` de cada personaje. `NxoActor` elige `walk-short` al iniciar el movimiento, conserva la orientación de la raqueta y corre si el desplazamiento continúa. Se conserva el arte anterior de los demás clips.
- **Paso lateral de los hombres jugadores (15-12-2026).** Mat, Jun, Zac y Gus tienen también `<id>-movimientos-11.png` en `personajes/<Nombre>/jugador/`, con cinco cuadros de espaldas siguiendo los pasos de NXO. Mat usa croma magenta; los demás, verde. `node tools/build-hd.mjs <id> --clip=walk-short --no-old --stand=190` genera `walk-short.webp` en `<id>-v2/` y registra 5 cuadros a 12 fps en `<id>-extra.json`. Para igualar el tamaño al reposo se ajusta el arte en `SHORT_STEP_BACK_SIZE` de `build-hd.mjs` (Mat 1,09; Jun 1,09; Zac 0,87; Gus 1,07); `sheets.ts` aplica al paso la misma corrección de cancha que al reposo de Mat, Jun y Gus. `NxoActor` conserva el lado de la raqueta en ambos sentidos. Las demás animaciones de esos personajes no se regeneraron.
- **Paso lateral de las mujeres (15-12-2026).** Mai, Isa, Net, Flo y Rin tienen hojas propias de cinco cuadros en `personajes/<Nombre>/jugador/<id>-movimientos-11.png` (espaldas) y `personajes/<Nombre>/rival/hd/<id>-rival-movimientos-11.png` (frente). Conservan su guardia, ropa, pelo y lado de la raqueta; el paso abre las piernas a izquierda, las junta y las abre a derecha. `node tools/build-hd.mjs <id> --clip=walk-short --no-old --stand=190` y la variante `<id>-front` con `--stand=150` generan los WebP y metadatos de cinco cuadros a 12 fps. `SHORT_STEP_BACK_SIZE` y `SHORT_STEP_FRONT_SIZE` en `build-hd.mjs` compensan el tamaño del arte nuevo frente a `idle`; `sheets.ts` evita que el factor general 0,9 reduzca este paso de Isa, Net y Flo. La animación se activa al iniciar el movimiento mediante `NxoActor` en ambas vistas.

**NXO rival, de frente** (`front`):

- **Carrera reinstalada (16-12-2026).** `Nxo/rival/hd/nxo-rival-movimientos-2.png` era más reciente que la tira jugable `nxo-front-v2/run.webp` (15-12 frente a 10-12). Se regeneró solo `run` con `node tools/build-hd.mjs nxo-front --clip=run --no-old --stand=150`: 8 cuadros a 14 fps, celda 150 × 158. La carrera nueva conserva el gesto serio y la raqueta baja de la fuente. `runstop` sigue con su arte anterior y debe revisarse al ajustar la transición de frenada.
- **Carrera nueva de NXO rival (16-12-2026).** La hoja `Nxo/rival/hd/nxo-rival-movimientos-2.png` usa los ocho cuadros elegidos por el usuario, con el pelo corto y más negro, el cuerpo inclinado y la raqueta baja. `node tools/build-hd.mjs nxo-front --clip=run --no-old --stand=150` actualiza únicamente `nxo-front-v2/run.webp` y su celda/ancla en `nxo-front-sprites.json`; la tira conserva 8 cuadros a 14 fps. `runstop` no se regeneró.
- **Rostro y encuadre de la carrera (16-12-2026).** Se aplicó la cara elegida por el usuario a los ocho cuadros. La fuente final `nxo-rival-movimientos-2.png` tiene celdas independientes de 543 × 724 y conserva su altura dibujada cercana a la guardia de `movimientos-1`. En `characters/sheets.ts`, `nxo-front` usa `run: 1.2` para igualar el tamaño visible de la cabeza al reposo durante el partido. Las propuestas anteriores se retiraron de `public/`.
- **Cuadro 4 de la carrera (16-12-2026).** Se ajustó la cabeza, el torso, los brazos y la raqueta siguiendo el cuadro 8, conservando la pierna de apoyo y la otra levantada del cuadro 4. Se regeneró únicamente `nxo-front-v2/run.webp`; las pruebas quedaron en `frontend/_tmp/sprite-proposals/`.
- **Carrera de NXO rival volteada (16-12-2026, usuario: "está al revés").** La hoja nueva corría hacia la izquierda y el juego espera la carrera hacia la derecha (el código la voltea al ir a la izquierda). Se espejó cada cuadro de `nxo-rival-movimientos-2.png` en su celda y se regeneró `run` con el mismo comando. Vista previa: `/tools/sprite-preview.html?char=nxo-front&clip=run`.
- **Fuente de carrera al formato HD habitual (16-12-2026).** `nxo-rival-movimientos-2.png` se reencuadró de 2172 × 1448 a 1536 × 1024, 4 × 2 celdas de 384 × 512, sin deformar las figuras ni cortar raqueta, pelo o zapatos. Se regeneró `run.webp`; la tira jugable mantiene 8 cuadros a 14 fps y celda de 164 × 167, prácticamente igual a la anterior (164 × 166). La escala de partido `run: 1.2` no cambió. Las pruebas y el visor quedan en `frontend/_tmp/`.

`nxo-rival-reacciones-3.png` alimenta `point-lost.webp`. Se retiró la nube sobre NXO en los cuadros 3, 4 y 5. El cuadro 6 conserva las marcas de impacto junto a la raqueta.

- **Carrera de NXO rival desde movimientos-6 (17-12-2026, usuario).** `run` de `nxo-front` sale ahora de `Nxo/rival/hd/nxo-rival-movimientos-6.png` (la misma hoja que ya usa `dash`); `build-hd` la elige con una regla propia para `nxo-front`. `nxo-rival-movimientos-2.png` se retiró a `frontend/_temp/respaldo_oficial/Nxo/2026-12-17-limpieza-rival/`. Se regeneró con `node tools/build-hd.mjs nxo-front --clip=run --no-old --stand=150` (8 cuadros, celda 150 × 161). La escala de partido `run: 1.2` de `sheets.ts` no cambió. Lo que dicen más arriba sobre `movimientos-2` quedó reemplazado por esta nota.
- **Carrera de NXO rival de vuelta a movimientos-2 (17-12-2026, usuario).** Llegó una `nxo-rival-movimientos-2.png` nueva (pelo negro, el de NXO; la 6 tiene el pelo café): se quitó la regla de `build-hd` y `run` vuelve a salir de `movimientos-2` (`node tools/build-hd.mjs nxo-front --clip=run --no-old --stand=150`, celda 152 × 160, 12 fps). Luego (usuario: "movimientos-6 ya no aplica para el rival") `dash` también sale de `movimientos-2` (regla en `build-hd`, celda 152 × 160, 12 fps) y `nxo-rival-movimientos-6.png` se retiró a `frontend/_temp/respaldo_oficial/Nxo/2026-12-17-limpieza-rival/`.

Los cuadros 6, 7 y 8 de la derrota (`nxo-rival-movimientos-7.png`, `defeat.webp`) muestran a NXO de rodillas sin nube sobre la cabeza.

Hojas 1, 2 y 3 nuevas del 12-11-2026 (las anteriores están en `_temp/respaldo_oficial/Nxo/rival/` con el sufijo
`-antes-new`; la 2, `-antes-new-12-11-2026`). La hoja 4 y el INFERNO no cambiaron. Tiras en WebP (sección 0.4).

- Hoja 1 (1536×1024, fondo verde): ya no se espeja entera (`FLIP_SHEETS` vacío). Se espejan solo las filas 1
  `idle`, 4 `victory` y 8 `defeat` (`flipRows` en `characters.mjs`), que llegan con la raqueta a la derecha de la imagen. Las carreras
  (filas 2, 3, 5, 6 y 7) corren hacia la derecha de la imagen, como pide el contrato, pero con la raqueta en la mano
  izquierda; espejarlas las haría correr al revés. Por eso, al correr, el rival lleva la raqueta en la otra mano y
  puede verse el cambio de mano al pasar de la frenada al reposo. Para arreglarlo hay que pedir esas filas otra vez
  con la raqueta a la izquierda de la imagen.
- La derrota (fila 8) ya termina de rodillas con la raqueta en el suelo, y la victoria (fila 4) acaba en una pose
  fija: las dos salen bien en el partido y en la tarjeta del resultado.
- Hoja 2 (1254×1254, celda 156,75, fondo verde): raqueta a la izquierda de la imagen, sin espejo. Frames clave
  iguales a los de espaldas (sección 5). `serveRacket` medido de nuevo.
- Hoja 3 (1536×1024, fondo verde): filas en el orden del contrato, sin espejo. En `dive-right` el alcance máximo
  está solo en el frame 4 (en el 5 la raqueta ya queda detrás); en `dive-left`, en los frames 4-5. Coincide con
  `LUNGE_CONTACT_S`. Dos frames tocan al de la fila de abajo y llevan corte a mano (`cutAt` en `characters.mjs`): fila 2 frame 7
  (y = 284) y fila 5 frames 4 y 5 (y = 668). En los frames 4 y 5 del aturdido queda una mancha de 1-2 px del pelo
  del salto de abajo entre los pies.
- Hoja 4, fila 1 (`serve-bounce`): llega espejada y se espeja solo esa fila (`flipRows` en `characters.mjs`). El pack usa
  `BOUNCE_FRONT` (bota con la raqueta, a la izquierda de la imagen).
- ULTI completa (`pj-nxo-rival-ulti.png`, 12-11-2026): fila 6 (`pickup`) no cumple la mano: en los frames 3-8 la
  raqueta queda a la **derecha** de la imagen (mano izquierda) y en el 9 vuelve a la izquierda, así que al terminar
  de recogerla se ve un cambio de mano. El resto de filas cumple. Para arreglarlo hay que pedir esa fila otra vez.
- INFERNO antiguo (respaldo): ya trae la raqueta en la mano derecha, se cortaba sin espejo (solo marca
  `view: front` en el JSON). Con `flip` se espejaría cada frame y cambiarían los frames clave: mejor pedir la hoja
  bien.

**MAI rival EN ALTA (17-11-2026, instalada).** Imágenes en `Mai/rival/hd/` con la numeración de siempre (`mai-rival-movimientos-1..12`,
`-golpes-1..8`, `-reacciones-1..3`, `-extras-1..3`, `-ulti-1..6`). Cortadas con `node tools/build-hd.mjs mai-front` (25 tiras en
`mai-front-v2/`, ≈ 16,4 MB de memoria gráfica) y `--ulti` (6 tiras en `mai-front-inferno/`, ≈ 4,5 MB); alto de pie 150, como NXO rival.
Conectada en `NxoActor.ts` (`PACKS['mai-front']`, clave `maif`, sin bote ni `serve-toss`: `ownToss: false`).
- **Arranque del pack:** `build-hd` solo actualiza JSON que ya existen; como Mai rival nunca pasó por `build-moves`, sus
  `mai-front-{sprites,hits,move,special,extra}.json` se crearon UNA vez copiando los de `nxo-front` (mismos clips, fps y frames clave) y
  quitando los clips sin imagen (`run-left`, `wait`, `serve-bounce`, `serve-toss`, `dropshot`, `intro`, `greet`, `walk`). Desde ahí
  los regenera `build-hd`. El `mai-front-sprites.json` antiguo y sus tiras quedaron en `_temp/respaldo_oficial/Mai/rival/antes-hd-2026-11-17/`.
- **`run-left` ya no es necesaria:** el getter `v2` de `NxoActor` mira `dive-right` (todos los packs nuevos la traen).
- **Imágenes de otro tamaño (17-11-2026):** `movimientos-9` llegó de 2512 × 1680 y `-10..12` de 1024 × 685. `build-hd` ahora corrige la
  escala de los clips que copian la de otro (`SCALE_AS`: estiradas, aturdido, derrota; y los de carrera con `run`) por la proporción de
  anchos de la imagen. Antes la estirada a la derecha salía 1,5 veces más grande y la de la izquierda casi a la mitad. Para que se
  aplique a un clip ya cortado hay que borrar su tira antes de volver a correr `build-hd` (si no, la tira vieja manda el tamaño).
- **`serveRacket`** (`mai-front-hits.json` y el registro): normal dx −22 z 127, con efecto dx 20 z 157, medidos a ojo sobre el frame 5.
- **Pendiente (fuera de contrato):**
  - `mai-rival-movimientos-8` (`walk`) llegó IDÉNTICA a `golpes-8` (el remate potenciado): no se instaló (respaldo con el nombre
    `…-DUPLICADO-de-golpes-8.png`). Sin `walk`, el juego usa la carrera. Hay que pedir la caminata y volver a correr `build-hd`.
  - `golpes-5` (`serve`): el contacto (destello) está dibujado en el frame 6, no en el 5 del contrato. El juego golpea en el 5 (raqueta
    detrás de la cabeza). Redibujar ese saque con el contacto en el frame 5 y volver a medir `serveRacket`.
  - Las poses viejas de la tarjeta del resultado (`MAI_END`, `mai-front-end/`) ya solo se usan si el pack no cargó.

- **Hojas nuevas del 12-11-2026** (hoja 1, hoja 2 e INFERNO; las anteriores en `_temp/respaldo_oficial/Mai/rival/` con el sufijo
  `-antes-new`). Hojas 3 y 4 siguen siendo las del 10-11-2026, de dibujo viejo.
  - Hoja 1 (1536×1024, verde): derrota (fila 8) termina de rodillas con la raqueta en el suelo; victoria (fila 4)
    estable. **Incumple el contrato en la fila 2 (`run`)**: corre hacia la izquierda de la imagen, igual que la fila 6
    (`run-left`), y el contrato pide `run` hacia la derecha. Las filas 3 y 7 sí corren a la derecha. Cuando se procese
    el pack hay que pedir la fila 2 otra vez o espejarla (con la raqueta quedaría en la otra mano, como en el rival NXO).
  - Hoja 2 (1254×1254, verde): cumple. Raqueta a la izquierda de la imagen, filas en orden, destello de impacto
    en los mismos frames que NXO.
  - INFERNO (2172×724, verde): 9 frames en una fila, raqueta a la izquierda de la imagen, sin pelota. Cumple.
  - Hoja 2 e INFERNO solo quedan guardados: el juego aún no los lee.
- Excepción (11-11-2026): la **tarjeta del resultado** (`MatchEndScene`) usa ya la hoja nueva 1 de Mai rival para sus
  3 poses: filas 1 `idle`, 4 `victory` y 8 `defeat`. `node tools/build-end-poses.mjs` las corta (croma verde + gorra con
  `keep-enclosed-green`) en `public/assets/characters/mai-front-end/{idle,victory,defeat}.webp` (8 frames de 192 × 128;
  WebP desde el 12-11-2026, el script convierte con `convert-image.mjs` y borra el PNG).
  La escena mide la silueta de cada tira para el alto y los pies (sin JSON). Cuando se procese el pack `mai-front`
  completo, se puede quitar esta excepción (`MAI_END` / `endPosesFor` en `MatchEndScene.ts`).

### Efectos de carga ("cargando golpe")

No son hojas de personaje: son el aro que aparece en el suelo bajo el jugador (y bajo el rival, en red) mientras se mantiene
la carga de un golpe; la barra de potencia sobre la cabeza no cambia. Hay tres con sprites (se compran en la Tienda; Nxo trae
el de fuego y Mai el de tulipán) y el clásico, que se dibuja por código (`MatchScene` + `fx/shotFx.ts`) y es de todos.

| Id | Fuente (`frontend/art/cargando/`) | Hoja que carga el juego | Celda | Fondo de la fuente |
|---|---|---|---|---|
| `fire` | `cargando-fuego.webp` → `cargando-fuego.png` | `public/assets/charge-fire.webp` | 256×236 | transparente |
| `energy` | `cargando-energia.png` | `public/assets/charge-energy.png` | 256×230 | transparente |
| `tulip` | `cargando-tulipan.webp` → `cargando-tulipan.png` | `public/assets/charge-tulip.webp` | 256×256 | transparente |

Contrato de la fuente: 10 frames en 5 columnas × 2 filas, en orden de lectura. El efecto **nace** (frame 1), **crece** hasta su
máximo (frames 6-7) y **se disipa** (frame 10). El aro tiene que estar en el mismo sitio en todos los frames. Dejar aire entre
frames y fondo transparente.

- **Fuego y tulipán (11-11-2026):** fuentes nuevas en `.webp` (las anteriores están en `art/cargando/Old/`). La herramienta
  lee PNG y el juego carga webp. Para `<nombre>` = fuego / tulipan e `<id>` = fire / tulip:
  `node tools/convert-image.mjs art/cargando/cargando-<nombre>.webp art/cargando/cargando-<nombre>.png` →
  `node tools/build-charge-fx.mjs <nombre>` →
  `node tools/convert-image.mjs public/assets/charge-<id>.png public/assets/charge-<id>.webp` (y se borra el `.png` de
  `public/assets`). `convert-image.mjs` usa Chrome headless (Node no lee ni escribe webp). Energía sigue en `.png`.

- Se generan con `node tools/build-charge-fx.mjs [fuego|energia|tulipan]` (sin argumentos, las tres). A diferencia de las bolas
  del INFERNO, no se centra cada frame: todos comparten recorte y ancla (el centro del aro = los pies). La herramienta imprime
  el ancho de la celda, la altura del ancla (`anchorFy`) y la proporción del aro (`ringFill`); esos números van en `CHARGE_ART`
  (`src/fx/chargeFx.ts`). Si se cambia una fuente, regenerar y actualizar `CHARGE_ART`.
- Uso en el partido: la carga 0-100 % recorre los frames 1-6; al 100 % late entre los frames 6, 7, 6 y 5; al soltar se
  disipa con los frames 8-10 (`ChargeSpriteFx`). Fuego y energía se pintan con luz aditiva; el tulipán, normal.
- Para añadir un efecto nuevo: su id en `domain/chargeFx.ts` (`CHARGE_FX`), su fuente en `art/cargando/`, una entrada en
  `SHEETS` de la herramienta y en `CHARGE_ART`, y su ítem `charge:<id>` en `domain/shopCatalog.ts`.

### Bolas de la ULTI con rastro (tulipán)

Tampoco son hojas de personaje: son la bola que vuela con la ULTI (poder `tulip`, ítem `inferno:tulip`). A diferencia de las
demás bolas (fuego, hielo, viento, rayo: una hoja cuadrada de 192 px por frame, centrada en su cuerpo), la del tulipán trae
**dos hojas**: la bola (cabeza de la estela de pétalos) y su **rastro**, que el juego pinta detrás de la bola en el mismo
frame, sitio y giro.

| Fuente (`frontend/art/inferno/`) | Hoja que carga el juego | Celda |
|---|---|---|
| `inferno-ball-tulipan.png` | `public/assets/inferno-ball-tulip.png` | 384×174 |
| `inferno-ball-tulipan-rastro.png` | `public/assets/inferno-ball-tulip-trail.png` | 384×174 |

Contrato de las fuentes: las dos del mismo tamaño, 10 frames en 5 columnas × 2 filas (rejilla uniforme, en orden de
lectura), fondo transparente, la estela en horizontal con la **cabeza a la derecha** y la cola a la izquierda. El rastro va
dibujado en el mismo sitio que la bola en cada celda. El efecto nace (frame 1), crece (frames 5-7) y se disipa (frame 10).

- Se generan con `node tools/build-trail-ball.mjs [tulipan]`. No se centra cada frame: los frames de las dos hojas comparten
  recorte y ancla (la cabeza = donde va la pelota). La herramienta limpia la bruma blanca y los grises oscuros sin color, e
  imprime la celda y el ancla (`originX`, `originY`), que van en `TULIPBALL_ART` (`src/fx/InfernoFx.ts`).
- En el juego (`BALL_ART.tulip`): la animación recorre en vaivén los frames 4-7 (`seq`), el dibujo se gira 90° (`rot`) para
  que la cola quede contra el avance, y no lleva la estela de siluetas por código (`ghosts: false`).
- Para otra bola con rastro: sus dos fuentes en `art/inferno/`, una entrada en `SHEETS` de la herramienta y en `BALL_ART`.

## 7. Cambiar una hoja o añadir hojas nuevas

Cambiar una hoja con el mismo orden de filas:

1. Compararla con este contrato: rejilla, fondo, mano, frame 1 de pie y las filas en su orden. Si una fila no
   cuadra, no instalarla: pedirla otra vez o adaptar el registro de filas de ese personaje en la herramienta (y
   aquí).
2. Mover la anterior a `_temp/respaldo_oficial/<Personaje>/` y dejar la nueva con el nombre exacto.
3. Regenerar su pack (sección 3), leer el log, mirar las tiras y pasar `npx tsc --noEmit` y `npm run build`.
4. Comprobar que los demás packs no cambian (`git status` de sus carpetas de tiras y sus JSON).

Cambiar una sola fila: `node tools/paste-row.mjs <hoja.png> <fila 1-8> <nueva.png> <cols> <rows> [frames] [feet] [height]`
pega una animación suelta (frames en cuadrícula) en esa fila, a la escala y la línea de pies de su frame 1 actual.
Deja el fondo en verde puro, así que sirve para hojas de fondo verde. Antes, copia la hoja a `_temp/respaldo_oficial/<Personaje>/`
(`-antes-filaN`).

Añadir una hoja (5, 6…):

1. Definir antes sus filas en la sección 5, con las mismas reglas (8 filas × 8 frames).
2. En `tools/characters.mjs`: añadir la hoja a `rows` y a `cols` del personaje (`ROWS_NXO` / `ROWS_MAI`). En
   `tools/build-moves.mjs`: ampliar los bucles `[1, 2, 3, 4]` (corte y escala) y poner en `REF` la fila de referencia
   de la hoja, una con el frame 1 de pie.
3. Añadir los clips nuevos al JSON `extra` (bloque `write(PFX + 'extra', …)`) con fps, bucle y fotogramas clave.
   `NxoActor` carga solos todos los clips de `extra`, pero el juego solo reproduce los que algún código llama
   (`emote(nombre)` o un estado nuevo).

Personaje nuevo: las mismas 4 hojas, la ULTI y la mirada, con este contrato. Pasos:

1. Dejar las hojas en `public/personajes/<Personaje>/` (y `rival/` para la vista de frente) con el patrón `pj-<id>-1..4.png`, `pj-<id>-ulti.png`.
2. Añadir una entrada en `tools/characters.mjs` (copiar la de `nxo` o `mai` y ajustar; los campos están explicados arriba del archivo).
3. `node tools/build-moves.mjs <id>` y `node tools/build-ulti.mjs <id>`, revisar el log y las tiras.
4. En el juego: una entrada en `PACKS` (`NxoActor.ts`), su JSON en `sheets.ts` y el personaje en `catalog.ts`.



## 8. Pendiente de arte (hojas por redibujar)

**Caminata de entrada del elenco actualizada.** Nxo, Mat, Mai, Jun, Isa, Rin, Zac, Net, Flo y Gus ya tienen `walk-intro` aplicado para Rival y Jugador. Para nuevos personajes, usar `Nxo/rival/hd/nxo-rival-extras-1.png` como referencia de estilo y movimiento; crear una hoja Rival (`<id>-rival-extras-1.png`) y espejar cada cuadro conservando el orden para Jugador (`<id>-extras-1.png`). Mantener ocho poses distintas en rejilla 4 × 2, alternar claramente los pasos entre filas y balancear brazo y raqueta con el paso. Para cada personaje, tomar también su diseño y hoja frontal como referencia de identidad.

**Gus (03-12-2026).** Las hojas fuente de reposo en guardia son `Gus/jugador/gus-movimientos-1.png` y
`Gus/rival/hd/gus-rival-movimientos-1.png`. Cada una tiene ocho cuadros en 4 × 2, con croma verde y la raqueta en la derecha.
El retrato `gus_portrait_v4.webp` define el uniforme crema y burdeos, la gorra al revés y el pelo canoso.
En ambas carpetas, `movimientos-2` es la carrera en bucle hacia la derecha y `movimientos-3` es la frenada hacia ese mismo
lado, con polvo en los apoyos y regreso a la guardia. Las cuatro hojas miden 1536 × 1024 y tienen ocho cuadros en 4 × 2.
`movimientos-4` es la celebración de partido ganado, con salto corto, raqueta levantada en la derecha y puño izquierdo en alto
en el cuadro final. `movimientos-5` empieza corriendo a la derecha, frena con polvo en los cuadros 2–5 y sale corriendo a la
izquierda en los cuadros 7–8. Las dos animaciones tienen hojas de frente y de espaldas con la misma rejilla y croma.
`movimientos-6` es el dash en bucle hacia la derecha, con el cuerpo inclinado y trazos celestes detrás. En `movimientos-7`,
Gus baja la raqueta en la mano derecha, se arrodilla y mantiene la cabeza baja en la pose final. Las dos animaciones
tienen ocho cuadros HD por vista.
**Jugador.** `Gus/jugador/` contiene las 32 hojas base (10 movimientos, ocho golpes, cinco reacciones, tres extras y seis clips
de ULTI), además de `combo-precision-hold.png` y `gus-golpe-helicoptero.png`. Las hojas nuevas se generaron con ImageGen a
partir de la guardia de Gus y las poses de NXO, con cámara de espaldas, uniforme crema y burdeos, y raqueta burdeos con cordaje
claro en la mano derecha. Se pidió que la caminata y las estiradas con levantada conservaran la escala de la guardia, que las
poses de espera de los golpes quedaran limpias y que las hojas de ULTI respetaran la salida y la recogida de la raqueta.
Las horizontales tienen ocho cuadros de 4 × 2 a 1536 × 1024. `gus-ulti-2` a `gus-ulti-6` tienen nueve cuadros de 3 × 3 a
1024 × 1536. Precisión es un solo cuadro. La fuente de ¡A LAS ESTRELLAS!, `frontend/art/gus-aturdido-espaldas.png`, tiene tres
giros en una fila de celdas cuadradas con croma verde.

En ambos saques el destello de contacto aparece en el cuadro 5.
`gus-golpes-8` sigue los ocho cuadros del remate potenciado de NXO: carga agachada, salto, impacto en el cuadro 5, aterrizaje en el 7 y vuelta a la guardia.
`node tools/build-hd.mjs gus --clip=smash-power --no-old --stand=190` genera la tira `gus-v2/smash-power.webp` con celdas de 202 × 268 a 14 fps.
En `gus-ulti-1`, los cuadros 4 a 8 siguen la secuencia de NXO:
carga alta limpia en el 4, estela en el 5, destello en el 6, giro con estela en el 7 y remate sin estela en el 8.
El impacto del juego sigue en el cuadro 7. Regenerar la tira con `node tools/build-hd.mjs gus --ulti --clip=inferno-swing --no-old --stand=190`.
En los pelotazos `extras-2` y `ulti-2`, Gus queda sin raqueta desde el cuadro 3. En `ulti-6`, la
raqueta aparece junto al zapato derecho en el cuadro 3 y Gus toma el mango en el 4. La raqueta del juego se oculta desde el
cuadro 3 en ambas vistas.

**Muestra de rival.** `Gus/rival/hd/gus-rival-golpes-1.png` muestra la derecha de frente para revisión. Se generó a partir
de la guardia frontal, la derecha de Gus Jugador y la referencia frontal de NXO. Gus carga con la raqueta a la izquierda de
la imagen, hace contacto en el cuadro 7 y cruza la raqueta al terminar. La carpeta también contiene las demás hojas de
movimientos, golpes, reacciones, extras, ULTI, Precisión y Tornado usadas en cancha.

**Integración.** Gus se reclama en el nivel 30 del Pase de Batalla y se equipa en CAMBIAR PERSONAJE. El tramo Premium añade
el color Dorado. Las cuentas que ya habían reclamado el premio reciben lo que les corresponde al cargar su perfil. Las
vistas `gus` y `gus-front` se cargan desde el catálogo. Regenerar sus tiras base con `node tools/build-hd.mjs <pack> --no-old`,
las de ULTI con `node tools/build-hd.mjs <pack> --ulti --no-old` y Tornado con
`node tools/build-helicopter-rival.mjs <back|front> gus`. Las dos fuentes de ¡A LAS ESTRELLAS! se convierten de verde croma
a tiras WebP transparentes de 1536 × 512, con altura visible de 374 px de espaldas y 352 px de frente.
El centro del cordaje en el cuadro 5 se midió en `{dx: 21, z: 161}` y `{dx: 38, z: 145}` para los dos saques de jugador,
y en `{dx: -21, z: 170}` y `{dx: -18, z: 167}` para los de rival.
Gus se dibuja en cancha al 116 % de la escala base en ambas vistas, incluido Tornado y ¡A LAS ESTRELLAS! El reposo
de espaldas se normaliza primero para igualarlo a la escala de sus otras tiras. El saque usa el mismo factor al ubicar
el contacto en el cordaje.

**JUN (25-11-2026).** Se desbloquea en el nivel 30 del Pase de Batalla y se equipa en CAMBIAR PERSONAJE. El premio Premium incluye su color Dorado. Al cargar un perfil que ya reclamó el nivel 30, `bpGrantClaimedItemsInPlace` entrega los ítems que falten según el tramo reclamado. Sus dos vistas están en el catálogo de personajes y su retrato WebP se carga desde `characters/portrait.ts`. La pasiva de Jun es Resistencia.

Anotado el 12-11-2026. Ninguna de estas hojas se instala hasta que cumpla el contrato (�4 y �5); mientras tanto el juego sigue con lo que ya tiene.

| Hoja | Qu� falta | Qu� desbloquea |
|---|---|---|
| **Mai de espaldas, hoja 3** (`Mai/pj-mai-3.png`) | Una animaci�n por fila, en el orden de NXO: 1 estirada der � 2 estirada izq � 3 recuperaci�n der � 4 recuperaci�n izq � 5 aturdido � 6 punto ganado � 7 punto perdido � 8 espera. Hoy el aturdido est� en la fila 4, no hay recuperaci�n izquierda y la fila 7 es un salto sin uso. | Borrar `MAI_LEGACY_MOVES` de `tools/characters.mjs` (parte de la hoja 3: `derived`, `scaleAs`). |
| **Mai de espaldas, hoja 4** (`Mai/pj-mai-4.png`) | 8 columnas (hoy 9) y las filas 1 y 2 como bote y lanzamiento del saque. | Quitar `bounce: null` de Mai en `NxoActor.ts` y el resto de `MAI_LEGACY_MOVES`. |
| **Mai rival, hoja 3** (`Mai/rival/pj-mai-rival-3.png`) | Igual que la de espaldas: hoy las filas 1 a 3 son una sola secuencia (se lanza, se arrastra, aturdida, se levanta) en vez de una animaci�n por fila. | Procesar el pack `mai-front` con `build-moves.mjs mai-front` y conectarlo (`NxoActor.ts`, `sheets.ts`). |

Por confirmar (puede no requerir redibujar):
- **Mai rival, hoja 1, fila 2 (`run`):** según la §6, corre hacia la izquierda de la imagen igual que `run-left` (el contrato pide `run` hacia la derecha). Pedir esa fila otra vez o espejarla (con la raqueta en la otra mano, como en el rival NXO).
- **Mai rival, ULTI, fila 2 (ulti-hit, frame 2) - corregido (12-11-2026):** la hoja traía la raqueta dibujada en el suelo a los pies de Mai; la escena ya dibuja la raqueta suelta (MatchScene.loseRacket), así que se veía doble. Se borró esa raqueta de pj-mai-rival-ulti.png (solo ese frame; la hoja original está en _temp/respaldo_oficial/Mai/rival/pj-mai-rival-ulti.antes-raqueta-suelo.png) y se regeneró con node tools/build-ulti.mjs mai-front (la celda pasó de 160 a 159 px de ancho). Regla para hojas nuevas: en ulti-hit la mano queda vacía desde el frame 3 y NO se dibuja la raqueta en el suelo (la pone el juego).
- **Mai rival, hoja 2:** en derecha y rev�s la raqueta cruza al lado derecho de la imagen en el impacto (frames 6 y 7). Comprobar que es el lado correcto para el rival.
- **Mai rival, hoja 4:** las filas 1 y 2 no se distinguen bien como bote y lanzamiento del saque.

Las hojas 1 de Mai rival y de espaldas, la 2 de espaldas y la ULTI de los cuatro packs ya cumplen.

- (20-11-2026, usuario) ESTIRADAS: el juego muestra solo los cuadros 1-5 de dive-right / dive-left (hasta tocar el suelo) y sigue con recover-* desde su cuadro 2 (`DIVE_CUT` / `RECOVER_FROM` en NxoActor). Los cuadros 6-8 (tirado en el suelo) solo se usan con la BOLA DE ENERGÍA (`diveHold`). Al rehacer una estirada, lo importante son los cuadros 1-5.
- (20-11-2026) Si una hoja de estirada nueva ya termina de pie (sus cuadros 6-8 son la levantada), agregar su clip a `DIVE_SELF_RECOVER` en NxoActor: se ve entera y no usa recover-*. Hoy: NXO de espaldas, dive-left.
- (20-11-2026) NXO de espaldas: dive-right y dive-left nuevas (movimientos-9 / -10) traen la levantada; las dos en `DIVE_SELF_RECOVER`. recover-right / recover-left ya no se usan en NXO de espaldas.
- (20-11-2026) NXO de espaldas ya NO tiene recover-right / recover-left (fuera de nxo-extra.json; hojas movimientos-11/-12 en _temp/respaldo_oficial/Nxo/). Sus estiradas 9 y 10 traen la levantada.
- (20-11-2026) MAI de espaldas igual que NXO: dive-right / dive-left nuevas (movimientos-9 / -10) con levantada, en `DIVE_SELF_RECOVER`; sin recover-* (hojas 11/12 en _temp/respaldo_oficial/Mai/).
- (20-11-2026) MAI RIVAL (mai-front): dive-right / dive-left nuevas con levantada, en `DIVE_SELF_RECOVER`; sin recover-* (hojas 11/12 borradas). Falta NXO rival.
- (20-11-2026) NXO RIVAL (nxo-front) igual: estiradas nuevas con levantada, sin recover-* (hojas 11/12 borradas). Desde hoy NINGUN personaje usa recover-right / recover-left: las estiradas (movimientos-9 / -10) traen la levantada en los cuadros 6-8 y van en `DIVE_SELF_RECOVER`.

## 9. Efectos del juego: hoja chica o código (09-12-2026)

**Por qué.** Los sprites pesados se están cambiando por efectos hechos en código o por hojas chicas de efectos, para bajar el peso del APK y la
memoria del teléfono. Esta sección dice cuáles van por cada vía y cómo añadir uno. Los personajes (hojas de movimientos, ULTI, HD) siguen
las secciones 1 a 8.

**Cuándo hoja y cuándo código**
- **Hoja** si es un dibujo con forma propia que se anima igual cada vez (impacto, polvo, escudo, reloj). Es ADD sobre negro (la luz se suma), sin alfa.
- **Código** si es geometría simple o depende del vuelo, del color o del tamaño (aros, chispas, estelas, humo, líneas de velocidad, sombras).
- **Nunca un `Graphics` por cuadro para algo que no cambia**: Phaser lo vuelve a triangular entero en cada cuadro (medido: 25-32 % de la CPU del
  partido). Lo fijo se hornea a textura: `ui/bakeGfx.ts` (`bakedImage`) o un `RenderTexture` (como `fx/NetView.ts`).

**Efectos con hoja (todos WebP, cuadros en rejilla 4 × 2 salvo que se diga; fuente PNG en `frontend/art/`)**

| Efecto | Archivo en `public/assets/` | Cuadros (celda, fps) | Código | Fuente y herramienta |
|---|---|---|---|---|
| Golpe normal | `fx/golpe-impacto.webp` | 8 (256, 26) | `fx/shotFx.ts`: `HIT_FX`, `queueHitFx`, `playImpact` | respaldo en `_temp/respaldo_oficial/fx/` |
| Saque y SMASH simple | `fx/saque-impacto.webp` | 8 (320, 24) | `fx/shotFx.ts`: `SERVE_FX`, `playServeImpact` | ídem |
| SUPER SMASH (impacto) | `fx/super-smash-impacto.webp` | 8 (384, 20) | `fx/LobMarker.ts`: `SS_FX`, `superSmashFx` | ídem |
| Polvo del salto del SUPER SMASH | `fx/super-smash-salto.webp` | 7 (512 × 192, 130 ms) | `fx/defensiveFx.ts`: `SUPER_SMASH_DUST`, `superSmashTakeoff` (cuadros 1 y 2 detrás del personaje) | ídem |
| Aturdir | `fx/aturdir-impact.webp` + `-blue/-green/-violet` | 8 (320, 18) | `fx/ImpactFx.ts`: `STUN_*`, `stunImpactFx` (ULTI ×1,4) | `art/aturdir-impact.png`; `build-stun-fx.py` |
| Golpe del COMBO (los 4) | `fx/combo-impact.webp` | 8 (384, 20) | `fx/ImpactFx.ts`: `COMBO_FX`, `comboImpactFx`; `MatchScene.comboImpact` | `art/combo-impact.png` |
| Rebote en el suelo | `fx/rebote-suelo.webp` | 8 (384 × 139, 24) | `fx/ImpactFx.ts`: `BOUNCE_FX`, `bounceImpactFx` (solo suelo) | `art/ball-impact-suelo.png`; `build-bounce-fx.py` |
| Impacto del DEFENSIVO | `fx/defensivo-impact.webp` | 8 (384, 20) | `fx/ImpactFx.ts`: `DEF_FX`; `MatchScene.defensiveFxUntil` (solo si el golpe es del DEFENSIVO) | `art/defensivo-impact.png` |
| Aterrizaje (SUPERSALTO; la VOLTERETA se quitó, cambio 985) | `fx/aterrizaje.webp` | 8 (384 × 268, 20) | `fx/defensiveFx.ts`: `LANDING_FX`, `jumpLand` | `art/aterrizaje-impact.png`; `build-landing-fx.py` |
| Golpe con ESPECIAL | `fx/especial-impact-<gold,red,blue,green,violet,white>.webp` | 8 (256, 24) | `fx/ImpactFx.ts`: `SPECIAL_*`, `specialImpactFx` | `art/especial-impact.png`; `build-special-fx.py` |
| Golpe con ULTI | `fx/ulti-impact-<color>.webp` | 8 (288, 22; ×1,5) | `fx/ImpactFx.ts`: `ULTI_*`, `ultiImpactFx` | `art/ulti-impact.png`; `build-special-fx.py` |
| Cargando golpe (todos, estructura nueva) | `charge-<id>.webp` | 8 en 2 × 4 (360 de ancho; alto en `CHARGE_ART`; 8 fps en bucle) | `fx/chargeFx.ts`: `CHARGE_ART.time`, `ChargeSpriteFx` | `art/cargando/cargando-time.png`; `build-charge-sheet.py time` |

Los demás cargando (`charge-*.webp`, 10 cuadros en 5 × 2, `build-charge-fx.mjs`), el polvo del despegue de Tornado, la carga de Huracán y el
¡A LAS ESTRELLAS! siguen como están descritos arriba. Los cargando se irán rehaciendo con la estructura nueva (2 filas × 4 cuadros): llega la hoja a `frontend/art/cargando/cargando-<id>.png`, se corre `python tools/build-charge-sheet.py <id>` (`--bg green|black|alpha`) y se pega lo que imprime en la entrada de `CHARGE_ART` junto con `loop: { frames: 8, fps: 8, start: 0.8, grow: 1, outS: 0.25 }` (`fx/chargeFx.ts`); el código ya no se toca. Falta rehacer: fuego, energía, hielo, tulipán, rayo, viento, sombra, luz y glitch.

**Colores por poder.** El tono se cambia con Pillow (HSV, el negro y el blanco no cambian) y el color de cada poder está en las tablas
`STUN_LOOK`, `SPECIAL_LOOK` y `ULTI_LOOK` de `fx/ImpactFx.ts`: fuego rojo; hielo y energía azul; viento y ultra verde; sombra y tulipán violeta; rayo y
helicóptero blanco; default blanco en el ESPECIAL y dorado en la ULTI; luz, huracán y ráfaga dorado. **No** teñir con `setTint`: con ADD sobre un naranja
queda apagado. Kraken, dragón, paint, prism y comet conservan su `smashStrikeFx` por código.

**Memoria.** Las hojas de color de aturdir, ESPECIAL y ULTI se piden en `MatchScene.preload` solo para tus poderes equipados; las demás, la primera
vez que hacen falta (`lazySheet` en `ImpactFx.ts`; esa primera vez cae al dibujo de antes). Las demostraciones de PERSONALIZAR y la Tienda
cargan todas con `queuePowerDemoFx` (`fx/powerDemo.ts`) y las liberan al salir.
Los retratos de los personajes y el fondo del menú (~60 MB) los libera `MatchScene` cuando la pantalla VS ya se quitó (quedan los de quienes juegan) y los vuelven a pedir el preload de `Menu`, `Matchmaking`, `LanSearch` y `Eventos` (`queuePortraitLoads` carga solo los que faltan): una pantalla nueva que dibuje retratos y se pueda abrir justo después de un partido tiene que llamarla en su `preload`.

**Efectos por código (no llevan hoja)**
- Aro y brillo del cargando CLÁSICO (`fx/shotFx.ts`) y el aro de carga de fallback.
- Rastro y estelas de la pelota (`fx/ballTrailFx.ts`, `SmokeTrail`), humo y fuego del ESPECIAL y de las pelotas del INFERNO por elemento
  (`fx/smashElementFx.ts`, `InfernoFx.ts`; kraken, dragón, paint, prism y comet con `smashStrikeFx`) y las explosiones de poder por elemento
  (`fx/elementImpactFx.ts`: hielo, viento, rayo, sombra, luz, cometa, dragón).
- Líneas de velocidad, chispas y aro del SAQUE EXACTO (`playPowerServeFx`, imágenes `fx-glow`), marca oscura del bote, sombras, onda del DASH
  (`fx/dashFx.ts`), portal del DESTELLO, humo de la SOMBRA, grietas del aterrizaje (`jumpCrack`), niebla del aturdido (`fx/stunFog.ts`),
  confeti y textos flotantes.
- Si falta una hoja, cada efecto de hoja cae a su dibujo por código de antes (aro y estrellas, aros del salto, etc.).

**Añadir un efecto nuevo, en orden**
1. Pedir la hoja: 8 cuadros en 4 × 2 sobre NEGRO (ADD), 2048 × 1024, centrado y con margen. Si necesita alfa (no ADD), sobre verde croma.
   Dejarla en `frontend/art/<nombre>.png` (si llega a `public/assets/`, moverla a `art/`).
2. Si reemplaza a otra, respaldar la anterior en `_temp/respaldo_oficial/fx/`.
3. Convertir con Node 20: `node --experimental-websocket tools/convert-image.mjs art/<n>.png public/assets/fx/<n>.webp 0.9 <ancho>`
   (ancho = cuadro × 4; sin la bandera falla con "WebSocket is not defined"). Si el dibujo ocupa solo una franja del cuadro, recortarla con un
   script Pillow como `build-bounce-fx.py`; si tiene variantes de color, como `build-special-fx.py`.
4. Código: constante `{ key, file, frame, frames, fps, scale }`, `queueXxx(load)` en `MatchScene.preload` (y en `queuePowerDemoFx` si la demostración
   de PERSONALIZAR / Tienda también lo dibuja), y una función que cree la animación una vez (`anims.exists`), ponga un sprite en `ADD` con
   profundidad y tamaño por la perspectiva (`project().s`) y lo destruya en `ANIMATION_COMPLETE`. Devolver `false` si falta la hoja para usar el
   dibujo de antes. **Sin preFX ni postFX** y sin tocar los sprites de personaje.
5. Mirar los tres casos del partido (usuario, rival bot, rival online) y las demostraciones.
6. `npx tsc --noEmit` y anotar el cambio en `NOTAS-CLAUDE.txt`.

**Medir el rendimiento.** `_temp/perf/perf-match.mjs` (Chrome + CDP, sin dependencias) juega un 1v1 contra el bot con AUTO y mide cuadros,
llamadas de dibujo, objetos por archivo de origen, memoria de texturas y perfil de CPU: `node --experimental-websocket perf-match.mjs
http://localhost:5173/ 60 salida.json gpu 4`. Con `PERF_HIDE=<archivo|archivo>` oculta objetos para medir cuánto cuestan.

## Peso de las tiras: `tools/recompress-webp.py` (cambio 818, usuario)
La app pesaba ~120 MB y ~70 MB eran tiras de personajes. Pasada final de PESO, desde `frontend/`: `python tools/recompress-webp.py [carpeta…]` (sin
carpetas = todas las de `public/assets/characters/`; `--dry` solo mide). Guarda cada tira con calidad 80 y alfa 70 (Pillow, method 6): ~40 % menos
y a simple vista igual (comparado a 2x, espalda, frente e inferno). Marca cada tira en su EXIF (`Software = rf-q80`) y se salta las ya hechas, así
que no se degrada al repetirlo. Mismo ancho y alto o no escribe. **Después de regenerar un personaje con `build-moves` / `build-ulti` / `build-hd`,
volver a correrlo en sus carpetas.** Los PNG fuente de `public/personajes/` no se tocan. Resultado 12-2026: 62,2 MB → 40,4 MB en tiras.
**Resto de `public/assets` (mascotas, fx, ui, emotes, ambientes, bolas, cargando…):** `python tools/recompress-webp.py --extra` (`--dry` mide). Como ahí hay
transparencias delicadas y brillos ADD, solo cambia un archivo si ahorra ≥ 20 KB y ≥ 25 % y su calidad medida (PSNR sobre el color premultiplicado
por el alfa) es ≥ 35 dB; los WebP sin pérdida (VP8L, a propósito: oddie-quieto, impactos de kraken y dragón, prisma, pintura…) no se tocan salvo con
`--lossless` (~2,6 MB más). Resultado: 25,2 MB → 17,3 MB (154 archivos; 173 quedaron como estaban). Tras rehacer un efecto o una mascota, volver a correrlo.
Los sin pérdida también se recomprimieron (`--extra --lossless`, 12-2026, usuario): 9 archivos, 17,3 → 15,0 MB, sin diferencia a simple vista. Si se vuelve a generar uno de ellos, correr de nuevo `--extra --lossless`.

- **Arranque de la carrera (14-12-2026, usuario).** Desde quieto, `walk-short` (el saltito de pies juntos) se corta en su 4.º cuadro (cae con las piernas abiertas) y va un 35 % más rápido (`WALK_SHORT` en `NxoActor.ts`): ~250 ms y entra al cuadro 1 de la carrera (`movimientos-2`). Antes volvía a quedar de pie (5.º cuadro) justo antes de girar a correr y duraba 417 ms. Si se redibuja `walk-short`, su 4.º cuadro debe seguir siendo el que empuja hacia la carrera.
