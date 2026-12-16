/**
 * TEMA: la PANTALLA NEGRA de los DEFENSIVOS (paso 9): METEORO y SAMURAI tapan el mundo (ambiente, gradas, gente, cancha) con una capa negra
 *       y por encima solo tú, el rival, la pelota y los efectos de la habilidad (defDim). Movido tal cual desde MatchScene.ts; lo usan
 *       MeteorCtl y SamuraiCtl (m.defDimCtl).
 * NO HACE: la habilidad (MeteorCtl / SamuraiCtl). La interfaz (marcador, botones) va en su propia cámara y no se tapa.
 * ESTADO PROPIO (private): defDimState (la capa mientras está puesta).
 * ESCRIBE COMPARTIDO: el realce de tu personaje, los rivales y la pelota por el árbitro (m.ui 'defDim'); la capa (su fundido de entrada y salida).
 * LEE: m.cameras, m.everyone(), m.player, m.ally.
 * ETAPA del cuadro: ninguna (por evento). CICLO: on al empezar la preparación / el congelado; off al terminar.
 * CASOS: usuario ✔ (solo en tu pantalla) · rival bot — · rival online — (cada teléfono ve su propio DEFENSIVO así).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { DEF_DIM_DEPTH, DEF_DIM_ALPHA } from '../constants';

export class DefDim {
  constructor(private readonly m: MatchScene) {}
  /**
   * (10-12-2026, usuario: "la pantalla negra: todo menos la habilidad, el jugador, la pelota y las animaciones") METEORO y SAMURAI: capa NEGRA sobre todo
   * el mundo (ambiente, gradas, gente, cancha) y por encima solo tú, el rival y la pelota (depthBoost 6000) y los efectos de la habilidad (van a
   * DEF_DIM_FX_DEPTH o más). La interfaz (marcador, botones) va en su propia cámara y no se tapa. Solo en tu pantalla.
   */
  private defDimState: { rect: Phaser.GameObjects.Rectangle } | null = null;
  defDim(on: boolean) {
    if (on) {
      if (this.defDimState) return;
      const v = this.m.cameras.main.worldView;
      const rect = this.m.add.rectangle(v.centerX, v.centerY, v.width * 3 + 600, v.height * 3 + 600, 0x000000, 1).setDepth(DEF_DIM_DEPTH).setAlpha(0);
      this.m.tweens.add({ targets: rect, alpha: DEF_DIM_ALPHA, duration: 120, ease: 'Sine.easeOut' });
      const rivals = this.m.everyone().filter((a) => a !== this.m.player && a !== this.m.ally);
      this.m.ui.set('defDim', { boosts: [this.m.player, ...rivals].map((a) => [a, 6000] as const), ballBoost: 6000 }); // (paso 7)
      this.defDimState = { rect };
      return;
    }
    const st = this.defDimState;
    if (!st) return;
    this.defDimState = null;
    this.m.ui.release('defDim'); // (paso 7)
    this.m.tweens.killTweensOf(st.rect);
    this.m.tweens.add({ targets: st.rect, alpha: 0, duration: 160, ease: 'Sine.easeIn', onComplete: () => st.rect.destroy() });
  }
}

