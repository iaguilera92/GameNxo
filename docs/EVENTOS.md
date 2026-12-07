# EVENTOS (botón TORNEO del menú)

(08-12-2026, usuario) Canchas con **dificultades extra** donde se juega un **tiebreak a 7 puntos** (2 de diferencia) contra el bot.
Sirve para practicar las mecánicas del 1v1 y cumplir retos. No da ni gasta monedas (1v1 ni 2v2) y no cuenta para Ranked, ligas,
rachas, ruleta, misiones ni maestría.

## Dónde está

| Qué | Archivo |
|---|---|
| Todos los valores (tiempos, cantidades, retos, recompensas, encendido de cada dificultad) | `frontend/src/domain/eventosConfig.ts` |
| Lava: fases, sorteo, simetría y pasillo libre (lógica pura) | `frontend/src/logic/eventos/LavaField.ts` |
| Efecto de la lava sobre cada jugador, retos y errores del resumen | `frontend/src/logic/eventos/EventosRun.ts` |
| Dibujo de la lava | `frontend/src/fx/LavaFx.ts` |
| Ficha RETOS n/m, panel y aviso ¡RETO CUMPLIDO! | `frontend/src/ui/EventosHud.ts` |
| Lista de mapas | `frontend/src/scenes/EventosScene.ts` |
| Tiebreak | `logic/Score.ts` (`tiebreak`) |
| Ganchos del partido | `MatchScene` (`ev*`), resumen en `MatchEndScene` (`eventos`) |

## Mapa LAVA

- **Baldosas:** rejilla de 4 × 3 por mitad; en cada oleada se encienden 2 por mitad, iguales en las dos (espejadas).
  AVISO (contorno que late + sonido) → ACTIVO (quema) → ENFRIAMIENTO.
- **Charcos:** aparecen con aviso, quedan unos segundos y parpadean antes de apagarse. Nunca cerca de quien sacó el punto.
- Siempre queda un **pasillo libre** de fondo a red y la lava cubre como máximo el 40 % de cada mitad.
- Nada de lava los primeros 3 s del punto (desde que el saque bota). La frecuencia sube si el intercambio se alarga.
- Solo frena el movimiento: la pelota la atraviesa. Efecto por defecto: **ralentiza** (configurable a aturdir).
- Mientras un **DEFENSIVO** te mueve (carrera, teletransporte, salto, sombra) la lava no te afecta: es la forma de esquivarla.
- Afecta igual al usuario y al **bot** (el bot no la esquiva a propósito). Al terminar el punto se apaga todo.

## Quién lo ve

- Usuario y rival bot: sí.
- Rival online y 2v2: no (EVENTOS es solo 1v1 contra el bot).

## Pendiente

- **Giro de cancha** (`flip.enabled: false`): segunda entrega.
- **Recompensas** por reto (`rewards.enabled: false`): falta decidir la moneda / EXP y la cantidad.
- Animación del mapa (ver abajo).

## Pantalla EVENTOS (08-12-2026)

Dos cards: **CANCHA EXTREMA** (el mapa de lava, id fijo `lava`; JUGAR lleva al partido) y **COOPERATIVO** (`EVENTOS.upcoming`,
PRÓXIMAMENTE, no se juega).

## Ambiente de CANCHA EXTREMA

`frontend/public/ambiente-evento-1.webp` (1536, de la PNG de 1254 que está en `_temp/respaldo_oficial/ambientes/ambiente-evento-1-1254.png`).
Entrada `ambiente-evento-1` en `view/CourtView.ts` con `only: 'evento'`: no entra en ningún sorteo, solo sale cuando EVENTOS lo pide.
Cancha de basalto (`court: 'volcano'`) con halo naranja en las líneas.

### Imágenes que faltan para animarlo (encargo a Codex)

Todas en PNG con transparencia, en `frontend/public/assets/eventos/lava/` (el código las pasa a WebP). Las capas que van sobre el
fondo se dibujan sobre la MISMA imagen de 1254 × 1254, para que calcen al píxel.

| Archivo | Qué es | Formato |
|---|---|---|
| `lava-rios-glow.png` | Solo lo que brilla del fondo (ríos de lava, grietas del volcán, rocas y escalones encendidos) sobre transparente. El código lo hace latir. | 1254 × 1254, mismo encuadre |
| `volcan-erupcion.png` | Hoja del cráter: humo que sube y lava que salta, en bucle | 8 cuadros de 256 × 256 en una fila |
| `lava-baldosa.png` | Lava vista desde arriba, que se pueda repetir sin costura | 256 × 256 |
| `lava-aviso.png` | Grietas naranjas que se abren (aviso antes de encenderse), sobre transparente | 4 cuadros de 256 × 256 |
| `lava-charco.png` | Charco de lava burbujeando, vista de arriba | 8 cuadros de 192 × 192 |
| `pies-fuego.png` | Llamita a los pies de quien pisa lava | 6 cuadros de 128 × 128 |

Sin imagen (lo hace el código): luz de los dos focos, brasas y ceniza que suben, temblor suave al encenderse la lava.
Sonidos: `lava-aviso.mp3` (chisporroteo corto) y `lava-enciende.mp3` (golpe de fuego); hoy suenan `duel-tick` e `impacto-ulti-fuego`.
