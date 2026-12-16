/**
 * TEMA: fin de la animación de PODER de la pelota (ESPECIAL, ULTI y COMBO) cuando el punto ya se decidió con el 2.º bote.
 * NO HACE: el punto (lo decide la escena), el impacto contra el rival (fireImpact), la pared (wallBounce, que hace lo mismo al chocar).
 * ESTADO PROPIO: ninguno (función suelta).
 * ESCRIBE COMPARTIDO: m.ball (poder, ignición, tipo, estela, efectos del COMBO), m.infernoFlight, m.superFlight, m.fire, m.smoke, m.elementFx.
 * LEE: m.ball.
 * ETAPA del cuadro: el bote (MatchScene.onBounce). CICLO: una vez por punto.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (el bote lo resuelve cada teléfono con la misma regla).
 */
import type { MatchScene } from '../../MatchScene';

/** (14-12-2026, usuario) al 2.º bote la pelota deja de ser de poder: sin bola de fuego, humo, efecto del elemento, brillo ni estela del COMBO. */
export function endPowerFx(m: MatchScene) {
  const b = m.ball;
  b.quietFx = false; // la pelota real vuelve a verse aunque la bola de fuego ya no la reemplace
  if (m.shot.infernoFlight) {
    m.shot.infernoFlight = false;
    m.shot.infernoBounced = true;
    b.quietFx = false;
    m.fire.clear();
  }
  if (b.power) {
    b.setPower(false);
    b.setIgnited(false);
    b.setKind('normal');
    m.shot.superFlight = false;
    m.smoke.clear();
    m.elementFx.clear();
  }
  b.setMaxCharge(false);
  b.setComboStrength(false);
  b.setComboPrecision(false);
  b.setComboSpin(false);
  b.setComboTrail(null);
  b.clearTrail();
}
