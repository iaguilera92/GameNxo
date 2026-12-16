/**
 * TEMA: COMBO de AGILIDAD del RIVAL: desde que el rival ACTIVA su COMBO (su "doble toque": MatchScene.tickRivalComboCue) hasta
 * que golpea, se queda en la pose de CARGANDO GOLPE con el aura de ESTRELLA (la estrella la pone la escena y dura hasta el golpe). Al golpear,
 * su estirada del COMBO: la hoja `combo-agility` si su vista la trae y, si no (p. ej. NXO de frente), la estirada de siempre o el golpe normal,
 * como tu COMBO de AGILIDAD (antes no hacía ningún dibujo).
 * NO HACE: la pausa del COMBO (startComboPause), el tiro (releaseBotCombo), el brillo de estrella ni su sonido (rivalComboCue).
 * ESTADO PROPIO (private): quién está esperando en la pose de carga.
 * ESCRIBE COMPARTIDO: solo el dibujo del rival que espera (setCharging) y su clip de la estirada.
 * LEE: m.phase, m.lastHitter.
 * ETAPA del cuadro: la del COMBO del rival (tickRivalComboCue → tick). CICLO: resetPoint() al empezar el punto.
 * CASOS: usuario — (tu COMBO va aparte: startComboAgilityCine) · rival bot ✔ · rival online ✔ en su pausa (strike/hold desde netRemoteComboPause,
 *        release desde su golpe en NetRivalCtl.netApplyHit); su activación (pose de carga) no llega por la red.
 */
import type { MatchScene } from '../../MatchScene';
import type { Actor } from '../types';

export class RivalAgilityCtl {
  constructor(private readonly m: MatchScene) {}
  private holding: Actor | null = null;

  /** El rival activó su COMBO de AGILIDAD: a la pose de carga hasta su golpe. */
  begin(a: Actor) {
    this.holding = a;
    a.ch.setChargeStill(true); // (16-12-2026, usuario) pose de carga QUIETA (sin carrera ni temblor) hasta su golpe
  }
  /** Cada cuadro: si el punto terminó o ya golpeó, suelta la pose. */
  tick() {
    const a = this.holding;
    if (!a) return;
    if (this.m.phase !== 'rally' || this.m.lastHitter === 'bot' || a.stun > 0) this.end();
  }
  private end() {
    const a = this.holding;
    this.holding = null;
    a?.ch.setChargeStill(false);
  }
  /**
   * El golpe del COMBO: suelta la carga y hace su estirada, como la tuya (startComboAgilityCine): con la hoja `combo-agility` si su vista la trae
   * (fluye y se congela en el cuadro 6); si no (NXO de frente), la estirada de siempre sincronizada para llegar a su CONTACTO justo cuando empieza
   * la espera (`holdMs`), y ahí se congela (hold) hasta que sale el golpe (release).
   */
  strike(a: Actor, toRight: boolean, holdMs: number) {
    if (this.holding === a) this.end();
    else a.ch.setCharging(false);
    // (16-12-2026, usuario: "en la pausa estaba en el sprite de corriendo") venía corriendo: sin esto, con `moving` puesto la estirada (emote) no
    // bloquea y cualquier refresco la cambia a la carrera (movimientos-2) en plena pausa. Quieto, se queda en la estirada hasta golpear
    a.ch.setMoving(false, 0);
    if (a.ch.comboAgility(toRight, 1)) return;
    if (a.ch.lunge(toRight ? 1 : -1)) a.ch.lungeSync(holdMs / 1000);
    else a.ch.swing();
  }
  /** La espera del COMBO: congela la estirada en el cuadro del golpe (el 6.º de su hoja o el contacto de la estirada de siempre). */
  hold(a: Actor) {
    if (!a.ch.holdComboAgility()) a.ch.holdDiveReach();
  }
  /** Sale el golpe: sigue la estirada desde el cuadro congelado. true = la estirada sigue (no hace falta otro golpe dibujado). */
  release(a: Actor): boolean {
    return a.ch.releaseComboAgility() || a.ch.releaseDiveReach();
  }
  resetPoint() {
    this.end();
  }
}
