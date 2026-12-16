/**
 * TEMA: CÍRCULO INTERNO del personaje (golpes; 14-12-2026, usuario). Un círculo dentro del dibujo del personaje, a la altura del cuerpo (del pecho a
 *       las rodillas): para devolver una pelota NORMAL o con CARGANDO GOLPE, la pelota (como se ve en pantalla, con su altura) tiene que estar DENTRO
 *       de él, además del alcance de siempre en el suelo (inReach). Así el golpe sale con la pelota junto al cuerpo y no muy arriba (sobre la cabeza) o
 *       muy abajo (pegada al suelo) aunque en el suelo estuviera a tiro.
 *       Prueba que lo motivó (partido con AUTO contra el bot, 31 golpes tuyos): el 23 % salía con la pelota fuera del círculo, sobre todo a z 110-115
 *       (arriba de la cabeza) o a z 0-15 (casi en el suelo).
 * NO HACE: la estirada (tiene más alcance: lungeContact), el DEFENSIVO (defensiveContact), el remate por arriba (canStartRemate), el saque, ni los
 *       golpes del rival bot ni del aliado (ellos usan su alcance de siempre).
 * ESTADO PROPIO: ninguno (funciones puras).
 * ESCRIBE COMPARTIDO: nada. LEE: la posición lógica del personaje (x, y, lift) y la pelota.
 * ETAPA del cuadro: la de los golpes (MatchScene.checkHits, con la pelota del rival en tu lado).
 * CASOS: usuario ✔ · rival bot — (no) · rival online ✔ (su teléfono decide su golpe con esta misma regla, como su usuario).
 */
import { project, VIEW } from '../../../view/projection';
import type { BallState } from '../../../objects/Ball';

/** alto de pie del personaje en unidades del dibujo (el mismo de headPos: 150 · escala) */
const STAND_H = 150;
/**
 * Centro del círculo (fracción del alto de pie, desde los pies) y su radio (fracción del alto). Medido sobre la referencia del usuario (pose de
 * revés de NXO): centro a mitad del cuerpo y el borde de los hombros a las rodillas.
 */
export const INNER_CIRCLE = { centerY: 0.55, radius: 0.60 } as const; // (15-12-2026, usuario) radio 0,40 -> 0,52 -> 0,58 -> 0,60 (+50 % en total): no respondía pelotas que pasaban cerca

/** Para comparar (desarrollo): `localStorage['dev.circuloInterno'] = '0'` lo apaga (golpe solo con el alcance del suelo, como antes). Se lee al cargar. */
const INNER_CIRCLE_ON = (() => {
  try {
    return localStorage.getItem('dev.circuloInterno') !== '0';
  } catch {
    return true;
  }
})();

/** Lo mínimo del personaje que hace falta: su sitio en la cancha y su salto. */
export interface CircleActor {
  x: number;
  y: number;
  lift?: number;
}

/** Centro y radio del círculo interno en pantalla (mundo de la cámara del partido). */
export function innerCircleOf(a: CircleActor): { x: number; y: number; r: number } {
  const feet = project(a.x, a.y);
  const h = STAND_H * feet.s * VIEW.CHAR_K;
  const footY = a.lift ? project(a.x, a.y, a.lift).sy : feet.sy;
  return { x: feet.sx, y: footY - INNER_CIRCLE.centerY * h, r: INNER_CIRCLE.radius * h };
}

/** ¿La pelota (como se ve, con su altura) toca el círculo interno de `a`? `r` = cuánto se ve de la pelota (radio en pantalla) que puede sobresalir. */
export function inInnerCircle(a: CircleActor, s: BallState): boolean {
  if (!INNER_CIRCLE_ON) return true;
  const c = innerCircleOf(a);
  const b = project(s.x, s.y, s.z);
  const ballR = 9.8 * b.s * 0.8; // el radio de la pelota dibujada (Ball): basta con que la toque
  return Math.hypot(b.sx - c.x, b.sy - c.y) <= c.r + ballR;
}
