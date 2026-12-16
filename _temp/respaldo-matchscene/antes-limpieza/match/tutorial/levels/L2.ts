/**
 * TEMA: NIVEL 2 del tutorial (guía 'spin'): el saque con la pausa para apuntar (reloj de 1 s), la práctica del DEFENSIVO (pelota congelada
 *       hasta pulsarlo) y la práctica de devoluciones. Movido tal cual desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md,
 *       D.1). Nombres de antes (l2…, level2PauseArmed, guidePracticeStep, practicingReturns…).
 * NO HACE: el guion del cuadro (MatchScene.tickGuide, compartido) ni las lecciones del saque (guideServeLesson, sigue en la escena: la usan
 *          también el nivel 1 y el saque del partido).
 * ESTADO PROPIO (private): l2AimUntil, l2AimPose, l2AimClock. Públicos (la escena los usa por reenvío): level2PauseArmed, l2Freeze, l2Lock,
 *      l2Won, l2DefUsed, l2Running, l2FreezeAt, l2Stage, l2Hold, l2ServeAt, l2AimPause, guidePracticeStep.
 * ESCRIBE COMPARTIDO: la pelota, el bot y el DEFENSIVO por los métodos de la escena (l2Dash, feedPracticeReturn), como antes.
 * LEE: m.guide, m.score, m.server, m.phase, m.ball, m.bot, m.player, m.serveCtl…
 * ETAPA del cuadro: 'tutorial' (tickGuide) y 'pelota' (l2AimStart / l2AimTick en el saque). CICLO: resetMatchTutorial / resetPointTutorial.
 * CASOS: usuario ✔ · rival bot ✔ (guiado) · rival online — (no hay tutorial en red).
 * Lo que el partido le pregunta va por TutorialDirector, que tiene este nivel en `l2`.
 */
import type { MatchScene } from '../../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X, PLAYER_SPEED } from '../../../../config';
import { aimShot } from '../../../../objects/Ball';
import { VIEW, project } from '../../../../view/projection';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { dashSfx, sfx } from '../../../../fx/sfx';
import { LAT_C, P_X, clamp, L2_AIM_PAUSE_MS, L1_CUE_Y, L1_AIM_Y, L2_AIM_AUTO_MS } from '../../constants';
import type { Actor } from '../../types';
import { Y_MIN, Y_MAX } from '../../lane';

export class L2 {
  constructor(private readonly m: MatchScene) {}

  /** (25-11-2026) nivel 2: el tiro del bot botó en tu lado; la pausa del DEFENSIVO sale cuando la pelota se levanta */
  level2PauseArmed = false;

  /** (25-11-2026, usuario) nivel 2: pelota congelada en el aire (posición y velocidad guardadas) hasta que pulses DEFENSIVO */
  l2Freeze: { x: number; y: number; z: number; vx: number; vy: number; vz: number } | null = null;

  /** nivel 2: tu personaje quieto (sin joystick) desde el saque hasta usar el DEFENSIVO */
  l2Lock = false;

  /** nivel 2: ya devolviste con el DEFENSIVO; el bot no se mueve hasta el final del punto (es tuyo) */
  l2Won = false;

  /** nivel 2, P1: ya usaste el DEFENSIVO (la misión salta al ganar el punto) */
  l2DefUsed = false;

  /** nivel 2: ya pulsaste DEFENSIVO; corres hasta la pelota (que sigue quieta) */
  l2Running = false;

  /** cuándo se congeló la pelota del DEFENSIVO (a los L2_DEF_AUTO_MS lo usa solo) */
  l2FreezeAt = 0;

  /** (25-11-2026, usuario) nivel 2, P2: serve = saca el bot; held = su saque quieto en lo alto del bote hasta que le pegas; fly = tu devolución va al bot; fed = el bot te tiró fuerte al otro lado */
  l2Stage: 'serve' | 'held' | 'fly' | 'fed' = 'serve';

  l2Hold: { x: number; y: number; z: number } | null = null;

  l2ServeAt = 0;

  /** (25-11-2026, usuario) nivel 2, P1: con la pelota en lo más alto del saque, pausa (tú y la pelota) para explicar las 6 zonas del cuadro */
  /** on = el reloj (1 s, botones bloqueados); wait = pelota quieta arriba hasta que pulses (10 s y sale solo); done = sigue el saque */
  l2AimPause: 'none' | 'on' | 'wait' | 'done' = 'none';

  private l2AimUntil = 0;

  private l2AimPose: { sp: Phaser.GameObjects.Sprite; key: string; frame: string | number }[] = [];

  private l2AimClock?: Phaser.GameObjects.Graphics;

