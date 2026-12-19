/**
 * TEMA: el VUELO de la pelota en cada cuadro (etapa 'pelota', #15): en la mano o botando antes del saque (holdBall), el
 *       lanzamiento del saque, la pelota del fin del partido, y en el punto los subpasos de la física (red, botes, golpes, pared).
 * NO HACE: decidir el punto (rally/PointsCtl), los golpes (rally/HitsCtl.checkHits), el saque (rally/ServeFlowCtl): solo los llama.
 * ESTADO PROPIO (private): netCrossing (cruce de la red del subpaso).
 * ESCRIBE COMPARTIDO: m.ball (s, visible), m.ballHidden, m.contactClock, m.rallyOutMarkPending, m.dropZeroCameBack, m.dropZeroBack,
 *          serveLet / serveNetLoss por sus setters (ServeFlowCtl), netBallCatch por su setter (NetRivalCtl).
 * LEE: m.phase, m.serving, m.remateCine, m.botRemate, m.cineLock, m.tut (ganchos), holds del DEFENSIVO (userDef, botDriver, red).
 * ETAPA del cuadro: 'pelota' (#15); devuelve 'stop' si una cinemática toma el cuadro (cineLock).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔.
 */
import type { MatchScene } from '../../MatchScene';
import { GRAVITY, SERVE } from '../../../config';
import { type NetCrossing, stepBall } from '../../../objects/Ball';
import { APEX_T } from '../../../logic/ServeController';
import { REMATE } from '../../../logic/LobSmash';
import { SERVE_CUE_S, G5_RING_FROM, FLIGHT_MAX_S } from '../constants';
import { type Who } from '../types';
import { type Frame } from '../frame';

export class BallFlightCtl {
  constructor(private readonly m: MatchScene) {}
  private readonly netCrossing: NetCrossing = { y: 0 };

