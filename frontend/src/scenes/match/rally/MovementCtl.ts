/**
 * TEMA: el MOVIMIENTO de los personajes en cada cuadro: etapa 'jugador' (#11: joystick, inercia, bloqueos, guardia) y etapa
 *       'rival' (#12: rival online por red, o el bot con su cerebro BotBrain, su DEFENSIVO al arrancar, su carrera y su carga).
 * NO HACE: golpes (rally/HitsCtl), el cerebro del bot (ai/BotBrain), los DEFENSIVOS del usuario (powers/UserDefensiveCtl), la red
 *          (net/*): solo los llama en el orden del cuadro (match/frame.ts).
 * ESTADO PROPIO (private): stunLockOn.
 * ESCRIBE COMPARTIDO: posición y animación de m.player y m.bot, m.motion, m.lastDir / lastDirAt / vertDir / vertSince, m.remateRecover,
 *          m.ai.speed (se cambia y se restaura dentro de la etapa), m.botDashFx, m.botDefTry, m.botRun / botRunTo, f.pl, f.bt, f.frozen.
 * LEE: m.phase, m.ball, m.zone, m.tut (ganchos), m.serveCtl, m.net / net2, m.duelFrozen, m.remate*, m.shot.dashHit, m.userDef,
 *      m.defHoldCtl.holds (pelota quieta del DEFENSIVO: el que golpeó no se mueve).
 * ETAPA del cuadro: 'jugador' (#11) y 'rival' (#12).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (por red: netBotTick / net2Tick).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { HIT_MAX_Z, NET_X, PLAYER_SPEED, SERVE } from '../../../config';
import { VIEW, project } from '../../../view/projection';
import { skidMarksFx } from '../../../fx/ImpactFx';
import { ZONE } from '../../../logic/Zone';
import { MOTION, type MotionEvent, stepMotion, stopMotion } from '../../../logic/PlayerMotion';
import { dashSfx, sfx } from '../../../fx/sfx';
import { RIVAL_REMATE_AIR_SPEED, BOT_WIDE_RUN, P_X, B_X, clamp, BOT_COMBO_RECOVER_MS, SHOT_HOLD_MS, READY_DIST } from '../constants';
import { type Frame } from '../frame';
import { Y_MIN, Y_MAX } from '../lane';

export class MovementCtl {
  constructor(private readonly m: MatchScene) {}
  /** los botones de habilidades están apagados por el aturdimiento del jugador */
  private stunLockOn = false;

  /** etapa 'jugador' — A.3 #11: movimiento del jugador */
  stagePlayer(f: Frame): 'stop' | void {
    const { dt, realDt } = f;
    // --- jugador
    const pl = this.m.player;
    f.pl = pl;
    // (16-12-2026, usuario) PELOTA QUIETA DEL DEFENSIVO: el rival retiene tu pelota con su DEFENSIVO → quedas quieto en tu cuadro hasta que la devuelve
    if (this.m.defHoldCtl.holds(pl)) {
      stopMotion(this.m.motion);
      f.frozen = true;
      this.m.chargeCtl.liveAbilityTick();
      return;
    }
    this.m.userDef.updateDashSprint(dt); // DASH sprint: el recorrido mueve al jugador (arranque / sprint / frenada)
    this.m.slowCtl.updateSlowDash(realDt); // TIEMPO LENTO: cámara lenta y zoom suave mientras corre
    this.m.userDef.updateShadowRun(dt); // SOMBRA: el clon corre al punto y al llegar cambias tu lugar con él
    // lo del tutorial va en this.tut.playerFrozen() (al final: todo es de solo lectura, el orden del || no cambia el resultado)
    const frozen =
      this.m.charging ||
      this.m.remateCine !== null || // REMATE: lo coloca bajo la pelota tickRemate
      this.m.remateRecover > 0 || // cae tras el golpe al aire del remate
      this.m.remateFall !== null || // SUPER SMASH: cae tras el golpe (lo mueve tickRemateFall)
      this.m.duelFrozen !== null || // tras el globo del duelo, ambos contendientes esperan la devolución o el punto
      pl.stun > 0 ||
      pl.vanished ||
      (this.m.shot.dashHit !== null && !this.m.shot.dashHit.sprint) || // DASH de teletransporte: se queda en el punto hasta devolver
      this.m.userDef.dashRun !== null || // DASH sprint: mientras corre lo mueve el sprint; al llegar queda libre
      this.m.phase === 'over' ||
      this.m.phase === 'pointover' || // quieto: su reacción al punto (ganado / perdido) no se corta
      this.m.phase === 'intro' ||
      (this.m.meServes && this.m.phase === 'toss') ||
      (this.m.meServes && this.m.phase === 'serve' && this.m.serveCtl.state !== 'POSITIONING') ||
      this.m.tut.playerFrozen(); // niveles 1-9: pausas, poses de carga, esperas del guion (TutorialDirector.playerFrozen)
    // al sacar (antes de lanzar) solo hay desplazamiento lateral dentro de la mitad de la línea de fondo
    const positioning = this.m.meServes && this.m.phase === 'serve' && this.m.serveCtl.state === 'POSITIONING';
    f.frozen = frozen;
    if (pl.stun > 0) pl.stun -= dt;
    // aturdido: habilidades apagadas hasta que termine (solo al entrar / salir del aturdimiento: no pisa otros bloqueos)
    if (pl.stun > 0 !== this.stunLockOn) {
      this.stunLockOn = pl.stun > 0;
      this.m.chargeCtl.syncAbilityLock();
    }
    this.m.chargeCtl.liveAbilityTick();
    if (this.m.remateRecover > 0) this.m.remateRecover -= dt;
    const raw = this.m.hitsCtl.inputVector();
    const v = frozen ? new Phaser.Math.Vector2() : positioning ? new Phaser.Math.Vector2(raw.x, 0) : raw;
    // la dirección para apuntar se lee aunque el jugador esté quieto cargando
    if (raw.lengthSq() > 0.09) {
      this.m.lastDir.copy(raw);
      this.m.lastDirAt = this.m.time.now;
    }
    // desde cuándo se mantiene el joystick arriba / abajo (para no confundir CORRER hacia la red con pedir un GLOBO).
    // Cargando, el joystick es solo para apuntar: cuenta como recién movido
    const vdir = raw.lengthSq() > 0.09 && Math.abs(raw.y) >= Math.abs(raw.x) ? Math.sign(raw.y) : 0;
    // venía CORRIENDO hacia la red (o atrás) con el joystick vertical mantenido y lo suelta: eso no es pedir un globo / cortita,
    // así que su última dirección no cuenta para el golpe (antes, soltar justo antes de pegar daba un semi globo)
    if (vdir !== this.m.vertDir && this.m.vertDir !== 0 && !this.m.charging && this.m.time.now - this.m.vertSince > SHOT_HOLD_MS) this.m.lastDirAt = -1e9;
    if (vdir !== this.m.vertDir || this.m.charging) {
      this.m.vertDir = vdir;
      this.m.vertSince = this.m.time.now;
    }
    this.m.chargeCtl.updateCharge(dt);
    // velocidad en pantalla (px/s): con inercia ligera (src/logic/PlayerMotion.ts) o instantánea (la de siempre)
    // recogiendo la raqueta: a media velocidad
    const maxSp = (pl.ch.pickingUp ? 0.5 : 1) * PLAYER_SPEED * (1 + this.m.passiveAgility) * (positioning ? SERVE.positionSpeed : 1) * (this.m.zone.active('player') ? ZONE.speedMult : 1) * this.m.evPlayerLava(dt); // EVENTOS: la lava frena
    const inertia = this.m.chargeCtl.inertiaOn();
    let motionEvt: MotionEvent = null;
    const prevMotionVx = this.m.motion.vx;
    const prevMotionVy = this.m.motion.vy;
    if (!inertia || frozen) stopMotion(this.m.motion); // congelado (carga, DASH, saque…): se para en seco, como antes
    else motionEvt = stepMotion(this.m.motion, v.x * maxSp, v.y * maxSp, maxSp, dt);
    const mvx = inertia ? this.m.motion.vx : v.x * maxSp;
    const mvy = inertia ? this.m.motion.vy : v.y * maxSp;
    // desplazamiento del paso: con inercia, el exacto del modelo (igual a cualquier FPS); sin ella, v·dt de siempre
    const ddx = inertia ? this.m.motion.dx : mvx * dt;
    const ddy = inertia ? this.m.motion.dy : mvy * dt;
    // pantalla -> cancha: arriba = hacia la red (+x), derecha = +y. Contra un borde, esa velocidad se anula.
    if (positioning) {
      const ny = pl.y + ddx;
      pl.y = clamp(ny, this.m.serveZone[0], this.m.serveZone[1]);
      if (pl.y !== ny) this.m.motion.vx = 0;
    } else {
      const nx = pl.x - ddy;
      const ny = pl.y + ddx;
      pl.x = clamp(nx, P_X[0], P_X[1]);
      pl.y = clamp(ny, Y_MIN, Y_MAX);
      if (pl.x !== nx) this.m.motion.vy = 0;
      if (pl.y !== ny) this.m.motion.vx = 0;
    }
    if (this.m.entering) {
      // entrada al empezar el partido: la animación (caminar) la lleva entranceWalk
    } else if (inertia) {
      const k = Math.hypot(mvx, mvy) / PLAYER_SPEED;
      pl.ch.setMoving(k > MOTION.moveMin, mvx, k); // ritmo de carrera = velocidad real
      if (motionEvt === 'skid') pl.ch.skid();
      else if (motionEvt === 'turn') pl.ch.brakeTurn(Math.sign(v.x));
    } else pl.ch.setMoving(v.lengthSq() > 0.01, v.x); // v.x: lado al que corre en pantalla (voltea la carrera)
    this.m.updateFacing(pl);
    if (motionEvt) {
      const p = this.m.view.actorProjection(pl);
      skidMarksFx(this.m, p.sx, p.sy + 2 * p.s, p.s, prevMotionVx, prevMotionVy, p.sy + 0.15 + (pl.depthBoost ?? 0), motionEvt === 'turn' ? 1.1 : 1);
    }
    // guardia con la raqueta atrás cuando la pelota viene hacia el jugador y ya está cerca
    const sb = this.m.ball.s;
    // nivel 9, P2, antes de la ULTI (g9St 'serve' / 'feed'): al ir a la pelota y esperarla sigues en REPOSO (idle,
    // movimientos-1), sin la guardia; en USA LA ULTI se congela el cuadro de ese reposo en que quedaste (antes cambiaba a la guardia)
    const readyOff = this.m.tut.readyPoseOff();
    pl.ch.setReady(
      (!readyOff && this.m.phase === 'rally' && this.m.lastHitter !== 'player' && sb.x < NET_X && sb.vx < 0 && !pl.vanished && sb.z < HIT_MAX_Z * 1.6 && this.m.reachDist(pl, sb) < READY_DIST) ||
      this.m.tut.readyPoseHeld(), // (02-12-2026, usuario) nivel 9, P2: en las pausas del ESPECIAL y de la ULTI sigue preparado y congelado (sin pasar a idle: ese cambio dejaba sprites sueltos)
    );
  }

  /** etapa 'rival' — A.3 #12: rival (red / bot); ai.speed se cambia y se restaura aquí dentro */
  stageRival(f: Frame): 'stop' | void {
    const { dt } = f;
    // --- bot
    const bt = this.m.bot;
    f.bt = bt;
    // en red el rival es el otro jugador: se mueve con su estado (sin IA)
    if (this.m.net2) {
      this.m.net2Ctl.net2Tick(dt); // el compañero (y, en el invitado, los 2 bots) llegan por red
      this.m.netLink.netPingTick();
      if (this.m.net2host) this.m.net2Ctl.net2SendBots();
      this.m.netDiag.diag2Tick(dt); // LOG del 2v2 online (LOG-PARTIDO en el servidor)
    }
    if (this.m.net && !this.m.net2) {
      this.m.netRival.netBotTick(dt);
      this.m.netLink.netSignalTick();
      this.m.netLink.netPingTick();
      this.m.netDiag.diagTick(dt);
    }
    else if (this.m.net2 && (!this.m.net2host || this.m.net2Ctl.botRemote)) {
      // invitado del 2v2: los bots los simula el host. (19-12-2026) host: el rival activo es un humano (lo mueve su teléfono: net2Tick)
    }
    else if (this.m.netBotFly && (this.m.netBotFly.actor ?? bt) === bt && this.m.netRemotePowers.netBotFlyTick(dt)) {
      // SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE del BOT en curso (botFly): su recorrido manda sobre la posición
      this.m.chargeCtl.setRivalChargeT(0);
      bt.ch.setCharging(false);
    }
    else {
      // movimiento del rival: lo decide el cerebro (src/ai/BotBrain.ts); aquí solo se aplica
      // ZONA del rival: más rápido mientras dure (se restaura tras el paso)
      // (16-12-2026, usuario) PELOTA QUIETA DEL DEFENSIVO: retienes su pelota con tu DEFENSIVO → el bot queda quieto en su cuadro hasta que la devuelves
      if (this.m.defHoldCtl.holds(bt)) return;
      const aiSpeed = this.m.ai.speed;
      // (16-12-2026) tu pelota llegará a la zona donde su DEFENSIVO la retiene: con él llega siempre (BotBrain: defHold / defReady)
      const botHold = this.m.phase === 'rally' && this.m.lastHitter === 'player' && this.m.ball.s.vx > 0 && this.m.botDriver.botHoldReachable();
      if (this.m.zone.active('bot')) this.m.ai.speed = aiSpeed * ZONE.speedMult; // el atributo 'speed' es ahora DERRIBAR (empujón), no velocidad
    // tras su COMBO el rival vuelve a la T despacio: parte al 35 % de su velocidad y la recupera en BOT_COMBO_RECOVER_MS
    const comboSlow = this.m.botComboSlowUntil - this.m.time.now;
    if (comboSlow > 0) this.m.ai.speed *= 1 - 0.65 * Math.min(1, comboSlow / BOT_COMBO_RECOVER_MS);
      this.m.ai.speed *= this.m.evBotLava(); // EVENTOS: la lava frena también al bot (se restaura tras el paso)
      if (bt.remateLanding) this.m.ai.speed *= RIVAL_REMATE_AIR_SPEED;
      if (bt.ch.pickingUp) this.m.ai.speed *= 0.5; // recogiendo la raqueta: a media velocidad
      // sin raqueta (ULTI recibida): pasado el aturdido corre a buscarla en vez de ir a por la pelota
      const botWaits = this.m.tut.botWaitsForPlayer();
      if (botWaits && bt.stun > 0) bt.stun = Math.max(0, bt.stun - dt);
      const duelFrozen = this.m.duelFrozen !== null;
      const fetch = !duelFrozen && this.m.phase !== 'over' && bt.racket && bt.stun <= 0 && !bt.vanished && !botWaits && !this.m.tut.racketFetchHeld() ? this.m.racketCtl.botFetchRacket(dt) : null;
      // REMATE del BOT: salta y se coloca bajo la pelota (sin el cerebro)
      const rem = !duelFrozen && this.m.botRemate ? { moving: false, dirX: 0, sprint: null, readyToToss: false } : null;
      // entrada al empezar el partido: el rival llega caminando (entranceWalk), sin el cerebro
      // REMATE planeado: va a pararse en el círculo del globo (botRemateSteer)
      const steer = !duelFrozen && !this.m.entering && !rem && !fetch ? this.m.botRemateCtl.botRemateSteer(dt) : null;
      const s = this.m.ball.s;
      const heldTarget = this.m.botDriver.botDefHeld() ? { x: clamp(s.x + 12, B_X[0], this.m.rivalWallLimit()), y: clamp(s.y - (s.y >= bt.y ? 14 : -14), Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN) } : undefined;
      const chaseTarget = heldTarget ?? (this.m.phase === 'rally' && this.m.lastHitter === 'player' && !this.m.serving && this.m.botDriver.rivalChasesOutside(s) ? {
        x: clamp(s.x + 15, B_X[0], this.m.rivalWallLimit()),
        y: clamp(s.y, Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN),
      } : undefined);
      // tras el punto ('pointover') el rival se queda quieto: su reacción (ganado / perdido) no se corta con la carrera
      // lo del tutorial: this.tut.botFrozen() (al final; todo es de solo lectura). g9cHold queda aquí: no lo limpia init y la
      // etapa corre en la presentación (antes del primer startPoint), así que fuera del tutorial puede traer un valor viejo
      const mv = duelFrozen || this.m.entering || (this.m.phase === 'over' && !!bt.racket) || (this.m.phase === 'pointover' && !fetch) || this.m.tut.botFrozen() ? { moving: false, dirX: 0, sprint: null, readyToToss: false } : rem ?? fetch ?? steer ?? this.m.brain.tick(bt, {
        dt,
        phase: this.m.phase,
        botServes: this.m.server === 'bot',
        servePositioning: this.m.serveCtl.state === 'POSITIONING',
        serveY: this.m.botServeY,
        ball: this.m.ball.s,
        noAbilities: this.m.serveLock || !!bt.racket || bt.ch.pickingUp || !!bt.remateLanding || !this.m.botDriver.botAbilityUnlocked('defensive') || this.m.tut.botAbilitiesOff() || this.m.lessonPractice(),
        freezeCooldowns: this.m.serveCooldownFrozen,
        returnTarget: this.m.serveReceiver === bt ? this.m.serveReturnTarget(bt, this.m.ai.speed) ?? this.m.serveFormation.get(bt) : undefined,
        chaseTarget,
        // no gasta el DEFENSIVO si no llega; con la pausa del DEFENSIVO (la pelota se queda quieta en su mitad de cancha), si la pelota
        // llega a esa zona, llega siempre
        defensiveEta: (from, to) => (this.m.botDriver.botHoldReachable() ? 0 : this.m.botDriver.botDefensiveEta(from, to)),
        // contra el bot decide su DEFENSIVO recién con la pelota en la zona de la pausa (antes lo lanzaba al salir tu golpe, a un punto previsto errado)
        // también en 2v2 (bots locales o del host) y para el DEFENSIVO
        // forzado contra tu ESPECIAL / SUPER SMASH: no antes de que la pelota pase la misma zona que el tuyo (DEF_HOLD_DEPTH). En 1v1 online el rival
        // es una persona: lo limita su propio teléfono (activateDash)
        // (16-12-2026, usuario) una pelota que NO llegará a esa zona (cortita, bota dos veces antes): decide apenas pasa la red (si no, nunca lo usaba)
        defReady: this.m.net && !this.m.doubles ? undefined : this.m.ball.s.x >= this.m.botDriver.botHoldZoneX() || (this.m.ball.s.x > NET_X && !botHold),
        defHold: botHold,
        keepDash: !!heldTarget,
      });
      this.m.ai.speed = aiSpeed;
      if (this.m.brain.lastDash) this.m.botDriver.botDefLogDecision();
      this.m.botDriver.botDefTraceTick();
      // DASH del rival: sprint hacia el punto previsto (la animación de siempre del sprint)
      // (Mai: DESTELLO = teletransporte al punto previsto, con la estela del destello del jugador)
      if (mv.sprint === 'start') {
        this.m.botDefTry = true; // si no llega a la pelota, avisa (pointTo)
        const dk = this.m.botKit.defensive;
        // con la pelota retenida, el DEFENSIVO va A LA PELOTA (no al punto previsto de su vuelo)
        const heldNow = this.m.botDriver.botDefHeld() ? { x: clamp(s.x + 12, B_X[0], this.m.rivalWallLimit()), y: clamp(s.y - (s.y >= bt.y ? 14 : -14), Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN) } : null;
        const target = heldNow ?? chaseTarget ?? this.m.ai.target;
        this.m.botDriver.botDefLog(`ARRANCA ${dk} hacia (${target.x.toFixed(0)}, ${target.y.toFixed(0)})${chaseTarget ? ' (pelota abierta)' : ''}`);
        if (dk === 'blink') this.m.botDriver.botBlink(bt, target);
        // (16-11-2026) el bot también sabe los otros defensivos: el mismo recorrido que se ve del rival online (netBotFly)
        else if (dk === 'shadow' || dk === 'jump' || dk === 'skate') this.m.botDriver.botFly(dk, bt, target);
        else {
          bt.ch.setSprint(true, target.y - bt.y);
          const h = this.m.headPos(bt);
          this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
          this.m.hitFxCtl.dustFx(bt.x, bt.y);
          // destello de arranque y sombras al correr: los mismos efectos que tu DASH
          const p = project(bt.x, bt.y);
          this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
          sfx(this.m, dashSfx(this.m.botKit.smash));
          this.m.botDashFx = { t: 0, ghosts: 0 };
          this.m.botDriver.sendBotDefensive(bt, { dirX: Math.sign(this.m.ai.target.y - bt.y), element: this.m.botKit.smash }, 'sprint-start'); // 2v2 online: el invitado lo ve
        }
      } else if (mv.sprint === 'end' && this.m.botKit.defensive === 'dash') {
        // llegó al punto: frenada de la hoja, como tu DASH; cortado lejos del punto: sigue corriendo
        bt.ch.setSprint(false, mv.dirX, !!mv.landed);
        this.m.botDashFx = null;
        this.m.botDriver.sendBotDefensive(bt, {}, 'sprint-end');
      }
      if (this.m.botDashFx) {
        const d = this.m.botDashFx;
        d.t += dt;
        if (d.ghosts < 3 && d.t >= 0.09 * (d.ghosts + 1)) {
          this.m.view.renderActorPose(bt);
          this.m.dashFx.ghost(bt.ch, d.ghosts, bt.ch.depth);
          d.ghosts++;
        }
        if (d.ghosts >= 3 || d.t > 1.4) this.m.botDashFx = null;
      }
      if (!this.m.entering && !this.m.botPoseLocked) bt.ch.setMoving(mv.moving && !bt.vanished && !bt.remateLanding && !this.m.rivalAgilityCtl.posing(bt), mv.dirX); // AGILIDAD: su estirada manda
      this.m.botRun.on = false; // (lo vuelve a encender steerBotToBall mientras el guion lo lleve)
      if (this.m.lastHitter !== 'player') this.m.botRunTo = null; // ya golpeó (o no hay tu pelota en juego): el próximo cálculo es nuevo
      if (mv.readyToToss && !(this.m.guide === 'first' && this.m.score.played === 0)) this.m.serveFlow.beginToss(this.m.botPlan.kind);
      this.m.updateFacing(bt);
      this.m.botDriver.botChargeTick(dt, mv.moving);
    }
  }
}
