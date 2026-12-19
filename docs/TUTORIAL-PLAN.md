# Tutorial del nivel 1 al 20: plan (borrador para implementar)

Redactado el 24-11-2026 con las respuestas del usuario. Reemplaza la tabla de `docs/TUTORIAL.md` cuando se implemente.
Actualizado el 24-11-2026 con la segunda ronda de respuestas. Lo marcado **[confirmar]** está pendiente.

## 1. Reglas generales

- **Nadie se salta el tutorial.** Todos pasan del nivel 1 al 20 y las lecciones no se repiten. Una cuenta que ya existe retoma
  en el paso donde quedó.
- **Un partido ganado = un nivel.** Cada partido del tutorial ganado da justo la EXP del siguiente nivel. **(25-11-2026) Si lo pierde, repite el nivel sin EXP ni premios** (regla para todos los niveles hasta que se decida en cuál se puede perder). Al empezar los puntos que cuentan sale **GANA 4 PUNTOS**; los puntos guiados también suman. El marcador se ve siempre salvo con el oscurecido de una instrucción. Solo una vez se
  suben dos niveles de golpe: del 15 al 17 (el partido sube al 16 y la ruleta da EXP hasta el 17). El nivel 16 no tiene contenido propio: lo suyo se repartió en el 15 y el 17.
- **Ayuda hasta el nivel 9.** En los puntos libres, si el jugador va perdiendo, el bot falla (ya no se repite el punto). Desde el nivel 10 el
  partido es de verdad (bot más fuerte), pero igual sube de nivel.
- **Sin rendirse.** Los partidos del tutorial no tienen el botón de rendirse. Si cierra la app a mitad del partido, ese partido
  se cancela y se juega de nuevo.
- **Avance guardado por paso.** Cada paso tiene un id fijo (va a la cuenta: no se cambia nunca). Al volver, sigue desde el
  último paso hecho. El nivel solo se completa con todas sus misiones hechas.
- **Solo contra el bot.** Los ejercicios solo pasan contra el rival bot. Nunca contra un rival online ni en partidos con amigos.
- **Habilidades.** En los puntos libres, el jugador y el bot solo usan lo desbloqueado. En los partidos con amigos, los dos
  juegan con todas las habilidades en su versión Default.
- **Tienda.** Se puede comprar desde el principio. Lo comprado solo se equipa cuando su casilla se desbloquea por nivel.
- **Visible desde el inicio:** JUGAR, TIENDA, PERSONAJE, PASE y 2v2 (con candado "NIVEL 10"). El resto aparece cuando
  toca: ruletas, Diario y Global (tras el primer partido), Amigos, Liga, Riesgo.
- **Ligas 1v1 y 2v2: nivel 20.** Se explican en el 17, sin premios hasta el 20.

## 2. Cómo es un ejercicio dentro del partido

1. **Pausa con explicación.** El tiempo se detiene y sale un texto breve de lo que va a pasar ("El rival te tirará un globo").
   Botón ENTENDIDO; si no lo toca, sigue solo a los 6 s.
2. **Demostración.** Si la lección es una habilidad nueva, el juego toma el control del personaje y la usa una vez, para que se
   vea cómo funciona, y termina el punto.
3. **Turno del jugador.** El bot fuerza la jugada (el globo, la pelota lejana, la llegada a la red). El jugador tiene **10 s**
   para hacerlo. Si no lo logra, el personaje va solo y lo hace, y el punto sigue.
4. Unos **2 puntos guiados por partido**. El resto se juega libre con dificultad normal y tranquila; más difícil desde el 10.
5. **Misiones del tutorial**, como mucho **4 por partido**, cada una con monedas. Solo existen en el tutorial.
6. Textos: una línea, arriba de la cancha, sin tapar la pelota.

## 3. Tabla

> **(25-11-2026, usuario) Niveles cambiados:** CARGANDO GOLPE en el **8** (antes 12), ZONA y PASE DE BATALLA en el **10** (antes 15 y sin nivel), ESTILOS en el **15** (antes 8; el regalo del color GRIS va con ellos) y SAQUE CON EFECTO sigue en el 15. Misiones: las de carga pasan al 8, el 12 queda libre y el 15 ya no pide la ZONA. Fuente: `domain/unlocks.ts`. Las filas de la tabla todavía describen el orden anterior en lo que no sea desbloqueo.

