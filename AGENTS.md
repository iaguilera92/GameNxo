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
