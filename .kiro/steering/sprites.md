---
inclusion: always
---

# Sprites de personajes

Aplica a un personaje nuevo y a cualquier cambio en los sprites de los actuales.

- **Fuente única:** los sprites de un personaje salen SIEMPRE de sus hojas en `frontend/public/personajes/<Personaje>/`
  (la vista de frente del rival, en `rival/`). Una imagen nueva (de Descargas, de un chat…) se deja primero ahí, con el
  nombre exacto que lee la herramienta: `pj-<id>-1..4.png` (movimientos) y `pj-<id>-ulti.png` (ULTI). Nunca se copia
  directo a `frontend/public/assets/characters/`.
- **Solo dos herramientas, genéricas:** `node tools/build-moves.mjs <id|all>` (las 4 hojas de movimientos) y
  `node tools/build-ulti.mjs <id|all>` (la ULTI), desde `frontend/`. Hoja fuente → herramienta → tiras WebP en
  `frontend/public/assets/characters/<id>-v2/` y `<id>-inferno/` y JSON en `frontend/src/characters/`. El juego solo
  carga las tiras. Tiras y JSON son generados: no se editan a mano. No crear una herramienta nueva por personaje.
- **Registro de personajes:** todo lo que cambia entre personajes (carpeta y prefijo de las hojas, vista, columnas, orden
  de filas, espejos, cortes a mano, posición de la raqueta en el saque) vive en `frontend/tools/characters.mjs`, una
  entrada por pack (`nxo`, `nxo-front`, `mai`, `mai-front`). Las herramientas no se tocan para un personaje nuevo.
- **Contrato único:** todos los personajes y vistas traen las mismas 4 hojas de movimientos (8 filas × 8 frames, mismo orden
  de filas, mismos movimientos) y 1 hoja de ULTI (6 filas × 9); solo cambia el diseño. Las hojas se redibujan hasta
  cumplirlo: no se añaden excepciones al registro. Las que hay hoy (`MAI_LEGACY_MOVES`) son temporales y se borran
  cuando lleguen las hojas nuevas (pendientes en la sección 8 del documento).
- Antes de tocar una hoja, una herramienta, `characters.mjs` o las tiras de `frontend/public/assets/characters/`,
  lee `docs/COMO-TRABAJAR-SPRITES-MOVIMIENTOS.md` (empieza por su sección 0, reglas para las IA): qué es cada hoja y cada
  fila, reglas de dibujo, comandos y diferencias por personaje.
- **Contrato antes de instalar:** comparar la hoja con `docs/COMO-TRABAJAR-SPRITES-MOVIMIENTOS.md` (rejilla, fondo liso, raqueta en la mano
  derecha, sin pelota, frame 1 de pie, filas en su orden) y avisar lo que no cumpla. Una hoja que no sigue el contrato
  no se instala sin preguntar.
- **Personaje nuevo:** 1) dejar las hojas en `public/personajes/<Personaje>/` con los nombres de arriba; 2) añadir su
  entrada en `tools/characters.mjs`; 3) correr `build-moves.mjs <id>` y `build-ulti.mjs <id>` y revisar el log y las
  tiras; 4) conectar el pack en el juego (`NxoActor.ts` PACKS, `sheets.ts`, `catalog.ts`); 5) mirada y retrato vienen del
  arte (no los genera ningún build); 6) actualizar el documento.
- **Tiras en WebP, todas,** con transparencia: los dos builds ya convierten con `tools/convert-image.mjs` y dejan los JSON
  apuntando a `.webp`. Revisar los bordes. WebP baja el peso del APK, no la memoria del teléfono: la celda de cada frame
  tiene que ser la justa. Todas las herramientas de imágenes guardan con `tools/image-out.mjs` (`saveWebp` / `pngToWebp`: convierten con Chrome, comprueban el tamaño y borran el PNG temporal); ya no hay PNG que convertir a mano. Solo quedan en PNG a propósito los íconos de Android y las miniaturas de emotes.
- Al cambiar una hoja: la anterior a `_temp/respaldo_oficial/<Personaje>/` (fuera de `frontend/public`, nunca llega al
  APK), la nueva con el nombre exacto que lee la herramienta, regenerar, revisar el log y las tiras, `npx tsc --noEmit` y
  `npm run build`, y comprobar que los demás packs no cambian.
- Si cambias una hoja, una fila o una herramienta, actualiza `docs/COMO-TRABAJAR-SPRITES-MOVIMIENTOS.md` en el mismo cambio.
- No poner preFX/postFX en los sprites del personaje (están dentro de un Container: en el APK se rompe el dibujo).

## Efectos del juego (impactos, polvo, rebote, aterrizaje, carga, aturdir)

Hoy se están cambiando sprites pesados por efectos en código o por hojas chicas de efectos (peso del APK y memoria). Detalle, tabla de cada efecto y pasos en
`docs/COMO-TRABAJAR-SPRITES-MOVIMIENTOS.md` §9.

- **Hoja chica o código:** hoja (ADD sobre negro, 8 cuadros en 4 × 2) si es un dibujo con forma propia que se anima igual cada vez; código si es geometría simple o depende del
  vuelo, del color o del tamaño. Los efectos ya hechos por hoja: golpe normal, saque, SUPER SMASH y su polvo, aturdir, combo, rebote en el suelo, impacto del
  DEFENSIVO, aterrizaje, golpe del ESPECIAL y de la ULTI (por color) y el cargando TIEMPO.
- **Fuente y conversión:** el PNG va en `frontend/art/` (nunca en `public/`, para que no llegue al APK) y el WebP en `frontend/public/assets/fx/`. En Node 20:
  `node --experimental-websocket tools/convert-image.mjs <in.png> <out.webp> 0.9 <ancho>` (sin la bandera falla con "WebSocket is not defined").
  Las variantes de color se hacen con las herramientas Pillow (`build-stun-fx.py`, `build-special-fx.py`), no con `setTint`.
- **En el código:** `queueXxx(load)` en `MatchScene.preload` (y en `queuePowerDemoFx` de `fx/powerDemo.ts` si PERSONALIZAR / la Tienda también lo dibuja), sprite en `ADD`,
  devolver `false` si falta la hoja para usar el dibujo de antes, y revisarlo en los tres casos del partido. **Sin preFX ni postFX.**
- **Una hoja dibujada sobre NEGRO (ADD) se muestra SIEMPRE con `ADD`.** Nunca con `NORMAL` ni para oscurecerla: su fondo negro tapa un rectángulo (pasó con `ulti-charge` en el METEORO, 15-12-2026). Para algo oscuro usar texturas con alfa (`fx-glow`, `fx-disc`, copias del sprite del personaje) o `Graphics`.
- **Un `Graphics` que no cambia no se deja por cuadro** (se re-triangula entero en cada cuadro): se hornea a textura con `ui/bakeGfx.ts` o un `RenderTexture`.
- Al terminar: `npx tsc --noEmit` y anotar en `NOTAS-CLAUDE.txt`.