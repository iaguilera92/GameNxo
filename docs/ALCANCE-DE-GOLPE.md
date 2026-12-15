# Alcance de golpe (el "círculo interno" del personaje)

Es el radio alrededor del personaje dentro del cual puede devolver la pelota. Se mide en el suelo (x, y de cancha); la profundidad `y` pesa ×1,25.

## Dónde vive
- `config.ts`: `HIT_RANGE = 78` (radio base) · `HIT_MAX_Z = 135` (altura máxima) · `LUNGE_RANGE = HIT_RANGE × 1,9` (estirada) · `SMASH_REACH = 1,08` (ESPECIAL armado).
- `MatchScene.ts`: `reachDist` (distancia al centro del círculo), `inReach` (¿entra la pelota?), `atContact` (¿está en el punto de contacto?).
- Multiplicadores: ZONA ×1,2 (`ZONE.reachMult`) · pasiva AGILIDAD · COMBO de AGILIDAD · bot tras DEFENSIVO ×1,35 (`BOT_DASH_REACH`).

## Dónde está el centro
- `reachDist` (bot y rival): centro a `a.x + a.dir × 15`.
- `atContact` del JUGADOR (de espaldas): centro a `a.x + a.dir × 2` (03-12-2026, auditoría, commit `e0b8a56f`): se mide a la altura de los pies para que la pelota no quede ~100 px por delante del dibujo.

## El CÍRCULO INTERNO (el que más pesa al responder)
- scenes/match/rally/innerCircle.ts, INNER_CIRCLE = { centerY: 0.55, radius: 0.60 } (fracciones del alto del personaje; radio 0,40 hasta el 15-12-2026; 0,52, 0,58 y por último 0,60). Para devolver una pelota normal o cargada, la pelota (como se ve, con su altura) debe tocar este círculo del cuerpo, además de inReach. Lo usan el jugador y el rival online; el bot y el aliado no.
- Subirlo deja pasar pelotas más altas (sobre la cabeza) o más bajas (casi en el suelo). dev.circuloInterno = '0' en localStorage lo apaga para comparar.

## Cuánto se perdió
- `HIT_RANGE` no ha cambiado en todo el historial (78).
- Lo único que lo recortó: el centro del jugador en `atContact` pasó de +15 a +2 → **−13 px hacia adelante (−17 % de HIT_RANGE)**. Atrás y a los lados el círculo es el mismo.
- **Corrección (15-12-2026, usuario):** el recorte es del círculo de CONTACTO (tContact, radio 0,45 × 78 = 35 px), no del de alcance (inReach, radio 78, centro a +15, intacto). Adelante perdió 13 de esos 35 px.
- **Subido a 0,55** (CONTACT_NEAR en scenes/match/constants.ts, 43 px): vale para el jugador, el aliado, el bot y el rival online, en todas las direcciones.
- La EVOLUCIÓN DEL DEFENSIVO (15-12-2026) no toca el alcance.

Si cambias `HIT_RANGE`, el centro o un multiplicador, actualiza este documento.