  /** (25-11-2026, usuario) nivel 2, P1: pausa en lo más alto del saque: tú y la pelota congelados, reloj de 1 s con barra circular */
  l2AimStart(srv: Actor) {
    this.l2AimPause = 'on';
    this.l2AimUntil = this.m.time.now + L2_AIM_PAUSE_MS;
    this.l2AimPose = spritesIn(srv.ch).map((sp) => ({ sp, key: sp.texture.key, frame: sp.frame.name }));
    for (const p of this.l2AimPose) p.sp.anims?.pause();
    this.l2AimClock?.destroy();
    this.l2AimClock = this.m.add.graphics().setScrollFactor(0).setDepth(6075);
  }

  /** cada fotograma de la pausa: la pose no se mueve (si algo la cambió, vuelve), el reloj se llena y, pasado el tiempo, espera tu toque */
  l2AimTick() {
    for (const p of this.l2AimPose) {
      if (!p.sp.active) continue;
      if (p.sp.anims?.isPlaying && !p.sp.anims.isPaused) p.sp.anims.pause();
      if (p.sp.texture.key !== p.key || p.sp.frame.name !== p.frame) p.sp.setTexture(p.key, p.frame);
    }
    const now = this.m.time.now;
    if (this.l2AimPause === 'on') {
      const k = clamp(1 - (this.l2AimUntil - now) / L2_AIM_PAUSE_MS, 0, 1);
      const g = this.l2AimClock;
      if (g) {
        const cx = this.m.scale.width / 2, cy = this.m.scale.height * (this.m.guideServeLesson() === 'direct' ? L1_CUE_Y : L1_AIM_Y) + 120, r = 34; // debajo del texto (cambio 831: P3 más abajo)
        g.clear();
        g.fillStyle(0x0a1638, 0.85).fillCircle(cx, cy, r + 6);
        g.lineStyle(4, 0xffffff, 0.35).strokeCircle(cx, cy, r);
        g.lineStyle(8, 0xffd23f, 1).beginPath().arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k, false).strokePath();
        // manecillas
        const a = -Math.PI / 2 + Math.PI * 2 * k;
        g.lineStyle(4, 0xffffff, 1).lineBetween(cx, cy, cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
        g.lineStyle(4, 0xffffff, 1).lineBetween(cx, cy, cx, cy - (r - 18));
        g.fillStyle(0xffffff, 1).fillCircle(cx, cy, 4);
      }
      if (now >= this.l2AimUntil) {
        this.l2AimPause = 'wait';
        this.l2AimUntil = now + L2_AIM_AUTO_MS;
        this.l2AimClock?.destroy();
        this.l2AimClock = undefined;
        this.m.guideNotice = ''; // el mismo texto, pero ahora con la mano en el botón
      }
    } else if (this.l2AimPause === 'wait' && now >= this.l2AimUntil) {
      // (25-11-2026, usuario) 10 s sin pegarle: el saque directo sale solo
      this.l2AimRelease();
      this.m.beginSwing();
    }
  }

  l2AimRelease() {
    if (this.l2AimPause !== 'on' && this.l2AimPause !== 'wait') return;
    this.l2AimPause = 'done';
    for (const p of this.l2AimPose) if (p.sp.active && p.sp.anims?.isPaused) p.sp.anims.resume();
    this.l2AimPose = [];
    this.l2AimClock?.destroy();
    this.l2AimClock = undefined;
  }

  guidePracticeStep = 0;

  /**
   * (25-11-2026, usuario) NIVEL 2: DEFENSIVO con la pelota QUIETA en el aire: corres (sprint del DASH) hasta ella y, al llegar, le pegas;
   * recién ahí la pelota se devuelve (recordHit la manda lejos del bot: punto tuyo).
   */
  l2Dash(): boolean {
    const f = this.l2Freeze;
    if (!f || this.l2Running) return false;
    this.l2Running = true;
    const pl = this.m.player;
    const tx = clamp(f.x - 22, P_X[0], P_X[1]);
    const ty = clamp(f.y, Y_MIN, Y_MAX);
    const dirX = Math.sign(ty - pl.y) || 1;
    const dist = Math.hypot(tx - pl.x, ty - pl.y);
    this.m.stopCharge();
    stopMotion(this.m.motion);
    pl.ch.setSprint(true, dirX);
    const p = project(pl.x, pl.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this.m, dashSfx(this.m.smashEl));
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    this.m.tweens.add({
      targets: pl,
      x: tx,
      y: ty,
      duration: clamp((dist / (PLAYER_SPEED * 3)) * 1000, 250, 700),
      ease: 'Quad.easeOut',
      onComplete: () => {
        pl.ch.setSprint(false, dirX, true);
        if (!this.l2Freeze || this.m.phase !== 'rally') return;
        // la pelota retoma su vuelo justo en el golpe (el DEFENSIVO cuenta: dashHit)
        const s = this.m.ball.s;
        Object.assign(s, f);
        this.l2Freeze = null;
        this.l2Lock = false;
        this.m.bot.ch.releaseFollowThrough();
        pl.ch.facing = ty < pl.y ? -1 : 1;
        this.m.shot.dashHit = { t: 0, elapsed: 0, x: tx, y: ty, sprint: true };
        this.m.playerHit(true);
        this.m.shot.dashHit = null;
      },
    });
    return true;
  }

