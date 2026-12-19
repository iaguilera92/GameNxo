/**
 * TEMA: la conexión del partido en red: el arranque (netSetup: avisos de la red, intro, abandono antes de empezar, LOG), cuándo
 * se envía (netGate, netFlushHit, netSendState), la espera y la reanudación (netHold, netHoldEnd, netResume), la señal débil y el
 * ping (netSignalWeak, netSignalTick, makeWeakSignalIcon, netPingTick, netOnPong), los tiempos del golpe remoto (netHitDelay,
 * netRemoteTiming, netAdvanceBall, netEarlyStart) y el punto que decide el otro teléfono (netApplyPoint). Movido tal cual.
 * NO HACE: mover al rival remoto ni aplicar su golpe (NetRivalCtl.ts), sus poderes y cinemáticas (NetRemotePowersCtl.ts), el 2v2 en red
 * (Net2Ctl.ts), el LOG de diagnóstico (NetDiag.ts), el protocolo (net/protocol.ts: un paso de refactor no lo toca).
 * ESTADO PROPIO (private): netStateAt, netPrev, netHoldUi, hitSentAt. Siguen en la escena: net, netLastMsgAt, netWeak, netRtt, netPingAt…
 * ESCRIBE COMPARTIDO: m.state (fase), m.paused, m.netLastMsgAt, m.netWeak, m.diag; los mensajes a la red.
 * LEE: m.net, m.ball, m.player, m.bot, m.score.
 * (16-12-2026) netSendState va a 30 Hz cerca de la pelota / cargando / tras golpear (solo 1v1) y pasa el RTT al retraso adaptativo.
 * ETAPA del cuadro: siempre y enviar (netFlushHit, netSendState), relojes (netPingTick, netSignalTick). CICLO: todo el partido.
 * CASOS: usuario — · rival bot — · rival online ✔ (1v1 y 2v2).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { setErrorSink } from '../../../debug/errorGuard';
import { clearMatchStage, markMatchStage } from '../../../debug/crashWatch';
import { stepBall } from '../../../objects/Ball';
import { getProfile } from '../../../logic/Profile';
import { project } from '../../../view/projection';
import { footerColor } from '../../../view/CourtView';
import { playMatchIntro } from '../../../fx/matchIntro';
import { NET_PROTO, type ActionMsg, type HitMsg, type PointMsg, type ScoreMsg } from '../../../net/protocol';
import { MatchDiag, netLogOn } from '../../../net/matchDiag';
import { TIMING } from '../../../logic/PerfectTiming';
import { playStreakFx, playTimingFx } from '../../../fx/timingFx';
import { clamp, OVERHEAD_Z, NET_START_WAIT_MS } from '../constants';
import { type Who } from '../types';

/** (16-12-2026) envío denso: distancia pelota–jugador (unidades de cancha) y tiempo tras el golpe propio (ms) */
const NET_DENSE_BALL_DIST = 300;
const NET_DENSE_AFTER_HIT_MS = 300;

export class NetLinkCtl {
  constructor(private readonly m: MatchScene) {}
  private netStateAt = 0;
  private netPrev = { x: 0, y: 0 };
  /** (16-12-2026) hora (time.now) del último golpe propio enviado: los estados siguientes van a 30 Hz un momento */
  private hitSentAt = -1e9;