Partido: **corto** = a 4 puntos (niveles 1 a 15); **tiebreak 2v2** = a 7 puntos; **completo** = amistoso normal (16 a 19).

| Nivel | Menú | Partido y puntos guiados | Misiones (máx. 4) | Premio | Desbloqueo |
|---|---|---|---|---|---|
| Inicio | Elige personaje (aviso: es gratis y no se puede cambiar; los demás se compran) | — | — | El personaje elegido | — |
| 1 | Bienvenida → JUGAR | Corto. P1: joystick a los dos lados. P2: saque con dos toques. P3: saque directo con pausa en lo más alto (APUNTA A LAS 6 ZONAS) (P1-P3 cuentan). Luego GANA 4 PUNTOS | Joystick · Saque directo · Gana | Ruleta de monedas | Ruletas, Diario, Global |
| 2 | PERSONAJE → En acción → equipar DEFENSIVO; perfil; aparece Amigos | Corto. P1: TE TOCA SACAR (normal o directo); el bot te tira fuerte al lado contrario, quedas quieto (joystick con candado) y usas el DEFENSIVO. P2: saque con efecto y el bot responde. P3: saUsa el DEFENSIVO · Devuélvela · Haz un globo · Gana | Usa el DEFENSIVO · Devuelve tras el DEFENSIVO · Gana | Monedas | DEFENSIVO, Amigos **[confirmar nivel]** |
| 3 | Visita a la TIENDA y una demo En acción | Guía `l3`. Corto, sacas tú (3 saques libres). P1: el bot devuelve y se queda ATRÁS; pelota quieta: JOYSTICK ABAJO = CORTITA. P2: el bot tira un globo corto: VE AL CÍRCULO y TOCA PARA REMATAR. P3: el rival usa su ESPECIAL: no se puede devolver (punto suyo). P4: sacas, el rival tira OTRA VEZ su ESPECIAL; tras el bote se para (reloj + USA EL DEFENSIVO); con el DEFENSIVO llegas pero quedas ATURDIDO; el rival te la devuelve, se para y vas a hacer el punto. Luego GANA 1 PUNTO | Cortita · Remata un globo · Gana | Ruleta → **COFRE** (se explica) | — |
| 4 | — | Guía `l4`. P1: sacas, el rival devuelve a tu T y la pelota se para; vas a ella, reloj y USA EL ESPECIAL (punto tuyo). P2: saca el rival; antes de su lanzamiento TOCA A LA DERECHA PARA CARGAR (cuadro azul) hasta el máximo; su saque se para delante de ti: JOYSTICK A UN LADO (punto tuyo). P3: respondes su saque, el rival va a su T y tu pelota se para junto a él: CARGA otra vez; te la devuelve, se para: JOYSTICK ARRIBA = GLOBO CARGADO (punto tuyo). Luego GANA 1 PUNTO | Usar especial · Golpe cargado · Globo disparado · Gana | EXP (se ven las barras del nivel y del pase) | ESPECIAL |
| 5 | Guía: PASE (cobra lo juntado; el pase suma EXP desde el 1.er partido) → TIENDA (regalo de 5 de dinero y compra un defensivo: Destello, Sombra o Patinaje a 20). Aparecen TIENDA y AMIGOS | Guía `l5`. P1: sacas; el rival devuelve a tu T, se para: vas a ella, CARGAR al máximo y JOYSTICK ABAJO = DROP SHOT 0. P2: sacas; el rival se estira y tira un globo; con el globo ya en tu lado se para (círculo), CORRE AL CÍRCULO, saltas y con el aro cerrándose despacio: APUNTA ENTRE LOS 4 LADOS / Y GOLPEA CUANDO EL ARO SE CIERRE (SUPER SMASH). P3: saca el rival, respondes, te la devuelve y se para: USA EL ESPECIAL (lo aturde); su globo flojo: el mismo SMASH del círculo. P4: saca el rival, respondes y te tira su ESPECIAL derecho (sin DEFENSIVO): quedas ATURDIDO, tu devolución es un globo flojo con círculo y el rival muestra su SMASH (no se devuelve; punto suyo). P5: GANA 1 PUNTO | DROP SHOT 0 · SMASH cargado · Gana | Dinero | — |
| 6 | Guía: PERSONAJE › ULTI (deslizar, ver la demostración y EQUIPAR) | Guía `l6`. Empieza 0-0 (la ULTI ya con 2 de 3 cargas). P1: GANA 1 PUNTO / USA DEFENSIVO O ESPECIAL (se repite hasta ganarlo con una habilidad; el rival devuelve siempre tu saque y falla a propósito en su golpe 3 a 5; DESCONCENTRACIÓN = punto suyo y sigue). P2: sacas, el rival devuelve a tu T, se para: GANA 3 PUNTOS / Y SE CARGA LA ULTI (reloj) y USA LA ULTI: le llega, impacto 2 s, zoom en cámara lenta 4 s (aturdido y raqueta al suelo), su globo flojo, SMASH del círculo (el rival sin raqueta corre y no responde). P3: saca el rival, respondes y te lanza SU ULTI: aturdido y sin raqueta; pausa con reloj ¡RECOGE TU RAQUETA!, él devuelve, se para tras el bote y la ganas. Todos suman (3-0). P4: GANA 1 PUNTO | Lanza la ULTI · El rival pierde la raqueta · Gana | Monedas | ULTI |
| 7 | — | Guía `l7`. P1 ESTIRADA: sacas; el rival devuelve a tu costado (más lejos que tu alcance); en tu lado se para: reloj y TOCA A LA DERECHA PARA CARGAR; ya cargando: CON EL GOLPE CARGADO / TE ESTIRAS A LA PELOTA y sigue: te estiras y la devuelves (punto). P2 DUELO RED: sacas, devuelve corto, se para: SUBE A LA RED; al llegar, el duelo (TOCA CUANDO EL ARO SE CIERRE); el rival toca mal: ganas y tu GLOBO DISPARADO es punto. P3 DUELO RED: igual pero el rival toca perfecto y te tira su GLOBO DISPARADO; en el aire en tu lado se para: USA EL DEFENSIVO; llegas y la devuelves (punto). P4: GANA 1 PUNTO | Estirada · Gana un Duelo · Gana | Ruleta → el cofre **EVOLUCIONA** (pendiente) | — |
| 8 | Guía: PERSONAJE › ZONA desbloqueada (ver la demostración y EQUIPAR) | Guía `l8`. Empieza 0-3. P1 ZONA: antes de sacar, pausa con reloj: VAS PERDIENDO: ¡ENTRAS EN ZONA! / MÁS RÁPIDO Y FUERTE POR 2 PUNTOS (entras en ZONA); el rival falla a los 2-3 golpes. P2 DESCONCENTRACIÓN: el rival devuelve a tu centro; a los ~5 s sale la cuenta (4 s) y se pausa: SI EL PELOTEO DURA MUCHO, TE DESCONCENTRAS / EL QUE GOLPEE EN 0 FALLA; llega a 0 cuando golpea el rival: falla (2-3). Luego GANA EL PARTIDO | Entra en ZONA · Gana por desconcentración · Gana | Monedas | ZONA |
| 9 | — | Corto. P1: pausa "te tirará lejos", estirada. P2: solo. Último partido con victoria asegurada | Estirada · Gana | **Monedas 2v2** (se explica para qué) | — |
| 10 | Regalo: **estela AZUL** (sale en golpes fuertes a los lados; la cortita es blanca y el globo amarillo); equiparla | **Tiebreak 2v2.** P1: dónde va tu compañero y tu lado. P2: quién saca y a quién pegarle. Resto libre | Equipa la estela · Punto ganado en equipo · Gana el tiebreak | EXP | Efecto pelota, 2v2 |
| 11 | — | Corto. P1: pausa "vamos los dos a la red", Duelo en la Red. P2: solo | Gana un Duelo · Gana | Monedas | — |
| 12 | — | Corto. P1: carga al 50 %. P2: carga al 100 %, globo disparado y DROP SHOT 0 | Carga a la mitad · Globo disparado · DROP SHOT 0 · Gana | Dinero | CARGANDO GOLPE |
| 13 | En acción: compara un poder suyo con uno de la Tienda; cambia uno si tiene otro | Corto, libre | Usa el DEFENSIVO · Usa el ESPECIAL · Gana | EXP | — |
| 14 | PASE: progreso y siguiente premio gratis | Tiebreak 2v2, libre | Punto en equipo · Usa la ULTI · Gana | Monedas | — |
| 15 | — | Corto. P1: saque con efecto. Cuando entra la ZONA: pausa y qué hace | Saca con efecto · Activa la ZONA · Gana | EXP: sube al 17 | Saque con efecto, ZONA |
| 16 | Aviso: "Ahora juegas partidos completos" (sale junto con el del 17) | — | — | — | Partidos completos |
| 17 | LIGA 1v1 y 2v2: entrada, premio por victoria, clasificación, 3 victorias por semana; premios desde el 20 | Completo 1v1 | 3 del partido normal | Monedas | — |
| 18 | Misiones normales del partido (DROP SHOT 0, globo disparado, Duelo, globo especial) | Completo 2v2 | 3 del partido normal | Dinero | — |
| 19 | Personajes: comprar otro y su pasiva | Completo 1v1 | 3 del partido normal | Monedas | — |
| 20 | Ligas abiertas con premios; RIESGO x2 (se activa los lunes); maestría; resumen | — | — | Cofre | Ligas, RIESGO, maestría |