  /** etapa 'pelota' — A.3 #15: pelota por fase; ⛔ si queda una cinemática bloqueando (cineLock) */
  stageBall(f: Frame): 'stop' | void {
    const { dt, remateAtFrameStart } = f;
    const pl = f.pl;
    const bt = f.bt;
    // --- pelota
    // sacador quieto antes de lanzar: bota la pelota (hojas nuevas de NXO); moviéndose no
    const srvA = this.m.serveFlow.srvActor();
    // al empezar el partido (presentación + entrada caminando) nadie tiene la pelota ni la bota: aparece al tener
    // el control del personaje
    const intro = this.m.phase === 'intro' || this.m.entering;
    // y antes de lanzar para sacar la pelota tampoco se dibuja (se veía flotando): aparece al presionar para lanzar (fase 'toss').
    // Vale para el usuario, el bot y el rival online (su 'toss' pasa por beginToss); si se atrapa o falla el lanzamiento, vuelve a ocultarse.
    const hideBall = intro || this.m.phase === 'serve' || this.m.skyCtl.skyBallHidden; // (¡A LAS ESTRELLAS!: la pelota se fue con él)
    if (hideBall !== this.m.ballHidden) {
      this.m.ballHidden = hideBall;
      this.m.ball.setVisible(!hideBall);
    }
    // nadie bota la pelota antes de sacar: reposo normal con la pelota en la mano
    pl.ch.setServeIdle(false);
    bt.ch.setServeIdle(false);
    if (this.m.phase === 'serve' || this.m.phase === 'intro') {
      this.holdBall();
      const bz = this.m.phase === 'serve' ? srvA.ch.serveBounceBall() : null;
      // la pelota del juego rebota sincronizada con la mano del clip (en la mano izquierda, al otro lado de la raqueta)
      if (bz !== null) {
        // altura y lado de la mano del clip de bote (NxoActor.serveBounceBall)
        this.m.ball.s.z = bz.z;
        // dy ya viene con el signo de la pantalla (negativo = izquierda de la imagen), igual para el usuario y el rival
        this.m.ball.s.y = srvA.y + bz.dy;
      } else this.m.ball.s.z = 62 + Math.sin(this.m.time.now / 150) * 4;
    } else if (this.m.phase === 'toss') {
      const srv = this.m.serveFlow.srvActor();
      const s = this.m.ball.s;
      const ctl = this.m.serveCtl;
      s.x = srv.x + srv.dir * 10;
      // la pelota sube RECTA desde la mano (sin moverse de lado) y vuelve a bajar por el mismo sitio; el sacador se ajusta
      // un poco hacia ella al golpear (serveJump), no la pelota hacia la raqueta
      s.y = srv.y + this.m.tossFromDy;
      // nivel 2, P1: en lo más alto del saque, pausa (tú y la pelota) para leer que puedes apuntar a 6 zonas; luego sigue
      // P2: la pausa llega mientras sube, ANTES del destello (la pelota no queda blanca). P3: ya con el destello, justo
      // antes de lo más alto (lo que tarda la raqueta): al golpear tras la pausa, el contacto cae en lo más alto = el saque más rápido
      const aimFrozen = this.m.tut.tossPaused(srv, s, ctl); // pausas del lanzamiento del saque de los niveles 1 y 2
      const ev = aimFrozen ? null : stepBall(s, dt); // en la pausa: pelota (y tiempo del saque) quietos
      if (aimFrozen) { /* pausa del nivel 2 */ }
      else if (ev === 'bounce') this.m.serveFlow.tossFault(); // golpe en vacío: la pelota cayó al suelo
      else if (ctl.state === 'AIMING' && s.vz < 0 && s.z <= SERVE.catchZ) this.m.serveFlow.catchBall(); // no la golpeó: la atrapa y reintenta
      else {
        const tev = ctl.tick(dt);
        if (((this.m.simBots && this.m.server === 'bot' && !this.m.net2Ctl.botRemote) || this.m.allyServes) && ctl.state === 'AIMING' && ctl.t >= this.m.botPlan.pressAt && !this.m.tut.botServeHeld()) this.m.serveFlow.beginSwing(); // nivel 1: golpea al terminar los pasos
        // el botón elegido se ilumina en azul neón mientras dura la ventana de saque perfecto
        if (this.m.meServes && ctl.kind) (ctl.kind === 'normal' ? this.m.serveNormalBtn : this.m.serveSpinBtn).setCue(ctl.windowOpen());
        // la pelota BLANCA 0,5 s en lo más alto (APEX_T ± SERVE_CUE_S / 2): golpear entonces = el saque más fuerte (normal, efecto o directo)
        this.m.ball.setServeCue(this.m.meServes && (ctl.state === 'TOSS' || ctl.state === 'AIMING') && Math.abs(ctl.t - APEX_T) <= SERVE_CUE_S / 2);
        if (tev === 'contact') this.m.serveFlow.executeServe();
      }
    } else if (this.m.phase === 'over' && this.m.finaleBall) {
      this.m.pointsCtl.stepFinaleBall(dt);
    } else if (this.m.phase === 'over') {
      // fin del partido: la pelota sigue botando (y rebotando en la pared, sin puntuar) hasta pararse;
      // antes se congelaba donde estaba y a veces quedaba pegada a la pared. Los personajes siguen en su victoria / derrota
      for (let i = 0; i < 3; i++) {
        const px = this.m.ball.s.x;
        stepBall(this.m.ball.s, dt / 3);
        this.m.pointsCtl.checkBackWall(px);
      }
    } else if ((this.m.phase === 'rally' || this.m.phase === 'pointover') && !this.m.guidedServeRestHeld && !this.m.tut.ballFrozen()) {
      const sub = 3;
      // golpe del rival que llegó tarde: la pelota recupera el atraso que falta corriendo un poco más rápido unos
      // fotogramas (máx. +60 %), con la física normal (botes y red incluidos), en vez de saltar de golpe hasta 250 ms hacia adelante
      const remate = this.m.remateCine ?? this.m.botRemate;
      const holdAt = this.m.remateCine && this.m.tut.remateRingPause() ? G5_RING_FROM : REMATE.contactAt;
      let ballDt = remate ? Math.min(dt, Math.max(0, remate.T * holdAt - remate.t)) : dt;
      if (remate && remate !== remateAtFrameStart) ballDt = 0;
      // DEFENSIVO: la pelota queda quieta mientras dura su animación (la tuya, o la del rival en red por 'ball-hold')
      if (this.m.userDef.defHeld() || (!this.m.net2 && this.m.phase === 'rally' && performance.now() < this.m.netBallHoldUntil)) ballDt = 0;
      if (this.m.net2 && this.m.net2Ctl.mateRemating) ballDt = 0; // (18-12-2026) 2v2: tu compañero está en su REMATE (Net2Ctl)
    // ALAS DE FUEGO: la pelota quieta mientras te preparas para saltar
    if (this.m.phase === 'rally' && performance.now() < this.m.prepBallHoldUntil) ballDt = 0;
    if (this.m.userDef.pickupBallHold()) ballDt = 0; // DEFENSIVO pedido mientras recoge la raqueta
      const botHeld = this.m.botDriver.botDefHeld();
      if (botHeld) ballDt = 0;
      if (!remate && this.m.lastHitter === 'player' && (this.m.netRemateOn || performance.now() < this.m.netRemateHoldUntil)) ballDt = Math.min(ballDt, this.m.netRemotePowers.netRemateBallLeft()); // SUPER SMASH del rival en red
      if (!remate && this.m.netRival.netBallCatch > 0 && this.m.lastHitter === 'bot') {
        const extra = Math.min(this.m.netRival.netBallCatch, dt * 0.6);
        this.m.netRival.setNetBallCatch(this.m.netRival.netBallCatch - (extra));
        ballDt += extra;
      } else this.m.netRival.setNetBallCatch(0);
      this.capFlight();
      for (let i = 0; ballDt > 0 && i < sub; i++) {
        const px = this.m.ball.s.x;
        const pvx = this.m.ball.s.vx;
        const crossing = this.netCrossing;
        const ev = stepBall(this.m.ball.s, ballDt / sub, crossing);
        // red visual: pega en la malla (ondula + golpe sordo) o roza la cinta por encima (vibra + "tic")
        if (ev === 'net') this.m.netView.hit(this.m.ball.s.y, this.m.ball.s.z, pvx);
        else if (crossing.clearance !== undefined && crossing.clearance <= SERVE.letBand) {
          this.m.netView.brush(crossing.y, Math.hypot(this.m.ball.s.vx, this.m.ball.s.vy));
          if (this.m.serving && this.m.phase === 'rally' && !this.m.doingGuidePoint()) this.m.serveFlow.setServeLet(true);
        }
        this.m.defEvoCtl.onSubstep(px, pvx); // la devolución evolucionada pega en la red
        this.m.contactClock = this.m.simClock + ((i + 1) * dt) / sub; // instante del contacto si golpea en este subpaso
        if (ev === 'bounce' && this.m.rallyOutMarkPending) {
          this.m.rallyOutMarkPending = false;
          // En online el punto oficial puede llegar antes que el bote local.
          if (this.m.phase === 'pointover') this.m.pointsCtl.outMark(this.m.ball.s.x, this.m.ball.s.y);
        }
        if (this.m.phase !== 'rally') {
          // DROP SHOT 0 que ya dio el punto: en su siguiente bote la pelota queda sin efectos (antes seguía blanca, porque
          // con el punto terminado los botes no pasan por handleBounce)
          if (ev === 'bounce' && this.m.dropZeroCameBack) {
            this.m.dropZeroCameBack = false;
            this.m.ball.setMaxCharge(false);
            this.m.ball.clearTrail();
            this.m.ball.setKind('normal');
          }
          this.m.pointsCtl.checkBackWall(px); // punto ya decidido: la pelota también rebota en la pared (sin puntuar)
          continue;
        }
        // saque golpeado bajo (va a la red): antes era PUNTO directo aunque fuera el 1.er servicio (parecía
        // doble falta al sacar apurado en los últimos segundos). Ahora es FALTA como cualquier saque a la red: queda el 2.º servicio
        if (ev === 'net' && this.m.serving) {
          if (this.m.serveFlow.serveNetLoss) this.m.serveFlow.setServeNetLoss(false);
          this.m.serveFlow.serviceFault();
        }
        else if (ev === 'net' && this.m.dropZeroBack && this.m.lastHitter === this.m.dropZeroBack) {
          // el DROP SHOT 0 de vuelta pega en la red: igual es punto de quien lo tiró (el rival no la devolvió)
          const w = this.m.dropZeroBack;
          this.m.dropZeroBack = null;
          this.m.ball.setMaxCharge(false); // sin el brillo del máximo al ganar el punto
          this.m.pointsCtl.pointTo(w, '¡DROP SHOT 0!', w === 'player' ? '#bfffe0' : '#ff9aa3');
        } else if (ev === 'net' && this.m.lastHitter) {
          const rec: Who = this.m.lastHitter === 'player' ? 'bot' : 'player';
          this.m.pointsCtl.pointTo(rec, '¡RED!' /* sin 'TIEMPO ·' */, '#ff7a85');
        } else if (ev === 'bounce') this.m.pointsCtl.handleBounce();
        if (this.m.phase === 'rally') this.m.hitsCtl.checkHits();
        if (this.m.phase === 'rally') this.m.pointsCtl.checkDropZeroBack();
        this.m.pointsCtl.checkBackWall(px); // después de los golpes: si el rival llegaba, ya devolvió
        if ((!remate && (this.m.remateCine || this.m.botRemate)) || this.m.cineLock || this.m.guidedServeRestHeld || this.m.tut.ballPaused()) break;
      }
      // pelota retenida por el DEFENSIVO del bot: los golpes se miran igual (el bot golpea al llegar)
      if (botHeld && this.m.phase === 'rally') this.m.hitsCtl.checkHits();
      this.m.userDef.updateDashHit(dt);
      if (this.m.cineLock) return 'stop';
    }
  }

