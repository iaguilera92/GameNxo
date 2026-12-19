/**
 * TEMA: el saque: colocar a los jugadores (placeForServe), el cuadro de saque y su aviso, los botones de saque (setServeUi,
 * onServeButton, paintLocks, serveLockHint), lanzar y golpear (beginToss, beginSwing, serveJump, executeServe), la mira del saque,
 * su velocidad, el reloj del saque (tickServeClock), atrapar la pelota, falta, let y doble falta (tossFault, serveLetCall,
 * serviceFault, checkServeBodyTouch). Movido tal cual desde MatchScene.ts.
 * NO HACE: elegir el saque del bot (bot/BotDriver.planBotServe), las lecciones del saque del tutorial (tutorial/), los golpes del rally (HitsCtl.ts).
 * ESTADO PROPIO (private): serveDirect, serveJumpState, serveContactDone, serveAutoOnce. Siguen en la escena: serveCtl, serveAI, serveBox, serveClock, serveLet…
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): serveClock, serveLet, serveNetLoss.
 * ESCRIBE COMPARTIDO: m.state (fase, saque, botes, faltas: por sus setters), m.shot (netHit), la pelota y los actores al sacar, los botones de saque por el árbitro.
 * LEE: m.score, m.player, m.bot, m.net, m.tut.
 * ETAPA del cuadro: 'jugador' y 'pelota' (tickServeJump, tickServeClock); lo demás por botones y startPoint. CICLO: resetPointServe() al empezar el punto.
 * CASOS: usuario ✔ · rival bot ✔ (su saque se ejecuta aquí) · rival online ✔ (quién saca y su aviso por la red).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X, GRAVITY, SERVE, SERVE_KMH, SERVE_SPEED, BOT_SERVE } from '../../../config';
import { type BallState, aimDipShot, aimNetFault, aimShot } from '../../../objects/Ball';
import { BOT_PRODUCTION } from '../../../ai/botProduction';
import { type ServeKind } from '../../../logic/ServeController';
import { project } from '../../../view/projection';
import { unlockLabel } from '../../../domain/unlocks';
import { showServeSpeedNotice } from '../../../fx/sideNotice';
import { TIMING } from '../../../logic/PerfectTiming';
import { perfectSound, vibrate } from '../../../fx/timingFx';
import * as defFx from '../../../fx/defensiveFx';
import { LAT_C, P_X, DIAG_X, DOUBLES_NET_GAP, rand, clamp, SERVE_MAX_STRETCH, BOT_SERVE_MAX_APEX, PET_SIDE_Y, NET_POINT_SLIDE_MS, SERVE_JUMP, SERVE_BODY, devFlagOn, devFlagOff } from '../constants';
import { type Who, type Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class ServeFlowCtl {
  constructor(private readonly m: MatchScene) {}
  private _serveClock = 0;
  /** segundos que le quedan al jugador para sacar (0 = sin cuenta) */
  get serveClock() { return this._serveClock; }
  setServeClock(v: typeof this._serveClock) { this._serveClock = v; }
  private _serveLet = false;
  get serveLet() { return this._serveLet; }
  setServeLet(v: typeof this._serveLet) { this._serveLet = v; }
  private _serveNetLoss = false;
  /** golpe con la pelota muy baja: va a la red y el punto se pierde (no es una simple falta) */
  get serveNetLoss() { return this._serveNetLoss; }
  setServeNetLoss(v: typeof this._serveNetLoss) { this._serveNetLoss = v; }
  /** el lanzamiento actual empezó con el botón verde (puede salir saque DIRECTO) */
  private serveDirect = false;
  /** salto del saque en curso (solo visual: desplaza el `rig` del personaje) */
  private serveJumpState?: { a: Actor; t: number; up: number; rise: number; dx: number };
  /** El contacto del saque se resuelve una sola vez, aunque llegue una llamada duplicada del flujo visual/red. */
  private serveContactDone = false;
  /** saque automático de una vez (nivel 2, P1, segundo saque sin sacar a tiempo): golpea en lo alto del lanzamiento */
  private serveAutoOnce = false;

  // ---------------------------------------------------------------- puntos
  placeForServe() {
    const playerBefore = { x: this.m.player.x, y: this.m.player.y };
    this.m.serveReceiver = null; // 2v2: se vuelve a fijar abajo con la formación de este saque
    this.m.serveFormation.clear();
    this.m.remateRescue = null;
    this.m.allyCover.y = NaN;
    this.m.rivalCover.y = NaN;
    this.m.comboCtl.comboReset(); // cada punto empieza con ambas barras vacías
    this.m.duelCtl.setDuelUsed(false); // un duelo como máximo por punto
    this.m.duelCtl.setDuelDefend(null);
    this.m.duelCtl.releaseDuelActors();
    this.m.duelCtl.setDuelLungeRoll(null);
    // (red) ya colocado para el saque de este punto: desde aquí se descartan los estados del rival de un punto anterior
    this.m.netPlaced = true;
    this.m.netPlacedAt = performance.now();
    this.m.remateCtl.endRemate();
    this.m.remateCtl.setRemateWhiffed(false);
    this.m.remateRecover = 0;
    this.m.remateCtl.endRemateFall();
    this.m.remateWhiffBlock = false;
    this.m.botRemateCtl.endBotRemate();
    this.m.botRemateCtl.setBotRemateRoll(null);
    this.m.netRemotePowers.netRemoteRemate(false);
    this.m.netRemateGrade = null;
    this.m.state.setServer(this.m.score.server === 0 ? 'player' : 'bot', 'placeForServe');
    const side = (this.m.score.points[0] + this.m.score.points[1]) % 2 === 0 ? 1 : -1;
    this.m.userDef.endShadowRun(); // un clon de SOMBRA a medio camino no pasa al punto siguiente
    for (const t of [...this.m.iceTrails]) t.destroy(); // el camino de hielo del PATINAJE tampoco
    for (const a of [this.m.player, this.m.bot]) {
      this.m.racketCtl.clearRacket(a); // la raqueta perdida vuelve a la mano en el punto siguiente
      this.m.skyCtl.skyBallHidden = false;
      this.m.stunFog.clear(); // punto nuevo: sin niebla del aturdido
      this.m.ui.release('skyHud'); // vuelve el marcador (se ocultó en ¡A LAS ESTRELLAS!) si nadie más lo oculta
      this.m.skyCtl.skyHideUi(false); // y los botones / emotes
      if (a.launched) {
        // volvió de las estrellas: se restaura el dibujo
        a.launched = false;
        this.m.tweens.killTweensOf(a.ch);
        a.ch.setAngle(0).setAlpha(1);
        a.ch.shadow.setVisible(true); // su sombra del suelo no voló con él
      }
      a.ch.releaseRemate(); // pose de remate sin golpe (punto terminado a mitad): vuelve a animarse
      if (a.remateLanding) a.ch.releaseFollowThrough();
      a.remateLanding = undefined;
      a.remoteRemate = undefined;
      this.m.netDiag.setDiagCause('saque'); // (log) el salto a la posición de saque es normal
      a.stun = 0;
      a.warp = 1;
      a.vanished = false;
      a.lift = 0;
      a.spin = undefined;
      a.squat = undefined;
      this.m.tweens.killTweensOf(a);
    }
    this.m.netRemotePowers.netEndBotFly(false); // SOMBRA / SUPERSALTO del rival cortados por el fin del punto
    // dónde se VEÍA al rival antes de colocarlo para el saque: desde ahí se desliza (ver abajo)
    const prevBot = { x: this.m.bot.x, y: this.m.bot.y };
    this.m.netRival.setNetBallCatch(0);
    this.m.ball.setMaxCharge(false); // el brillo y los rayos del golpe cargado al máximo no pasan al punto siguiente
    if (this.m.server === 'player') {
      this.m.setActor(this.m.player, COURT.left - 40, LAT_C + side * 70);
      if (this.m.tut.rivalWaitsAtNet()) this.m.setActor(this.m.bot, NET_X + (COURT.right - NET_X) * 0.48, LAT_C);
      else this.m.setActor(this.m.bot, COURT.right + 45, LAT_C - side * 40);
    } else {
      this.m.setActor(this.m.bot, COURT.right + 40, LAT_C - side * 70);
      this.m.setActor(this.m.player, COURT.left - 45, LAT_C + side * 40);
    }
    // nivel 1, primer punto: empiezas a la IZQUIERDA (vas primero a la derecha); el bot, a la izquierda, saca en
    // diagonal a tu cuadro de la DERECHA (computeServeBox usa su posición)
    // nivel 2, primer punto: el bot espera tu saque ADELANTADO, junto a su cuadro de saque (donde cae), y desde ahí
    // te tira esquinado al otro lado (feedPracticeReturn): no llegas sin el DEFENSIVO
    if (this.m.guide === 'spin' && this.m.score.played === 0 && this.m.server === 'player') {
      const sl = (COURT.right - NET_X) * 0.538;
      const boxY = this.m.player.y > LAT_C ? (COURT.top + LAT_C) / 2 : (LAT_C + COURT.bottom) / 2;
      this.m.setActor(this.m.bot, NET_X + sl + 45, boxY); // cerca, pero FUERA del cuadro de saque (antes sl * 0.9, dentro)
    }
    if (this.m.guide === 'first' && this.m.score.played === 0 && this.m.server === 'bot') {
      this.m.setActor(this.m.bot, COURT.right + 40, LAT_C - 70);
      this.m.setActor(this.m.player, COURT.left - 45, LAT_C - 110);
    }
    // nivel 4, P2 (CARGANDO): esperas el saque un poco más ADELANTE (más arriba en pantalla)
    if (this.m.guide === 'l4' && this.m.score.played === 1 && this.m.server === 'bot') this.m.setActor(this.m.player, this.m.player.x + 60, this.m.player.y);
    this.m.player.ch.facing = 1;
    this.m.player.ch.resetPose();
    this.m.bot.ch.facing = -1;
    this.m.bot.ch.resetPose();
    if (this.m.doubles && this.m.ally) {
      // 2v2: cada pareja en su fondo, uno a cada lado; el aliado y el 2.º rival se reinician como los demás
      const other = this.m.otherRival();
      for (const a of [this.m.ally, other!]) {
        if (!a) continue;
        if (a.launched) {
          // volvió de las estrellas (¡A LAS ESTRELLAS! también alcanza al compañero y al otro rival)
          a.launched = false;
          this.m.tweens.killTweensOf(a.ch);
          a.ch.setAngle(0).setAlpha(1);
          a.ch.shadow.setVisible(true);
        }
        this.m.racketCtl.clearRacket(a);
        a.stun = 0;
        a.warp = 1;
        a.vanished = false;
        a.lift = 0;
        a.spin = undefined; // VOLTERETA / PATINAJE del aliado cortados por el fin del punto
        a.squat = undefined;
        this.m.tweens.killTweensOf(a);
        a.ch.releaseRemate();
        a.remoteRemate = undefined;
        a.ch.resetPose();
      }
      // en los DOS equipos el compañero espera en la red, en el lado contrario: el del que saca y el del que recibe.
      // El que recibe se queda al fondo en el lado del cuadro CRUZADO (sitio A del equipo humano; `this.bot` en el rival)
      this.m.setActor(this.m.ally, NET_X - DOUBLES_NET_GAP, clamp(2 * LAT_C - this.m.player.y, Y_MIN + 40, Y_MAX - 40));
      if (other) this.m.setActor(other, NET_X + DOUBLES_NET_GAP, clamp(2 * LAT_C - this.m.bot.y, Y_MIN + 40, Y_MAX - 40));
      this.m.ally.ch.facing = 1;
      if (other) other.ch.facing = -1;
      // RECIBE el equipo humano: cada uno tiene su lado FIJO (el jugador / host, el de y > centro; el aliado / invitado, el otro). Si el cuadro
      // cruzado de este punto es del aliado, él va al fondo (sitio A) y tú a la red (sitio B). En red lo resuelve hostInA (más abajo)
      const humansRecvA = this.m.player.y > LAT_C; // sitio A (el del receptor) en el lado de y > centro
      // (también) juego de saque del ALIADO contra bots: él va al sitio de saque (A, al fondo) y tú a la red
      if (!this.m.net2 && ((this.m.server === 'bot' && !humansRecvA) || this.m.allyServes)) {
        const px = this.m.player.x;
        const py = this.m.player.y;
        this.m.setActor(this.m.player, this.m.ally.x, this.m.ally.y);
        this.m.setActor(this.m.ally, px, py);
      }
      // 2v2 online: el plano del punto tiene dos sitios (A = el de `player` en el 2v2 contra bots: al fondo si saca el equipo, y B = el del aliado: en la red).
      // Saca el humano al azar (net2ServerIsHost): ocupa A; si recibe el equipo, ocupa A (el receptor) el dueño de ese lado: el host si A está en
      // y > centro, si no el invitado. Cada teléfono se dibuja como `player`.
      if (this.m.net2) {
        // (19-12-2026) generalizado por equipo: el "líder" es el anfitrión (equipo A) o el puesto 2 (equipo B); su lado fijo, el de y > centro
        const hostInA = this.m.server === 'bot' ? humansRecvA : this.m.net2Ctl.net2LeaderServes();
        if (this.m.net2Ctl.net2AmLeader() ? !hostInA : hostInA) {
          const px = this.m.player.x;
          const py = this.m.player.y;
          this.m.setActor(this.m.player, this.m.ally.x, this.m.ally.y);
          this.m.setActor(this.m.ally, px, py);
        }
      }
      if (this.m.net2) {
        this.m.net2Ctl.net2Anchor(0, this.m.ally.x, this.m.ally.y);
        // (19-12-2026) en el host, también los rivales humanos (equipo B): su estado llega por la red
        for (const k of [1, 2]) if (!this.m.net2host || this.m.net2Ctl.rivalRemote[k - 1]) this.m.net2Ctl.net2Anchor(k, this.m.rivalActors[k - 1].x, this.m.rivalActors[k - 1].y);
      }
      // quién devuelve el SAQUE: el del equipo que recibe que quedó al fondo, en el lado del cuadro cruzado (el rival: `this.bot`, ver startPoint)
      this.m.serveReceiver = this.m.server === 'bot' ? (this.m.player.x <= this.m.ally.x ? this.m.player : this.m.ally) : this.m.bot;
      for (const actor of [this.m.ally, ...this.m.rivalActors]) this.m.serveFormation.set(actor, { x: actor.x, y: actor.y });
      // LOG 2v2 online: quién saca y quién recibe en este teléfono (los dos deben coincidir)
      if (this.m.net2) this.m.diag?.log('serve2', { srv: this.m.server, iServe: this.m.net2Ctl.net2IServe(), srvActor: this.m.netDiag.diag2Who(this.srvActor()), recv: this.m.netDiag.diag2Who(this.m.serveReceiver), game: this.m.score.gameIndex, faults: this.m.faults, score: this.m.netDiag.diag2Score(), seat: this.m.net?.seat, hs: this.m.net?.hostSeat, srvSeat: this.m.net2Ctl.net2ServerSeat(this.m.server === 'player' ? (this.m.net?.teamB ? 1 : 0) : this.m.net?.teamB ? 0 : 1), pos: this.m.netDiag.diag2Pos() });
    }
    // PRUEBAS del DUELO EN LA RED: en el PRIMER juego (0-0 en juegos) el bot, tras devolver, se queda pegado a la red.
    // Se apaga con localStorage 'dev.botNet' = '0' (y no existe en red: el rival es el otro teléfono). Quitar al terminar las pruebas.
    const netTest = !this.m.botProd && !this.m.net && !this.m.doubles && !this.m.tutorial && this.m.score.games[0] + this.m.score.games[1] === 0 && !devFlagOff('dev.botNet'); // no en el tutorial: ahí el bot varía sus tiros
    this.m.netTestOn = netTest;
    // BOT PRODUCCIÓN: sube a la red un punto de cada BOT_PRODUCTION.net.every (mínimo 3 por partido) y alguno más al azar
    const N = BOT_PRODUCTION.net;
    this.m.botNetPoint = this.m.botProd && (this.m.score.played % N.every === N.offset || Math.random() < N.chance);
    this.m.ai.homeX = null; // pegado a la red solo después del saque y su resto (update lo pone: serveLock)
    this.m.brain.netPractice = netTest; // y en ese juego solo peloteo suave a la red (BotBrain.netPractice)
    this.m.ai.reset(this.m.bot.x, this.m.bot.y);
    if (this.m.doubles) {
      const o2 = this.m.otherRival();
      const ob = o2 ? this.m.rivalBrains[this.m.rivalActors.indexOf(o2)] : null;
      if (o2 && ob) ob.ai.reset(o2.x, o2.y);
    }
    // en red: el suavizado del rival arranca desde su posición de saque (si no, volvía a sus últimas posiciones del
    // punto anterior y saltaba de vuelta al empezar el punto)
    if (this.m.net2 && this.m.ally) {
      // el invitado ve a su compañero (el host) como ally: sus posiciones de saque son las del host con los papeles cambiados
      // (los papeles de player / aliado ya se colocaron arriba, una sola vez: antes se intercambiaban dos veces y se anulaban)
      for (let k = 0; k < 3; k++) {
        const a = this.m.net2Ctl.net2Actor(k);
        if (a) this.m.net2Ctl.net2Anchor(k, a.x, a.y);
      }
    } else if (this.m.net) {
      this.m.netRival.netAnchor(this.m.bot.x, this.m.bot.y);
      this.m.netDiag.setDiagCause('saque');
      // el rival ya no aparece de golpe en su sitio de saque: el dibujo se
      // desliza desde donde se le veía (NET_POINT_SLIDE_MS); la posición real ya es la del saque (solo cambia lo que se ve)
      const ox = prevBot.x - this.m.bot.x;
      const oy = prevBot.y - this.m.bot.y;
      const d = Math.hypot(ox, oy);
      this.m.netRival.setNetSnap(d > 6 && d < 520 ? { x: ox, y: oy, at: performance.now(), ms: NET_POINT_SLIDE_MS } : null);
    }
    // Al terminar el punto el jugador reaparece directamente en su posición de saque.
    // Haz lo mismo con su mascota solo cuando el jugador sí cambió de lugar.
    if (Math.hypot(this.m.player.x - playerBefore.x, this.m.player.y - playerBefore.y) > 5) {
      const pet = this.m.petOf('player');
      if (pet) {
        pet.pos.x = clamp(this.m.player.x, P_X[0], P_X[1]);
        pet.pos.y = clamp(this.m.player.y + PET_SIDE_Y, Y_MIN - 20, Y_MAX + 60);
      }
    }
    this.m.ballFlight.holdBall();
  }

  /** Cuadro de saque diagonal que corresponde al sacador actual. */
  computeServeBox() {
    const srv = this.srvActor();
    const sl = (NET_X - COURT.left) * 0.538;
    const x0 = this.m.server === 'player' ? NET_X : NET_X - sl;
    const x1 = this.m.server === 'player' ? NET_X + sl : NET_X;
    const upper = srv.y > LAT_C; // sacando desde y>centro -> cuadro con y<centro
    this.m.serveBox = { x0, x1, y0: upper ? COURT.top : LAT_C, y1: upper ? LAT_C : COURT.bottom };
  }

  showServeHint() {
    this.hideServeHint();
    const b = this.m.serveBox;
    const g = this.m.add.graphics().setDepth(0.5);
    g.fillStyle(0xffd23f, 0.3).fillPoints([this.m.P(b.x0, b.y0), this.m.P(b.x0, b.y1), this.m.P(b.x1, b.y1), this.m.P(b.x1, b.y0)], true);
    g.lineStyle(4, 0xffd23f, 0.9).strokePoints([this.m.P(b.x0, b.y0), this.m.P(b.x0, b.y1), this.m.P(b.x1, b.y1), this.m.P(b.x1, b.y0)], true);
    this.m.tweens.add({ targets: g, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
    this.m.serveHint = g;
  }

  hideServeHint() {
    if (!this.m.serveHint) return;
    this.m.tweens.killTweensOf(this.m.serveHint);
    this.m.serveHint.destroy();
    this.m.serveHint = undefined;
  }

  inServiceBox(x: number, y: number) {
    const b = this.m.serveBox;
    const m = 6; // la bola que toca la línea es buena
    return x >= b.x0 - m && x <= b.x1 + m && y >= b.y0 - m && y <= b.y1 + m;
  }

  /** reinicio: saque: sin estela, sin LET ni red, control del saque desde cero. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  resetPointServe() {
    this.m.ball.clearTrail();
    this._serveLet = false;
    this._serveNetLoss = false;
    this.m.serveCtl.reset();
    this.serveContactDone = false;
    this.serveDirect = false;
  }

  // ---------------------------------------------------------------- saque manual
  srvActor() {
    // 2v2 online: saca el humano que salió al azar (el otro, visto como compañero); contra bots, el aliado en sus juegos de saque (allyServes)
    if (this.m.server === 'player') return (this.m.net2 && !this.m.net2Ctl.net2IServe()) || this.m.allyServes ? (this.m.ally ?? this.m.player) : this.m.player;
    return this.m.bot;
  }

  /** ¿Se muestran los botones de saque? (turno de saque del jugador, hasta que golpea) */
  serveUiOn() {
    return this.m.serveControlsOn;
  }

  /** Cambia entre los botones de saque y DASH/SMASH. */
  setServeUi(on: boolean) {
    this.m.serveControlsOn = on;
    const lesson = this.m.guideServeLesson();
    const normal = on && lesson !== 'tap' && lesson !== 'spin';
    // EFECTO PELOTA (saque con efecto) bloqueado por nivel: su botón no sale
    const spin = on && (lesson === 'spin' || this.m.chargeCtl.unlocked('spin'));
    // el saque es el ESTADO BASE de los botones (el árbitro: si otra fuente los oculta, siguen ocultos)
    this.m.ui.set('serve', { serveNormal: normal, serveSpin: spin, dash: !on, smash: !on });
    // lo de ServeButton.show que no es visibilidad: el botón que sale se reinicia, el que se va pierde el brillo
    for (const [b, v] of [[this.m.serveNormalBtn, normal], [this.m.serveSpinBtn, spin]] as const) {
      if (v) b.resetState();
      else b.setCue(false);
    }
    this.m.dashBtn.enabled = !on && this.m.chargeCtl.unlocked('defensive');
    this.m.smashBtn.enabled = !on && this.m.chargeCtl.unlocked('special');
    this.paintLocks();
  }

  /** DEFENSIVO / ESPECIAL bloqueados por nivel: botón apagado con candado y "NIVEL n" debajo (domain/unlocks.ts). */
  paintLocks() {
    for (const [btn, key] of [[this.m.dashBtn, 'defensive'], [this.m.smashBtn, 'special']] as const) {
      const locked = !this.m.chargeCtl.unlocked(key);
      if (!locked) continue;
      btn.setEnabled(false);
      // "NIVEL n" en el centro del botón (ya no debajo)
      btn.setSubLabel('');
      btn.setLockText(unlockLabel(key));
    }
  }

  /**
   * Pulsación de saque del jugador: 1ª lanza la pelota, 2ª (mismo tipo) golpea.
   * `fromTap` = toque en la mitad derecha de la pantalla (saque normal). Con el botón verde el saque
   * normal puede salir DIRECTO si se golpea en el punto máximo.
   */
  onServeButton(kind: ServeKind, fromTap = false) {
    if (this.m.tut.serveHeld()) return; // nivel 8: primero la explicación de la ZONA (y nivel 9, la del COMBO)
    if (this.m.paused || this.m.server !== 'player' || !this.m.meServes || this.m.tut.serveAimPaused()) return;
    // nivel 2, P1: tras lanzar, el golpe no se puede dar hasta que pase la pausa del reloj (si no, el 2.º toque rápido sacaba antes)
    if (this.m.tut.serveAimTooEarly()) return;
    const aimWait = this.m.tut.serveAimWait(fromTap); // tras el reloj: P2 tocando la pantalla, P3 con el botón de SAQUE DIRECTO
    if (aimWait) {
      if (aimWait === 'go' && this.m.phase === 'toss' && this.m.serveCtl.state === 'AIMING') this.beginSwing();
      return;
    }
    const lesson = this.m.guideServeLesson();
    if ((lesson === 'tap' && (!fromTap || kind !== 'normal')) || (lesson === 'direct' && (fromTap || kind !== 'normal')) || (lesson === 'spin' && kind !== 'spin')) return;
    const ctl = this.m.serveCtl;
    if (ctl.state === 'POSITIONING' && this.m.phase === 'serve') {
      this.serveDirect = kind === 'normal' && !fromTap;
      this.beginToss(kind);
    }
    else if (ctl.state === 'AIMING' && ctl.kind === kind && this.m.phase === 'toss') this.beginSwing();
  }

  /** Lanza la pelota en vertical y empieza la animación de saque (queda a la espera con el brazo arriba). */
  beginToss(kind: ServeKind) {
    if (!this.m.serveCtl.startToss(kind)) return;
    this.m.state.setPhase('toss', 'beginToss');
    // la pelota que sube NO lleva el efecto del SAQUE CON EFECTO (quedaba del saque anterior): sale recién con el golpe
    this.m.ball.setSpinServeTrail(false);
    this.m.tossFromDy = this.m.ball.s.y - this.srvActor().y; // de dónde sale la pelota (la mano / posición de espera)
    const tutRival = this.m.tut.botServeScripted();
    // rival del tutorial nivel 1: la pelota sigue en la MANO hasta que su clip llega al frame 2 (el que la suelta);
    // ahí sube (la guía congela pelota y reloj del saque mientras tanto)
    const handFirst = this.m.tut.botTossHandFirst(tutRival);
    this.m.ball.s.vz = handFirst ? 0 : SERVE.tossVz;
    const release = handFirst ? () => {
      this.m.tut.onBotTossRelease();
      this.m.ball.s.vz = SERVE.tossVz;
    } : undefined;
    this.srvActor().ch.serve(kind === 'normal' ? 'normal' : 'spin', tutRival, tutRival ? SERVE.tossVz / GRAVITY : undefined, release); // frames 2-3 durante la subida
    if (this.m.meServes) this.m.net?.sendAction('toss', { kind });
    if (this.m.meServes) {
      const [mine, other] = kind === 'normal' ? [this.m.serveNormalBtn, this.m.serveSpinBtn] : [this.m.serveSpinBtn, this.m.serveNormalBtn];
      mine.setChosen(true);
      other.setLocked(true); // no se puede cambiar de tipo de saque a mitad del lanzamiento
    }
  }

  /** Segunda pulsación: la raqueta viaja hasta la pelota; el contacto llega con el retardo de la animación. */
  beginSwing() {
    const srv = this.srvActor();
    // Un saque tiene un solo inicio de swing: después del primer contacto no se acepta otra orden visual o de IA.
    if (this.serveContactDone || this.m.phase !== 'toss' || this.m.serveCtl.state !== 'AIMING') {
      return;
    }
    if (!this.m.serveCtl.pressHit(srv.ch.serveContactDelay())) return;
    srv.ch.serveRelease();
    this.serveJump(srv, srv.ch.serveContactDelay());
    // en red el rival ve el golpe del saque a la vez (clip del golpe y salto), no al llegar la pelota
    if (srv === this.m.player) this.m.net?.sendAction('serve-swing');
    this.m.serveNormalBtn.setCue(false);
    this.m.serveSpinBtn.setCue(false);
  }

  /**
   * Salto del saque (solo visual): si en el instante del contacto la pelota va a estar más alta que la
   * raqueta del personaje de pie, salta lo justo para que la raqueta llegue a la pelota y vuelve al suelo.
   * No cambia el momento del contacto, la calidad del saque ni la física.
   */
  serveJump(a: Actor, contactS: number) {
    const s = this.m.ball.s;
    const t = Math.max(0, contactS);
    const zc = s.z + s.vz * t - 0.5 * (s.g ?? GRAVITY) * t * t; // altura prevista de la pelota en el contacto
    const ch = a.ch;
    const k = Math.abs(ch.scaleY) || 1;
    const above = (project(a.x, a.y).sy - project(s.x, s.y, zc).sy) / k; // pelota sobre los pies, en unidades del personaje
    const rk = ch.serveRacket();
    const up = Math.max(0, Math.min(SERVE_JUMP.max, above - rk.z)); // el cordaje (no el borde del sprite) debe llegar a la pelota
    // lateral: la pelota sube recta, así que es el sacador quien se corre un poco para que el cordaje quede bajo ella
    const ballSx = project(s.x, s.y, zc).sx;
    const dx = Phaser.Math.Clamp((ballSx - ch.x) / k - rk.dx, -SERVE_JUMP.maxShift, SERVE_JUMP.maxShift);
    if (up <= 4 && Math.abs(dx) < 3) return;
    // avanza con el mismo reloj que el saque (update): la cima coincide con el contacto aunque bajen los FPS
    this.serveJumpState = { a, t: 0, up, rise: Math.max(0.08, t), dx };
    defFx.serveTakeoff(this.m, a.x, a.y, a.ch.depth);
  }

  /** Avanza el salto del saque (subida hasta el contacto, breve pausa arriba y caída). */
  tickServeJump(dt: number) {
    const j = this.serveJumpState;
    if (!j) return;
    j.t += dt;
    const hang = SERVE_JUMP.hangMs / 1000;
    const fall = SERVE_JUMP.fallMs / 1000;
    let f = 0; // 0 = de pie, 1 = en el contacto (salto y ajuste lateral van juntos)
    if (j.t < j.rise) {
      const q = j.t / j.rise;
      f = 1 - (1 - q) * (1 - q);
    } else if (j.t < j.rise + hang) f = 1;
    else if (j.t < j.rise + hang + fall) {
      const q = (j.t - j.rise - hang) / fall;
      f = 1 - q * q;
    } else {
      this.serveJumpState = undefined;
      defFx.jumpLand(this.m, j.a.x, j.a.y, 0.38, false);
    }
    j.a.ch.rig.y = -j.up * f;
    j.a.ch.rig.x = j.dx * f;
  }

  /**
   * Destino (en el cuadro de saque) para un punto de apuntado y un error de ejecución. `depthF` = profundidad elegida
   * (0 = red, 1 = línea de saque); por defecto la del tipo de saque.
   */
  serveSpot(who: Who, kind: ServeKind, aimT: number, errLat = 0, errDepth = 0, depthF = kind === 'spin' ? SERVE.depth.spin : SERVE.depth.normal) {
    const b = this.m.serveBox;
    const inset = 14;
    const f = clamp(depthF + errDepth, 0.12, 1.4);
    const tx = who === 'player' ? b.x0 + (b.x1 - b.x0) * f : b.x1 - (b.x1 - b.x0) * f;
    const ty = b.y0 + inset + (b.y1 - b.y0 - inset * 2) * clamp(aimT + errLat, -0.6, 1.6);
    return { tx, ty };
  }

  /**
   * Zona del saque del jugador (1 de 6) según el joystick mientras la pelota está en el aire: columna -1 izquierda /
   * 0 centro / 1 derecha (|x| ≥ DIAG_X); fila 'short' (abajo, cerca de la red) con el joystick abajo, si no 'deep'
   * (arriba, junto a la línea de saque). Sin joystick: centro arriba.
   */
  playerServeZone(): { col: -1 | 0 | 1; row: 'deep' | 'short' } {
    const d = this.m.hitsCtl.shotDir();
    return { col: this.m.hitsCtl.shotSide(d), row: d.y >= DIAG_X ? 'short' : 'deep' };
  }

  /** desvío dentro de la zona del saque: 0 con la pasiva de PRECISIÓN; si no, al azar dentro de la zona, nunca en el centro */
  serveZoneOffset(): { lat: number; dep: number } {
    if (this.m.passivePrecision > 0) return { lat: 0, dep: 0 };
    const b = this.m.serveBox;
    const h = b.y1 - b.y0;
    const halfCol = h / 6 / (h - 28); // media columna en unidades de aimT
    const halfRow = 0.22; // media fila (cada fila es la mitad del cuadro: 0,25), sin pisar las líneas
    const pick = () => (Math.random() < 0.5 ? -1 : 1) * rand(0.35, 0.8);
    return { lat: pick() * halfCol, dep: pick() * halfRow };
  }

  /** Apuntado del jugador: punto lateral (aimT) y profundidad de su zona. */
  playerServeAim(_kind: ServeKind) {
    const z = this.playerServeZone();
    // centro de la columna (1/6, 1/2 o 5/6 del ancho) pasado al apuntado de serveSpot, que deja un margen de 14 a cada lado
    const b = this.m.serveBox;
    const h = b.y1 - b.y0;
    const inset = 14;
    return {
      aimT: ((h * (z.col + 1.5)) / 3 - inset) / (h - inset * 2),
      depthF: z.row === 'short' ? SERVE.zones.short : SERVE.zones.deep,
      zone: z,
    };
  }

  /** Contacto de la raqueta con la pelota: calidad según el momento y salida de la pelota con la física normal. */
  executeServe() {
    // La máquina de estados ya debería dejar llegar un solo contacto; esta barrera evita un segundo golpe
    // si el flujo visual o una acción de red intenta resolver el mismo saque otra vez.
    if (this.serveContactDone) return;
    this.serveContactDone = true;
    this.m.spectatorsServe?.();
    this.srvActor().ch.serveContact(); // el frame del golpe (5) cae justo en el contacto: tú, el bot y el rival online
    this.m.ball.setServeCue(false); // por si golpeó con la pelota en blanco
    const who = this.m.server;
    const srv = this.srvActor();
    const s = this.m.ball.s;
    const ctl = this.m.serveCtl;
    const kind = ctl.kind ?? 'normal';
    const guided = (who === 'player' && !!this.m.guideServeLesson()) || (who === 'bot' && this.m.doingGuidePoint());
    const safeAllyServe = this.m.intro2v2 && this.m.allyServes;
    // saque SEGURO del rival (sin doble falta): nunca al aire / bajo / flojo; la única falta posible es la elegida en planBotServe
    const botSafe = (who === 'bot' && !guided) || safeAllyServe;
    const q0 = guided ? 'perfect' : ctl.evaluate(s.z, s.vz);
    const quality = botSafe && q0 !== 'perfect' ? 'normal' : q0;
    // saque EXACTO: el perfecto dado JUSTO en lo más alto (tu precisión; el bot y el aliado bot, a veces). Solo él saca el
    // aviso ROJO de velocidad y, con efecto, el SUPER EFECTO
    const mine = who === 'player' && !this.m.allyServes;
    const exact = quality === 'perfect' && (mine ? this.m.serveCtl.pressAcc >= SERVE.exactAcc : !guided && Math.random() < BOT_SERVE.exactChance);
    if (this.m.net && who === 'player') this.m.shot.setNetHit({ charged: false, overhead: false, volley: false, serveSpin: kind === 'spin', ...(exact ? { serveExact: true } : {}) });
    if (who === 'player' && kind === 'spin') this.m.tutMission('tSpinServe'); // misión del tutorial
    if (who === 'player' && !this.m.allyServes) this.m.evServeKind = kind; // EVENTOS: el reto se cumple al botar en el cuadro
    this.hideServeHint();
    this.m.serveAim.setVisible(false);
    this.setServeUi(false); // se restauran DASH y SMASH...
    this.m.chargeCtl.lockAbilities(); // ...pero bloqueados un momento para no pulsarlos por error
    this._serveClock = 0;
    this.m.serveClockText.setVisible(false);
    this.m.board?.setInfo(null);
    this._serveNetLoss = false;
    if (quality === 'miss') {
      // golpe en vacío: la pelota sigue cayendo y será falta al botar
      this.m.sideNotice('Al aire', 0xff9a1f, 1100);
      return;
    }

    const second = this.m.faults > 0 ? 1 : 0;
    if (quality === 'low') {
      // la pelota está demasiado baja: sale casi plana contra la red y el punto se pierde
      const tn = 0.55;
      s.vx = (NET_X - s.x) / tn;
      s.vz = (12 - s.z + 0.5 * GRAVITY * tn * tn) / tn; // llega a la red a ~12 de altura (la red mide NET_HEIGHT)
      s.vy = (LAT_C - s.y) / (tn * 1.6);
      s.ay = undefined;
      this.m.ball.setKind('normal');
      this.m.lastHitter = who;
      this.m.state.setBounces(0, 'executeServe');
      this.m.state.setServing(true, 'executeServe');
      this._serveNetLoss = true;
      this.m.state.setPhase('rally', 'executeServe');
      if (who === 'player') this.m.ai.onPlayerHit(false);
      else this.m.ai.onBotHit();
      this.m.hitFxCtl.hitFx(s.x, s.y, s.z, false, 0.1);
      return;
    }
    const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2; // ~ N(0,1)
    const [eLat0, eDep0] = SERVE.error[quality];
    const pcut = who === 'player' ? 1 - this.m.passivePrecision : 1; // PRECISIÓN (pasiva de Mai): el saque se desvía menos
    const eLat = eLat0 * pcut;
    const eDep = eDep0 * pcut;
    const pAim = who === 'player' && !this.m.allyServes ? this.playerServeAim(kind) : null; // el aliado bot apunta con su plan (botPlan.aimT)
    const aimT = pAim ? pAim.aimT : this.m.botPlan.aimT;
    // saque DIRECTO: botón verde + golpe en el punto máximo
    const direct = who === 'player' && kind === 'normal' && this.serveDirect && quality === 'perfect';
    // botón verde sin dar en el aro: algo de directo (menos que el DIRECTO)
    const semiDirect = who === 'player' && kind === 'normal' && this.serveDirect && quality === 'normal';
    // toque (sin botón) en el aro: fuerte, sin directo ni efecto, un poco alto
    const tapPerfect = who === 'player' && kind === 'normal' && !this.serveDirect && quality === 'perfect';
    const bigSpin = kind === 'spin' && exact; // el SUPER EFECTO es solo del saque exacto
    this.serveDirect = false;
    // el DIRECTO es más rápido y plano; el destino es el centro de la zona elegida (sin ir más al fondo)
    const extraDepth = direct && !pAim ? SERVE.direct.depth - SERVE.depth.normal : 0;
    // el saque del jugador cae en la ZONA apuntada: con la pasiva de PRECISIÓN, en su centro; sin ella, en otro punto
    // de la zona al azar (nunca el centro). Solo el saque no perfecto suma además el error de siempre
    const zo = pAim ? this.serveZoneOffset() : null;
    const errL = zo ? zo.lat + (quality === 'perfect' ? 0 : g() * eLat) : g() * eLat;
    const errD = zo ? zo.dep + (quality === 'perfect' ? 0 : g() * eDep) : g() * eDep + extraDepth;
    let { tx, ty } = this.serveSpot(who, kind, aimT, errL, errD, pAim?.depthF);
    if (this.m.net && !this.m.doubles && (direct || semiDirect) && pAim) {
      const { y0, y1 } = this.m.serveBox;
      // Solo la columna que da a la línea lateral. La esquina de la T conserva su ángulo.
      if (y1 === LAT_C && pAim.zone.col === -1) ty = Math.max(ty, y0 + SERVE.direct.onlineOuterInset);
      if (y0 === LAT_C && pAim.zone.col === 1) ty = Math.min(ty, y1 - SERVE.direct.onlineOuterInset);
    }
    if (botSafe) {
      // dentro del cuadro de saque, con margen a las líneas
      const b = this.m.serveBox;
      tx = clamp(tx, Math.min(b.x0, b.x1) + 18, Math.max(b.x0, b.x1) - 18);
      ty = clamp(ty, Math.min(b.y0, b.y1) + 18, Math.max(b.y0, b.y1) - 18);
    }
    if (guided && !pAim) {
      tx = (this.m.serveBox.x0 + this.m.serveBox.x1) / 2;
      ty = (this.m.serveBox.y0 + this.m.serveBox.y1) / 2;
      if (who === 'bot' && this.m.guide === 'l4') ty = clamp(s.y + (this.m.player.y - s.y) * (tx - s.x) / (this.m.player.x - s.x), this.m.serveBox.y0 + 12, this.m.serveBox.y1 - 12); // hacia ti
      if (who === 'bot' && (this.m.guide === 'first' || this.m.guide === 'spin')) ty = clamp(s.y + (this.m.guideTargetY(this.m.serveBox.y0 < LAT_C ? -1 : 1) - s.y) * (tx - s.x) / (this.m.player.x - s.x), this.m.serveBox.y0 + 12, this.m.serveBox.y1 - 12);
    }
    // saque PERFECTO del jugador: cuanto más cerca del punto más alto, más rápido (la máxima solo clavándolo)
    const qMult = who === 'player' && !this.m.allyServes && quality === 'perfect'
      ? SERVE.speed.normal[second] + (SERVE.speed.perfect[second] - SERVE.speed.normal[second]) * Math.pow(this.m.serveCtl.pressAcc, SERVE.perfectCurve)
      : SERVE.speed[quality][second];
    let speed =
      SERVE_SPEED * qMult * (kind === 'spin' ? SERVE.spinSpeedMult : 1) * (direct ? SERVE.direct.speedMult : semiDirect ? SERVE.directPartial.speedMult : 1);
    const margin = direct
      ? SERVE.direct.margin
      : semiDirect
        ? SERVE.directPartial.margin
        : tapPerfect
          ? SERVE.tapPerfect.margin
          : kind === 'spin' && quality !== 'weak'
            ? SERVE.spinMargin
            : quality === 'perfect'
              ? 22
              : quality === 'normal'
                ? rand(8, 20)
                : rand(-4, 10);
    // el saque del RIVAL no sale en globo: los lentos (flojo / segundo saque) subían hasta ~340 de altura contra ~230 del perfecto. Se sube su velocidad hasta
    // que la altura máxima baje del tope. (El saque del jugador no cambia: un saque flojo suyo sigue siendo un castigo.)
    if (who === 'bot') speed = this.noLobServeSpeed(s, tx, ty, speed, margin);

    // el SAQUE nunca sale en globo: el vuelo solo puede alargarse un poco para pasar la red (si no, red / falta)
    aimShot(s, tx, ty, speed, margin, guided ? Infinity : SERVE_MAX_STRETCH);
    // saque a la FILA DE ABAJO (cerca de la red): un saque normal tendría que ir en globo para pasar la red
    // (vuelo 1,2-1,4 s, altura ~300); sale como los demás (~0,9 s) con CAÍDA tras la red
    if (pAim?.zone.row === 'short' && kind === 'normal') aimDipShot(s, tx, ty, Math.max(0.9, Math.hypot(tx - s.x, ty - s.y) / speed), Math.min(margin, 8));
    // el saque por toque en el aro ya NO se aplana: sale fuerte y un poco alto (SERVE.tapPerfect); el aplanado es del botón verde
    if (kind === 'spin') {
      // curva hacia el lado al que se apunta: se apunta antes para que la pelota bote donde se eligió.
      // El tiempo de vuelo cambia al desplazar el punto de apuntado, así que se itera hasta que converge.
      // en el aro: efecto GRANDE (más curva y más patada al botar)
      // curva suave hacia el lado del que saca (la pelota se ondula hacia ese lado)
      const ay = (bigSpin ? SERVE.spinBigAy : SERVE.spinAy) * (Math.sign(srv.y - LAT_C) || 1) * (who === 'player' ? 1 + this.m.passiveSpin : 1); // EFECTO de Mat
      let aimY = ty;
      for (let i = 0; i < 4; i++) {
        const T = (tx - s.x) / s.vx;
        aimY = ty - 0.5 * ay * T * T;
        aimShot(s, tx, aimY, speed, margin, guided ? Infinity : SERVE_MAX_STRETCH);
      }
      s.ay = ay;
    }
    // golpe defectuoso: la pelota sale más baja y puede ir a la red (falta), rozar la cinta (let) o quedarse corta
    if (!guided && !botSafe && Math.random() < SERVE.flawChance[quality]) s.vz -= rand(SERVE.flawDrop[0], SERVE.flawDrop[1]);
    // la única FALTA del rival en el partido (si tocó): a la red
    if (who === 'bot' && botSafe && this.m.botDriver.botServeFaultPlanned) {
      this.m.botDriver.setBotServeFaultPlanned(false);
      aimNetFault(s, -1);
    }
    if (safeAllyServe) this.m.doublesCtl.keepIntroAllyShotIn(tx, ty, true);
    this.m.ball.setKind(kind === 'spin' ? 'side' : 'normal', quality === 'perfect', who === 'player' ? this.m.trailLook : undefined);
    this.m.ball.setSpinServeTrail(kind === 'spin');
    this.m.lastHitter = who;
    // el SAQUE de quien está en ZONA también derriba al que lo devuelve (zonePush)
    if (!this.m.net && !this.m.doubles && (who === 'player' || who === 'bot')) this.m.zoneCtl.setZonePushOn(this.m.zone.active(who) ? (who === 'player' ? 'bot' : 'player') : null);
    if (who === 'bot' && this.m.net2host) {
      this.m.shot.setNetHitPending(true); // el saque de un bot del host: el invitado lo ve (golpe a = el bot)
      this.m.shot.setNetHitA(this.m.rivalActors.indexOf(this.m.bot) + 1);
      if (exact) this.m.shot.setNetHit({ ...this.m.shot.netHit, serveExact: true }); // el invitado ve su aviso rojo
    }
    this.m.state.setBounces(0, 'executeServe');
    this.m.state.setServing(true, 'executeServe');
    this._serveLet = false;
    this.m.state.setPhase('rally', 'executeServe');
    if (who === 'player') this.m.ai.onPlayerHit(quality === 'perfect');
    else this.m.ai.onBotHit();
    // potencia real del saque (la velocidad que lleva) para el efecto de impacto
    const mult = qMult * (kind === 'spin' ? SERVE.spinSpeedMult : 1);
    // el saque NORMAL del rival (no exacto) con un impacto mediano: saque-impacto sí, pero sin el tamaño ni la estela
    // de los saques más fuertes (el tutorial lo da siempre por perfecto y salía al máximo)
    const serveFxLevel = clamp((mult - 0.8) / 0.6, 0, 1);
    this.m.hitFxCtl.hitFx(s.x, s.y, s.z, false, who !== 'player' && !exact ? Math.min(serveFxLevel, 0.45) : serveFxLevel, false, undefined, 'ball-saque-1');
    if (exact) this.m.hitFxCtl.powerServeFx(s.x, s.y, s.z, who === 'player'); // saque EXACTO: sprite + partículas
    // ¡SAQUE PERFECTO! = el del aviso ROJO (exacto y
    // rápido: serveIsRed). Los demás saques de la ventana azul solo dejan el anillo, sin texto, sonido ni la misión
    const red = this.serveIsRed(exact);
    if (quality === 'perfect') this.m.hitFxCtl.perfectFx(s.x, s.y, s.z, direct, bigSpin, red);
    // Perfect Timing en el saque: el saque YA tiene su ventana perfecta y su bonus (SERVE.speed); aquí solo
    // se suma el feedback común (sonido + vibración), sin más potencia (evita acumular bonificaciones)
    // sigue aunque el PERFECTO del peloteo esté apagado: el perfecto queda en el saque y el SMASH
    if (quality === 'perfect' && who === 'player' && red) {
      vibrate(TIMING.fx.vibrateMs);
      if (TIMING.fx.sound) perfectSound(this.m);
      this.m.tutMission('tPerfect'); // misión "Saque PERFECTO"
    }
    if (who === 'player' && devFlagOn('dev.timingDebug')) console.info(`[timing] saque ${kind} calidad=${quality} vel=${speed.toFixed(0)} z=${s.z.toFixed(0)}`);
    this.announceServeSpeed(exact); // el que saca (tú, el aliado o el bot) y el que recibe ven la velocidad
  }

  /**
   * Aviso lateral con la VELOCIDAD DEL SAQUE ("SAQUE 182 KM/H", número y borde amarillo / verde / rojo según sea leve / bueno /
   * fuerte; config.ts SERVE_KMH). Sale al golpear el saque, en los tres casos: el tuyo y el del bot (executeServe) y el del rival online (se mide la
   * pelota que llega en su golpe, igual en los dos teléfonos). No sale en los saques que no pasan (al aire, a la red).
   */
  /** km/h del saque que acaba de salir (la pelota) */
  serveKmh() {
    const s = this.m.ball.s;
    return Math.round(Math.hypot(s.vx, s.vy) * SERVE_KMH.perUnit);
  }

  /** saque del aviso ROJO = saque PERFECTO: exacto (justo en lo más alto) y desde SERVE_KMH.strong (200 km/h) */
  serveIsRed(exact?: boolean) {
    return exact === true && this.serveKmh() >= SERVE_KMH.strong;
  }

  announceServeSpeed(exact?: boolean) {
    if (this.m.tut.serveSpeedHidden()) return; // nivel 9, P1: sin el aviso de la potencia del saque (foco en la instrucción)
    const kmh = this.serveKmh();
    const C = SERVE_KMH.colors;
    // ROJO solo con el saque EXACTO; los demás, como mucho verde. Sin dato (rival online con versión vieja), por km/h
    // el ROJO pide las DOS cosas: saque EXACTO y al menos SERVE_KMH.strong (200 km/h).
    // Un saque normal exacto ronda 180 km/h (SERVE.speed.normal + extra × 0,9^perfectCurve): queda VERDE; el rojo es para el directo / con efecto exactos
    const strongOk = kmh >= SERVE_KMH.strong;
    const color = exact === true ? (strongOk ? C.strong : C.good) : exact === false ? (kmh >= SERVE_KMH.good ? C.good : C.light) : strongOk ? C.strong : kmh >= SERVE_KMH.good ? C.good : C.light;
    // un momento después del golpe: la cuenta atrás del saque se está yendo del mismo sitio
    this.m.time.delayedCall(SERVE_KMH.delayMs, () => this.m.sys.isActive() && this.m.phase !== 'over' && !this.m.noSideNotices() && showServeSpeedNotice(this.m, kmh, color, SERVE_KMH.holdMs));
  }

  /** Velocidad mínima del saque del rival para que su vuelo no suba más que BOT_SERVE_MAX_APEX (sin globos). */
  noLobServeSpeed(s: BallState, tx: number, ty: number, speed: number, margin: number): number {
    // TOPE: antes la velocidad podía subir hasta 2,26 veces (14 pasos de ×1,06) cuando el golpe salía bajo (saque flojo o muy pronto):
    // un saque "flojo" salía más rápido que uno perfecto del jugador. Ahora no pasa del 25 % sobre el suyo ni de 1,25 × SERVE_SPEED, y nunca
    // por debajo de su velocidad normal. Si con ese tope aún sube un poco más, se acepta un vuelo algo alto antes que un cañonazo.
    const cap = Math.max(speed, Math.min(speed * 1.25, SERVE_SPEED * 1.25));
    let sp = speed;
    for (let i = 0; i < 14; i++) {
      const t = { ...s };
      aimShot(t, tx, ty, sp, margin, SERVE_MAX_STRETCH);
      const apex = t.z + (t.vz > 0 ? (t.vz * t.vz) / (2 * GRAVITY) : 0);
      if (apex <= BOT_SERVE_MAX_APEX || sp >= cap) break;
      sp = Math.min(cap, sp * 1.06);
    }
    return sp;
  }

  /** El jugador tiene SERVE.timeLimit segundos para sacar; los últimos 3 se muestran. Al agotarse: falta. */
  tickServeClock(dt: number) {
    const st = this.m.serveCtl.state;
    if (this.serveAutoOnce) {
      if (this.m.phase !== 'toss' && this.m.phase !== 'serve') this.serveAutoOnce = false;
      else if (this.m.phase === 'toss' && st === 'AIMING' && this.m.ball.s.vz <= 0) {
        this.serveAutoOnce = false;
        this.onServeButton(this.m.serveCtl.kind ?? 'normal');
      }
    }
    // con la pelota ya lanzada ('toss') el reloj se PAUSA: lanzar en el último segundo ya no da falta por
    // tiempo con la pelota en el aire; si la atrapas (catchBall → 'serve') sigue contando desde donde iba
    const counting = !this.m.tut.serveHeld() && !this.m.guideServeLesson() && this.serveClock > 0 && this.m.meServes && this.m.phase === 'serve' && st !== 'SWING' && st !== 'SERVE_RESULT';
    if (!counting) {
      this.m.serveClockText.setVisible(false);
      this.m.board?.setInfo(null);
      this.m.serveCountdown.hide();
      return;
    }
    this._serveClock -= dt;
    if (this.serveClock <= 0) {
      this._serveClock = 0;
      this.m.serveClockText.setVisible(false);
      this.m.board?.setInfo(null);
      this.m.serveCountdown.final('TIEMPO'); // en el mismo aviso lateral de la cuenta atrás (antes, cartel al centro)
      if (this.m.net2 && !this.m.net2host) this.m.net?.sendAction('serve-timeout'); // 2v2 online: el host juzga la falta (aquí no se lanzó nada que él vea)
      // nivel 2, P1, SEGUNDO saque: sin falta por tiempo; saca solo (lanza y golpea en lo alto)
      // también en los puntos guiados donde sacas tú (globo del nivel 2; cortita y remate del nivel 3): no descoordina el tutorial
      if (this.m.faults > 0 && this.m.tut.autoServeOnFault()) {
        this.serveAutoOnce = true;
        this.onServeButton('normal', true);
        return;
      }
      this.tossFault();
      return;
    }
    // cuenta atrás del saque (5..1): solo en el aviso lateral. la píldora bajo el marcador queda SOLO con "JUEGO N":
    // ya no dice "SACA EN n" (ni otros datos)
    const n = Math.ceil(this.serveClock);
    if (n <= 5) {
      this.m.serveCountdown.show(n); // aviso lateral (donde sale DOBLE FALTA): 5-4 naranja, 3-2 rojo, 1 todo rojo
    }
  }

  /** La pelota lanzada baja sin que se golpee: el servidor la atrapa y puede lanzarla de nuevo (sin falta). */
  catchBall() {
    // en red, el lanzamiento del rival lo resuelve su teléfono (llega 'catch')
    if (this.m.net && this.m.netRival.netRemoteServes() && !this.m.netApplying) return;
    if (this.m.net && this.m.meServes) this.m.net.sendAction('catch');
    this.m.serveCtl.reset();
    this.serveContactDone = false;
    this.m.state.setPhase('serve', 'catchBall');
    this.srvActor().ch.resetPose();
    this.m.serveAim.setVisible(false);
    if (this.m.meServes) this.setServeUi(true);
    else if (this.m.simBots && this.m.server === 'bot' && !this.m.net2Ctl.botRemote) { // (19-12-2026) el rival humano saca desde su teléfono
      this.m.botPlan = this.m.botDriver.planBotServe();
      this.m.brain.serveWait = 0.5;
    }
    this.m.ballFlight.holdBall();
  }

  /** Falta de saque sin golpe válido: la pelota cae sin golpearse (golpe en vacío) o se acabó el tiempo. */
  tossFault() {
    // 1v1 online: la falta del LANZAMIENTO (golpe en vacío / tiempo) la juzga SOLO el teléfono que
    // saca. Antes el que recibe también la juzgaba con su copia del lanzamiento: los dos mandaban 'fault', cada uno aplicaba la
    // suya y la del otro (= DOBLE FALTA falsa) y, como la 2.ª llegaba por la red, nadie mandaba el PUNTO al servidor: su marcador
    // quedaba un punto atrás y el partido no se cerraba (terminó por desconexión).
    if (this.m.net && !this.m.net2 && !this.m.meServes && !this.m.netApplying) return;
    this.setServeUi(false);
    this.hideServeHint();
    this.m.serveAim.setVisible(false);
    this.m.serveCtl.state = 'SERVE_RESULT';
    this.m.state.setServing(true, 'tossFault');
    // NO se usa el setter: en red marcaría un golpe pendiente y se enviaría al rival un HIT FANTASMA (la pelota ni se
    // golpeó). El rival lo aplicaría como un saque real y juzgaría esa pelota, sumando puntos extra. La falta se avisa
    // sola (netGate → 'fault' / 'point') desde serviceFault.
    this.m._lastHitter = this.m.server;
    this.m.state.setPhase('rally', 'tossFault');
    this.m.netForceAuthority = this.m.meServes;
    this.serviceFault();
    this.m.netForceAuthority = false;
  }

  /** Let: la pelota rozó la cinta de la red y cayó en el cuadro. Se repite el saque sin falta. */
  serveLetCall() {
    if (this.m.netLink.netGate('let')) return;
    this._serveLet = false;
    this.m.netNextSecond = this.m.faults > 0;
    this.m.state.setPhase('pointover', 'serveLetCall');
    this.m.sideNotice('Let', 0xff9a1f, 1000);
    this.m.time.delayedCall(1000, () => this.m.pointsCtl.startPoint(this.m.faults > 0));
  }

  /**
   * Destino mientras se apunta (solo el jugador que saca): el cuadro de saque dividido en sus 6 zonas, la elegida
   * resaltada, y el punto de bote.
   */
  renderServeAim() {
    const g = this.m.serveAim;
    const ctl = this.m.serveCtl;
    const on = this.m.meServes && this.m.phase === 'toss' && (ctl.state === 'TOSS' || ctl.state === 'AIMING');
    g.clear();
    g.setVisible(on);
    if (!on || !ctl.kind) return;
    const aim = this.playerServeAim(ctl.kind);
    const b = this.m.serveBox;
    // el cuadro del jugador va de la red (x0) a la línea de saque (x1); columnas en y (izquierda = y0)
    const xm = (b.x0 + b.x1) / 2;
    const y3 = (b.y1 - b.y0) / 3;
    const cx0 = aim.zone.row === 'short' ? b.x0 : xm;
    const cy0 = b.y0 + y3 * (aim.zone.col + 1);
    g.fillStyle(0xffd23f, 0.35).fillPoints([this.m.P(cx0, cy0), this.m.P(cx0, cy0 + y3), this.m.P(cx0 + (xm - b.x0), cy0 + y3), this.m.P(cx0 + (xm - b.x0), cy0)], true);
    g.lineStyle(2, 0xffffff, 0.45);
    g.lineBetween(this.m.P(xm, b.y0).x, this.m.P(xm, b.y0).y, this.m.P(xm, b.y1).x, this.m.P(xm, b.y1).y);
    for (const yy of [b.y0 + y3, b.y0 + y3 * 2]) g.lineBetween(this.m.P(b.x0, yy).x, this.m.P(b.x0, yy).y, this.m.P(b.x1, yy).x, this.m.P(b.x1, yy).y);
    // (sin el aro del punto de bote: basta el cuadro resaltado)
  }

  /** Falta de saque: segundo saque, o doble falta = punto del rival. */
  serviceFault() {
    if (this.m.phase !== 'rally' || !this.m.serving) return;
    // en red: la doble falta se avisa solo como PUNTO (lo envía pointTo); la primera, como falta
    if (this.m.faults + 1 < 2 && this.m.netLink.netGate('fault')) return;
    if (this.m.faults + 1 >= 2 && this.m.net && !this.m.netApplying && !(this.m.net2host || this.m.netForceAuthority || this.m.lastHitter === 'bot')) return; // (2v2 online: el host juzga todo, también el saque del invitado)
    this.m.state.setServing(false, 'serviceFault');
    // nivel 2, P2 (lección del SAQUE CON EFECTO): fallar no suma falta ni da el punto; se repite el saque
    if (this.m.guide === 'spin' && this.m.score.played === 1) {
      this.m.state.setPhase('pointover', 'serviceFault');
      const h0 = this.m.headPos(this.srvActor());
      this.m.popText(h0.x, h0.y - 10, 'REPITAMOS EL PUNTO', '#ffc42e', 36);
      this.m.time.delayedCall(1100, () => this.m.pointsCtl.startPoint(false));
      return;
    }
    this.m.state.addFault('serviceFault');
    if (this.m.lastHitter === 'bot') this.m.botServeFaults++; // tope de faltas del rival por partido
    const receiver: Who = this.m.lastHitter === 'player' ? 'bot' : 'player';
    if (this.m.faults >= 2) {
      this.m.pointsCtl.pointTo(receiver, 'DOBLE FALTA', '#ff7a85');
      return;
    }
    this.m.state.setPhase('pointover', 'serviceFault');
    this.m.netNextSecond = true;
    // FALTA sobre quien sacó (como el ¡PERFECTO!), no en un cartel al centro
    const srv = this.srvActor(); // quien sacó (2v2 online: puede ser el compañero)
    const h = this.m.headPos(srv);
    this.m.popText(h.x, h.y - 10, 'FALTA', '#ffc42e', 36);
    this.m.time.delayedCall(1100, () => this.m.pointsCtl.startPoint(true));
  }

  /**
   * REGLA DEL SAQUE: nadie lo devuelve antes del bote (checkHits ya no deja golpear mientras serving) y, si la pelota
   * del saque TOCA el cuerpo de alguien del equipo que recibe antes de botar (en 2v2 suele ser el que está en la red), el punto es del que saca.
   * Usuario, rival bot y rival online. En red lo decide netGate dentro de pointTo: en 1v1, el teléfono del que recibe; en 2v2, el host.
   */
  checkServeBodyTouch() {
    const s = this.m.ball.s;
    const server = this.m.lastHitter;
    if (!server || this.m.phase !== 'rally' || this.m.bounces > 0) return;
    if (server === 'player' ? s.x <= NET_X : s.x >= NET_X) return; // aún no pasó al lado del que recibe
    if (s.z > SERVE_BODY.z) return;
    const team = server === 'player' ? (this.m.doubles ? this.m.rivalActors : [this.m.bot]) : this.m.doubles && this.m.ally ? [this.m.player, this.m.ally] : [this.m.player];
    for (const a of team) {
      if (a.vanished) continue;
      if (Math.hypot(s.x - a.x, (s.y - a.y) * 1.25) > SERVE_BODY.r) continue;
      this.m.pointsCtl.pointTo(server, '¡SAQUE AL CUERPO!', server === 'player' ? '#8fd0ff' : '#ff9aa3');
      return;
    }
  }

  serveLockHint(): false {
    const h = this.m.headPos(this.m.player);
    this.m.popText(h.x, h.y, 'Después del resto', '#cfe0ff', 22);
    return false;
  }
}
