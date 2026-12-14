# Propuesta: partir `MatchScene.ts` para que las IA lo manejen mejor

Estado: **PROPUESTA, sin aplicar**. Para revisarla con Claude antes de tocar código.
Archivo: `frontend/src/scenes/MatchScene.ts`. Medido el 14-12-2026.

## 1. Cómo está hoy

| Medida | Valor |
|---|---|
| Líneas | 24.953 |
| `import` | 146 |
| Constantes de módulo (antes de la clase) | 214 (la clase empieza en la línea 1038) |
| Campos de la clase (estado) | ~572 |
| Métodos | ~799 |

Métodos más largos (aproximado):

| Método | Líneas |
|---|---|
| `update` | ~650 |
| `create` | ~490 |
| `tickGuide` | ~360 |
| `tickG6` | ~340 |
| `pointTo` | ~230 |
| `tickG5`, `placeForServe`, `tickG9c`, `checkHits`, `tickG4`, `executeServe`, `tickG7` | ~200 cada uno |

Métodos por tema (por el prefijo del nombre):

| Tema | Métodos | Líneas aprox. |
|---|---|---|
| Red / online (`net*`) | 72 | repartidos por todo el archivo (1439-24916) |
| Duelo en la red (`duel*`) | 37 | 1226-11706 |
| Tutorial por nivel (`l1`, `l2`, `sp`, `g4`…`g9c`, `guide*`, `tut*`) | ~140 | casi todo en 16484-21526 |
| COMBO de pasivas (`combo*`, figuras, pantalla dividida) | ~40 | 2449-6400 y 14182 |
| ULTIs y cinemáticas (`ulti`, `apoc`, `inferno`, `hur`, `dog`, `slow`) | ~25 | 7600-10500 |
| Bot (`bot*`, remate del bot) | ~32 | 4823-22129 |
| Sin prefijo claro | ~450 | todo el archivo |

Secciones marcadas en el archivo (`// ----- nombre`): 2v2 offline, EVENTOS, layout, PRUEBA, rendirse, cancha,
HUD, habilidades, INFERNO DRIVE, puntos, saque manual, tiro cargado, golpes, efectos, update, PUNTOS GUIADOS,
NIVEL 4 a 9 GUIADO, EJERCICIOS 3 y 4, REMATE del BOT, LOG de diagnóstico, LOG 2v2, 2v2 ONLINE.

## 2. Por qué cuesta a las IA

1. **No cabe entero.** La IA lee trozos de 100-300 líneas y no ve quién más toca el mismo estado. Ejemplos reales:
   - el botón de la ULTI quedaba opaco porque otra función lo bajaba a 0,35 después (cambio 905);
   - el marcador quedaba transparente porque un fundido lo dejaba en 0 y nadie lo devolvía (cambio 959).
2. **El mismo estado se escribe en muchos sitios.** `depthBoost`, la opacidad del `hud`, `joy.setHidden` y la visibilidad
   de los botones se cambian desde el tutorial, el COMBO, las ULTIs y el duelo. Gana el último que escribe en el cuadro.
3. **Dos agentes en el mismo archivo** se pisan (pasó con la pantalla dividida del COMBO, cambios 949-958).
4. **Los tiempos de `tsc` y del editor** suben y a veces se cuelgan con este archivo.
5. **Las reglas del tutorial están mezcladas** con las del partido normal (`if (this.g9cPoint() …)` dentro de
   `playerHit`, `checkHits`, `lungeShot`…). Cambiar un nivel puede romper el partido normal.

## 3. Principios del corte

- **Por tema, no por tamaño.** Cada archivo responde a una pregunta: "¿dónde está el COMBO?", "¿dónde está el nivel 7?".
- **Cada archivo con dueño de su estado.** El estado del COMBO vive en el módulo del COMBO, no en la escena.
- **Un solo lugar decide lo que se ve.** Opacidad y visibilidad de marcador, joystick, botones y realce del personaje
  (`depthBoost`) se piden a un árbitro (ver 4.3); nadie las escribe directo.
