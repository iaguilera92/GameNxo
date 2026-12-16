# Base de datos y cuentas (PRÓXIMO PASO DEL PROYECTO)

Pronto se añade una base de datos con cuentas. Cada cuenta guardará qué poderes compró y cuál tiene equipado (ESPECIAL,
DEFENSIVO, ULTI, efecto de carga, color), y el servidor lo usará para validar y para mostrárselo al rival. Este documento
fija lo que ya existe, lo que falta y las reglas para no complicar la migración. Redactado el 12-11-2026 tras revisar el código.

## 1. Lo que ya existe

| Pieza | Dónde | Estado |
|---|---|---|
| Modelo del jugador (`owned`, `equipped`, monedas, nivel, pase, ranked…) | `frontend/src/domain/player.ts` | TypeScript puro, sin Phaser. Hecho para moverse al backend |
| Validación de lo guardado | `frontend/src/domain/migrate.ts` | Descarta ids que no existen y poderes que el jugador no posee. Aquí van las migraciones de ids renombrados |
| Operaciones (comprar, equipar…) | `frontend/src/domain/operations.ts` | Puras: no mutan el estado. El servidor puede ejecutar las mismas |
| Guardado | `frontend/src/domain/playerStore.ts` | Hoy `localStorage` (en el teléfono). Trae un `PlayerRepository` para cambiarlo por una API |
| Catálogo de la Tienda | `frontend/src/domain/shopCatalog.ts` | Ítem `<tipo>:<id>`, precio, nivel mínimo |
| Poderes | `domain/smashPowers.ts`, `defensivePowers.ts`, `infernoPowers.ts`, `chargeFx.ts`, `charColors.ts` | Cada uno con su lista de ids y su función `...Owned` |
| Servidor | `backend/` | Sin cuentas ni base de datos. No sabe qué poder tiene cada jugador |

ESPECIAL GIRASOL (`smash:girasol`, 14-12-2026, ÉPICO): flor dorada y estela de pétalos inspiradas en la ULTI Tulipán, con floración e impacto menores porque es un especial. Precio de especial épico: 90 de dinero / $2.490 CLP. Usa las acciones existentes `smash-armed` y `smash-cine` con `element: 'girasol'`; la potencia y el aturdimiento son los del especial. El bot 1v1 no usa épicos; el bot 2v2 puede llevarlo.
DEFENSIVO RELÁMPAGO (`defensive:lightning`, 18-11-2026, ÉPICO, solo dinero real): azul neón, rayo y rastro de rayos en el suelo (`fx/elementImpactFx.ts` `lightningFloorTrail`, `lightningBodyFx(..., neon)`), tiempos `LIGHTNING` en `logic/DefensiveMoves.ts`. Red: acción `defensive` con `kind: 'lightning'` (+ `chg`, `out`, `in`). El bot no lo usa (épica).
DEFENSIVO TIEMPO LENTO (`defensive:slowmo`, 18-11-2026, LEGENDARIO, solo dinero real, $59.990): el mundo va a `SLOWMO.k` (0,4) con penumbra mientras corres a la pelota y, al llegar, cinemática de 2 s con la cámara cerca y una estirada que devuelve con un golpe cargado al máximo (`MatchScene.startSlowmo` / `updateSlowmoHit` / `slowmoShot`, `fx/slowmoCine.ts`, constantes `SLOWMO` en `logic/DefensiveMoves.ts`). Icono: `drawSlowmoIcon` (`ui/icons.ts`). Red 1v1: el rival ve la carrera por los estados y recibe `defensive` con `kind: 'slowmo'` (+ `x`, `y`, `tx`, `ty`, `side`, `ms`) al empezar la cinemática; el juez es quien lo usa, así que mientras dura nadie suma punto. **2v2 online: bloqueado** ("Pronto en 2v2 online"): frenar el mundo en un teléfono descuadra a los bots del host. El bot no lo usa (legendario).
DEFENSIVO EMBESTIDA (`defensive:perro`, id fijo `perro`, ÉPICO, precio de defensivo épico: 590 / $2.490): DEFENSIVO de la MASCOTA perro. Se compra y se asigna SOLO en MASCOTAS (`ShopItem.petOnly`: fuera de la rotación de la Tienda y del Pase; `DefensivePowerDef.pet`: fuera del diálogo del DEFENSIVO). `equipDefensive` exige `equipped.mascota === 'perro'`; `unequipMascota` lo devuelve al DASH. En el partido se congela la jugada (SmashCinematic sin efectos), el perro corre (`perro-dash`, bucle) y da el cabezazo (`perro-embestida`, una vez) y devuelve (`MatchScene.dogReturn` / `dogShot`). Red 1v1: acción `defensive` con `kind: 'perro'` (+ `bx`, `by`, `bz` de la pelota y `run` ms); el otro teléfono ve al perro del rival y su golpe llega con `game:hit` (`defensive: true`). Aún no en 2v2 online. El bot no lo usa.

(24-11-2026, usuario) Rarezas: **Default · especial · épica · legendaria**. La rareza normal ya no existe: DESTELLO, carga FUEGO y las estelas Rojo, Verde, Oro y Rosado pasaron a especial (`ItemRarity` en `shopCatalog.ts`). Lo de abajo es el historial.

Cada ítem de la Tienda tiene `rarity` (normal · especial · épica · legendaria; hoy: ULTIS, ESPECIAL y DEFENSIVO especiales salvo el DESTELLO, normal, y el ESPECIAL COMETA (`smash:comet`), épica; cargando golpe: Fuego normal, Energía especial, Tulipán épica; EFECTOS DE PELOTA: Brasas, Hielo, Neón y Humo especiales, Tulipanes y Corazones épicas, Estrellas legendaria, Arcoíris y Estrellas legendarias; Rojo, Verde, Oro y Rosado normales. `style:classic` es POR DEFECTO: sin estela) y `realMoneyOnly` (solo dinero real: las ULTIS y la rareza épica o legendaria). Esas dos marcas son datos de catálogo, no de la cuenta: el servidor las lee del mismo catálogo.

El tutorial por nivel guarda en la cuenta los avisos ya vistos (`PlayerState.tutorial`, ids de `domain/tutorial.ts`: no se cambian nunca).

(24-11-2026) Ids nuevos fijos: `smash:default` y `inferno:default` (iniciales de todos, rareza Default, no se venden). `smash:fire` e `inferno:fire` pasan a ser ítems de la Tienda. `migrate.ts` ya no regala la ULTI equipada: solo la deja si la tiene.

Lo que se guarda por cuenta son solo ids (`smash:ice`, `defensive:blink`, `equipped.smash = 'ice'`…): pesa casi nada.

## 2. Cómo se enteran hoy los rivales (hay que cambiarlo con cuentas)

- ESPECIAL: el rival lo sabe cuando el otro teléfono lo arma (`smash-armed`, `data.element`) o lanza la cinemática (`smash-cine`).
- ULTI: llega en `inferno-cine` (`data.power`; con la ULTI LEGENDARIA `energy` también `bx`, `by` y `seed` para el guion de su cinemática, 17-11-2026). DEFENSIVO: acción `defensive` con `data.kind`.
- `backend/src/socket/guard.ts` copia los valores de texto (máx. 32 caracteres) sin comprobar que sean poderes que existen.
- El servidor tampoco comprueba que el jugador posea el poder que dice usar. Hoy confía en el cliente.

Objetivo con cuentas: el servidor guarda lo comprado y lo equipado, comprueba que el poder es suyo y manda el equipamiento
del rival al empezar el partido, en vez de que el rival lo descubra al usarlo.

## 3. Reglas desde ya (para cualquier IA que toque poderes)

1. **El id de un poder no se cambia nunca.** El nombre que se ve (`name`) es aparte. Si hay que renombrar, se conserva el id
   viejo o se añade una migración en `domain/migrate.ts` (pasó con ESTRELLA → LUZ: `smash:star` → `smash:light`).
   Cuando exista la base de datos, esa tabla de renombres también se aplica en el servidor.
2. **Un poder nuevo** = un id nuevo en su archivo de `domain/`, un ítem en `shopCatalog.ts` y su aspecto. Hoy el aspecto está
   repartido en varias tablas (`SMASH_LOOK` en `fx/smashFx.ts`, `INFERNO_LOOK` y `EXTRA_HIT` en `fx/InfernoFx.ts`, `BLAST` y
   `AFTER` en `fx/ImpactFx.ts`, `GLOW` en `fx/smashElementFx.ts`, `POWER_WALL` en `fx/wallFx.ts`, el filtro de
   `ui/AbilityButton.ts`). Añadir un poder obliga a tocar unos 8 archivos.
3. **Lo que se guarda va en `domain/`**, sin Phaser ni DOM. No guardar nada de la cuenta en `localStorage` fuera de
   `PlayerRepository` (hoy `Stats.ts`, `Settings.ts` y el modo dev usan claves propias: son del dispositivo, no de la cuenta).
4. **No fiarse del cliente.** Cualquier dato que decida compras, nivel, monedas o poderes se valida en el servidor con las mismas
   operaciones de `domain/operations.ts`.
5. **Los tres casos del partido** (usuario, bot, rival online) siguen valiendo (`.kiro/steering/partido.md`): el rival online
   verá los poderes que el servidor diga que tiene.

## 4. Qué falta por poder (ordenado)

1. **Registro único por poder**: un archivo por tipo (ESPECIAL, DEFENSIVO, ULTI) con id fijo, nombre, precio, aspecto, impacto,
   marca en el suelo y sonidos. Sustituye a las tablas sueltas del punto 3.2.
2. **Sonidos propios por poder.** Hoy:
   - ESPECIAL: ninguno propio. Todos comparten `cargando`, `golpe-fuerte`, `stun` y `electricidad`.
   - ULTI: propio en fuego, rayo y hielo (`ulti-*`, `impacto-ulti-*`). Viento, tulipán, sombra, luz, ultra efecto y ráfaga (17-11-2026) usan el genérico. ULTRA EFECTO (`inferno:ultra`) y RÁFAGA (`inferno:barrage`, 17-11-2026) no tienen hoja de sprites: se dibujan por código (`fx/InfernoFx.ts`, `fx/barrageFx.ts`, `ballArtOf` = undefined). BOLA DE ENERGÍA (`inferno:energy`, 17-11-2026, LEGENDARIA) tampoco: esfera por código (`fx/energyBallFx.ts`) y cinemática extra (`logic/EnergyRally.ts`, `fx/energyBallCine.ts`). HURACÁN (`inferno:hurricane`, 17-11-2026, LEGENDARIA): misma cinemática con viento, tornado y esfera amarilla (`fx/hurricaneFx.ts`, `planHurricane`); `inferno-cine` lleva `power`. Su 1.er golpe (19-11-2026) vuela como la bola del huracán, algo más grande que la del smash (`InfernoFire.hurricaneScale` = `HURRICANE.firstHit.ball`), y explota al llegar al rival o a la máquina de la demo (`infernoImpactFx` 'hurricane', `firstHit.impactK`).
   - DEFENSIVO: `dash-1`, `dash-destello`, `dash-shadow`, `dash-jump`. PATINAJE reutiliza otros (la VOLTERETA se quitó en el cambio 985). El sonido del DASH
     cambia según el ESPECIAL equipado (`dashSfx`, eléctrico con rayo): separarlo.
3. **Efectos de los defensivos fuera de `MatchScene`** (hoy están dentro de `startShadow`, `startJump`, `startFlip`,
   `startSkate`, `startBlink`…) a un archivo propio con una función por poder.
4. **Contrato de datos del servidor**: lista de ids válidos, qué compra desbloquea cada uno, esquema de la cuenta, migración de
   ids, qué viaja al rival al empezar el partido. Sale de `PlayerState` y `Loadout`.
5. **Cuentas y base de datos**: otro `PlayerRepository` (API), identificación, y validación en el servidor de cada operación.
   Decidir el motor y el alojamiento con el dueño del proyecto antes de empezar.

## 5. Lo que NO está decidido

(09-12-2026) Ya decidido: base de datos **Supabase** y el inicio de sesión pasa por el servidor del juego (ver la sección de la definición, al final).
(09-12-2026, usuario) También decidido: el SERVIDOR es la única fuente de la verdad (el teléfono muestra y pide; el servidor decide y guarda);
los perfiles que hoy están en `localStorage` NO se suben (se empieza de cero con la BD); el progreso se guarda en TABLAS (no un JSON por usuario).
Ver "Privacidad: cada jugador ve solo lo suyo" más abajo.

