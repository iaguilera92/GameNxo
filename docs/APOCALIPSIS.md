# Rareza APOCALIPSIS y su primera ULTI: el METEORITO (13-12-2026, usuario)

**Idea:** una rareza nueva por encima de LEGENDARIA. Cuesta **$199.990 CLP** y sale en la Tienda **una vez por semana**, en un
día al azar. Su primera ULTI es un **meteorito gigante**: ocupa todo el ancho de la pantalla, cae sobre la mitad de la cancha del
rival y la destruye.

**Estado (13-12-2026):** hecho por Kiro (rareza, precio, Tienda y la ULTI con su cinemática). Ver **Hecho** al final. El encargo a
Codex de abajo queda como historia: se usaron las imágenes del usuario (roca, fuego, explosión y cráter).

---

## Encargo a Codex: sprite del meteorito cayendo

Pantalla del juego: vertical, **720 × 1280**. La mitad del rival va de y ≈ 312 (su línea de fondo) a y ≈ 660 (la red). El
meteorito, ya cerca del suelo, debe cubrir los **720 px de ancho**.

| Archivo | Qué es | Formato |
|---|---|---|
| `frontend/public/assets/fx/apocalipsis-meteoro.png` | El meteorito cayendo en bucle: roca encendida con su cola de fuego | 8 cuadros en 2 filas × 4 columnas, imagen de 1536 × 1024 (cada cuadro de 384 × 512), fondo **transparente** |

El código lo mueve de arriba hacia abajo y lo agranda hasta el ancho de la pantalla. La hoja solo anima el fuego y el giro de la
roca en el mismo lugar.

### Prompt (pegar tal cual)

```
Hoja de sprites para un videojuego móvil de tenis en 3D cartoon (vista desde atrás y arriba de la cancha, pantalla vertical).

QUÉ ES: un METEORITO GIGANTE cayendo del cielo, la ULTI más poderosa del juego (rareza "APOCALIPSIS"). Tiene que verse
apocalíptico: una roca enorme de basalto negro con grietas de magma naranja y amarillo encendido, envuelta en fuego, con una
cola larga de fuego, humo oscuro y chispas que sale hacia ARRIBA (viene cayendo desde el cielo hacia la cámara, casi vertical,
un poco inclinado). Un aura roja muy intensa alrededor.

REGLAS OBLIGATORIAS:
1) FONDO TRANSPARENTE (PNG con canal alfa). Sin cielo, sin suelo, sin cancha, sin sombras en el piso, sin texto ni números.
2) Imagen de 1536x1024 dividida en una rejilla de 2 filas x 4 columnas (cada casilla de 384x512 px). Orden de lectura: fila de
   arriba frames 1-4 (izquierda a derecha), fila de abajo frames 5-8.
3) El meteorito está en el MISMO lugar y del MISMO tamaño en los 8 frames: la roca abajo y al centro de la casilla (ocupa casi
   todo el ancho, unos 340 px), la cola de fuego hacia arriba llenando el resto de la casilla. Nada toca los bordes de la casilla.
4) Lo que cambia entre frames: las llamas y el humo se mueven, la roca gira un poco y las grietas de magma laten. Los 8 frames
   forman un BUCLE sin salto (el 8 empalma con el 1).
5) ESTILO: 3D cartoon de juego móvil de acción, contornos oscuros gruesos y limpios, cel-shading con sombras duras, colores muy
   saturados (negro, rojo, naranja, amarillo). Nítido y detallado, sin pixelado ni borroso.
```

Si falla en una regla, pedir que la repita nombrando la regla:
- **Fondo no transparente:** `repítela con fondo transparente (PNG con alfa), sin cielo ni suelo`.
- **Meteorito chico o se mueve de lugar:** `repítela: la roca del mismo tamaño y en el mismo lugar en los 8 frames, casi todo el ancho de la casilla`.
- **Cortado o tocando otra casilla:** `repítela con más aire: nada toca los bordes de su casilla`.

---

## Decidido (13-12-2026, usuario) — encargado a Kiro

- Precio: $199.990 CLP o **13.000** de dinero virtual (juntarlo con paquetes cuesta $209.960: cumple la regla CLP).
- Imágenes en `frontend/public/assets/fx/`: `apocalipsis-roca.png` (roca sin fuego), `apocalipsis-fuego.png` (fuego 2×2 en bucle),
  `apocalipsis-columna.png` (pilar de fuego, 4 cuadros), `apocalipsis-cielo.png` (nubes con grieta, sin rayos),
  `apocalipsis-explosion-1.png` y `-2.png` (explosión de 8 cuadros, 2×2 de 768×512 cada una), `apocalipsis-crater.png`.
  `apocalipsis-meteoro.png` (roca con fuego) queda solo de referencia.
- Secuencia:
  1. Carga igual a la de ENERGÍA, en rojo (`setPalette`), y el mismo impacto al golpear.
  2. La esfera roja de llamas sale disparada al cielo y deja una columna de fuego del doble del ancho del personaje, que se afina.
  3. La pantalla oscurece lento. El personaje queda quieto en el cuadro 8 de `ulti-1`.
  4. Arriba aparece el cielo de fuego, con rayos por código. El meteorito sale de la grieta y cae durante ~4 s hasta ocupar
     todo el ancho. El temblor, las chispas rojas y los rayos aumentan a medida que se acerca.
  5. Impacto: temblor máximo, la explosión de 8 cuadros y el cráter en la mitad del rival. El rival queda aturdido y sin
     raqueta, como con toda ULTI.
  6. Del humo sale un globo hacia nuestro lado mientras vuelve la luz. El último golpe es `smash-power`, con cámara lenta y una
     bola de fuego roja. Luego sigue la devolución normal de ULTI, y el cráter se desvanece por código.

## Plan original (antes de aprobar el sprite)

1. Rareza `apocalipsis` en `domain/shopCatalog.ts` (encima de legendaria, etiqueta APOCALIPSIS) y precio $199.990 CLP.
2. Tienda: aparece una vez por semana en un día al azar (`domain/shopRotation.ts`).
3. ULTI `inferno:apocalipsis`: caída del meteorito, impacto, temblor y la mitad del rival destruida (grietas). Probablemente
   haga falta pedir a Codex también la explosión del impacto y las grietas de la cancha.
4. Regenerar `backend/db/RacketsFuryBD.sql` y `backend/src/game/rules.gen.js` (AGENTS.md).

---

## Hecho (13-12-2026, Kiro)

