# Economía del juego: monedas, dinero, XP, pase, Ranked y tienda

Última actualización: 12-11-2026 (Kiro: equilibrio de la economía).

Cómo se gana y se gasta todo en el juego, por qué cada número es el que es y en qué archivo se cambia. Los números
salen del código (`frontend/`). Si cambias uno, corre el simulador (sección 14) y actualiza este documento.

## 1. Las 6 reglas de la economía

1. **Monedas = Ranked.** Solo se gastan en entradas Ranked y además son tu puntaje de liga (subes al juntar el
   objetivo). No compran nada en la Tienda.
2. **Dinero (billetes) = Tienda.** Llega en cantidades fijas por día, semana o mes: jugar más partidas no da más
   dinero. Techo: ~165 por semana.
3. **Nadie se queda sin Ranked.** Un jugador nuevo puede jugar 10 Ranked aunque las pierda todas, y al subir de liga
   quedas con 30 entradas de la liga nueva. Sin monedas, JUGAR hace un amistoso gratis.
4. **Siempre hay una meta cerca.** El casual recibe algo nuevo (desbloqueo, premio del pase, compra o cosmético) cada
   ~3 días.
5. **Volver tiene premio.** El domingo del premio diario vale más que los otros 6 días juntos, y la semanal de Ranked
   se cobra el lunes.
6. **Pagar adelanta, no es obligatorio.** Todo lo de la Tienda se consigue jugando. El precio directo en CLP nunca es
   más caro que comprar ese dinero en paquetes.

## 2. Monedas: de dónde salen y en qué se gastan

| Entran | Cuánto |
|---|---|
| Saldo inicial | 5.000 (10 entradas de Bronce) |
| Partida | +50 victoria · +10 derrota · 0 rendición |
| Misiones por partida (1v1) | hasta +100 por partida, también perdiendo ([MISIONES.md](MISIONES.md)) |
| Ruleta diaria | ~45 de media por giro (sección 8) |
| Regalo gratis de la Tienda | 5 (60 %), 10 (30 %) o 15 (10 %) monedas, 1 vez al día (`domain/shopGift.ts`) |
| Premio diario | 6.350 por semana (sección 9) |
| Semanal Ranked | 6.000 (Bronce) a 20.000 (Challenger) + premio por posición (sección 3) |
| Cosmético repetido (ruleta) | 300 |
| Ranked ganado | entrada × 2 |

**Salen:** solo las entradas Ranked, de 500 (Bronce) a 16.000 (Challenger), ×2 si apuestas doble. No hay otro gasto.

Con 50 % de victorias, Ranked no gana ni pierde monedas: el saldo crece con las monedas gratis (ruleta, diario,
semanal). Quien gana menos de la mitad las pierde poco a poco; quien gana más, las multiplica.

## 3. Ranked (`frontend/src/domain/rankedConfig.ts`, [RANKED.md](RANKED.md))

- Entrar paga la entrada de tu liga × apuesta (x1 o x2). Ganar paga entrada × 2; perder no paga nada. Rendirse o
  abandonar pierde la entrada y no cuenta.
- **Ascenso:** al terminar una partida con saldo ≥ objetivo de tu liga. El objetivo vale 60 entradas de tu liga = 30 de
  la siguiente, por eso al subir quedas con al menos 30 entradas.
- **(16-11-2026) Ranked v2:** metas semanales 15.000 / 30.000 / 60.000 / 120.000 / 240.000 (neto de la semana), 3 VICTORIAS para la semanal,
  ascenso semanal de una liga y sin recorte de monedas: ver `RANKED-V2.md`. La tabla de abajo es la anterior.
- **Semana** (lunes a domingo, corte 23:59 hora de Chile): con 3 partidas o más cobras la semanal de tu liga + premio
  por posición + 1 Rayo.
- **Mes:** bajas una liga. Si tu saldo supera el tope de la liga nueva, se recorta (mitad del tramo hacia la
  siguiente; con una partida vuelves a subir).

| Liga | Entrada x1 | Objetivo | Semanal (monedas + dinero) | Entradas que paga la semanal |
|---|---|---|---|---|
| Bronce | 500 | 30.000 | 6.000 + 0 | 12 |
| Plata | 1.000 | 60.000 | 8.000 + 10 | 8 |
| Oro | 2.000 | 120.000 | 9.000 + 20 | 4,5 |
| Platino | 4.000 | 240.000 | 12.000 + 30 | 3 |
| Diamante | 8.000 | 480.000 | 15.000 + 50 | 1,9 |
| Challenger | 16.000 | — | 20.000 + 75 | 1,3 |