## Maestrías y ZONA por personaje (pendiente de construir)

Cada personaje tendrá una pasiva (Nxo = Agilidad, Mai = Precisión, hasta +10 %) que sube con **puntos de Maestría** ganados al ganar partidos
(solo desde el nivel 20 de la cuenta), y los atributos de ZONA pasan a guardarse **por personaje**. Nuevos datos por cuenta: `mastery` (puntos por
`skin`) y `zone.stats` por `skin`. Todo en `domain/`, validado en el servidor con `operations.ts` (`awardMastery`). Definición completa y decisiones
abiertas: `docs/MAESTRIAS.md`.

Liga 2v2 (neto semanal de monedas 2v2, recompensas, `league2v2`, marcos 2v2): ver `docs/LIGA-2V2.md`. Lo que decide ahí el servidor (sync, anotar partido, cobrar) está en `domain/league2v2.ts`.

## Cuenta e inicio de sesión (27-11-2026)

- Pantalla INICIAR SESIÓN (`scenes/LoginScene.ts`) en una cuenta nueva: FACEBOOK, GOOGLE, APPLE | GOOGLE PLAY e INVITADO. Hoy solo funciona INVITADO.
- `PlayerState.account` (`domain/account.ts`: `provider` facebook | google | apple | playgames, `uid`, `email` opcional). Sin ella = invitado. Ids de proveedor fijos. `migrate.ts` la valida (`parseAccount`).
- AJUSTES: invitado = VINCULAR CUENTA (los mismos botones, `ui/authButtons.ts`); con cuenta = CERRAR SESIÓN (confirma, `playerStore.signOutLocal` borra el perfil del teléfono y la app se reinicia en INICIAR SESIÓN). Con el servidor, al vincular el progreso del invitado pasa a la cuenta.
- (09-12-2026) DECIDIDO: Supabase. Ver la sección **Cuentas, inicio de sesión y base de datos (definición 09-12-2026)** más abajo.

- (03-12-2026) `masteryAdBonus` (por personaje, niveles de maestría ya duplicados con anuncio): se guarda por cuenta; el servidor deberá validar que el anuncio se completó antes de entregar el x2 (hoy lo decide el cliente, igual que el x2 del premio diario).

## Cuentas, inicio de sesión y base de datos (definición 09-12-2026, aprobada por el usuario)

Objetivo del usuario: **ningún jugador pierde su cuenta**, entre por donde entre (Google Play Games, Facebook, Google, Apple) y aunque
cambie de celular. La cuenta vive en la base de datos, no en el teléfono.

### Piezas

- **Base de datos: Supabase** (PostgreSQL). El equipo ya tiene experiencia con ella.
- **Inicio de sesión: a través del servidor del juego** (`backend/`, Node, hoy en Google Cloud). Supabase Auth no trae Google Play Games,
  así que el servidor verifica cada forma de entrar y Supabase solo guarda los datos. Un solo camino para todos los proveedores.
- El teléfono **nunca** habla directo con las tablas: lee y guarda por el servidor (que usa la clave de servicio de Supabase).

### Modelo: una cuenta, varias llaves

1. **Una sola cuenta por jugador**, con todo su progreso (lo de `PlayerState`: nivel, monedas, dinero, personajes, compras, equipamiento,
   pase, liga, maestrías, tutorial…).
2. **Cada cuenta tiene una o varias LLAVES** (formas de entrar): `playgames`, `facebook`, `google`, `apple` y, mientras no vincule nada,
   `guest`. Cada llave guarda el id FIJO que da ese servicio (no cambia aunque cambie el celular). Ids de proveedor: los de `domain/account.ts`.
3. **Una llave pertenece a una sola cuenta** (único por proveedor + id). Una cuenta puede tener varias llaves a la vez.
4. **Cambiar de celular**: instala el juego, entra con CUALQUIERA de sus llaves, el servidor encuentra la cuenta y carga su progreso.
5. Si pierde el acceso a una llave, entra con otra y sigue siendo la misma cuenta.

### Tablas de la cuenta (las columnas definitivas están en "Tablas y columnas de la base de datos")

| Tabla | Qué guarda |
|---|---|
| `usuarios` | id de la cuenta, el progreso (`PlayerState`, como JSON validado con `migrate.ts` o en columnas), fechas de creación y último acceso |
| `usuarios_identidades` | las llaves: cuenta, proveedor (`playgames` · `facebook` · `google` · `apple` · `guest`), id del proveedor, email opcional, fecha de vinculación. Único (proveedor, id) |
| `sesiones` | sesiones activas: cuenta, dispositivo, token (guardado con hash), creada, vence, revocada |

### Cómo se entra (todas por el servidor)

- **Google Play Games (principal en Android)**: al abrir el juego, Play Games reconoce al jugador (casi siempre sin tocar nada) y entrega
  un código de un solo uso. El teléfono lo manda al servidor, que lo verifica con Google y obtiene el id fijo del jugador; busca la llave
  en Supabase (o crea la cuenta) y devuelve una sesión.
- **Facebook / Google / Apple**: el teléfono inicia sesión con el SDK nativo y manda su comprobante (token) al servidor, que lo verifica
  con ese servicio y sigue igual que arriba. Apple es obligatorio en iOS si se ofrecen inicios sociales.
- **INVITADO**: el servidor crea una cuenta real desde el primer momento con una llave `guest` (id generado y guardado en el teléfono).
  Su progreso ya queda en Supabase.
- La **sesión** (token) se guarda en el teléfono y sirve para todo lo demás: guardar progreso, comprar, jugar online (el socket la envía
  al conectarse y el servidor sabe quién es).

### Reglas

1. **El invitado puede ENLAZAR su cuenta desde AJUSTES** (VINCULAR CUENTA, con los mismos medios: Google Play Games, Facebook, Google,
   Apple; `ui/authButtons.ts`). Al enlazar se AGREGA la llave a SU MISMA cuenta: conserva todo su progreso. Imprescindible.
2. **El invitado sin llave sí se pierde al cambiar de celular** (no hay cómo reconocerlo). Para que casi nadie quede así:
   - en Android, entrar con Play Games de forma automática desde el inicio;
   - al que siga como invitado, recordarle enlazar su cuenta en momentos clave (subir de nivel, tras su primera compra, al ganar algo grande).
3. **Una cuenta con llave también puede agregar más llaves** en AJUSTES (por ejemplo Play Games + Facebook) para tener respaldo.
4. **Dos cuentas que chocan**: si la llave que intenta enlazar YA pertenece a otra cuenta (jugó como invitado en un celular y con Play Games
   en otro), **no se mezclan solas**: el juego le muestra las dos (nivel, monedas, personaje) y le pregunta con cuál quedarse. La otra
   queda guardada sin borrarse (se puede recuperar a mano).
5. **CERRAR SESIÓN** (cuenta con llave) borra solo la sesión del teléfono; la cuenta sigue en Supabase. A un invitado sin llave hay que
   advertirle que, si cierra o desinstala, pierde la cuenta (mejor: ofrecerle enlazar antes).
6. Lo que decide compras, monedas, nivel, poderes y premios lo valida el servidor con `domain/operations.ts` (ver el punto 3.4).

### Qué hay que preparar fuera del código

- **Supabase**: crear el proyecto y las tablas; la clave de servicio va solo en el servidor (`/etc/nxogames.env`), nunca en la app.
- **Google Play Console**: activar Play Games Services para el juego y su credencial.
- **Google Cloud**: credenciales OAuth (Android y la del servidor, para canjear el código de Play Games).
- **Facebook Developers** y **Apple** (cuando se agregue iOS): la app y sus claves.

### Orden de trabajo propuesto

1. Tablas en Supabase y conexión del servidor. **HECHO (09-12-2026)**: BD creada con `RacketsFuryBD.sql` y `npm run db:check` con las 35 tablas iguales al script.
2. Inicio de sesión del servidor: invitado y Google Play Games; sesiones. **Invitado, sesiones y vincular: HECHO en el servidor (09-12-2026)**, ver "Inicio de sesión en el servidor". Falta el verificador de cada servicio (Play Games primero).
3. `PlayerRepository` de API en la app (guardar y cargar por el servidor) y el socket identificado con la sesión. **HECHO (10-12-2026)**: sesión de invitado en la app, `/api/perfil` y el socket con la cuenta; ver "El progreso en el servidor". Liga 1v1 y 2v2 también (10-12-2026). Falta subir pase, ruleta y los demás.
4. VINCULAR CUENTA en AJUSTES (agregar llaves) y la pantalla de "dos cuentas que chocan".
5. Facebook, Google y Apple.
6. Validación en el servidor de compras, monedas y premios.

## Tablas y columnas de la base de datos (09-12-2026, usuario; versión 2)

Revisado en toda la app (`PlayerState` y `Loadout` de `domain/player.ts`, catálogos de `domain/`, lo que el servidor guarda hoy en archivos).
Esta versión reemplaza al primer listado. Cambios: SIN tablas de partidas ni de registros (no saturar la BD), los rankings y bots se
calculan y solo se guarda el cierre de cada semana, y se agregan los últimos 15 rivales.
**Las columnas finales están en el script `backend/db/RacketsFuryBD.sql` (versión 3): ver "Script de la base de datos" más abajo,
con lo que cambió respecto de esta lista.**

### Decisiones (usuario, 09-12-2026)

1. **Catálogo en tablas**, con el MISMO id fijo que el código; el aspecto y el comportamiento (sprites, efectos, sonidos, física) siguen
   en el código. Las filas se cargan desde los datos de hoy (`domain/shopCatalog.ts`, `battlePassConfig.ts`, `wheelConfig.ts`…).
2. **El servidor es la única fuente de la verdad.**
3. **Se empieza de cero** (la app aún no está publicada: no hay perfiles que migrar).
4. **Progreso en tablas** (no un JSON por usuario).

### Precios editables en la BD (usuario, 09-12-2026)

Por esto el catálogo va en tablas: **si se cambia el precio de un ítem (por ejemplo un DEFENSIVO) se cambia en la BD y se refleja en la
app**, sin publicar una versión nueva ni tocar código.

- **Inventario ≠ catálogo**: lo que tiene cada jugador está en `usuarios_items`; la lista maestra de lo que existe (precio, rareza, nivel
  mínimo, si está a la venta) está en `items` y las tablas del catálogo. Lo que el jugador ve disponible = catálogo − su inventario
  (lo calcula el servidor).
- **El servidor lee el catálogo de la BD** y lo guarda en memoria; lo vuelve a leer cada pocos minutos (o al avisarle que cambió), así un
  cambio de precio llega sin reiniciar nada.
- **La app pide el catálogo y su Tienda al servidor** al abrirse y al entrar a la Tienda; si no hay conexión usa la última copia (solo
  para mostrar: comprar siempre pasa por el servidor, con el precio de la BD).
- Una oferta que el jugador YA está viendo conserva su precio hasta que termina su ventana (`usuarios_tienda_ofertas`); el precio nuevo
  sale en la ventana siguiente. (Si se quiere que cambie al instante, se borran sus ofertas y el servidor las vuelve a calcular.)
- **Dinero real**: el precio en pesos (`precio_clp`) que se muestra se puede cambiar en la BD, pero lo que COBRA la tienda es el precio
  del producto en Google Play Console / App Store Connect: hay que cambiarlo también ahí (si no, se mostraría un precio y se cobraría
  otro). Lo ideal: la app muestra el precio que le da la propia tienda (Play Billing / StoreKit) para los productos de dinero real.
- El código sigue teniendo el ASPECTO de cada ítem (sprites, efectos, sonidos) con el mismo id; un ítem NUEVO necesita código y luego su
  fila en la BD. Los datos de hoy en `domain/` se cargan como filas iniciales al crear las tablas.

### Convenciones

- Todo en **español, minúscula y con guiones bajos** (tablas y columnas).
- Clave de cada tabla: `id uuid` (generado por la BD) salvo en el catálogo, cuya clave es el **id fijo de texto** del código
  (`smash:ice`, `nxo`, `gold`, `S1`…), y en las tablas 1 a 1 con el usuario, cuya clave es `usuario_id`.
