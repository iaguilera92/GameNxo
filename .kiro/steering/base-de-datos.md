---
inclusion: always
---
# Base de datos y cuentas: viene pronto

Se va a añadir una base de datos con cuentas. Cada cuenta guardará lo que compró y lo que tiene equipado (ESPECIAL, DEFENSIVO,
ULTI, efecto de carga, color), y el servidor lo validará y se lo mostrará al rival. Antes de tocar poderes, tienda, perfil o el
protocolo del partido, lee `docs/BASE-DE-DATOS.md` (lo que ya existe, lo que falta y las reglas).

Reglas mínimas:

- **El id de un poder no se cambia nunca.** El nombre visible va aparte. Si hay que renombrar, se añade la migración en
  `frontend/src/domain/migrate.ts` (ejemplo: `smash:star` → `smash:light`).
- Lo que se guarda por cuenta va en `frontend/src/domain/` (TypeScript puro, sin Phaser ni DOM) y pasa por `PlayerRepository`.
- Un poder nuevo se define en un solo sitio con su id fijo; evita repartir sus colores y sonidos en más tablas.
- Nada de compras, nivel, monedas ni poderes se decide en el cliente: el servidor lo valida con `domain/operations.ts`.
- **Rareza (especial · épica · legendaria; la `default` es solo lo que viene de inicio, no hay "normal"):** cada habilidad, poder o ítem NUEVO se crea PREGUNTANDO ANTES al usuario qué rareza tiene; no la asumas. Hoy (ItemRarity en domain/shopCatalog.ts): ULTIS, ESPECIAL y DEFENSIVO según su tabla; CARGANDO GOLPE y EFECTOS DE PELOTA cada uno clasificado; ESTILOS de ropa (color:*) todos especiales; mascotas épicas.
- (09-12-2026) DECIDIDO: base de datos **Supabase**; el inicio de sesión pasa por el servidor del juego (Play Games, Facebook, Google, Apple, invitado).
  Una cuenta con varias llaves; el invitado puede enlazar su cuenta en AJUSTES y conserva su progreso. Definición completa: `docs/BASE-DE-DATOS.md`,
  sección "Cuentas, inicio de sesión y base de datos". También decidido: el servidor es la única fuente de la verdad y se parte de cero (sin migrar
  perfiles de `localStorage`).
- (09-12-2026) Tablas, seguridad y datos iniciales: `backend/db/RacketsFuryBD.sql`, GENERADO con `frontend/tools/gen-supabase-sql.mjs` desde los
  catálogos de `frontend/src/domain/`: no se edita a mano.
- **REGLA (09-12-2026, usuario): `backend/db/RacketsFuryBD.sql` SIEMPRE AL DÍA.** Todo cambio que agregue o cambie un registro que la BD
  necesita (ítem nuevo, habilidad o poder, personaje, precio, premio, misión, configuración…) regenera el script EN ESE MISMO CAMBIO: desde
  `frontend/`, `npx tsx tools/gen-supabase-sql.mjs` y después `npx tsx tools/check-supabase-sql.mjs` (0 errores). Si el dato es de una tabla
  o columna que el generador no conoce, agregarlo al generador y al verificador. La idea es BORRAR la BD completa y, al correr el script,
  que se cree desde cero con todo lo necesario: por ahora NO se conservan cuentas ni datos de jugadores (hasta que el usuario diga lo
  contrario), así que no hacen falta migraciones (la sección 8, ACTUALIZACIÓN, no es obligatorio ampliarla).
- (10-12-2026, usuario) `backend/db/RestaurarBD.sql`: borra todos los JUGADORES y conserva el catálogo (pruebas). Lo genera el mismo
  `gen-supabase-sql.mjs`: una tabla nueva sin datos iniciales es de jugadores y debe apuntar a `usuarios`; una con datos iniciales es catálogo.
- (10-12-2026, usuario) `backend/db/EliminarBD.sql`: borra TODO lo que crea `RacketsFuryBD.sql` para recrearla de cero (también generado).
- (09-12-2026) Ofertas −30 % con dinero real: solo ítems con `items.admite_descuento` (los legendarios nunca); se cobran con el producto
  `<id>_oferta`, al precio de `shopRotation.offerClp` (el −30 % bajado al terminado en 90). Cambiar el precio en pesos de un ítem con rebaja
  → cambiar también su producto `_oferta` (y en Google Play Console y App Store Connect).