- Premio por posición de la semana: Top 1 = 5.000 + 50 de dinero · Top 10 = 2.000 + 20 · Top 50 = 500 + 5. Hoy los
  rivales simulados ocupan puestos en la tabla (`botsCountForPositionPrizes = true`).
- (09-12-2026, usuario) La LIGA PLATA (1v1 o 2v2, lo que pase primero) desbloquea las Mascotas (Personalizar), para siempre (`domain/pets.ts`).

**Meta "10 Ranked"** (pedida el 12-11-2026): del nivel 1 al 20 el jugador tiene monedas para al menos 10 entradas de
su liga. Simulado en 60 días, el 99 % de las partidas del casual empieza con 10 entradas o más. En el peor caso de 20
simulaciones nunca baja de 7.

## 4. Dinero (billetes, `PlayerState.gems`)

| Entra | Cuánto |
|---|---|
| Premio diario | 15 por semana (jueves 5, domingo 10); x2 con anuncio |
| Semanal Ranked | 0 (Bronce) a 75 (Challenger) |
| Posición semanal | Top 1 50 · Top 10 20 · Top 50 5 |
| Pase gratis | 40 por temporada (un mes) |
| Pase premium | 60 más (con la bienvenida) |
| Ruleta | ~0,4 por giro (casual ~1 al día, regular ~2) |
| Premio repetido del pase | 3 |
| Paquetes (dinero real) | sección 5 |

**MONEDAS EN EL PASE Y LA RULETA (21-11-2026, usuario):** el camino GRATIS del Pase da monedas 1v1 (nivel 9: 500, nivel 24: 1.000) y monedas 2V2 (nivel 6: 50, nivel 19: 100); reemplazan 1 + 1 + 2 + 2 de dinero (el gratis baja de ~37 a ~31). Se reclaman en silencio (sin celebración, igual que el dinero). La ruleta tiene un sector nuevo de 30 MONEDAS 2V2 (peso 9 %, sube con el bonus de la ruleta dorada / épica) en el lugar de '50 EXP' (id x50, peso 3 %); a '50 monedas' se le quitó 6 % (de 26 % a 20 %). Una ruleta pendiente (girada y sin cobrar) que cayó en x50 antes de actualizar se pierde. Cifras de 	ools/sim-economy.mjs sin volver a correr.

**CAMBIO 21-11-2026 (usuario): la regla de arriba ya no vale.** Todo se compra con dinero virtual Y con dinero real (los dos botones salen en VER EN ACCIÓN), MENOS lo LEGENDARIO (solo dinero real, $59.990). Esto incluye las ULTIS (normales, especiales y épicas). Toda ÉPICA cuesta 600 de dinero virtual (EPIC_PRICE en shopCatalog.ts, alto a propósito: un casual junta ~274 en 60 días); su precio en CLP no cambia y sigue siendo más barato que juntar 600 con paquetes. Las cifras de simulación de abajo son anteriores al cambio y 	ools/sim-economy.mjs aún no se volvió a correr.

**Regla del dinero virtual (14-11-2026):** se compran con dinero virtual los ítems de rareza **normal** y **especial** (excepto las ULTIS). La rareza **épica** y la **legendaria** y las **ULTIS** solo con dinero real. Hoy son 11 ítems comprables con dinero virtual (590 de dinero: Cargando Fuego y Energía, Destello, 5 especiales y 4 defensivos especiales) y solo con dinero real las 9 ULTIS (17-11-2026: + Sombra, Luz, Ultra Efecto, la primera ULTI épica, Ráfaga, también épica, y Bola de Energía, la primera ULTI legendaria) y el Cargando Tulipán. El dinero llega despacio, así que nadie tiene la Tienda de golpe. Simulado (20 semillas): casual junta ~274 de dinero en 60 días y compra ~6 ítems hasta el nivel 20 (día 57); regular compra ~5 hasta el nivel 20 (día 22) y los 11 hacia el día 50; intenso los 11 hacia el día 36. El Pase Premium sigue dando más que el gratis (60 contra 40).

**Sale:** solo en la Tienda. El Pase Premium se paga con dinero real ($3.990 CLP), no con billetes.

Techo semanal sin pagar: ~165 (30 del diario con anuncio + 125 de Challenger Top 1 + ~10 del pase). Simulado: casual
~32 por semana, regular ~74, intenso ~115.

## 5. Tienda y precios (`frontend/src/domain/shopCatalog.ts`)

