/**
 * TEMA: tus DEFENSIVOS: el botón (dashPress, activateDash, activateDashCore, defDeep, defHeld, pickupBallHold, releaseDefHold,
 * defContactNow, defGuided), cada uno (SOMBRA: startShadow / updateShadowRun / endShadowRun; SUPERSALTO: startJump, superJumpPrep;
 * ALAS: startWings; PATINAJE: startSkate; PARPADEO: startBlink; RAYO: startLightning, lightningWarp), el DASH (dashPlan,
 * updateDashHit, startDashSprint, updateDashSprint, dashSprintOn), sus efectos (saltos, humo, hielo, portal) y el aviso de fallo (defFail). Movido tal cual desde MatchScene.ts.
 * NO HACE: los DEFENSIVOS del bot (bot/BotDriver.botFly…) y del rival online (net/NetRemotePowersCtl), los que ya tienen su archivo (ZONA, TIEMPO LENTO, METEORO, SAMURAI, PERRO, EVOLUCIÓN: powers/).
 * ESTADO PROPIO (private): defFailAt, pickupHoldSent, defBallHold / defHoldUntil (la pelota retenida por tu DEFENSIVO). Siguen en la escena: shadowRun,
 *   prepBallHoldUntil…
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): dashRun, defBallHold (se lee con defBallHold / ballHeldNow()).
 * ESCRIBE COMPARTIDO: m.shot.dashHit, m.dashRun, m.shadowRun, el jugador y la pelota durante el DEFENSIVO, la red ('defensive').
 * LEE: m.player, m.ball, m.phase, m.net, m.tut, getProfile().defensive.
 * ETAPA del cuadro: 'jugador' (updateDashHit, updateShadowRun, updateDashSprint). CICLO: por DEFENSIVO.
 * CASOS: usuario ✔ · rival bot — (bot/BotDriver; usa los efectos de aquí) · rival online — (net/NetRemotePowersCtl).
 */
