/**
 * TEMA: poderes y cinemáticas del rival online: su DEFENSIVO y su recorrido (netRemoteDefensive, netRemoteWarp, netBotFlyTick,
 * netEndBotFly, netBotPos, netPlaceRemote, netBotSnap), sus cinemáticas de SMASH e INFERNO (netRemoteSmashCine,
 * netRemoteInfernoCine, netEndRemoteCine, consumeRemoteFlashSwing), su aturdido (netBotStunned), su remate (netRemoteRemate,
 * riseRemoteRemate, stopRemoteRemate, limitRemoteRemateDrift, netRemateBallLeft) y su raqueta (netRemoteRacket). Movido tal cual.
 * NO HACE: la conexión (NetLinkCtl.ts), su golpe normal (NetRivalCtl.ts), su COMBO (combo/RemoteComboCtl.ts), su ULTI y otros poderes
 * grandes (powers/: netRemote* de cada uno), el 2v2 en red (Net2Ctl.ts).
 * ESTADO PROPIO (private): netRemateLabel, netRemateCz. Siguen en la escena: netBotFly, netRemoteCine, netDeferred, netRemate*…
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): netDeferred, netRemoteCine.
 * ESCRIBE COMPARTIDO: m.bot durante sus poderes, m.netBotFly, m.netRemoteCine, m.netDeferred, m.netRemate*, la cámara y efectos.
 * LEE: m.net, m.ball, m.player, m.phase.
 * ETAPA del cuadro: rival (netBotFlyTick y el remate); lo demás llega por mensajes. CICLO: por poder.
 * CASOS: usuario — · rival bot — · rival online ✔.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { GRAVITY, PLAYER_SPEED } from '../../../config';
import { Character } from '../../../objects/Character';
import { METEOR_PREP, applySuperJump, meteorPose, meteorTakeoff, meteorTrail } from '../../../fx/meteorFx';
import { VIEW, project } from '../../../view/projection';
import { REMATE } from '../../../logic/LobSmash';
import { smashCineEnabled, spritesIn } from '../../../fx/SmashCinematic';
import { smashCine } from '../../../fx/smashFx';
import { isSmashPower } from '../../../domain/smashPowers';
import { POWER_IMPACT, type PowerKind, stunMsFor } from '../../../logic/PowerImpact';
import { powerImpactFx } from '../../../fx/ImpactFx';
import { type ActionMsg, type HitMsg } from '../../../net/protocol';
import { mirrorX, mirrorY } from '../../../net/mirror';
import { iceSprayFx } from '../../../fx/iceTrailFx';
import { SLOWMO_CINE } from '../../../fx/slowmoCine';
import { JUMP, SLOWMO, SHADOW, skateEase, skateLean } from '../../../logic/DefensiveMoves';
import * as defFx from '../../../fx/defensiveFx';
import { WINGS, attachFireWings, wingsTakeoff } from '../../../fx/fireWings';
import { sfx } from '../../../fx/sfx';
import { RIVAL_REMATE_JUMP_K, RIVAL_REMATE_AIR_SPEED, P_X, B_X, clamp } from '../constants';
import { type Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class NetRemotePowersCtl {
  constructor(private readonly m: MatchScene) {}
  private _netDeferred: Array<() => void> = [];
  /** avisos del rival que llegaron durante su cinemática: se aplican, en orden, cuando termina */
  get netDeferred() { return this._netDeferred; }
  setNetDeferred(v: typeof this._netDeferred) { this._netDeferred = v; }
  private _netRemoteCine = false;
  /** cinemática del rival en curso (SMASH / INFERNO vista desde este teléfono): su golpe llegará al terminar */
  get netRemoteCine() { return this._netRemoteCine; }
  setNetRemoteCine(v: typeof this._netRemoteCine) { this._netRemoteCine = v; }
  /** texto REMATE del rival en red (se quita cuando golpea) */
  private netRemateLabel: Phaser.GameObjects.Text | null = null;
  /**
   * altura de contacto de su SUPER SMASH ('cz'
   * de remate-start; sin ella, REMATE.contactZ). Aquí la pelota SE QUEDA a esa altura mientras se cierra su aro, como en su teléfono
   * (allí se detiene en REMATE.contactAt hasta que toca); antes seguía cayendo hasta que llegaba su golpe.
   */
  private netRemateCz: number = REMATE.contactZ;

  limitRemoteRemateDrift(a: Actor, fromX: number, fromY: number, dt: number) {
    const dx = a.x - fromX;
    const dy = a.y - fromY;
    const distance = Math.hypot(dx, dy);
    const limit = PLAYER_SPEED * RIVAL_REMATE_AIR_SPEED * dt;
    if (distance <= limit) return;
    const rate = limit / distance;
    a.x = fromX + dx * rate;
    a.y = fromY + dy * rate;
  }

  riseRemoteRemate(a: Actor, duration: number, contactZ: number = REMATE.contactZ) {
    const motion: NonNullable<Actor['remoteRemate']> = {};
    a.remoteRemate = motion;
    // sube hasta la pelota: el salto del rival a REMATE.contactZ y lo que suba el contacto sobre ella (como el bot:
    // tickBotRemate); llega arriba en el contacto (REMATE.contactAt del aro), no al cerrarse el aro. Antes siempre a la misma altura y al final
    const top = clamp(REMATE.jump * RIVAL_REMATE_JUMP_K + contactZ - REMATE.contactZ, REMATE.jump * 0.5, REMATE.jump * RIVAL_REMATE_JUMP_K + 400);
    // (log AWS 05-12-2026) su preparación (agacharse) también va en cámara lenta y gasta ~30 % del aro: la subida dura solo lo que QUEDA hasta
    // el contacto (en tiempo de juego, como los tweens: tiempo real x cámara lenta). Antes duraba el aro entero tras agacharse: arriba a ~1,3 T, con la
    // pelota ya abajo (lift 60 de ~160 cuando la pelota llegaba a z 290)
    const t0 = performance.now();
    const takeoff = () => {
      if (a.remoteRemate !== motion || motion.ended) return;
      defFx.superSmashTakeoff(this.m, a.x, a.y, a.ch.depth);
      const left = duration * REMATE.contactAt * 1000 - (performance.now() - t0) * this.m.slowMo;
      motion.rise = this.m.tweens.add({
        targets: a, lift: top,
        duration: Math.max(40, left), ease: 'Sine.easeOut',
      });
    };
    if (!a.ch.remateJump(takeoff)) {
      a.ch.remateHold();
      takeoff();
    }
  }

  stopRemoteRemate(a: Actor) {
    a.remoteRemate?.rise?.remove();
    a.remoteRemate = undefined;
  }

  /**
   * SOMBRA / SUPERSALTO del rival, visto desde aquí como en su teléfono: SOMBRA = su clon oscuro corre hasta el punto
   * y luego cambian de lugar; SUPERSALTO = salto en parábola con estela y caída con onda de choque.
   */
  netRemoteDefensive(d: ActionMsg['data']) {
    if (d?.kind === 'evo') return this.m.defEvoCtl.netRemoteEvo(); // su devolución evolucionada: la red también la sacude aquí
    if (d?.kind) this.m.diagDef = { kind: String(d.kind), at: performance.now() };
    if (d?.kind === 'flash') {
      this.m.samuraiCtl.netRemoteFlash(this.m.bot, d);
      return;
    }
    if (d?.kind === 'blink' || d?.kind === 'warp') {
      this.netRemoteWarp(d);
      return;
    }
    if (d?.kind === 'perro') {
      this.m.dogCtl.netRemoteDog(d);
      return;
    }
    if (d?.kind === 'slowmo') {
      // TIEMPO LENTO del rival: él corre en cámara lenta (llega por sus estados) y al llegar empieza su cinemática: aquí se congela el
      // partido el mismo tiempo, él se estira en cámara lenta y su golpe (game:hit) se aplica al terminar. Sin mover nuestra cámara.
      if (!smashCineEnabled() || this.m.cineLock || this.m.phase === 'over') return;
      const pos = this.netBotPos(d.x, d.y);
      if (!pos) return;
      const bt = this.m.bot;
      const side = -Math.sign(Number(d.side) || 1); // su derecha es nuestra izquierda
      const to = this.netBotPos(d.tx, d.ty) ?? pos;
      this.netBotSnap(pos);
      this._netDeferred = [];
      this._netRemoteCine = true;
      this.m.legendCtl.legendFade = false;
      bt.ch.facing = side;
      if (!bt.ch.lunge(side)) bt.ch.swing();
      const sprites = spritesIn(bt.ch);
      for (const sp of sprites) if (sp.anims) sp.anims.timeScale = SLOWMO.spriteK;
      sfx(this.m, 'cargando', 0.6);
      this.m.cine.start({
        profile: SLOWMO_CINE,
        onCancel: () => {
          this.m.legendCtl.legendFade = true;
          this.netEndRemoteCine(true);
        },
        freeze: [...spritesIn(this.m.player.ch), ...sprites],
        executor: sprites,
        leadMs: SLOWMO.leadMs,
        focus: () => this.m.smashImpact.cineFocus(bt),
        onFrame: (e) => {
          // se ve lo mismo que en su teléfono, salvo la cámara: penumbra y la estirada que avanza hacia la pelota
          const u = clamp(e / (SLOWMO.hitMs - 150), 0, 1);
          const m = u * u * (3 - 2 * u);
          bt.x = pos.x + (to.x - pos.x) * m;
          bt.y = pos.y + (to.y - pos.y) * m;
          this.m.view.renderActors();
          this.m.energyCine.drawDark(SLOWMO.dark, 0.016);
        },
        onHit: () => {
          this.m.netLungeAt = performance.now(); // ya se estiró: su golpe no repite la estirada
          this.m.legendCtl.legendFade = true;
          bt.x = to.x;
          bt.y = to.y;
          this.netEndRemoteCine();
        },
      });
      return;
    }
    if (d?.kind === 'lightning') {
      // RELÁMPAGO del rival: azul neón, rayo y rastro en el suelo hasta el punto, y reaparece (lightningWarp, la misma coreografía)
      const from = this.netBotPos(d.x, d.y);
      const to = this.netBotPos(d.tx, d.ty);
      if (!from || !to || this.m.phase === 'over') return;
      const bt = this.m.bot;
      const chg = clamp(Number(d.chg) || 160, 30, 600);
      const out = clamp(Number(d.out) || 40, 20, 600);
      const inn = clamp(Number(d.in) || 100, 30, 600);
      this.netEndBotFly(false);
      this.m.tweens.killTweensOf(bt);
      bt.x = from.x;
      bt.y = from.y;
      bt.ch.setMoving(false, 0);
      bt.ch.setCharging(false);
      this.m.netBotLockUntil = performance.now() + chg + out + inn + 60;
      const h = this.m.headPos(bt);
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
      this.m.userDef.lightningWarp(bt, from, to, chg, out, inn);
      // al llegar, su posición de red se ancla ahí (como netRemoteWarp)
      this.m.time.delayedCall(chg + out, () => {
        this.m.netRival.netAnchor(to.x, to.y);
        if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x: to.x, y: to.y, moving: false };
      });
      return;
    }
    const kind = d?.kind === 'shadow' || d?.kind === 'jump' || d?.kind === 'skate' || d?.kind === 'wings' || d?.kind === 'meteor' ? d.kind : null;
    const from = this.netBotPos(d?.x, d?.y);
    const to = this.netBotPos(d?.tx, d?.ty);
    if (!kind || !from || !to || this.m.phase === 'over') return;
    this.netEndBotFly(false);
    const bt = this.m.bot;
    const dur = clamp(Number(d?.ms) / 1000 || 0.3, 0.15, 1);
    bt.x = from.x;
    bt.y = from.y;
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    const fly: NonNullable<MatchScene['netBotFly']> = { kind, from, to, t: 0, dur, ghosts: 0, puff: { t: 0 }, actor: bt };
    const h = this.m.headPos(bt);
    if (kind === 'shadow') {
      const clone = new Character(this.m, 0, 0, this.m.rivalLk(), 'front', { inMatch: true });
      for (const sp of spritesIn(clone)) sp.setTint(SHADOW.tint);
      clone.setAlpha(SHADOW.alpha);
      clone.setSprint(true, to.y - from.y);
      fly.clone = clone;
      const p = project(bt.x, bt.y);
      this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this.m, 'dash-shadow');
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    } else if (kind === 'skate') {
      // PATINAJE del rival: patina hasta el punto dejando su camino de hielo
      bt.ch.setSprint(true, Math.sign(to.y - from.y) || 1);
      fly.trail = this.m.userDef.newIceTrail();
      fly.trail.add(from.x, from.y);
      const p = project(bt.x, bt.y);
      this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this.m, 'dash-destello', 0.7);
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    } else if (kind === 'wings') {
      // ALAS DE FUEGO del rival: despegue de fuego y sus alas durante el vuelo
      wingsTakeoff(this.m, bt.x, bt.y);
      defFx.superSmashTakeoff(this.m, bt.x, bt.y, bt.ch.depth); // el polvo del SUPER SMASH al despegar (como en su teléfono)
      fly.jump = { f: 0 }; // con los cuadros del salto del SUPER SMASH (su sonido: superSmashTakeoff)
      fly.wings = attachFireWings(this.m, bt.ch, dur * 1000 + 80);
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#ffb35a', 26);
    } else if (kind === 'meteor') {
      // METEORO del rival: despegue de fuego; el vuelo y la caída los dibuja netBotFlyTick / netEndBotFly
      // con `prep`: primero los cuadros 1 y 2 de golpes-8 en el suelo (como en su teléfono) y el despegue en netBotFlyTick
      const prepS = clamp(Number(d?.prep) / 1000 || 0, 0, 1);
      fly.jump = { f: 0 }; // suena el salto del SUPER SMASH (superSmashTakeoff)
      if (prepS > 0 && bt.ch.rematePose(0)) {
        fly.prep = { s: prepS, f1: false };
        fly.t = -prepS;
      } else {
        meteorTakeoff(this.m, bt.x, bt.y);
        defFx.superSmashTakeoff(this.m, bt.x, bt.y, bt.ch.depth);
      }
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#ff9a4a', 26);
    } else {
      // SUPERSALTO del rival: despegue con polvo
      this.m.hitFxCtl.dustFx(bt.x, bt.y);
      this.m.userDef.takeoffSquash(bt);
      if (kind === 'jump') this.m.userDef.jumpTakeoffFx(bt.x, bt.y);
      sfx(this.m, 'dash-jump');
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    }
    this.m.netBotFly = fly;
    this.netBotFlyTick(0);
  }

  /**
   * DESTELLO / DASH de teletransporte del rival (aviso 'defensive' kind blink | warp): desaparece en su sitio (portal; el
   * DESTELLO además deja estela y sombras por el camino) y reaparece en el punto con otro portal, a los mismos tiempos.
   */
  netRemoteWarp(d: NonNullable<ActionMsg['data']>) {
    const from = this.netBotPos(d.x, d.y);
    const to = this.netBotPos(d.tx, d.ty);
    if (!from || !to || this.m.phase === 'over') return;
    const bt = this.m.bot;
    const blink = d.kind === 'blink';
    const out = clamp(Number(d.out) || 120, 40, 600);
    const inn = clamp(Number(d.in) || 120, 40, 600);
    const delay = clamp(Number(d.delay) || 0, 0, 600);
    const col = blink ? 0x45d9ff : undefined;
    const light = blink ? 0xd9f7ff : undefined;
    this.netEndBotFly(false);
    this.m.tweens.killTweensOf(bt);
    bt.x = from.x;
    bt.y = from.y;
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    this.m.netBotLockUntil = performance.now() + out + delay + inn + 60;
    if (blink) {
      const a = project(from.x, from.y);
      const b = project(to.x, to.y);
      const k = a.s * VIEW.CHAR_K;
      this.m.dashFx.burst(a.sx, a.sy, k, bt.ch.depth, 0x45d9ff);
      sfx(this.m, 'dash-destello');
      if (Math.hypot(to.x - from.x, to.y - from.y) > 40) {
        for (let i = 0; i < 3; i++) {
          const f = (i + 1) / 4;
          bt.x = from.x + (to.x - from.x) * f;
          bt.y = from.y + (to.y - from.y) * f;
          this.m.view.renderActors();
          this.m.dashFx.ghost(bt.ch, i, bt.ch.depth);
        }
        bt.x = from.x;
        bt.y = from.y;
        this.m.view.renderActors();
      }
      this.m.dashFx.streak(a.sx, a.sy - 70 * k, b.sx, b.sy - 70 * k, k, bt.ch.depth);
      const h = this.m.headPos(bt);
      this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
    }
    this.m.userDef.portalFx(from.x, from.y, col, light);
    this.m.tweens.add({
      targets: bt,
      warp: 0,
      duration: out,
      ease: 'Quad.easeIn',
      onComplete: () => {
        bt.x = to.x;
        bt.y = to.y;
        this.m.netRival.netAnchor(to.x, to.y);
        if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x: to.x, y: to.y, moving: false };
        this.m.userDef.portalFx(to.x, to.y, col, light);
        this.m.tweens.add({ targets: bt, warp: 1, duration: inn, delay, ease: 'Back.easeOut' });
      },
    });
  }

  /** Avanza la SOMBRA / SUPERSALTO del rival. true = sigue en curso (manda sobre su posición). */
  netBotFlyTick(dt: number): boolean {
    const f = this.m.netBotFly;
    if (!f) return false;
    const bt = f.actor ?? this.m.bot; // el que lanzó el defensivo (no el rival activo de ahora)
    f.t += dt;
    if (f.prep) {
      // METEORO: en el suelo, cuadro 1 y luego el 2 quieto; al cumplirse, despega con el 4 (applySuperJump) y su polvo / sonido
      bt.x = f.from.x;
      bt.y = f.from.y;
      bt.lift = 0;
      if (f.t < 0) {
        if (!f.prep.f1 && f.t >= -f.prep.s + METEOR_PREP.f1) {
          f.prep.f1 = true;
          bt.ch.rematePose(1);
        }
        return true;
      }
      f.prep = undefined;
      meteorTakeoff(this.m, bt.x, bt.y);
      defFx.superSmashTakeoff(this.m, bt.x, bt.y, bt.ch.depth);
    }
    const k = Math.min(1, f.t / f.dur);
    const x = f.from.x + (f.to.x - f.from.x) * k;
    const y = f.from.y + (f.to.y - f.from.y) * k;
    if (f.kind === 'shadow' && f.clone) {
      bt.x = f.from.x;
      bt.y = f.from.y;
      const p = project(x, y);
      f.clone.setPosition(p.sx, p.sy).setScale(p.s * VIEW.CHAR_K).setDepth(p.sy);
      if (f.ghosts < 3 && f.t >= (f.dur / 4) * (f.ghosts + 1)) this.m.dashFx.ghost(f.clone, f.ghosts++, f.clone.depth);
      this.m.userDef.shadowTrailPuff(f.clone, f.puff);
    } else if (f.kind === 'skate') {
      const e = skateEase(k);
      bt.x = f.from.x + (f.to.x - f.from.x) * e;
      bt.y = f.from.y + (f.to.y - f.from.y) * e;
      bt.spin = skateLean(f.from, f.to, k);
      f.trail?.add(bt.x, bt.y);
      if (f.ghosts < 2 && k >= (f.ghosts + 1) / 3) {
        this.m.view.renderActorPose(bt);
        this.m.dashFx.ghost(bt.ch, f.ghosts++, bt.ch.depth);
      }
    } else if (f.kind === 'meteor') {
      const po = meteorPose(f.from, f.to, k);
      bt.x = po.x;
      bt.y = po.y;
      bt.lift = po.lift;
      if (f.jump) applySuperJump(bt.ch, k, f.jump);
      meteorTrail(this.m, po.x, po.y, po.lift, bt.ch.depth, po.falling);
    } else {
      bt.x = x;
      bt.y = y;
      bt.lift = 4 * (f.kind === 'wings' ? WINGS.height : JUMP.height) * k * (1 - k);
      if (f.jump) applySuperJump(bt.ch, k, f.jump);
      if (f.kind !== 'wings' && f.ghosts < 3 && k >= (f.ghosts + 1) / 4) {
        this.m.view.renderActorPose(bt);
        this.m.dashFx.ghost(bt.ch, f.ghosts++, bt.ch.depth);
      }
    }
    if (k < 1) return true;
    this.netEndBotFly(true);
    return false;
  }

  /** Termina la SOMBRA / SUPERSALTO del rival: `arrived` = llegó al punto (cambio de lugar / caída con sus efectos). */
  netEndBotFly(arrived: boolean) {
    const f = this.m.netBotFly;
    if (!f) return;
    this.m.netBotFly = null;
    const bt = f.actor ?? this.m.bot; // el que lanzó el defensivo
    bt.lift = 0;
    bt.spin = undefined;
    f.trail?.finish(); // el camino de hielo se derrite aunque el vuelo se corte
    f.wings?.stop();
    if (f.jump) bt.ch.releaseRemate(); // (salto del SUPER SMASH: vuelve a su pose normal)
    if (f.kind === 'skate') bt.ch.setSprint(false, Math.sign(f.to.y - f.from.y) || 1, arrived);
    if (f.clone) {
      const c = f.clone;
      this.m.tweens.add({ targets: c, alpha: 0, duration: 160, onComplete: () => c.destroy() });
    }
    if (!arrived) return;
    if (f.kind === 'shadow') {
      this.m.userDef.portalFx(f.from.x, f.from.y, 0x5a32b8, 0xd4bfff);
      this.m.userDef.portalFx(f.to.x, f.to.y, 0x9a6bff, 0xffffff);
      this.m.userDef.shadowSmokeFx(f.from.x, f.from.y, false);
      this.m.userDef.shadowSmokeFx(f.to.x, f.to.y, true);
    } else if (f.kind === 'skate') iceSprayFx(this.m, f.to.x, f.to.y, Math.sign(f.to.y - f.from.y) || 1);
    else if (f.kind === 'wings') this.m.userDef.wingsLandFx(f.to.x, f.to.y, false, bt);
    else if (f.kind === 'meteor') this.m.meteorCtl.meteorLandFx(f.to.x, f.to.y, false, bt);
    else this.m.userDef.jumpLandFx(f.to.x, f.to.y, false, bt);
    bt.x = f.to.x;
    bt.y = f.to.y;
    // su próximo estado ya viene desde el punto: sin deslizarse de vuelta mientras llega
    if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x: f.to.x, y: f.to.y, moving: false };
    this.m.netRival.netAnchor(f.to.x, f.to.y);
  }

  /** Posición del rival que llega en un aviso (coordenadas del emisor → espejadas y dentro de su zona). */
  netBotPos(x: unknown, y: unknown): { x: number; y: number } | null {
    const nx = Number(x);
    const ny = Number(y);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return null;
    // 2v2 online: nada se espeja (el compañero y los bots del host usan las coordenadas de la cancha tal cual)
    if (this.m.net2) return { x: clamp(nx, Math.min(P_X[0], B_X[0]), Math.max(P_X[1], B_X[1])), y: clamp(ny, Y_MIN, Y_MAX) };
    return { x: clamp(mirrorX(nx), B_X[0], B_X[1]), y: clamp(mirrorY(ny), Y_MIN, Y_MAX) };
  }

  /**
   * Termina la cinemática del rival: vuelve el aura y se aplican, en orden, los avisos que llegaron durante
   * ella (su golpe incluido). `drop` = cancelada (cambio de escena): se descartan.
   */
  netEndRemoteCine(drop = false) {
    this._netRemoteCine = false;
    const todo = this.netDeferred;
    this._netDeferred = [];
    if (!drop) for (const f of todo) f();
  }
  consumeRemoteFlashSwing(actor: Actor, hit: HitMsg): boolean {
    return this.m.samuraiCtl.consumeRemoteFlashSwing(actor, hit);
  }

  /**
   * Fija la posición remota de `a` (el rival del 1v1 o, en el 2v2 online, el compañero o un bot del host) en (x, y): la interpolación
   * sigue desde ahí. `still` = además lo deja sin movimiento ni carga (antes de una cinemática).
   */
  netPlaceRemote(a: Actor, x: number, y: number, still = false) {
    if (this.m.net2) {
      const k = this.m.net2Ctl.net2Index(a);
      if (k >= 0) this.m.net2Ctl.net2Anchor(k, x, y);
      return;
    }
    if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x, y, moving: false, ...(still ? { charging: false } : {}) };
    this.m.netRival.netAnchor(x, y);
  }

  /** Deja al rival parado en `pos` (sin movimiento ni carga viejos) antes de su cinemática. */
  netBotSnap(pos: { x: number; y: number }) {
    const bt = this.m.bot;
    bt.x = pos.x;
    bt.y = pos.y;
    this.netPlaceRemote(bt, pos.x, pos.y, true);
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    this.m.chargeCtl.setRivalChargeT(0); // la escena se congela: su brillo de carga se apaga ya (netBotTick no corre durante la cinemática)
    this.m.chargeCtl.rivalChargeFx(0);
    this.m.rivalChargeSprite.hide();
    this.m.view.renderActors(); // la escena queda congelada: se dibuja ya en su sitio
  }

  /**
   * SMASH del rival visto desde aquí: el partido se congela el mismo tiempo y el actor 'bot' hace la pose del
   * remate (con salto si es por arriba). Es la MISMA cinemática (fx/SmashCinematic.ts) enfocada en el rival.
   * El golpe real llega con game:hit: si llega durante la cinemática se aplica al terminar (una sola vez).
   */
  netRemoteSmashCine(d: ActionMsg['data']) {
    if (!smashCineEnabled() || this.m.cineLock || this.m.phase === 'over') return;
    const pos = this.netBotPos(d?.x, d?.y);
    if (!pos) return;
    const bt = this.m.bot;
    this.netBotSnap(pos);
    this._netDeferred = [];
    this._netRemoteCine = true;
    const overhead = d?.overhead === true;
    const alternate = typeof d?.alternateForehand === 'boolean' ? d.alternateForehand : undefined;
    const lead = bt.ch.swing(true, overhead, overhead, false, true, false, true, alternate);
    if (isSmashPower(d?.element)) this.m.netRivalSmashEl = d.element; // el poder de su SMASH (ya llegó con 'smash-armed'; por si no)
    this.m.cine.start({
      profile: smashCine(this.m.netRivalSmashEl),
      onCancel: () => this.netEndRemoteCine(true),
      freeze: this.m.net2 ? this.m.freezeSprites() : [...spritesIn(this.m.player.ch), ...spritesIn(bt.ch)],
      executor: spritesIn(bt.ch),
      leadMs: Math.min(lead, 150),
      windup: bt.ch.specialCineWindup(),
      focus: () => this.m.smashImpact.cineFocus(bt),
      onHit: () => this.netEndRemoteCine(),
    });
  }
  // vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  netRemoteInfernoCine(d: ActionMsg['data']) {
    return this.m.infernoCtl.netRemoteInfernoCine(d);
  }

  /**
   * El rival quedó aturdido por una bola de fuego (la alcanzó en su teléfono): mismo impacto que en el modo BOT
   * (explosión, aturdido dibujado o giro, estrellas) durante los mismos ms. Su devolución llega luego con
   * game:hit (impact) y no vuelve a animar un golpe.
   */
  netBotStunned(ms: number, sent?: unknown, resist = false, block = false) {
    const b = this.m.bot;
    const s = this.m.ball.s;
    // el tipo lo manda quien recibe el golpe; si no llega (versión vieja), el de la bola en vuelo aquí
    const kind: PowerKind = sent === 'inferno' || sent === 'smash' ? sent : this.m.shot.infernoFlight ? 'inferno' : 'smash';
    const dur = clamp(Number.isFinite(ms) ? ms : stunMsFor(kind), 200, 2000);
    // ULTI LEGENDARIA: el impacto ya se vio aquí al terminar la cinemática; su aviso solo ajusta la duración
    if (kind === 'inferno' && this.m.legendCtl.legendStunShownAt && performance.now() - this.m.legendCtl.legendStunShownAt < 4000) {
      this.m.legendCtl.legendStunShownAt = 0;
      b.stun = dur / 1000;
      b.powerStunUntil = this.m.time.now + dur; // su mascota
      return;
    }
    // la bola de fuego desaparece en el impacto (como fireImpact)
    this.m.shot.endInfernoBall();
    this.m.ball.quietFx = false;
    this.m.fire.clear();
    const feet = project(b.x, b.y);
    const head = this.m.headPos(b);
    if (block && kind === 'smash' && this.m.smashImpact.playComboBlock(b, dur)) {
      b.stun = dur / 1000;
      this.m.popText(head.x, head.y - 10, '¡RESISTE!', '#9ff0ff', 30);
      return;
    }
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    powerImpactFx(this.m, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.m.shot.infernoEl : this.m.smashFlightEl, kind === 'inferno' ? feet.sy : undefined); // ULTI: el suelo real bajo sus pies (la huella del impacto)
    b.stun = dur / 1000; // estrellas de aturdido (renderActors) y fin sincronizado (netBotTick)
    b.powerStunUntil = this.m.time.now + dur; // su mascota se queda en el cuadro 4 de SORPRENDIDO
    if (kind === 'inferno') this.m.smashImpact.ultiStunOn(b, dur);
    // con la ULTI su raqueta la dibuja la acción 'racket' (cae en la cancha), no el clip
    if (!b.ch.impactStun(kind, dur, kind !== 'inferno')) {
      this.m.tweens.add({ targets: b.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * b.ch.facing, to: 0 }, duration: dur, ease: 'Elastic.easeOut' });
    }
    this.m.popText(head.x, head.y - 10 - this.m.stunTextLift(), resist ? '¡RESISTE!' : '¡ATURDIDO!', resist ? '#9ff0ff' : '#ffd23f', 30); // en ZONA: ¡RESISTE!
  }

  /**
   * REMATE del rival (red): la misma cámara lenta mientras apunta (sin acercar la cámara ni ver su apuntado) y su salto.
   * Termina con 'remate-end', con su golpe o al acabar el punto.
   */
  netRemoteRemate(on: boolean, d?: ActionMsg['data'], hitIncoming = false) {
    const bt = this.m.bot;
    if (on) {
      if (this.m.phase !== 'rally' || this.m.netRemateOn) return;
      const slow = clamp(Number(d?.slow) || 1, 0.05, 1);
      const T = clamp(Number(d?.t) || 0.4, 0.12, 0.8 / REMATE.contactAt);
      this.m.netRemateOn = true;
      this.m.netRemateT = 0;
      this.m.netRemateDur = T;
      this.m.netRemateGrade = null;
      const cz = Number(d?.cz);
      this.netRemateCz = Number.isFinite(cz) ? clamp(cz, 22, 700) : REMATE.contactZ;
      this.m.netRemateHoldUntil = 0;
      this.m.netRemateRing?.destroy();
      this.m.netRemateRing = this.m.add.graphics().setDepth(4000);
      bt.ch.setMoving(false, 0);
      bt.ch.setCharging(false);
      this.m.setSlowMo(slow);
      this.m.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.m.setSlowMo(1));
      this.riseRemoteRemate(bt, T, this.netRemateCz);
      if (!this.m.net2) this.m.remateCtl.stunRescueStart(T, bt.x); // tú, aturdido o sin raqueta (su ULTI): sales a tiempo, como contra el bot
      // sin texto "REMATE"; bordes oscuros mientras salta
      this.m.botRemateCtl.rivalSmashDim(true);
      return;
    }
    if (!this.m.netRemateOn) return;
    this.m.netRemateOn = false;
    const grade = d?.grade;
    this.m.netRemateGrade = grade === 'perfect' || grade === 'early' || grade === 'late' ? grade : null;
    // su golpe viene detrás (mismo envío): la pelota no se mueve hasta que llegue
    this.m.netRemateHoldUntil = this.m.netRemateGrade || hitIncoming ? performance.now() + 400 : 0;
    this.m.netRemateRing?.destroy();
    this.m.netRemateRing = null;
    // golpe al aire (demasiado pronto): hace el gesto y no le pega, como en su teléfono
    if (this.netRemateLabel?.active) {
      this.m.tweens.killTweensOf(this.netRemateLabel);
      this.netRemateLabel.destroy();
    }
    this.netRemateLabel = null;
    this.m.setSlowMo(1);
    this.m.botRemateCtl.rivalSmashDim(false);
    if (bt.remoteRemate) {
      bt.remoteRemate.ended = true;
      bt.remoteRemate.rise?.pause();
    }
    if (this.m.netRemateGrade || hitIncoming) return;
    this.stopRemoteRemate(bt);
    if (grade === 'whiff') {
      this.m.botRemateCtl.strikeRivalRemate(bt);
      const h = this.m.headPos(bt);
      this.m.popText(h.x, h.y - 20, '¡MUY PRONTO!', '#ff9aa3', 32);
    } else {
      bt.ch.releaseRemate();
      this.m.tweens.add({ targets: bt, lift: 0, duration: 320, ease: 'Quad.easeIn' });
    }
  }

  /**
   * SUPER SMASH del rival en red: tiempo de juego que le queda a la pelota hasta bajar a su altura de contacto (netRemateCz);
   * 0 = ya llegó (se queda ahí hasta su golpe). Si ya está por debajo, se queda donde está.
   */
  netRemateBallLeft(): number {
    const s = this.m.ball.s;
    const g = s.g ?? GRAVITY;
    const dz = s.z - this.netRemateCz;
    if (dz <= 0 && s.vz <= 0) return 0;
    const disc = s.vz * s.vz + 2 * g * dz;
    return disc > 0 ? Math.max(0, (s.vz + Math.sqrt(disc)) / g) : 0;
  }
  netRemoteRacket(d: ActionMsg['data']) {
    return this.m.racketCtl.netRemoteRacket(d);
  }
}