**PRECIOS EN CLP POR RAREZA (16-12-2026, usuario; manda sobre la tabla de abajo):**
- ULTI, ESPECIAL, DEFENSIVO y ZONA: especial **$990**, épica **$2.990**, legendaria **$69.990** (4.500 de dinero virtual = Caja fuerte). APOCALIPSIS sigue en $199.990. (`POWER_CLP`, `POWER_LEGENDARY_PRICE`)
- MASCOTAS (se compran aparte de su DEFENSIVO; JAMES, el perro, es de regalo): especial **$2.990** (130), épica **$6.990** (350), legendaria **$39.990** (2.300). (`PET_PRICE`)
- DEFENSIVO de mascota: **$3.990** (150). (`PET_DEFENSIVE_PRICE`)
- Cargando golpe y efectos de pelota no cambian (su legendaria sigue en $59.990 / 3.500).
- **DINERO VIRTUAL de la ÉPICA: 240** (ESPECIAL y DEFENSIVO épicos 230), todas las categorías (`EPIC_PRICE`). Meta del usuario: en 1 semana alcanza para ESPECIALES (70-80) pero NO para ÉPICOS. Simulado (`tools/sim-economy.mjs --runs=10`): REGULAR junta ~102 la semana 1 (especial el día 7, épica el día ~21); INTENSO ~135 (épica el día ~13); INTENSO CON SUERTE ~178 (épica el día ~9); CASUAL ~37 (especial el día ~29).

| Ítem | Dinero | CLP directo | Nivel mín. |
|---|---|---|---|
| Efecto pelota Rojo | 10 | $490 | 1 |
| Efecto pelota Verde | 10 | $490 | 2 |
| Efecto pelota Oro | 25 | $990 | 5 |
| Efecto pelota Rosado | 15 | $690 | 1 |
| Efecto pelota Brasas · Hielo · Neón · Humo (especial) | 40 | $1.490 | 1 |
| Efecto pelota Tulipanes · Corazones (épica, solo dinero real) | 60 | $1.990 | 1 |
| Efecto pelota Estrellas (legendaria, solo dinero real) | 100 | $2.490 | 1 |
| Efecto pelota Rojo · Verde · Oro · Rosado (normales; salen en el Pase de Batalla) | ver arriba | ver arriba | ver arriba |
| Efecto pelota Arcoíris (legendaria, solo dinero real) | 100 | $2.490 | 1 |
| ULTI (INFERNO) Hielo | 40 | $1.490 | 1 |
| ULTI Viento | 60 | $1.990 | 1 |
| ULTI Rayo | 80 | $2.490 | 1 |
| ULTI Tulipán | 80 | $2.490 | 1 |
| ULTI Sombra (17-11-2026) | 80 | $2.490 | 1 |
| ULTI Luz (17-11-2026) | 80 | $2.490 | 1 |
| ULTI Ultra Efecto (17-11-2026; épica, solo dinero real) | 100 | $2.790 | 1 |
| ULTI Ráfaga (17-11-2026; épica, solo dinero real) | 100 | $2.790 | 1 |
| ULTI Bola de Energía (17-11-2026; LEGENDARIA, la primera ULTI legendaria; solo dinero real) | 3500 | $59.990 | 1 |
| ULTI HURACÁN (`inferno:hurricane`, 17-11-2026; LEGENDARIA; solo dinero real) | 3500 | $59.990 | 1 |
| DEFENSIVO Relámpago (18-11-2026; ÉPICO, el primero; solo dinero real) | 85 | $2.490 | 1 |
| DEFENSIVO Tiempo Lento (`defensive:slowmo`, 18-11-2026; LEGENDARIO, el primero; solo dinero real) | 3500 | $59.990 | 1 |
| **Todas las legendarias cuestan $59.990** (`LEGENDARY_PRICE` en `shopCatalog.ts`): Bola de Energía, HURACÁN, Tiempo Lento, Estrellas, Arcoíris y Zona Sombra. | | | |
| ESPECIAL (SMASH) Hielo | 45 | $1.390 | 1 |
| ESPECIAL Viento | 50 | $1.490 | 1 |
| ESPECIAL Rayo | 55 | $1.990 | 1 |
| ESPECIAL Sombra (14-11-2026) | 60 | $1.990 | 1 |
| ESPECIAL Luz (12-11-2026) | 60 | $1.990 | 1 |
| ESPECIAL Cometa (17-11-2026, **épica**, solo dinero real; el 85 es de referencia) | 85 | $2.490 | 1 |
| CARGA Fuego | 35 | $1.290 | 1 |
| CARGA Energía | 35 | $1.290 | 1 |
| CARGA Tulipán | 45 | $1.390 | 1 |
| DEFENSIVO Destello | 50 | $1.490 | 1 |
| DEFENSIVO Sombra | 50 | $1.490 | 1 |
| DEFENSIVO Supersalto | 50 | $1.490 | 1 |
| DEFENSIVO Patinaje | 50 | $1.490 | 1 |
| **Toda la tienda** | **835** | | |

