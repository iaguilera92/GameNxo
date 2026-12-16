/**
 * TEMA: TIEMPO LENTO (paso 9, docs/ANALISIS-PARTIR-MATCHSCENE.md D.1): el DEFENSIVO a cámara lenta con su cinemática (startSlowmo,
 *       updateSlowmoHit, slowmoCamera, slowmoShot, slowmoAbort; solo con localStorage 'dev.slowmoCine' = '1': slowmoCineOn), la cámara cercana
 *       que se suelta sola (slowCam, slowCamHold, slowCamX) y el oscurecido del sprint lento (updateSlowDash, slowDim, slowDimA; slowDash hoy
 *       queda siempre en false: el poder pasó al METEORO, solo se apaga lo que quede). Movido tal cual desde MatchScene.ts.
 * NO HACE: la velocidad del tiempo del partido (setSlowMo / slowMo siguen en la escena: los usan el duelo y los remates), el METEORO y el
 *          SAMURAI (startMeteor, defDim: siguen en la escena), el DASH (updateDashHit llama a updateSlowmoHit por reenvío).
 * ESTADO PROPIO (private): slowDash, slowDim. Públicos (la escena los usa por reenvío): slowCam, slowCamHold, slowCamX (cámara y pausa del
 *      COMBO), slowmoActive, slowDimA (la mascota sobre el oscuro).
 * ESCRIBE COMPARTIDO: el jugador (posición, vanished / warp, sprint), m.dashHit, la pelota en el golpe, la cámara; el realce por el árbitro
 *      (m.ui 'slow').
 * LEE: m.player, m.ball, m.phase, m.lastHitter, m.dashRun / dashHit; m.tut.tutorialDimShown() (no oscurece sobre la guía).
 * ETAPA del cuadro: 'jugador' (updateSlowDash), 'camara' (slowCam*), el DASH (updateSlowmoHit). CICLO: resetMatchSlowDash en init;
 *      slowmoAbort en pointTo.
 * CASOS: usuario ✔ (es el DEFENSIVO del jugador) · rival bot — · rival online — (en red sin la cinemática: slowmoCineOn && !net2).
 */
import type { MatchScene } from '../../MatchScene';
import type { ShotFlags } from '../ShotFlags';
import Phaser from 'phaser';
import { COURT, DEFENSIVE_CONTACT_Z, LUNGE_RANGE, LUNGE_RECOVER, LUNGE_ARM, NET_X, PLAYER_SPEED, SHOT_SPEED } from '../../../config';
import { aimShot } from '../../../objects/Ball';
import { VIEW, project } from '../../../view/projection';
import { LOB_SMASH } from '../../../logic/LobSmash';
import { spritesIn } from '../../../fx/SmashCinematic';
import { runAnimRate, stopMotion } from '../../../logic/PlayerMotion';
import { SLOWMO_CINE } from '../../../fx/slowmoCine';
import { SLOW_DASH, SLOWMO } from '../../../logic/DefensiveMoves';
import { sfx } from '../../../fx/sfx';
import { LAT_C, P_X, DASH_BACK_REACH, rand, clamp } from '../constants';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';