Los cofres salen en ruletas no seguidas (3 y 7). El cofre del 3 tarda en abrirse; en el 7 evoluciona si aún no se abrió y, si ya
se abrió, sale uno nuevo.

## 4. Rarezas e ítems nuevos

Rarezas desde ahora: **Default · especial · épica · legendaria**. La rareza **normal desaparece**.

| Ítem | Qué es | Rareza |
|---|---|---|
| ESPECIAL Default | Pelota con brillo blanco suave, golpe sin partículas grandes; aturde igual que los otros | Default (nueva) |
| ULTI Default | Más que la carga máxima: pelota grande con estela dorada, destello al golpear, cinemática de 1 s, sin hoja de sprites | Default (nueva) |
| DEFENSIVO DASH, carga CLÁSICO, color CLÁSICO, sin estela | Los iniciales que ya existen | Default |
| Color GRIS (nuevo) | Color de ropa, regalo del nivel 8 | Especial |
| Estela AZUL (nueva) | Efecto pelota, regalo del nivel 10; sale en golpes fuertes a los lados | Especial |

Los que hoy son **normal** pasan a **especial** (confirmado):
DEFENSIVO DESTELLO (defensive:blink), carga FUEGO (charge:fire), estelas Rojo, Verde, Oro y Rosado (style:red,
style:green, style:gold, style:pink).

