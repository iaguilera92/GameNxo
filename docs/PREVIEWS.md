# Previews (vistas previas sin entrar al partido)

Cuando el usuario pide un **PREVIEW** de un ambiente o de un efecto, se hace una página suelta en `frontend/tools/`
que se abre con el servidor de desarrollo (`npm run dev` en `frontend/`), sin login ni partido:

```
http://localhost:5173/tools/<nombre>.html
```

No se abre con doble clic (`file://`): necesita Vite para cargar el `.ts`.

## Preview de un AMBIENTE (ya existe, no hacer otro)

`frontend/tools/ambiente-full-preview.html` + `ambiente-full-preview.ts`. Muestra la **imagen completa** del ambiente con la
misma cancha, red y público del partido:

```
http://localhost:5173/tools/ambiente-full-preview.html?amb=ambiente-2
http://localhost:5173/tools/ambiente-full-preview.html?amb=ambiente-diamante
```

`?amb=` es la clave del ambiente en `AMBIENTES` (`src/view/CourtView.ts`). Sin `?amb=`, ambiente-2.

Trae un **jugador** (de espaldas) y un **rival** (de frente) para ver tamaños, dibujados como en el partido (`Character` con
`inMatch`, `placeActor`, `RIVAL_SIZE_K` y tu lado nunca más chico que el rival). Se eligen con `&pj=<skin>&rival=<skin>` (por
defecto nxo y nxo) y los botones los llevan al fondo o a la red:

```
http://localhost:5173/tools/ambiente-full-preview.html?amb=ambiente-2&pj=mat&rival=nxo
```

Botón **Zoom** (icono de cuadro): muestra la vista del PARTIDO (`VIEW.CAM_ZOOM` y el scroll de `MatchScene.layout`); las flechas
◀ ▶ corren la cámara de lado como cuando el partido sigue al jugador (solo con el zoom puesto). Otro clic vuelve a la imagen completa. (usuario) El preview abre SIEMPRE con el zoom puesto; &zoom=0 lo abre en la vista completa.

La pantalla del preview es la del partido, 720 × 1280 (`VIEW.H`): la escala de la imagen del ambiente depende del alto de
pantalla (`drawCourtView`), así que los personajes solo quedan del tamaño real con ese alto. `&alto=1600` simula un teléfono más
alargado (20:9). En la vista completa la cámara se recorta a la imagen (`setViewport`) para no mostrar las copias espejadas.

Si el usuario pide el preview de un ambiente, basta con darle esa URL con su clave (y comprobar que carga).

Para comparar los tres ambientes del **2v2** en una sola página, con cuatro jugadores y botones para cambiar de mapa:

```
http://localhost:5173/tools/ambientes-2v2-preview.html
```

La página usa el preview completo anterior con `&mode=2v2`: Parque claro (`ambiente-1-2v2`), Granja
(`ambiente-granja-2v2`) y Playa Caribe (`ambiente-3`). Por defecto muestra a Zac como jugador y rival.

## Preview de los COMBOS (ya existe)

`frontend/tools/combo-preview.html` + `combo-preview.ts`. Es el **partido de verdad** (MatchScene contra el bot) con un panel a la
izquierda, para afinar tiempos, sprites, efectos, oscurecidos y el golpe del COMBO del jugador y del rival:

```
http://localhost:5173/tools/combo-preview.html?pj=mat&rival=nxo
```

- **Barra llena** / **Activar (doble toque)**: tu COMBO. Si Activar no vale en ese momento, queda en amarillo y se hace solo en cuanto
  valga. Las figuras del dedo se dibujan con el mouse sobre el juego.
- **En su próximo golpe**: el rival usa el COMBO de su pasiva (como el botón PRUEBA del nivel 9).
- **AUTO**: tu personaje juega solo (encendido por defecto). Los dos personajes salen con su skin normal: sin croma ni kit sorteado del
  rival (`botKitFor`).  **Velocidad** 1× · ½ · ¼ · ⅒ (cámara lenta de todo menos el sonido). **Pausa** / **Paso** (1 cuadro).
- **Personajes**: elige jugador y rival (la pasiva sale al lado) y **Cambiar**. `&amb=<clave>` fuerza el ambiente.
- **Estado**: fase, quién golpeó, tu barra, COMBO armado y cuánto dura la pausa del COMBO (en tiempo de juego).
- Usa un **perfil temporal en memoria** (nivel 20, avisos del tutorial vistos): no toca el perfil guardado ni el servidor. Arranca con
  la carga de la portada (`BootScene` sin esperar al servidor) y va directo al partido; al terminar, empieza otro.