Paquetes de dinero: Puñado 50 = $1.490 · Fajo 130 = $2.990 · Maletín 350 = $6.990 · Bolsa 750 = $13.990 ·
Cofre 2.000 = $34.990 · Caja fuerte 4.500 = $69.990. Cuanto más grande, más dinero por peso.

**Regla CLP:** el precio directo de un ítem nunca es más caro que juntar su dinero con paquetes (un ítem de 50 cuesta
como mucho $1.490 = Puñado). El simulador lo revisa en cada corrida.

Jugando, un ítem de 50 tarda ~5 días al regular y ~11 al casual. El regular compra más de un ítem por semana; el
intenso tiene toda la tienda recién el día ~50.

## 6. XP y niveles (`frontend/src/config.ts`, `frontend/src/domain/unlocks.ts`)

- XP (14-11-2026, decisión del usuario): **una victoria = un nivel** (190 XP), una derrota = medio nivel (95: dos derrotas hacen un nivel) y rendirse o abandonar = **0** (19-11-2026, usuario; antes un tercio de una derrota, 32). Si el RIVAL se rinde o se va: 95 si ganaste al menos un juego, si no 0 (`MatchEndData.rivalLeft`). El 2v2 (online y contra bots) da la misma EXP y la misma ruleta que el 1v1. Ruleta ~5 de media por giro.
- **MONEDAS 2v2** (19-11-2026, usuario; `domain/coins2v2.ts`): contador PROPIO del ranking del 2v2, aparte de las monedas de la Liga y del dinero: +30 al ganar, −15 al perder, −30 al rendirse, nunca baja de 0; cuentan en el 2v2 online y contra bots. Se ven en una franja de la pantalla de resultados del 2v2 (en lugar del duelo de apuestas). Su tabla y rango están en la LIGA 2v2 (`Liga2v2Scene`, `domain/league2v2.ts`; por ahora con jugadores simulados). Toda la XP llena también el pase de la temporada.
- Curva: **plana**, 190 XP por nivel en todos los niveles (`xpToNext` en `config.ts`; antes 100 + 120 por nivel, 22.420 XP del 1 al 20). Del 1 al 20: 3.610 XP.
- Tutorial por nivel con el modo desarrollo apagado: `docs/TUTORIAL.md`.

| Nivel | Qué se desbloquea | Casual | Regular |
|---|---|---|---|
| 2 | DEFENSIVO | día 1 | día 1 |
| 4 | ESPECIAL (SMASH) | día 2 | día 1 |
| 6 | ULTI (INFERNO) | día 3 | día 1 |
| 8 | ESTILOS de color | día 3 | día 2 |
| 10 | EFECTO PELOTA | día 4 | día 2 |
| 12 | CARGANDO GOLPE | día 6 | día 2 |
| 15 | ZONA y SAQUE CON EFECTO | día 7 | día 3 |
| 20 | nivel máximo | día 9 | día 4 |

(Simulador, mediana de 20 semillas, 14-11-2026. El intenso llega al nivel 20 el día 2. Ojo: con la curva plana el nivel 20 llega MUY pronto y el pase de la temporada se completa en 2-8 días. El dinero y los premios diarios dependen de los días, no del nivel: los ~6 ítems de dinero virtual que se pensaron "hasta el nivel 20" llegan ahora hacia el día 45-57 (casual). Si se quiere frenar, se puede hacer la curva más lenta desde el nivel 10.)

**Rarezas (14-11-2026):** normal · especial · épica · legendaria (`ItemRarity` en `shopCatalog.ts`). Están clasificados los ítems de todas las categorías. Las ULTIS son **especial** (Ultra Efecto y Ráfaga, **épicas**; Bola de Energía, **legendaria**). En el ESPECIAL, COMETA es el primero **épico** (solo dinero real, $2.490: a más rareza, más precio) y se compran **solo con dinero real (CLP)**: con dinero virtual `purchase` las rechaza (`real_money_only`) y la Tienda muestra su precio en CLP como botón. Aún no hay ULTIS gratuitas (el fuego de la ULTI no se vende: viene con el personaje). También son **especiales** todos los poderes del ESPECIAL y del DEFENSIVO, salvo el DESTELLO (**normal**); el DASH y el FUEGO vienen gratis y no están en la Tienda. Efecto pelota: Brasas, Hielo, Neón y Humo especiales; Tulipanes y Corazones épicas; Estrellas y Arcoíris legendarias; los 4 de color de siempre (Rojo, Verde, Oro, Rosado) normales. Al Pase de Batalla solo van los normales (Rosado 5, Oro 10, Verde 15 y Rojo 20). Cargando golpe: Fuego normal, Energía especial, Tulipán épica. **Regla:** cada habilidad o poder nuevo se crea preguntando antes al usuario su rareza. El price en dinero de las ULTIS queda solo como referencia (regla de precios en CLP y total de la tienda); el simulador ya no las compra.