- Fechas: `timestamptz` (con zona horaria). Días y semanas del juego (hora de Chile): `date` (la semana = su lunes; el mes = su día 1).
- Montos y contadores: **enteros** (`integer`; `bigint` si pudiera pasar de 2.000 millones). Precios en pesos chilenos: enteros.
- Todas las tablas de usuario llevan `usuario_id uuid` (referencia a `usuarios`, borrado en cascada).
- `creado_en` / `actualizado_en` solo donde sirve.

### Seguridad

- RLS (reglas de acceso) **activado en TODAS las tablas y sin permisos para la app**: la app nunca habla con Supabase.
- Solo el servidor (clave de servicio, en `/etc/nxogames.env`) lee y escribe, y siempre filtra por el usuario de la sesión.
- Cada jugador ve solo lo suyo; lo que ven los demás es el PERFIL PÚBLICO (ver "Privacidad").

### No saturar la BD (usuario)

- **No se guardan partidas ni lo que pasa en ellas** (golpes, derechas, reveses, puntos…). Solo **contadores**: partidas jugadas, ganadas
  y perdidas (`usuarios_estadisticas`).
- **Sin historial de partidas** por ahora. Sí los **últimos 15 rivales / compañeros** (`usuarios_rivales_recientes`, para agregarlos a
  amigos): al entrar el 16.º se borra el más antiguo.
- **Registros (logs) fuera de la BD**: los registros de partidas siguen en archivos del servidor.
- **Rankings y bots del ranking se calculan** (`domain/rankedBots.ts`); solo se guarda el resultado de cada semana al cerrarla.
- **Borrado automático** (tarea diaria del servidor): reportes de errores y recompensas de anuncios, a los **30 días**; sesiones vencidas
  o revocadas, a los 30 días; ofertas de la Tienda de ventanas pasadas, al terminar la ventana; partidas Ranked pendientes ya liquidadas,
  al liquidarse; solicitudes y regalos de amigos, a los 30 días.

---

### Cuenta e inicio de sesión

**usuarios**: la cuenta (lo de `PlayerState` que es un solo valor)
- `id` uuid
- `nombre` text (nombre de usuario)
- `numero` integer único (número del jugador: 111, 112… nunca cambia; hoy en `friendsStore`)
- `nivel` integer · `xp` integer (EXP dentro del nivel)
- `monedas` integer (competitivas 1v1) · `monedas_2v2` integer · `dinero` integer (billetes: moneda de la Tienda)
- `regalo_tienda_dia` date (último día que recogió el regalo gratis de la Tienda)
- `onboarding_listo` boolean (ya eligió nombre y personaje)
- `mascotas_desbloqueadas` boolean
- (10-12-2026, usuario) `pais` text ("Chile") · `pais_codigo` text (`CL`) · `plataforma` text (`web` · `android` · `ios`): dónde y desde qué
  se CREÓ la cuenta (no cambian al volver a entrar). País = el de la ZONA HORARIA del dispositivo (`America/Santiago` → Chile; tabla
  `backend/src/auth/timezoneCountries.ts`, GENERADA con `node scripts/gen-timezones.mjs` desde la tzdb oficial) y, si no sirve, el del
  idioma (`es-CL`). El idioma solo engaña: un navegador en `es-ES` en Chile salía "España" (10-12-2026). Validado en el servidor
  (`backend/src/auth/origin.ts`, nombre con `Intl.DisplayNames` en español); sin datos útiles = null. Nunca se guarda la IP.
- `creado_en` timestamptz · `ultimo_acceso` timestamptz

**usuarios_identidades**: las llaves de inicio de sesión
- `id` uuid · `usuario_id` uuid
- `proveedor` text (`playgames` · `facebook` · `google` · `apple` · `guest`)
- `proveedor_uid` text (id fijo que da el servicio; en `guest`, el id generado del teléfono)
- `email` text (opcional)
- `vinculado_en` timestamptz
- único (`proveedor`, `proveedor_uid`)

**sesiones**
- `id` uuid · `usuario_id` uuid
- `token_hash` text único (nunca el token en claro)
- `dispositivo` text (modelo / plataforma, para mostrar "sesión abierta en…")
- `creada_en` timestamptz · `vence_en` timestamptz · `revocada_en` timestamptz (null = activa) · `ultimo_uso` timestamptz

### Catálogo del juego (clave = id fijo del código)

**personajes** (`domain/characterPassives.ts`, skins)
- `id` text (`nxo`, `mai`, `flo`…) · `nombre` text · `pasiva_id` text (→ `personajes_pasivas`) · `item_id` text (→ `items`: `skin:<id>`)
- `jugable` boolean (false = solo retrato, "pronto") · `activo` boolean

**personajes_pasivas**
- `id` text (`agility`, `precision`, `strength`, `spin`, `resistance`) · `nombre` text · `descripcion` text · `combo` text
- `valor_min` numeric · `valor_max` numeric (0,01 a 0,10 según maestría)

**personajes_reacciones** (qué reacciones / emotes tiene cada personaje)
- `personaje_id` text · `reaccion_id` text (`emote:<tipo>:<personaje>` → `items`) · clave (`personaje_id`, `reaccion_id`)

**rarezas**
- `id` text (`default`, `especial`, `epica`, `legendaria`) · `nombre` text · `orden` integer

**items**: TODO lo que se tiene o se compra (`ShopItem`, `domain/shopCatalog.ts`)
- `id` text (`<tipo>:<id>`: `skin:flo`, `smash:ice`, `defensive:perro`, `emote:risa:nxo`…)
- `tipo` text (`ability`, `skin`, `style`, `inferno`, `charge`, `defensive`, `smash`, `emote`, `color`, `zone`, `frame`, `mascota`)
- `nombre` text · `rareza_id` text
- `precio_dinero` integer (billetes; null = no se vende con dinero virtual) · `precio_clp` integer (dinero real, IVA incluido)
- `producto_id` text (→ `productos_tienda`; null = no se vende con dinero real)
- `nivel_minimo` integer · `solo_dinero_real` boolean · `solo_mascotas` boolean · `en_rotacion` boolean
- `disponible` boolean (visible pero aún no se compra) · `activo` boolean

**especiales** · **defensivos** · **ultis** · **efectos_carga** · **estilos_pelota** · **colores_personaje** · **estilos_zona**
(una tabla por tipo; datos propios del tipo; nombre, precio y rareza están en `items`)
- `id` text (el id del poder, sin el tipo: `ice`, `blink`, `hurricane`…) · `item_id` text (→ `items`)
- `elemento` text (fuego, hielo, rayo…; si aplica) · `solo_2v2_bloqueado` boolean (p. ej. TIEMPO LENTO) · `mascota_id` text (defensivo de mascota)
- `por_defecto` boolean (el que viene de inicio: DASH, `smash:default`, `inferno:default`, `style:classic`)

**marcos_perfil**
- `id` text (`gold`, `2v2:gold`…) · `liga_id` text · `modo` text (`1v1` / `2v2`)

**mascotas** (`domain/pets.ts`)
- `id` text (`perro`, `flaca`, `gorda`, `oddie`) · `nombre` text · `rareza_id` text · `item_id` text (16-12-2026: la mascota se COMPRA, ítem `mascota:<id>`, aparte de su DEFENSIVO; la de regalo, `perro`, sin ítem) · `activo` boolean

**ligas** (`domain/ranks.ts`, `rankedConfig.ts`)
- `id` text (`bronze` … `challenger`) · `nombre` text · `orden` integer
- `apuestas` integer[] · `entrada` integer · `premio_semanal_monedas` integer · `premio_semanal_dinero` integer · `premio_semanal_rayos` integer
- `requisito_partidas` integer · `requisito_victorias` integer

**niveles** (`config.ts` `xpToNext`, premios por nivel)
- `nivel` integer · `xp_necesaria` integer · `premio_monedas` integer · `premio_dinero` integer · `premio_item_id` text

**desbloqueos** (`domain/unlocks.ts`)
- `id` text (`zone`, `ulti`, `ranked`, `doubles`…) · `nivel` integer

**misiones** (`domain/matchMissions.ts`, `tutorialMissions.ts`)
- `id` text (`dropZero`, `comboTwice`, `tPerfect`…) · `titulo` text · `monedas` integer · `tipo` text (`partido` / `tutorial`) · `nivel_tutorial` integer · `activa` boolean

**eventos** · **eventos_retos** (`domain/eventosConfig.ts`)
- eventos: `id` text · `nombre` text · `inicio` timestamptz · `fin` timestamptz · `activo` boolean
- eventos_retos: `id` text · `evento_id` text · `titulo` text · `meta` integer · `premio_tipo` text · `premio_cantidad` integer · `premio_item_id` text · `orden` integer

**pase_temporadas** (`BP_SEASON`)
- `id` text (`S1`) · `nombre` text · `mes` date · `inicio` timestamptz · `fin` timestamptz
- `xp_por_nivel` integer · `niveles` integer · `producto_id` text (→ `productos_tienda`: el Pase Premium, uno por temporada) · `activa` boolean

**pase_recompensas** (igual para todos)
- `temporada_id` text · `nivel` integer · `linea` text (`gratis` / `premium`) · clave (`temporada_id`, `nivel`, `linea`)
- `tipo` text (`cash`, `coins`, `coins2v2`, `item`, `character`, `mystery`)
- `cantidad` integer · `item_id` text · `sorpresa_categoria` text (`charge`, `color`, `emote`, `style`) · `sorpresa_legendaria` boolean
- `sorpresa_primero_item_id` text (lo que da si aún no lo tiene)

**ruleta_premios** (`domain/wheelConfig.ts`)
- `id` text · `nivel_ruleta` text (`tier`) · `tipo` text · `cantidad` integer · `item_id` text · `peso` integer · `orden` integer

**cofres** · **cofres_premios** (`domain/chest.ts`)
- cofres: `nivel` integer (0 normal · 1 especial · 2 épico) · `nombre` text · `horas_apertura` integer
- cofres_premios: `cofre_nivel` integer · `monedas` integer · `xp` integer · `dinero` integer · `item_id` text · `peso` integer

**login_diario_premios** (`domain/dailyLogin.ts`)
- `dia` integer · `tipo` text · `cantidad` integer · `item_id` text

**maestria_premios** (`domain/characterPassives.ts`)
- `nivel` integer · `puntos_necesarios` integer · `tipo` text · `cantidad` integer · `item_id` text

**tienda_rotacion** (`ROTATION`, `domain/shopRotation.ts`)
- `tipo` text (categoría) · `horas` integer (12 / 24) · `cantidad` integer (ofertas que muestra) · `item_fijo_id` text · `precio_cambio` integer (CAMBIO de ofertas: 100)

**regalos_amigos_opciones** (`FRIEND_GIFT_OPTIONS`)
- `tipo` text (`coins`, `coins2v2`, `xp`, `cash`) · `cantidad` integer · `peso` integer

**productos_tienda**: cada producto de dinero real tal como está creado en Google Play Console y App Store Connect (09-12-2026, usuario)
- `id` text (ID del producto, EL MISMO en Google y Apple; fijo para siempre, nunca se reutiliza: `defensive_slowmo`, `cash_m`, `pase_s1`)
- `tipo_tienda` text (`consumible` = se gasta: paquetes de dinero · `no_consumible` = se compra una vez: personajes, poderes, el Pase)
- `entrega` text (qué da al validarse: `item` · `dinero` · `pase_premium`)
- `item_id` text (→ `items`, si `entrega` = `item`) · `dinero` integer (si `entrega` = `dinero`) · `temporada_id` text (si `entrega` = `pase_premium`)
- `nombre` text (el que se ve en la ventana de pago) · `descripcion` text
- `precio_clp` integer (precio de REFERENCIA en Chile; lo que cobra de verdad es el precio configurado en cada consola)
- `en_google` boolean · `en_apple` boolean (ya creado y activo en esa consola) · `activo` boolean
- `actualizado_en` timestamptz

**paquetes_dinero**: los paquetes de DINERO virtual que se compran con dinero real (`CASH_PACKS`, `domain/shopCatalog.ts`)
- `id` text (`cash-s` … `cash-max`) · `nombre` text (Puñado, Fajo, Maletín…) · `dinero` integer · `producto_id` text (→ `productos_tienda`)
- `cinta` text (`popular` / `best`) · `orden` integer · `activo` boolean

Reglas de los productos:
- Un ítem, un paquete o un Pase que se vende con dinero real tiene SU fila en `productos_tienda`; el servidor, al validar un pago, busca el
  producto por su id y entrega lo que dice `entrega`.