## 5. Perfiles y modo desarrollo (cómo se guarda hoy)

- Cada modo tiene su propio perfil guardado en el teléfono (localStorage): el normal en gamenxo.player.v2 y el de pruebas en
  gamenxo.player.dev (domain/devMode.ts).
- **Modo desarrollo OFF:** el progreso (nivel, tutorial, compras, monedas) se guarda mientras siga en OFF, también al cerrar la app.
- **De ON a OFF:** el perfil normal se BORRA y empieza de cero en el nivel 1. **De OFF a ON** no se borra nada, pero al volver a OFF
  se borra igual. Desinstalar la app o borrar sus datos también lo borra.
- Por eso no hace falta migrar las cuentas: el perfil nuevo (
ewPlayer) nace con todo en Default, y el OFF siempre empieza limpio.
  Se quitan de los iniciales FUEGO (ESPECIAL, ULTI y carga), la ULTI HIELO y la carga TULIPÁN de Mai.
## 6. Hecho

- (24-11-2026) Rareza `default` en lugar de `normal`; los 6 normales pasaron a especial.
- (24-11-2026) AJUSTES → TUTORIAL LVL (solo con el modo desarrollo): elige nivel 1 a 20 y PROBAR. Borra el perfil normal, crea uno nuevo en ese nivel con el tutorial anterior ya visto (`tutorialSeenBefore` en `domain/tutorial.ts`), pasa a OFF y reinicia. Cuando haya regalos por nivel (gris, estela azul), `startTutorialAt` tiene que darlos también.
- (24-11-2026) ESPECIAL DEFAULT (`smash:default`) y ULTI DEFAULT (`inferno:default`), rareza Default, iniciales de todos. ESPECIAL: brillo blanco y cola plateada (`SMASH_LOOK.default`, `smashElementFx` sin partículas, cinemática más tenue). ULTI: esfera dorada por código con estela de 8 brillos (`InfernoFire.updateDefault`, `addDefaultPreview`), estallido dorado, cinemática más tenue. Mismos tiempos que las demás (`SMASH_CINE` / `INFERNO_CINE`): los dos teléfonos la esperan igual. FUEGO (ESPECIAL `smash:fire` y ULTI `inferno:fire`) se compra en la Tienda (especial). Sin iniciales por personaje (Mai ya no trae ULTI HIELO ni carga TULIPÁN; Nxo ya no trae carga FUEGO). El bot parte del kit Default y puede salir con Default o Fuego.
- (24-11-2026) Regalos: color GRIS (`color:gris`, para todos los personajes, especial) en el nivel 8 y estela AZUL (`style:blue`, especial, también en la Tienda 40 / $490) en el 10. `TUTORIAL_GIFTS` (`domain/tutorial.ts`) + `grantTutorialGifts` (`operations.ts`), los da el menú al entrar y TUTORIAL LVL. Falta la presentación del regalo (pasos de menú de los niveles 8 y 10).
- (24-11-2026) Motor del partido: `domain/tutorialMatch.ts` (reglas y tiempos), `tutorial/MatchCoach.ts` (`pause` con `ui/CoachPause.ts`: ENTENDIDO o sigue sola a los 6 s; `demo` = el juego mueve tu personaje con el AUTO; `attempt` = 10 s y si no, lo hace solo). En `MatchScene`: `tutorial` (contra el bot, OFF, nivel < 20) quita RENDIRSE y AUTO; `tutorialGuardPoint` (el bot tira fuera: empatados 50 %, ganando 100 %, solo en puntos libres, hasta el nivel 9) y `tutorialReplayPoint` (si el bot fuese a ganar el partido corto, se repite el punto). `MatchEndScene`: un partido = un nivel (`xpToLevelUp`). Falta usar el entrenador en cada nivel y las misiones por nivel.
- (24-11-2026) Misiones del tutorial por nivel (`domain/tutorialMissions.ts`, máximo 4, ids fijos): nivel 1 Joystick · Saque directo · Gana; nivel 2 Usa el DEFENSIVO · Devuélvela · Gana; nivel 3 A la izquierda · A la derecha · Cortita · Gana; nivel 4 Arma el ESPECIAL · Aturde al rival · Gana. Solo en el partido que trae el ejercicio; sin todas hechas no se sube (`MatchEndScene`). Los niveles sin ejercicio todavía usan las misiones normales.
- (24-11-2026) Ejercicios con el entrenador: nivel 2 = solo DEFENSIVO (primer punto: el juego te lo muestra y luego tú; ya no saque con efecto ni carga), nivel 3 = izquierda, derecha y cortita, nivel 4 = ESPECIAL (te lo muestra y luego tú). Si no lo logra en 10 s, el AUTO lo hace con esa dirección / el juego lo arma.
- (24-11-2026) Menú: Amigos desde el 2; ligas 1v1 y 2v2 desde el 20 (`RANKED.unlockLevel` = 20; `recordMatch2v2` no cuenta antes); niveles 16 a 19 JUGAR = partido completo amistoso contra el bot; 2v2 bajo el 20 contra bots (sin buscar compañero). En red bajo el 20 (amigos) todas las habilidades desbloqueadas. Pendiente: que en red con amigos vaya todo en Default (hoy usa lo equipado).
- (24-11-2026) Misiones de los niveles 5 a 15 (`tutorialMissions.ts`, máximo 4, premios de 10 o 15): 5 BIEN · PERFECTO · 2 PERFECTOS · Gana; 6 ULTI · rival sin raqueta · Gana; 7 Remate · ESPECIAL · Gana; 8 PERFECTO · DEFENSIVO · Gana; 9 Estirada · ULTI · Gana; 10 Punto del compañero · 3 puntos · ESPECIAL; 11 Duelo · DEFENSIVO · ESPECIAL; 12 Cargado · Globo disparado · DROP SHOT 0; 13 DEFENSIVO · ESPECIAL · ULTI; 14 Punto del compañero · ULTI · 3 puntos; 15 Saque con efecto · ZONA · PERFECTO. Obligatorias solo en los niveles con ejercicio (1 a 4); en el resto son premio extra hasta tener su ejercicio. 16 a 19: las normales.
- (24-11-2026) Partidos con amigos: con lo equipado (confirmado por el usuario).
- (24-11-2026) PANTALLA DE INICIO (`scenes/OnboardingScene.ts`, antes del menú, una vez por cuenta): nombre de usuario (3 a 12) y personaje (10 huecos: 5 hombres arriba, 5 mujeres abajo; hoy se eligen NXO o MAI, el resto PRONTO; el 5.º hombre aún no existe). Confirmación sin vuelta atrás. `completeOnboarding` / `needsOnboarding` en `operations.ts`; `PlayerState.onboarded`. NXO ya no es de todos: `STARTER_ITEMS` sin `skin:nxo`; cada cuenta tiene solo el que eligió (los perfiles de antes conservan el que usan). Hoy se guarda en el teléfono; con la base de datos, en el servidor.
- (24-11-2026) Pantalla de inicio con arte: título `assets/ui/elige-tu-pj.webp` y ficha `assets/ui/perfil-pj.webp` (zonas medidas en la imagen 2172 × 724: nombre en (1062,152), pasiva en (1140,340), descripción desde (745,430), cara en x 70-690 / y 100-640). Fuentes PNG en `_temp/respaldo_oficial/ui/`.
- (25-11-2026) **Regla de enseñanza (usuario):** siempre que se enseña algo en el partido, la pantalla se oscurece (`MatchScene.tickGuideDim`, Graphics en 4 piezas alrededor del cuadro, sin máscara) y quedan visibles solo tu personaje y la pelota (`depthBoost` en `Actor` y `Ball`), el cuadro al que hay que ir, el joystick y el botón que hay que tocar (con la mano `tapHint` de `ui/guideFocus.ts`). El texto va grande a media pantalla. El rival queda oscurecido salvo que el nivel diga lo contrario (nivel 1 al sacar). Marcador apagado.
- (25-11-2026) **Nivel 1 rehecho** (guía `first`, `guideMove` + `guideRally`): entras desde la izquierda; MUEVE EL JOYSTICK A LA DERECHA (pulso del joystick, ¡GENIAL! `assets/ui/genial.webp` con sonido); el bot, a la izquierda, saca a tu derecha; tras el bote la pelota queda quieta ("MUEVE EL JOYSTICK HACIA LA PELOTA", misión Usar joystick); en cada cuadro siguiente (abajo izq., arriba izq., arriba der., todo el de abajo) el bot espera quieto cargando con la pelota quieta hasta que llegas, te la tira y la pelota vuelve a quedar quieta hasta que le pegas; el último golpe es punto tuyo (misión nueva `guideJoystickUpDown` "Joystick arriba y abajo", 15). P2 saque con dos toques y P3 saque directo, como antes.
- (25-11-2026) **Nivel 2 rehecho** (guía `spin`): sacas con la pantalla oscura; tu personaje queda quieto (`l2Lock`); el bot, adelantado junto a su cuadro de saque, tira fuerte a tu izquierda; tras el bote, al subir, la pelota se congela (`l2Freeze`) y el bot queda en su golpe; "USA EL DEFENSIVO" con la mano en el botón; al pulsarlo corres hasta la pelota quieta (`l2Dash`), le pegas, va lejos del bot y es punto tuyo (misiones del DEFENSIVO). Una sola vez, sin pausas del entrenador. **Pendiente de probar en el teléfono.**
- (25-11-2026) El bot del tutorial lleva todo Default (`botKitFor`). La VS del tutorial no muestra victorias. DEFENSIVO / ESPECIAL bloqueados muestran "NIVEL n" en el centro del botón.
- (25-11-2026) **Nivel 3, menú:** el botón DIARIO aparece en el nivel 3 (antes tras el primer partido) y la guía enseña a cobrarlo (`GUIDE.daily`: ABRE TU PREMIO DIARIO → COBRA TU PREMIO en RECLAMAR) antes de TOCA PARA JUGAR. **Nivel 2:** P1 Defensivo, P2 Saque con efecto (no se devuelve; fallar repite el saque), P3 Globo simple (bota en la T, se para, vas a ella, joystick arriba), P4 gana 1 punto. Misiones: Defensivo · Haz un globo · Gana.