import type { MatchScene } from '../../MatchScene';
import { COURT, DEFENSIVE_CONTACT_Z, DEFENSIVE_AIR_MAX_Z, HIT_MAX_Z, HIT_RANGE, NET_X, PLAYER_SPEED } from '../../../config';
import { stepBall } from '../../../objects/Ball';
import { Character, playerLook } from '../../../objects/Character';
import { getProfile } from '../../../logic/Profile';
import { petOfDefensive } from '../../../domain/defensivePowers';
import { SUPER_JUMP_PREP, SUPER_JUMP_PREP_S, applySuperJump } from '../../../fx/meteorFx';
import { VIEW, project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { lightningBodyFx, lightningDashFlash, lightningFloorTrail } from '../../../fx/elementImpactFx';
import { stopMotion } from '../../../logic/PlayerMotion';
import { DASH, arrivalTime, createRun, guaranteeStep, planSprint, sampleTrajectory, shouldCancelRun, stepRun } from '../../../logic/DashSprint';
import { IceTrail, iceSprayFx } from '../../../fx/iceTrailFx';
import { BLINK, DASH_WARP, JUMP, LIGHTNING, SHADOW, SKATE, skateEase, skateLean } from '../../../logic/DefensiveMoves';
import * as defFx from '../../../fx/defensiveFx';
import { WINGS, attachFireWings, wingsLand, wingsTakeoff } from '../../../fx/fireWings';
import { dashSfx, sfx } from '../../../fx/sfx';
import { DEF_FAIL_CD_MS, DEF_FAIL_TEXT, DEF_HOLD_MAX_MS, DEF_HOLD_MAX_Z, SERVICE_LINE_K, DEF_HOLD_DEPTH, P_X, DASH_BACK_REACH, clamp } from '../constants';
import { type Who, type Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';
import type { DashRun } from '../../../logic/DashSprint';

export class UserDefensiveCtl {
  constructor(private readonly m: MatchScene) {}
  private _dashRun: DashRun | null = null;
  /** DASH sprint en curso (src/logic/DashSprint.ts): mueve al jugador en arranque / sprint / frenada */
  get dashRun() { return this._dashRun; }
  setDashRun(v: typeof this._dashRun) { this._dashRun = v; }
  /**
   * TODOS los DEFENSIVOS: al pulsarlo con la pelota ya a su alcance (en tu cancha, a una altura que se pueda devolver), la
   * pelota se QUEDA donde está y la devuelve desde ahí: ya no falla porque la pelota siga su vuelo (es la única habilidad de recuperación).
   * Todos los defensivos piden su punto a dashPlan(): con la pelota retenida, dashPlan devuelve el punto de la pelota AHORA (con el tiempo
   * mínimo de su animación). Sin alcance (pelota lejos, alta o aún por pasar la red) queda la previsión de siempre.
   * (16-12-2026, usuario) queda quieta hasta que llegas y la devuelves (tope DEF_HOLD_MAX_MS) y el rival queda congelado (powers/DefHoldCtl).
   * 1v1 online: el rival recibe 'ball-hold' y deja quieta también la suya; en 2v2 online no se retiene (descuadraría a los bots del host).
   */
  private _defBallHold = false;
  private defHoldUntil = 0;
  get defBallHold() { return this._defBallHold; }
  /** ¿tu DEFENSIVO retiene la pelota ahora (sin soltarla como defHeld)? */
  ballHeldNow() { return this._defBallHold && performance.now() < this.defHoldUntil; }

  // ---------------------------------------------------------------- habilidades
  /**
   * DEFENSIVO que no se activa: un texto breve sobre el personaje con el motivo, como mucho uno cada 5 s por personaje (no
   * se repite aunque se pulse muchas veces). El tuyo también lo ve el rival online ('def-fail'); el del rival online llega por la red y el del bot
   * sale cuando lo usó y no llegó a la pelota.
   */
  private defFailAt: Record<Who, number> = { player: -1e9, bot: -1e9 };
  /**
   * DEFENSIVO pedido mientras recoge la raqueta (tú o el rival bot; RacketLostCtl.queueAfterPickup): la pelota que le llega se
   * queda quieta al entrar en su zona de retención (la misma del DEFENSIVO) hasta que termina la recogida y sale el DEFENSIVO. 1v1 online: tu
   * teléfono avisa 'ball-hold' (el otro la deja quieta también); el rival online decide la suya en su teléfono. Sin 2v2 online.
   */
  private pickupHoldSent = false;
  /** quita el aviso de DEFENSIVO no activado (si sigue en pantalla): al activarse solo se lee DEFENSIVO */
  clearDefFail(who: Who) {
    const t = this.m.defFailText[who];
    this.m.defFailText[who] = null;
    if (!t?.active) return;
    this.m.tweens.killTweensOf(t);
    t.destroy();
  }
  defFail(who: Who, code: string, remote = false) {
    const text = DEF_FAIL_TEXT[code];
    if (!text || this.m.phase === 'over') return;
    const now = this.m.time.now;
    if (now - this.defFailAt[who] < DEF_FAIL_CD_MS) return;
    this.defFailAt[who] = now;
    const a = who === 'player' ? this.m.player : this.m.bot;
    const h = this.m.headPos(a);
    this.m.defFailText[who] = this.m.popText(h.x, h.y - 10, text, '#ff9aa3', 22);
    if (who === 'player' && !remote && this.m.net && !this.m.net2) this.m.net.sendAction('def-fail', { c: code });
  }
  /** pausas del tutorial y momentos guiados en que el DEFENSIVO está bloqueado a propósito: sin aviso. de vuelta del director: lo
   * del tutorial va en this.tut.defensiveGuided(), en el mismo lugar del || (todo es de solo lectura) */
  defGuided() {
    return !!(this.m.remateCine || this.m.remateFall || this.m.tut.defensiveGuided() || this.m.paused || this.m.cineLock || this.m.duel || !this.m.chargeCtl.unlocked('defensive'));
  }
  /** Botón DEFENSIVO: lo usa y, si no se activó, avisa por qué. */
  dashPress(): boolean {
    const guided = this.defGuided();
    const pl = this.m.player;
    // recogiendo la raqueta: primero se ve la recogida y al terminarla sale el DEFENSIVO (la pelota espera: pickupBallHold)
    if (!guided && !pl.racket && pl.ch.pickingUp && this.m.racketCtl.queueAfterPickup(pl, () => this.dashPress())) return true;
    const early = this.m.ball.s.x > NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH; // la pelota aún no llegó a la mitad de tu cuadro de saque
    const why = pl.racket ? 'racket' : this.m.serveLock ? 'serve' : this.m.phase !== 'rally' || this.m.lastHitter !== 'bot' || pl.vanished || early ? 'wait' : 'late';
    // CARGANDO GOLPE + DEFENSIVO: el DEFENSIVO manda; la carga se cancela ANTES (no cuenta como golpe para el Perfect Timing)
    if (this.m.charging && !guided) {
      this.m.chargeCtl.stopCharge();
      this.m.timing.clear();
    }
    const ok = this.activateDash();
    if (ok) this.m.ev?.mark('defensive');
    // (18-12-2026, usuario) LOG: cada DEFENSIVO pulsado (cuál, si salió y si no, por qué)
    this.m.diag?.log(ok ? 'def-use' : 'def-fail', { id: getProfile().defensive, ...(ok ? {} : { why }), evo: this.m.defEvoCtl.evoReady, phase: this.m.phase });
    if (ok) this.m.defEvoCtl.onDefensiveUsed(); // cuenta el uso (evolución del defensivo)
    if (ok) this.clearDefFail('player');
    if (!ok && !guided && !(this.m.net2 && petOfDefensive(getProfile().defensive))) this.defFail('player', why);
    return ok;
  }
  /** ¿la pelota ya pasó la red y llegó a la zona desde la que se puede usar el DEFENSIVO (DEF_HOLD_DEPTH de tu cuadro de saque)? */
  defDeep() {
    return this.m.ball.s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
  }
  activateDash(): boolean {
    if (!this.m.player.racket) this.m.racketCtl.skipPickup(this.m.player); // recogiendo la raqueta (ya no está en el suelo): el DEFENSIVO corta la recogida
    // solo se retiene si la pelota del rival ya pasó la red y avanzó hasta un poco antes de la mitad de tu cuadro de saque
    // (DEF_HOLD_DEPTH de la distancia red - línea de saque); antes de eso, el DEFENSIVO de siempre (previsión de su vuelo)
    const deep = this.defDeep();
    // en el peloteo normal el DEFENSIVO no se activa hasta que la pelota del rival pasó la red y llegó
    // casi a la mitad de TU cuadro de saque (los puntos guiados del tutorial llevan sus propias reglas en activateDashCore)
    if (this.m.phase === 'rally' && this.m.lastHitter === 'bot' && !this.m.serving && !this.defGuided() && !deep) return false;
    // con la pelota ALTA (sobre DEF_HOLD_MAX_Z) no se retiene: el DEFENSIVO va a donde va a caer (dashPlan) y la devuelve al bajar
    this._defBallHold = !this.m.net2 && this.m.phase === 'rally' && this.m.lastHitter === 'bot' && !this.m.serving && this.m.ball.s.vx < 0 && deep && this.m.ball.s.z <= DEF_HOLD_MAX_Z && !!this.defContactNow(0);
    const ok = this.activateDashCore();
    if (ok && this._defBallHold && this.m.shot.dashHit) {
      // (16-12-2026, usuario) se retiene hasta que llegas y la devuelves (tu golpe la suelta: lastHitter pasa a 'player'); el tope
      // DEF_HOLD_MAX_MS es solo por si su golpe no sale. Antes: lo que tardaba su animación + 0,9 s
      const ms = DEF_HOLD_MAX_MS;
      this.defHoldUntil = performance.now() + ms;
      this.m.net?.sendAction('ball-hold', { ms });
    } else this._defBallHold = false;
    return ok;
  }
  defHeld(): boolean {
    if (!this._defBallHold) return false;
    if (this.m.shot.dashHit && performance.now() < this.defHoldUntil && this.m.phase === 'rally' && this.m.lastHitter === 'bot') return true;
    this.releaseDefHold();
    return false;
  }
  pickupBallHold(): boolean {
    if (this.m.phase !== 'rally' || this.m.net2) return false;
    const s = this.m.ball.s;
    const rc = this.m.racketCtl;
    const mine = rc.pickupQueued(this.m.player) && this.m.lastHitter === 'bot' && s.vx < 0 && s.x <= NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
    const bot = !this.m.net && !this.m.doubles && rc.pickupQueued(this.m.bot) && this.m.lastHitter === 'player' && s.vx > 0 && s.x >= this.m.botDriver.botHoldZoneX();
    if (mine && !this.pickupHoldSent) {
      this.pickupHoldSent = true;
      this.m.net?.sendAction('ball-hold', { ms: Math.round(rc.pickupLeftMs(this.m.player) + 200) });
    }
    if (!mine) this.pickupHoldSent = false;
    return mine || bot;
  }
  releaseDefHold() {
    if (!this._defBallHold) return;
    this._defBallHold = false;
    this.m.net?.sendAction('ball-hold', { ms: 0 }); // el rival la suelta también (su propio golpe llega aparte)
  }
  /** Punto de contacto de la pelota AHORA (sin previsión) si se puede devolver con el DEFENSIVO; null si no. */
  defContactNow(minT: number): { x: number; y: number; z: number; t: number } | null {
    const s = this.m.ball.s;
    const reachable = s.x >= P_X[0] - DASH_BACK_REACH && s.x <= P_X[1] + 30 && s.y >= Y_MIN - 30 && s.y <= Y_MAX + 30 && s.z <= this.defensiveMaxZ() && s.x <= NET_X - 30;
    if (!reachable || !this.inDefensiveCourt(s.x, s.y)) return null;
    return { x: s.x, y: s.y, z: s.z, t: minT };
  }

  /** DASH: desaparece y reaparece donde llegará la pelota. */
  activateDashCore(): boolean {
    if (this.m.remateCine || this.m.remateFall) return false;
    const tutDef = this.m.tut.defensive(); // la guía decide el DEFENSIVO (guideDefensive); null = sigue lo normal
    if (tutDef !== null) return tutDef;
    if (this.m.paused || this.m.cineLock || this.m.duel || !this.m.chargeCtl.unlocked('defensive')) return false;
    // sin raqueta, durante el saque o sin pelota que devolver: el aviso lo da dashPress (breve y una vez cada 5 s)
    if (this.m.player.racket || this.m.serveLock) return false;
    if (this.m.phase !== 'rally' || this.m.lastHitter !== 'bot' || this.m.player.vanished) return false;
    // poder DESTELLO del defensivo (tienda): teletransporte + revés
    if (getProfile().defensive === 'blink') return this.startBlink();
    // RELÁMPAGO (épico): azul neón, rayo hasta la pelota con rastro de rayos en el suelo + revés
    if (getProfile().defensive === 'lightning') return this.startLightning();
    if (getProfile().defensive === 'flash') return this.m.samuraiCtl.startFlash();
    // (usuario) EMBESTIDA (DEFENSIVO del PERRO): se congela la jugada y el perro devuelve de un cabezazo
    if (petOfDefensive(getProfile().defensive)) { // EMBESTIDA de JAMES o COLETAZO de FLACA
      // 2v2 online: congelar UN teléfono descuadraría a los bots del host y al compañero (como TIEMPO LENTO)
      if (this.m.net2) {
        const hd = this.m.headPos(this.m.player);
        this.m.popText(hd.x, hd.y, 'Aún no en 2v2 online', '#cfe0ff', 22);
        return false;
      }
      return this.m.dogCtl.startDogDef();
    }
    // METEORO (legendario, id 'slowmo': reemplaza a TIEMPO LENTO): salto altísimo y caída en picada de fuego sobre la pelota.
    // No frena el mundo: vale también en el 2v2 online. (La cinemática anterior de TIEMPO LENTO sigue solo con localStorage 'dev.slowmoCine' = '1')
    if (getProfile().defensive === 'slowmo') return this.m.slowCtl.slowmoCineOn() && !this.m.net2 ? this.m.slowCtl.startSlowmo() : this.m.meteorCtl.startMeteor();
    // SOMBRA (clon que corre y cambio de lugar) y SUPERSALTO (salto hasta el punto)
    if (getProfile().defensive === 'shadow') return this.startShadow();
    if (getProfile().defensive === 'jump') return this.startJump();
    if (getProfile().defensive === 'wings') return this.startWings(); // ALAS DE FUEGO (épico)
    // PATINAJE (patinas dejando un camino de hielo). sin VOLTERETA
    if (getProfile().defensive === 'skate') return this.startSkate();
    // DASH avanzado: sprint visible hacia la pelota (dev.dashSprint = '0' → el teletransporte de siempre, abajo)
    if (this.dashSprintOn()) return this.startDashSprint();
    // DASH = devolución ASEGURADA: se busca un punto de golpeo antes del 2º bote (también si la pelota
    // aún no ha pasado la red). Con tiempo, teletransporte normal; si va justo, uno rápido.
    const normal = this.dashPlan(DASH_WARP.out + DASH_WARP.delay + DASH_WARP.in + 0.02);
    const plan = normal ?? this.dashPlan(DASH_WARP.fastOut + DASH_WARP.fastIn + 0.02);
    if (!plan) {
      // sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const fast = !normal;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);

    const pl = this.m.player;
    this.m.chargeCtl.stopCharge();
    const h0 = this.m.headPos(pl);
    this.m.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    pl.vanished = true;
    this.m.shot.setDashHit({ t: plan.t, elapsed: 0, x: tx, y: ty });
    this.portalFx(pl.x, pl.y);
    // en red el rival ve los mismos portales y la reaparición (netRemoteWarp)
    this.m.net?.sendAction('defensive', {
      kind: 'warp',
      x: pl.x,
      y: pl.y,
      tx,
      ty,
      out: (fast ? DASH_WARP.fastOut : DASH_WARP.out) * 1000,
      in: (fast ? DASH_WARP.fastIn : DASH_WARP.in) * 1000,
      delay: fast ? 0 : DASH_WARP.delay * 1000,
    });
    this.m.tweens.add({
      targets: pl,
      warp: 0,
      duration: (fast ? DASH_WARP.fastOut : DASH_WARP.out) * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        pl.x = tx;
        pl.y = ty;
        this.portalFx(tx, ty);
        this.m.tweens.add({
          targets: pl,
          warp: 1,
          duration: (fast ? DASH_WARP.fastIn : DASH_WARP.in) * 1000,
          delay: fast ? 0 : DASH_WARP.delay * 1000,
          ease: 'Back.easeOut',
          onComplete: () => (pl.vanished = false),
        });
      },
    });
    return true;
  }

  /**
   * SOMBRA: un clon oscuro de tu personaje sale corriendo hasta donde llegará la pelota; tú te quedas quieto. Al llegar
   * cambias tu lugar con él (te apareces allí y el clon se deshace) y devuelves: golpe asegurado como el DASH (dashHit).
   */
  startShadow(): boolean {
    const pl = this.m.player;
    const plan = this.dashPlan(SHADOW.runMin + 0.08);
    if (!plan) {
      // sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.08, SHADOW.runMin, SHADOW.runMax);
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    this.endShadowRun();
    // el clon: tu mismo personaje, teñido de sombra morada y algo transparente, corriendo
    const clone = new Character(this.m, 0, 0, playerLook(getProfile().skin), 'back', { inMatch: true });
    for (const sp of spritesIn(clone)) sp.setTint(SHADOW.tint);
    clone.setAlpha(SHADOW.alpha);
    clone.setSprint(true, ty - pl.y);
    this.m.shadowRun = { ch: clone, from: { x: pl.x, y: pl.y }, to: { x: tx, y: ty }, t: 0, dur, ghosts: 0, puff: { t: 0 } };
    pl.vanished = true; // te quedas quieto (y sin golpe normal) hasta el cambio
    pl.ch.setMoving(false, 0);
    this.m.shot.setDashHit({ t: plan.t, elapsed: 0, x: tx, y: ty });
    const p = project(pl.x, pl.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this.m, 'dash-shadow');
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    // el rival ve el mismo clon corriendo y el cambio de lugar (netRemoteDefensive)
    this.m.net?.sendAction('defensive', { kind: 'shadow', x: pl.x, y: pl.y, tx, ty, ms: dur * 1000 });
    this.updateShadowRun(0);
    return true;
  }

  /** Mueve el clon de SOMBRA; al llegar al punto, cambio de lugar (tú apareces allí). */
  updateShadowRun(dt: number) {
    const r = this.m.shadowRun;
    if (!r) return;
    if (this.m.phase !== 'rally' || this.m.lastHitter === 'player') return this.endShadowRun();
    r.t += dt;
    const k = Math.min(1, r.t / r.dur);
    const x = r.from.x + (r.to.x - r.from.x) * k;
    const y = r.from.y + (r.to.y - r.from.y) * k;
    const p = project(x, y);
    r.ch.setPosition(p.sx, p.sy).setScale(p.s * VIEW.CHAR_K).setDepth(p.sy);
    // estela de sombras detrás del clon
    if (r.ghosts < 3 && r.t >= (r.dur / 4) * (r.ghosts + 1)) this.m.dashFx.ghost(r.ch, r.ghosts++, r.ch.depth);
    this.shadowTrailPuff(r.ch, r.puff);
    if (k < 1) return;
    // CAMBIO DE LUGAR: humo morado donde estabas, apareces en el punto y el clon se deshace
    const pl = this.m.player;
    this.portalFx(pl.x, pl.y, 0x5a32b8, 0xd4bfff);
    this.shadowSmokeFx(pl.x, pl.y, false);
    pl.x = r.to.x;
    pl.y = r.to.y;
    pl.vanished = false;
    pl.warp = 1;
    this.portalFx(pl.x, pl.y, 0x9a6bff, 0xffffff);
    this.shadowSmokeFx(pl.x, pl.y, true);
    this.m.cameras.main.shake(90, 0.004);
    this.endShadowRun();
  }

  /** Quita el clon de SOMBRA (con un humito) y te devuelve el control si seguías esperando el cambio. */
  endShadowRun() {
    const r = this.m.shadowRun;
    if (!r) return;
    this.m.shadowRun = null;
    this.m.tweens.add({ targets: r.ch, alpha: 0, duration: 160, onComplete: () => r.ch.destroy() });
    if (this.m.player.vanished && !this.m.shot.dashHit) this.m.player.vanished = false;
  }

  /**
   * SUPERSALTO: salto en parábola hasta donde llegará la pelota (te ves en el aire, con sombras de estela) y caída con
   * onda de choque y polvo. Durante el vuelo no golpeas; al caer, devolución asegurada como el DASH (dashHit).
   */
  startJump(): boolean {
    const pl = this.m.player;
    const plan = this.dashPlan(JUMP.airMin + 0.06);
    if (!plan) {
      // sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.06, JUMP.airMin, JUMP.airMax);
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    const from = { x: pl.x, y: pl.y };
    pl.vanished = true; // en el aire: sin moverse ni golpe normal
    pl.ch.setMoving(false, 0);
    this.m.shot.setDashHit({ t: plan.t, elapsed: 0, x: tx, y: ty });
    // despegue: polvo e impulso
    this.m.hitFxCtl.dustFx(pl.x, pl.y);
    this.jumpTakeoffFx(pl.x, pl.y);
    this.takeoffSquash(pl);
    sfx(this.m, 'dash-jump');
    const h0 = this.m.headPos(pl);
    this.m.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    navigator.vibrate?.(25);
    // el rival ve el mismo salto en parábola y la caída (netRemoteDefensive)
    this.m.net?.sendAction('defensive', { kind: 'jump', x: from.x, y: from.y, tx, ty, ms: dur * 1000 });
    const st = { k: 0, ghosts: 0 };
    this.m.tweens.add({
      targets: st,
      k: 1,
      duration: dur * 1000,
      ease: 'Linear',
      onUpdate: () => {
        if (!pl.vanished) return; // el punto terminó o se canceló
        pl.x = from.x + (tx - from.x) * st.k;
        pl.y = from.y + (ty - from.y) * st.k;
        pl.lift = 4 * JUMP.height * st.k * (1 - st.k);
        if (st.ghosts < 3 && st.k >= (st.ghosts + 1) / 4) {
          this.m.view.renderActorPose(pl);
          this.m.dashFx.ghost(pl.ch, st.ghosts++, pl.ch.depth);
        }
      },
      onComplete: () => {
        pl.lift = 0;
        if (!pl.vanished) return;
        pl.x = tx;
        pl.y = ty;
        pl.vanished = false;
        this.jumpLandFx(tx, ty, true, pl);
      },
    });
    return true;
  }

  /**
   * ALAS DE FUEGO (DEFENSIVO ÉPICO): le salen alas de fuego, vuela en arco (más alto que el SUPERSALTO)
   * hasta la pelota soltando plumas encendidas y cae con una explosión de fuego. Devolución asegurada como el SUPERSALTO (dashHit).
   * El rival online ve lo mismo (aviso 'defensive' kind wings → netRemoteDefensive / net2Defensive). Efectos: fx/fireWings.ts.
   */
  /**
   * ALAS DE FUEGO y METEORO: antes de despegar, en el suelo, el cuadro 1 de golpes-8 y el cuadro 2 quieto (SUPER_JUMP_PREP: simula
   * el salto); despega con el cuadro 4 y el polvo (y sonido) del SUPER SMASH; al pasar la mitad del vuelo, ya bajando, el cuadro 3; al llegar golpea con
   * los cuadros que siguen (dashHit.smashHit). `fly` arranca el vuelo (lo hace cada defensivo). Sin la hoja del SUPER SMASH, despega al tiro.
   */
  /** devuelve los s de preparación (0 = sin la hoja del SUPER SMASH: despegó al tiro). `prep` = METEOR_PREP en el METEORO (cuadro 2 = 0,3 s) */
  superJumpPrep(fly: () => void, prep: { f1: number; hold: number } = SUPER_JUMP_PREP): number {
    const pl = this.m.player;
    if (!pl.ch.rematePose(0)) {
      sfx(this.m, 'jump-super-smash', 0.55); // el sonido del salto del SUPER SMASH
      fly();
      return 0;
    }
    this.m.time.delayedCall(prep.f1 * 1000, () => {
      if (pl.vanished) pl.ch.rematePose(1);
    });
    this.m.time.delayedCall((prep.f1 + prep.hold) * 1000, () => {
      if (!pl.vanished || this.m.phase !== 'rally') return void pl.ch.releaseRemate();
      pl.ch.rematePose(3);
      defFx.superSmashTakeoff(this.m, pl.x, pl.y, pl.ch);
      fly();
    });
    return prep.f1 + prep.hold;
  }
  startWings(): boolean {
    const pl = this.m.player;
    // la pelota se QUEDA QUIETA mientras te preparas (cuadros 1 y 2 de golpes-8, el 2 quieto 0,5 s) y sigue al despegar: el vuelo se
    // planea desde el despegue y el reloj del DEFENSIVO suma la preparación (dashHit.t). En 2v2 online no se congela (como la pausa del DEFENSIVO)
    const freeze = !this.m.net2;
    const prepS = SUPER_JUMP_PREP_S;
    const plan = this.dashPlan(WINGS.airMin + 0.06 + (freeze ? 0 : prepS));
    if (!plan) return false;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.06 - (freeze ? 0 : prepS), WINGS.airMin, WINGS.airMax);
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    const from = { x: pl.x, y: pl.y };
    pl.vanished = true; // preparándose y en el aire: sin moverse ni golpe normal
    pl.ch.setMoving(false, 0);
    this.m.shot.setDashHit({ t: plan.t + (freeze ? prepS : 0), elapsed: 0, x: tx, y: ty, smashHit: true });
    const h0 = this.m.headPos(pl);
    this.m.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#ffb35a', 26);
    navigator.vibrate?.(25);
    if (freeze) this.m.prepBallHoldUntil = performance.now() + prepS * 1000;
    const realPrep = this.superJumpPrep(() => {
      this.m.prepBallHoldUntil = 0; // despegó: la pelota sigue
      wingsTakeoff(this.m, pl.x, pl.y); // suena el salto del SUPER SMASH (superJumpPrep)
      // el rival ve el vuelo desde el despegue (la preparación no viaja)
      this.m.net?.sendAction('defensive', { kind: 'wings', x: from.x, y: from.y, tx, ty, ms: dur * 1000 });
      const wings = attachFireWings(this.m, pl.ch, dur * 1000 + 80, true); // de espaldas: delante del cuerpo
      const st = { k: 0 };
      const jump = { f: 3 };
      this.m.tweens.add({
        targets: st,
        k: 1,
        duration: dur * 1000,
        ease: 'Linear',
        onUpdate: () => {
          if (!pl.vanished) {
            pl.ch.releaseRemate();
            return void wings.stop(); // el punto terminó o se canceló
          }
          pl.x = from.x + (tx - from.x) * st.k;
          pl.y = from.y + (ty - from.y) * st.k;
          pl.lift = 4 * WINGS.height * st.k * (1 - st.k);
          applySuperJump(pl.ch, st.k, jump);
        },
        onComplete: () => {
          pl.lift = 0;
          wings.stop();
          if (!pl.vanished) return void pl.ch.releaseRemate();
          pl.x = tx;
          pl.y = ty;
          pl.vanished = false;
          this.wingsLandFx(tx, ty, true, pl);
        },
      });
    });
    if (freeze && realPrep > 0) this.m.net?.sendAction('ball-hold', { ms: Math.round(realPrep * 1000) }); // 1v1 online: el rival también la deja quieta
    else if (freeze && this.m.shot.dashHit) this.m.shot.dashHit.t -= prepS; // sin la hoja del SUPER SMASH despega al tiro: no hubo preparación que esperar
    return true;
  }

  /** ALAS DE FUEGO (caída): explosión de fuego, agachado, temblor y vibración. Usuario y rival online. */
  wingsLandFx(x: number, y: number, mine: boolean, a?: Actor) {
    wingsLand(this.m, x, y);
    if (a) this.landSquash(a);
    this.m.cameras.main.shake(190, mine ? 0.012 : 0.008);
    if (mine) navigator.vibrate?.([30, 20, 60]);
  }

  /**
   * SUPERSALTO / VOLTERETA (despegue): se agacha un instante y se estira al salir, como un salto de verdad (antes el dibujo subía rígido,
   * en la misma pose). Dura menos que el vuelo más corto (0,42 s), así que no se pisa con el agachado del aterrizaje. Usuario y rival online.
   */
  takeoffSquash(a: Actor) {
    a.squat = 0.9;
    this.m.tweens.add({ targets: a, squat: -0.55, duration: 110, ease: 'Quad.easeOut', onComplete: () => this.m.tweens.add({ targets: a, squat: 0, duration: 220, ease: 'Sine.easeInOut' }) });
  }

  /** SUPERSALTO (aterrizaje): se agacha al caer y se levanta. */
  landSquash(a: Actor) {
    this.m.tweens.killTweensOf(a); // sin restos del estirado del despegue
    a.squat = 1;
    this.m.tweens.add({ targets: a, squat: 0, duration: 280, ease: 'Quad.easeOut' });
  }
  /** Aterrizaje del SUPERSALTO: onda de choque doble en el suelo, polvo, temblor corto y vibración. */
  jumpLandFx(x: number, y: number, mine = true, a?: Actor) {
    defFx.jumpLand(this.m, x, y);
    if (a) this.landSquash(a);
    this.m.cameras.main.shake(170, mine ? 0.011 : 0.007);
    if (mine) navigator.vibrate?.([30, 20, 50]);
  }


  /** SUPERSALTO (despegue): anillo de impulso, destello y polvo que sale disparado hacia los lados. Compartido: usuario y rival online. */
  jumpTakeoffFx(x: number, y: number) {
    defFx.jumpTakeoff(this.m, x, y);
  }

  /**
   * SOMBRA (cambio de lugar): bocanada de humo negro que se abre donde estabas / donde apareces, con jirones morados que suben.
   * Va junto al portalFx del cambio, igual para usuario y rival online.
   */
  shadowSmokeFx(x: number, y: number, big: boolean) {
    defFx.shadowSmoke(this.m, x, y, big);
  }

  /** SOMBRA: jirón de humo negro que deja el clon al correr (a lo sumo uno cada 45 ms). `at` = último instante en que soltó uno. */
  shadowTrailPuff(ch: Character, at: { t: number }) {
    defFx.shadowTrailPuff(this.m, this.m.time.now, ch, at);
  }

  newIceTrail() {
    const t = new IceTrail(this.m);
    this.m.iceTrails.add(t);
    t.onGone = () => this.m.iceTrails.delete(t);
    return t;
  }

  /**
   * PATINAJE: patinas en línea hasta donde llegará la pelota (sale rápido y se desliza al frenar, con el cuerpo inclinado) y
   * dejas un CAMINO DE HIELO que se derrite. Devolución asegurada como el DASH (dashHit). Números en logic/DefensiveMoves.ts.
   */
  startSkate(): boolean {
    const pl = this.m.player;
    const plan = this.dashPlan(SKATE.minT + SKATE.lead);
    if (!plan) {
      // sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - SKATE.lead, SKATE.minT, SKATE.maxT);
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    const from = { x: pl.x, y: pl.y };
    const to = { x: tx, y: ty };
    const dirX = Math.sign(ty - pl.y) || 1; // lado de pantalla hacia el que patina
    pl.vanished = true; // sin moverse ni golpe normal hasta llegar
    pl.ch.setMoving(false, 0);
    pl.ch.setSprint(true, dirX);
    this.m.shot.setDashHit({ t: plan.t, elapsed: 0, x: tx, y: ty });
    const trail = this.newIceTrail();
    trail.add(from.x, from.y);
    const p = project(from.x, from.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this.m, 'dash-destello', 0.7);
    const h0 = this.m.headPos(pl);
    this.m.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    navigator.vibrate?.(20);
    this.m.net?.sendAction('defensive', { kind: 'skate', x: from.x, y: from.y, tx, ty, ms: dur * 1000 });
    const st = { k: 0, ghosts: 0 };
    this.m.tweens.add({
      targets: st,
      k: 1,
      duration: dur * 1000,
      ease: 'Linear',
      onUpdate: () => {
        if (!pl.vanished) return trail.finish(); // el punto terminó o se canceló
        const e = skateEase(st.k);
        pl.x = from.x + (tx - from.x) * e;
        pl.y = from.y + (ty - from.y) * e;
        pl.spin = skateLean(from, to, st.k);
        trail.add(pl.x, pl.y);
        if (st.ghosts < 2 && st.k >= (st.ghosts + 1) / 3) {
          this.m.view.renderActorPose(pl);
          this.m.dashFx.ghost(pl.ch, st.ghosts++, pl.ch.depth);
        }
      },
      onComplete: () => {
        pl.spin = undefined;
        trail.finish();
        if (!pl.vanished) return;
        pl.x = tx;
        pl.y = ty;
        pl.vanished = false;
        pl.ch.setSprint(false, dirX, true); // frenada de la hoja, como el DASH
        iceSprayFx(this.m, tx, ty, dirX);
      },
    });
    return true;
  }

  /**
   * DESTELLO: el jugador desaparece dejando una estela de movimiento rápido (haces de luz y sombras por el camino),
   * reaparece donde la pelota va a pasar, con ella a su izquierda, y devuelve con un REVÉS (sprite de revés). La
   * devolución está asegurada igual que con el DASH (updateDashHit).
   */
  startBlink(): boolean {
    const pl = this.m.player;
    const normal = this.dashPlan(BLINK.out + BLINK.in + BLINK.swingLead + 0.02);
    const plan = normal ?? this.dashPlan(BLINK.fastOut + BLINK.fastIn + 0.1);
    if (!plan) {
      // sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const fast = !normal;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y + BLINK.side, Y_MIN, Y_MAX);
    const from = { x: pl.x, y: pl.y };
    this.m.chargeCtl.stopCharge();
    pl.vanished = true;
    this.m.shot.setDashHit({ t: plan.t, elapsed: 0, x: tx, y: ty, blink: true });

    // estela: haces de luz de donde estaba a donde aparece + sombras del personaje por el camino
    const a = project(from.x, from.y);
    const b = project(tx, ty);
    const k = a.s * VIEW.CHAR_K;
    this.m.dashFx.burst(a.sx, a.sy, k, pl.ch.depth, 0x45d9ff);
    sfx(this.m, 'dash-destello');
    if (Math.hypot(tx - from.x, ty - from.y) > 40) {
      for (let i = 0; i < 3; i++) {
        const f = (i + 1) / 4;
        pl.x = from.x + (tx - from.x) * f;
        pl.y = from.y + (ty - from.y) * f;
        this.m.view.renderActorPose(pl); // la sombra copia la pose en esa posición
        this.m.dashFx.ghost(pl.ch, i, pl.ch.depth);
      }
      pl.x = from.x;
      pl.y = from.y;
      this.m.view.renderActorPose(pl);
    }
    this.m.dashFx.streak(a.sx, a.sy - 70 * k, b.sx, b.sy - 70 * k, k, pl.ch.depth);
    this.portalFx(from.x, from.y, 0x45d9ff, 0xd9f7ff);
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    // en red el rival ve la misma estela, portales y reaparición (netRemoteWarp)
    this.m.net?.sendAction('defensive', { kind: 'blink', x: from.x, y: from.y, tx, ty, out: (fast ? BLINK.fastOut : BLINK.out) * 1000, in: (fast ? BLINK.fastIn : BLINK.in) * 1000, delay: 0 });

    this.m.tweens.add({
      targets: pl,
      warp: 0,
      duration: (fast ? BLINK.fastOut : BLINK.out) * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        pl.x = tx;
        pl.y = ty;
        this.portalFx(tx, ty, 0x45d9ff, 0xd9f7ff);
        this.m.tweens.add({
          targets: pl,
          warp: 1,
          duration: (fast ? BLINK.fastIn : BLINK.in) * 1000,
          ease: 'Back.easeOut',
          onComplete: () => (pl.vanished = false),
        });
      },
    });
    return true;
  }

  /**
   * RELÁMPAGO (DEFENSIVO ÉPICO, 18-11-2026): el personaje se vuelve azul neón un instante, se convierte en un rayo que cruza la cancha
   * (casi un teletransporte: rayo + rastro de rayos y marcas chamuscadas en el suelo) y aparece junto a la pelota para devolver de revés.
   * Mismos tiempos y garantía de devolución que el DESTELLO (dashHit con blink). En red: 'defensive' kind 'lightning' (netRemoteWarp).
   */
  startLightning(): boolean {
    const pl = this.m.player;
    const normal = this.dashPlan(LIGHTNING.chg + LIGHTNING.out + LIGHTNING.in + LIGHTNING.swingLead + 0.02);
    const plan = normal ?? this.dashPlan(LIGHTNING.fastChg + LIGHTNING.fastOut + LIGHTNING.fastIn + 0.1);
    if (!plan) {
      // sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    const fast = !normal;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y + LIGHTNING.side, Y_MIN, Y_MAX);
    const from = { x: pl.x, y: pl.y };
    const chg = (fast ? LIGHTNING.fastChg : LIGHTNING.chg) * 1000;
    const out = (fast ? LIGHTNING.fastOut : LIGHTNING.out) * 1000;
    const inn = (fast ? LIGHTNING.fastIn : LIGHTNING.in) * 1000;
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    pl.vanished = true; // quieto (y sin golpe normal) hasta que reaparece
    pl.ch.setMoving(false, 0);
    this.m.shot.setDashHit({ t: plan.t, elapsed: 0, x: tx, y: ty, blink: true });
    this.lightningWarp(pl, from, { x: tx, y: ty }, chg, out, inn);
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    // en red el rival ve lo mismo (netRemoteWarp): lo decide este teléfono, el otro solo lo muestra
    this.m.net?.sendAction('defensive', { kind: 'lightning', x: from.x, y: from.y, tx, ty, chg, out, in: inn, delay: 0 });
    return true;
  }

  /**
   * La coreografía del RELÁMPAGO sobre `a` (el jugador, el bot o el rival online): azul neón (`chg` ms) → rayo + rastro en el suelo y
   * desaparece (`out`) → aparece en `to` (`inn`). La misma en los tres casos; `a.vanished` lo pone quien la llama.
   */
  lightningWarp(a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, chg: number, out: number, inn: number) {
    const anchor = () => {
      const f = project(a.x, a.y);
      return { x: f.sx, y: f.sy, headY: this.m.headPos(a).y };
    };
    lightningBodyFx(this.m, anchor, chg + out + inn + 220, a.ch, undefined, true);
    sfx(this.m, 'dash-electirco-1', 0.8);
    this.m.tweens.add({
      targets: a,
      warp: 0,
      delay: chg,
      duration: out,
      ease: 'Quad.easeIn',
      onStart: () => {
        const pa = project(from.x, from.y);
        const pb = project(to.x, to.y);
        const head = pa.sy - this.m.headPos(a).y;
        lightningDashFlash(this.m, pa.sx, pa.sy, pb.sx, pb.sy, pa.s, head);
        lightningFloorTrail(this.m, pa.sx, pa.sy, pb.sx, pb.sy, pa.s * VIEW.CHAR_K);
      },
      onComplete: () => {
        a.x = to.x;
        a.y = to.y;
        this.m.tweens.add({ targets: a, warp: 1, duration: inn, ease: 'Back.easeOut', onComplete: () => (a.vanished = false) });
      },
    });
  }

  /**
   * Punto donde el DASH devuelve la pelota: el primero a partir de `minT` s en el campo del jugador,
   * alcanzable (dentro de su zona y a altura de golpe) y ANTES del 2º bote. Prefiere tras el 1er bote;
   * si no hay, volea. null = imposible (va a la red o bota dos veces antes).
   */
  defensiveMaxZ() {
    return this.m.ball.power || this.m.serving ? DEFENSIVE_CONTACT_Z : DEFENSIVE_AIR_MAX_Z;
  }

  inDefensiveCourt(x: number, y: number) {
    const racketX = clamp(x - 15, P_X[0], P_X[1]) + 15;
    const racketY = clamp(y, Y_MIN, Y_MAX);
    return Math.hypot(x - racketX, (y - racketY) * 1.25) <= HIT_RANGE * 0.4;
  }

  dashPlan(minT: number): { x: number; y: number; z: number; t: number } | null {
    if (this._defBallHold) return this.defContactNow(minT); // pelota retenida: el punto es donde está ahora
    const s = { ...this.m.ball.s };
    let bounces = this.m.bounces;
    let volley: { x: number; y: number; z: number; t: number } | null = null;
    let aerial: { x: number; y: number; z: number; t: number; bounced: boolean } | null = null;
    const maxZ = this.defensiveMaxZ();
    const dt = 1 / 120;
    for (let t = 0; t < 4; t += dt) {
      const ev = stepBall(s, dt);
      if (ev === 'net') return null;
      if (ev === 'bounce' && s.x < NET_X && ++bounces >= 2) break;
      if (t < minT || s.x > NET_X - 30) continue;
      const reachable = s.x >= P_X[0] - DASH_BACK_REACH && s.x <= P_X[1] + 30 && s.y >= Y_MIN - 30 && s.y <= Y_MAX + 30 && s.z <= maxZ;
      if (!reachable || !this.inDefensiveCourt(s.x, s.y)) continue;
      const contact = { x: s.x, y: s.y, z: s.z, t };
      if (s.z <= DEFENSIVE_CONTACT_Z) {
        if (bounces >= 1) return contact;
        volley ??= contact;
      } else if (!aerial || (bounces >= 1 && !aerial.bounced)) {
        aerial = { ...contact, bounced: bounces >= 1 };
      }
    }
    return volley ?? aerial;
  }

  /**
   * La previsión lleva al jugador al punto. El golpe espera el contacto con la pelota real.
   */
  updateDashHit(dt: number) {
    const d = this.m.shot.dashHit;
    if (!d) return;
    if (d.slowmo) {
      this.m.slowCtl.updateSlowmoHit(d, dt);
      return;
    }
    const s = this.m.ball.s;
    const pl = this.m.player;
    if (this.m.phase !== 'rally' || this.m.lastHitter === 'player' || this.m.hitsCtl.rallyForcedShot || s.vx >= 0 || this.m.bounces >= 2 || s.x < P_X[0] - DASH_BACK_REACH) {
      this.m.shot.setDashHit(null);
      return;
    }
    if (d.sprint) {
      const r = guaranteeStep(d, dt, {
        rally: true,
        playerHit: false,
        running: this.dashRun !== null,
        px: pl.x,
        py: pl.y,
        ballOk: s.x < NET_X && !this.m.serving && this.m.hitsCtl.defensiveContact(pl, s) !== null,
      });
      if (r === 'drop') this.m.shot.setDashHit(null);
      else if (r === 'force') {
        this.m.shot.setDashHit(null);
        this.m.smashImpact.forcedHit();
      }
      return;
    }
    d.elapsed += dt;
    if (this.m.serving || s.x >= NET_X || d.elapsed < d.t) return;
    if (d.flash) {
      if (this.m.samuraiCtl.flashReturn()) this.m.shot.setDashHit(null);
      return;
    }
    if (d.dog) {
      if (this.m.dogCtl.dogReturn()) this.m.shot.setDashHit(null);
      return;
    }
    if (this.m.hitsCtl.defensiveContact(pl, s)) {
      this.m.shot.setDashHit(null);
      // ALAS DE FUEGO / METEORO: el golpe sigue la hoja del SUPER SMASH (los cuadros tras el 4 del salto)
      if (d.smashHit && pl.ch.rematePose(3)) {
        pl.ch.swing(true, true, true);
        pl.ch.holdFollowThrough(6, 300); // cuadro 7 durante 0,3 s tras impactar en el 5 y pasar por el 6
        this.m.smashImpact.forcedHit(true, false);
      } else this.m.smashImpact.forcedHit(false, !!d.blink);
    }
  }

  /** ¿DASH como sprint? (DASH.enabled y sin localStorage 'dev.dashSprint' = '0') */
  dashSprintOn() {
    if (!DASH.enabled) return false;
    try {
      return localStorage.getItem('dev.dashSprint') !== '0';
    } catch {
      return true;
    }
  }

  /**
   * DASH avanzado: sprint visible (2,5× la velocidad normal, hasta 3,5× solo si hace falta) al punto donde la
   * devolución está asegurada. Mismo alcance y reglas que el DASH de siempre (sampleTrajectory = dashPlan).
   */
  startDashSprint(): boolean {
    const pl = this.m.player;
    if (this.dashRun) return false;
    const bounds = { xMin: P_X[0], xMax: P_X[1], yMin: Y_MIN, yMax: Y_MAX };
    const box = { xMin: P_X[0] - DASH_BACK_REACH, xMax: P_X[1] + 30, yMin: Y_MIN - 30, yMax: Y_MAX + 30 };
    const planAt = (maxZ: number) => {
      const samples = sampleTrajectory(this.m.ball.s, this.m.bounces, stepBall, NET_X, HIT_MAX_Z, box, maxZ);
      return samples && planSprint(samples.filter(({ x, y }) => this.inDefensiveCourt(x, y)), pl, PLAYER_SPEED, bounds);
    };
    // con la pelota RETENIDA no se prevé su vuelo (no se mueve): se corre hasta donde está AHORA, y el
    // golpe se espera para cuando llegue (antes corría hasta donde la pelota iba a estar más tarde y la pelota se quedaba atrás)
    const held = this._defBallHold ? this.defContactNow(0) : null;
    const heldPlan = held ? planSprint([{ t: 3, x: held.x, y: held.y, good: true }], pl, PLAYER_SPEED, bounds) : null;
    if (heldPlan) heldPlan.t = arrivalTime(heldPlan.dist, heldPlan.mult, PLAYER_SPEED, { startS: heldPlan.startS ?? DASH.startS, landS: heldPlan.landS ?? DASH.landS });
    const plan = held ? heldPlan : planAt(DEFENSIVE_CONTACT_Z) ?? (this.defensiveMaxZ() > DEFENSIVE_CONTACT_Z ? planAt(DEFENSIVE_AIR_MAX_Z) : null);
    if (!plan) {
      // sin aviso \"¡Muy tarde!\": el botón ya se ve apagado cuando no se llega (liveAbilityLock)
      return false;
    }
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    this._dashRun = createRun({ x: pl.x, y: pl.y }, plan, PLAYER_SPEED);
    this.m.shot.setDashHit({ t: plan.t, elapsed: 0, x: plan.x, y: plan.y, sprint: true });
    pl.ch.setSprint(true, this._dashRun.dirX);
    this.m.net?.sendAction('sprint-start', { dirX: this._dashRun.dirX, element: this.m.smashEl }); // element: su ESPECIAL equipado (el rival oye el DASH eléctrico con RAYO desde el primer dash)
    const p = project(pl.x, pl.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, pl.ch.depth);
    sfx(this.m, dashSfx(this.m.smashEl));
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    return true;
  }

  /**
   * Cada fotograma (antes del movimiento normal): mueve al jugador por el sprint. Se cancela si ya hubo golpe
   * (normal, SMASH o INFERNO DRIVE: estos tienen prioridad), si hay cinemática especial o si acaba el peloteo.
   */
  updateDashSprint(dt: number) {
    const r = this.dashRun;
    if (!r) return;
    const pl = this.m.player;
    if (shouldCancelRun({ rally: this.m.phase === 'rally', playerHit: this.m.lastHitter === 'player', specialActive: this.m.cineLock || this.m.inferno.executing })) {
      this._dashRun = null;
      pl.ch.setSprint(false, r.dirX, false); // si ya hay un golpe en marcha, el golpe manda
      this.m.net?.sendAction('sprint-end');
      return;
    }
    const st = stepRun(r, dt);
    pl.x = st.pos.x;
    pl.y = st.pos.y;
    if (st.ghosts.length) {
      this.m.view.renderActorPose(pl); // la sombra copia la pose en la posición real de este instante
      for (const i of st.ghosts) this.m.dashFx.ghost(pl.ch, i, pl.ch.depth);
    }
    if (st.entered === 'land') {
      pl.ch.setSprint(false, r.dirX, true);
      this.m.net?.sendAction('sprint-end');
    }
    if (st.phase === 'done') {
      this._dashRun = null;
      pl.ch.setSprint(false, r.dirX, false); // por si no hubo frenada (recorrido nulo)
      this.m.net?.sendAction('sprint-end'); // repetido no afecta (el rival ya no está en sprint)
      stopMotion(this.m.motion); // libre, con la inercia normal desde 0
    }
  }

  portalFx(x: number, y: number, col = 0x9b5cff, light = 0xe6d2ff) {
    defFx.portal(this.m, x, y, col, light);
  }
}
