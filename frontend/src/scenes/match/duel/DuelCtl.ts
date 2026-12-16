/**
 * TEMA: DUELO EN LA RED: cuándo empieza (duelCheck), arranque e intro (duelStart, duelIntroFrame / End), la cámara del duelo,
 * los aros y los toques (duelRingOn, duelTap, duelRounds, duelAutoHit), el juicio de cada ronda (duelApplyRound, duelDecide), la mira
 * y el globo final (duelAim, duelLaunchLob), el fin y el corte (duelEnd, duelAbort), la estirada del bot (botDuelLunge), el duelo del
 * rival online (netRemoteDuel*), los botones y el marcador del duelo y el botón de prueba (makeDuelTestButton, devDuelTest).
 * Movido tal cual desde MatchScene.ts.
 * NO HACE: las reglas puras del duelo (logic/NetDuel.ts), el globo de siempre (smashableLob, curveLob… siguen en la escena: rally).
 * ESTADO PROPIO (private): duelAimPin. Siguen en la escena (los leen saque, cámara y red): duel, duelUsed, duelDefend, duelFrozen,
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): duelDefend, duelLungeRoll, duelUsed.
 * duelLobUntil, duelCamK, duelZoomAmt, duelCamMid, duelLungeRoll.
 * ESCRIBE COMPARTIDO: m.duel y sus campos, m.state (fase y saque, por sus setters), la pelota y los actores durante el duelo, la interfaz
 * por el árbitro (ui.set / release duel, duelBtns, duelHud, comboHud); la red (duel*).
 * LEE: m.player, m.bot, m.ball, m.net, m.phase.
 * ETAPA del cuadro: duelo (stageDuel -> tickDuel) y dueloCheck (stageDuelCheck -> duelCheck). CICLO: por duelo (duelEnd / duelAbort).
 * CASOS: usuario ✔ · rival bot ✔ (duelAutoHit, botDuelLunge) · rival online ✔ (netRemoteDuel*).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, HIT_MAX_Z, HIT_RANGE, LUNGE_MAX_Z, LUNGE_RANGE, LUNGE_RECOVER, LUNGE_CONTACT_S, LUNGE_ARM, NET_BALL_CLEARANCE, netTapeHeight, NET_X, GRAVITY, PLAYER_SPEED, SHOT_SPEED } from '../../../config';
import { type BallState, aimShot, stepBall } from '../../../objects/Ball';
import { shockFx } from '../../../fx/shotFx';
import { isSpriteCharge } from '../../../fx/chargeFx';
import { getPlayer } from '../../../domain/playerStore';
import { C } from '../../../ui/theme';
import { VIEW, project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { type ActionMsg } from '../../../net/protocol';
import { uiSound } from '../../../fx/uiSound';
import { stopMotion } from '../../../logic/PlayerMotion';
import { sfx } from '../../../fx/sfx';
import { NET_DUEL, NO_TAP, botTapMs, cleanPlan, defaultAimSide, tapVerdict, duelHitSide, duelLungeHit, duelSchedule, duelWinner, lobFlightS, lobTarget, mirrorSide, rollPlan, roundFromWire, roundWinner, roundWire, isDecisive, msTier, shouldStartDuel, sideFromJoystick, tapDiffMs, tapInWindow, tapIsEarly, type RoundWho } from '../../../logic/NetDuel';
import { DUEL_CINE, createDuelGaze, createDuelScore, createDuelPressure, createDuelVignette, showDuelDecisive, showDuelLag } from '../../../fx/NetDuelFx';
import { LAT_C, B_X, rand, clamp, DUEL_SCORE_Y, TUTORIAL_DUEL_LEVEL, DUEL_HUD_OUT_MS, DUEL_HUD_BACK_MS, devFlagOn } from '../constants';
import { type Who, type DuelState } from '../types';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';

export class DuelCtl {
  constructor(private readonly m: MatchScene) {}
  private _duelDefend: Who | null = null;
  get duelDefend() { return this._duelDefend; }
  setDuelDefend(v: typeof this._duelDefend) { this._duelDefend = v; }
  private _duelLungeRoll: boolean | null = null;
  /** el bot decidió (una vez por globo) si se tira a por el globo del duelo */
  get duelLungeRoll() { return this._duelLungeRoll; }
  setDuelLungeRoll(v: typeof this._duelLungeRoll) { this._duelLungeRoll = v; }
  private _duelUsed = false;
  get duelUsed() { return this._duelUsed; }
  setDuelUsed(v: typeof this._duelUsed) { this._duelUsed = v; }

  /** posición del que perdió el duelo mientras el ganador elige el lado (quieto) */
  private duelAimPin: { x: number; y: number } | null = null;
  /** DUELO EN LA RED: RENDIRSE, EMOTES y AUTO se ocultan y luego vuelven como estaban */
  // por el árbitro ('duelBtns'): sin guardar y restaurar
  duelHideButtons(hide: boolean) {
    if (hide) this.m.ui.set('duelBtns', { surrender: false, emotes: false, auto: false });
    else this.m.ui.release('duelBtns');
  }
  /**
   * DUELO RED: el JOYSTICK y los botones DEFENSIVO / ESPECIAL invisibles desde que empieza hasta que hay ganador y toca el GLOBO
   * MÁXIMO (ahí vuelve el joystick para elegir el lado); los botones vuelven al terminar el duelo. Partido normal y online (cada teléfono los suyos).
   */
  // por el árbitro ('duel'): al soltar queda lo que pidan los demás (antes se guardaba y se devolvía lo de antes del duelo)
  duelControls(hide: boolean, joyOnly = false) {
    if (hide) {
      if (this.m.ui.has('duel')) return;
      this.m.joy.release();
      this.m.ui.set('duel', { joystick: false, dash: false, smash: false });
      return;
    }
    if (!this.m.ui.has('duel')) return;
    if (joyOnly) this.m.ui.set('duel', { dash: false, smash: false }); // vuelve el joystick para elegir el lado del globo
    else this.m.ui.release('duel');
  }

  /**
   * Dónde sale la precisión (ms) de un toque del Duelo Red: la del RIVAL sobre su cabeza y la TUYA bajo tus pies
   * (popText sube 50 px: se arranca más abajo para que no tape tu personaje).
   */
  duelMsPos(who: Who) {
    if (who === 'bot') {
      const h = this.m.headPos(this.m.bot);
      return { x: h.x, y: h.y - 20 };
    }
    const p = project(this.m.player.x, this.m.player.y);
    return { x: p.sx, y: p.sy + 78 };
  }

  /** Botón de PRUEBA del DUELO RED (bajo el de la ULTI): pone a los dos en la red y arranca el duelo. Solo contra el bot. */
  makeDuelTestButton() {
    const R = 26;
    const c = this.m.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.m.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x0f5a8a).fillCircle(0, 5, R);
    g.fillStyle(0x2fa8ff).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -11, 30, 10);
    // red de tenis (icono): poste + malla
    g.fillStyle(0xffffff, 1).fillRect(-14, -9, 3, 20).fillRect(11, -9, 3, 20).fillRect(-14, -10, 28, 3);
    g.lineStyle(1.5, 0xffffff, 0.9);
    for (let k = -8; k <= 8; k += 4) g.lineBetween(k, -7, k, 9);
    for (let k = -4; k <= 8; k += 4) g.lineBetween(-11, k, 11, k);
    c.add(g);
    c.setSize(R * 2 + 14, R * 2 + 14).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.m.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      this.devDuelTest();
    });
    if (this.m.net) c.setVisible(false);
    return c;
  }

  /** PRUEBA del DUELO RED: punto en juego, los dos junto a la red y una volea del rival llegando a ti → duelo. */
  devDuelTest() {
    if (this.m.net || this.m.phase === 'over' || this.m.phase === 'intro' || this.m.cineLock || this.m.duel) return;
    const pl = this.m.player;
    const bt = this.m.bot;
    this.m.remateCtl.endRemate();
    this.m.state.setPhase('rally', 'devDuelTest');
    this.m.state.setServing(false, 'devDuelTest');
    this.m.serveCtl.state = 'SERVE_RESULT';
    this.m.serveFlow.setServeClock(0);
    this.m.serveCountdown.hide();
    this.m.board?.setInfo(null);
    this.m.serveFlow.setServeUi(false);
    this._duelUsed = false;
    pl.x = NET_X - 70;
    bt.x = NET_X + 70;
    bt.y = pl.y;
    if (pl.racket) this.m.racketCtl.clearRacket(pl);
    if (bt.racket) this.m.racketCtl.clearRacket(bt);
    pl.stun = 0;
    bt.stun = 0;
    // volea del rival llegando a tu raqueta
    const s = this.m.ball.s;
    s.x = pl.x + 40;
    s.y = pl.y;
    s.z = 50;
    s.vx = -300;
    s.vy = 0;
    s.vz = 0;
    this.m.lastHitter = 'bot';
    this.m.state.setBounces(0, 'devDuelTest');
    this.m.ball.setPower(false);
    this.m.ball.setKind('normal');
    this.m.view.renderActors();
    this.duelStart('player');
  }

  // ================================================================ DUELO RED ("subir a la red")
  // Reglas y números: src/logic/NetDuel.ts (NET_DUEL). Efectos: src/fx/NetDuelFx.ts. Docs: docs/MULTIJUGADOR.md.
  //   1) INICIO (cinemática sin efectos: partido congelado, las dos miradas, "DUELO RED", la cámara se acerca a la red y se bloquean
  //      DEFENSIVO y ESPECIAL) → 2) 3 RONDAS (peloteo automático de 2-3 golpes + el aro que se cierra; cada uno toca el botón de golpe,
  //      medido en ms) → 3) gana el que gane más rondas (empate: el que recibía) → 4) GLOBO DISPARADO a la esquina, con un tiempo de
  //      vuelo ajustado al rival. Dura < NET_DUEL.maxMs (8 s) y SIEMPRE termina en ese globo; luego el punto sigue normal.
  // Online: decide el teléfono que RECIBE la pelota (juez). 'duel-start' (con el plan de golpes), 'duel-tap' (error en ms de cada toque,
  // medido contra el aro de SU teléfono), 'duel-round' (resultado de cada ronda), 'duel-result' (ganador) y 'duel-aim' (lado del globo);
  // el globo lo manda el ganador como game:hit (shock + lob) y el otro teléfono lo ve como cualquier golpe.

  /** ¿Empieza un duelo en este fotograma? Con la pelota yendo hacia uno de los dos y el que la recibe en la red. */
  duelCheck() {
    if (this.m.tutorial && getPlayer().level < TUTORIAL_DUEL_LEVEL) return; // tutorial: el DUELO RED se enseña en el nivel 11; antes no sale
    if (this.m.duel || this.duelUsed || this.m.phase !== 'rally' || this.m.paused || devFlagOn('dev.netDuelOff')) return;
    const s = this.m.ball.s;
    let receiver: Who | null = null;
    if (this.m.lastHitter === 'bot' && s.x < NET_X && s.vx < 0) receiver = 'player';
    else if (this.m.lastHitter === 'player' && s.x > NET_X && s.vx > 0) receiver = 'bot';
    if (!receiver) return;
    // en red lo decide el teléfono que recibe la pelota: si la recibe el rival, aquí llegará 'duel-start'
    if (this.m.net && receiver === 'bot') return;
    const pl = this.m.player;
    const bt = this.m.bot;
    const rx = receiver === 'player' ? pl : bt;
    const busy =
      this.m.cine.busy ||
      this.m.legendCtl.legend !== null ||
      this.m.remateCine !== null ||
      this.m.botRemate !== null ||
      this.m.netRemateOn ||
      this.m.netRemotePowers.netRemoteCine ||
      this.m.userDef.dashRun !== null ||
      this.m.shot.dashHit !== null ||
      this.m.lungeAt > 0 ||
      this.m.infernoCtl.infernoPending ||
      // tener el ESPECIAL o la ULTI ARMADOS (el tuyo o el del rival) ya no lo impide: solo
      // lanzarlos. Con partidas largas casi siempre había uno armado y el duelo no salía nunca; tras el duelo siguen armados
      this.m.inferno.executing ||
      this.m.shadowRun !== null ||
      this.m.remateRecover > 0 ||
      this.m.remateFall !== null ||
      this.m.entering ||
      this.m.netBotDash !== null ||
      performance.now() < this.m.netBotLockUntil;
    if (
      !shouldStartDuel({
        rally: true,
        serveLock: this.m.serveLock,
        used: this.duelUsed,
        busy,
        incapacitated: !!pl.racket || !!bt.racket || pl.stun > 0 || bt.stun > 0 || pl.vanished || bt.vanished,
        powerOrLob: this.m.ball.power || this.m.shot.infernoFlight || this.m.ball.shotKind === 'lob',
        playerNetDist: NET_X - pl.x,
        botNetDist: bt.x - NET_X,
        halfLen: NET_X - COURT.left,
        ballNetDist: Math.abs(s.x - NET_X),
        receiver,
        ballDist: s.z < HIT_MAX_Z * 1.2 ? this.m.reachDist(rx, s) : 1e9,
        hitRange: HIT_RANGE,
        shots: this.m.shotsThisPoint,
      })
    )
      return;
    this.duelStart(receiver);
  }

  /** Punto medio (en pantalla) entre los dos personajes: hacia ahí se acerca la cámara. */
  duelMid() {
    const a = project(this.m.player.x, this.m.player.y);
    const b = project(this.m.bot.x, this.m.bot.y);
    return { sx: (a.sx + b.sx) / 2, sy: (a.sy + b.sy) / 2 };
  }

  /** Empieza el duelo. `remote` = lo que llegó en 'duel-start' (red: este teléfono no es el juez): posición del rival y plan de golpes. */
  duelStart(receiver: Who, remote?: { pos: { x: number; y: number }; plan: number[] }) {
    if (this.m.duel || this.m.cineLock) return;
    // Las copias blancas del brillo del combo no deben sobrevivir a la transición al duelo.
    this.m.stopAllStarGlows();
    this._duelUsed = true;
    const pl = this.m.player;
    const bt = this.m.bot;
    this.m.chargeCtl.stopCharge();
    this.m.timing.clear(); // el toque del duelo no cuenta como golpe con Perfect Timing
    stopMotion(this.m.motion);
    pl.ch.setMoving(false, 0);
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    this.m.chargeCtl.setRivalChargeT(0);
    this.m.chargeCtl.rivalChargeFx(0);
    this.m.rivalChargeSprite.hide();
    if (remote) this.m.netRemotePowers.netBotSnap(remote.pos);
    // nadie corre a la red para el duelo: solo sale si los DOS ya estaban cerca de ella (shouldStartDuel); aquí se quedan donde están
    this.m.view.renderActors();
    const online = !!this.m.net;
    const plan = remote ? cleanPlan(remote.plan) : rollPlan(Math.random);
    const now = performance.now();
    const sch = duelSchedule(plan).rounds;
    const gBase: number[] = [];
    let g = 0;
    for (const n of plan) {
      gBase.push(g);
      g += n;
    }
    const d: DuelState = {
      stage: 'intro',
      receiver,
      judge: !online || receiver === 'player',
      t0: now,
      tR0: 0,
      lastAt: now,
      plan,
      gBase,
      rounds: sch.map((r) => ({ ...r, hits: 0, early: false, rivalEarly: false, shownP: false, shownB: false, boostHit: -1, boostWho: null, ringOn: false, closed: false, resolved: false, tap: null, rival: null, autoAt: null, winner: null })),
      winner: null,
      pending: null,
      waitUntil: 0,
      aimAt: 0,
      ballFrom: { x: this.m.ball.s.x, y: this.m.ball.s.y, z: this.m.ball.s.z },
      saved: { ...this.m.ball.s },
      side: null,
      gaze: createDuelGaze(this.m, { centerY: this.m.scale.height / 2 - 50, mySkin: this.m.skinOf(pl), rivalSkin: this.m.skinOf(bt) }),
      vignette: createDuelVignette(this.m),
      ring: this.m.add.graphics().setDepth(4000),
      score: createDuelScore(this.m, DUEL_SCORE_Y),
      aimG: null,
      press: createDuelPressure(this.m),
      y0: { player: pl.y, bot: bt.y },
      spectators: this.m.doubles ? this.m.everyone()
        .filter((a) => a !== pl && a !== bt)
        .map((actor) => {
          const ch = actor.ch;
          const sprites = spritesIn(ch);
          const playing = sprites.filter((sp) => sp.anims.isPlaying && !sp.anims.isPaused);
          ch.freezePose();
          for (const sp of playing) sp.anims.pause();
          const tweens = this.m.tweens.getTweensOf([actor, ch, ch.rig, ch.torso, ch.racketArm, ch.shadow, ...sprites])
            .filter((tween) => !tween.isPaused());
          for (const tween of tweens) tween.pause();
          const alpha = ch.alpha;
          ch.setAlpha(alpha * 0.65);
          return { actor, alpha, sprites: playing, tweens };
        }) : [],
      done: 0,
      decisive: false,
      vig2: null,
      decAt: 0,
    };
    this.m.duel = d;
    this.m.ui.set('comboHud', { comboHud: false });
    if (this.m.cache.audio.exists('vs')) this.m.sound.play('vs', { volume: 0.7 }); // al aparecer las 2 miradas: sonido de aparición
    this.duelHideButtons(true); // sin RENDIRSE, EMOTES ni AUTO durante el duelo
    this.duelControls(true); // ni joystick ni botones hasta el globo máximo
    this.m.duelZoomAmt = NET_DUEL.camZoom;
    this.m.duelCamMid = this.duelMid();
    this.m.chargeCtl.syncAbilityLock(); // DEFENSIVO y ESPECIAL se ven bloqueados hasta que sale el globo
    // online: aviso informativo si el ping está alto (la precisión se mide en cada teléfono contra su propio aro: no cambia el resultado)
    if (this.m.net && this.m.netRtt > NET_DUEL.lagWarnMs) showDuelLag(this.m, 252);
    const rx = receiver === 'player' ? pl : bt;
    this.m.cine.start({
      profile: DUEL_CINE,
      freeze: [...spritesIn(pl.ch), ...spritesIn(bt.ch)],
      executor: [],
      leadMs: 0,
      focus: () => this.m.smashImpact.cineFocus(rx),
      onFrame: () => this.duelIntroFrame(),
      onHit: () => this.duelIntroEnd(),
      onCancel: () => this.duelAbort('cancel'),
    });
    if (online && d.judge) this.m.net?.sendAction('duel-start', { x: pl.x, y: pl.y, a: plan[0], b: plan[1], c: plan[2] });
  }

  /** El marcador principal se esconde al empezar el duelo (más presión: solo quedan las 3 pelotas) y vuelve despacio al terminar. */
  // un pedido con fundido ('duelHud'): se va en DUEL_HUD_OUT_MS y vuelve en DUEL_HUD_BACK_MS (antes un acercamiento
  // exponencial con NET_DUEL.hudOut / hudBack en cada cuadro)
  duelHudSync(_dtS: number) {
    const want = !!this.m.duel;
    if (want === this.m.ui.has('duelHud')) return;
    if (want) this.m.ui.set('duelHud', { hud: 0, fadeMs: DUEL_HUD_OUT_MS });
    else this.m.ui.release('duelHud', DUEL_HUD_BACK_MS);
  }

  /** Cada fotograma del inicio (congelado): miradas, viñeta y cámara. */
  duelIntroFrame() {
    const d = this.m.duel;
    if (!d || d.stage !== 'intro') return;
    const now = performance.now();
    const ms = now - d.t0;
    d.gaze.update(ms, NET_DUEL.introMs);
    d.vignette.update(ms, NET_DUEL.introMs);
    d.press.update(ms, 0);
    this.duelHudSync((now - d.lastAt) / 1000);
    this.duelCamera((now - d.lastAt) / 1000);
    d.lastAt = now;
  }

  /** Fin del inicio: empiezan las 3 rondas (la cinemática suelta el partido, que sigue parado: lo mueve tickDuel). */
  duelIntroEnd() {
    const d = this.m.duel;
    if (!d) return;
    d.gaze.destroy();
    d.vignette.destroy();
    d.stage = 'rounds';
    d.tR0 = performance.now();
    d.lastAt = d.tR0;
    this.m.netCineSeen = true;
    const s = this.m.ball.s;
    d.ballFrom = { x: s.x, y: s.y, z: s.z };
    s.vx = s.vy = s.vz = 0; // la pelota la mueve el duelo (si se cancela, duelEnd restaura la suya)
    d.score.active(0);
  }

  /** Cámara: se acerca a la red (entre los dos) y se queda así mientras dura el duelo; al salir el globo la suelta el update normal. */
  duelCamera(dtS: number) {
    const cam = this.m.cameras.main;
    const dt = Math.max(0, Math.min(dtS, 0.05));
    this.m.duelCamK += (1 - this.m.duelCamK) * Math.min(1, dt * NET_DUEL.camRate);
    const k = this.m.duelCamK;
    const e = k * k * (3 - 2 * k);
    const mid = this.m.duelCamMid;
    const wantZ = NET_DUEL.camZoom + NET_DUEL.camPress * (this.m.duel?.done ?? 0); // PRESIÓN: cada ronda, un poco más cerca
    this.m.duelZoomAmt += (wantZ - this.m.duelZoomAmt) * Math.min(1, dt * 3);
    cam.setZoom(VIEW.CAM_ZOOM * (1 + this.m.duelZoomAmt * e));
    cam.scrollY = (mid.sy - NET_DUEL.camLift - this.m.scale.height / 2) * e;
    const target = this.m.baseScrollX + (mid.sx - VIEW.W / 2) * (VIEW.FOLLOW + (1 - VIEW.FOLLOW) * 0.5 * e);
    cam.scrollX += (target - cam.scrollX) * Math.min(1, dt * 8);
  }

  /** Quién da el golpe `g` del peloteo (alternan, empieza el que recibía) y de qué lado (derecha / izquierda, cada vez el otro). */
  duelHitInfo(d: DuelState, round: number, j: number): { who: Who; side: -1 | 1; lunge: boolean } {
    const g = d.gBase[round] + j;
    const other: Who = d.receiver === 'player' ? 'bot' : 'player';
    return { who: g % 2 === 0 ? d.receiver : other, side: duelHitSide(g), lunge: duelLungeHit(round, j) };
  }

  /** Punto de contacto de la raqueta: a cada lado de la red (SHOW), más lejos y más bajo en la estirada. */
  duelContact(w: Who, side: -1 | 1, lunge = false) {
    const a = w === 'player' ? this.m.player : this.m.bot;
    return { x: a.x + a.dir * 15, y: LAT_C + side * NET_DUEL.showSpread * (lunge ? NET_DUEL.lungeReach : 1), z: lunge ? 28 : 52 };
  }

  /** Dónde sostiene la pelota el ganador mientras elige el lado y desde dónde sale el globo: delante de su cuerpo. */
  duelHold(w: Who) {
    const a = w === 'player' ? this.m.player : this.m.bot;
    return { x: a.x + a.dir * 15, y: a.y + 14, z: 52 };
  }

  /** Dónde se detiene la pelota para el aro: sobre la red, entre los dos (donde empezaron). */
  duelRingPos() {
    const d = this.m.duel;
    const y = d ? (d.y0.player + d.y0.bot) / 2 : (this.m.player.y + this.m.bot.y) / 2;
    return { x: NET_X, y, z: netTapeHeight(y) + NET_BALL_CLEARANCE + 4 };
  }

  /** Dónde se coloca el que pega para llegar al contacto (la estirada lo deja más atrás de la pelota). */
  duelStandY(contactY: number, side: -1 | 1, lunge: boolean) {
    return clamp(contactY - side * (lunge ? 55 : 14), Y_MIN, Y_MAX);
  }

  /** SHOW: cada uno se desliza de lado a lado hacia su siguiente golpe y, al cerrarse el aro, vuelve a su sitio. */
  duelMoveActors(d: DuelState, round: number, dtS: number, now: number) {
    const rr = d.rounds[round];
    for (const who of ['player', 'bot'] as const) {
      const a = who === 'player' ? this.m.player : this.m.bot;
      let ty = d.y0[who];
      for (let k = rr.hits; k < rr.hitAt.length; k++) {
        const h = this.duelHitInfo(d, round, k);
        if (h.who !== who) continue;
        ty = this.duelStandY(this.duelContact(who, h.side, h.lunge).y, h.side, h.lunge);
        break;
      }
      const dy = ty - a.y;
      a.y += clamp(dy * Math.min(1, dtS * 12), -700 * dtS, 700 * dtS);
      const moving = Math.abs(dy) > 12;
      a.ch.setMoving(moving, Math.sign(dy), moving ? 0.9 : 0);
    }
  }


  /** Cada fotograma tras el inicio: peloteo automático, aro, toques, resultado de cada ronda, ganador y globo. */
  tickDuel(deltaMs: number) {
    const d = this.m.duel;
    if (!d) return;
    this.m.flu.lastFrame = 0; // (log de fluidez) la pausa del duelo no cuenta como tirón
    this.m.netCineSeen = true;
    if (this.m.net) {
      this.m.netDiag.setDiagStateAt(performance.now());
      this.m.flu.lastIn = 0;
      this.m.netDiag.setFluSkip(true);
    }
    // durante la elección del lado el GANADOR muestra su carga al máximo (aura / efecto elegido); si no, nada de carga a medias
    if (d.stage !== 'aim') {
      this.m.chargeSprite.hide();
      this.m.rivalChargeSprite.hide();
    }
    const dt = Math.min(deltaMs, 50);
    const now = performance.now();
    d.press.update(now - d.t0, d.done);
    d.vig2?.update(now - d.decAt, 1e9);
    this.duelHudSync((now - d.lastAt) / 1000);
    this.duelCamera((now - d.lastAt) / 1000);
    d.lastAt = now;
    this.m.chargeCtl.syncAbilityLock();
    // nivel 7, P2: pausas guiadas del duelo (explicación del primer aro, ¡GANASTE!, elegir el lado)
    if (this.m.tut.duelTick(now, d, dt)) return;
    // tope: el duelo NUNCA pasa de maxMs; si algo se atrasa (red), se corta aquí y sale el globo
    if (now - d.t0 > NET_DUEL.maxMs && d.stage !== 'hit') this.duelForceHit(now);
    if (d.stage === 'rounds') this.duelRounds(now, d, dt / 1000);
    else if (d.stage === 'wait') this.duelWait(now, d);
    else if (d.stage === 'aim') this.duelAim(now, d);
    else if (d.stage === 'hit') {
      // el ganador local (o el bot) golpea ya; si gana el rival en red, su golpe llega por game:hit (netApplyHit cierra el duelo)
      if (d.winner === 'player' || !this.m.net || now >= d.waitUntil) this.duelFinish();
    }
    if (!this.m.duel) return; // (duelFinish lo cerró)
    this.m.view.renderActors();
    this.m.ball.render(dt / 1000);
    this.m.netView.update();
  }

  /** Las 3 rondas seguidas desde `tR0`: golpes, aro, toques tardíos y resultados. */
  duelRounds(now: number, d: DuelState, dtS: number) {
    const e = now - d.tR0;
    const last = d.rounds[d.rounds.length - 1];
    let cur = 0;
    for (let i = 0; i < d.rounds.length; i++) {
      const rr = d.rounds[i];
      if (e < rr.start) break;
      cur = i;
      while (rr.hits < rr.hitAt.length && e >= rr.hitAt[rr.hits]) {
        this.duelAutoHit(d, i);
        if (this.m.duel !== d) return;
      }
      if (!rr.ringOn && e >= rr.ringStart) this.duelRingOn(d, i);
      if (rr.ringOn && !rr.closed && e >= rr.close) this.duelRingClose(d, i);
      // piloto automático (AUTO): toca cuando le toca
      if (rr.autoAt !== null && rr.tap === null && !rr.early && e >= rr.close + rr.autoAt && e <= rr.close + NET_DUEL.lateMs) this.duelTap();
      // el bot "toca": su número sale sobre él en su instante (online sale al llegar su 'duel-tap')
      if (!this.m.net && rr.ringOn && rr.rival !== null && !rr.shownB && e >= rr.close + rr.rival) this.duelShowMs('bot', rr.rival, i);
      if (rr.closed && !rr.resolved) this.duelMaybeResolve(d, i, now);
    }
    const rr = d.rounds[cur];
    this.duelMoveActors(d, cur, dtS, now);
    // pelota: viaja entre los golpes y, en el aro, queda sobre la red dando botecitos
    const s = this.m.ball.s;
    const ringPos = this.duelRingPos();
    if (e < rr.ringStart) {
      const prev = cur === 0 ? d.ballFrom : ringPos;
      const pts = [prev, ...rr.hitAt.map((_, k) => {
        const h = this.duelHitInfo(d, cur, k);
        return this.duelContact(h.who, h.side, h.lunge);
      }), ringPos];
      const times = [rr.start, ...rr.hitAt, rr.ringStart];
      let j = 0;
      while (j < times.length - 2 && e >= times[j + 1]) j++;
      const u0 = clamp((e - times[j]) / Math.max(1, times[j + 1] - times[j]), 0, 1);
      // DESTELLO del ganador: tras su golpe fuerte la pelota sale más rápida (solo visual) y deja estela de su color
      const fast = rr.boostHit >= 0 && j - 1 === rr.boostHit;
      const u = fast ? 1 - Math.pow(1 - u0, NET_DUEL.boostCurve) : u0;
      const a = pts[j];
      const b = pts[j + 1];
      s.x = a.x + (b.x - a.x) * u;
      s.y = a.y + (b.y - a.y) * u;
      let arc = 26;
      if ((a.x - NET_X) * (b.x - NET_X) < 0) {
        const cross = (NET_X - a.x) / (b.x - a.x);
        const y = a.y + (b.y - a.y) * cross;
        const z = a.z + (b.z - a.z) * cross;
        arc = Math.max(arc, (netTapeHeight(y) + NET_BALL_CLEARANCE + 4 - z) / Math.sin(Math.PI * cross));
      }
      s.z = a.z + (b.z - a.z) * u + arc * Math.sin(Math.PI * u);
      if (fast && u0 > 0 && u0 < 1) this.duelTrail(s, rr.boostWho === 'player' ? 0x3a7bff : 0xff4f5e);
      d.ring.clear();
    } else {
      s.x = ringPos.x;
      s.y = ringPos.y;
      s.z = ringPos.z; // quieta en la red y girando (Ball.spinExtra) mientras el aro se cierra
      if (!rr.closed) this.drawDuelRing(d.ring, (e - rr.ringStart) / rr.ringMs, rr.tap === null ? null : 1 + rr.tap / rr.ringMs, rr.ringMs, d.decisive && cur === d.rounds.length - 1);
      else d.ring.clear();
    }
    if (e >= last.close && d.rounds.every((r) => r.resolved)) this.duelAllRounds(now, d);
  }

  /** Golpe automático del peloteo: gesto de volea, impacto y su sonido corto (sin física: la pelota la mueve duelRounds). */
  duelAutoHit(d: DuelState, i: number) {
    const rr = d.rounds[i];
    const j = rr.hits;
    const h = this.duelHitInfo(d, i, j);
    rr.hits++;
    const a = h.who === 'player' ? this.m.player : this.m.bot;
    a.ch.setMoving(false, 0);
    a.ch.facing = (h.who === 'player' ? 1 : -1) * h.side; // derecha / izquierda alternando (lado de la pantalla)
    // que se vean REVESES y ESTIRADAS: del lado de la derecha, la volea; del revés, el golpe de revés (la volea es un
    // solo clip y antes todo se veía igual); en los golpes de estirada (duelLungeHit), el sprite de la estirada (sin hoja, el golpe de siempre)
    if (!(h.lunge && a.ch.lunge(a.ch.facing))) a.ch.swing(false, false, false, a.ch.facing > 0);
    if (h.lunge) this.m.hitFxCtl.dustFx(a.x, a.y);
    const c = this.duelContact(h.who, h.side, h.lunge);
    if (this.m.rallyRemaining === 0 && (!this.m.net || this.m.net.role === 'host')) {
      this.duelEnd(false);
      Object.assign(this.m.ball.s, c);
      this.m.ball.setPower(false);
      this.m.ball.setKind('normal');
      this.m.ball.setMaxCharge(false);
      if (h.who === 'player' && this.m.net) this.m.shot.setNetHit({ volley: !h.lunge, lunge: h.lunge ? a.ch.facing : undefined });
      this.m.hitsCtl.recordHit(h.who, true);
      this.m.state.setBounces(0, 'duelAutoHit');
      this.m.hitFxCtl.hitFx(c.x, c.y, c.z, false, 0.2);
      return;
    }
    // DESTELLO: el primer golpe del GANADOR de la ronda anterior (si ya se decidió y no fue empate) es más fuerte
    const prev = i > 0 ? d.rounds[i - 1].winner : null;
    if (prev && prev !== 'tie' && rr.boostHit < 0 && h.who === prev) {
      rr.boostHit = j;
      rr.boostWho = prev;
      this.m.hitFxCtl.hitFx(c.x, c.y, c.z, false, 0.2, true);
      sfx(this.m, 'golpe-fuerte', NET_DUEL.boostVol); // un poco más alto que los demás
      const col = prev === 'player' ? 0x3a7bff : 0xff4f5e;
      const bp = project(c.x, c.y, c.z);
      const f = this.m.add.circle(bp.sx, bp.sy, 20 * bp.s, col, 0.9).setDepth(4001).setBlendMode(Phaser.BlendModes.ADD);
      this.m.tweens.add({ targets: f, scale: 2.8, alpha: 0, duration: 260, onComplete: () => f.destroy() });
    } else this.m.hitFxCtl.hitFx(c.x, c.y, c.z, false, 0.2); // con el sonido de TODO golpe de raqueta: golpe-fuerte
  }

  /** Estela de color de la pelota del golpe destacado (un punto que se desvanece en cada fotograma). */
  duelTrail(s: BallState, color: number) {
    const bp = project(s.x, s.y, s.z);
    const g = this.m.add.circle(bp.sx, bp.sy, 9 * bp.s, color, 0.75).setDepth(3990).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: g, alpha: 0, scale: 0.3, duration: NET_DUEL.boostTrailMs, onComplete: () => g.destroy() });
  }

  /** La pelota salta en la red y se transforma en el aro (cámara lenta): el bot sortea ya su toque. */
  duelRingOn(d: DuelState, i: number) {
    const rr = d.rounds[i];
    rr.ringOn = true;
    d.score.active(i);
    this.m.setSlowMo(0.45);
    // mientras se cierra el aro: los dos personajes CONGELADOS y la pelota quieta girando en el sitio
    // el que venía de una ESTIRADA queda en el cuadro del contacto (lanzado con la raqueta), no tirado en el suelo
    for (const a of [this.m.player, this.m.bot]) a.ch.holdDiveReach();
    for (const sp of [...spritesIn(this.m.player.ch), ...spritesIn(this.m.bot.ch)]) sp.anims?.pause();
    this.m.ball.spinExtra = 22;
    if (!this.m.net) rr.rival = botTapMs(this.m.ai.d, Math.random, rr.ringMs);
    // nivel 7: el rival toca mal (P2) o casi perfecto (P3); en el primer aro, la instrucción
    const g7t = this.m.tut.duelRivalTap();
    if (g7t !== null) rr.rival = g7t;
    if (this.m.autoPlay) rr.autoAt = botTapMs(0.7, Math.random, rr.ringMs);
  }

  /** El aro se cierra: "tic" y de vuelta a la velocidad normal. */
  duelRingClose(d: DuelState, i: number) {
    d.rounds[i].closed = true;
    this.m.setSlowMo(1);
    for (const sp of [...spritesIn(this.m.player.ch), ...spritesIn(this.m.bot.ch)]) sp.anims?.resume();
    this.m.ball.spinExtra = 0;
    uiSound(this.m, 'duel-tick');
    this.m.cameras.main.shake(130, 0.004); // el golpe seco del cierre
    const bp = project(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z);
    const f = this.m.add.circle(bp.sx, bp.sy, 16 * bp.s, 0xffd23f, 0.85).setDepth(4001).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: f, scale: 3.2, alpha: 0, duration: 260, onComplete: () => f.destroy() });
  }

  /** Aro que se cierra sobre la pelota; el toque propio queda marcado (verde = en el cierre, rojo = lejos). */
  drawDuelRing(g: Phaser.GameObjects.Graphics, p: number, tapP: number | null, ringMs: number, gold = false) {
    const s = this.m.ball.s;
    const bp = project(s.x, s.y, s.z);
    const rb = 18 * bp.s;
    const R0 = 130 * bp.s;
    const near = p >= 0.9;
    g.clear();
    // RONDA DECISIVA: el aro es DORADO (más grueso, con halo) todo el recorrido
    g.lineStyle(Math.max(2, 3 * bp.s), gold ? 0xffd23f : 0xffffff, gold ? 0.8 : 0.45).strokeCircle(bp.sx, bp.sy, rb);
    const rr = rb + (R0 - rb) * (1 - Math.min(1, p));
    if (gold) g.lineStyle(Math.max(8, 16 * bp.s), 0xffb300, 0.28).strokeCircle(bp.sx, bp.sy, rr);
    g.lineStyle(Math.max(3, (near || gold ? 8 : 5) * bp.s), gold ? (near ? 0xfff2a8 : 0xffd23f) : near ? 0xffd23f : 0xffffff, 1).strokeCircle(bp.sx, bp.sy, rr);
    if (near) g.fillStyle(0xffd23f, gold ? 0.35 : 0.22).fillCircle(bp.sx, bp.sy, rb * 1.4);
    if (tapP !== null) g.lineStyle(Math.max(3, 4 * bp.s), Math.abs(tapP - 1) * ringMs <= NET_DUEL.msOk ? 0x6dff9a : 0xff6b78, 0.95).strokeCircle(bp.sx, bp.sy, rb + (R0 - rb) * (1 - clamp(tapP, 0, 1)));
  }

  /** Toque del botón de golpe (lo llama toggleCharge): se mide en ms contra el cierre del aro con performance.now(). */
  duelTap() {
    const d = this.m.duel;
    if (!d || d.stage !== 'rounds') return;
    if (this.m.tut.duelTapIgnored()) return; // nivel 7: durante la explicación no cuenta el toque
    const e = performance.now() - d.tR0;
    // la ronda cuyo aro está cerrándose (o se cerró hace menos de lateMs)
    const i = d.rounds.findIndex((r) => e >= r.ringStart && e <= r.close + NET_DUEL.lateMs);
    if (i < 0) return;
    const rr = d.rounds[i];
    if (rr.tap !== null || rr.early || rr.resolved) return;
    const diff = Math.round(tapDiffMs(e, rr.close));
    this.m.net?.sendAction('duel-tap', { r: i, ms: diff });
    if (tapIsEarly(diff, rr.ringMs)) {
      // demasiado PRONTO: fallo (cuenta como sin toque), el marcador tiembla
      rr.early = true;
      rr.shownP = true;
      d.score.shake(i);
      navigator.vibrate?.([10, 30, 10]);
      const hp = this.m.headPos(this.m.player);
      this.m.popText(hp.x, hp.y - 20, '¡PRONTO!', '#ff6b78', 40);
      return;
    }
    rr.tap = diff;
    navigator.vibrate?.(Math.abs(diff) <= NET_DUEL.msGood ? 20 : [10, 30, 10]);
    this.duelShowMs('player', diff, i);
  }

  /** Número grande con los ms de un toque sobre su personaje, con el color de su precisión (verde / amarillo / rojo); +/− = después / antes del cierre. */
  duelShowMs(who: Who, ms: number, round: number) {
    const rr = this.m.duel?.rounds[round];
    if (!rr || rr.resolved || (who === 'player' ? rr.shownP : rr.shownB)) return;
    if (who === 'player') rr.shownP = true;
    else rr.shownB = true;
    const tier = msTier(ms);
    const col = tier === 'good' ? '#7dff9a' : tier === 'ok' ? '#ffd23f' : '#ff6b78';
    const h = this.duelMsPos(who);
    this.duelPopVerdict(h, ms, col);
  }
  /** el acierto grande (¡PERFECTO! / BIEN / PRONTO / TARDE) y, chico debajo, los ms ("4 ms antes") */
  duelPopVerdict(h: { x: number; y: number }, ms: number | null, col: string) {
    const v = tapVerdict(ms);
    const t = this.m.popText(h.x, h.y, v.title, col, ms === null ? 36 : 44);
    if (v.sub) this.m.popText(t.x, h.y + 34, v.sub, '#ffffff', 22);
  }

  /** ¿Ya se puede decidir la ronda `i`? Pasada la ventana de toques (y, en red, el juez espera el valor del rival). */
  duelMaybeResolve(d: DuelState, i: number, now: number) {
    const rr = d.rounds[i];
    const atClose = d.tR0 + rr.close;
    if (this.m.net && !d.judge) {
      // el juez avisa el resultado ('duel-round'); si no llega, la ronda se da por empatada y manda su resultado final
      if (now >= atClose + NET_DUEL.lateMs + NET_DUEL.netWaitMs) this.duelApplyRound(d, i, 'tie', rr.tap, null);
      return;
    }
    if (now < atClose + NET_DUEL.lateMs + (this.m.net ? NET_DUEL.graceMs : 0)) return;
    const w = roundWinner(rr.tap, rr.rival);
    this.duelApplyRound(d, i, w, rr.tap, rr.rival);
    if (this.m.net) this.m.net.sendAction('duel-round', { r: i, w: roundWire(w), p: rr.tap ?? NO_TAP, b: rr.rival ?? NO_TAP });
  }

  /** Resultado de la ronda: su pelota en el marcador, el error en ms sobre cada personaje y el sonido. `mine` / `rival` = errores en ms. */
  duelApplyRound(d: DuelState, i: number, w: RoundWho, mine: number | null, rival: number | null) {
    const rr = d.rounds[i];
    if (!rr || rr.resolved) return;
    rr.resolved = true;
    rr.winner = w;
    d.score.set(i, w);
    d.done = Math.max(d.done, i + 1); // PRESIÓN: más zoom y latido más rápido
    // lo que aún no salió sobre cada personaje: su número (llegó tarde, p. ej. por la red) o ¡SIN TOQUE!
    for (const who of ['player', 'bot'] as const) {
      const ms = who === 'player' ? mine : rival;
      if (who === 'player' ? rr.shownP : rr.shownB) continue;
      if (who === 'player') rr.shownP = true;
      else rr.shownB = true;
      const tier = ms === null ? 'bad' : msTier(ms);
      const h = this.duelMsPos(who);
      this.duelPopVerdict(h, ms, tier === 'good' ? '#7dff9a' : tier === 'ok' ? '#ffd23f' : '#ff6b78');
    }
    // RONDA DECISIVA: van 1-1 antes de la tercera
    if (i === 1 && !d.decisive && isDecisive(d.rounds.map((r) => r.winner))) {
      d.decisive = true;
      d.decAt = performance.now();
      d.vig2 = createDuelVignette(this.m, NET_DUEL.vignetteDecisive);
      showDuelDecisive(this.m, DUEL_SCORE_Y);
    }
    if (w === 'player') uiSound(this.m, 'duel-win');
    // REACCIÓN EXPRESS de los dos (celebra el ganador de la ronda, se lamenta el otro); el siguiente golpe la corta
    if (w === 'player' || w === 'bot') {
      (w === 'player' ? this.m.player : this.m.bot).ch.quickReact(true);
      (w === 'player' ? this.m.bot : this.m.player).ch.quickReact(false);
    }
    if (i + 1 < d.rounds.length) d.score.active(i + 1);
  }

  /** Las 3 rondas ya están decididas: gana el que tenga más (empate: el que recibía). El juez avisa; el otro espera su aviso. */
  duelAllRounds(now: number, d: DuelState) {
    d.stage = 'wait';
    d.ring.clear();
    this.m.setSlowMo(1);
    d.waitUntil = now + (this.m.net && !d.judge ? NET_DUEL.netWaitMs : 0);
    if (d.judge) this.duelDecide(this.m.tut.duelWinner() ?? duelWinner(d.rounds.map((r) => r.winner ?? 'tie'), d.receiver)); // nivel 7: ganador del guion
  }

  /** (no-juez) espera el 'duel-result' del juez; si no llega a tiempo, usa su propia cuenta de rondas. */
  duelWait(now: number, d: DuelState) {
    if (d.pending) this.duelDecide(d.pending);
    else if (now >= d.waitUntil) this.duelDecide(duelWinner(d.rounds.map((r) => r.winner ?? 'tie'), d.receiver));
  }
  /** Ya hay ganador del duelo: avisos y empieza la elección del lado del globo. */
  duelDecide(winner: Who) {
    const d = this.m.duel;
    if (!d || d.winner) return;
    d.winner = winner;
    if (winner === 'player') this.m.tutMission('tDuel'); // misión del tutorial
    if (this.m.net && d.judge) this.m.net.sendAction('duel-result', { w: winner === 'player' ? 1 : 0 });
    d.stage = 'aim';
    d.aimAt = performance.now();
    this.duelControls(false, true); // ya hay ganador: vuelve el joystick para elegir el lado del globo
    const s = this.m.ball.s;
    d.ballFrom = { x: s.x, y: s.y, z: s.z };
    this.duelAimStart(d);
  }

  /** Empieza la elección del lado: el ganador tiene NET_DUEL.aimMs; sin elección va al lado contrario de donde está el rival. */
  duelAimStart(d: DuelState) {
    const w = d.winner as Who;
    const a = w === 'player' ? this.m.player : this.m.bot;
    const lo = w === 'player' ? this.m.bot : this.m.player;
    this.duelAimPin = { x: lo.x, y: lo.y }; // el que perdió queda QUIETO mientras se elige el lado
    a.ch.setCharging(true); // pose de preparación mientras elige
    if (w !== 'player' && !this.m.net) d.side = Math.random() < 0.75 ? defaultAimSide(this.m.player.y, LAT_C) : Math.random() < 0.5 ? -1 : 1;
  }

  /** El ganador sostiene la pelota y elige el lado con el joystick durante aimMs. */
  duelAim(now: number, d: DuelState) {
    const w = d.winner as Who;
    const lo = w === 'player' ? this.m.bot : this.m.player;
    if (this.duelAimPin) {
      lo.x = this.duelAimPin.x;
      lo.y = this.duelAimPin.y;
    }
    lo.ch.setMoving(false, 0);
    const s = this.m.ball.s;
    const c = this.duelHold(w);
    s.x = c.x;
    s.y = c.y;
    s.z = c.z + 4 * Math.sin((now - d.aimAt) / 90);
    this.duelChargeFx(w, this.m.game.loop.delta / 1000);
    if (w === 'player') {
      const sd = sideFromJoystick(this.m.hitsCtl.inputVector().x);
      if (sd !== null && sd !== d.side) {
        d.side = sd;
        this.m.net?.sendAction('duel-aim', { side: sd });
      }
    }
    this.drawDuelAim(d);
    if (now - d.aimAt >= NET_DUEL.aimMs) {
      d.stage = 'hit';
      d.waitUntil = now + NET_DUEL.hitWaitMs;
    }
  }

  /** ANIMACIÓN DE CARGA AL MÁXIMO del ganador mientras elige el lado: el efecto de carga elegido (o el aura clásica con chispas). */
  duelChargeFx(w: Who, dtS: number) {
    if (w === 'player') {
      const p = project(this.m.player.x, this.m.player.y);
      if (isSpriteCharge(this.m.chargeKind)) {
        this.m.chargeSprite.setCharge(1);
        this.m.chargeSprite.render(dtS, p.sx, p.sy, p.s, p.sy);
      } else {
        const k = p.s * VIEW.CHAR_K;
        this.m.chargeAura.update(dtS, p.sx, p.sy, k, this.m.player.ch.facing, 1, p.sy);
        this.m.chargeSparks.update(dtS, p.sx, p.sy, k);
      }
    } else {
      this.m.chargeCtl.setRivalChargeT(1.2); // el rival, igual (su carga se ve en rivalChargeFx)
      this.m.chargeCtl.rivalChargeFx(dtS);
    }
  }

  /** Los dos lados del fondo del rival con el elegido resaltado (como el apuntado del REMATE). */
  drawDuelAim(d: DuelState) {
    const w = d.winner as Who;
    const loser = w === 'player' ? this.m.bot : this.m.player;
    const g = d.aimG ?? (d.aimG = this.m.add.graphics().setDepth(0.8));
    g.clear();
    // MISTERIO: el que perdió el duelo NO ve qué lado eligió el ganador (bot o rival online). Ve los dos lados iguales,
    // latiendo a la vez, hasta que sale el globo. Solo el ganador ve su lado resaltado.
    const mine = w === 'player';
    const chosen = mine ? (d.side ?? defaultAimSide(loser.y, LAT_C)) : 0;
    const beat = mine ? 1 : 0.55 + 0.45 * Math.sin(performance.now() / 140);
    const half = w === 'player' ? COURT.right - NET_X : NET_X - COURT.left;
    const x0 = w === 'player' ? NET_X + half * 0.55 : COURT.left;
    const x1 = w === 'player' ? COURT.right : NET_X - half * 0.55;
    for (const sd of [-1, 1] as const) {
      const [y0, y1] = sd < 0 ? [COURT.top, LAT_C] : [LAT_C, COURT.bottom];
      const pts = [this.m.P(x0, y0), this.m.P(x0, y1), this.m.P(x1, y1), this.m.P(x1, y0)];
      if (!mine) {
        // los dos lados iguales: no se sabe adónde irá
        g.fillStyle(0xffffff, 0.1 * beat).fillPoints(pts, true);
        g.lineStyle(3, 0xffffff, 0.35 + 0.35 * beat).strokePoints(pts, true);
        continue;
      }
      const on = sd === chosen;
      if (on) g.fillStyle(0xffd23f, 0.35).fillPoints(pts, true);
      g.lineStyle(on ? 4 : 2, on ? 0xffd23f : 0xffffff, on ? 0.95 : 0.4).strokePoints(pts, true);
    }
  }

  /** Tope de tiempo: se salta lo que falte y sale el globo con el ganador que ya se sepa (o por las rondas decididas). */
  duelForceHit(now: number) {
    const d = this.m.duel;
    if (!d) return;
    d.winner ??= d.pending ?? duelWinner(d.rounds.map((r) => r.winner ?? 'tie'), d.receiver);
    d.stage = 'hit';
    d.waitUntil = now + NET_DUEL.hitWaitMs;
    d.ring.clear();
    this.m.setSlowMo(1);
    if (this.m.net && d.judge) this.m.net.sendAction('duel-result', { w: d.winner === 'player' ? 1 : 0 });
  }

  /** El golpe final lo da el ganador (este teléfono o el bot): cierra el duelo y manda el GLOBO DISPARADO. */
  duelFinish() {
    const d = this.m.duel;
    if (!d) return;
    const w = (d.winner ?? d.receiver) as Who;
    const loser = w === 'player' ? this.m.bot : this.m.player;
    const side = d.side ?? defaultAimSide(loser.y, LAT_C);
    this.duelEnd(false);
    this.duelLaunchLob(w, side);
  }

  /** Trayectoria con el tiempo de vuelo `T0` exacto hasta (tx, ty) (si no pasa la red con margen, se alarga como aimShot). */
  duelTimedShot(s: BallState, tx: number, ty: number, T0: number) {
    const dx = tx - s.x;
    const dy = ty - s.y;
    let T = T0;
    for (let i = 0; i < 25; i++) {
      const vx = dx / T;
      const vz = (0.5 * GRAVITY * T * T - s.z) / T;
      const tn = (NET_X - s.x) / vx;
      const zn = s.z + vz * tn - 0.5 * GRAVITY * tn * tn;
      if (tn <= 0 || tn >= T || zn > netTapeHeight(s.y + dy * (tn / T)) + NET_BALL_CLEARANCE + NET_DUEL.lob.margin) break;
      T *= 1.08;
    }
    s.damp = undefined;
    s.fric = undefined;
    s.ay = undefined;
    s.g = undefined;
    s.vx = dx / T;
    s.vy = dy / T;
    s.vz = (0.5 * GRAVITY * T * T - s.z) / T;
    this.m.curveLob(s, tx, ty, T);
    this.m.highLob(s, T);
  }

  /**
   * GLOBO DISPARADO del ganador a la esquina del fondo de `side` (física normal desde aquí): el de siempre (brillo y rayos del
   * máximo, estela amarilla, la cámara se aleja con maxLob), pero con el TIEMPO DE VUELO ajustado al rival: lo que tarda en
   * correr hasta la esquina sin contar su estirada. Corriendo llega justo (normalmente estirándose); con DEFENSIVO llega bien.
   */
  duelLaunchLob(w: Who, side: -1 | 1) {
    const a = w === 'player' ? this.m.player : this.m.bot;
    const loser = w === 'player' ? this.m.bot : this.m.player;
    const s = this.m.ball.s;
    const c = this.duelHold(w);
    const tg = lobTarget(w, side, COURT, LAT_C, HALF_W);
    s.x = c.x;
    s.y = c.y;
    s.z = c.z;
    s.vx = s.vy = s.vz = 0;
    const speed = loser === this.m.bot ? this.m.ai.speed : PLAYER_SPEED;
    const T = lobFlightS(Math.hypot(tg.x - loser.x, tg.y - loser.y), speed, LUNGE_RANGE);
    this.duelTimedShot(s, tg.x, tg.y, T);
    this.m.ball.setPower(false);
    this.m.ball.setIgnited(false);
    this.m.ball.setKind('lob');
    this.m.ball.setMaxCharge(true); // brillo, rayos y estela amarilla del GLOBO DISPARADO (después de setKind)
    this.m.maxLob = { hitter: w }; // la cámara pasa del zoom de la red al alejamiento del globo
    this.m.maxLobWide = true;
    a.ch.setCharging(false);
    const fx = a.ch.swing(true, false, false, false);
    this.m.state.setBounces(0, 'duelLaunchLob');
    if (w === 'player') {
      if (this.m.net) this.m.shot.setNetHit({ charged: true, overhead: false, volley: false, shock: true }); // el rival ve el mismo GLOBO DISPARADO
      this.m.hitsCtl.recordHit('player', true);
      this.m.ai.onPlayerHit(false);
    } else {
      this.m.hitsCtl.recordHit('bot', true);
      this.m.ai.onBotHit();
    }
    this.m.hitFxCtl.hitFxAt(fx, s.x, s.y, s.z, false, 1);
    if (this.m.hitsCtl.rallyForcedShot) {
      this.m.netLink.netFlushHit();
      return;
    }
    const pc = project(s.x, s.y, s.z);
    this.m.time.delayedCall(fx, () => {
      shockFx(this.m, pc.sx, pc.sy, pc.s);
      sfx(this.m, 'electricidad', 0.8);
      this.m.hitsCtl.maxContactFlash(pc.sx, pc.sy, pc.s);
    });
    const h = this.m.headPos(a);
    this.m.popText(h.x, h.y - 10, '¡SUPER GLOBO!', '#ffd23f', 34);
    this._duelDefend = loser === this.m.bot ? 'bot' : 'player';
    this._duelLungeRoll = null;
    this.m.duelLobUntil = performance.now() + NET_DUEL.lobGraceMs;
    // En 2v2 también son estos dos quienes disputaron la red: el resto puede seguir su lógica normal.
    this.m.duelFrozen = {
      player: { x: this.m.player.x, y: this.m.player.y },
      bot: { x: this.m.bot.x, y: this.m.bot.y },
    };
    stopMotion(this.m.motion);
    this.m.player.ch.setMoving(false, 0);
    this.m.bot.ch.setMoving(false, 0);
    this.m.netLink.netFlushHit();
  }

  /** Mantiene a los dos contendientes del duelo en su posición mientras el globo decide el punto. */
  keepDuelActorsFrozen() {
    const f = this.m.duelFrozen;
    if (!f) return;
    this.m.player.x = f.player.x;
    this.m.player.y = f.player.y;
    this.m.bot.x = f.bot.x;
    this.m.bot.y = f.bot.y;
    this.m.player.ch.setMoving(false, 0);
    this.m.bot.ch.setMoving(false, 0);
  }

  /** La devolución del globo (o el punto) vuelve a soltar a los participantes del duelo. */
  releaseDuelActors() {
    this.m.duelFrozen = null;
  }

  /** Quita todo lo del duelo. `restore` = devolver la pelota como estaba (cancelado sin golpe final). */
  duelEnd(restore: boolean) {
    const d = this.m.duel;
    if (!d) return;
    this.m.duel = null;
    this.duelHideButtons(false);
    this.duelControls(false);
    for (const { actor, alpha, sprites, tweens } of d.spectators) {
      actor.ch.setAlpha(alpha);
      for (const sp of sprites) if (sp.active && sp.anims.isPaused) sp.anims.resume();
      for (const tween of tweens) if (tween.isPaused()) tween.resume();
    }
    // por si se cortó con el aro abierto: los personajes vuelven a animarse y la pelota deja de girar sola
    for (const sp of [...spritesIn(this.m.player.ch), ...spritesIn(this.m.bot.ch)]) if (sp.anims?.isPaused) sp.anims.resume();
    this.m.ball.spinExtra = 0;
    d.gaze.destroy();
    d.vignette.destroy();
    d.vig2?.destroy();
    d.press.destroy(!this.m.cine.active);
    d.ring.destroy();
    d.aimG?.destroy();
    d.score.destroy();
    this.m.setSlowMo(1);
    this.m.player.ch.setCharging(false);
    this.m.bot.ch.setCharging(false);
    this.m.chargeSprite.hide(); // la carga al máximo del ganador se apaga con el golpe
    this.m.chargeAura.hide();
    this.m.chargeSparks.hide();
    this.m.chargeCtl.setRivalChargeT(0);
    this.m.chargeCtl.rivalChargeFx(0);
    this.m.rivalChargeSprite.hide();
    this.m.chargeCtl.syncAbilityLock(); // los botones vuelven a estar disponibles
    if (restore) Object.assign(this.m.ball.s, d.saved);
    this.m.netCineSeen = true; // el rival sigue desde donde quedó (no salta al último estado que llegó)
  }

  /** Cancela el duelo (punto decidido, reconexión, golpe del rival, fin del partido): el partido sigue normal. */
  duelAbort(_reason: string) {
    if (!this.m.duel) return;
    this.duelEnd(_reason !== 'hit' && _reason !== 'point' && _reason !== 'end');
    if (this.m.cine.active) this.m.cine.cancel();
  }

  // ---- red
  /** El juez (el que recibe la pelota) empezó el duelo: aquí se ve el mismo inicio y el mismo peloteo (su plan de golpes). */
  netRemoteDuelStart(d: ActionMsg['data']) {
    if (this.m.duel || this.m.cineLock || this.m.phase !== 'rally') return;
    const pos = this.m.netRemotePowers.netBotPos(d?.x, d?.y);
    if (!pos) return;
    this._duelUsed = true;
    this.duelStart('bot', { pos, plan: [Number(d?.a), Number(d?.b), Number(d?.c)] });
  }

  /** Toque del rival: su error en ms contra el cierre de SU aro, en la ronda `r`. Los dos teléfonos ven su número (o ¡PRONTO!); solo el juez lo guarda para decidir. */
  netRemoteDuelTap(r: number, ms: number) {
    const d = this.m.duel;
    if (!d) return;
    const rr = d.rounds[r];
    if (!rr || rr.resolved || !Number.isFinite(ms) || !tapInWindow(ms, rr.ringMs) || rr.rivalEarly || rr.shownB) return;
    const diff = Math.round(ms);
    if (tapIsEarly(diff, rr.ringMs)) {
      // demasiado PRONTO: fallo del rival (sin toque), tiembla su pelota del marcador
      rr.rivalEarly = true;
      rr.shownB = true;
      d.score.shake(r);
      const hb = this.m.headPos(this.m.bot);
      this.m.popText(hb.x, hb.y - 20, '¡PRONTO!', '#ff6b78', 40);
      return;
    }
    if (d.judge && rr.rival === null) rr.rival = diff;
    this.duelShowMs('bot', diff, r);
  }

  /** (no-juez) resultado de una ronda del juez: 'w' 1 = ganó SU jugador (aquí, el rival), 2 = ganó el otro, 0 = empate; p / b = errores de cada uno. */
  netRemoteDuelRound(data: ActionMsg['data']) {
    const d = this.m.duel;
    if (!d || d.judge) return;
    const r = Number(data?.r);
    const rr = Number.isInteger(r) ? d.rounds[r] : undefined;
    if (!rr || rr.resolved) return;
    const p = Number(data?.p);
    const b = Number(data?.b);
    // lo del emisor se invierte: su jugador es mi rival
    this.duelApplyRound(d, r, roundFromWire(Number(data?.w)), b === NO_TAP || !Number.isFinite(b) ? null : b, p === NO_TAP || !Number.isFinite(p) ? null : p);
  }

  /** Ganador del duelo según el juez: 1 = ganó SU jugador (para este teléfono, el rival). */
  netRemoteDuelResult(w: number) {
    const d = this.m.duel;
    if (!d || d.judge) return;
    d.pending = w === 1 ? 'bot' : 'player';
    if (d.stage === 'wait') this.duelDecide(d.pending);
  }

  /** Lado que eligió el ganador remoto (sus coordenadas → las de aquí). */
  netRemoteDuelAim(side: number) {
    const d = this.m.duel;
    if (!d || d.winner !== 'bot' || !Number.isFinite(side) || side === 0) return;
    d.side = mirrorSide(side);
  }

  /**
   * ESTIRADA del BOT al globo del duelo: solo defendiendo el globo final, si la pelota no entra en su alcance normal pero sí en el
   * ampliado. Lo intenta con probabilidad según su nivel (una vez por globo). Devuelve true si se tira (el golpe sale al contacto).
   */
  botDuelLunge(s: BallState): boolean {
    const bt = this.m.bot;
    if (!this.m.inReach(bt, s, LUNGE_RANGE, LUNGE_MAX_Z)) return false;
    if (this.duelLungeRoll === null) this._duelLungeRoll = Math.random() < NET_DUEL.botLunge.base + NET_DUEL.botLunge.k * this.m.ai.d;
    if (!this.duelLungeRoll) return false;
    // contacto previsto: la pelota dentro de LUNGE_CONTACT_S
    const p = { ...s };
    let bounces = this.m.bounces;
    for (let t = 0; t < LUNGE_CONTACT_S; t += 1 / 120) {
      const ev = stepBall(p, 1 / 120);
      if (ev === 'net' || (ev === 'bounce' && ++bounces >= 2)) return false;
    }
    this._duelDefend = null;
    this._duelLungeRoll = null;
    const side = p.y > bt.y ? 1 : -1;
    bt.ch.facing = side;
    if (!bt.ch.lunge(side)) bt.ch.swing();
    bt.stun = LUNGE_RECOVER + LUNGE_CONTACT_S;
    const ms = Math.max(60, LUNGE_CONTACT_S * 1000);
    this.m.tweens.add({ targets: bt, x: clamp(p.x - bt.dir * 15, B_X[0], B_X[1]), y: clamp(p.y - side * Math.min(LUNGE_ARM, Math.abs(p.y - bt.y)), Y_MIN, Y_MAX), duration: ms, ease: 'Quad.easeOut' });
    this.m.hitFxCtl.dustFx(bt.x, bt.y);
    this.m.time.delayedCall(ms, () => {
      if (this.m.phase !== 'rally' || this.m.lastHitter !== 'player') return;
      const b = this.m.ball.s;
      b.z = Math.max(b.z, 18);
      aimShot(b, NET_X - (NET_X - COURT.left) * rand(0.6, 0.85), LAT_C + rand(-0.45, 0.45) * (HALF_W - 30), SHOT_SPEED * 0.72, 80);
      this.m.ball.setPower(false);
      this.m.ball.setKind('lob');
      this.m.lastHitter = 'bot';
      this.m.state.setBounces(0, 'botDuelLunge');
      this.m.ai.onBotHit();
      this.m.hitFxCtl.hitFx(b.x, b.y, b.z, false);
    });
    return true;
  }
}
