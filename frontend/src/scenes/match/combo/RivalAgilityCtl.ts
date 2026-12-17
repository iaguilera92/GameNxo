/**
 * TEMA: COMBO de AGILIDAD del RIVAL: desde que el rival ACTIVA su COMBO (su "doble toque": MatchScene.tickRivalComboCue) hasta
 * que golpea, se queda en la pose de CARGANDO GOLPE con el aura de ESTRELLA (la estrella la pone la escena y dura hasta el golpe). Al golpear,
 * su estirada del COMBO: la hoja `combo-agility` si su vista la trae (NXO de frente, 16-12-2026: su secuencia propia, NxoActor
 * COMBO_AGILITY_TIMING: 2-3-4, QUIETO en el 5 hasta el golpe, el 6 al contactar, el 7 0,2 s y el 8) y, si no, la estirada de siempre o el golpe
 * normal, como tu COMBO de AGILIDAD (antes no hacía ningún dibujo).
 * (16-12-2026, usuario: "va a la pelota y no usa el sprite de agilidad ni se queda quieto") desde la estirada (strike) hasta que su golpe termina,
 * el rival está POSANDO (`posing`): nadie lo pone a correr (MovementCtl.stageRival y NetRivalCtl.netBotTick lo miran) y queda quieto en el cuadro
 * del golpe hasta que sale (release). El rival ONLINE, además, se desliza hasta la pelota durante la pausa (en su teléfono se estira hasta
 * ella); antes se quedaba en su sitio y, al llegar su golpe, iba corriendo hasta la pelota.
 * NO HACE: la pausa del COMBO (startComboPause), el tiro (releaseBotCombo), el brillo de estrella ni su sonido (rivalComboCue), el deslizamiento
 * del BOT (lo hace startBotCombo con pause.onProgress).
 * ESTADO PROPIO (private): quién espera en la pose de carga, quién posa (y hasta cuándo), el deslizamiento del rival online.
 * ESCRIBE COMPARTIDO: solo el dibujo del rival que espera (setCharging), su clip de la estirada y, en el online durante su pausa, su posición.
 * LEE: m.phase, m.lastHitter, m.ball, m.bot, m.time.
 * ETAPA del cuadro: la del COMBO del rival (tickRivalComboCue → tick; corre también durante la pausa del rival online). CICLO: resetPoint() al
 * empezar el punto.
 * CASOS: usuario — (tu COMBO va aparte: startComboAgilityCine) · rival bot ✔ · rival online ✔ en su pausa (strike/hold desde netRemoteComboPause,
 *        release desde su golpe en NetRivalCtl.netApplyHit); su activación (pose de carga) no llega por la red.
 */
import Phaser from 'phaser';
import type { MatchScene } from '../../MatchScene';
import type { Actor } from '../types';
import { NET_X } from '../../../config';
import { RIVAL_AGILITY_NET_GAP, clamp } from '../constants';
import { Y_MAX, Y_MIN } from '../lane';

/** ms que sigue posando tras soltar el golpe (cuadros 7 y 8 de la hoja); con secuencia propia, al menos lo que esta dura (releaseMs) */
const RELEASE_POSE_MS = 300;
/** deslizamiento del rival online hasta la pelota (como el del bot: 0,7 s, rápido al principio) */
const GLIDE_MS = 700;

export class RivalAgilityCtl {
  constructor(private readonly m: MatchScene) {}
  private holding: Actor | null = null;
  /** quién está en la estirada del COMBO y hasta cuándo (Infinity = aún no golpea) */
  private posed: Actor | null = null;
  private posedUntil = 0;
  /** rival online: de dónde a dónde se desliza en su pausa */
  private glide: { a: Actor; x0: number; y0: number; tx: number; ty: number; t0: number } | null = null;