- El ID del producto se crea igual en las dos consolas y se copia aquí; si una consola obliga a otro formato, se agrega la columna
  `id_google` / `id_apple` (hoy no hace falta: usar minúscula, números y guion bajo).
- Cambiar un precio de dinero real = cambiarlo en las dos consolas y actualizar `precio_clp` (referencia). La app muestra el precio que da
  la propia tienda.

### Progreso de cada usuario

**usuarios_items**: lo que tiene (`owned`)
- `usuario_id` uuid · `item_id` text · `origen` text (`inicio`, `tienda`, `dinero_real`, `pase`, `ruleta`, `cofre`, `regalo`, `maestria`, `evento`) · `obtenido_en` timestamptz
- clave (`usuario_id`, `item_id`)

**usuarios_equipamiento** (`Loadout`, 1 a 1)
- `usuario_id` uuid · `personaje_id` text · `estilo_pelota_id` text · `habilidad_1` text · `habilidad_2` text
- `ulti_id` text · `efecto_carga_id` text · `especial_id` text · `defensivo_id` text · `color_id` text · `estilo_zona_id` text
- `marco_id` text · `marco_2v2_id` text · `mascota_id` text · `reacciones_base_de` text (`emoteDefaultsFrom`)
- (null = el de por defecto)

**usuarios_reacciones**: reacciones equipadas por personaje (`equipped.emotes`)
- `usuario_id` uuid · `personaje_id` text · `posicion` integer · `reaccion_id` text · clave (`usuario_id`, `personaje_id`, `posicion`)

**usuarios_personajes**: progreso por personaje (`mastery`, `zone.stats`)
- `usuario_id` uuid · `personaje_id` text · clave (`usuario_id`, `personaje_id`)
- `puntos_maestria` integer
- `zona_fuerza` integer · `zona_velocidad` integer · `zona_precision` integer · `zona_agilidad` integer · `zona_resistencia` integer

**usuarios_maestria_premios** (`masteryPending`, cobrados, `masteryAdBonus`)
- `usuario_id` uuid · `personaje_id` text · `nivel` integer · clave (`usuario_id`, `personaje_id`, `nivel`)
- `cobrado_en` timestamptz (null = por cobrar) · `duplicado_anuncio` boolean

**usuarios_defensivo_evolucion** (15-12-2026, usuario; `PlayerState.defEvo`, `domain/defensiveEvolution.ts`): EVOLUCIÓN DEL DEFENSIVO, una fila por defensivo usado
- `usuario_id` uuid · `defensivo_id` text (→ `defensivos`) · clave (`usuario_id`, `defensivo_id`)
- `usos` integer (tope 150) · `nivel_cobrado` integer (0 a 5) · `activa` boolean (solo con `nivel_cobrado` = 5)
- Los usos los cuenta el SERVIDOR al pagar cada partido (`MatchReport.defUses`, tope `tope_usos_partido` por defensivo; una vez por partido: `<partido>:def` en `paidMatches`). Operaciones: `defensivo.cobrar` (nivel en orden: EXP y dinero del nivel) y `defensivo.evolucion` (activar / desactivar, solo con el nivel 5 cobrado).
**defensivo_evolucion_niveles** (catálogo, `DEF_EVO`): `nivel` 1 a 5 · `usos_nivel` (10, 20, 30, 40, 50) · `usos_acumulados` · `xp` · `dinero` (2 en el nivel 3, 5 en el 5) · `da_evolucion` (nivel 5). La configuración `defensivo_evolucion` trae `carga_partido` (4 defensivos para que brille el botón) y `tope_usos_partido`.
- En el partido (`scenes/match/powers/DefensiveEvoCtl.ts`): con la evolución activada, tras 4 defensivos el botón DEFENSIVO brilla (morado) y el siguiente devuelve pegando en la red y cayendo como cortita del lado del rival. El rival online lo ve (`defensive` kind `evo`); el bot no la usa; no vale en el 2v2 online. Los defensivos de MASCOTA suben de nivel pero su pantalla de evolución aún no existe (hoy solo en PODERES › DEFENSIVO).**usuarios_zona** (1 a 1)
- `usuario_id` uuid · `rayos` integer

**usuarios_tutorial**: avisos ya vistos (`tutorial`)
- `usuario_id` uuid · `aviso_id` text · clave (`usuario_id`, `aviso_id`)

**usuarios_misiones**: misiones del tutorial ya cumplidas (las del partido NO se guardan: se cobran al terminar el partido)
- `usuario_id` uuid · `mision_id` text · `cumplida_en` timestamptz · clave (`usuario_id`, `mision_id`)

**usuarios_eventos**: avance en los retos de un evento
- `usuario_id` uuid · `reto_id` text · `avance` integer · `cobrado_en` timestamptz · clave (`usuario_id`, `reto_id`)

**usuarios_pase** (`bp`, 1 a 1 por temporada)
- `usuario_id` uuid · `temporada_id` text · clave (`usuario_id`, `temporada_id`)
- `xp` integer · `premium` boolean · `bonus_cobrado` boolean · `bienvenida_gratis_cobrada` boolean · `bienvenida_premium_cobrada` boolean

**usuarios_pase_recompensas**: niveles ya cobrados
- `usuario_id` uuid · `temporada_id` text · `nivel` integer · `linea` text · `cobrado_en` timestamptz · clave (los cuatro primeros)

**usuarios_pase_sorpresas**: lo que le salió en cada PREMIO SORPRESA (para que no cambie)
- `usuario_id` uuid · `temporada_id` text · `nivel` integer · `linea` text · `item_id` text · clave (los cuatro primeros)

**usuarios_ruleta** (`wheel`, 1 a 1)
- `usuario_id` uuid · `ciclo` date · `victorias` integer · `semana` date · `semana_dinero` integer (16-12-2026, AYUDA AL QUE GANA POCO: lunes de la semana y DINERO total ganado al empezarla = `wheel.week` / `wheel.weekCash0`; null = sin anotar; ver docs/ECONOMIA.md §8.1)

**usuarios_ruleta_giros** (`spins` y `bonusSpins` del ciclo; se borran al empezar otro ciclo)
- `id` uuid · `usuario_id` uuid · `ciclo` date · `indice` integer · `extra` boolean (giro de bonificación)
- `nivel_ruleta` text · `premio_tipo` text · `premio_cantidad` integer · `premio_item_id` text
- `cobrado` boolean · `duplicado_anuncio` boolean
- (cambio 822) `partida_id` · `sector_id` · `toques` · `premio_base_cantidad` (sin el bonus del nivel) · `premio_nombre` (del ítem) ·
  `presentado` boolean · único (`usuario_id`, `extra`, `indice`): máx. 5 del día (`indice` 0..4) + los extra del pase

**usuarios_cofre** (`chest`, 1 a 1)
- `usuario_id` uuid · `cofre_nivel` integer · `listo_en` timestamptz

**usuarios_login_diario** (`login`, 1 a 1)
- `usuario_id` uuid · `dia_racha` integer · `ultimo_cobro` date

**usuarios_tienda_ofertas**: ofertas que el servidor le mostró en la ventana actual (se borran al terminar la ventana)
- `usuario_id` uuid · `tipo` text (categoría) · `ventana` integer · `posicion` integer · clave (los cuatro)
- `item_id` text · `precio_dinero` integer · `precio_clp` integer · `descuento` integer (porcentaje)

**usuarios_tienda_cambios**: CAMBIO de ofertas pagado (`shopReroll`)
- `usuario_id` uuid · `semana` date · `tipo` text · clave (los tres)

**usuarios_mascotas**: (las mascotas compradas están en `usuarios_items`; esta tabla no hace falta mientras `mascotas_desbloqueadas` esté en `usuarios`; queda reservada)

**usuarios_modo_riesgo** (`riskMode`, 1 a 1)
- `usuario_id` uuid · `semana` date · `activado_en` timestamptz

**usuarios_estadisticas**: SOLO contadores (no partidas)
- `usuario_id` uuid · `modo` text (`1v1_bot`, `1v1_online`, `ranked`, `2v2`, `2v2_online`) · clave (`usuario_id`, `modo`)
- `jugadas` integer · `ganadas` integer · `perdidas` integer · `abandonos` integer

**usuarios_partidas_pagadas** (cambio 835): los últimos 30 partidos cuyos premios ya entregó el servidor (`partidas_pagadas` del perfil;
la app solo puede agregar, nunca borrar). Cada partido se paga una vez y no se pagan dos con menos de 15 s entre ellos.
- `usuario_id` uuid · `partida_id` text (`^[A-Za-z0-9:._-]{1,60}$`) · `pagada_en` timestamptz · clave (`usuario_id`, `partida_id`)

**usuarios_rivales_recientes**: los últimos 15 rivales o compañeros online (para agregarlos a amigos). Al entrar el 16.º se borra el más antiguo.
- `usuario_id` uuid · `rival_id` uuid · `relacion` text (`rival` / `companero`) · `jugado_en` timestamptz · clave (`usuario_id`, `rival_id`)

### Competitivo (1v1 y 2v2)

**usuarios_ranked** (`ranked`, 1 a 1): la semana en curso
- `usuario_id` uuid · `desbloqueado` boolean · `liga_id` text · `mejor_liga_id` text · `liga_vista_id` text · `semana` date · `mes` date
  · `temporada_cerrada` date
- `semana_partidas` integer · `semana_neto` integer · `semana_victorias` integer · `semana_derrotas` integer · `semana_neto_en` timestamptz
- `total_victorias` integer · `total_derrotas` integer · `racha` / `mejor_racha` integer (totales) · `semana_racha` /
  `semana_mejor_racha` integer (de la semana; 10-12-2026)

**usuarios_liga_2v2** (`league2v2`, 1 a 1)
- `usuario_id` uuid · `liga_id` text · `mejor_liga_id` text · `liga_vista_id` text · `semana` date
- `semana_partidas` integer · `semana_neto` integer · `semana_victorias` integer · `semana_derrotas` integer · `semana_neto_en` timestamptz
- `total_victorias` integer · `total_derrotas` integer · `racha` / `mejor_racha` / `semana_racha` / `semana_mejor_racha` integer
  (10-12-2026)

**ranking_semanal**: el CIERRE de cada semana (lo único que se guarda del ranking; las recompensas por cobrar salen de aquí)
- `id` uuid · `usuario_id` uuid · `modo` text (`1v1` / `2v2`) · `semana` date · único (`usuario_id`, `modo`, `semana`)
- `liga_id` text · `partidas` integer · `victorias` integer · `neto` integer · `posicion` integer · `sube_a` text
- `premio_monedas` integer · `premio_dinero` integer · `premio_rayos` integer · `cobrado_en` timestamptz
- (se borran las semanas ya cobradas de más de 8 semanas)

**partidas_pendientes**: partida Ranked con su apuesta en curso (`ranked.pending`, para liquidarla una sola vez). Se borra al liquidarla.
- `id` text (id de la partida) · `usuario_id` uuid · `modo` text · `liga_id` text · `apuesta` integer · `entrada` integer · `premio` integer
- `riesgo` integer (multiplicador del modo riesgo) · `empezada_en` timestamptz

### Economía

**transacciones**: pagos con dinero real (ver "Pagos con dinero real"). No se borran (son pagos).
- `id` uuid · `usuario_id` uuid · `tienda` text (`google` / `apple`) · `tienda_transaccion_id` text · único (`tienda`, `tienda_transaccion_id`)
- `producto_id` text (→ `productos_tienda`) · `precio_pagado` integer · `moneda` text (CLP, USD…, lo que cobró la tienda) · `estado` text (`validada`, `entregada`, `reembolsada`, `cancelada`)
- `comprobante` text (token / recibo) · `creada_en` timestamptz · `entregada_en` timestamptz · `reembolsada_en` timestamptz

**usuarios_ganancias** (10-12-2026, usuario, cambio 821): LO GANADO por origen, solo TOTALES (sin historial: no saturar)
- `usuario_id` uuid · `origen` text (`pase`, `ruleta`, `cofre`, `premio_diario`, `tienda` = regalo gratis, `liga_1v1`, `liga_2v2`,
  `maestria`, `amigos`) · clave (`usuario_id`, `origen`)