- **Tamaño objetivo:** 300-1.500 líneas por archivo. Si un archivo pasa de 1.500, se parte.
- **Cabecera fija en cada archivo** (para que la IA sepa el alcance sin leer todo):
  qué hace, qué NO hace, qué estado es suyo, de qué depende y si aplica a usuario / rival bot / rival online.
- **Sin cambios de comportamiento.** Cada paso mueve código tal cual; los arreglos van aparte.

## 4. Diseño propuesto

### 4.1 Forma de los módulos (recomendada: controladores)

```ts
// scenes/match/combo/ComboController.ts
export class ComboController {
  // estado propio (antes eran campos de MatchScene)
  pause: ComboPause | null = null;
  armed: ComboKind | null = null;
  constructor(private readonly m: MatchCtx) {}
  tick(dtMs: number) { … }
  reset() { … }
}
```

- `MatchScene` crea los controladores en `create()` y los llama desde `update()`.
- `MatchCtx` es una interfaz pequeña con lo que el módulo puede usar de la escena (actores, pelota, cámara, `P()`,
  `project`, sonidos, red). Así queda escrito de qué depende cada módulo.

Alternativas comparadas:

| Forma | A favor | En contra |
|---|---|---|
| **Controladores con `MatchCtx`** (recomendada) | Estado propio, dependencias explícitas, fácil de leer por partes | Hay que pasar a "visibles" algunos campos que hoy son `private` |
| Funciones sueltas `fn(scene, …)` | Corte rápido | El estado sigue en la escena; no se arregla el punto 2 |
| Mixins sobre el prototipo | Casi sin tocar `this.` | TypeScript lo tipa mal y la IA no ve de dónde sale cada método |

### 4.2 Carpetas

```
frontend/src/scenes/
  MatchScene.ts                 coordinador: create, update, cambio de fase (meta: < 2.500 líneas)
  match/
    MAPA.md                     índice: qué archivo tiene qué (lo primero que lee una IA)
    MatchCtx.ts                 la interfaz que ven los módulos
    constants.ts                las ~214 constantes de módulo, agrupadas por tema
    ui/
      UiArbiter.ts              árbitro de visibilidad y opacidad (4.3)
      layout.ts                 layout, franja de controles, botones
      hud.ts                    marcador, avisos laterales
    rally/
      serve.ts                  saque manual, placeForServe, executeServe
      hits.ts                   checkHits, playerHit, tiro cargado, estirada
      points.ts                 pointTo, startPoint, fin de punto
      bot.ts                    lo del bot en el partido (remate del bot, cerebro en el punto)
    combo/
      ComboController.ts        barra, activación con doble toque, pausa
      gesture.ts                figuras, dedo, juicio de la figura
      split.ts                  pantalla dividida
    powers/
      ultis.ts                  ULTI normal, INFERNO DRIVE
      apocalipsis.ts            guion del APOCALIPSIS en el partido
      hurricane.ts, dogDefense.ts, slowmo.ts …
    duel/NetDuel.ts             duelo en la red (37 métodos)
    net/
      NetSync.ts                netBotTick, netApplyAction, interpolación (72 métodos)
      netLog.ts                 LOG de diagnóstico y LOG 2v2
    doubles/
      Doubles.ts                2v2 offline y online
    events/Eventos.ts           EVENTOS / torneo
    tutorial/
      GuideRunner.ts            elige el nivel y aplica oscurecido, manos y textos (hoy tickGuide + tickGuideDim)
      GuideLevel.ts             interfaz común de un nivel
      level1.ts … level9.ts     un archivo por nivel (l1, l2/sp, g4, g5, g6, g7, g8, g9, g9c)
      exercises34.ts            EJERCICIOS de los niveles 3 y 4
```

### 4.3 El árbitro de interfaz (lo que más errores evita)

Hoy varias partes escriben `hud.setAlpha`, `joy.setHidden`, `smashBtn.setAlpha`, `player.depthBoost`, etc. en el
mismo cuadro. Propuesta: cada parte **pide** y el árbitro decide una vez por cuadro.