export class SlowDashCtl {
  constructor(private readonly m: MatchScene) {}
  /** TIEMPO LENTO (DEFENSIVO LEGENDARIO): cuánto se acercó la cámara (0..1) y si se mantiene (cinemática en curso) o se suelta sola */
  slowCam = 0;
  slowCamHold = false;
  /** TIEMPO LENTO: acercamiento extra (0..1) hasta el golpe, tras el primer zoom */
  slowCamX = 0;
  /** (paso 4) reinicio: TIEMPO LENTO: sin su oscurecido. Antes, líneas de init (mismo orden, mismo lugar). */
  resetMatchSlowDash() {
    this.slowDim = undefined; // (09-12-2026) TIEMPO LENTO
    this.slowDimA = 0;
    this.slowDash = false;
  }
  /**
   * TIEMPO LENTO (DEFENSIVO LEGENDARIO, 18-11-2026): el mundo va a cámara lenta (SLOWMO.k) mientras el personaje corre a la pelota; al llegar
   * empieza una cinemática de 2 s con el partido congelado: la cámara se acerca y se estira a por la pelota (clip dive a cámara lenta); al
   * final devuelve con un golpe cargado al máximo y la cámara vuelve sola. Garantía de devolución como el DASH. En red (lo decide este
   * teléfono): el rival ve la carrera (por los estados, también lenta), y al llegar recibe 'defensive' kind 'slowmo' (la cinemática, sin mover su cámara).
   */
  startSlowmo(): boolean {
    const pl = this.m.player;
    const plan = this.m.dashPlan(SLOWMO.minT);
    if (!plan) {
      // (27-11-2026, usuario) sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const side = plan.y > pl.y ? 1 : -1; // lado de la pantalla hacia el que se estira
    // la carrera termina un poco ANTES de la pelota (atrás y al costado): lo que falta lo avanza la estirada, en la cinemática (suspenso)
    const aerial = plan.z > DEFENSIVE_CONTACT_Z;
    const tx = clamp(plan.x - pl.dir * (aerial ? 18 : 15 + SLOWMO.ax), P_X[0], P_X[1]);
    const ty = clamp(aerial ? plan.y : plan.y - side * (LUNGE_ARM + SLOWMO.ay), Y_MIN, Y_MAX);
    const runT = Math.max(0.3, plan.t - SLOWMO.lead); // s de juego hasta empezar la cinemática
    this.m.stopCharge();
    stopMotion(this.m.motion);
    this.slowmoAbort(); // (por si quedaba algo de otro)
    this.slowmoActive = true;
    pl.vanished = true; // sin golpe normal mientras corre
    pl.ch.setMoving(false, 0);
    pl.ch.setSprint(true, Math.sign(ty - pl.y) || 1);
    // ritmo de las zancadas = lo que avanza de verdad en pantalla (en cámara lenta el mundo va a SLOWMO.k: sin esto corría mucho y avanzaba poco)
    const speedK = (Math.hypot(tx - pl.x, ty - pl.y) / runT) / PLAYER_SPEED;
    this.m.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty, slowmo: { side, started: false, rate: runAnimRate(speedK) / SLOWMO.k } };
    this.m.legendFade = false;
    this.m.setSlowMo(SLOWMO.k);
    this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.m.setSlowMo(1));
    const p = project(pl.x, pl.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth, 0x9be7ff);
    sfx(this.m, 'dash-destello', 0.7);
    this.m.cameras.main.flash(120, 190, 230, 255);
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    this.m.tweens.add({ targets: pl, x: tx, y: ty, duration: runT * 1000, ease: 'Sine.easeInOut' }); // (los tweens van a cámara lenta: son segundos de juego)
    for (let i = 0; i < 3; i++) {
      this.m.time.delayedCall(runT * 1000 * ((i + 1) / 4), () => {
        if (!this.m.shot.dashHit?.slowmo) return;
        this.m.renderActors();
        this.m.dashFx.ghost(pl.ch, i, pl.ch.depth);
      });
    }
    return true;
  }
  /** Cada fotograma de la carrera lenta: al llegar (SLOWMO.lead s antes del contacto) empieza la cinemática; si la pelota ya no va a por ti, se cancela. */
  updateSlowmoHit(d: NonNullable<ShotFlags['dashHit']>, dt: number) {
    const sm = d.slowmo;
    if (!sm || sm.started) return;
    const s = this.m.ball.s;
    if (this.m.phase !== 'rally' || this.m.lastHitter === 'player' || this.m.bounces >= 2 || s.vx > 0 || s.x < P_X[0] - DASH_BACK_REACH) {
      this.slowmoAbort();
      return;
    }
    const pl = this.m.player;
    // la penumbra (solo se ven los dos personajes y la pelota) y el ritmo de las zancadas, cada fotograma de la carrera
    this.m.energyCine.drawDark(SLOWMO.dark, Math.min(this.m.game.loop.delta / 1000, 0.05));
    for (const sp of spritesIn(pl.ch)) if (sp.anims) sp.anims.timeScale = sm.rate;
    d.elapsed += dt;
    if (s.x < NET_X && s.z > DEFENSIVE_CONTACT_Z && d.elapsed >= d.t - SLOWMO.lead && this.m.defensiveContact(pl, s, false, true)) {
      this.slowmoAbort();
      this.m.forcedHit();
      return;
    }
    if (d.elapsed < d.t - SLOWMO.lead || s.x >= NET_X || s.z > DEFENSIVE_CONTACT_Z || Math.hypot(s.x - pl.x, s.y - pl.y) > LUNGE_RANGE + SLOWMO.ay) return;
    sm.started = true;
    this.m.tweens.killTweensOf(pl);
    this.m.setSlowMo(1);
    pl.vanished = false;
    pl.warp = 1;
    pl.ch.setSprint(false, 0);
    pl.ch.setMoving(false, 0);
    pl.ch.facing = sm.side;
    // donde acaba la estirada: junto a la pelota (que queda quieta durante la cinemática); ahora está atrás y al costado, y la AVANZA
    const from = { x: pl.x, y: pl.y };
    const to = { x: clamp(s.x - pl.dir * 15, P_X[0], P_X[1]), y: clamp(s.y - sm.side * LUNGE_ARM, Y_MIN, Y_MAX) };
    // la estirada empieza ya (se congela en su primer cuadro) y, al soltarse, dura justo SLOWMO.leadMs
    if (!pl.ch.lunge(sm.side)) pl.ch.swing();
    const sprites = spritesIn(pl.ch);
    for (const sp of sprites) if (sp.anims) sp.anims.timeScale = SLOWMO.spriteK;
    this.slowCamHold = true;
    this.slowCam = 0;
    this.slowCamX = 0;
    sfx(this.m, 'cargando', 0.6);
    this.m.net?.sendAction('defensive', { kind: 'slowmo', x: from.x, y: from.y, tx: to.x, ty: to.y, side: sm.side, ms: SLOWMO.hitMs });
    this.m.cine.start({
      profile: SLOWMO_CINE,
      freeze: [...sprites, ...spritesIn(this.m.bot.ch)],
      executor: sprites,
      leadMs: SLOWMO.leadMs,
      focus: () => this.m.cineFocus(pl),
      onFrame: (e) => {
        this.slowCam = clamp(e / SLOWMO.zoomInMs, 0, 1);
        this.slowCamX = clamp((e - SLOWMO.zoomInMs) / (SLOWMO.hitMs - SLOWMO.zoomInMs), 0, 1); // sigue acercándose hasta el golpe
        // la estirada AVANZA hacia la pelota (despacio: suspenso); llega justo al contacto
        const u = clamp(e / (SLOWMO.hitMs - 150), 0, 1);
        const m = u * u * (3 - 2 * u);
        pl.x = from.x + (to.x - from.x) * m;
        pl.y = from.y + (to.y - from.y) * m;
        this.m.renderActors();
        this.m.energyCine.drawDark(SLOWMO.dark, 0.016);
        this.slowmoCamera();
      },
      onHit: () => {
        this.slowCamHold = false;
        this.m.shot.dashHit = null;
        this.slowmoActive = false;
        this.m.legendFade = true; // la penumbra se va sola (update)
        pl.x = to.x;
        pl.y = to.y;
        if (this.m.phase === 'rally' && this.m.lastHitter !== 'player' && s.x < NET_X) this.slowmoShot(sm.side);
        else this.slowmoAbort();
      },
      onCancel: () => this.slowmoAbort(),
    });
  }
  /** La cámara cercana de la cinemática de TIEMPO LENTO (el partido congelado no pasa por el código de cámara normal). */
  slowmoCamera() {
    const cam = this.m.cameras.main;
    const pp = project(this.m.player.x, this.m.player.y);
    const se = this.slowCam * this.slowCam * (3 - 2 * this.slowCam);
    cam.setZoom(VIEW.CAM_ZOOM * (1 + (SLOWMO.zoom - 1) * se + (SLOWMO.zoomEnd - SLOWMO.zoom) * this.slowCamX * se));
    cam.scrollY = (pp.sy - SLOWMO.focusLift - this.m.scale.height / 2) * se;
    cam.scrollX += (this.m.baseScrollX + (pp.sx - VIEW.W / 2) * (VIEW.FOLLOW + (1 - VIEW.FOLLOW) * 0.5 * se) - cam.scrollX) * 0.2;
    this.m.lobVignette.setAlpha(LOB_SMASH.vignette * se).setVisible(se > 0.01);
  }
  /** El golpe de la estirada de TIEMPO LENTO: devolución cargada al máximo, rápida y al fondo. */
  private slowmoShot(side: number) {
    this.m.hitDbg?.why('slowmo');
    const pl = this.m.player;
    const s = this.m.ball.s;
    this.m.timing.clear();
    this.m.stopCharge();
    const tgx = NET_X + (COURT.right - NET_X) * rand(0.7, 0.9);
    const tgy = LAT_C + rand(-0.6, 0.6) * (HALF_W - 30);
    s.z = Math.max(s.z, 20);
    aimShot(s, tgx, tgy, SHOT_SPEED * 1.45, 10);
    this.m.ball.setPower(false);
    this.m.ball.setKind('normal');
    this.m.ball.setMaxCharge(true);
    if (this.m.net) this.m.shot.netHit = { charged: true, overhead: false, volley: false, lunge: side }; // el rival repite la estirada
    pl.stun = LUNGE_RECOVER; // tirado y la recuperación de siempre
    this.m.recordHit('player', true);
    this.m.state.setBounces(0, 'SlowDashCtl.slowmoShot');
    this.m.ai.onPlayerHit(false);
    this.m.hitFx(s.x, s.y, s.z, true);
    this.m.dustFx(pl.x, pl.y);
    this.m.cameras.main.shake(220, 0.012);
    sfx(this.m, 'golpe-fuerte', 0.9);
    sfx(this.m, 'electricidad', 0.6);
  }
  /** Corta el TIEMPO LENTO en curso (punto terminado, cancelación): tiempo y cámara normales y el personaje en pie. */
  slowmoAbort() {
    const pl = this.m.player;
    const was = !!this.m.shot.dashHit?.slowmo;
    if (was) this.m.shot.dashHit = null;
    this.slowCamHold = false;
    if (this.slowmoActive || was) {
      this.m.legendFade = true; // la penumbra se va sola (update)
      this.m.tweens.killTweensOf(pl);
      this.m.setSlowMo(1);
      pl.vanished = false;
      pl.warp = 1;
      pl.ch.setSprint(false, 0);
    }
    this.slowmoActive = false;
  }
  slowmoActive = false;
  /** (09-12-2026) ¿TIEMPO LENTO con la cinemática anterior? solo con localStorage 'dev.slowmoCine' = '1' */
  slowmoCineOn() {
    try {
      return localStorage.getItem('dev.slowmoCine') === '1';
    } catch {
      return false;
    }
  }
  /** (09-12-2026) TIEMPO LENTO nuevo en curso (sprint del DASH en cámara lenta) */
  private slowDash = false;
  // (09-12-2026, usuario) el TIEMPO LENTO con el sprint del DASH a cámara lenta (startSlowDash) se quitó: el poder ahora es el METEORO (startMeteor).
  // `slowDash` queda siempre en false (updateSlowDash no hace nada).

  /** (09-12-2026, usuario) oscurecido de TIEMPO LENTO: todo menos la pelota, tu personaje y tu mascota (van por encima con depthBoost) */
  private slowDim?: Phaser.GameObjects.Graphics;
  slowDimA = 0;
  /** Cada fotograma: acerca un poco la cámara y oscurece mientras corre; al golpear o cortarse la jugada, vuelve todo a la normalidad. */
  updateSlowDash(realDt: number) {
    if (this.slowDash) {
      const done = this.m.phase !== 'rally' || this.m.lastHitter === 'player' || (!this.m.dashRun && !this.m.shot.dashHit);
      if (done) {
        this.slowDash = false;
        this.m.setSlowMo(1);
        this.slowCamHold = false; // (la cámara se suelta sola: slowCam baja en ~0,15 s)
      } else this.slowCam = Math.min(SLOW_DASH.cam, this.slowCam + realDt * SLOW_DASH.camRate);
    }
    if (!this.slowDash && this.slowDimA === 0) return;
    if (this.m.tut.tutorialDimShown()) return; // (el tutorial maneja su propio oscurecido)
    this.slowDimA += ((this.slowDash ? SLOW_DASH.dark : 0) - this.slowDimA) * Math.min(1, realDt * 6);
    if (!this.slowDash && this.slowDimA < 0.01) {
      this.slowDimA = 0;
      this.slowDim?.setVisible(false);
      this.m.ui.release('slow'); // (paso 7)
      return;
    }
    this.slowDim ??= this.m.add.graphics().setDepth(5600);
    const v = this.m.cameras.main.worldView;
    this.slowDim.clear().fillStyle(0x02060f, this.slowDimA).fillRect(v.x - 4, v.y - 4, v.width + 8, v.height + 8).setVisible(true);
    this.m.ui.set('slow', { playerBoost: 6000, ballBoost: 6000 }); // (paso 7)
  }
}
