/**
 * TEMA: tu remate (SMASH del globo): si puedes rematar (canStartRemate), empezar (startRemate), el salto y la mira (remateRise,
 *       tickRemate, remateTarget, drawRemateAim, drawRemateRing), el golpe (remateHit, remateContactPose, cancelRemateForSmash), la caída
 *       (tickRemateFall, endRemateFall), el rescate (remateRescueStart, stunRescueStart) y el DEFENSIVO en el aire (aerialDefensiveSwing). Movido tal cual desde MatchScene.ts (paso 14).
 * NO HACE: el remate del bot (bot/BotRemateCtl.ts) ni el del rival online (net/NetRemotePowersCtl.ts), el globo (lob, en la escena).
 * ESTADO PROPIO (private): rematePoseAt. Siguen en la escena: remateCine, remateFall, remateRescue, remateWhiffed…
 * ESCRIBE COMPARTIDO: m.remateCine, m.remateFall, m.remateRescue, el jugador y la pelota durante el remate, la cámara, m.shot.
 * LEE: m.lob, m.ball, m.player, m.phase.
 * ETAPA del cuadro: 'dibujo' (tickRemate, tickRemateFall). CICLO: por remate (endRemate).
 * CASOS: usuario ✔ · rival bot — · rival online — (su remate llega por la red).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, DEFENSIVE_AIR_MAX_Z, NET_X, GRAVITY, PLAYER_SPEED, SHOT_SPEED } from '../../../config';
import { type BallState } from '../../../objects/Ball';
import { getPlayer } from '../../../domain/playerStore';
import { VIEW, project } from '../../../view/projection';
import { LOB_SMASH, REMATE } from '../../../logic/LobSmash';
import { RACKET_LOSS } from '../../../logic/PowerImpact';
import { stopMotion } from '../../../logic/PlayerMotion';
import * as defFx from '../../../fx/defensiveFx';
import { REMATE_RESCUE, STUN_RESCUE, PLAYER_RACKET_RESCUE, LAT_C, P_X, clamp, REMATE_PREP, REMATE_FALL_FRAME, REMATE_FALL_S, REMATE_BACK_JUMP_CUT, REMATE_FALL_DRIFT, PLAYER_REMATE_LEVEL } from '../constants';
import { type Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class RemateCtl {
  constructor(private readonly m: MatchScene) {}
  /** (04-12-2026) SUPER SMASH: pose mostrada en la preparación (0 / 1 = cuadros 1 / 2, 2 = despegó) */
  private rematePoseAt = 0;

  // ================================================================ REMATE del globo (cámara lenta + apuntado + aro)
  /**
   * ¿Empieza el REMATE? Globo del rival que cae dentro de la cancha, tú dentro de su círculo, la pelota ya bajando y a
   * la altura de inicio (REMATE.startZ). No con el ESPECIAL / la ULTI armados (esos tienen su propio remate).
   */
  canStartRemate(s: BallState) {
    const st = this.m.lob.state;
    const pl = this.m.player;
    return (
      !(this.m.tutorial && getPlayer().level < PLAYER_REMATE_LEVEL) && // (27-11-2026, usuario) tutorial: tu SMASH del círculo, desde el nivel 5
      // (02-12-2026) guía del círculo (nivel 5 P2/P3, nivel 6): el salto NO empieza antes de la pausa CORRE AL CÍRCULO ni durante ella
      !this.m.tut.remateJumpHeld() &&
      !this.m.ball.power &&
      !this.m.smashArmed &&
      !this.m.inferno.armed &&
      st.active &&
      st.receiver === 'player' &&
      st.inCourt &&
      // (09-12-2026, usuario) corriendo: algo dentro del círculo (no al pisar el borde); quieto: con los pies dentro del círculo dibujado
      this.m.lob.contains(pl.x, pl.y, this.m.autoPlay || this.m.hitsCtl.inputVector().length() > 0.2 ? LOB_SMASH.jumpRadiusK : 1) &&
      !this.m.lobTaken(pl) && // (03-12-2026) 2v2: tu compañero llegó antes al círculo
      !this.m.remateWhiffed &&
      !pl.racket &&
      !pl.ch.pickingUp &&
      s.vz < 0 &&
      s.z <= REMATE.startZ &&
      s.z > REMATE.contactZ &&
      pl.stun <= 0 &&
      !pl.vanished &&
      !this.m.dashRun &&
      !this.m.cineLock
    );
  }

  /**
   * Empieza el REMATE: el personaje salta, el partido va en cámara lenta y un aro se cierra sobre la pelota hasta la
   * altura de contacto. Con el joystick se elige uno de los 4 cuadros del rival (izquierda / derecha × cuadro de saque /
   * fondo). Tocar golpea: justo al cerrarse el aro = SMASH! (más fuerte); si no, va donde apuntaste. Si no tocas, golpea
   * solo al pasarse el aro.
   */
  startRemate() {
    const s = this.m.ball.s;
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    this.m.player.snapVis = undefined;
    // (09-12-2026, usuario: "desde atrás salta demasiado y termina muy arriba") desde el fondo el contacto es MÁS BAJO: el salto (lift hasta la raqueta en
    // la pelota) pierde hasta un 20 % en la línea de fondo, nada en la red. La pelota se golpea un poco más tarde, ya más abajo
    const backK = clamp((NET_X - this.m.player.x) / (NET_X - COURT.left), 0, 1);
    const cut = REMATE_BACK_JUMP_CUT * backK * this.remateContactPose({ x: s.x, y: s.y, z: REMATE.contactZ }).lift;
    const contactZ = Math.max(REMATE.contactZ * 0.6, REMATE.contactZ - cut);
    // tiempo de juego hasta que la pelota baja a la altura de contacto: z + vz·t − g·t²/2 = contactZ
    const dz = Math.max(0, s.z - contactZ);
    const gv = s.g ?? GRAVITY;
    const flight = clamp((s.vz + Math.sqrt(s.vz * s.vz + 2 * gv * dz)) / gv, 0.12, 0.8);
    const T = flight / REMATE.contactAt;
    // en red el rival ve la misma cámara lenta (acción 'remate-start'), sin acercamiento de cámara
    const slow = T / REMATE.realS;
    this.m.setSlowMo(slow);
    // la velocidad de las animaciones es global (todas las escenas): si se sale del partido a mitad, se restaura
    this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.m.setSlowMo(1));
    this.m.remateCine = {
      t: 0,
      T,
      x0: this.m.player.x,
      y0: this.m.player.y,
      contact: {
        x: s.x + s.vx * flight,
        y: s.y + s.vy * flight + 0.5 * (s.ay ?? 0) * flight * flight,
        z: Math.max(22, s.z + s.vz * flight - 0.5 * gv * flight * flight),
      },
      aim: { col: this.m.bot.y > LAT_C ? -1 : 1, row: 'deep' },
      g: this.m.add.graphics().setDepth(0.8),
      ring: this.m.add.graphics().setDepth(4000),
    };
    // (06-12-2026) cz = altura de la pelota en el contacto: el rival sube hasta ella y deja ahí la pelota (netRemoteRemate)
    this.m.net?.sendAction('remate-start', { slow, t: T, cz: Math.round(this.m.remateCine.contact.z) });
    this.remateRescueStart(T);
    this.m.diag?.log('remate-start', { who: 'player', T: Math.round(T * 1000), slow: Math.round(slow * 100) / 100, ball: `${Math.round(this.m.ball.s.x)},${Math.round(this.m.ball.s.y)},${Math.round(this.m.ball.s.z)}` }); // (02-12-2026) LOG: SUPER SMASH (salto del círculo)
    // (04-12-2026, usuario) en el círculo, antes de saltar: cuadro 1 y luego 2 (tickRemate); al despegar, el 3 (remateHold)
    this.endRemateFall();
    this.rematePoseAt = 0;
    if (!this.m.player.ch.rematePose(0)) this.m.player.ch.remateHold(); // sin hoja especial: raqueta arriba, congelada hasta el golpe
    navigator.vibrate?.(30);
  }

  /**
   * (05-12-2026, usuario) REMATE_RESCUE: tu SUPER SMASH empieza con el rival aturdido y sin raqueta (tu ULTI). Su aturdido se acorta para que
   * llegue JUSTO a la raqueta y al DEFENSIVO contra el SMASH! perfecto: llegada = salto (T) + vuelo a su fondo a la velocidad del SMASH!.
   * Rematando cerca de la red el vuelo es corto: sale del aturdido ya y como mucho alcanza a recogerla. Solo contra bots (en red manda su teléfono).
   */
  remateRescueStart(T: number) {
    this.m.remateRescue = null;
    const bt = this.m.bot;
    const r = bt.racket;
    const c = this.m.remateCine?.contact;
    if (this.m.net || !r || !c || bt.stun <= 0 || bt.launched || bt.vanished || this.m.tutorial) return;
    const arrive = T + Math.max(0, bt.x - c.x) / (SHOT_SPEED * REMATE.speed.perfect);
    const fetch = Math.hypot(r.x - bt.x, r.y - bt.y) / Math.max(1, this.m.ai.speed);
    const stun = Math.max(0, arrive - fetch - REMATE_RESCUE.pickS - REMATE_RESCUE.defS);
    this.m.remateRescue = bt;
    if (stun >= bt.stun) return;
    bt.stun = stun;
    // la pose de aturdido termina con él (el reloj del juego va en cámara lenta: time.delayedCall también)
    const end = () => {
      if (this.m.sys.isActive() && bt.stun <= 0 && !bt.launched) bt.ch.endStun();
    };
    if (stun <= 0) end();
    else this.m.time.delayedCall(stun * 1000 + 20, end);
    this.m.diag?.log('remate-rescue', { arrive: Math.round(arrive * 1000), fetch: Math.round(fetch * 1000), stun: Math.round(stun * 1000) });
  }

  /** (05-12-2026, usuario) STUN_RESCUE: empieza el SUPER SMASH del rival y estás aturdido: sales del aturdido justo antes de su golpe (T = su salto). */
  stunRescueStart(T: number, contactX = this.m.bot.x) {
    const pl = this.m.player;
    if (this.m.doubles || this.m.tutorial || pl.launched || pl.vanished) return;
    if (pl.racket) this.m.remateRescue = pl; // la recoge al vuelo (recoverRacket), sin agacharse: también si ya salió del aturdido
    if (pl.stun <= 0) return;
    // (10-12-2026, usuario: "el rival alcanza a responder el SUPER SMASH y nosotros no alcanzamos ni a agarrar la raqueta") SIN RAQUETA (su ULTI): lo
    // mismo que el bot (REMATE_RESCUE), con margen de reacción: sales del aturdido a tiempo para ir por ella, la recoges al vuelo y usas el DEFENSIVO.
    // Antes seguías los 1,5 s del aturdido + la carrera + el clip de agacharte (~0,6 s) y el SMASH ya había pasado.
    let stun = Math.max(0, T - STUN_RESCUE.leadS);
    const r = pl.racket;
    if (r) {
      const arrive = T + Math.max(0, contactX - pl.x) / (SHOT_SPEED * REMATE.speed.perfect);
      const fetch = Math.max(0, Math.hypot(r.x - pl.x, r.y - pl.y) - RACKET_LOSS.pickR) / PLAYER_SPEED;
      stun = Math.max(0, arrive - fetch - PLAYER_RACKET_RESCUE.reactS - PLAYER_RACKET_RESCUE.defS);
    }
    if (stun >= pl.stun) return;
    pl.stun = stun;
    // fin del aturdido: pose, estrellas y niebla (la niebla va en tiempo real y si no seguiría hasta sus 2 s)
    const end = () => {
      if (!this.m.sys.isActive() || pl.stun > 0 || pl.launched) return;
      pl.ch.endStun();
      this.m.playerDizzy = false;
      this.m.stunFog.clear();
      pl.powerStunUntil = Math.min(pl.powerStunUntil ?? 0, this.m.time.now); // su mascota deja de estar sorprendida
    };
    if (stun <= 0) end();
    else this.m.time.delayedCall(stun * 1000 + 20, end);
    this.m.diag?.log('stun-rescue', { T: Math.round(T * 1000), stun: Math.round(stun * 1000), racket: r ? 1 : 0 });
  }

  /**
   * El ESPECIAL corta el REMATE (solo con el rival sin raqueta): fin de la cámara lenta y del aro, baja del salto rápido
   * y vuelve a moverse; este globo ya no vuelve a empezar remate. El golpe lo da el ESPECIAL cuando la pelota llegue.
   */
  cancelRemateForSmash() {
    this.m.diag?.log('remate-cancel', { who: 'player', why: 'special' }); // (02-12-2026) LOG: el ESPECIAL cortó el SUPER SMASH
    this.endRemate();
    this.m.remateWhiffed = true; // no vuelve a saltar con este globo
    this.m.net?.sendAction('remate-end', { grade: 'cancel' }); // el rival sale de su cámara lenta (sin '¡MUY PRONTO!': no es golpe al aire)
    const pl = this.m.player;
    pl.ch.releaseRemate();
    this.m.tweens.killTweensOf(pl);
    this.m.tweens.add({ targets: pl, lift: 0, duration: 160, ease: 'Quad.easeIn' });
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, '¡ESPECIAL!', '#ffd23f', 30);
  }

  remateRise(progress: number, takeoffFrame = 2) {
    const q = clamp((progress - REMATE_PREP) / (REMATE.contactAt - REMATE_PREP), 0, 1);
    const pose = progress < REMATE_PREP / 2 ? 0 : progress < REMATE_PREP ? 1 : q < 0.88 ? takeoffFrame : 3;
    return { q, pose };
  }

  /** Cada fotograma del REMATE: salto, colocarse bajo la pelota, apuntado, aro y golpe automático si se pasa. */
  tickRemate(dt: number) {
    const r = this.m.remateCine;
    if (!r) return;
    if (this.m.tut.remateRingClock(r)) {
      // (paso 6, B2) nivel 5: el aro se cierra con el reloj de la guía
    } else {
      r.t += dt;
    }
    const p = r.t / r.T;
    const pl = this.m.player;
    // (04-12-2026, usuario) SUPER SMASH: en el círculo cuadros 1 y 2 (se agacha); al despegar el 3 y sube hasta que la raqueta del
    // cuadro 5 (el del golpe) quede a la altura de contacto de la pelota. El joystick NO lo mueve (solo apunta): se coloca solo
    // bajo donde va a estar la pelota al golpearla
    const { q, pose } = this.remateRise(p);
    if (pose !== this.rematePoseAt) {
      this.rematePoseAt = pose;
      pl.ch.rematePose(pose);
      if (pose === 2) {
        defFx.superSmashTakeoff(this.m, pl.x, pl.y, pl.ch.depth);
      }
    }
    const c = this.remateContactPose(r.contact);
    pl.lift = c.lift * Math.sin((q * Math.PI) / 2);
    const k = 1 - Math.pow(1 - q, 2);
    pl.x = clamp(r.x0 + (c.x - r.x0) * k, P_X[0], P_X[1]);
    pl.y = clamp(r.y0 + (c.y - r.y0) * k, Y_MIN, Y_MAX);
    const d = this.m.hitsCtl.inputVector();
    // apuntado (se queda con la última dirección): lado con izquierda / derecha, fondo con arriba, saque con abajo
    if (Math.abs(d.x) > 0.3) r.aim.col = d.x < 0 ? -1 : 1;
    if (Math.abs(d.y) > 0.35) r.aim.row = d.y > 0 ? 'short' : 'deep';
    // (26-11-2026, usuario) nivel 5 guiado: con el aro CERRADO se para todo (reloj e instrucción); luego tocas = SMASH
    // (26-11-2026, usuario) desde el 60 % del aro: todo en pausa y el aro se sigue cerrando DESPACIO (2 s, el reloj) hasta cerrarse
    if (this.m.tut.remateRingHold(r, p)) return; // (paso 6, B2) nivel 5: con el aro casi cerrado se para todo (lo lleva la guía)
    this.drawRemateAim(r);
    this.drawRemateRing(r.ring, p);
    if ((r.tapAt !== undefined && p >= 1) || p >= 1 + REMATE.lateMax) this.remateHit();
  }

  /** Centro del cuadro elegido en el campo rival. */
  remateTarget(aim: { col: -1 | 1; row: 'short' | 'deep' }) {
    const sl = (COURT.right - NET_X) * 0.538; // fondo de los cuadros de saque (como computeServeBox)
    const x = aim.row === 'short' ? NET_X + sl / 2 : NET_X + sl + (COURT.right - NET_X - sl) / 2;
    const y = aim.col < 0 ? (COURT.top + LAT_C) / 2 : (LAT_C + COURT.bottom) / 2;
    return { x, y };
  }

  /** Los 4 cuadros del rival (los de saque y los del fondo) con el elegido resaltado y su punto de bote. */
  drawRemateAim(r: NonNullable<MatchScene['remateCine']>) {
    const g = r.g.clear();
    const sl = (COURT.right - NET_X) * 0.538;
    const xs = { short: [NET_X, NET_X + sl], deep: [NET_X + sl, COURT.right] } as const;
    const ys = { [-1]: [COURT.top, LAT_C], [1]: [LAT_C, COURT.bottom] } as Record<-1 | 1, [number, number]>;
    const quad = (row: 'short' | 'deep', col: -1 | 1) => {
      const [x0, x1] = xs[row];
      const [y0, y1] = ys[col];
      return [this.m.P(x0, y0), this.m.P(x0, y1), this.m.P(x1, y1), this.m.P(x1, y0)];
    };
    for (const row of ['short', 'deep'] as const) {
      for (const col of [-1, 1] as const) {
        const on = row === r.aim.row && col === r.aim.col;
        const pts = quad(row, col);
        if (on) g.fillStyle(0xffd23f, 0.35).fillPoints(pts, true);
        g.lineStyle(on ? 4 : 2, on ? 0xffd23f : 0xffffff, on ? 0.95 : 0.4).strokePoints(pts, true);
      }
    }
    // (sin el aro del punto de bote: basta el cuadro resaltado, como en el saque)
  }

  /** Aro que se cierra sobre la pelota (p = 1: cerrado, el momento del SMASH!); pasado, se encoge y se apaga. */
  drawRemateRing(g: Phaser.GameObjects.Graphics, p: number) {
    const s = this.m.ball.s;
    const bp = project(s.x, s.y, s.z);
    const rb = 18 * bp.s;
    const R0 = 130 * bp.s;
    const perfect = Math.abs(p - 1) <= REMATE.perfect;
    const late = p > 1 + REMATE.perfect;
    const rad = p <= 1 ? rb + (R0 - rb) * (1 - p) : rb * Math.max(0, 1 - (p - 1) / REMATE.lateMax);
    g.clear();
    g.lineStyle(Math.max(2, 3 * bp.s), 0xffffff, 0.45).strokeCircle(bp.sx, bp.sy, rb);
    g.lineStyle(Math.max(3, (perfect ? 8 : 5) * bp.s), perfect ? 0xffd23f : late ? 0xff7a85 : 0xffffff, late ? 0.6 : 1).strokeCircle(bp.sx, bp.sy, rad);
    if (perfect) g.fillStyle(0xffd23f, 0.25).fillCircle(bp.sx, bp.sy, rb * 1.4);
  }

  /** Golpe del REMATE (toque o automático): SMASH! si el aro está cerrado, si no al cuadro elegido. */
  remateHit() {
    const r = this.m.remateCine;
    if (!r) return;
    const progress = r.t / r.T;
    const p = r.tapAt ?? progress;
    if (p >= REMATE.whiff && progress < 1) {
      r.tapAt ??= p;
      return;
    }
    const grade: 'perfect' | 'early' | 'late' = Math.abs(p - 1) <= REMATE.perfect ? 'perfect' : p < 1 ? 'early' : 'late';
    const target = this.remateTarget(r.aim);
    this.endRemate();
    // antes del golpe: el rival vuelve a velocidad normal y luego recibe el golpe (con la nota, para el SMASH! / ¡AL AIRE!)
    this.m.net?.sendAction('remate-end', { grade: p < REMATE.whiff ? 'whiff' : grade });
    this.m.diag?.log('remate-hit', { who: 'player', grade: p < REMATE.whiff ? 'whiff' : grade, p: Math.round(p * 100) / 100, ball: `${Math.round(this.m.ball.s.x)},${Math.round(this.m.ball.s.y)},${Math.round(this.m.ball.s.z)}`, to: `${Math.round(target.x)},${Math.round(target.y)}` }); // (02-12-2026) LOG
    if (p < REMATE.whiff) {
      // demasiado pronto: golpe AL AIRE. Hace el gesto pero no le pega; la pelota sigue en juego a velocidad normal y
      // el jugador cae y se recupera un instante (poco margen para responderla)
      this.m.remateWhiffed = true;
      this.m.remateRecover = REMATE.whiffRecover;
      this.m.remateWhiffBlock = true; // no se le pega hasta que bote: hay que ir a buscarla
      // (sin red) la pelota pasa de largo y cae algo más atrás, dentro de la cancha. En red la pelota es del rival
      // (su teléfono la simula): no se toca
      if (!this.m.net) {
        const s = this.m.ball.s;
        const gv = s.g ?? GRAVITY;
        const tg = (s.vz + Math.sqrt(s.vz * s.vz + 2 * gv * Math.max(0, s.z))) / gv;
        if (tg > 0.05) {
          const land = s.x + s.vx * tg;
          const back = Math.max(COURT.left + 15, land - REMATE.whiffBack);
          s.vx += (back - land) / tg;
        }
      }
      this.m.player.ch.swing(true, true, true);
      this.m.tweens.add({ targets: this.m.player, lift: 0, duration: 260, ease: 'Quad.easeIn' });
      const h = this.m.headPos(this.m.player);
      this.m.popText(h.x, h.y - 20, '¡MUY PRONTO!', '#ff9aa3', 32);
      return;
    }
    // fuera del punto exacto: cuanto más lejos del cierre, más suave (hasta un 25 % menos que su velocidad base)
    const miss = Math.max(0, Math.abs(p - 1) - REMATE.perfect);
    const soften = grade === 'perfect' ? 1 : clamp(1 - miss * 0.8, 0.75, 1) * this.m.backcourtSmashK(); // (09-12-2026, usuario) el SMASH normal desde el fondo no sale tan fuerte (hasta un 30 % menos)
    // dónde se ve la pelota al golpear (para el aro que se abre)
    const b0 = project(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z);
    this.m.remateShot = { tx: target.x, ty: target.y, speed: SHOT_SPEED * REMATE.speed[grade] * soften, perfect: grade === 'perfect' };
    const pl = this.m.player;
    const contact = this.remateContactPose(this.m.ball.s);
    Object.assign(pl, contact);
    this.m.tweens.killTweensOf(pl);
    const fall = { t: 0, lift: contact.lift, falling: false };
    this.m.remateFall = fall;
    const beginFall = () => { if (this.m.remateFall === fall) fall.falling = true; };
    // El golpe físico sale en el mismo update que muestra el cuadro 5.
    const played = pl.ch.remateStrike(beginFall) !== undefined;
    this.m.hitsCtl.playerHit(true, played);
    this.m.remateShot = null;
    if (!played) {
      pl.ch.holdFollowThrough(REMATE_FALL_FRAME);
      this.m.time.delayedCall(pl.ch.msToImpact() + 160, beginFall);
    }
    if (grade === 'perfect') {
      const h = this.m.aboveHeadPos(this.m.player);
      this.m.popText(h.x, h.y, 'SUPER SMASH!', '#ffd23f', 44); // (26-11-2026, usuario) nivel 5: un solo texto
      navigator.vibrate?.([30, 30, 80]);
    } else {
      // no acertó el cierre: el aro se abre y se apaga (no hubo SMASH!)
      const open = this.m.add.circle(b0.sx, b0.sy, 26 * b0.s, 0x000000, 0).setStrokeStyle(Math.max(3, 5 * b0.s), p < 1 ? 0xffffff : 0xff7a85, 0.9).setDepth(4000);
      this.m.tweens.add({ targets: open, scale: 2.6, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => open.destroy() });
    }
  }

  /** Termina la cámara lenta y quita el apuntado y el aro (golpe, fin del punto). */
  endRemate() {
    const r = this.m.remateCine;
    if (!r) return;
    this.m.remateCine = null;
    r.g.destroy();
    r.ring.destroy();
    if (r.label?.active) {
      this.m.tweens.killTweensOf(r.label);
      r.label.destroy();
    }
    this.m.setSlowMo(1);
  }

  /** Coloca los pies a partir del centro del cordaje del cuadro 5 y de la pelota proyectada. */
  remateContactPose(ball: Pick<BallState, 'x' | 'y' | 'z'>) {
    const x = clamp(ball.x, P_X[0], P_X[1]);
    const ground = project(x, LAT_C);
    const target = project(ball.x, ball.y, ball.z);
    const racket = this.m.player.ch.smashRacketContact();
    const scale = ground.s * VIEW.CHAR_K * this.m.actorPoseBoost(this.m.player);
    return {
      x,
      y: LAT_C + (target.sx - ground.sx - racket.dx * scale) / (ground.s * VIEW.LAT_K),
      lift: Math.max(0, (ground.sy - target.sy - racket.z * scale) / (ground.s * VIEW.Z_K)),
    };
  }

  /**
   * (04-12-2026, usuario) SUPER SMASH tras el golpe: quieto en el aire hasta el impacto (la raqueta del cuadro 5 en la pelota), luego
   * cae despacio en el cuadro 7 hacia donde apunte el joystick; al tocar el suelo suelta el cuadro 8 y el golpe termina.
   */
  tickRemateFall(dt: number) {
    const f = this.m.remateFall;
    if (!f?.falling) return;
    const pl = this.m.player;
    f.t += dt;
    if (f.rise && f.t < 0) {
      pl.lift = f.lift * Math.sin((1 + f.t / f.rise) * Math.PI / 2);
      return;
    }
    const k = Math.min(1, f.t / REMATE_FALL_S);
    pl.lift = f.lift * (1 - k * k);
    const d = this.m.hitsCtl.inputVector();
    const sp = PLAYER_SPEED * REMATE_FALL_DRIFT;
    pl.x = clamp(pl.x - d.y * sp * dt, P_X[0], P_X[1]);
    pl.y = clamp(pl.y + d.x * sp * dt, Y_MIN, Y_MAX);
    if (k >= 1) {
      this.endRemateFall();
      if (f.onLanded) this.m.time.delayedCall(100, f.onLanded);
    }
  }

  /** Termina la caída del SUPER SMASH: en el suelo, el golpe sigue al cuadro 8 y termina. */
  endRemateFall() {
    if (!this.m.remateFall) return;
    this.m.remateFall = null;
    this.m.player.lift = 0;
    this.m.player.ch.releaseFollowThrough();
  }

  aerialDefensiveSwing(a: Actor, z: number) {
    this.m.tweens.killTweensOf(a);
    a.squat = undefined;
    a.snapVis = undefined;
    a.spin = undefined;
    a.warp = 1;
    a.ch.setSprint(false);
    a.ch.setMoving(false, 0);
    a.ch.setCharging(false);
    const racketHeight = 125; // altura de la raqueta del smash simple en unidades de cancha
    const lift = clamp(z - racketHeight, 18, DEFENSIVE_AIR_MAX_Z - racketHeight);
    const impactMs = a.ch.swing(true, true, false);
    a.ch.holdFollowThrough(REMATE_FALL_FRAME);
    if (a === this.m.player) {
      this.m.shot.dashHit = null;
      if (this.m.dashRun) this.m.net?.sendAction('sprint-end');
      this.m.dashRun = null;
      stopMotion(this.m.motion);
      const rise = impactMs / 1000;
      a.lift = rise ? 0 : lift;
      this.m.remateFall = { t: -rise, lift, falling: true, rise };
    } else {
      const landing: NonNullable<Actor['remateLanding']> = {};
      a.remateLanding = landing;
      this.m.tweens.chain({
        targets: a,
        tweens: [
          { lift, duration: impactMs, ease: 'Sine.easeOut' },
          { lift: 0, duration: REMATE_FALL_S * 1000, ease: 'Quad.easeIn' },
        ],
        onComplete: () => {
          if (a.remateLanding !== landing) return;
          a.remateLanding = undefined;
          a.ch.releaseFollowThrough();
          if (landing.onLanded) this.m.time.delayedCall(100, landing.onLanded);
        },
      });
    }
    return impactMs;
  }
}