```ts
ui.request('combo', { hud: 0, joystick: 'hidden', buttons: 'hidden', playerOnTop: true });
ui.request('guide', { hud: 0.3, controlsDim: 0.35, focus: ['smash'] });
// al final de update(): ui.apply()  -> reglas de prioridad en un solo sitio
```

Reglas en un solo lugar (ejemplos): el botón que la guía enseña (`focus`) siempre queda a 1; el COMBO gana al
tutorial en el realce del personaje; al empezar un punto se limpian las peticiones de cinemáticas.

### 4.4 Tutorial: un nivel = un archivo

```ts
export interface GuideLevel {
  /** texto de la instrucción de este cuadro ('' = sin instrucción) */
  tick(now: number): string;
  /** qué pide a la interfaz mientras dura su texto */
  ui(text: string): UiRequest | null;
  /** punto nuevo / reintento */
  reset(): void;
}
```

- Saca del partido normal los `if (this.g9cPoint()…)`: el nivel engancha "ganchos" (`onPlayerHit`, `shotAim`,
  `onBounce`) que el partido llama si hay un nivel activo.
- Es la parte más grande (~5.000 líneas) y la que más se cambia: es la que más gana.

## 5. Orden propuesto (de menos a más riesgo)

Cada paso es un cambio chico, con `tsc` en 0 y la prueba del paso 6 antes del siguiente.

| Paso | Qué se mueve | Riesgo | Por qué en este orden |
|---|---|---|---|
| 0 | `match/MAPA.md` y `constants.ts` (solo constantes) | Muy bajo | Sin lógica; ya ayuda a orientarse |
| 1 | LOG de diagnóstico y LOG 2v2 (`netLog.ts`) | Bajo | Código aislado al final del archivo |
| 2 | EVENTOS, PRUEBA, rendirse | Bajo | Secciones cerradas |
| 3 | Tutorial niveles 4-9, uno por uno | Medio | Grande, pero solo corre en el tutorial |
| 4 | COMBO (controlador, gesto, pantalla dividida) | Medio | Hoy lo toca otro agente: hacerlo cuando él pare |
| 5 | ULTIs y cinemáticas | Medio | Cada una es casi independiente |
| 6 | Árbitro de interfaz | Medio-alto | Cambia cómo se escriben opacidad y visibilidad |
| 7 | Duelo en la red y 2v2 | Alto | Mucho estado compartido con el punto |
| 8 | Red / online (`NetSync`) | Alto | Afecta a los dos teléfonos; probar online sí o sí |
| 9 | Saque, golpes, puntos | Alto | El corazón del partido; al final, con todo lo demás ya fuera |

## 6. Cómo se valida cada paso

- `npx tsc --noEmit` en `frontend/` con 0 errores.
- Partido contra el bot (usuario y rival bot), partido online (rival online), 2v2 y el nivel del tutorial afectado.
- Comparar con el comportamiento de antes: mismo saque, golpes, COMBO, ULTI, marcador y fin de partido.
- Un commit por paso (para volver atrás si algo falla). Nadie más edita `MatchScene.ts` mientras dura el paso.

## 7. Reglas nuevas para las IA (irían a `AGENTS.md` y `.kiro/steering/`)

- Antes de tocar el partido, leer `scenes/match/MAPA.md` y la cabecera del archivo del tema.
- No escribir opacidad ni visibilidad de interfaz directo: pedirlo al árbitro.
- No poner reglas del tutorial dentro del partido normal: usar los ganchos del nivel.
- Un archivo nuevo si el tema es nuevo; no agrandar `MatchScene.ts`.

## 8. Preguntas para revisar con Claude

1. ¿Controladores con `MatchCtx` o hay una forma más simple que deje el estado bien separado?
2. ¿Qué campos de hoy son de verdad compartidos (actores, pelota, fase, marcador) y cuáles tienen dueño claro?
   Propuesta: que Claude los clasifique leyendo quién los escribe.
3. ¿El árbitro de interfaz conviene antes o después de sacar el tutorial?
4. ¿Cómo partir `update()` (~650 líneas) sin cambiar el orden en que pasan las cosas en cada cuadro?
5. ¿Hace falta alguna prueba automática mínima (por ejemplo, simular un punto) antes de mover saque y golpes?