**Jugador sin nada (MODO DESARROLLO apagado):** nivel 1, solo el personaje inicial, DASH y SMASH de fuego (bloqueados por nivel), estilo clásico y 5.000 monedas. Desde 12-11-2026 la Tienda tampoco vende antes de tiempo: un poder del DEFENSIVO se compra desde el nivel 2, del ESPECIAL desde el 4, de la ULTI desde el 6, el EFECTO PELOTA (estilos) desde el 10 y CARGANDO GOLPE desde el 12 (shopCatalog.ts toma el nivel de unlocks.ts; el nivel propio del ítem solo cuenta si es mayor).

El rival se elige por tu nivel (tu nivel ±2; en Ranked, +2 por liga): subir de nivel también sube la dificultad.

## 7. Pase de batalla (`frontend/src/domain/battlePassConfig.ts`)

- Dura un mes del calendario (`BP_SEASON.month`) y tiene 30 niveles.
- XP por nivel: Temporada 1 = 100. **Desde la Temporada 2 = 350.** Cambiarlo en plena temporada bajaría el nivel de
  quien ya avanzó. Con 350, el casual lo completa cerca del día 25 del mes, el regular en ~2 semanas y el intenso en
  ~8 días (con 100: días 10, 5 y 3).
- **Reparto (19-11-2026, usuario):** en un camino nunca van seguidos dos premios del mismo tipo (solo el dinero) ni en el mismo nivel o en
  niveles vecinos entre los dos caminos; de cada tipo, uno en gratis y otro en premium. Los ESTILOS DE COLOR son POR PERSONAJE
  (`color:<id>:<skin>`; los `color:<id>` ganados antes valen para todos). El COFRE es el NORMAL de la ruleta (2 días; si ya hay uno, evoluciona).
- Gratis: Risa 2, Rosado 5, Pensando 8, Cofre 11, Enojado 14, Azul · NXO 17, Llorando 20, Cargando Energía 23, 1 Rayo 26, Jun 30
  y 36 de dinero (+1 de bienvenida). Cargando ENERGÍA y no FUEGO: el FUEGO ya viene con NXO.
- Premium: Oro 3, Cofre 7, LENTES 11 (legendario), Cargando Tulipán 15, Dorado · NXO 21, TESORO 27 (legendario), Jun Dorado 30 y 55 de
  dinero (+5 de bienvenida). Fuera del Pase: efectos Verde y Rojo (Tienda) y los colores Verde, Morado y Sombra.
- (Anterior) Gratis: emotes (Risa de bienvenida, Pensando 3, Enojado 11), Rosado 5, Color Azul 8, Verde 15, Color Verde 18,
  1 Rayo 25, Jun 30 y 40 de dinero. **Jun** (21-11-2026, reemplaza a Mai como personaje del nivel 30) **aún no se puede jugar**: se reclama
  el nivel, pero no se entrega `skin:jun` hasta que tenga hojas (se quita `soon` en `battlePassConfig.ts` y se entrega solo al cargar).
- (Anterior) Premium ($3.990 CLP, solo dinero real): Color Morado 7, Oro 10, Cargando Tulipán 12, Color Dorado 21, 2 Rayos 25,
  Color Sombra 27, Jun Color Dorado 30 (da el ítem `color:dorado`; si ya lo tienes del nivel 21, 3 de dinero) y 60 de dinero.
- Completo: una ruleta extra. Premio que ya tienes: 3 de dinero.

## 8. Ruleta diaria (`frontend/src/domain/wheelConfig.ts`)

5 giros por día (`WHEEL.perDay`), 1 por partido GANADO (perder, rendirse o que el rival se vaya no da). Se reinicia a las 23:59, hora de
Chile. Aparte: 1 por nivel del tutorial superado y 1 de bonus al completar el pase gratis (una por temporada mensual).

### 8.1 Meta y ayuda al que gana poco (decisión del usuario, 16-12-2026; PROGRAMADA el mismo día)

