# Reglas para TODAS las IA que trabajen en este proyecto (Claude, Kiro, Codex, Cursor, Copilot, Gemini…)

## Base de datos: `backend/db/RacketsFuryBD.sql` SIEMPRE al día (regla del usuario, 09-12-2026)

Si tu cambio toca algo que la base de datos guarda o necesita, actualiza el script de la BD **en ese mismo cambio**. Por ejemplo:
un ítem nuevo, una habilidad o poder, un personaje, una mascota, un precio, un premio, una misión, una liga, la configuración, o
una tabla, columna o campo nuevo o cambiado.

1. **No edites `RacketsFuryBD.sql` a mano**: se GENERA. Desde `frontend/`:
   - `npx tsx tools/gen-supabase-sql.mjs` vuelve a generar el script con los catálogos de `frontend/src/domain/`.
   - `npx tsx tools/check-supabase-sql.mjs` lo revisa. Tiene que terminar con **0 errores**.
2. Si el dato es de una tabla o columna que el generador todavía no conoce, agrégala en `frontend/tools/gen-supabase-sql.mjs` (tabla,
   columnas, restricciones y datos) y su revisión en `frontend/tools/check-supabase-sql.mjs`. Después anótala en `docs/BASE-DE-DATOS.md`.
3. **Cómo se usa el script:** se BORRA la BD completa y, al correrlo en Supabase, se crea desde cero con todo lo necesario. Por ahora
   NO se conservan cuentas ni datos de jugadores, hasta que el usuario diga lo contrario. Por eso no hacen falta migraciones.
4. Antes de tocar cuentas, tienda, catálogo, poderes, perfil o el protocolo del partido, lee `docs/BASE-DE-DATOS.md` y
   `.kiro/steering/base-de-datos.md`.

Seguridad, sin excepciones:
- La clave de servicio de Supabase va solo en el servidor (`/etc/nxogames.env`). La app nunca habla con Supabase.
- RLS va activado en todas las tablas, sin políticas para la app.
- Cada jugador ve solo lo suyo.

## Reglas del juego en el servidor (regla del usuario, 10-12-2026, cambio 830)

El servidor entrega los premios con las MISMAS reglas de `frontend/src/domain/`, empaquetadas en `backend/src/game/rules.gen.js`.
1. Si cambias algo de `frontend/src/domain/`, vuelve a generarlo desde `frontend/`: `npx tsx tools/build-server-rules.mjs`.
   `npm test` del backend falla si quedó desactualizado. **No edites `rules.gen.js` a mano.**
2. Las operaciones que dan premios viven en `frontend/src/domain/serverOps.ts`: revisa los argumentos que manda la app y nunca dejes
   que elija montos ni premios. Lo que se sortea va en `RANDOM_OPS` (lo decide el servidor).

## Estructura del partido: `MatchScene.ts` no crece (regla del usuario, 14-12-2026)

El partido se está partiendo por temas (`docs/ANALISIS-PARTIR-MATCHSCENE.md`). Todo lo NUEVO ya nace con esta forma:

1. **Antes de tocar el partido**, lee `frontend/src/scenes/match/MAPA.md` y la cabecera del archivo del tema. No hace falta leer más.
2. **Un tema = un archivo** en `frontend/src/scenes/match/<carpeta>/`, de 300 a 1.200 líneas (máximo 1.500):
   - un poder nuevo → `powers/<Nombre>Ctl.ts` (como `ZoneCtl.ts`, `RacketLostCtl.ts` o `SlowDashCtl.ts`);
   - un nivel o aviso del tutorial → `tutorial/` (`levels/L<n>.ts`, `LevelIntros.ts`);
   - COMBO → `combo/`, duelo → `duel/`, 2v2 → `doubles/`, red → `net/`, bot → `bot/`, saque/golpes/puntos → `rally/`;
   - interfaz → solo `ui/`.
   **No agregues lógica nueva a `MatchScene.ts`**: ahí solo se crea y se conecta el controlador.
