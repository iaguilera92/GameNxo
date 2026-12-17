# Ambiente DIAMANTE (`ambiente-diamante`)

Estadio de césped de la Liga Diamante. Fondo: `frontend/public/assets/ambientes/ambiente-diamante-publico.png`
(datos en `AMBIENTES` de `frontend/src/view/CourtView.ts`). Las figuras de la cancha se ponen en
`startSpectators` de `frontend/src/fx/spectators.ts`; la zona que recoge cada recogepelotas, en
`frontend/src/fx/diamondRetrievers.ts`.

Vista previa sin entrar al partido: con el servidor de Vite (`dev` de `.claude/launch.json`), abrir
`/tools/diamond-preview.html`. Usa la misma cancha, red, cámara (zoom 0,85) y escala de pantalla del partido; los botones
tiran una pelota a cada zona para ver la recogida. Para ver un teléfono, darle a la ventana forma de teléfono (p. ej. 390 × 844).

## Cómo se miden las posiciones (16-12-2026)

Todas van en **coordenadas de la cancha** (mundo, las de `project(x, y)`), **no** en píxeles de la imagen:

- `x`: a lo largo de la cancha. Fondo del jugador `COURT.left = 170`, red `NET_X = 640`, fondo del rival `COURT.right = 1110`.
  Más `x` = más arriba en pantalla (hacia el rival).
- `y`: a lo ancho. Línea de dobles izquierda `COURT.top - ALLEY = 158`, derecha `COURT.bottom + ALLEY = 662`.
  Menos `y` = más a la izquierda.

Motivo: en teléfonos más altos que 720 × 1280 la imagen del estadio se agranda pero la cancha no; en píxeles de imagen las
figuras se corrían y quedaban fuera de pantalla. En coordenadas de cancha quedan igual en todos los teléfonos.
Tamaños fijos en píxeles de pantalla con `R = 1,25` (la escala de la imagen en 720 × 1280).

Todas las figuras van **fuera del pasillo de dobles**. Los recogepelotas llevan sombra (elipse 34R × 9R, alfa 0,34) centrada en la línea de sus pies, también al correr.

## Posiciones aprobadas por el usuario (16-12-2026, configuración final)

| Figura | Recurso | Posición (x, y) | Tamaño | Capa | Notas |
|---|---|---|---|---|---|
| Niño de la red (izquierda) | `diamante-recoge-nino-red.png` (8 cuadros 271 × 724) | 578, 128 | 0,7 del rival a su distancia (`retrieverScaleAt`) | delante de la red (profundidad de la red + 0,5), también al correr | Nuestro lado, bajo el poste izquierdo, pegado al borde izquierdo (se ve más o menos la mitad). Recoge en nuestra mitad cerca de la red. |
| Niña de la red (derecha) | `diamante-recoge-nina-red.png` (8 cuadros) | 745, 700 | igual que el niño | -9,3 (detrás de la red) | Lado del rival, junto al poste derecho. Recoge en la mitad del rival cerca de la red. |
| Niña del fondo del jugador | `diamante-recoge-nina-fondo-espalda.png` (8 cuadros 271 × 724, pies en la fila 708, toda DE ESPALDAS) | -200, 410 (centro) | `size: 1.15` (algo más chica que el niño del muro); no crece más que cerca de nuestra línea de fondo (`COURT.left - 70`) | al correr, por su y (sy + 4, encima de la pelota) | Espera bajo la pantalla, al medio (oculta hasta teléfonos de 720 × 1890); entra corriendo desde abajo, recoge en nuestro fondo y vuelve a bajar. |
| Niño de pie, fondo rival | `diamante-recoge-nino-pared.png` (8 cuadros 271 × 724, pies en la fila 708) | 1333, 600 | de pie mide 1,05 del rival a su distancia (`size: 1.326` sobre `retrieverScaleAt`) | -9,3 | Junto al muro, de frente (cuadro 1). Recoge en el fondo del rival y vuelve a su lugar. |
| Silla del árbitro | `diamante-silla-arbitro.webp` | 656 (`NET_X + 16`), 112 | alto 165 × R | -9,4 | A la altura de la red, a la izquierda, pegada al borde (algo cortada). |
| Árbitro | `diamante-arbitro.png` (3 cuadros 724 × 724) | silla + (−3 × R, −94 × R) en pantalla | alto 86 × R | -9,3 | Sentado en la silla. Cuadro 1 durante el peloteo, 0 al terminar el punto. |

Zonas de recogida (`diamondRetrieverForX(x)`): `x < 405` → fondo del jugador; `405 ≤ x < 640` → niño de la red;
`640 ≤ x < 875` → niña de la red; `x ≥ 875` → niño de pie del muro.

Hoja del niño del muro: armada el 16-12-2026 desde el dibujo del usuario (8 poses, fondo transparente), cada pose centrada en
su cuadro de 271 × 724 y con los pies en la fila 708. Cuadros: 1 reposo de frente, 2-5 carrera (mirando a la derecha; el
juego lo espeja al ir a la izquierda), 6 agacharse, 7 tomar la pelota, 8 levantarse con la pelota.
La hoja de la niña del fondo del jugador (16-12-2026) se armó igual, con los mismos 8 cuadros vistos de espaldas.

Al recoger, todos se ordenan por su y de pantalla como los personajes (sprite `sy + 4`, sombra `sy + 1`): quedan encima de
la pelota (`sy + 2`, `Ball.ts`) y detrás de la red solo si están del lado del rival. En su lugar vuelven a su capa de la tabla.

## Cuadros que usa cada hoja (`RETRIEVER_FRAMES` en spectators.ts)

Se agachan UNA sola vez por recogida.

- Hojas de la red (`diamante-recoge-nino-red`, `diamante-recoge-nina-red`): reposo 0 (agachado esperando); carrera 2-3-4-3;
  agacharse y tomar 5; levantarse 6. No se usan el 1 (medio agachado) ni el 7 (agachado otra vez con la pelota).
- Hojas nuevas (`diamante-recoge-nino-pared`, `diamante-recoge-nina-fondo-espalda`): reposo 0; carrera 1-4; agacharse 5;
  tomar 6; levantarse 7.

## Archivos que ya no se usan

- `diamante-recoge-nino-fondo.png`: el recogepelotas agachado que estaba junto al muro.
- `diamante-recoge-nina-fondo.png`: la niña del fondo del jugador vista de frente/lado; ahora va de espaldas.
- `diamante-recogepelotas-fondo-rival.png`: el dibujo suelto del niño de pie; ahora sale de su hoja (`diamante-recoge-nino-pared.png`).