  /** El rival activó su COMBO de AGILIDAD: a la pose de carga hasta su golpe. */
  begin(a: Actor) {
    this.holding = a;
    a.ch.setChargeStill(true); // (16-12-2026, usuario) pose de carga QUIETA (sin carrera ni temblor) hasta su golpe
  }
  /** ¿`a` está en la estirada de su COMBO? Mientras tanto nadie lo pone a correr (su hoja manda). */
  posing(a: Actor): boolean {
    return this.posed === a && this.m.phase === 'rally' && this.m.time.now < this.posedUntil;
  }
  /** Cada cuadro: si el punto terminó o ya golpeó, suelta la pose; el rival online se desliza hasta la pelota. */
  tick() {
    const a = this.holding;
    if (a && (this.m.phase !== 'rally' || this.m.lastHitter === 'bot' || a.stun > 0)) this.end();
    // ya golpeó (o se cortó la pausa sin aviso de golpe): la pose dura solo lo que le queda a su golpe
    if (this.posed && this.posedUntil === Infinity && (this.m.phase !== 'rally' || this.m.lastHitter === 'bot')) this.posedUntil = this.m.time.now + this.releasePoseMs(this.posed);
    if (this.posed && !this.posing(this.posed)) this.posed = null;
    this.tickGlide();
  }
  private tickGlide() {
    const g = this.glide;
    if (!g) return;
    if (this.posed !== g.a) return void (this.glide = null);
    const k = Phaser.Math.Easing.Cubic.Out(Math.min(1, (this.m.time.now - g.t0) / GLIDE_MS));
    g.a.x = Phaser.Math.Linear(g.x0, g.tx, k);
    g.a.y = Phaser.Math.Linear(g.y0, g.ty, k);
    this.m.view.renderActorPose(g.a); // en la pausa no corre la etapa de dibujo
    if (k >= 1) this.glide = null;
  }
  private end() {
    const a = this.holding;
    this.holding = null;
    a?.ch.setChargeStill(false);
  }
  /**
   * El golpe del COMBO: suelta la carga y hace su estirada, como la tuya (startComboAgilityCine): con la hoja `combo-agility` si su vista la trae
   * (fluye y se congela en el cuadro 6); si no (NXO de frente), la estirada de siempre sincronizada para llegar a su CONTACTO justo cuando empieza
   * la espera (`holdMs`), y ahí se congela (hold) hasta que sale el golpe (release). `glideToBall`: el rival online se desliza hasta la pelota.
   */
  strike(a: Actor, toRight: boolean, holdMs: number, glideToBall = false) {
    if (this.holding === a) this.end();
    else a.ch.setCharging(false);
    // (16-12-2026, usuario: "en la pausa estaba en el sprite de corriendo") venía corriendo: sin esto, con `moving` puesto la estirada (emote) no
    // bloquea y cualquier refresco la cambia a la carrera (movimientos-2) en plena pausa. Quieto, se queda en la estirada hasta golpear
    a.ch.setMoving(false, 0);
    this.posed = a;
    this.posedUntil = Infinity;
    this.glide = null;
    if (glideToBall) {
      const s = this.m.ball.s;
      const side = toRight ? 1 : -1;
      const tx = Math.max(s.x - a.dir * 12, NET_X + RIVAL_AGILITY_NET_GAP);
      const ty = clamp(s.y - side * 26, Y_MIN, Y_MAX);
      if (Math.hypot(tx - a.x, ty - a.y) > 8) this.glide = { a, x0: a.x, y0: a.y, tx, ty, t0: this.m.time.now };
    }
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
    if (this.posed === a) this.posedUntil = this.m.time.now + this.releasePoseMs(a);
    return a.ch.releaseComboAgility() || a.ch.releaseDiveReach();
  }
  /** cuánto sigue posando tras el golpe: lo que le queda a su secuencia (NXO de frente: contacto + 0,2 s del 7.º + el 8.º), o lo de siempre */
  private releasePoseMs(a: Actor): number {
    return Math.max(RELEASE_POSE_MS, a.ch.comboAgilityReleaseMs() ?? 0);
  }
  resetPoint() {
    this.end();
    this.posed = null;
    this.posedUntil = 0;
    this.glide = null;
  }
}