3. **Forma del controlador:** una clase que recibe `m: MatchScene`, con su estado `private`. **Lee de todos, escribe solo lo
   tuyo.** Lo de otro tema se cambia llamando a un método suyo.
   - **Un solo dueño por dato** (16-12-2026): todo dato que lean varios temas vive `private _x` en SU controlador, con getter `x`
     y métodos con nombre para cambiarlo (`setX(v)`, o mejor uno que diga qué pasa: `takeZonePush()`, `disarmCombo()`). Nunca
     un campo público nuevo en `MatchScene.ts`, y nunca `m.<campo> = …` de otro tema. El dueño de cada dato sale en la cabecera
     de su archivo ("DUEÑO ÚNICO") y en `MAPA.md`.
   - Estado del punto (`phase`, `bounces`, `serving`, `faults`, `server`): solo con los setters de `m.state` (`match/MatchState.ts`).
     Banderas del golpe en vuelo: solo con los métodos de `m.shot` (`match/ShotFlags.ts`).
   - **Sin reenvíos**: se llama directo `this.m.<controlador>.<método>()`. No agregues a la escena métodos que solo llamen a otro.
4. **Lo del usuario, el rival bot y el rival online del mismo poder va en su mismo archivo** (`.kiro/steering/partido.md`).
5. **Interfaz** (opacidad, visibilidad y realce del marcador, joystick, botones y personajes): nunca directo. Se pide con
   `m.ui.set('<fuente>', {…})` y se suelta con `m.ui.release('<fuente>')`. Solo `ui/` escribe en la pantalla.
6. **Tutorial**: nada del tutorial fuera de `tutorial/`. Si el partido necesita saber algo, se agrega un gancho a `TutorialHooks`
   con su valor neutro en `NO_TUTORIAL`.
7. **Orden del cuadro**: vive en `match/frame.ts`. Lo nuevo va dentro de una etapa existente; cambiar el orden requiere permiso.
8. **Reinicios**: cada controlador limpia su estado en su `resetPoint()` / `resetMatch()`; no lo limpia otro tema.
9. Callbacks de tweens, temporizadores y eventos: flechas `() =>`; para `off()`, pasa la misma función.
10. Cabecera fija en cada archivo: qué hace, qué NO hace, su estado, qué escribe de lo compartido, qué lee, en qué etapa corre
    y si vale para usuario / rival bot / rival online.
11. Al terminar: `npx tsc --noEmit` y, desde `frontend/`, `node tools/check-match.mjs` con 0 errores y `node tools/match-owners.mjs`.
    `check-match` falla si `MatchScene.ts` gana un miembro (campo, método, get/set), un reenvío o líneas de código: la base
    (`tools/check-match.baseline.json`) solo baja. No uses `--reset` para tapar un error: mueve lo nuevo a su controlador.

## PERSONALIZAR y Tienda se ven IGUAL que el partido (regla del usuario, 14-12-2026)

Las demostraciones de PERSONALIZAR y la Tienda (EN ACCIÓN / Preview) muestran cada habilidad exactamente como en el partido: mismos sprites,
efectos, tamaños, qué va encima de qué, tiempos y sonidos. La única diferencia es que en vez del rival hay máquinas. Al crear o editar una
habilidad, el cambio va en el partido y en las demostraciones en el mismo cambio, usando las mismas funciones. Detalle en `.kiro/steering/partido.md`.

## PREVIEW = página suelta en `frontend/tools/` (regla del usuario, 17-12-2026)

Cuando el usuario pide un PREVIEW (de un ambiente, efecto, etc.), lee primero `docs/PREVIEWS.md`. Para ambientes ya existe:
`http://localhost:5173/tools/ambiente-full-preview.html?amb=<clave>` (imagen completa, con la cancha, la red y el público del partido).