- **Meta:** todo jugador gratis junta para un ESPECIAL (70-80) en **1 semana**, pero NO para un ÉPICO (240): el épico toma ~3 semanas.
- **Hoy (simulado, `tools/sim-economy.mjs --runs=10`, dinero juntado sin gastar):** CASUAL (1 sesión, 3 partidas/día, gana 45 %,
  sin premio diario ni anuncios) ~37 la semana 1 y ~13-18 por semana después: compra su primer especial el día ~29. NO cumple la meta.
  REGULAR ~102 (especial día 7, épica ~21). INTENSO ~135 (épica ~13). INTENSO CON SUERTE ~178 (épica ~9).
- **Ayuda (a programar):** si en los primeros **5 días** de la semana el jugador ganó poco dinero (por debajo de lo que necesita para
  llegar a un especial ese día 7), sus próximas ruletas salen **ÉPICAS con más dinero**, hasta completar lo que le falta para el
  especial. Nunca debe acercarlo a un épico en esa semana. Lo decide el SERVIDOR (`RANDOM_OPS` / `serverOps.ts`), no la app.
- **Anuncios:** incentivar el x2 con anuncio sobre todo en esas ruletas épicas (y en el premio diario): debe ser claro que ver el
  anuncio DUPLICA el dinero. Con el x2 la ayuda llega antes.
- **Cómo está programada** (`dailyWheel.cashHelpAmount`, config `WHEEL.help` = `{ fromDay: 5, target: 80, min: 6, max: 25 }`):
  - al empezar la semana (lunes, hora de Chile) se anota el DINERO total ganado (`earnings`): `wheel.week` / `wheel.weekCash0`
    (BD: `usuarios_ruleta.semana` / `semana_dinero`);
  - desde el SÁBADO, en cada ruleta diaria (no las extra ni las del tutorial) se mira lo que juntará SOLO al ritmo de la semana
    (lo ganado en los días pasados llevado a 7, sin la ayuda de hoy). Si no llega a 80, la ruleta sale ÉPICA en el sector de dinero con lo
    que le falta (base entre 6 y 25, +20 % de la épica = hasta 30). El giro lo decide el servidor (`ruleta.girar` ya está en `RANDOM_OPS`);
  - pantalla de la ruleta: "¡AYUDA DE LA SEMANA! Mira el anuncio y duplícala" sobre el botón x2 (`isCashHelpSpin`: sector de 5 con otra
    cantidad base; por eso `min` nunca es 5).
- **RULETA LEGENDARIA** (16-12-2026, usuario; `WHEEL.legendary` = `{ fromDay: 3, minMatches: 6, slowPace: 40, min: 15, max: 40 }`): al que
  VA MUY MAL. Desde el JUEVES, si jugó al menos 6 partidas Ranked esta semana (`ranked.weekMatches`) y al ritmo de la semana juntaría menos de
  40, la ruleta diaria sale LEGENDARIA (+50 %, hasta 60) con lo que le falta para el especial. Nivel nuevo `legendary` (BD:
  `usuarios_ruleta_giros.nivel_ruleta`); los toques nunca suben a ella. Aspecto: colores rojo-naranja y, por ahora, el marco épico teñido
  (`LEGENDARY_FRAME_TINT`) hasta tener `ruleta-frame-legendary.webp`.
- **Al que gana MUCHO no le salen épicas ni legendarias** (`WHEEL.richPace` = 150): si va a juntar 150 o más en la semana, los toques de
  la ruleta llegan como mucho a DORADA (`capTier`).
- **PERSONAJES** (16-12-2026, usuario): **200 de dinero virtual / $5.490**; con otro de su misma pasiva **170 / $4.390** (antes 120 / $6.990 y 100 / $5.990; `CHARACTER_PRICE`, `CHARACTER_PRICE_SAME`, `CHARACTER_CLP_SAME`). Ambos cumplen la regla de paquetes ($5.960 / $4.480).
- **Simulado** (`--runs=10`, días para juntar sin gastar): CASUAL especial 7 · personaje 18 · épica 18; CASUAL + anuncios 6 · 11 · 17;
  REGULAR 7 · 14 · 17; INTENSO 4 · 11 · 13; CON SUERTE 3 · 8 · 9. Nadie llega a una épica en la semana 1.

| Premio | Probabilidad |
|---|---|
| 1 de dinero | 27 % |
| 5 de dinero | 3 % |
| 50 monedas | 31 % |
| 100 monedas | 15 % |
| 150 monedas | 8 % |
| 25 XP | 10 % |
| 50 XP | 3 % |
| ÉPICO: 500 monedas o 250 XP | 1 % |
| ESPECIAL: cosmético (repetido = 300 monedas) | 2 % |