## 7. PENDIENTE: prueba automática del tutorial (niveles 1 a 12)

(18-12-2026, usuario: "déjalo anotado como pendiente, pronto lo haremos") Hoy no hay una prueba que recorra el tutorial sola. La del
18-12-2026 (Chrome headless con `window.__game` y AUTO) se quedó en el nivel 1, P1: el paso "DERECHA / Mueve el joystick" espera
el joystick DE VERDAD y el AUTO no cuenta. Lo mismo pasa en los demás pasos guiados (joystick a un lado o arriba, DEFENSIVO,
ESPECIAL, ULTI, ZONA, figura del COMBO) y en las guías del menú entre partidos (Pase, Tienda, PERSONAJE, premio diario).

Qué hay que hacer:

1. **Jugador de prueba** (solo desarrollo, p. ej. `dev.tutorialBot`): en cada cuadro mira qué espera el paso actual y lo hace
   (joystick hacia el lado pedido o hacia la pelota, tocar DEFENSIVO / ESPECIAL / ULTI / ZONA, doble toque del COMBO, dibujar su
   figura, ENTENDIDO, tocar lo que marca la mano en el menú). Lo limpio es un gancho nuevo en `TutorialHooks` (con su valor neutro
   en `NO_TUTORIAL`) que diga qué acción espera el paso (`{ kind: 'joy', dir } | { kind: 'button', id } | { kind: 'gesture' } |
   { kind: 'tap', rect }`), en vez de adivinarlo por el texto de la pantalla. Vale para usuario; el rival es bot (no hay tutorial en red).