- `monedas` · `monedas_2v2` · `dinero` · `rayos` · `items` (ítems nuevos recibidos) · `cobros` (veces que cobró) integer · `actualizado_en`
- Nunca bajan: el servidor guarda el mayor de cada columna. La app los suma en `frontend/src/domain/earnings.ts` (`tally`, al final de
  cada función que cobra un premio).

**anuncios_recompensas**: cada x2 / premio por anuncio, validado (una vez por anuncio). Se borran a los 30 días.
- `id` uuid · `usuario_id` uuid · `anuncio_id` text único (id de la verificación del anuncio) · `motivo` text (`ruleta`, `maestria`, `premio_diario`…)
- `referencia` text · `entregado_en` timestamptz

### Amigos

**amigos**: una fila por cada lado de la amistad
- `usuario_id` uuid · `amigo_id` uuid · `desde` timestamptz · clave (`usuario_id`, `amigo_id`)

**amigos_solicitudes** (se borran al aceptar / rechazar, o a los 30 días)
- `de_id` uuid · `para_id` uuid · `enviada_en` timestamptz · clave (`de_id`, `para_id`)

**amigos_regalos** (se borran al cobrarlos, o a los 30 días; `giftSent` = el último envío por amigo)
- `id` uuid · `de_id` uuid · `para_id` uuid · `tipo` text · `cantidad` integer · `enviado_en` timestamptz · `cobrado_en` timestamptz

(Los retos de duelo duran 30 s: siguen en la memoria del servidor, no en la BD.)

### Soporte y configuración

**reportes_errores** (se borran a los 30 días)
- `id` uuid · `usuario_id` uuid · `texto` text · `datos` jsonb (versión, dispositivo, escena) · `creado_en` timestamptz

**configuracion**: valores generales que el servidor cambia sin publicar la app (modo riesgo activo, temporada vigente, evento activo…)
- `clave` text · `valor` jsonb · `actualizado_en` timestamptz

### Quitadas respecto del primer listado (no saturar)

`partidas`, `partidas_jugadores`, `partidas_misiones`, `partidas_registros` (no se guardan partidas; solo contadores),
`movimientos_monedas` (sin historial de monedas), `dispositivos` (va en `sesiones`), `bots_ranking` y `ranked_semanas` (se calculan;
el cierre va en `ranking_semanal`), `ranked_temporadas` (el mes va en `usuarios_ranked`), `usuarios_ranked_semanas` y
`usuarios_liga_2v2_semanas` (van en `ranking_semanal`), `amigos_retos` (memoria del servidor), `amigos_encuentros` (ahora
`usuarios_rivales_recientes`), `modo_riesgo` (va en `configuracion`), `usuarios_zona_atributos` (va en `usuarios_personajes`),
`tutorial_avisos` y `reacciones` (los avisos son ids del código; las reacciones son `items`), `tienda_precios` (los precios están en `items`).

## Script de la base de datos (versión 3, 09-12-2026, usuario)

- **Archivo:** `backend/db/RacketsFuryBD.sql`. Crea las 68 tablas, los índices, las funciones, la seguridad y los datos iniciales:
  catálogo (personajes, pasivas, 206 ítems con sus precios, mascotas, poderes por tipo, colores, estilos de zona), 124 productos de
  dinero real, ligas y su economía, niveles, desbloqueos, misiones, eventos, el Pase S1, la ruleta, los cofres, el premio diario, la
  maestría, la rotación de la Tienda, los regalos y la configuración (750 filas).
- **Se GENERA, no se edita a mano:** desde `frontend/` ejecutar `npx tsx tools/gen-supabase-sql.mjs`. Lee los catálogos de
  `frontend/src/domain/` (no hay valores copiados a mano) y, si el código cambió de forma, se detiene y dice qué revisar. Al agregar algo
  al catálogo en el código, volver a generarlo.
- **Cómo se ejecuta:** Supabase › SQL Editor › pegar el archivo entero › Run. Va en UNA transacción: si algo falla, no queda nada a medias.
  Se puede ejecutar otra vez: crea solo lo que falta y NO pisa filas que ya existen (un precio cambiado en la BD se conserva). Al final
  muestra cuántas filas quedó en cada tabla del catálogo. El editor puede advertir "operaciones destructivas" por los `delete` de la
  función de limpieza: es esperable (no borra nada al crearla).
- **REGLA (09-12-2026, usuario): el script SIEMPRE al día.** Todo registro nuevo o cambiado que la BD necesite (ítem, habilidad, personaje,
  precio, premio, misión, configuración…) regenera `RacketsFuryBD.sql` en el mismo cambio. Por ahora la BD se BORRA completa y se crea
  desde cero con el script: no se conservan cuentas ni datos de jugadores hasta que el usuario lo diga, así que no hacen falta migraciones.
- **BD creada con una versión anterior del script** (si alguna vez no se borra): correr el script nuevo entero. Su sección 8
  (ACTUALIZACIÓN) agrega primero lo que les falta a las tablas que ya existen (hoy `items.admite_descuento` y
  `productos_tienda.variante` con sus restricciones, marca los 14 ítems con rebaja y los productos de rebaja, suma las claves nuevas de
  `configuracion.tienda` y, 10-12-2026, `usuarios.pais`, `pais_codigo` y `plataforma`); después los datos agregan solo las filas nuevas (los 14 productos `_oferta`). En una BD nueva esa sección no
  hace nada. Una columna nueva en una tabla que ya existía se agrega también ahí, en el generador: el verificador compara lo que agrega
  con el `create table`.
- **RestaurarBD.sql (10-12-2026, usuario)**, al lado de `RacketsFuryBD.sql` y GENERADO por el mismo `gen-supabase-sql.mjs`: en PRUEBAS,
  borra TODOS los jugadores sin recrear la BD (`truncate` de las 33 tablas de jugadores: cuentas, llaves, sesiones, progreso, compras,
  amigos, rankings, pagos y reportes; el número de jugador vuelve a 111) y NO toca el catálogo (las 35 tablas con datos iniciales:
  personajes, ítems y precios, poderes, mascotas, ligas, pase, premios, productos, configuración). Tablas de jugadores = las que no tienen
  datos iniciales; el generador se detiene si una de ellas no apunta a `usuarios`. `check-supabase-sql.mjs` lo revisa (no toca el catálogo,
  vacía todas las de jugadores, ninguna que se conserva apunta a una que se vacía). Supabase › SQL Editor › pegar entero › Run. No se deshace.
- **EliminarBD.sql (10-12-2026, usuario)**, también GENERADO por `gen-supabase-sql.mjs`: borra TODO lo que crea `RacketsFuryBD.sql` (las 68
  tablas con sus índices y disparadores, las 3 funciones y la secuencia; jugadores y catálogo) para volver a crearla desde cero. No toca lo de
  Supabase (auth, storage) ni el esquema `public`. Orden: `EliminarBD.sql` › Run, después `RacketsFuryBD.sql` › Run. El verificador comprueba
  que borra exactamente lo que el script crea. No se deshace.
- **Cambiar un precio:** en la BD (`items.precio_dinero` / `items.precio_clp`; con dinero real, además `productos_tienda.precio_clp` y el
  precio en Google Play Console y App Store Connect). El código deja de mandar cuando el servidor lea el catálogo de la BD.
- **Revisado dos veces:** (1) el esquema contra este documento; (2) los datos contra el código con un verificador aparte que relee el
  `.sql` como texto (`npx tsx tools/check-supabase-sql.mjs`, después de generarlo): más de 20.000 comprobaciones (columnas, NOT NULL,
  CHECK, claves únicas y foráneas, orden de creación, precios con `priceFor` / `clpFor`, Pase, ruleta, cofres, ligas, misiones, y que cada
  oferta rebajada que muestra la Tienda tenga su producto al mismo precio, y que la sección 8 deje una BD anterior igual a una nueva).
  NO se ha ejecutado aún en un PostgreSQL real.

### Conexión del servidor (09-12-2026, usuario)

- La BD ya está creada en Supabase con `RacketsFuryBD.sql`: los 35 conteos de los datos iniciales coinciden con el script.
- Solo el SERVIDOR se conecta, con `SUPABASE_URL` y `SUPABASE_SECRET_KEY` (la clave SECRETA `sb_secret_…`, o la `service_role`
  antigua). En el PC van en `backend/.env` (copia de `backend/.env.example`; no va a git) y en la EC2 en `/etc/nxogames.env`. La clave
  pública (publishable / anon) no se usa: el servidor la rechaza.
- Código: `backend/src/db/supabase.ts` usa la API REST de Supabase con el fetch de Node, sin dependencias (`select`, `count`, `ping`) y
  nunca deja la clave en un log ni en un error. Al arrancar el servidor prueba la conexión (y otra vez cada 5 minutos) y lo dice en el log;
  `/api/health` muestra `db: { configured, ok }`. Sin variables, o con una clave equivocada, el servidor sigue funcionando sin BD.
- Probar la conexión: desde `backend/`, `npm run db:check`. Cuenta las filas de cada tabla del catálogo y las compara con el script.
- Falta (siguiente paso): que el servidor LEA el catálogo y los precios de la BD, y las cuentas con su inicio de sesión.

### Inicio de sesión en el servidor (09-12-2026, usuario)

Propio del servidor y SIN contraseñas (no se usa Supabase Auth: no trae Google Play Games y la app no habla con Supabase).

- **Código:** `backend/src/auth/authService.ts` (reglas), `accountStore.ts` (tablas `usuarios`, `usuarios_identidades`, `sesiones`),
  `rateLimit.ts` y las rutas `backend/src/api/authRoutes.ts`.
- **Invitado:** `POST /api/auth/guest` sin nada crea la cuenta real y devuelve `token`, `account` y `guestSecret`. El `guestSecret`
  sale UNA sola vez y el teléfono lo guarda para volver a entrar si la sesión vence: `POST /api/auth/guest { guestSecret }`. En la BD queda
  solo su hash (`proveedor_uid` de la llave `guest` = sha256).
- **Sesión:** token al azar de 256 bits; en `sesiones` solo su hash. Va en `Authorization: Bearer <token>`. Vence a los 90 días sin uso;
  cada uso la extiende (se escribe a lo más una vez por hora). `GET /api/auth/me` muestra la cuenta y sus llaves; `POST /api/auth/logout`
  la revoca.
- **Vincular (usuario, imprescindible):** `POST /api/auth/link { provider, proof }` con la sesión agrega Play Games, Facebook, Google o
  Apple a la MISMA cuenta (el invitado conserva todo). Si esa llave ya es de otra cuenta responde 409 `llave_de_otra_cuenta` con las dos
  cuentas (`actual`, `otra`) para que el jugador elija: no se mezclan. `POST /api/auth/login { provider, proof }` entra con esa llave
  (o crea la cuenta).
- **Falta:** el verificador de cada servicio (comprueba `proof` con Google / Facebook / Apple). Mientras no esté, esas rutas responden 501
  `proveedor_no_disponible`. Primero Play Games: necesita Play Games Services activado en Google Play Console y la credencial OAuth del
  servidor.
- **Límites:** 30 pedidos por minuto por IP y 10 cuentas de invitado nuevas por hora por IP.
- **Pruebas:** `backend/test/auth.test.ts` (BD en memoria) y, contra la BD real, `npm run auth:check`. Crea una cuenta de invitado de
  prueba, la recorre completa y la borra.