  /** aviso RECONECTANDO… en pantalla (partido en pausa) */
  private netHoldUi: Phaser.GameObjects.Container | null = null;
  /**
   * (19-12-2026, log 2v2 con 4: en las ventanas SIN EL FOCO la pelota iba al ~65 % de su velocidad, el que golpeaba lo hacía ~0,6 s tarde y
   * el anfitrión ya había dado el punto: "terminó el punto antes de golpear", "no respondían teniendo alcance", saltos) Phaser, sin el foco,
   * corta cada cuadro a 16,7 ms (TimeStep.smoothDelta); a ~38 fps el juego corre a 38 × 16,7 = 63 % del reloj real. En red el reloj del
   * juego tiene que ser el real en todos los teléfonos: el bucle queda siempre "con foco" mientras dura el partido.
   */
  private netKeepClock() {
    const loop = this.m.game.loop as { inFocus: boolean };
    const keep = () => { loop.inFocus = true; };
    keep();
    this.m.game.events.on(Phaser.Core.Events.BLUR, keep); // corre después del de Phaser (Game.onBlur se registró al arrancar)
    this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.m.game.events.off(Phaser.Core.Events.BLUR, keep));
  }

  /** Conecta la sesión: callbacks del rival y empieza la presentación cuando los dos están listos. */
  netSetup() {
    const net = this.m.net!;
    if (!this.m.net2) this.m.botName = net.opponent.name;
    let introStarted = false;
    let aborted = false;
    // si el partido se cierra antes de la salida, la pantalla VS de encima se va con él
    this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.m.releaseCover(0));
    const intro = () => {
      if (introStarted || aborted || !this.m.scene.isActive()) return;
      introStarted = true;
      this.netHoldEnd(); // (18-12-2026) 2v2: quita el ESPERANDO JUGADOR
      this.m.releaseCover(); // la pantalla VS se queda hasta AQUÍ: los dos listos, empieza la presentación
      // (18-12-2026, usuario) 2v2: se empezó sin este teléfono (cargó tarde): entra directo al punto en curso, sin la presentación
      const late = net.takeLateScore();
      if (late) {
        this.m.diag?.log('late-join', { score: `${late.points.host}-${late.points.guest} / ${late.games.host}-${late.games.guest}` });
        this.netResume(late, true);
        return;
      }
      this.m.entranceWalk(); // entrada: los dos llegan caminando a su sitio mientras la cámara se acerca
      playMatchIntro(this.m, footerColor(this.m.ambienteKey), () => {
        this.m.pointsCtl.startPoint();
        this.m.view.launchBird();
      }, { frame: this.m.ambienteFrame });
    };
    /** El partido no llegó a empezar (abandono, desconexión o sin salida a tiempo): aviso y vuelta al menú, sin resultado. */
    const abortPreStart = (msg: string) => {
      if (introStarted || aborted) return;
      aborted = true;
      this.m.releaseCover(); // se ve el aviso del partido (y luego el menú)
      this.m.state.setPhase('over', 'netSetup');
      this.m.banner(msg, '#ffd23f', 50, 1400);
      this.m.time.delayedCall(1800, () => this.m.scene.start('Menu'));
    };
    this.netKeepClock();
    // LOG de diagnóstico al servidor (logs/matches): eventos, golpes / avisos y anomalías de sprites
    this.m.diag = netLogOn() ? new MatchDiag((e) => net.sendLog(e)) : null;
    this.m.netDiag.diagReset();
    if (this.m.diag) {
      const d = this.m.diag;
      if (this.m.net2) {
        const resetFrame = () => { this.m.diag2.lastFrame = 0; };
        resetFrame();
        this.m.diag2.frameContext = '';
        this.m.diag2.resumeUntil = 0;
        document.addEventListener('visibilitychange', resetFrame);
        this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener('visibilitychange', resetFrame));
      }
      net.trace = (dir, type, kind, extra) => d.log(dir, { type, kind, phase: this.m.phase, ...extra });
      const logFocus = (on: boolean) => () => d.log('focus', { on, fps: Math.round(this.m.game.loop.actualFps) });
      const blur = logFocus(false);
      const focus = logFocus(true);
      this.m.game.events.on(Phaser.Core.Events.BLUR, blur);
      this.m.game.events.on(Phaser.Core.Events.FOCUS, focus);
      this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.m.game.events.off(Phaser.Core.Events.BLUR, blur);
        this.m.game.events.off(Phaser.Core.Events.FOCUS, focus);
      });
      d.log('session', { role: net.role, mode: net.mode, proto: NET_PROTO, seat: net.seat, hs: net.hostSeat, ...(net.mode === '2v2' ? { order: net.serveOrder.join('') } : {}), room: net.roomId, me: getProfile().name, skin: getProfile().skin, rival: net.opponent.name, rivalSkin: net.opponent.skin, ua: navigator.userAgent.slice(0, 80) });
      // errores del juego al log del partido (se envían enseguida: puede que el teléfono no dure mucho más)
      setErrorSink((e) => {
        d.log('error', { msg: e.msg, where: e.where, stack: e.stack, n: e.n, phase: this.m.phase });
        d.flush();
      });
      this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => setErrorSink(null));
    }
    // debug/crashWatch: la carga terminó; si la app muere desde aquí, se reporta como "partido". Al salir se borra
    markMatchStage('partido');
    this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, clearMatchStage);
    net.attach({
      onStart: intro,
      onState: (st) => {
        if (this.m.net2) return this.m.net2Ctl.net2OnState(st);
        this.m.netLastMsgAt = performance.now();
        const nowIn = performance.now();
        // estado de un punto ANTERIOR (el rival aún no termina el suyo y sigue corriendo por la cancha): ya lo colocamos en
        // su saque, así que se descarta (antes saltaba atrás y se lo veía volver corriendo). Ventana de seguridad: 2,5 s.
        // (también durante la entrada caminando: el rival camina aquí, de forma local)
        if (this.m.entering || (!this.m.netPtOff && st.pt !== undefined && this.m.netPlaced && st.pt < this.m.netPt && nowIn - this.m.netPlacedAt < 2500)) {
          this.m.netDiag.setDiagStateAt(nowIn);
          return;
        }
        this.m.netRemote = st;
        if (this.m.flu.lastIn) this.m.flu.gapMax = Math.max(this.m.flu.gapMax, nowIn - this.m.flu.lastIn);
        this.m.flu.lastIn = nowIn;
        this.m.flu.inN++;
        this.m.netDiag.setDiagStateAt(nowIn);
        this.m.netInterp.push(st.t, performance.now(), st);
      },
      onHit: (h) => {
        this.m.netLastMsgAt = performance.now();
        this.m.remoteComboUntil = 0;
        this.m.netBallHoldUntil = 0; // su DEFENSIVO ya golpeó: la pelota sigue
        if (this.m.net2) this.m.net2Ctl.net2ApplyHit(h, performance.now());
        else this.m.netRival.netApplyHit(h, performance.now());
        this.m.remoteComboCtl.clearRemoteComboPause();
      },
      onAction: (a) => {
        this.m.netLastMsgAt = performance.now();
        this.m.netRival.netApplyAction(a);
      },
      onPoint: (pm, forMe) => {
        this.m.netLastMsgAt = performance.now();
        this.netApplyPoint(pm, forMe);
      },
      onScore: () => undefined, // el marcador local ya aplica los mismos puntos; el oficial valida el final
      onOver: (_o, iWon) => {
        if (!introStarted) return abortPreStart('PARTIDO CANCELADO');
        // fin oficial del servidor: si aquí no terminó (mensaje perdido), se termina con su resultado
        if (this.m.phase !== 'over') this.m.time.delayedCall(2600, () => this.m.phase !== 'over' && this.m.pointsCtl.endMatch(iWon));
      },
      onOpponentLeft: (o) => {
        this.netHoldEnd();
        if (!introStarted) return abortPreStart('EL RIVAL ABANDONÓ');
        if (this.m.phase === 'over') return;
        if (this.m.net2 && this.m.net?.teamB) {
          // (19-12-2026) 2v2, equipo B: se fue todo el equipo A (sin anfitrión no hay partido): gana mi equipo
          this.m.banner('LOS RIVALES SE FUERON', '#ffd23f', 52, 1200);
          this.m.time.delayedCall(1500, () => this.m.phase !== 'over' && this.m.pointsCtl.endMatch(true, false, true));
          return;
        }
        if (this.m.net2) {
          // 2v2: se fue el ANFITRIÓN (él simula a los bots): el partido no puede seguir
          this.m.banner('EL ANFITRIÓN SE FUE', '#ffd23f', 52, 1200);
          this.m.time.delayedCall(1500, () => this.m.phase !== 'over' && this.m.pointsCtl.endMatch(false, true));
          return;
        }
        this.m.banner(o.reason === 'abandon' ? 'EL RIVAL SE RINDIÓ' : 'RIVAL DESCONECTADO', '#ffd23f', 52, 1200);
        this.m.time.delayedCall(1500, () => this.m.phase !== 'over' && this.m.pointsCtl.endMatch(true, false, true));
      },
      // RECONEXIÓN: pausa con aviso mientras uno de los dos vuelve; al volver se rejuega el punto en curso
      onReconnecting: () => this.netHold('RECONECTANDO…'),
      // antes de la salida (aún en la entrada) solo se quita el aviso: no hay punto que repetir
      onReconnected: (sc) => (introStarted ? this.netResume(sc) : this.netHoldEnd()),
      onOpponentAway: () => this.netHold(this.m.net2 ? 'ANFITRIÓN RECONECTANDO…' : 'RIVAL RECONECTANDO…'),
      onMateAway: (gone, late, k) => this.m.net2Ctl.net2MateAway(gone, late, k), // (19-12-2026) k = de quién (compañero o rival humano)
      // (18-12-2026, usuario) 2v2: el otro humano no carga: se ve quién falta (el servidor empieza sin él a los pocos segundos)
      onMateWait: (mw) => {
        if (introStarted || aborted) return;
        this.m.releaseCover();
        this.netHold('ESPERANDO JUGADOR', `${mw.names.join(', ')} ${mw.names.length > 1 ? 'tienen' : 'tiene'} problemas para conectarse`);
      },
      onMateBack: (sc, k) => this.m.net2Ctl.net2MateBack(sc, k),
      onPromoted: (sc) => this.m.net2Ctl.net2Promoted(sc),
      onOpponentBack: (sc) => (introStarted ? this.netResume(sc) : this.netHoldEnd()),
      onDisconnect: () => {
        this.netHoldEnd();
        if (!introStarted) return abortPreStart('SIN CONEXIÓN');
        if (this.m.phase === 'over') return;
        this.m.banner('SIN CONEXIÓN', '#ff7a85', 56, 1200);
        this.m.time.delayedCall(1500, () => this.m.phase !== 'over' && this.m.pointsCtl.endMatch(false));
      },
    });
    // tiempo máximo de espera de la salida (el servidor la da al estar los dos o a los 12 s)
    this.m.time.delayedCall(NET_START_WAIT_MS, () => {
      if (introStarted || aborted) return;
      net.leave();
      abortPreStart('NO SE PUDO INICIAR');
    });
    // fin de la escena = fin de la sesión de red (quita todas las escuchas)
    this.m.events.once('shutdown', () => {
      this.m.diag?.log('end', { phase: this.m.phase });
      this.m.diag?.flush();
      net.trace = null;
      net.dispose();
    });
  }

  netGate(kind: PointMsg['kind'], w?: Who, reason = '', color = ''): boolean {
    if (!this.m.net || this.m.netApplying) return false;
    // 2v2 online: el HOST es el juez único de todos los puntos (simula a los bots); el invitado solo los recibe
    if (this.m.net2) {
      if (!this.m.net2host) return true;
      this.m.net.sendPoint(kind, w === 'player', reason, color, [this.m.score.games[0], this.m.score.games[1]]);
      return false;
    }
    const authority = this.m.netForceAuthority || this.m.lastHitter === 'bot';
    if (!authority) return true;
    this.m.net.sendPoint(kind, w === 'player', reason, color, [this.m.score.games[0], this.m.score.games[1]]);
    return false;
  }

  /** Envía el golpe / saque propio con la pelota ya calculada. */
  netFlushHit() {
    if (!this.m.net || !this.m.shot.netHitPending) return;
    this.m.wdTouch();
    this.m.shot.setNetHitPending(false);
    this.hitSentAt = this.m.time.now;
    const s = this.m.ball.s;
    // datos reales que guardó el golpe (playerHit / executeServe / playerLunge / playerImpact); sin ellos, los de siempre
    const i = this.m.shot.netHit;
    this.m.shot.setNetHit({});
    const hA = this.m.shot.netHitA;
    this.m.shot.setNetHitA(0);
    if (this.m.net2host) this.m.net2HostHitAt = performance.now();
    const hActor = hA === 3 ? (this.m.ally ?? this.m.player) : hA > 0 ? (this.m.rivalActors[hA - 1] ?? this.m.player) : this.m.player; // (19-12-2026) 3 = mi compañero bot
    this.m.net.sendHit({
      ...(hA > 0 ? { a: hA } : {}),
      // 2v2: el poder de la bola de un ESPECIAL / ULTI viaja con el golpe (el otro teléfono no sabe el de los bots ni el del compañero)
      ...(this.m.net2 && this.m.ball.power ? { el: this.m.shot.infernoFlight ? this.m.shot.infernoEl : this.m.smashFlightEl } : {}),
      t: performance.now(), // hora del golpe en su reloj real (el mismo de game:state): el rival mide cuánto tardó
      kind: this.m.serving ? 'serve' : 'hit',
      ball: { x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz, damp: s.damp, fric: s.fric, ay: s.ay, g: s.g, ...(s.back ? { back: s.back } : {}) },
      x: hActor.x,
      y: hActor.y,
      shotKind: this.m.ball.shotKind,
      power: this.m.ball.power,
      inferno: this.m.shot.infernoFlight,
      charged: i.charged ?? false,
      overhead: i.overhead ?? s.z > OVERHEAD_Z,
      volley: i.volley ?? false,
      ...(i.serveSpin ? { serveSpin: true } : {}),
      ...(i.serveExact ? { serveExact: true } : {}),
      ...(i.special !== undefined ? { special: i.special } : {}),
      ...(i.shock ? { shock: true } : {}),
      ...(i.combo ? { combo: true } : {}),
      ...(i.combo && i.comboPush ? { comboPush: i.comboPush } : {}), // empuje del COMBO en red
      ...(this.m.ball.comboSpinActive ? { spinCombo: true } : {}),
      ...(i.lunge ? { lunge: i.lunge } : {}),
      ...(i.impact ? { impact: true } : {}),
      ...(i.defensive ? { defensive: true } : {}),
      ...(this.m.hitsCtl.rallyForcedShot ? { rallyFault: this.m.hitsCtl.rallyForcedShot } : {}),
    });
  }

  /**
   * (16-12-2026) ¿Envío denso (30 Hz)? Solo en 1v1 y cuando importa ver bien al jugador: cargando el golpe, justo después de
   * golpear, o con la pelota en juego cerca. En 2v2 el host ya manda 3 actores (~60/s): seguiría a 20 Hz para no pasar del
   * límite del servidor (guard.ts, state 70/s).
   */
  private netDense(now: number): boolean {
    // (18-12-2026, log 2v2 "poca fluidez") también en el 2v2: antes solo 1v1 y ahí llegaban 4-15 estados por segundo (server: LIMITS.state subió)
    if (this.m.charging || now - this.hitSentAt < NET_DENSE_AFTER_HIT_MS) return true;
    const ph = this.m.phase;
    if (ph !== 'rally' && ph !== 'toss') return false;
    const b = this.m.ball.s;
    const pl = this.m.player;
    return Math.hypot(b.x - pl.x, b.y - pl.y) < NET_DENSE_BALL_DIST;
  }

  /** Estado propio para el rival: 20 Hz; 30 Hz si importa (netDense); quieto, un latido cada 250 ms. */
  netSendState() {
    if (!this.m.net) return;
    const now = this.m.time.now;
    const pl = this.m.player;
    const l = this.m.netLastState;
    // arranca a moverse estando quieto: se envía YA (sin esperar los 50 ms), así el rival no lo ve arrancar tarde
    const starts = !!l && !l.moving && Math.hypot(pl.x - this.netPrev.x, pl.y - this.netPrev.y) > 0.6;
    if (now - this.netStateAt < (starts ? 16 : this.netDense(now) ? 33 : 50)) return;
    const dx = pl.y - this.netPrev.y; // en pantalla, derecha = +y de la cancha
    const moving = Math.hypot(pl.x - this.netPrev.x, dx) > 0.6;
    const dirX = Math.abs(dx) > 0.3 ? Math.sign(dx) : 0;
    const st = { x: pl.x, y: pl.y, moving, dirX, facing: pl.ch.facing, charging: this.m.charging, stunned: pl.stun > 0, pt: this.m.netPt };
    // quieto y sin cambios: solo un latido cada 250 ms (en vez de 20 mensajes por segundo). Un punto nuevo se envía al tiro.
    const same = !!l && l.x === st.x && l.y === st.y && l.moving === st.moving && l.dirX === st.dirX && l.facing === st.facing && l.charging === st.charging && l.stunned === st.stunned && l.pt === st.pt;
    // recién detenido: el estado de "quieto" se repite a los 100 ms (va sin garantía de entrega; si se pierde, el rival
    // se quedaba corriendo en el sitio hasta el latido siguiente)
    if (same && now - this.netStateAt < (this.m.netStopRepeat ? 100 : 250)) return;
    this.m.netStopRepeat = !!l && l.moving && !st.moving;
    this.netStateAt = now;
    this.netPrev = { x: pl.x, y: pl.y };
    this.m.netLastState = st;
    this.m.net.sendState({ t: performance.now(), ...st }); // reloj real: el del juego se frena en cámara lenta / pausa
    this.m.flu.outN++;
  }

  /**
   * RECONEXIÓN: el partido se congela (física, relojes y controles) con un aviso en el centro mientras este teléfono
   * o el rival vuelve a conectarse. Lo termina netResume (volvió) o el fin del partido.
   */
  netHold(text: string, subText = 'El partido sigue al volver la conexión') {
    if (this.m.phase === 'over') return;
    this.m.chargeCtl.stopCharge();
    this.m.joy.release();
    this.m.joy.enabled = false;
    this.m.paused = true;
    this.m.time.paused = true;
    if (this.m.netWeak) {
      this.m.netWeak.destroy();
      this.m.netWeak = null;
    }
    this.netHoldUi?.destroy();
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const c = this.m.add.container(W / 2, H * 0.42).setScrollFactor(0).setDepth(7900);
    const g = this.m.add.graphics();
    g.fillStyle(0x02060f, 0.82).fillRoundedRect(-230, -70, 460, 140, 22);
    g.lineStyle(3, 0xffc42e, 0.9).strokeRoundedRect(-230, -70, 460, 140, 22);
    const title = this.m.add.text(0, -18, text, { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '34px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5);
    const sub = this.m.add.text(0, 30, subText, { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '18px', color: '#cfe0ff', align: 'center', wordWrap: { width: 420 } }).setOrigin(0.5);
    c.add([g, title, sub]);
    c.setScale(0.8).setAlpha(0);
    this.m.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.m.tweens.add({ targets: title, alpha: { from: 1, to: 0.45 }, duration: 600, yoyo: true, repeat: -1 });
    this.netHoldUi = c;
  }

  /** Quita el aviso y descongela (sin tocar el punto). */
  netHoldEnd() {
    if (this.netHoldUi) {
      const c = this.netHoldUi;
      this.netHoldUi = null;
      this.m.tweens.killTweensOf(c);
      c.list.forEach((o) => this.m.tweens.killTweensOf(o));
      c.destroy();
    }
    if (this.m.paused && !this.m.dialog.length) {
      this.m.paused = false;
      this.m.time.paused = false;
      this.m.joy.enabled = true;
    }
  }

  /**
   * Volvió la conexión (de este teléfono o del rival): marcador OFICIAL del servidor y se REJUEGA el punto en curso
   * desde el saque (los dos teléfonos hacen lo mismo, así quedan iguales aunque se perdiera algún mensaje).
   */
  netResume(sc: ScoreMsg, quiet = false) {
    this.netHoldEnd();
    if (this.m.phase === 'over' || !this.m.net) return;
    const host = this.m.net.role === 'host' || this.m.net2; // 2v2: el marcador oficial es del equipo humano (host)
    this.m.score.points = host ? [sc.points.host, sc.points.guest] : [sc.points.guest, sc.points.host];
    this.m.score.games = host ? [sc.games.host, sc.games.guest] : [sc.games.guest, sc.games.host];
    this.m.updateHud();
    this.m.netInterp.clear();
    for (const r of this.m.net2Rem) r.interp.clear();
    this.m.netPtOff = true; // el marcador oficial puede no cuadrar con los puntos jugados de cada teléfono: sin filtro por punto
    this.m.netLastMsgAt = performance.now();
    this.m.netPendingToss = null;
    this.m.state.setFaults(0, 'netResume');
    this.m.duelCtl.duelAbort('resume'); // un duelo a medias tampoco
    this.m.legendCtl.legendCancel(); // la ULTI LEGENDARIA a medias tampoco
    if (this.m.cine.active) this.m.cine.cancel(); // una cinemática a medias no sigue en el punto repetido
    if (!quiet) this.m.sideNotice('Se repite el punto', 0xff9a1f, 1300);
    this.m.state.setPhase('pointover', 'netResume');
    this.m.pointsCtl.startPoint();
  }

  /** ¿Señal débil? Más de 1 s sin ningún mensaje del rival (su estado llega al menos cada 250 ms aunque esté quieto). */
  netSignalWeak() {
    if (this.m.phase === 'over' || this.m.phase === 'intro' || this.m.netRemotePowers.netRemoteCine || this.m.cineLock || this.m.paused) return false;
    return performance.now() - this.m.netLastMsgAt > 1000;
  }

  /** Muestra / quita el icono de señal débil sobre el rival y lo deja quieto (sin correr en el sitio). */
  netSignalTick() {
    const weak = this.netSignalWeak();
    if (weak) {
      this.m.bot.ch.setMoving(false, 0);
      this.m.bot.ch.setCharging(false);
      if (!this.m.netWeak) this.m.netWeak = this.makeWeakSignalIcon();
      const h = this.m.headPos(this.m.bot);
      this.m.netWeak.setPosition(h.x, h.y - 46);
    } else if (this.m.netWeak) {
      const w = this.m.netWeak;
      this.m.netWeak = null;
      this.m.tweens.killTweensOf(w);
      this.m.tweens.add({ targets: w, alpha: 0, scale: 0.6, duration: 180, onComplete: () => w.destroy() });
    }
  }

  /** Icono de señal débil: 4 barras (solo la primera encendida, en rojo) y "SEÑAL DÉBIL", latiendo. */
  makeWeakSignalIcon() {
    const c = this.m.add.container(0, 0).setDepth(4500);
    const g = this.m.add.graphics();
    g.fillStyle(0x0a1638, 0.85).fillRoundedRect(-62, -24, 124, 46, 12);
    g.lineStyle(2, 0xff5a6a, 0.9).strokeRoundedRect(-62, -24, 124, 46, 12);
    for (let i = 0; i < 4; i++) {
      const h = 6 + i * 5;
      g.fillStyle(i === 0 ? 0xff5a6a : 0x4a5674, 1).fillRect(-50 + i * 8, 6 - h, 5, h);
    }
    const txt = this.m.add.text(14, -1, ['SEÑAL', 'DÉBIL'], { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '14px', color: '#ffb3ba', align: 'center', lineSpacing: -4 }).setOrigin(0.5);
    c.add([g, txt]);
    c.setScale(0.6).setAlpha(0);
    this.m.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 200, ease: 'Back.easeOut' });
    this.m.tweens.add({ targets: c, alpha: { from: 1, to: 0.55 }, duration: 500, yoyo: true, repeat: -1, delay: 220 });
    return c;
  }

  /** Cada ~2 s: 'ping' con la hora local; el rival responde 'pong' con la misma hora y aquí sale la ida y vuelta. */
  netPingTick() {
    const now = performance.now();
    if (now - this.m.netPingAt < 2000) return;
    this.m.netPingAt = now;
    // hora acotada a 0..99 999 ms: el servidor recorta los números de los avisos a ±100 000 (con performance.now()
    // entero llegaba recortada y la ida y vuelta salía absurda: rtt = 0 en el log)
    this.m.net?.sendAction('ping', { t: now % 100_000 });
  }

  netOnPong(t: number) {
    let rtt = (performance.now() % 100_000) - t;
    if (rtt < 0) rtt += 100_000; // dio la vuelta al tope entre el ping y el pong
    if (!Number.isFinite(rtt) || rtt < 0 || rtt > 3000) return;
    this.m.netRtt = this.m.netRtt ? this.m.netRtt + (rtt - this.m.netRtt) * 0.3 : rtt;
    // (16-12-2026) el retraso adaptativo del rival (net/interp.ts) usa también el RTT
    this.m.netInterp.setRtt(this.m.netRtt);
    for (const r of this.m.net2Rem) r.interp.setRtt(this.m.netRtt);
  }

  /**
   * Cuánto tardó en llegar este golpe (s): lo que tardó por encima del mensaje más rápido (hora del golpe en su reloj
   * frente al desfase mínimo de sus estados) + el mínimo de la red (media ida y vuelta). Acotado a 0..0,25 s.
   */
  netHitDelay(h: HitMsg, recvAt: number): number {
    const off = this.m.netInterp.minOffset;
    const half = this.m.netRtt ? Math.min(0.25, this.m.netRtt / 2000) : 0;
    if (typeof h.t !== 'number' || off === null) return half;
    const extra = recvAt - h.t - off;
    // hora absurda (recortada por un servidor antiguo, reloj raro): solo la media ida y vuelta
    if (!Number.isFinite(extra) || extra < -50 || extra > 1500) return half;
    const base = this.m.netRtt / 2;
    return clamp((extra + base) / 1000, 0, 0.25);
  }

  /**
   * Nota del golpe del rival (aviso 'timing'): su ¡PERFECTO! / BIEN / PRONTO / TARDE y su RACHA ×N sobre su personaje,
   * en el instante de su contacto. Solo se ve y se oye: sin vibración ni temblor (eso es para quien golpea).
   */
  netRemoteTiming(d: ActionMsg['data']) {
    if (!this.m.chargeCtl.timingOn()) return; // sin PERFECTO en el peloteo (un teléfono con versión vieja aún lo manda)
    const g = d?.grade;
    if (g !== 'perfect' && g !== 'good' && g !== 'early' && g !== 'late') return;
    const n = Math.floor(Number(d?.streak) || 0);
    const at = clamp(Number(d?.ms) || 0, 0, 400);
    this.m.time.delayedCall(at, () => {
      const head = this.m.headPos(this.m.bot);
      const b = project(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z);
      playTimingFx(this.m, g, head, { x: b.sx, y: b.sy }, true);
      if (g === 'perfect' && n >= TIMING.streak.from) playStreakFx(this.m, n, head);
    });
  }

  /**
   * Avanza la pelota recién recibida `sec` segundos con la misma física, pero se para ANTES de su primer bote o de la
   * red: esos eventos los decide el juego normal (punto, falta, bote del saque), aquí solo se recupera el tiempo perdido.
   */
  netAdvanceBall(sec: number) {
    if (sec <= 0.005) return;
    const s = this.m.ball.s;
    const dt = 1 / 240;
    for (let t = 0; t + dt <= sec; t += dt) {
      const test = { ...s };
      const ev = stepBall(test, dt);
      if (ev) break;
      Object.assign(s, test);
    }
  }

  /** Punto / falta / let decidido por el juez (el rival). */
  netApplyPoint(pm: PointMsg, forMe: boolean) {
    if (this.m.phase === 'over') return;
    this.m.netApplying = true;
    if (pm.kind === 'let') {
      this.m.state.setPhase('rally', 'netApplyPoint');
      this.m.serveFlow.serveLetCall();
    } else if (pm.kind === 'fault') {
      // falta del saque en curso (de quien saca en este juego)
      this.m.state.setPhase('rally', 'netApplyPoint');
      this.m.state.setServing(true, 'netApplyPoint');
      this.m.lastHitter = this.m.server;
      this.m.serveFlow.serviceFault();
    } else {
      // textos desde este lado ('¡PUNTO!' del rival = 'Punto rival' aquí)
      let reason = pm.reason;
      let color = pm.color;
      if (reason === '¡PUNTO!' || reason === 'Punto rival') {
        reason = forMe ? '¡PUNTO!' : 'Punto rival';
        color = forMe ? '#8fd0ff' : '#ff9aa3';
      }
      // el juez manda: se aplica aunque aquí se esté mostrando el punto anterior
      if (this.m.phase !== 'rally') this.m.state.setPhase('rally', 'netApplyPoint');
      this.m.pointsCtl.pointTo(forMe ? 'player' : 'bot', reason, color);
    }
    this.m.netApplying = false;
  }

  /** El rival sacó o golpeó antes de que aquí empezara el punto (retardo): se empieza ya. */
  netEarlyStart() {
    if (this.m.phase === 'pointover' || this.m.phase === 'intro') this.m.pointsCtl.startPoint(this.m.netNextSecond);
  }
}
