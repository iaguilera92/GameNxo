/**
 * TEMA: ANCHO DE LA CANCHA del partido (1v1 o 2v2 con pasillos): HALF_W, Y_MIN, Y_MAX y setLane. Estado del módulo (cambia por partido;
 *       MatchScene.init llama setLane). Movido tal cual desde MatchScene.ts (paso 6, para que los niveles del tutorial lo lean sin
 *       importar la escena). Se leen como siempre (live bindings); solo setLane los cambia.
 * NO HACE: nada más.
 * ESTADO PROPIO (private): HALF_W, Y_MIN, Y_MAX (let del módulo).
 * ESCRIBE COMPARTIDO: nada.
 * LEE: COURT, ALLEY, SIDE_MARGIN.
 * ETAPA del cuadro: ninguna. CICLO: setLane() en init.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔.
 */
import { ALLEY, COURT, SIDE_MARGIN } from '../../config';

/**
 * Ancho de JUEGO de la cancha (19-11-2026): en 1v1 la de individuales; en 2v2 la de DOBLES (con los pasillos, ALLEY). Lo fija setLane al empezar
 * cada partido (una sola MatchScene a la vez). HALF_W = mitad del ancho donde se apuntan los tiros; Y_MIN / Y_MAX = hasta dónde se mueven los
 * personajes. El cuadro de saque NO cambia: en dobles el saque va al cuadro de individuales (regla real; el pasillo cuenta tras el resto).
 */
export let HALF_W = (COURT.bottom - COURT.top) / 2;
export let Y_MIN = COURT.top - SIDE_MARGIN;
export let Y_MAX = COURT.bottom + SIDE_MARGIN;
export function setLane(wide: boolean) {
  const m = wide ? ALLEY : 0;
  HALF_W = (COURT.bottom - COURT.top) / 2 + m;
  Y_MIN = COURT.top - m - SIDE_MARGIN;
  Y_MAX = COURT.bottom + m + SIDE_MARGIN;
}