  /** `rivalLeft`: el RIVAL humano se rindió o se fue (1v1 online): EXP 95 si ganaste al menos un juego, si no 0 */
  /**
   * TOPE DE VUELO para cualquier golpe: si la pelota
   * va subiendo y tardaría más de FLIGHT_MAX_S en caer, se rehace el vuelo para caer en el MISMO punto en FLIGHT_MAX_S (arco más bajo).
   * Vale para todos (tú, bots, aliado, rival online: cada teléfono hace la misma cuenta con la misma pelota).
   */
  capFlight() {
    const s = this.m.ball.s;
    if (!(s.vz > 0) || s.z < 0) return;
    const g = s.g ?? GRAVITY;
    const T = (s.vz + Math.sqrt(s.vz * s.vz + 2 * g * Math.max(0, s.z))) / g;
    if (!(T > FLIGHT_MAX_S)) return;
    const lx = s.x + s.vx * T;
    const ly = s.y + s.vy * T;
    const Tn = FLIGHT_MAX_S;
    s.vx = (lx - s.x) / Tn;
    s.vy = (ly - s.y) / Tn;
    s.vz = (0.5 * g * Tn * Tn - Math.max(0, s.z)) / Tn;
    this.m.diag?.log('lob-cap', { t: Math.round(T * 1000), hitter: this.m.lastHitter ?? '-' });
  }

  holdBall() {
    const srv = this.m.serveFlow.srvActor();
    const s = this.m.ball.s;
    s.x = srv.x + srv.dir * 10;
    // NET de frente lanza con la mano libre a la derecha de la pantalla en ambos saques.
    const tossSide = srv.dir < 0 && srv.ch.skinId === 'net' ? 1 : srv.ch.facing;
    s.y = srv.y + tossSide * 28;
    s.z = 62;
    s.vx = s.vy = s.vz = 0;
    s.g = undefined;
  }
}