- **En la app (10-12-2026):** `frontend/src/net/session.ts`. `main.ts` llama a `startSession()` al abrir, en segundo plano (no bloquea).
  **(10-12-2026, usuario) La cuenta NUEVA nace al CONFIRMAR el personaje** en la pantalla de inicio (`OnboardingScene.finish` llama a
  `startSession()`), ya con nombre y personaje: abrir la app sin terminarla NO crea filas en `usuarios` (`canCreateGuest`).
  **El MODO DESARROLLO no tiene cuenta** (10-12-2026, usuario): sin sesión, sin registro en la BD, sin subir progreso, sin token en el
  socket ni Facebook; AJUSTES dice `DESARROLLO: SIN CUENTA`. Entrar con FACEBOOK sin invitado crea la cuenta con esa llave.
  Ya terminada la pantalla de inicio: sin sesión entra como invitado y guarda `token`, `expiresAt`, `guestSecret` y la cuenta; con token lo comprueba con `/me` (guarda las
  llaves); con 401 `sesion_invalida` vuelve a entrar con el `guestSecret`; si ese secreto ya no existe (404 `invitado_desconocido`, BD
  recreada) crea un invitado nuevo. Sin servidor (MODO ONLINE apagado, sin red, 5xx, 429) no toca lo guardado y el juego sigue igual. Al
  encender MODO ONLINE en AJUSTES se vuelve a llamar.
  - Se guarda APARTE del perfil, en `localStorage` (`gamenxo.session`; el perfil de pruebas usa `gamenxo.session.dev`). **Pendiente:**
    pasarlo al almacenamiento seguro del sistema (Keystore / Keychain), que necesita un plugin de Capacitor.
  - AJUSTES muestra `CUENTA: INVITADO #<numero>` (se actualiza si la sesión entra con AJUSTES abierto). VINCULAR CUENTA llama a
    `linkAccount(proveedor)` → `POST /api/auth/link`; el comprobante de cada plataforma (`providerProof`) aún no existe, así que responde
    `próximamente` (también con 501). 409 `llave_de_otra_cuenta` ya vuelve como `otra_cuenta` con las dos cuentas: falta su pantalla.
  - (10-12-2026) El progreso y el socket ya van con la sesión: ver "El progreso en el servidor".

### El progreso en el servidor (10-12-2026, usuario; paso 3, segunda parte)

- **Rutas** (`backend/src/api/profileRoutes.ts`, con sesión `Authorization: Bearer`): `GET /api/perfil` → `{ perfil, nuevo }` y
  `PUT /api/perfil { perfil }` → `{ perfil, nuevo: false, ignorados }`. Solo el perfil del dueño del token: ninguna ruta recibe el id de
  otra cuenta. Errores: 401 `sesion_invalida`, 400 `perfil_invalido` (con `campo` y `detalle`), 503 sin BD, 429 (60 por minuto por IP).
  CORS permite `PUT`.
- **Qué guarda** (`backend/src/profile/`; mismo formato en la app, `frontend/src/domain/profileWire.ts`): `usuarios` (nombre, nivel,
  xp, monedas, monedas_2v2, dinero, regalo_tienda_dia, onboarding_listo, mascotas_desbloqueadas), `usuarios_items`,
  `usuarios_equipamiento`, `usuarios_reacciones`, `usuarios_personajes` (maestría y atributos de ZONA), `usuarios_zona` (rayos) y
  `usuarios_tutorial`. `nuevo` = la cuenta aún no tiene fila en `usuarios_equipamiento`. **(10-12-2026) La LIGA 1v1 y 2v2**:
  `usuarios_ranked` (`ranked`), `usuarios_liga_2v2` (`liga_2v2`), `ranking_semanal` (cierres de semana 1v1 y 2v2 con su recompensa;
  `cobrado` sí/no, el servidor pone `cobrado_en`) y `partidas_pendientes` (la partida Ranked con la entrada pagada). Son opcionales en el
  PUT: sin el campo no se toca su tabla; las semanas y las pendientes se reemplazan enteras. Validación: ligas que existen en `ligas`,
  enteros sin negativos (el neto sí puede), fechas válidas, semanas sin repetir (modo + semana), apuesta y riesgo ≥ 1.
  **(10-12-2026, cambio 821) El PASE y LO GANADO**: `pase` (`usuarios_pase`: temporada, xp, premium, bonus_cobrado; y
  `usuarios_pase_recompensas`: niveles cobrados, nivel 0 = bienvenida; solo se AGREGAN, nunca se borran) y `ganancias`
  (`usuarios_ganancias`, el mayor de cada columna). Opcionales en el PUT. Validación: temporada y premio que existen en `pase_temporadas` /
  `pase_recompensas`, premio premium solo con el pase premium, orígenes conocidos sin repetir. El GET da el pase de la temporada activa.
  **(10-12-2026, cambio 822) RULETA, COFRE, PREMIO DIARIO y PREMIOS DE MAESTRÍA**: `ruleta` (`usuarios_ruleta` + `usuarios_ruleta_giros`,
  máx. 5 giros del día), `cofre` (`usuarios_cofre`; null = ya se abrió), `login_diario` (`usuarios_login_diario`) y `maestria_premios`
  (`usuarios_maestria_premios`: cada nivel alcanzado por personaje, `cobrado_en` null = por cobrar). Los puntos de maestría por personaje
  ya iban en `usuarios_personajes.puntos_maestria`. **Para que reinstalar o cambiar de teléfono no devuelva premios**: al guardar, un
  ciclo / semana más viejo que el guardado se ignora; en el mismo ciclo / semana lo cobrado se une y nunca se descobra, un giro ya
  girado conserva su premio y un premio de maestría cobrado sigue cobrado. Al entrar en otro teléfono la app baja este estado.
  **(10-12-2026, cambio 823) CAMBIO de ofertas de la Tienda** en el perfil: `tienda_cambios` { semana, tipos } →
  `usuarios_tienda_cambios` (semana más vieja se ignora; en la misma se suman las categorías; las semanas viejas se borran).
  **(cambio 823) AMIGOS y MODO RIESGO POR CUENTA** (antes en `data/friends.json` y `data/risk-mode.json`, atados al teléfono): las rutas
  `/api/friends/...` y `/api/risk-mode/...` piden la sesión (`Authorization: Bearer`) y ya no llevan el id del teléfono.
  Amigos (`backend/src/friends/friendsDb.ts`): `amigos`, `amigos_solicitudes`, `amigos_regalos` (abrir = `cobrado_en`; el envío de las
  últimas 24 h limita un regalo por amigo y día; los abiertos de más de 2 días se borran) y `usuarios_rivales_recientes` (15 por cuenta,
  desde el emparejamiento del socket con la cuenta del token). El id público de un jugador es su `usuarios.numero` (el uuid nunca sale
  del servidor) y su código es NOMBRE#numero. `FriendsStore` sigue en memoria (cada cuenta se lee la primera vez y cada cambio se guarda en
  orden); los DUELOS siguen solo en memoria. "Visto por última vez" = `usuarios.ultimo_acceso` (a lo más cada 5 min).
  Modo riesgo: `usuarios_modo_riesgo` (la activación de la semana); el multiplicador por partida sigue en memoria (la partida pendiente
  ya guarda su `riesgo`).
  **(cambio 824) ESTADÍSTICAS** `usuarios_estadisticas`: solo contadores por cuenta y modo (jugadas, ganadas, perdidas, abandonos,
  games_ganados, games_perdidos, ultima_partida); una fila por modo, no se guardan partidas. Online (`1v1_online` = amistoso o duelo,
  `ranked`, `2v2_online`): los anota el SERVIDOR al terminar el partido (`backend/src/stats/matchStats.ts`, cuenta del token del socket).
  Contra bots (`1v1_bot`, `ranked_bot`, `2v2`, `evento`): `domain/matchStats.ts`, viajan en el perfil (`estadisticas`), la app no puede
  mandar modos online y cada contador queda en el mayor (nunca baja).
  **(cambio 830) EL SERVIDOR ENTREGA LOS PREMIOS** (en pasos). `POST /api/juego` { ops: [{ op, args }] } hace cada operación sobre el
  perfil GUARDADO con las reglas del juego (`frontend/src/domain/serverOps.ts`, empaquetadas en `backend/src/game/rules.gen.js` con
  `npx tsx tools/build-server-rules.mjs` desde frontend/; npm test falla si quedó viejo), con la hora y el aleatorio del servidor, de a una
  por cuenta. Ya pasan por ahí: ruleta (victoria, girar, toques, cobrar, x2), cofre, premio diario, regalo de la tienda (cambio 830) y
  (cambio 832) TIENDA (comprar: el precio lo calcula el servidor con la oferta de esa hora; cambio de ofertas; ULTI sorpresa; defensivo de
  mascota) y PASE (cobrar nivel y bienvenida: el SORPRESA lo sortea el servidor; bonus; premium).
  (cambio 834) MAESTRÍA (cobrar: el premio oculto lo sortea el servidor; x2), LIGAS 1v1 y 2v2 (entrar cobra la entrada, liquidar, abandono,
  premio semanal) y REGALO DE AMIGO (al abrirlo, el servidor lo suma al perfil con una operación interna que la app no puede pedir).
  (cambio 835) PARTIDO: 'partido.fin' [id, informe] entrega EXP, monedas, MONEDAS 2v2 (apuesta y MVP), misiones, maestría, rachas,
  estadísticas, avisos de la guía y la apuesta del tutorial (domain/matchRewards.ts). La app dice cómo terminó; los montos los calcula el
  servidor; cada partido una vez (`usuarios_partidas_pagadas`). 'tutorial.abandono': la apuesta del tutorial de un partido sin terminar.
  **(cambio 836) ENCENDIDO** (`SERVER_AUTHORITY = true` en frontend/src/domain/serverOps.ts, compartido con el servidor). También pasan por
  operaciones: renombrar, regalos del tutorial, rayos de zona y los avisos "visto" de las ligas. Antes de cada operación el servidor pone
  al día lo que depende de la hora (semana de las ligas, temporada del pase, día de la ruleta, mascotas). **PUT /api/perfil** ya no cambia
  monedas, dinero, ítems ni progreso: de la app solo toma equipamiento, reacciones y avisos del tutorial (sumados, nunca borrados); la
  pantalla de inicio de una cuenta nueva la hace el servidor con el nombre y el personaje elegidos (GameService.mergeAppPerfil).
  **(cambio 839) PARTIDOS ONLINE**: los paga el servidor al terminar, con SU resultado (operación interna 'partido.online' por cuenta, una
  vez por sala: stats/matchStats.ts payOnlineMatch). El 'partido.fin' que manda la app de un partido online (`lan`) en el servidor solo
  paga las MISIONES (id `<partido>:misiones`). La apuesta 2v2 (x1 / x2) viaja en el perfil del emparejamiento (`bet2v2`).
  **(cambio 840) RULETA por victoria**: online la desbloquea el servidor al pagar el partido; contra bots, 'ruleta.victoria' solo vale para
  un partido ya pagado (mismo id en `usuarios_partidas_pagadas`). GIRAR lo sortea
  el servidor y guarda `usuarios_ruleta_giros.semilla`: los toques tiran con esa semilla (salen iguales en el teléfono). El teléfono
  (`net/gameOps.ts`) calcula al instante y manda una cola guardada; con la cola vacía, el perfil del servidor manda. Apagado
  (`SERVER_AUTHORITY = false`) hasta que TODO lo que cambia monedas, dinero e ítems pase por ahí; recién entonces `PUT /api/perfil` dejará
  de aceptar esos campos (si no, un premio se contaría dos veces).
  **Siguen solo en el teléfono** (cada uno en su paso): el historial de las últimas 20 partidas Ranked.
- **Validación en el servidor** (`validatePerfil`): enteros sin negativos (tope 2.000 millones), nivel dentro de la tabla `niveles`,
  fecha AAAA-MM-DD, nombre de hasta 32. Ítems: solo se guardan los que existen en `items` (los demás se ignoran y vuelven en `ignorados`,
  p. ej. los `color:<id>` sin personaje de antes); sin repetidos. Equipado: existe en su tabla del catálogo; de `operations.ts`: el
  personaje, las habilidades, el estilo de pelota y el de ZONA equipados son ítems que tiene; la mascota pide `mascotas_desbloqueadas`; el
  DEFENSIVO de una mascota pide esa mascota puesta; cada reacción equipada es una que tiene (6 casillas por personaje); ZONA hasta 20 por
  atributo. El catálogo se lee de la BD y se guarda 5 minutos en memoria.
  **Pendiente (paso 6):** hoy el servidor acepta cualquier monto coherente que mande la app; que cada compra, premio y cobro lo haga el
  servidor. Los ítems que llegan así se guardan con `origen = 'inicio'` hasta entonces.
- **Cómo escribe** (`SupabaseProfileStore`): tabla por tabla, solo lo que cambió (ítems y avisos: agrega y quita lo justo; personajes:
  upsert y quita los que ya no están; reacciones: se reemplazan; equipamiento y rayos: upsert). Sin transacción (la API REST no las tiene):
  si falla a medias, la app vuelve a mandar el perfil entero y queda igual. `supabase.ts` suma `upsert` e `inList`.