Para otro preview "del partido" (poderes, saque…), copiar esta forma: el partido real + botones que llaman métodos que el partido ya
tiene. Nada del preview va dentro de `src/`.

## Preview del ESPECIAL y el DEFENSIVO (ya existe)

`http://localhost:5173/tools/ability-preview.html?pj=nxo&rival=mat&pjSmash=fire&pjDef=jump&rvSmash=ice&rvDef=blink`
(`frontend/tools/ability-preview.html` + `.ts`, 17-12-2026). Igual que el de COMBOS: es el partido de verdad contra el bot, con AUTO
encendido, velocidad 1× ½ ¼ ⅒, pausa y paso, y personajes con su skin normal.

- **Tus habilidades:** ESPECIAL y DEFENSIVO usan el mismo botón del partido, sin esperar la recarga. Si ahora no vale (por ejemplo, el
  DEFENSIVO sin una pelota del rival en juego), el botón queda en amarillo y se usa en cuanto valga.
- **Rival:** ESPECIAL en su próximo golpe y DEFENSIVO con la próxima pelota que le mandes.
- **Poderes:** se eligen en las listas (los de mascota no salen) y se aplican con **Cambiar**. Los tuyos van en el perfil temporal y los
  del rival en su kit.
- Mientras la página está abierta se apaga `dev.botNet` (las pruebas del duelo en la red del primer juego dejan al bot sin habilidades) y
  se restaura al cerrarla.

## Preview de un SPRITE (ya existe)

`frontend/tools/sprite-preview.html`: un clip de NXO rival (`nxo-front`) a sus fps, al lado del reposo, con botones Ida y vuelta,
Lento y fps (6 · 10 · 14 · 18 · del juego). Lee `nxo-front-sprites.json` y `nxo-front-extra.json` (run, dash, defeat…):

```
http://localhost:5173/tools/sprite-preview.html?char=nxo-front&clip=run
http://localhost:5173/tools/sprite-preview.html?char=nxo-front&clip=dash
```

## Reglas para un preview NUEVO

1. **Usar las funciones del juego**, nunca copias: `drawCourtView`, `queueAmbiente`, `NetView`, `queueSpectators` /
   `startSpectators` (con `new AmbientClock(this.time)`, no un objeto vacío), los efectos de `src/fx/`. Así el preview se ve
   igual que el partido.
2. **Imagen completa, sin lados duplicados**: `CourtView` pone copias espejadas de la imagen a los costados (para cuando la
   cámara se corre en el partido). En el preview:
   - escala `Phaser.Scale.FIT` a 720 × 1280 (la pantalla del partido), no `EXPAND`, y la cámara recortada a la imagen con
     `setViewport` (si se usa otra forma de pantalla, la imagen se escala distinto que en el partido);
   - la cámara encuadra la imagen: `drawn.img` trae `left`, `top`, `w`, `h` **ya en px de mundo** (no multiplicar por `s`):
     `setZoom(min(width / w, height / h)).centerOn(left + w / 2, top + h / 2)`.
3. **Forzar el ambiente**: `drawCourtView` solo dibuja el pedido si está en el sorteo; si no, elige otro. Antes de llamarlo,
   guardar `localStorage['dev.ambiente'] = <clave>` y después restaurar el valor anterior.
4. Archivos: `tools/<nombre>.html` (con `<base href="/">` y `<script type="module" src="/tools/<nombre>.ts">`) y
   `tools/<nombre>.ts` con una escena Phaser. No tocar el juego para hacer un preview.
5. **Probarlo**: abrirlo en el navegador y revisar que no haya errores en la consola. En el panel del navegador de Claude la
   primera navegación tras arrancar el servidor a veces cae en `/` (el juego): volver a navegar a la URL.
6. Entregar al usuario la URL con el puerto 5173 (el suyo). Si 5173 está ocupado, el servidor de prueba propio sale en 5174.

Otros previews en `frontend/tools/`: `diamond-preview.html` (recogepelotas del Diamante, con botones por zona),
`ambiente-preview.html` (bronce con saque y punto), `sprite-preview.html`.
