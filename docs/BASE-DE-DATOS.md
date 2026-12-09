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
   - DEFENSIVO: `dash-1`, `dash-destello`, `dash-shadow`, `dash-jump`. VOLTERETA y PATINAJE reutilizan otros. El sonido del DASH
     cambia según el ESPECIAL equipado (`dashSfx`, eléctrico con rayo): separarlo.
3. **Efectos de los defensivos fuera de `MatchScene`** (hoy están dentro de `startShadow`, `startJump`, `startFlip`,
   `startSkate`, `startBlink`…) a un archivo propio con una función por poder.
4. **Contrato de datos del servidor**: lista de ids válidos, qué compra desbloquea cada uno, esquema de la cuenta, migración de
   ids, qué viaja al rival al empezar el partido. Sale de `PlayerState` y `Loadout`.
5. **Cuentas y base de datos**: otro `PlayerRepository` (API), identificación, y validación en el servidor de cada operación.
   Decidir el motor y el alojamiento con el dueño del proyecto antes de empezar.

## 5. Lo que NO está decidido

Motor de base de datos, forma de iniciar sesión, si el servidor es la única fuente de la verdad o solo valida, y qué se hace con
los perfiles que hoy están en `localStorage`. Preguntar antes de decidirlo.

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
- Sigue SIN decidir el servicio (Firebase, PlayFab o Supabase) y dónde se guardan las cuentas.

- (03-12-2026) `masteryAdBonus` (por personaje, niveles de maestría ya duplicados con anuncio): se guarda por cuenta; el servidor deberá validar que el anuncio se completó antes de entregar el x2 (hoy lo decide el cliente, igual que el x2 del premio diario).
