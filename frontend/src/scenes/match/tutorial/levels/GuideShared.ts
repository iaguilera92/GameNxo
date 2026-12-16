/**
 * TEMA: lo que comparten VARIOS niveles del tutorial ya separados (4, 5, 6, 7, 8, los puntos guiados y el SMASH guiado): soltar la pelota
 *       quieta del guion (g4Unfreeze), "la pelota botó 2 veces antes de que llegara el rival, el punto sigue" (spLate), a dónde va el rival
 *       por la pelota guiada (spBotSpot) y el SMASH del bot guiado (guideBotSmash: niveles 5, 7 y el COMBO del 9). Movido tal cual desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1).
 * NO HACE: nada de un nivel en particular.
 * ESTADO PROPIO (private): ninguno; spLate es público (la escena lo lee y lo limpia por reenvío: resetPointTutorial, applyBotShot,
 *      steerBotToBall).
 * ESCRIBE COMPARTIDO: la pelota por sus métodos, como antes.
 * LEE: m.ball, m.bot, m.player, m.lastHitter…
 * ETAPA del cuadro: 'tutorial' (lo usan los ticks de los niveles). CICLO: spLate lo reinicia resetPointTutorial.
 * CASOS: usuario ✔ · rival bot ✔ · rival online — (no hay tutorial en red).
 * Lo tiene TutorialDirector en `gs`; los niveles lo reciben en su constructor (`gs`).
 */
import type { MatchScene } from '../../../MatchScene';
import { COURT, NET_X } from '../../../../config';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { LAT_C } from '../../constants';
import type { BallState } from '../../../../objects/Ball';

export class GuideShared {
  constructor(private readonly m: MatchScene) {}

  /** tu pelota botó 2 veces antes de que el bot llegara: el punto sigue y él va a por ella */
  spLate = false;

  /** dónde espera el rival tu golpe guiado: globo = sube a SU T (le pasa por encima); cortita / remate = ATRÁS, en su fondo */
  spBotSpot(k: 'lob' | 'drop' | 'remate') {
    return { x: k === 'lob' ? NET_X + (COURT.right - NET_X) * 0.538 : COURT.right + 30, y: LAT_C };
  }

  /** el rival vuelve a moverse (su pose estaba congelada) */
  g4Unfreeze() {
    for (const sp of spritesIn(this.m.bot.ch)) if (sp.anims?.isPaused) sp.anims.resume();
  }
  guideBotSmash(s: BallState) {
    if (this.m.botRemate || this.m.lastHitter !== 'player') return;
    if (this.m.botRemateCtl.canBotStartRemate(s)) this.m.botRemateCtl.startBotRemate();
    else if (this.m.botRemateCtl.canBotUseNormalSmash(s) && this.m.bot.stun <= 0 && !this.m.bot.racket &&
      this.m.inReach(this.m.bot, s) && this.m.hitsCtl.atContact(this.m.bot, s)) {
      this.m.snapToBall(this.m.bot, true);
      this.m.botRemateCtl.botNormalSmash();
    }
  }
}