- **En la app** (`frontend/src/net/profileSync.ts`, arranca en `main.ts`): localStorage es la COPIA para jugar sin conexión. Al tener la
  sesión: si la copia es de esta cuenta y tiene cambios sin subir, los sube; si no, baja la del servidor (lo que no viaja se conserva). Si la
  copia NO es de esta cuenta (perfil de antes de las cuentas u otra cuenta) **se parte de cero** (decisión del usuario: no se suben perfiles
  viejos): se respalda en `gamenxo.player.respaldo` y se usa la del servidor o un jugador nuevo. Excepción: cuenta nueva y un perfil nacido
  en este teléfono con esta versión (jugó antes de tener sesión): se sube ese. Cada cambio se sube 2 s después; sin servidor queda marcado y
  se reintenta cada minuto y al volver la red; con 400 no se reintenta hasta el próximo cambio. Datos en `gamenxo.sync` (pruebas:
  `.dev`). Si al bajar cambia algo con el MENÚ abierto, se vuelve a abrir (o va a INICIAR SESIÓN si la cuenta parte de cero).
- **Socket del partido:** la app manda el token en el handshake (`auth.token`, `net/NetClient.ts`); el servidor (`identify` en
  `registerSocketHandlers`) guarda la cuenta en el lugar del jugador en la sala (`RoomPlayer.accountId`). Nunca se manda al rival. Un
  token malo no impide jugar. **Siguiente paso:** guardar con eso `usuarios_estadisticas` y `usuarios_rivales_recientes`.
- **Pruebas:** `backend/test/profile.test.ts` (BD en memoria y un fetch falso para comprobar que toda consulta de Supabase filtra por la
  cuenta, la validación, las rutas y la cuenta en el socket).

### Facebook Login (10-12-2026, usuario)

- **Servidor** (`backend/src/auth/facebook.ts`): con `FACEBOOK_APP_ID` y `FACEBOOK_APP_SECRET` (`backend/.env` / `/etc/nxogames.env`;
  el secreto nunca en git, la app ni un log) activa el verificador de `/api/auth/link` y `/api/auth/login`. Comprueba el token del SDK con
  `graph.facebook.com/v21.0/debug_token` (válido, de NUESTRA app, de usuario, sin vencer) y usa su `user_id` (id fijo de esta app: el
  mismo en cualquier teléfono) como `proveedor_uid`; el email, solo si el jugador lo dio (`/me` con `appsecret_proof`). Errores: 401
  `prueba_invalida` (Meta no lo aceptó), 503 `proveedor_sin_respuesta` (Meta no respondió), 501 sin configurar. Al arrancar, el log dice
  `Facebook Login: activo` o `sin configurar`.
- **Vincular** = la MISMA cuenta (id, número y progreso no cambian; se agrega la llave `facebook`). Si ese Facebook ya es de otra cuenta:
  409 `llave_de_otra_cuenta` con las dos; no se mezclan y se conservan las dos. AJUSTES muestra "YA TIENE OTRA CUENTA" (las dos con
  número, nivel y monedas): QUEDARME o USAR ESA (entra a la otra, baja su progreso y reinicia el juego).
- **Entrar en otro teléfono:** INICIAR SESIÓN › FACEBOOK primero lo vincula al invitado que ese teléfono creó al abrir; si ese Facebook ya
  tiene cuenta, entra a ella (`loginWith`) y baja su progreso (la copia local se respalda y se reemplaza).
- **Sesión abierta con Facebook** (`StoredSession.via`): si vence, se renueva sola con el token del SDK; si no se puede, AJUSTES dice
  `VUELVE A ENTRAR` y nunca cae al invitado de otra cuenta (`guestOf` = la cuenta del secreto de invitado del teléfono).
- **App** (`frontend/src/net/facebookProof.ts`): usa el plugin nativo `FacebookLogin` (`@capacitor-community/facebook-login`, versión
  para Capacitor 6) por su nombre; sin el plugin en el APK los botones dicen "próximamente". La web no tiene Facebook.
  **(10-12-2026) Plugin instalado (6.1.2, SDK de Facebook 17) y Android configurado:** el App ID y el Client Token van en
  `frontend/.env` (`VITE_FACEBOOK_APP_ID`, `VITE_FACEBOOK_CLIENT_TOKEN`; `npm run cap:release` también los toma: `.env.release` se
  carga encima de `.env`). App de Meta "Rackets Fury": App ID `2733824850400311` (10-12-2026). Hash de clave del keystore de debug:
  `B42EabM/p4tIwkCVmDI4XftuHGo=`.
  `android/app/build.gradle` los pasa como recursos (`facebook_app_id`, `facebook_client_token`, `fb_login_protocol_scheme`) y
  `AndroidManifest.xml` tiene los `meta-data` del SDK (sin estadísticas automáticas ni id de publicidad), `CustomTabActivity` (entrar por
  el navegador sin la app de Facebook) y el `queries` de `com.facebook.katana`. Sin App ID se usa "0" (el SDK arranca igual) y
  `facebookAvailable()` lo oculta ("próximamente").
  **WEB (10-12-2026, usuario):** también con el SDK de JavaScript de Facebook (`connect.facebook.net`, `facebookProof.ts`): se carga solo
  al abrir INICIAR SESIÓN o VINCULAR CUENTA (`preloadFacebook`), y `FB.login` se llama sin esperas para que el navegador no bloquee la
  ventana. Netlify recibe `VITE_FACEBOOK_APP_ID` desde `netlify.toml`. En Meta: plataforma "Sitio web" con la URL de Netlify, el dominio
  en "Dominios de la app" e "Inicio de sesión con el SDK de JavaScript" activado con ese dominio. El servidor no cambia (CORS `*`).
  **PENDIENTE (usuario):** crear la app en Meta y poner el App ID y el Client Token en `frontend/.env`; `FACEBOOK_APP_ID` y
  `FACEBOOK_APP_SECRET` en el servidor; `npx cap sync` y armar el APK.
- **En Meta (developers.facebook.com):** app de tipo Consumidor con el caso de uso Facebook Login; plataforma Android con el paquete
  `com.nxogames.racketsfury` (ID definitivo desde el 10-12-2026, usuario), la clase
  `com.nxogames.racketsfury.MainActivity` y los hashes de clave (debug, release y el de Firma de apps de
  Google Play); permisos `public_profile` y `email`; URL de la política de privacidad y de eliminación de datos; en modo Desarrollo solo
  entran los roles de la app (agregar probadores); pasar a En vivo para todos.
- **Pruebas:** `backend/test/facebook.test.ts` (Meta falso y BD en memoria): verificador, vincular conservando la cuenta, entrar desde otro
  teléfono a la misma cuenta, el choque 409 con las dos conservadas, y 401 / 503 / 501.

### Google Login (cambio 815, usuario)
- **Servidor** (`backend/src/auth/google.ts`): con `GOOGLE_CLIENT_ID` (`backend/.env` / `/etc/nxogames.env`; el ID de cliente WEB, NO es secreto)
  activa el verificador de `/api/auth/link` y `/api/auth/login` para `provider: 'google'`. El comprobante es el **ID token (JWT)**. Comprueba
  la firma RS256 con las llaves de `https://www.googleapis.com/oauth2/v3/certs` (en memoria según su `Cache-Control`; si llega un `kid`
  nuevo, relee, como máximo cada 30 s), `iss` = `accounts.google.com` o `https://accounts.google.com`, `aud` = `GOOGLE_CLIENT_ID`, `exp`
  vigente y `email_verified` si trae email. Usa `sub` como `proveedor_uid` (fijo en cualquier teléfono). Sin librerías (`node:crypto`).
  Errores: 401 `prueba_invalida`, 503 `proveedor_sin_respuesta` (Google no respondió), 501 sin configurar. El token nunca va a un log ni a un
  error. El JSON de `/api/auth` admite hasta 8 KB (antes 2 KB: el ID token pesa ~1,5 KB). Al arrancar, el log dice `Google Login: activo`.
- **Flujo en la app:** igual que Facebook (`linkAccount`, `loginWith`, `reenterProvider` en `net/session.ts`; INICIAR SESIÓN en
  `LoginScene`, VINCULAR CUENTA en `SettingsDialog`). Cuenta de Google con avance → MENÚ donde quedó; cuenta nueva → ¿CÓMO TE LLAMAS?.
  Bloqueado en MODO DESARROLLO (`providerReady`). La tabla `usuarios_identidades` ya acepta `google`: la BD no cambia.
- **App** (`frontend/src/net/googleProof.ts`):
  **APK:** plugin `@capgo/capacitor-social-login` 6.0.1 (la única 6.x; Capacitor 6), llamado por su nombre `SocialLogin`; se inicializa con el
  ID de cliente WEB (`webClientId`) para que entregue un ID token. No pide scopes ni cambia `MainActivity`. Necesita una cuenta de Google en
  el teléfono.
  **WEB:** Google Identity Services (`accounts.google.com/gsi/client`), cargado solo al abrir INICIAR SESIÓN o VINCULAR CUENTA
  (`preloadGoogle`). Un recuadro con el botón oficial de Google (cambio 819: sin One Tap ni `prompt`, que Google retira con FedCM y llenaban la consola de avisos).
  Modo silencioso (renovar la sesión): en la web no hay (`null`: AJUSTES pide volver a entrar); en la APK sí (Credential Manager).
- **Variables:** servidor `GOOGLE_CLIENT_ID` (`/etc/nxogames.env`). App `VITE_GOOGLE_CLIENT_ID` en `frontend/.env` y `netlify.toml` (no es
  secreto; el MISMO ID de cliente WEB). Sin él los botones dicen "próximamente".
- **En Google Cloud (APIs y servicios › Credenciales):** pantalla de consentimiento; un cliente **Web** (su ID es el de las dos variables,
  con el dominio de Netlify y `http://localhost:<puerto>` en "Orígenes de JavaScript autorizados") y un cliente **Android** con el paquete
  `com.nxogames.racketsfury` y la huella SHA-1 (debug, release y la de Firma de apps de Google Play). El cliente Android no va en el código,
  pero sin él el teléfono no puede entrar.
- **PENDIENTE (usuario):** `npm install` en `frontend/`, `npx cap sync`, armar el APK y probar también Facebook (el plugin nuevo trae su SDK
  de Facebook); `GOOGLE_CLIENT_ID` en el servidor y reiniciarlo.
- **Pruebas:** `backend/test/google.test.ts` (llaves RSA generadas en la prueba, sin red): firma válida e inválida, `iss` / `aud` ajenos,
  vencido, email sin verificar, caché de llaves y Google caído.
### Seguridad y mantenimiento

- RLS activado en todas las tablas, sin políticas. Se quitan los permisos de `anon` y `authenticated` (tablas, secuencia y funciones) y
  se dan explícitos a `service_role` (la clave de servicio del servidor). La app no puede leer nada aunque tenga la URL del proyecto.
- `limpiar_datos_viejos()`: el servidor la llama una vez al día y recibe cuántas filas borró de cada tabla. Borra: reportes de errores,
  premios por anuncio y solicitudes de amistad de más de 30 días; sesiones vencidas o cerradas hace más de 30 días; ofertas de Tienda
  vencidas; CAMBIOS de más de 2 semanas; giros de la ruleta de días anteriores (los EXTRA, solo ya cobrados y de más de 7 días); regalos
  entre amigos cobrados (al día) o de más de 30 días; cierres semanales cobrados de más de 8 semanas. `partidas_pendientes` no: las
  devoluciones las decide el servidor.
- Disparadores: `actualizado_en` se pone solo al cambiar `items`, `productos_tienda` o `configuracion` (el servidor relee el catálogo);
  `usuarios_rivales_recientes` se recorta solo a los 15 más recientes al entrar uno nuevo.

### Cambios respecto de la versión 2 (manda el script)

- `ligas` queda con id, nombre y orden. Nueva **`ligas_economia`** (liga + modo): entrada y premio por partido (solo 1v1: el 2v2 no paga
  entrada, suma o resta MONEDAS 2V2 iguales en todas las ligas → `configuracion.monedas_2v2_partido`), meta semanal, recompensa semanal
  (monedas, dinero, rayos), victorias mínimas y a qué liga desciende (el descenso mensual está en pausa). Las apuestas x1 / x2 van en
  `configuracion`. No hay `requisito_partidas`: el código solo pide victorias.
- Nueva **`ligas_premios_posicion`**: TOP 1, 2-3, 4-10 y 11-50 del 1v1.
- `misiones.nivel_tutorial` → nueva **`misiones_tutorial_niveles`** (nivel, orden, misión, obligatoria): una misión se repite en varios
  niveles. Las misiones definidas que hoy no usa ningún nivel quedan con `activa = false`.