Media por giro: ~45 monedas + ~5 XP + ~0,4 de dinero (antes 300 + 102). **Dinero en la ruleta (14-11-2026, decisión del usuario):** los sectores de 1 y de 5 de dinero reemplazan a 10 monedas y 10 XP; su peso pasó a 50 monedas y 25 XP, así que las monedas y la XP por giro quedan iguales. El anuncio x2 repite el premio de ese giro. Premios bajados
el 12-11-2026 (decisión del usuario: la ruleta daba demasiado y con el x2 se duplicaba). Ojo: la ruleta era ~70 % de la
XP de un jugador nuevo; sin ella los niveles llegan bastante más tarde (ver la sección 6 y el simulador).

## 9. Premio diario (`frontend/src/domain/dailyLogin.ts`)

Calendario de lunes a domingo (corte 23:59 hora de Chile). Se reclama desde el botón del menú; un día no reclamado
se pierde.

| Lun | Mar | Mié | Jue | Vie | Sáb | **Dom** |
|---|---|---|---|---|---|---|
| 250 | 30 (2V2) | 400 | **5 dinero** + 500 | 60 (2V2) | 800 + 30 (2V2) | **10 dinero + 3.500** |

(26-11-2026, usuario) Con dinero, el dinero es el premio PRINCIPAL de la tarjeta (fardo). Monedas 2V2 en 3 días (sábado como
secundario). Semana completa: 5.450 monedas + 15 de dinero + 120 monedas 2V2. El domingo vale más que los otros 6 días juntos:
da razón para volver el último día. Anuncio x2: una vez por día.

## 10. Anuncios (`frontend/src/ads/ads.ts`)

Solo dan premio el x2 del premio diario y el x2 de cada ruleta. Nunca son obligatorios. Simulado: el regular gana
+31 % de monedas con anuncios y el intenso +42 % (meta: +30 % a +50 %). El anuncio al ganar un partido no da premio.

## 11. Rayos y ZONA (`frontend/src/domain/zoneProgress.ts`)

5 atributos × 20 puntos. 1 Rayo = +1 punto (+1 %). La ZONA se abre en el nivel 15. Rayos: 1 por semana en Ranked (con
3 partidas) y 1 en el nivel 25 del pase (2 con premium). Son ~5 por mes: completar los 100 puntos toma más de un año.
Es la meta larga del jugador.

## 12. Metas y resultado del simulador (60 días, 20 simulaciones)

| Perfil | Cómo juega |
|---|---|
| CASUAL | 1 sesión, 3 partidas al día, gana 45 %, sin diario ni anuncios |
| REGULAR | 2 sesiones, 8 partidas al día, gana 50 %, diario + 2 anuncios |
| INTENSO | 3 sesiones, 20 partidas al día, gana 55 %, apuesta x2, todos los anuncios |
| NOVATO | como el casual pero gana 40 % (prueba de estrés) |

| | Casual | Regular | Intenso | Novato |
|---|---|---|---|---|
| Nivel 10 (día) | 14 | 7 | 4 | 14 |
| Nivel 20 (día) | 53 | 28 | 14 | 53 |
| Partidas con < 10 entradas Ranked | 0,6 % | 0,6 % | 2,1 % | 0,9 % |
| Mínimo de entradas (peor simulación) | 7 | 5 | 0 (*) | 7 |
| Algo nuevo cada (días, pase T2) | 2,8 | 2,5 | 2,8 | 2,8 |
| Pase completo (día del mes, T2) | 25 | 14 | 8 | 25 |
| Dinero por semana | 32 | 74 | 115 | 29 |
| Tienda al día 60 | 9 de 17 | 15 de 17 | toda (día 50) | 9 de 17 |

(*) Apuesta x2: es decisión del jugador arriesgar el doble.

Metas que se buscaron:
- casual: algo nuevo cada 2-3 días, nivel 10 en ~2 semanas y nivel 20 en ~2 meses;
- regular: un ítem por semana sin pagar;
- intenso: no tener toda la tienda antes de 4-6 semanas;
- anuncio x2 = +30-50 %;
- domingo > 7 días normales;
- ítems CLP alcanzables jugando;
- Ranked que no deje fuera al casual tras 2-3 derrotas;
- 10 Ranked como mínimo.

## 13. Riesgos conocidos (pendientes; no se arreglan con configuración)

- **Ligas altas:** el nivel del rival tiene tope 20 y desde tu nivel 17 ya es Experto en todas las ligas. Un nivel 20
  que gana 55 % multiplica sus monedas sin límite (2,4 millones en 60 días) y uno que gana 50 % llega a Challenger en
  ~2 meses solo con monedas gratis. No afecta la Tienda (el dinero tiene techo), pero la liga deja de medir habilidad.
  Arreglo posible: dificultad extra por liga para los niveles altos (`MatchmakingScene` / `src/ai/BotProfile.ts`).