**Rareza `apocalipsis`** (`domain/shopCatalog.ts`): `ItemRarity` y `RARITY_LABEL` ('APOCALIPSIS', fila 4 de `rarezas`);
`APOCALIPSIS_PRICE = { clp: 199990, price: 13000 }` aplicado en `SHOP_ITEMS` y `POWER_PRICE.inferno`; `isTopRarity()` = legendaria o
apocalipsis (la interfaz la trata como lo más alto: botón dorado, sin VER EN ACCIÓN). Nunca rebaja (`discountable`, CHECK de la BD), nunca
regalo, Pase (`battlePass.mysteryPool`) ni ruleta (solo da especiales); los bots no la llevan (`ai/botKit.ts`).
Marco propio (`ui/rarity.ts`): rojo y negro, fondo negro que arde desde abajo, vetas de magma, brasas y triple halo rojo. La card de la ULTI
en la Tienda (`ShopScene.ultiCardBg('apoc')`): degradado negro y rojo, aro rojo, destello y chispas rojas, el meteorito (roca y fuego que
gira) y la etiqueta **SOLO HOY**.

**Ítem** `inferno:apocalipsis` ('Apocalipsis') y **ULTI** `apocalipsis` en `domain/infernoPowers.ts` (`legendary: true`, desc propia).