- Nueva **`tienda_regalo_opciones`**: lo que trae el REGALO GRATIS diario de la Tienda.
- `personajes_reacciones` no hace falta: cada reacción es un ítem con su personaje en `items.personaje_id` (igual que los colores
  `color:<id>:<personaje>` y los personajes `skin:<id>`).
- `items.producto_id` → al revés, `productos_tienda.item_id`: un personaje tiene DOS productos, el normal ($6.990) y `<id>_rebaja`
  ($5.990, si ya tienes otro con su pasiva), y un ítem con rebaja tiene además `<id>_oferta` (ver "Ofertas −30 % con dinero real");
  `productos_tienda.variante` dice cuál es (`normal`, `rebaja`, `oferta`; una sola por ítem y variante). Igual
  `pase_temporadas.producto_id` → `productos_tienda.temporada_id`, y los paquetes de DINERO → `productos_tienda.paquete_id`
  (`paquetes_dinero` ya no lleva precio ni ids de tienda).
- Nueva marca **`items.admite_descuento`**: puede salir con la rebaja −30 % de la Tienda. Un legendario NUNCA (la BD lo impide con un CHECK).
- (13-12-2026, usuario) Rareza nueva **`apocalipsis`** (por encima de legendaria; fila 4 de `rarezas`, sale sola de `RARITY_LABEL`). Su primer ítem es
  `inferno:apocalipsis` (`.990` CLP, 13.000 de referencia; producto `inferno_apocalipsis`, sin `_oferta`). El CHECK de la rebaja ahora es
  `not (admite_descuento and rareza_id in ('legendaria', 'apocalipsis'))` (gen-supabase-sql.mjs y check-supabase-sql.mjs). Solo se vende un día
  por semana (`domain/shopRotation.ts` `isApocalipsisDay`, igual para todos: no es de `RANDOM_OPS`).
- `items.tipo` sin `frame` ni `mascota`: en el código no son ítems. Los marcos se ganan al llegar a la liga (`marcos_perfil`) y las
  mascotas se abren por liga (`usuarios.mascotas_desbloqueadas`); lo que se compra es su DEFENSIVO (`defensive:perro`…).
- `mascotas.item_id` / `defensivo_id` → `defensivos.mascota_id`; `mascotas` lleva `rareza_id`.
- Tablas por tipo sin `elemento` (no existe en el código) ni `solo_2v2_bloqueado`: hoy solo la EMBESTIDA no va en el 2v2 online y es una
  limitación del código del partido, no un dato que se pueda cambiar en la BD.
- `usuarios_pase_sorpresas` y `usuarios_pase.bienvenida_*` → `usuarios_pase_recompensas` guarda lo que se entregó (`item_id`, y
  `dinero_compensacion` si ya lo tenía); el regalo de bienvenida es el nivel 0 de `pase_recompensas`.
- `pase_recompensas.tipo` también `rays`, `chest` y `character` (con `personaje_id`: ANT, que aún es solo retrato, `jugable = false`).
- `login_diario_premios` y `maestria_premios` con una columna por premio (`monedas`, `monedas_2v2`, `dinero`; la maestría además
  `sorpresa` y `color_id`): un día o un nivel da varias cosas a la vez. `usuarios_login_diario` es un calendario semanal (`semana`,
  `dias_cobrados`), no una racha.
- `ruleta_premios` con `etiqueta`, `rareza` y `opciones` (el ÉPICO a elegir); los niveles de la ruleta (normal / gold / epic) y la caja de
  regalo van en `configuracion.ruleta`. `usuarios_ruleta_giros` guarda sector, nivel, toques y premio entregado.
- `usuarios_ranked`: + `mejor_liga_id`, `liga_vista_id`, `racha`, `mejor_racha`. `ranking_semanal`: + `elegible`, `premio_etiqueta`,
  `cofre_dinero`.
- `partidas_pendientes` con clave (usuario, partida): una partida 2v2 tiene una fila por jugador.
- `transacciones.precio_pagado` → `precio_pagado_micros` (como lo informan Google y Apple) + `prueba` (compras de prueba).
- Los ítems por defecto (rareza `default`: `smash:default`, `inferno:default`, `defensive:dash`, `charge:classic`, `color:classic`) y la
  zona Eléctrica los tiene todo el mundo: NO se guardan en `usuarios_items`. Sí se guardan los de `configuracion.cuenta_nueva`
  (`ability:dash`, `ability:smash`, `style:classic`) y el personaje elegido al empezar.
- Los bots de los rankings siguen en el código (`domain/rankedBots.ts`); con servidor no ganan premios por posición (D7).

### Ofertas −30 % con dinero real (decidido 09-12-2026, usuario)

- **Qué se rebaja** (`domain/shopRotation.ts`, `discountable`): una ULTI por ventana (cualquiera que no sea legendaria), un estilo de ZONA
  épico por día y los 2 EFECTO PELOTA épicos. Los **legendarios nunca** tienen rebaja; ESPECIAL, DEFENSIVO, CARGANDO GOLPE y PERSONAJES
  tampoco. En la BD es la marca `items.admite_descuento` (hoy 14 ítems), que se puede cambiar por ítem; un CHECK impide marcar un
  legendario.
- **Con dinero real cada precio es un producto aparte** en Google Play y App Store: cada ítem con rebaja tiene su producto `<id>_oferta`
  (14), y la compra de una oferta cobra ese producto (`usuarios_tienda_ofertas.producto_id`).
- **Precio de la oferta en pesos:** el −30 % BAJADO al precio terminado en 90, como todos los de la Tienda (`offerClp`): $1.490 → $990,
  $1.990 → $1.390, $2.490 → $1.690, $2.790 → $1.890. Hacia abajo para no cobrar nunca más que la rebaja que se anuncia. La app ya
  muestra ese precio en la oferta.
- **Con dinero del juego** la rebaja es el 30 % exacto (sin productos de por medio): 80 → 56, 600 → 420.
- Si se cambia en la BD el precio en pesos de un ítem con rebaja, cambiar también el de su producto `_oferta` (y en las dos consolas). Al
  crear los productos, confirmar que cada consola acepta el precio; si una no lo acepta, usar el más cercano hacia abajo y anotarlo en
  `productos_tienda.precio_clp`.

## Catálogo, Tienda y Pase en la base de datos (09-12-2026, usuario)

- **El catálogo va en tablas** (ítems, precios, rarezas, ofertas, pase, premios), con el MISMO id fijo que el código (`smash:ice`).
  Cómo se ve y se comporta cada cosa (sprites, efectos, sonidos, física) sigue en el código. La app descarga el catálogo al abrir
  (si no hay conexión, usa la última copia). El servidor valida precios y premios siempre contra las tablas.
- **La Tienda es DISTINTA para cada jugador** según lo que ya compró: la rotación (ventanas de 12 / 24 h, `domain/shopRotation.ts`) es
  común, pero lo que el jugador ya tiene se cambia por el siguiente que no tenga (así ya funciona hoy en la app). Con la BD lo calcula el
  SERVIDOR con los datos del usuario conectado y guarda lo que le mostró en `usuarios_tienda_ofertas` (jugador, categoría, ventana,
  ítems y precio), para que la oferta no cambie mientras dura la ventana y la compra se valide contra ese precio. El CAMBIO de ofertas
  pagado (`usuarios_tienda_cambios`) también es por jugador.
- **El Pase de temporada es el MISMO para todos**: `pase_temporadas` (fechas, precio premium) y `pase_recompensas` (qué da cada nivel,
  línea gratis y premium) son iguales para cada jugador; lo de cada uno es su avance y lo cobrado (`usuarios_pase`,
  `usuarios_pase_recompensas`).
- **PREMIO SORPRESA del Pase** (`kind: 'mystery'`, `domain/battlePass.ts`): la celda es la misma para todos (la categoría), pero al
  cobrarla el SERVIDOR mira lo que el jugador conectado ya tiene y le da uno de esa categoría que NO tenga (si los tiene todos, uno de
  otra categoría; `first` si aún no lo tiene). Lo que salió se guarda en `usuarios_pase_recompensas.item_id` para que no cambie si lo vuelve a ver.

## Borrar la cuenta (10-12-2026, usuario, cambio 838; lo exige Google Play)

- App: AJUSTES → MI CUENTA → **BORRAR MI CUENTA** (también la cuenta de invitado) → confirmar BORRAR. `net/session.ts deleteAccount`.
- Servidor: `DELETE /api/auth/cuenta` (Bearer) → `AuthService.deleteMe` borra la fila de `usuarios`; **todas** las tablas del jugador
  caen en cascada (`on delete cascade`: progreso, ítems, ligas, pase, amigos, sesiones, llaves, reportes). `transacciones` queda con
  `usuario_id` null (contabilidad). La memoria de amigos lo olvida (`FriendsStore.forget`).
- Web (sin la app): `frontend/public/borrar-cuenta.html` → `<sitio de Netlify>/borrar-cuenta.html`. Esa URL va en Google Play Console
  (Seguridad de los datos → eliminación de cuenta) y en Meta (instrucciones de eliminación de datos).

## Privacidad: cada jugador ve solo lo suyo (09-12-2026, usuario)

- Un jugador **solo ve los datos de SU cuenta**: sus premios, su Tienda (sus ofertas), sus ítems y poderes, su pase, su progreso. Nunca
  los de otra persona. El servidor solo devuelve datos del usuario de la sesión; ninguna consulta recibe el id de otra cuenta para leer
  su progreso privado.
- En la BD: todas las tablas con RLS activado y SIN permisos para la app (la app no habla con Supabase); solo el servidor, con la clave
  de servicio, lee y escribe, y siempre filtra por el usuario de la sesión.
- **Excepción: el PERFIL PÚBLICO**, lo único que ven los demás, y solo en partidas online, amigos y rankings: nombre, número de
  jugador, nivel, liga (1v1 y 2v2), marco, personaje, y en la partida lo que lleva EQUIPADO (personaje, color, ESPECIAL, DEFENSIVO,
  ULTI, efecto de carga, estilo de pelota, estilo de zona, mascota, reacciones equipadas) y su progreso de juego visible (maestría
  del personaje, atributos de ZONA). El servidor lo manda al rival al empezar el partido (ver punto 2 del documento).
- NO es público: monedas, dinero, lo que tiene comprado y no lleva puesto, ofertas de su Tienda, premios por cobrar, compras con dinero
  real, sesiones, llaves de inicio de sesión ni email.

## Pagos con dinero real (decidido 09-12-2026)

**Google Play Billing (Android) y App Store / StoreKit (iOS), directo, sin intermediarios.** Como en los juegos de tienda conocidos: el
jugador toca COMPRAR y paga en la ventana de la propia Play Store o App Store, con la cuenta y el medio de pago que ya tiene ahí. El juego
nunca ve ni guarda datos de tarjetas.

Flujo:
1. El jugador toca COMPRAR; la app abre la compra de la tienda con el id del producto (cada ítem de dinero real tiene su producto creado en
   Google Play Console / App Store Connect con el mismo id fijo).
2. La tienda cobra y le entrega a la app un comprobante (token de compra en Android, recibo / transacción en iOS).
3. La app manda el comprobante a NUESTRO servidor con la sesión del jugador.
4. El servidor lo VALIDA con Google (Google Play Developer API) o con Apple (App Store Server API). Si es válido y no se usó antes,
   entrega el ítem o el dinero del juego en la cuenta y lo guarda en `transacciones`.
5. El servidor confirma la compra a la tienda (en Android hay que reconocerla o consumirla; si no, Google la reembolsa sola a los 3 días).
6. Reembolsos y cancelaciones: el servidor recibe los avisos de cada tienda (Google: notificaciones en tiempo real; Apple: App Store
   Server Notifications) y los registra.

Reglas:
- **Nunca se entrega nada sin validar en el servidor** (el teléfono no decide una compra).
- **Un comprobante se usa una sola vez** (único por tienda + id de la transacción): así no se puede cobrar dos veces el mismo pago.
- Si la app se cierra a mitad de compra, al volver a abrir revisa las compras pendientes y las valida.
- Preparar: productos en Google Play Console y App Store Connect, cuenta de servicio de Google para la API, claves de la App Store
  Server API; todo en el servidor (`/etc/nxogames.env`), nunca en la app.