- **Apuesta x2** en ligas altas puede dejarte sin entrada por unos días.
- **Posición semanal con bots:** con jugadores reales suficientes, poner `botsCountForPositionPrizes = false`
  (`rankedConfig.ts`).
- **Tienda chica** (17 ítems): al agregar ítems, respetar la regla CLP y volver a medir cuándo se completa la tienda.

## 14. Dónde se cambia cada número y cómo probarlo

| Archivo (`frontend/src/…`) | Qué se cambia |
|---|---|
| `config.ts` | `XP_WIN`, `XP_LOSS`, `COINS_WIN`, `COINS_LOSS`, `xpToNext`, `MAX_LEVEL` |
| `domain/player.ts` | `STARTING_COINS` |
| `domain/rankedConfig.ts` | entradas, objetivos, semanal, posición, apuestas, descenso |
| `domain/dailyLogin.ts` | premio de cada día |
| `domain/wheelConfig.ts` | ruletas por día y premios |
| `domain/battlePassConfig.ts` | pase: XP por nivel, premios |
| `domain/shopCatalog.ts` | precios (dinero y CLP), paquetes |
| `domain/unlocks.ts` | nivel de cada desbloqueo |
| `domain/zoneProgress.ts` | atributos y máximo de la ZONA |

Simulador (desde `frontend/`):

```powershell
node tools/sim-economy.mjs --runs=20
node tools/sim-economy.mjs --runs=20 --propuesta                  # + pase T2 de 350
node tools/sim-economy.mjs --runs=20 --inicio=6000 --domingo=4000 # variantes sin tocar archivos (lista en la cabecera)
```

Muestra por perfil: día de cada nivel, saldos, de dónde sale cada moneda, liga, compras, pase por mes, entradas Ranked
disponibles y dinero ganado.

Al cambiar un número: correr el simulador, `npx tsc --noEmit`, `npm run build`, `node tools/test-ranked.mjs` y
actualizar este documento (y [RANKED.md](RANKED.md) si es de Ranked).

## 15. Historial

**12-11-2026** (Kiro, aprobado por el usuario):

| Qué | Antes | Ahora |
|---|---|---|
| Monedas iniciales | 1.500 | 5.000 |
| Semanal Bronce | 3.000 | 6.000 |
| Semanal Plata | 6.000 | 8.000 |
| Domingo del diario | 1.500 + 10 | 3.500 + 10 |
| Curva de XP | 100 + 50 por nivel (10.450 al 20) | 100 + 120 por nivel (22.420 al 20) |
| Pase: XP por nivel | 100 | 350 desde la Temporada 2 |
| CLP directo | ESPECIAL Hielo y CARGA Tulipán $1.690; ESPECIAL Viento y los 5 DEFENSIVOS $1.790 | $1.390 y $1.490 |

Efecto:
- Partidas con menos de 10 entradas Ranked: casual 14 % → 0,6 %, regular 15 % → 0,6 %, novato 16 % → 0,9 %.
- Nivel 20 del casual: día 25 → día 53.

### Ruleta por niveles
Cada toque (hasta 4) puede subir la ruleta: normal → dorada 12 %, normal → épica 2 %, dorada → épica 10 %. Dorada +15 % y épica +20 % en monedas, XP y dinero (los ítems no cambian). Con 4 toques: ~55 % normal, ~33 % dorada, ~12 % épica. Config en `WHEEL.tiers` (`domain/wheelConfig.ts`).

### Rotación de la Tienda (15-11-2026)
La Tienda muestra solo 3 a la vez de CARGANDO GOLPE, PODERES ESPECIALES y PODERES DEFENSIVOS (cambian cada 12 h) y de PODERES ULTI (cada 24 h). Si una categoría tiene 3 o menos, se ven los que haya y no cambia (hoy CARGANDO GOLPE tiene 3). EFECTO PELOTA no rota: están todos, en una fila que se desliza hacia la derecha. El FUEGO del ESPECIAL (gratis) ya no sale en la Tienda: se elige en PERSONALIZAR. Es igual para todos los jugadores y sale del reloj (`domain/shopRotation.ts`, mismo reinicio 23:59 de Chile que la ruleta y el regalo: la ventana de 24 h es el ciclo; las de 12 h, sus dos mitades). Cada categoría tiene un orden fijo y cada ventana avanza de 3 en 3, así que salen todos con el tiempo. Cobrar solo lo que se ve: `purchaseOffered` rechaza con `not_in_shop` lo que no está en la ventana actual. El simulador (`tools/sim-economy.mjs`) sigue calculando sobre todo el catálogo, sin la rotación.