2. **Script fijo** `frontend/tools/e2e-tutorial.mjs` (no se borra): abre el juego con `npm run dev` en Chrome headless, crea el perfil
   en el nivel elegido (`startTutorialAt(n)` de `domain/devMode.ts`, `onboarded: true`), juega cada nivel del 1 al 12 (los menús
   y los partidos) y deja un reporte por nivel: completado o no, segundos, nivel / EXP / monedas / dinero antes y después, errores
   de consola, y una captura si queda 120 s sin cambios. Uso: `node --experimental-websocket tools/e2e-tutorial.mjs <puerto> <desde> <hasta>`.
3. **`npm test` en `frontend/`**: que corra juntas las pruebas de reglas que ya existen (`tools/test-*.mjs`, 22) y `tests/*.test.ts`;
   hoy se corren de a una.
4. **Pasos del tutorial en el LOG** (`m.diag`): inicio y fin de cada paso, para ver en el log de un jugador dónde se trabó.

Ya visto en la prueba del 18-12-2026 (corregir junto con lo anterior):

- Nivel 1, paso del joystick: no tiene salida si el jugador no lo entiende (el entrenador `MatchCoach` resuelve solo a los 10 s,
  pero ese paso no lo usa). Darle la misma salida (a los 10 s se mueve solo o la mano muestra el gesto). Revisar los demás pasos
  que esperan al jugador.
- Error de consola "Texture key already in use: nxo-x-point-cheer": la misma hoja del personaje se pide dos veces antes de terminar
  de cargar (no rompe; Phaser descarta la segunda).