**Tienda, un día por semana** (`domain/shopRotation.ts`): `apocalipsisDayOfWeek(semana)` sortea el día (0 = lunes) con la semana de la
liga como semilla; `isApocalipsisDay(now)`: ese día se vende ADEMÁS de las 3 ULTIS que rotan (no les quita espacio). (13-12-2026, usuario: "debemos
verlo en la Tienda y en PERSONALIZAR") En la Tienda tiene su **tarjeta ancha propia** debajo de las ULTIS (`ShopScene.apocalipsisCard`) que se ve
TODOS los días: su día dice SOLO HOY y se compra; los demás, `LLEGA EN N DÍAS` (`apocalipsisInDays`); ya comprada, COMPRADO. En PERSONALIZAR
(PODERES · ULTI) está al final de la lista (orden por rareza) con el meteorito como icono (`addMeteorPreview`, también en la Tienda). El resto de la semana no se
vende (`purchaseOffered` la rechaza con 'not_in_shop'). Es igual para todos y lo calcula igual el servidor (`rules.gen.js`): no va en
`RANDOM_OPS`, que es para lo que el servidor sortea por jugador.

**Cinemática: guion de ULTI LEGENDARIA** (13-12-2026, segunda versión). Va por el mismo camino que HURACÁN y ENERGÍA (`LegendRun`):
- carga de 1,8 s en rojo (`APOCALIPSIS_MATCH_CINE` y `APOC_COL_CHARGE`) y el acercamiento a la pelota;
- guion `logic/EnergyRally.ts` `planApocalipsis` / `APOCALIPSIS` (tiempos);
- en el partido, `MatchScene.apocStart` y `tickApocalipsis`;
- el dibujo, en `fx/apocalipsisCine.ts` (clase `ApocalipsisCine`, movida con el reloj del guion).

Ms desde el fin de la carga:
- **0 · golpe al cielo**: swing de la ULTI, que se queda en el cuadro 8 de `ulti-1` (`holdFollowThrough(7)`). La pelota roja sube y sale por arriba.
  La **columna de fuego** (`apocalipsis-columna`, 4 cuadros de 384 × 1024 a 12 fps, ADD) va de la raqueta al borde de arriba, con el doble del
  ancho del personaje. Aparece con la pelota, se mantiene 0,3 s y se afina (scaleX a 0 en 0,6 s).
- **300 · oscuridad lenta** (1,2 s a negro, por encima de toda la interfaz). Mientras oscurece entra el **cielo** (`apocalipsis-cielo`):
  - va arriba, con todo el ancho, sobre el negro y bajo el meteorito;
  - deriva y gira muy lento, la grieta late con una copia ADD y caen brasas;
  - tiene **rayos por código** (Graphics ADD): rojos 0xff2a12 con centro blanco-rosado, en zigzag con 1-2 ramas, nacen en las nubes y bajan un
    poco hacia afuera. Cada uno dura ~0,15 s (aparece, parpadea una vez y se apaga), con un destello rojo suave en toda la pantalla;
  - escalada: 1 rayo cada ~0,8 s y cada vez más seguidos y varios a la vez a medida que se acerca el meteorito, al ritmo del temblor y las chispas.
- **1300 · el meteorito nace de la grieta** y baja 4 s creciendo hasta todo el ancho (`worldView.width`). Lleva:
  - el fuego en bucle detrás, la roca y su copia ADD que late; gira lento y tiembla;
  - chispas rojas, brasas y humo de estela;
  - temblor que crece, sombra roja bajo la víctima y rugido grave.
- **5300 · impacto**:
  - un último rayo grande de la grieta al suelo, destello blanco, temblor fuerte y sonidos de la ULTI de FUEGO;
  - la explosión: 8 cuadros con las dos hojas a 14 fps, del ancho de la pantalla, sobre la víctima. La roca se va en el cuadro 1 y el **cráter**
    aparece en el 2, sobre la mitad de la víctima, con lava que late (ADD), humo y brasas;
  - el cielo se desvanece en 0,5 s;
  - la **víctima** queda como con toda ULTI: `impactStun('inferno')` (`ulti-hit` → `ulti-stun`) y la raqueta sale volando (la del dibujo).
- **Máximo de la explosión (cuadro 5)**: la pelota sale del humo del cráter como un **globo** alto y lento (1,2 s) hacia el que la lanza, con estela de
  fuego roja. Vuelve la luz en ~1 s. El que la lanza deja la pose fija y **corre a ponerse bajo el globo** (`plan.move`, 0,7 s).
- **Último golpe**: el smash del HURACÁN (`smash-power`, la pelota llega en globo y alta: `powerOverhead`), con **0,2 s de cámara lenta** antes
  del contacto (el reloj del guion va al 30 %), impacto rojo y de fuego y temblor corto. La pelota sale como bola de fuego roja (`fire`
  'apocalipsis').
  - **Es el golpe REAL de la ULTI** (`legendFinalSwing` → `infernoImpact`; en red `netFlushHit`). Desde ahí, `legendRelease`: la
    devolución de toda ULTI, con el mismo golpe al rival y la misma regla de punto que las demás legendarias.
  - La víctima sigue aturdida y quieta hasta que le llega ese golpe: `loseRacket` cambia la raqueta del dibujo por la de verdad y después viene
    `pickup`. Si no la alcanza, se levanta sola (`apocVictimTick`).
  - El **cráter se desvanece en 2 s después del último golpe** (`releaseCrater`).

**Ajustes (13-12-2026, usuario: "no quedó bien")**, tiempos en `APOCALIPSIS`:
- **Golpe al cielo**: el personaje brilla como fuego (`BodyTintFx` naranja, ~0,7 s). La columna sale de sus PIES (un poco más abajo) y se
  dispara hacia arriba fuerte y rápido (`columnUpMs` 140 ms). Se mantiene 160 ms y se va rápido (260 ms).
- **Oscuridad**: a negro desde los 520 ms (0,8 s). Al ponerse oscuro, la cámara se aleja un 22 % con transición (`camOut`, `camMs`), como en
  el globo máximo, y vuelve con la luz.
- **Nubes**: desde los 900 ms, arriba y con todo el ancho más un 18 % de margen.
- **Meteorito**: empieza GRANDE (62 % del ancho) en la grieta y baja lento hasta la **T del rival** (`tFrac`), frenando al final (llega al 82 % del
  ancho). El borde de abajo de la roca toca la T.
- **Explosión**: 1,3 veces el ancho del meteorito (`expK`).
- **Temblor**: más fuerte (caída hasta 0,024; impacto 0,045 durante 0,9 s).
- **Sobre el negro**: el que la lanza también se ve, no solo la víctima.
- **Cráter v2** (13-12-2026, usuario): un dibujo nuevo, la MEDIA CANCHA destruida con sus líneas (`apocalipsis-crater`; el anterior quedó en
  `art/fx/apocalipsis/anterior/`). Sus líneas están en la imagen: el fondo en y ≈ 230 (x 282-1220) y la red en y ≈ 795 (x 105-1407);
  `APOC.crater*`. Se escala para que caigan sobre las líneas de la mitad de la víctima: el fondo, la red y las de dobles. Las dos tienen la misma
  perspectiva (0,72 en el dibujo y 0,74 en la cancha).
**Ajustes 2 (13-12-2026, usuario)**:
- **Carga**: la de la BOLA DE ENERGÍA (`APOCALIPSIS_MATCH_CINE`, `APOC_COL_CHARGE`) en color FUEGO, SIN el acercamiento a la pelota. El
  guion sale desde donde está (`startLegend` manda ese punto como `tx`/`ty`) y la pelota al cielo sale de la raqueta.
- **Columna**: más ancha (3,2 veces el ancho del personaje) y se sale por arriba de la pantalla.
- **Oscuridad**: menos negra (`darkMax` 0,6), para que se vean la cancha y los personajes.
- **Meteorito**: viene desde ARRIBA, fuera de la pantalla, ya grande, y baja hasta la T.
- **Cámara**: se aleja un 32 % al terminar la columna (`camAt`, `camOut`) y vuelve con la luz. En EN ACCIÓN, el zoom de la demostración baja a
  0,86.
**Ajustes 3 (13-12-2026, usuario)**:
- **Cámara**: al alejarse también SUBE (`camUp` 190 px del mundo) para enfocar la parte de arriba del ambiente. Lo que falte de ambiente lo
  rellena un degradado oscuro (`backdrop`, detrás de todo).
- **Nubes**: a lo ancho, 1,5 veces el ancho de lo que se ve (cubren todo también con la cámara alejada); a lo alto, 1,12. (Reemplazado en Ajustes 5.)
- **Explosión**: al terminar se va hundiendo en el cráter y desvaneciendo (0,85 s).
- **Nubes en DOS capas** (13-12-2026, usuario), las dos de todo el ancho arriba y con el mismo encuadre:
  - **atrás**: `apocalipsis-cielo` (el remolino con la grieta de fuego), bajo el meteorito;
  - **adelante**: `apocalipsis-cielo-frente` (nubes con un hueco transparente en el centro; WebP de 494 KB, fuente en `art/fx/apocalipsis/`),
    sobre el meteorito.
  - El meteorito nace ENTRE las dos, en la grieta (34 % del ancho, `meteorFrom`). Baja y crece; al 30 % de la caída (`meteorFrontAt`) ya cruzó el
    hueco y pasa delante de todo.
  - Profundidad: la de atrás deriva 7 px/s hacia un lado y la de adelante 15 px/s hacia el otro (`skyDrift`, `skyFrontDrift`).
  - Se cargan con las demás (`FILES`).

**Ajustes 4 (13-12-2026, usuario)**:
- **Carga**: la energía que llega al personaje, como en las demás legendarias, en color FUEGO (`APOC_CHARGE_PAL`). También en EN ACCIÓN
  (`EnergyCineFx.drawOrbs` en la demostración).
- **Columna**: más ancha (5 veces el ancho del personaje).
- **Cámara**: se aleja APENAS golpea (`camAt` 0) y se va alejando en 1,4 s, casi el doble de lejos (`camOut` 0,55). Muestra más arriba que
  abajo (`camUp` 420). En EN ACCIÓN, zoom 0,74.
- **Meteorito**: NO crece. Viene GRANDE (57 % del ancho, `meteorFrom` = `meteorTo`; antes 82 %: un 15 % menos por cada lado) desde arriba, fuera de la pantalla, entre las dos capas de
  nubes, y solo baja hasta la T, frenando al llegar.

**Ajustes 5 (14-12-2026, usuario): cielo en TIRA**. Las nubes ocupaban demasiado alto; el usuario rehízo las dos capas como tiras:
- Llegaron de 2172 × 724 con todo lo dibujado en los primeros ~424 px. Se recortaron a 2172 × 448 (`art/fx/apocalipsis/`; las de antes, en
  `anterior/…-v1.png`, y las originales sin recortar, en `anterior/…-original-2172x724.png`) y se pasaron a WebP de 2048 × 422
  (cielo 213 KB, cielo-frente 237 KB).
- En pantalla (`APOC.skyScreenH` 0,15): las nubes ocupan ~15 % del alto de lo que se ve, sin deformar (la misma escala a lo ancho y a lo alto),
  y como mínimo 1,22 veces el ancho (`skyMinW`, margen para la deriva). Van pegadas arriba: el 8 % de arriba de la imagen queda sobre el borde
  (`skyHide`), porque el borde de la tira tiene algún hueco suelto (sobre todo arriba a la izquierda).
- Grieta y hueco de la capa de adelante: al centro, a 45 % del alto de la imagen (`riftY`). Rayos y brasas salen dentro de ese alto (`skyH`).
- La escala se lee del tamaño de la textura: si vuelven a cambiar las imágenes, solo hay que revisar `skyContent` (hasta dónde llegan las nubes),
  `skyHide` y `riftY`.

**Ajustes 6 (14-12-2026, usuario)**:
- **Más alto arriba al alejarse (+40 %)**: `camUp` 420 → 900. Con `camOut` 0,55, lo que se ve sobre el borde de arriba de antes pasa de ~1200 a
  ~1680 px del mundo; abajo se pierden ~120 px (el borde queda en ~1160, bajo tus pies en 1010). EN ACCIÓN no tenía este subir: ahora el
  encuadre sube un 12 % de lo que se ve a medida que se aleja (`layout` de `fx/powerDemo.ts`; más subiría cortaría la cancha de abajo).
- **La nube de adelante, siempre encima del meteorito**: ya no pasa delante de todo al 30 % de la caída (se quitó `meteorFrontAt`). El
  meteorito queda siempre bajo `apocalipsis-cielo-frente` (D + 7,5 sobre 5-7): se ve por su hueco y las nubes le tapan los bordes al salir.

**Ajustes 7 (14-12-2026, usuario)**:
- **Nubes a la mitad de alto**: `skyScreenH` 0,15 → 0,075. A lo ancho siguen cubriendo todo (`skyMinW` 1,22); si para eso hay que ensanchar
  más que lo alto, la tira se ESTIRA a lo ancho hasta 2,2 veces (`skyMaxStretch`, escalas `skyKx` / `skyKy`). En EN ACCIÓN el recuadro es
  ancho y bajo: con la misma escala a lo ancho y a lo alto, las nubes tapaban casi media pantalla.
- **No se ve entrar el meteorito por arriba**: las DOS capas van ahora SOBRE el meteorito (atrás D + 7,3, sin hueco; adelante D + 7,5) y,
  detrás de ellas, un tapón oscuro (`skyCap`, D + 7,2) desde muy arriba hasta el 40 % del alto de la imagen (`skyCapTo`), que tapa los huecos
  sueltos del borde de arriba. El meteorito sale de las nubes. Rayos y brasas suben a D + 7,6 (sobre las nubes).

**Ajustes 8 (14-12-2026, usuario)**:
- **Explosión en su sitio**: al terminar se desvanece donde impactó (0,85 s). Antes bajaba y se aplastaba (el "hundirse" de Ajustes 3).
- **Cráter suave**: `releaseCrater` lo apaga en 2 s con `Sine.easeInOut` y el humo deja de salir a la mitad. En EN ACCIÓN se borraba de golpe
  (`destroy`): ahora `stepApocalipsis` llama a `releaseCrater` al volver la luz y corta recién cuando terminó de apagarse.
- **Nueva `apocalipsis-cielo-frente`** (2172 × 724, nubes hasta y ≈ 442, hueco más grande al centro): recortada a 2172 × 448 como la otra
  y WebP de 2048 × 422 (127 KB). La anterior, en `anterior/apocalipsis-cielo-frente-v2.png`; la original sin recortar, en
  `anterior/…-v3-original-2172x724.png`.

**Ajustes 9 (14-12-2026, usuario: "el doble de tiempo, no se aprecia el impacto y la destrucción")**:
- Explosión a 7 cuadros por segundo (`expFps`, antes 14): dura ~1,1 s. Al terminar se apaga en 1,7 s (antes 0,85). Temblor de 1,8 s (antes 0,9).
- `holdMs` 3000: tras el cuadro 5 de la explosión quedan 3 s más, aún oscuro y con la cámara alejada, para ver la explosión y el cráter; luego
  vuelve la luz y sale el globo. Un solo cálculo para el partido y EN ACCIÓN: `apocalipsisPeakMs()` (`logic/EnergyRally.ts`). El aturdido del
  rival y el final del guion (`endMs`) salen de ahí, así que se alargan solos; online, los dos teléfonos usan el mismo guion.
- (Ajustes 10, 14-12-2026, usuario: "20 % más arriba: más del lado del rival, menos del jugador") `camUp` 900 → 1156 (+20 % de 1280): el
  borde de abajo queda en ~906 px del mundo, sobre tus pies (1010). EN ACCIÓN: el encuadre sube 0,21 de lo que se ve (antes 0,12).
- EN ACCIÓN: ya no queda la mancha oscura de la máquina (`destroyMachine` no la pone en el APOCALIPSIS): al apagarse el cráter se veía como la
  sombra de una máquina que ya no está.

**Online**: el aviso `inferno-cine` lleva `power: 'apocalipsis'`, `bx`/`by` y la semilla, como toda legendaria (`netRemoteLegend`). El otro
teléfono calcula el mismo guion espejado:
- allí la víctima es su jugador, el meteorito cae sobre su mitad y el globo va hacia el rival;
- el golpe real llega con la red y se aplica al soltar (`netEndRemoteCine`);
- el resultado del punto lo decide el mismo código que en las demás legendarias.
Las imágenes del rival se piden al llegar el aviso (`ensureApocalipsisArt`). Si no alcanzan a cargar, la roca y la explosión se dibujan por
código. En el 2v2 online no está (como las demás legendarias).

**EN ACCIÓN** (PERSONALIZAR y Tienda, `fx/powerDemo.ts` `startApocalipsis`): la carga y el acercamiento de la ULTI y, al golpear, la MISMA
cinemática del partido dentro del escenario de la demostración. Muestra el golpe al cielo con la columna, la oscuridad con el cielo y los rayos, el
meteorito sobre la MÁQUINA (la víctima), la explosión y el cráter. Al volver la luz, corte y otra vez (sin el globo ni el smash: no hay rival que
devuelva). Mientras corre, el encuadre de la cámara del escenario (`camView`, el `worldView` de la escena de la demostración) es lo que se ve DE VERDAD en la pantalla de EN ACCIÓN, con su zoom: así las nubes van pegadas a su borde de arriba y cubren todo su ancho (antes quedaba el encuadre fijo de la cancha y sobraban espacios).

**Imágenes**: fuentes PNG en `frontend/art/fx/apocalipsis/` (las dos PNG viejas de `public`, en `anterior/`); WebP en `public/assets/fx/`
(roca 274 KB, fuego 360 KB, columna 444 KB, cielo 213 KB + cielo-frente 237 KB, explosión 444 + 396 KB, cráter 482 KB). Se cargan en `MatchScene.preload` si la tienes equipada; la Tienda
carga solo roca y fuego.

**Base de datos**: CHECK de rebaja `rareza_id in ('legendaria', 'apocalipsis')` en `gen-supabase-sql.mjs` y su revisión en
`check-supabase-sql.mjs` (0 errores); producto `inferno_apocalipsis` (sin `_oferta`). `RacketsFuryBD.sql` y `rules.gen.js` regenerados.

**Sobre la sección "Decidido"**: ya está todo: carga roja, columna, cielo con rayos, meteorito, explosión, cráter, globo y smash-power final.

**Pendiente**: probarla en un teléfono vertical (que la explosión cubra el ancho sin cortarse) y en los tres casos; precio en Google Play
Console y App Store Connect (producto `inferno_apocalipsis`, `.990`).
**Ajustes de carga, columna y globo final (14-12-2026, usuario; Kiro)**:
- **Carga**: 52 partículas que llegan al cuerpo (`APOCALIPSIS.chargeOrbs`; las demás legendarias siguen con 24). `EnergyCineFx.setPalette`
  acepta ahora cuántas (pool de hasta 56, `fx/energyBallCine.ts`). Partido y EN ACCIÓN.
- **Golpe al cielo**: destello más grande, dos aros, onda de fuego en el suelo, 26 chispas en estallido y temblor más fuerte (380 ms, 0,02).
- **Columna**: más ancha (`APOC.columnChars` 6,5 anchos del personaje; antes 5), con una 2.ª copia más angosta encima para que el centro no se
  vea transparente, más larga en el tiempo (`columnHoldMs` 160 → 600, `columnThinMs` 260 → 360), un halo de fuego que late alrededor y chispas
  y lenguas de energía que suben pegadas a sus dos lados.
- **Globo y SUPER SMASH**: en el partido ya existían (el globo sale del cráter y lo devuelves con el remate); ahora el cráter empieza a apagarse
  AL REMATAR (`releaseCrater` en el contacto del golpe final, `tickApocalipsis`), no al soltar la cinemática. EN ACCIÓN no tenía globo:
  ahora, con la luz, la pelota sale del cráter en globo hacia tu raqueta, rematas por arriba (`swing(true, true, true)`), sale el golpe
  de fuego hacia donde estaba la máquina y el cráter se apaga desde ese golpe; se corta al terminar de apagarse (`stepApocalipsis`).
- **Diálogo de ULTIS (ui/PowerDialog.ts)** (14-12-2026, usuario): mientras se ve una ULTI de rareza APOCALIPSIS, el borde del diálogo pasa a
  rojo y negro (`RARITY_STYLE.apocalipsis`: borde negro grueso, línea roja y un filo claro por dentro), su halo que late es rojo, el brillo que
  lo recorre deja estela roja y el aro del hueco elegido también es rojo. Al ver otra ULTI vuelve al color del diálogo (`paintBorder` en `show`).
**Cielo v4 (14-12-2026, usuario; Kiro)**: las dos imágenes del usuario (2172 × 724; `apocalipsis-cielo` = FONDO, bajo el meteorito, D + 1;
`apocalipsis-cielo-frente` = ADELANTE, sobre él, D + 7,5). Se recortaron igual (filas 88-504, así quedan alineadas) a 2172 × 416 y se pasaron a
WebP de 2048 × 392 (fondo 203 KB, adelante 116 KB). La de adelante es opaca de lado a lado desde arriba: tapa la entrada del meteorito, que
aparece saliendo por debajo de ella. `skyScreenH` 0,075 es ahora el alto de la capa de ADELANTE (`skyContent` 0,6); el fondo cuelga un poco
más abajo con la grieta de lava (`riftY` 0,75, de ahí nace el rayo grande). `skyMaxStretch` 1,3: en el partido casi no se estira (~1,03);
EN ACCIÓN, más ancho, hasta 1,3. Las 3072 × 320 que había instalado Codex quedaron en `anterior/apocalipsis-cielo-v2.png` y
`anterior/apocalipsis-cielo-frente-v4.png`; los originales sin recortar, en `anterior/…-v3-original…` (fondo) y `…-v5-original…` (adelante).
**Ajustes 11 (13-12-2026, usuario; Codex)**: rehice e instalé las dos franjas alineadas en **3072 × 320 px** (9,6:1), PNG con alfa y WebP a calidad 0,88. El cielo de fondo conserva el remolino y la grieta central; sus nubes y jirones bajan más. El frente es opaco de borde a borde hasta ~59 % de su alto y luego se deshilacha, para ocultar la entrada y dejar aparecer el meteorito debajo. Los PNG anteriores quedaron guardados como `art/fx/apocalipsis/anterior/apocalipsis-cielo-v3.png` y `…/apocalipsis-cielo-frente-v3.png`.
- Pesos instalados: `apocalipsis-cielo.webp` 200 KB y `apocalipsis-cielo-frente.webp` 162 KB. La revisión visual confirmó bordes superiores y laterales cubiertos, grieta central y alfa transparente en la parte inferior.
- Constantes: `skyContent` 0,98 para incluir los jirones inferiores del fondo; `skyHide` 0,01 porque el arte ya llega al borde superior; `riftY` 0,58 para ubicar la grieta detrás del borde inferior frontal; `skyMaxStretch` 1,15 para limitar la deformación. `skyScreenH` 0,075 y `skyMinW` 1,22 no cambian.
- Escala máxima: en el partido alejado (1600 × 2844), `skyKx / skyKy` = 1,00. En EN ACCIÓN, el interior estimado de 660 × 530 (1,245:1) conserva esa relación con zoom 0,74 y llega al límite `skyKx / skyKy` = 1,15.
- Profundidades: fondo D + 1, brillo D + 1,1, meteorito existente D + 5/6/7 sin cambios y frente D + 7,5. Rayos y brasas pasan a D + 1,2 para quedar sobre el fondo y debajo del meteorito y las nubes delanteras. Se quitó `skyCap`: la capa frontal cubre el borde superior.

**Impacto más fuerte (14-12-2026, usuario)**: temblor de la cámara 0,045 → 0,07 (`APOC.impactShakeMs` 1,8 s) y, en el partido, también tiembla la
cámara de la interfaz (marcador y botones). Durante `APOC.impactFxMs` (1,7 s): LÍNEAS DE VELOCIDAD rojas, negras y naranjas desde los bordes
(como el COMBO de FUERZA, `MatchScene.drawSpeedLines`, pero rojas, más y más gruesas; se redibujan cada ~70 ms) y CHISPAS rojas por toda la
pantalla, desde el impacto hacia arriba y desde los bordes hacia el centro (`tickImpactFx`). Van en el mundo, pegadas a lo que se ve, así que
tiemblan con la cámara. EN ACCIÓN: el temblor es un empujón cada 90 ms que va bajando (su cámara no tiene temblor continuo).
**Sonido del meteorito (14-12-2026, usuario)**: `meteoro` (`public/mp3/meteoro.m4a`, 80 KB, en `fx/sfx.ts` SFX_FILES, se carga en BootScene)
suena desde que el meteorito empieza a bajar (`fall`, junto a la vibración) y se corta al impactar (ahí suena el golpe) o si la cinemática se
corta (`stopFallSnd` en `impact`, `releaseCrater` y `destroy`). Partido, rival online y EN ACCIÓN. Queda en m4a (no hay ffmpeg en esta
máquina para pasarlo a mp3 como los demás); original en `_temp/respaldo_oficial/audio/meteoro.m4a`.
**Sonidos y cielo arriba (14-12-2026, usuario)**:
- Golpe al cielo (la columna): `ulti-fuego` (`infernoSound.impact(…, 'apocalipsis')`; antes `inferno-hit`). Choque del meteorito:
  `explosion-meteoro` (`public/mp3/explosion-meteoro.m4a`, 104 KB, en SFX_FILES; antes ulti-fuego + impacto-ulti-fuego). Partido (los dos
  teléfonos) y EN ACCIÓN. Original en `_temp/respaldo_oficial/audio/`.
- Nubes pegadas arriba en EN ACCIÓN: se ve TODA la pantalla de la tele (`outer`; sin barras de cine), pero el encuadre del cielo (`camView`)
  era el hueco entre las barras (`inner`): sobre las nubes quedaba una franja. Ahora `camView` = `outer` pasado al mundo.
- En el partido: la cinemática leía `worldView`, que Phaser recalcula recién al dibujar; como la cámara se aleja y sube en el mismo cuadro, el
  cielo iba un cuadro atrasado (hueco arriba mientras subía). Ahora la cámara se mueve ANTES de `apoc.update` y la cinemática calcula lo que
  se ve de su zoom y su scroll (`view`). Además, sobre el borde de arriba de la nube de adelante va una franja de su mismo color (`skyTop`,
  0x430d11) hacia arriba: con el temblor o el leve giro de las nubes no asoma un hueco.
**Smash final como el HURACÁN, tiempos e impacto (14-12-2026, usuario)**:
- **Smash final**: `planApocalipsis` copia el final del HURACÁN: con la luz corre a la T (`HURRICANE.runMs`), cuadro 1 y 2 de golpes-8,
  SALTA (`lift`, `HURRICANE.liftZ`) y remata desde arriba (`apexZ`); el globo sale del cráter y llega arriba de la T `lobWaitMs` antes del golpe.
  En `tickApocalipsis` se usa `tickHurricaneLift` y `legendBodyGlow` del HURACÁN con `apoc`: SIN el sprite del tornado ni su sonido (despega
  con el polvo del SUPER SMASH), el cuerpo se pone ROJO al agacharse y, en el aire, el CÍRCULO es ROJO FUERTE con RAYOS
  (`WindSphereFx.setPalette(APOC_SPHERE_COL, true)`, `sphereBreakFx(…, APOC_SPHERE_COL)`, en `fx/hurricaneFx.ts`). Queda en la pose del golpe
  y cae despacio (`hurFall` y `holdFollowThrough(HURRICANE.finishFrame)` ahora también para el APOCALIPSIS). EN ACCIÓN: lo mismo, en su sitio
  (sin correr), con su propio círculo (`stepApocalipsis`).
- **Tiempos**: el meteorito cae 1 s más rápido (`fallMs` 4000 → 3000) y la espera tras la explosión sube 1 s (`holdMs` 3000 → 4000): sigue
  oscuro hasta después de la explosión y la luz vuelve en el mismo momento que antes. La explosión se apaga en 2,7 s (antes 1,7).
- **Temblor antes del choque**: los últimos `preShakeMs` (900) de la caída la pantalla tiembla cada vez más (`fall`).
- **Rayos rojos por la pantalla** (`tickScreenBolts`): desde 0,9 s antes del choque hasta que terminan las chispas, cada ~90 ms 2 a 4 rayos
  rojos grandes que cruzan la pantalla.
- **Explosión con mucha más vibración**: 0,07 → 0,12 (2,2 s, corta el temblor previo), la interfaz 0,025 → 0,045 y los empujones 0,05 → 0,09.
- (14-12-2026, usuario, después) caída otra vez de 4 s (`fallMs` 4000); espera tras la explosión 4000 → 2000 (`holdMs`): el globo del rival
  sale ~2,6 s después del choque. La explosión se apaga justo hasta ese momento (su fundido dura `peakMs` menos cuando termina su animación),
  así el globo aparece cuando ella termina. Vibración del choque 0,12 → 0,16 (interfaz 0,045 → 0,06; empujones 0,09 → 0,12).
**EN ACCIÓN a pantalla completa y ajustes en partida (14-12-2026, usuario)**:
- **Excepción APOCALIPSIS** (`ui/fullscreenDemo.ts`): en PERSONALIZAR (`PowerDialog`, al pasar a EN ACCIÓN) y en la TIENDA (`ShopPreviewDialog`,
  al abrir VER) su demostración se abre a PANTALLA COMPLETA (`openFullscreenDemo`: `outer` = toda la pantalla, rótulo arriba a la izquierda y X
  arriba a la derecha para cerrarla). En la tele del diálogo ya no hay demostración pequeña: queda el meteorito girando y el botón rojo
  VISUALIZAR (`apocalypseVisualize`), que la vuelve a abrir. Las demás ULTIS siguen igual.
- **Controles ocultos** durante la cinemática (`MatchScene.apocHideUi`, desde `apocStart` hasta `legendEnd`): joystick, ESPECIAL, DEFENSIVO,
  barra del COMBO, emotes, botones de saque, rendirse, automático y los de prueba; vuelven como estaban. El marcador se queda. Los dos teléfonos.
- **Cámara en partida**: se aleja menos (`camOut` 0,55 → 0,42) y sube menos (`camUp` 1156 → 760): el ambiente ya no queda tan lejos ni tan abajo.
- **Caída** 4 → 4,5 s (`fallMs`). **Explosión** más grande (`expK` 1,3 → 1,6 veces el ancho del meteorito).
- (14-12-2026, usuario, después) `camUp` 760 → 608 (−20 %: menos alto arriba). El MARCADOR también se oculta durante la cinemática
  (`apocHideUi`; tapaba las nubes) y vuelve como estaba.
**Nombre (14-12-2026, usuario)**: la ULTI se llama **METEORO** (APOCALIPSIS es su RAREZA). `infernoPowers.ts`: `name` y `ball` 'METEORO'
(antes 'APOCALIPSIS' / 'METEORITO'); `shopCatalog.ts`: 'Meteoro'. El id NO cambia (`inferno:apocalipsis`, `apocalipsis`), ni los nombres de
archivos y código. `RacketsFuryBD.sql` y `rules.gen.js` regenerados (check 0 errores, backend 136/136). El producto de las tiendas sigue
siendo `inferno_apocalipsis` (su nombre visible en Play Console / App Store Connect hay que cambiarlo allá a "Meteoro").
**PRUEBA (14-12-2026, usuario): ambiente del partido en VISUALIZAR**. `ui/fullscreenDemo.ts` `APOC_TEST_AMBIENTE = 'ambiente-2'`: la pantalla
completa del METEORO carga ese ambiente (`queueAmbiente`) y la demostración lo dibuja detrás (`drawCourtView` en `fx/powerDemo.ts`, con su
`courtDY`, que se devuelve al cerrar), encuadrada como el partido (720 × 1280 del mundo, toda la pantalla) y con la cámara del partido
(se aleja a `1 − camOut` y sube `camUp`). Solo en esa pantalla completa; la tele del diálogo y las demás demostraciones no cambian.
PARA VOLVER A LO NORMAL: `APOC_TEST_AMBIENTE = null` (el resto del código queda, sin efecto). La imagen del ambiente queda en memoria tras
cerrar (solo en esta prueba).
**Salto final y máquinas (14-12-2026, usuario)**:
- **Salto**: despega con el cuadro 4 de golpes-8 y a los 90 ms (`APOC_RISE_FRAME_MS`) pasa al cuadro 3 para subir hasta arriba (`tickHurricaneLift`
  con `apoc`; antes el 3 recién al salir del círculo). Al saltar la pantalla se OSCURECE (`energyCine.drawDark` 0,55 desde 120 ms antes del
  salto hasta el remate; luego penumbra que se va al soltar). Partido (los dos teléfonos) y EN ACCIÓN.
- **EN ACCIÓN**: apenas explota corre a la T (`HURRICANE.runMs`) y el globo del cráter va arriba de la T, como en el partido. DOS máquinas en
  medio de la cancha rival (`APOC_M1_DY` / `APOC_M2_DY`): en la explosión una DESAPARECE y la otra queda DESTRUIDA en el suelo (tumbada,
  quemada, humeando; `apocWreck`), visible sobre el cráter (bajo la explosión). El SUPER SMASH final va a ella y la DERRIBA otra vez: sale
  despedida girando y sus restos vuelan a los dos lados (`apocKnockWreck`).
- (14-12-2026, usuario: "el ambiente queda muy abajo; que se vea toda su imagen y en medio") **alejamiento encuadrando el AMBIENTE**: con
  imagen de ambiente (`MatchScene.ambienteFrame`), la cámara se aleja hasta que entra la imagen ENTERA (zoom = el menor entre ancho y alto de
  lo que se ve / los de la imagen) y se centra en ella, con la misma transición (`camAt`, `camMs`). `camOut` / `camUp` quedan solo para
  partidos sin imagen de ambiente. La prueba de VISUALIZAR (ambiente-2) hace lo mismo (`ambFitZoom`, `ambImg` en `fx/powerDemo.ts`).
- (14-12-2026, usuario: "al alejar no queda opaco abajo") el negro de la cinemática (y el destello rojo) se creaba del tamaño de lo que se veía
  al empezar (×3); en VISUALIZAR ese encuadre inicial era bajo y, al alejarse para ver todo el ambiente, la parte de abajo quedaba sin oscurecer.
  Ahora se ajusta en cada cuadro a lo que se ve (`update`). En la partida también se ocultan con los controles la franja de detrás de ellos
  (`controlsBackdrop`, en los ambientes que la usan).
**Piezas, golpe final rojo y oscuridad al correr (14-12-2026, usuario)**:
- EN ACCIÓN: tras la explosión, de la 2.ª máquina solo quedan sus PIEZAS desparramadas en el suelo, quemadas y humeando (`apocWreck`, 16
  piezas; visibles sobre el cráter). El SUPER SMASH final llega a ellas y salen volando hacia los lados (`apocKnockWreck`).
- **Impacto del golpe final** = el de la última bola de la ULTI ENERGÍA (`EnergyImpactFx`: estrella, columna, ondas, grietas, esquirlas,
  trozos de cancha) en ROJO y 1,5 veces (`apocalypseFinalImpact` en `fx/ImpactFx.ts`, `APOC_ENERGY_COL`), con destello rojo y temblor fuerte.
  En la partida sale cuando el golpe de la ULTI alcanza al rival (`powerImpactFx` con el elemento 'apocalipsis': tú y el rival online);
  en EN ACCIÓN, sobre las piezas. `EnergyImpactFx.play` acepta ahora colores y tamaño (`{ col, boost }`).
- **Oscuridad**: empieza cuando el personaje sale corriendo a la T (antes, al saltar). Partido y EN ACCIÓN.
**Negro hasta el choque, ambiente más abajo y VISUALIZAR en PERSONALIZAR (14-12-2026, usuario)**:
- El negro de la cinemática se va JUSTO tras el choque del meteorito (`APOC.lightAfterImpactMs` 150 + `lightFadeMs` 450), no al salir el
  globo; el cráter baja al suelo cuando ya se fue. La oscuridad vuelve al correr a la T (la del golpe final).
- Alejamiento: el ambiente queda un 10 % (del alto de lo que se ve) más abajo que centrado (`APOC_AMB_DOWN`; en VISUALIZAR, lo mismo).
- PERSONALIZAR (`PowerDialog`): con el METEORO ya no se desliza a EN ACCIÓN (ni sale "EN ACCIÓN ›"); en la página de INFORMACIÓN queda el
  botón rojo VISUALIZAR (`apocalypseVisualize(…, false)`: solo el botón) que abre la pantalla completa, como en la Tienda.
**Estrella roja en el salto y bola de energía roja (14-12-2026, usuario)**:
- **Salto final**: sin el círculo rojo con rayos (ni su ruptura); el personaje queda a la vista y BRILLA como con el COMBO listo, la estrella
  en ROJO y con el doble de destellos (`starPowerGlow(…, 'red')` en `fx/starPowerFx.ts`), desde el despegue hasta el golpe.
- **Golpe final**: la pelota vuela como BOLA DE ENERGÍA ROJA (la esfera de la ULTI ENERGÍA con `EnergyBallFx.setPalette`), sin el sprite de
  la bola de fuego (`InfernoFire.setApocEnergy`; se pone al rematar y se quita al empezar otro METEORO). Partido (los dos teléfonos) y EN ACCIÓN.
- EN ACCIÓN: tu personaje empieza un poco a la izquierda (`APOC_PL_DY` −35) para que la columna de fuego quede al centro.
**Peso y rendimiento (14-12-2026, usuario: "que pesen poco; se pega un poco al ver la animación")**:
- Las hojas grandes en WebP al 75 % de su dibujo (`TEX_K` en `fx/apocalipsisCine.ts`; las medidas de `APOC` siguen en px del dibujo original y
  se multiplican por `TEX_K` donde se usan con la textura): roca 768 × 1152 (134 KB, antes 267), fuego 768 × 1152 (194, antes 352), columna
  1152 × 768 (234, antes 434), explosión 1 y 2 1152 × 768 (229 + 207, antes 434 + 387), cráter 1152 × 768 (345, antes 678). Total de las 8
  imágenes ~1,7 MB (antes ~3,1) y ~44 % menos memoria de video en esas 6. Calidad 0,82. Los cielos (3072 × 320) no cambian. Fuentes PNG a
  tamaño completo en `art/fx/apocalipsis/`; respaldo de 4 WebP anteriores en `_temp/respaldo_oficial/apocalipsis-webp-100/`.
- Menos partículas por segundo: chispas de la columna cada 26 ms (antes 16), chispas del impacto 7 cada 40 ms (antes 10 cada 28: ~350
  tweens/s), humo del cráter cada 120 ms (antes 80), destellos de la estrella roja 2 cada 45 ms (antes 30).
- (14-12-2026, usuario: "el brillo de estrella queda atrás al subir") `starPowerGlow` se dibuja ahora en POST_UPDATE (después de que la escena
  movió al personaje: antes copiaba la posición del cuadro anterior; vale también para el brillo del COMBO). En el METEORO empieza AGACHADO
  (cuadro 2 de golpes-8) y va tomando fuerza (`rampMs`: lo que dura agachado + 250 ms) hasta el golpe; sin el tinte rojo del cuerpo de antes.
**Temblor, explosión, onda en los pies, estrella y globo (14-12-2026, usuario)**:
- Toda la CAÍDA tiembla y cada vez más (`fall`: 0,008 → 0,03, más el empujón de los últimos `preShakeMs`); el choque 0,16 → 0,22 (interfaz
  0,06 → 0,08, empujones 0,12 → 0,16). Explosión más grande (`expK` 1,6 → 2,0).
- Golpe al cielo: ONDA en los pies que se expande (disco de brillo y dos aros de fuego en perspectiva, hasta ~9,5 veces).
- Estrella roja en EN ACCIÓN: las copias viven dentro del escenario (contenedor con escala y posición) y se les aplicaba la transformación
  dos veces (quedaban más abajo). `starPowerGlow` pasa ahora la transformación de mundo a la del contenedor.
- El globo del rival sale a la MITAD de la explosión (`holdMs` 2000 → 0: en el cuadro 5 de 8).
- (14-12-2026, usuario) **Golpe final sin la hoja de la ULTI de fuego**: el contacto era `infernoImpactFx(…, 'apocalipsis')` (la hoja del
  fuego). Ahora `apocalypseContactFx` (`fx/ImpactFx.ts`): destello, aros y estrella de energía ROJA. En la partida (`infernoImpact` con el
  METEORO) y en EN ACCIÓN / VISUALIZAR. El golpe al cielo del principio sigue con la del fuego.
- **Estrella del salto más ROJA** (solo la del METEORO, `look 'red'`): tonos de rojo puro a rojo anaranjado (antes hasta naranja) y el cuerpo
  teñido de rojo en vez de casi blanco.
**Golpe final y choque (14-12-2026, usuario)**:
- Salto: sin los 2 círculos de detrás (los halos de la estrella; en ROJO ya no salen).
- Antes del golpe final, un ARO rojo que viene de afuera y se cierra sobre la pelota en 650 ms: llega justo al golpear
  (`drawApocClosingRing` en `fx/ImpactFx.ts`; partido y EN ACCIÓN).
- Sin la hoja inferno-ball: desde que sale el globo del cráter la pelota ya es la BOLA DE ENERGÍA ROJA (`setApocEnergy(true)` al salir el
  globo; además fuerza el elemento del METEORO: en EN ACCIÓN la bola estaba como la de fuego por defecto y por eso se veía la hoja).
- Caída sin frenar al final (`e = u^1,12`, antes frenaba): explota apenas toca la T. La explosión empieza con los cuadros 1 y 2 rápidos
  (`APOC.expFirstFps` 16) POR ENCIMA del meteorito (que sigue ahí); con el 2 se va el meteorito y sigue el resto a su ritmo.
- (14-12-2026, usuario: "los rayos rojos abajo no salen: toda la pantalla") `tickScreenBolts`: desde que EMPIEZA a caer (antes, 0,9 s antes del
  choque), de pocos y tenues a muchos y fuertes, y por TODA la pantalla: de arriba hacia abajo (hasta el borde de abajo), de abajo hacia
  arriba y de costado a costado a cualquier alto (antes casi todos en la mitad de arriba).
- (14-12-2026, usuario) el GLOBO que sale tras la explosión es una pelota NORMAL; la bola de energía roja sale recién con el SMASH final
  (`fire.update` solo desde el contacto; `setApocEnergy` en el contacto). El ARO rojo sale cuando ya está ARRIBA esperando el smash (al
  terminar de subir, `lift.t0 + HURRICANE.riseMs`) y se cierra hasta el golpe. EN ACCIÓN: el smash va DIRECTO y más rápido (×1,45, más
  recto) a la máquina destruida, bota en ella (sus piezas vuelan) y sigue; luego termina.
- (14-12-2026, usuario) el globo llega arriba antes (`lobWaitMs` 300 → 700) y la pelota espera QUIETA (sin vaivén); el aro sale recién con
  la pelota quieta y se cierra hasta el golpe. Al golpear el aro se borra (en EN ACCIÓN quedaba en pantalla).
- (14-12-2026, usuario) la misma ESTRELLA ROJA del golpe final también mientras CARGA el primer golpe (entra en 0,5 s) y se quita al
  golpear (`apocChargeStar`: partido en `startLegend` → `apocStart`; EN ACCIÓN en la carga → `startApocalipsis`). La bola de energía roja
  del golpe final: rojo más oscuro (`APOC_BALL_COL`) y 2,2 veces más rayos, más largos (`EnergyBallFx.setPalette(…, boltsK)`).
- (14-12-2026, usuario) sonido TRUENOS al salir las nubes (`tickSky`, cuando se crea el cielo): `public/mp3/truenos.mp3` (5,7 s, 77 KB;
  convertido del m4a con ffmpeg, original en `_temp/respaldo_oficial/audio/truenos.m4a`). Se corta en `destroy()`, no en el impacto.
- (14-12-2026, usuario) el golpe al cielo (columna) suena 1,35 veces más fuerte (`infernoSound.impact(…, 'apocalipsis', 1.35)`, partido y EN ACCIÓN).
  La bola roja del golpe final más intensa: núcleo menos blanco, cuerpo rojo puro y un disco rojo oscuro con mezcla NORMAL debajo
  (`APOC_BALL_COL.under`, `EnergyBallFx.setPalette`) para que el rojo no se lave con el ADD. Rayos de la caída (`tickScreenBolts`):
  cada rayo vive 180-320 ms y parpadea (antes se borraban todos a los ~90 ms), zigzag fractal, ramas y sub-ramas que se afinan, 4 capas
  (halo rojo oscuro, rojo, rojo vivo, núcleo casi blanco) y un destello rojo de toda la vista al caer cada tanda.
- (14-12-2026, usuario) Tienda según el modo: PRODUCCIÓN (`domain/devMode.ts` `PRODUCTION`, hoy false) la tarjeta del METEORO solo sale el día
  antes de su día de venta (LLEGA MAÑANA) y ese día (SOLO HOY); modo tutorial (desarrollo apagado) igual que antes, todos los días;
  modo desarrollo, siempre y con precios para comprarla (`ShopScene.apocalipsisCard`). Al lanzar: `PRODUCTION = true`.
