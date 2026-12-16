# Cambios del partido: siempre para los tres

Todo cambio del partido (animaciones, efectos, reglas, física, avisos) tiene que funcionar para los tres casos y
revisarse en los tres antes de darlo por hecho:

1. **Usuario**: el jugador local, de espaldas, abajo de la pantalla (`player` en `MatchScene`).
2. **Rival bot**: el rival de un jugador, de frente, movido por la IA (`bot` + `BotBrain`, sin `this.net`).
3. **Rival online**: el otro teléfono, de frente, que llega por la red (`bot` con `this.net`: `netBotTick`,
   `netApplyAction`, posición interpolada `netInterp.delayMs` en el pasado). Cada teléfono ve al otro espejado.

Si algo solo aplica a uno (por ejemplo, la flecha que lleva a la raqueta es solo del usuario), decirlo en el reporte.
En red, lo que decide un teléfono (puntos, faltas, dónde cae la raqueta) lo avisa él; el otro solo lo muestra.

## Dónde va el código del partido

`MatchScene.ts` no crece. Todo poder, nivel o tema nuevo va en su archivo de `frontend/src/scenes/match/` (por ejemplo
`powers/<Nombre>Ctl.ts`), con los casos usuario / rival bot / rival online juntos en ese archivo. La interfaz se pide al árbitro
(`m.ui`) y el tutorial se consulta por ganchos (`m.tut`). Cada dato compartido tiene un solo dueño: privado en su controlador, con getter y
métodos con nombre (nada de campos públicos nuevos en la escena ni reenvíos). Reglas completas: `AGENTS.md`, sección "Estructura del partido", y
`frontend/src/scenes/match/MAPA.md`.

## PERSONALIZAR y Tienda: IGUAL que el partido (regla del usuario, 14-12-2026)

Lo que se ve en EN ACCIÓN / Preview (PERSONALIZAR y Tienda: `fx/powerDemo.ts`, `fx/energyDemo.ts`, `ui/fullscreenDemo.ts`) tiene que verse
EXACTAMENTE como en el partido: mismos sprites del personaje y cuadros, mismos efectos, tamaños, profundidades (qué va encima de qué), tiempos,
sonidos y textos. La ÚNICA diferencia: en vez del rival están las MÁQUINAS.

- Al crear o editar una habilidad (ESPECIAL, ULTI, DEFENSIVO, CARGANDO GOLPE, COMBO, efecto de pelota…), el cambio va en el partido Y en las dos
  demostraciones en el MISMO cambio, y se revisan los tres lugares antes de darlo por hecho.
- Usar las MISMAS funciones del partido (los `fx/` y la cinemática compartida, p. ej. `ApocalipsisCine`, `SparkLayer`, `playDefensiveFlash`) en vez
  de copiar el efecto en la demo. Si la demo necesita un dato distinto (la máquina en vez del rival), se pasa como parámetro.
- Si algo NO puede ser igual (no hay rival que reciba, no hay red), decirlo en el reporte.
- Ejemplo (14-12-2026): la devolución del IMPACTO cae en el medio del cuadro de saque en los dos lados, con la misma función
  (`fx/meteorFx.ts` `impactReturnTarget`): la usan `MeteorCtl.aimReturn` (partido) y `powerDemo.strike` (demostración).