  /** ¿La habilidad está desbloqueada para tu nivel? (domain/unlocks.ts; en modo desarrollo el perfil es nivel 20) */
  /** (29-11-2026, usuario) nivel 2, P1: DEFENSIVO bloqueado (gris) hasta la pausa de su instrucción (l2Freeze) */
  l2DefLocked() {
    return this.m.guide === 'spin' && this.m.score.played === 0 && !this.l2Freeze;
  }

  /** (25-11-2026, usuario) puntos guiados del partido (sí suman al marcador; GANA 4 PUNTOS sale al terminar): nivel 1 = 3 (joystick, saque tocando, saque directo); nivel 2 = 3 (saque directo, DEFENSIVO, saque con efecto) */
  guidePracticeCount() {
    return this.m.guide === 'first' ? 3 : this.m.guide === 'spin' ? 3 : this.m.guide === 'l3' ? 4 : this.m.guide === 'l4' ? 3 : this.m.guide === 'l5' ? 4 : this.m.guide === 'l6' ? 3 : this.m.guide === 'l7' ? 3 : this.m.guide === 'l8' ? 2 : this.m.guide === 'l9' ? 2 : 0;
  }

  practicingReturns() {
    // (24-11-2026, usuario) NIVEL 2: solo el DEFENSIVO, en el primer punto (antes saque con efecto y carga, que pasan al 15 y al 12)
    // (25-11-2026, usuario) ahora en el 2.º punto (el 1.º es el saque directo)
    return this.m.guide === 'spin' && this.m.score.played === 0 && this.guidePracticeStep < 2;
  }

  practiceChargeLimit() {
    if (this.m.guide === 'spin') return 0; // (24-11-2026) nivel 2: solo DEFENSIVO
    if (!this.practicingReturns()) return 0;
    if (this.m.score.played === 2) return 1;
    return this.guidePracticeStep === 1 ? 0.5 : 0;
  }

  /** `atBall`: el bot ya llegó a tu pelota (steerBotToBall): la devuelve desde donde está, sin sacarla de su raqueta */
  feedPracticeReturn(atBall = false) {
    this.m.state.setServing(false, 'L2.feedPracticeReturn');
    this.m.serveCtl.startRally();
    this.m.state.setBounces(0, 'L2.feedPracticeReturn');
    const p = this.m.player;
    const s = this.m.ball.s;
    const defensive = !this.practiceChargeLimit();
    if (this.m.guide === 'spin' && this.l2Freeze) return; // ya hay un tiro esperando el DEFENSIVO
    if (this.m.guide === 'spin') this.l2Stage = 'fed';
    // (25-11-2026, usuario) DEFENSIVO: golpe FUERTE y plano a la esquina contraria a la tuya (bota cerca de la línea lateral)
    const x = defensive ? COURT.left + 120 : clamp(p.x + 55, COURT.left + 18, NET_X - 55);
    // (nivel 2: siempre a tu IZQUIERDA, la mitad de arriba de la pantalla)
    // (25-11-2026, usuario) nivel 2: al lado CONTRARIO al tuyo
    const y = defensive ? (p.y < LAT_C ? COURT.bottom - 25 : COURT.top + 25) : clamp(p.y, COURT.top + 6, COURT.bottom - 6);
    if (!atBall) {
      s.x = Math.max(NET_X + 90, this.m.bot.x - 15);
      s.y = this.m.bot.y;
      s.z = 45;
    } else s.z = Math.max(s.z, 30);
    this.m.bot.ch.swing(defensive);
    this.m.hitFx(s.x, s.y, s.z, false); // (cambio 825) su golpe-impacto
    if (defensive) aimShot(s, x, y, 720, 14, 1.2);
    else aimShot(s, x, y, 380, 30);
    if (!defensive) s.damp = 0.3;
    this.m.ball.setKind('normal');
    this.m.ball.setMaxCharge(false);
    this.m.lastHitter = 'bot';
    this.m.shotsThisPoint = Math.max(2, this.m.shotsThisPoint);
    // (25-11-2026, usuario) nivel 2: la pausa del entrenador sale cuando la pelota BOTA en tu lado (handleBounce), no al tirarla
  }

}
