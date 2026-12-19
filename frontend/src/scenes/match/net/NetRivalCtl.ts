/**
 * TEMA: el rival online en la cancha: su posición cada cuadro (netBotTick, netSlide, netAnchor), su estirada (netRemoteLunge),
 * quién saca (netRemoteServes) y aplicar lo que llega del otro teléfono: su golpe (netApplyHit) y sus acciones (netApplyAction).
 * Movido tal cual desde MatchScene.ts.
 * NO HACE: la conexión y el envío (NetLinkCtl.ts), sus DEFENSIVOS, cinemáticas, remate y aturdido (NetRemotePowersCtl.ts), el 2v2 en red
 * (Net2Ctl.ts).
 * ESTADO PROPIO (private): ninguno (lo de la red sigue en la escena: netSnap, netPrevSmp, netBotDash, netRivalArmed…).
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): netRivalArmed, netBallCatch, netSnap.
 * ESCRIBE COMPARTIDO: m.bot (posición y golpe del rival online), la pelota al llegar su golpe, m.state, m.shot, banderas del rival en red.
 * LEE: m.net, m.ball, m.player, m.phase.
 * ETAPA del cuadro: rival (netBotTick); lo demás llega por mensajes. CICLO: todo el partido.
 * CASOS: usuario — · rival bot — · rival online ✔ (1v1).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { RALLY_LIMIT, NET_X, PLAYER_SPEED } from '../../../config';
import { type ShotKind } from '../../../objects/Ball';
import { type ServeKind } from '../../../logic/ServeController';
import { shockFx } from '../../../fx/shotFx';
import { VIEW, project } from '../../../view/projection';
import { superSmashFx } from '../../../fx/LobMarker';
import { isSmashPower } from '../../../domain/smashPowers';
import { infernoElementFor, infernoImpactFx, infernoShake, infernoSound } from '../../../fx/InfernoFx';
import { isInfernoPower, isLegendaryInferno } from '../../../domain/infernoPowers';
import { ensureApocalipsisArt } from '../../../fx/apocalipsisCine';
import { type Side as ZoneSide } from '../../../logic/Zone';
import { type ActionMsg, type HitMsg } from '../../../net/protocol';
import { MOTION } from '../../../logic/PlayerMotion';
import { dashSfx, sfx } from '../../../fx/sfx';
import { NET_DUEL } from '../../../logic/NetDuel';
import { SPECIAL_IMPACT_HOLD_MS, SPECIAL_HOLD_FRAME, ZONE_PUSH_MS, COMBO_PUSH_MAX_MS, DEF_HOLD_MAX_MS, clamp, NET_SNAP_MS, NET_POINT_SLIDE_MS, NET_JUMP_MIN, NET_JUMP_SLIDE_MS, NET_SLIDE_MAX, NET_SLIDE_MAX_MS, NET_BALL_JUMP } from '../constants';

/** como mucho estos ms de deslizamiento del rival por cuadro (~2 cuadros a 60 fps) */
const NET_SLIDE_STEP_MS = 34;

export class NetRivalCtl {
  constructor(private readonly m: MatchScene) {}
  private _netRivalArmed = false;
  /** (red) el rival tiene su ESPECIAL armado: se le ve el mismo brillo leve */
  get netRivalArmed() { return this._netRivalArmed; }
  setNetRivalArmed(v: typeof this._netRivalArmed) { this._netRivalArmed = v; }
  private _netBallCatch = 0;
  /** (red) segundos de atraso de la pelota del golpe rival que aún faltan por recuperar (se recuperan acelerándola un poco) */
  get netBallCatch() { return this._netBallCatch; }
  setNetBallCatch(v: typeof this._netBallCatch) { this._netBallCatch = v; }
  /** `t` = ms del deslizamiento ya recorridos (avanza por cuadro, con tope: un cuadro largo no se lo come entero) */
  private _netSnap: { x: number; y: number; at: number; ms?: number; t?: number } | null = null;
  /** (red) desfase del dibujo del rival respecto al punto de su golpe, que se apaga en NET_SNAP_MS */
  get netSnap() { return this._netSnap; }
  setNetSnap(v: typeof this._netSnap) { this._netSnap = v; }

  /** El rival se mueve hacia su último estado conocido (suavizado). */
  netBotTick(dt: number) {
    const bt = this.m.bot;
    // DASH del rival en curso: sus 3 sombras mientras corre; por seguridad se corta solo si no llega el fin
    const d = this.m.netBotDash;
    if (d) {
      d.t += dt;
      if (d.ghosts < 3 && d.t >= 0.09 * (d.ghosts + 1)) {
        this.m.view.renderActors();
        this.m.dashFx.ghost(bt.ch, d.ghosts, bt.ch.depth);
        d.ghosts++;
      }
      if (d.t > 1.4) {
        bt.ch.setSprint(false);
        this.m.netBotDash = null;
      }
    }
    if (bt.stun > 0) bt.stun -= dt; // aturdido por una bola de fuego (aviso 'stunned'): las estrellas duran lo mismo que en su teléfono
    // SOMBRA / SUPERSALTO del rival: manda sobre su posición mientras dura
    if (this.m.netRemotePowers.netBotFlyTick(dt)) {
      this.m.chargeCtl.setRivalChargeT(0);
      this.m.chargeCtl.rivalChargeFx(dt);
      return;
    }
    // estirada / DESTELLO / teletransporte del rival en curso: su animación manda sobre la posición
    // (y la entrada caminando al empezar el partido, que se hace aquí de forma local)
    if (performance.now() < this.m.netBotLockUntil || this.m.entering) {
      this.m.chargeCtl.setRivalChargeT(0);
      this.m.chargeCtl.rivalChargeFx(dt);
      return;
    }
    // posición interpolada entre sus estados reales (net/interp.ts); sin estados aún, la última conocida
    const x0 = bt.x;
    const y0 = bt.y;
    const smp = this.m.netInterp.sample(performance.now());
    this.m.fluStarved = !!smp?.starved;
    const r = smp?.snap ?? this.m.netRemote;
    if (smp) {
      // red de seguridad: un salto de la interpolación en un solo cuadro (empujón del ULTI / SMASH,
      // fin de un bloqueo, hueco de estados) se desliza NET_JUMP_SLIDE_MS en vez de verse como teletransporte (107-160 px)
      // el salto se mide entre dos muestras seguidas de la interpolación (no contra el dibujo, que ya lleva el desfase) y se SUMA
      // al deslizamiento que esté en curso (antes, con uno en curso, el segundo salto se veía entero)
      const prev = this.m.netPrevSmp;
      if (prev && !bt.vanished) {
        const jx = prev.x - smp.x;
        const jy = prev.y - smp.y;
        if (Math.hypot(jx, jy) > NET_JUMP_MIN) this.netSlide(jx, jy, NET_JUMP_SLIDE_MS);
      }
      this.m.netPrevSmp = { x: smp.x, y: smp.y };
      bt.x = smp.x;
      bt.y = smp.y;
      // tras un golpe del rival: el desfase con el punto del contacto se va apagando (deslizamiento, sin salto)
      const sn = this.netSnap;
      if (sn) {
        // (18-12-2026, log online: saltos de 175-325 px tras su COMBO) avanza por CUADRO con tope NET_SLIDE_STEP_MS: antes iba por
        // reloj y, si el cuadro del golpe tardaba (efectos del COMBO, ~200 ms en el iPhone), el deslizamiento se hacía casi entero de golpe
        sn.t = (sn.t ?? 0) + Math.min(dt * 1000, NET_SLIDE_STEP_MS);
        const k = 1 - sn.t / (sn.ms ?? NET_SNAP_MS);
        if (k <= 0) this._netSnap = null;
        else {
          const e = k * k; // sale rápido y frena al llegar
          bt.x += sn.x * e;
          bt.y += sn.y * e;
        }
      }
    } else if (this.m.netRemote) {
      const k = Math.min(1, dt * 14);
      bt.x += (this.m.netRemote.x - bt.x) * k;
      bt.y += (this.m.netRemote.y - bt.y) * k;
    }
    if (bt.remateLanding) {
      this.m.netRemotePowers.limitRemoteRemateDrift(bt, x0, y0, dt);
      this.m.chargeCtl.setRivalChargeT(0);
      this.m.chargeCtl.rivalChargeFx(dt);
      return;
    }
    // REMATE del rival: se coloca bajo la pelota con la raqueta arriba (pose remateHold) y el aro se cierra sobre la pelota
    if (this.m.netRemateOn) {
      this.m.netRemateT += dt;
      if (this.m.netRemateRing) this.m.remateCtl.drawRemateRing(this.m.netRemateRing, this.m.netRemateT / this.m.netRemateDur);
      this.m.chargeCtl.setRivalChargeT(0);
      this.m.chargeCtl.rivalChargeFx(dt);
      return; // sin setMoving / setCharging: romperían la pose de remate (su teléfono lo mueve hacia la pelota)
    }
    // fin del punto / partido: su reacción (celebra / se lamenta, victoria / derrota) no se corta con la carrera
    // (la interpolación aún lo mueve unos ms y eso la cancelaba: se veía otra animación)
    if (r && this.m.phase === 'over') {
      // fin del partido: su celebración / derrota no se toca (ni carrera ni carga)
      this.m.chargeCtl.setRivalChargeT(0);
      this.m.chargeCtl.rivalChargeFx(dt);
      return;
    }
    if (r && this.m.phase === 'pointover') {
      // deja de correr (si no, se queda la carrera congelada); su reacción (estado ocupado) no se corta con esto
      bt.ch.setMoving(false, 0);
      bt.ch.setCharging(false);
      this.m.chargeCtl.setRivalChargeT(0);
      this.m.chargeCtl.rivalChargeFx(dt);
      return;
    }
    if (r) {
      // carrera al ritmo de su velocidad real (como la tuya: PlayerMotion.runAnimRate)
      const speedK = smp ? smp.speed / PLAYER_SPEED : undefined;
      // sin estados nuevos hace rato (se perdió el de "se detuvo"): deja de correr en vez de correr en el sitio
      // mientras dura el
      // deslizamiento hasta su sitio de saque, corre hacia allí
      const sl = this.netSnap;
      const sliding = !!sl && sl.ms === NET_POINT_SLIDE_MS && Math.hypot(sl.x, sl.y) > 40;
      // (16-12-2026, usuario) en la estirada de su COMBO de AGILIDAD no corre: su hoja manda, quieta en el cuadro del golpe (RivalAgilityCtl)
      const moving = !this.m.rivalAgilityCtl.posing(bt) && (sliding || (smp ? !smp.stale && (r.moving || smp.speed > PLAYER_SPEED * MOTION.moveMin) : r.moving));
      // ya no remata y se mueve: si su pose de remate quedó sin golpe (no llegó o fue al aire), se suelta para correr
      if (moving) bt.ch.releaseRemate();
      const dirX = sliding ? Math.sign(-sl!.x) || r.dirX : r.dirX;
      bt.ch.setMoving(moving, dirX, sliding ? 1 : moving && speedK !== undefined ? Math.max(speedK, MOTION.moveMin) : speedK);
      if (!this.m.rivalAgilityCtl.posing(bt)) bt.ch.setCharging(r.charging && !moving);
      if (r.charging && !moving) this.m.chargeCtl.setRivalChargeT(this.m.chargeCtl.rivalChargeT + (dt));
      else this.m.chargeCtl.setRivalChargeT(0);
    } else this.m.chargeCtl.setRivalChargeT(0);
    this.m.chargeCtl.rivalChargeFx(dt);
    this.m.updateFacing(bt);
  }

  /** ESTIRADA del rival al empezar (aviso 'lunge'): se tira hacia el mismo lado y llega al punto a la vez que él. */
  netRemoteLunge(d: ActionMsg['data']) {
    const from = this.m.netRemotePowers.netBotPos(d?.x, d?.y);
    const to = this.m.netRemotePowers.netBotPos(d?.tx, d?.ty);
    const side = -Math.sign(Number(d?.side) || 1); // su derecha es nuestra izquierda
    if (!from || !to || this.m.phase !== 'rally') return;
    const bt = this.m.bot;
    const ms = clamp(Number(d?.ms) || 200, 60, 600);
    this.m.tweens.killTweensOf(bt);
    bt.x = from.x;
    bt.y = from.y;
    bt.ch.facing = side;
    if (!bt.ch.lunge(side)) bt.ch.swing();
    this.m.hitFxCtl.dustFx(bt.x, bt.y);
    this.m.netLungeAt = performance.now();
    this.m.netBotLockUntil = performance.now() + ms + 40;
    this.m.tweens.add({
      targets: bt,
      x: to.x,
      y: to.y,
      duration: ms,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.m.hitFxCtl.dustFx(to.x, to.y);
        this.netAnchor(to.x, to.y);
      },
    });
  }
  /** ¿El que saca ahora lo hace desde OTRO teléfono? (1v1: el rival; 2v2 online: el compañero humano cuando le toca; los bots los simula el host) */
  netRemoteServes() {
    return this.m.net2 ? this.m.net2Ctl.net2ServerRemote() : this.m.server === 'bot'; // (19-12-2026) 2v2: también un rival humano
  }

  /** El rival está AHORA en (x, y): la interpolación se muestra desde ahí (golpe, teletransporte, cinemática). */
  /**
   * Desliza el DIBUJO del rival desde donde se veía (`dx`, `dy` = desfase respecto a su posición nueva) en vez de saltar: se suma a lo
   * que quede del deslizamiento anterior; dura `ms` o más si la distancia es grande (hasta NET_SLIDE_MAX_MS). Más de NET_SLIDE_MAX px: salto.
   */
  netSlide(dx: number, dy: number, ms: number, compose = true) {
    const now = performance.now();
    const sn = this.netSnap;
    let x = dx;
    let y = dy;
    if (compose && sn && sn.ms !== NET_POINT_SLIDE_MS) {
      const k = 1 - (sn.t ?? 0) / (sn.ms ?? NET_SNAP_MS);
      if (k > 0) {
        x += sn.x * k * k;
        y += sn.y * k * k;
      }
    }
    const d = Math.hypot(x, y);
    this._netSnap = d > 2 && d < NET_SLIDE_MAX ? { x, y, at: now, ms: Math.max(ms, Math.min(NET_SLIDE_MAX_MS, 110 + d * 0.55)) } : null;
  }

  netAnchor(x: number, y: number) {
    this.m.netDiag.setDiagCause('anchor');
    this.m.netPrevSmp = null; // la interpolación vuelve a empezar aquí: no es un salto
    const r = this.m.netRemote;
    this.m.netInterp.reset(performance.now(), { x, y, moving: false, dirX: 0, facing: r?.facing ?? -1, charging: false, stunned: r?.stunned ?? false });
  }

  /** Golpe / saque del rival: se aplica como un golpe del bot (pelota, animación y efectos de siempre). */
  /** `recvAt` = llegada (performance.now); sin él (golpe aplicado tras una cinemática) no se compensa el retraso. */
  netApplyHit(h: HitMsg, recvAt?: number) {
    this.m.wdTouch();
    if (this.m.phase === 'over') return;
    if (h.rallyFault && this.m.legendCtl.legend?.att === 'bot') this.m.legendCtl.legendCancel();
    // ULTI LEGENDARIA propia en curso: su devolución (el impacto) se aplica al terminar la cinemática
    if (this.m.legendCtl.legend && this.m.legendCtl.legend.att === 'player') {
      this.m.legendCtl.legendTodo.push(() => this.netApplyHit(h));
      return;
    }
    // su golpe de la ULTI LEGENDARIA llegó tarde: ya se vio (y se aplicó el impacto) en la cinemática
    if (h.inferno && !h.rallyFault && performance.now() < this.m.legendCtl.legendDropHitUntil) return;
    this.m.duelCtl.duelAbort('hit'); // el golpe del ganador del duelo (o cualquier golpe del rival) cierra el duelo y se aplica normal
    this.m.netRemotePowers.netRemoteRemate(false, undefined, !!h.special && h.overhead && !h.power && !h.inferno);
    this.m.netRemotePowers.netEndBotFly(true); // su golpe llegó: la SOMBRA / SUPERSALTO ya terminó en su teléfono
    // el rival está en su cinemática (aquí congelada el mismo tiempo): su golpe se aplica al terminar, una sola vez
    if (this.m.netRemotePowers.netRemoteCine) {
      this.m.netRemotePowers.netDeferred.push(() => this.netApplyHit(h));
      return;
    }
    this.m.netLink.netEarlyStart();
    // El impacto que le quitó la raqueta puede llegar después del aviso de pérdida. Un golpe de raqueta requiere recuperarla.
    if (this.m.bot.racket && !h.impact) return;
    this.m.netApplying = true;
    const bt = this.m.bot;
    // golpe: sigue desde el punto del contacto, pero el dibujo se DESLIZA hasta ahí (NET_SNAP_MS) en vez de saltar: aquí
    // el rival va ~100-150 ms por detrás y el salto se notaba (65-120 px)
    const offX = bt.x - h.x;
    const offY = bt.y - h.y;
    this.netSlide(offX, offY, NET_SNAP_MS, false); // offX ya es desde el DIBUJO (lleva el desfase en curso)
    bt.x = h.x;
    bt.y = h.y;
    if (performance.now() >= this.m.netBotLockUntil) this.netAnchor(h.x, h.y);
    const s = this.m.ball.s;
    s.x = h.ball.x;
    s.y = h.ball.y;
    s.z = h.ball.z;
    s.vx = h.ball.vx;
    s.vy = h.ball.vy;
    s.vz = h.ball.vz;
    s.damp = h.ball.damp;
    s.fric = h.ball.fric;
    s.g = h.ball.g; // gravedad propia del globo disparado
    s.back = h.ball.back; // DROP SHOT 0 del rival
    s.backBounced = undefined;
    s.ay = h.ball.ay; // curva del saque con efecto (ya espejada por MatchNet)
    // la pelota llega con el retraso de la red: se avanza lo que tardó el mensaje (sin pasar su bote ni la red)
    if (recvAt !== undefined && !(h.kind === 'hit' && this.m.net?.role === 'host' && this.m.rallyRemaining === 0)) {
      const adv = this.m.netLink.netHitDelay(h, recvAt);
      // se adelanta de golpe solo hasta NET_BALL_JUMP;
      // el resto lo recupera el rally corriendo un poco más rápido (netBallCatch)
      const now0 = Math.min(adv, NET_BALL_JUMP);
      this.m.netLink.netAdvanceBall(now0);
      this._netBallCatch = adv - now0;
      this.m.diag?.log('hit-apply', { kind: h.kind, adv: adv * 1000, rtt: this.m.netRtt, off: this.m.netInterp.minOffset ?? -1, t: h.t, bx: h.x, by: h.y, from: this.m.netDiag.diagBotPos() });
    }
    this.m.netDiag.setDiagCause('hit');
    // bola de fuego (SMASH / INFERNO del rival): al alcanzarla, el impacto de siempre (aturdido + devolución floja)
    // la devolución floja de un impacto (`impact`) nunca es una bola de poder, aunque llegue marcada
    if (h.impact) {
      h = { ...h, power: false, inferno: false };
    }
    if (h.power && !h.inferno) this.m.smashImpact.setSmashFlight(this.m.netRivalSmashEl); // su SMASH, con el poder que armó
    this.m.ball.setPower(h.power || h.inferno);
    if (h.power) this._netRivalArmed = false; // su ESPECIAL ya salió
    this.m.ball.setKind(h.shotKind as ShotKind, h.charged);
    this.m.ball.setSpinServeTrail(h.kind === 'serve' && !!h.serveSpin);
    this.m.ball.setComboSpin(!!h.spinCombo);
    this.m.ball.setMaxCharge(!!h.shock && !h.power && !h.inferno); // su golpe cargado al máximo se ve igual aquí
    if (h.shock && !h.power && !h.inferno && h.shotKind === 'lob') {
      this.m.maxLob = { hitter: 'bot' }; // su GLOBO DISPARADO: la cámara se aleja igual
      this.m.maxLobWide = Math.abs(h.x - NET_X) < NET_DUEL.netGap + 40; // el del duelo sale desde la red
    }
    // GLOBO DISPARADO del duelo (sale desde la red): sobre el que defiende, pegado a la red, pasa por su alcance; no se alcanza hasta que pasa
    if (h.shock && h.shotKind === 'lob' && Math.abs(h.x - NET_X) < NET_DUEL.netGap + 40) this.m.duelLobUntil = performance.now() + NET_DUEL.lobGraceMs;
    // si me lo manda así (ni cortita, globo, estirada ni respuesta a la ULTI), al devolverlo retrocedo un poco: lo aplico yo y lo aviso
    const maxSide = this.m.isRemoteMaxSide(h);
    const zoneShove = this.m.zone.active('bot') && !h.power && !h.inferno && !h.impact && !h.rallyFault && h.shotKind !== 'drop';
    this.m.zoneCtl.maxPushOn = !maxSide && !zoneShove && h.kind === 'hit' && !!h.shock && !h.power && !h.inferno && !h.impact && !h.lunge && h.shotKind !== 'drop' && h.shotKind !== 'lob' ? 'player' : null;
    if (h.rallyFault) this.m.hitsCtl.setRallyForcedShot(h.rallyFault);
    this.m.hitsCtl.recordHit('bot', h.defensive);
    if (maxSide || zoneShove) this.m.zoneCtl.setReturnShove({ receiver: 'player', extraMs: 0, ...(maxSide ? {} : { zone: 'bot' as ZoneSide }) }); // la de la ZONA, según su DERRIBAR
    // su COMBO (1v1 online): al devolverlo quedo arrastrado lo que dio su figura (hasta el doble de la ZONA y el doble de distancia)
    if (h.combo && h.comboPush && !this.m.doubles) this.m.zoneCtl.setReturnShove({ receiver: 'player', extraMs: h.comboPush - ZONE_PUSH_MS, distanceK: 1 + Math.min(1, h.comboPush / COMBO_PUSH_MAX_MS) });
    this.m.state.setBounces(0, 'netApplyHit');
    this.m.state.setPhase('rally', 'netApplyHit');
    let fx: number;
    if (h.kind === 'serve') {
      this.m.state.setServing(true, 'netApplyHit');
      this.m.serveFlow.setServeLet(false);
      this.m.serveFlow.setServeNetLoss(false);
      this.m.serveCtl.state = 'SERVE_RESULT';
      this.m.serveFlow.hideServeHint();
      this.m.serveAim.setVisible(false);
      fx = bt.ch.swing();
      this.m.serveFlow.announceServeSpeed(h.serveExact === true || undefined); // 1v1 online: el saque del rival, visto aquí (la pelota ya trae su velocidad)
    } else if (h.impact) {
      // devolución floja del impacto de fuego: el aturdido ('stunned') ya se está viendo; sin animación ni destello de golpe
      this.m.state.setServing(false, 'netApplyHit');
      fx = -1;
    } else if (h.lunge) {
      // estirada: lado espejado (su derecha es nuestra izquierda); sin hoja de estirada, el golpe de siempre
      this.m.state.setServing(false, 'netApplyHit');
      const side = -Math.sign(h.lunge);
      bt.ch.facing = side;
      // ya se tiró con su aviso 'lunge': no se repite la estirada (solo el efecto del contacto)
      // su COMBO de AGILIDAD ya se estiró en la pausa (netRemoteComboPause): sigue desde el cuadro congelado, sin repetir la estirada
      if (h.combo && this.m.rivalAgilityCtl.release(bt)) fx = 0;
      else if (performance.now() - this.m.netLungeAt < 900) fx = 0;
      else fx = bt.ch.lunge(side) ? 0 : bt.ch.swing();
    } else {
      // animación exacta: los mismos datos (cargado / remate / volea / smash) que usó el emisor
      this.m.state.setServing(false, 'netApplyHit');
      const flashed = this.m.netRemotePowers.consumeRemoteFlashSwing(bt, h);
      const rivalRemate = bt.remoteRemate && h.special && h.overhead && !h.power && !h.inferno;
      if (rivalRemate) this.m.netRemotePowers.stopRemoteRemate(bt);
      const comboStroke = h.combo && this.m.passiveFor(bt)?.id !== 'agility';
      fx = this.m.isRemoteAerialDefensive(h) ? this.m.remateCtl.aerialDefensiveSwing(bt, h.ball.z)
        : rivalRemate ? this.m.botRemateCtl.strikeRivalRemate(bt) : flashed ? 0 : bt.ch.swing(h.power || h.charged, h.overhead, h.special ?? (h.power && h.overhead), h.volley, false, comboStroke, h.power && !h.inferno);
      if (h.power && !h.inferno && !h.impact && !flashed) bt.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS); // ESPECIAL del rival online
    }
    if (h.combo) this.m.remoteComboCtl.netComboHitFx(bt, h, fx);
    // sonido propio: saque y remate del globo; el resto, golpe-fuerte
    const netSnd = h.kind === 'serve' ? 'ball-saque-1' : h.combo ? 'disparo' : h.special && h.overhead && !h.power && !h.inferno ? 'ball-saque-2' : undefined;
    const { x: contactX, y: contactY, z: contactZ } = h.ball;
    if (h.defensive && !h.power && !h.inferno) this.m.hitFxCtl.setDefensiveFxUntil(this.m.time.now + 1500);
    if (fx >= 0) this.m.hitFxCtl.hitFxAt(fx, contactX, contactY, contactZ, h.power || h.inferno, 0.15, !!h.inferno, h.inferno ? infernoElementFor(this.m.vsOpp?.skin, this.m.infernoCtl.netRivalInferno) : h.power ? this.m.netRivalSmashEl : undefined, netSnd, !!h.chargePerfect);
    if (fx >= 0 && h.kind === 'serve' && h.serveExact) this.m.time.delayedCall(fx, () => this.m.hitFxCtl.powerServeFx(contactX, contactY, contactZ, false)); // su saque EXACTO
    // remate normal del rival (sin globo ni poder): el mismo impacto que ve él
    if (fx >= 0 && h.overhead && h.charged && !h.power && !h.inferno && !h.special && !this.m.netRemateGrade) {
      this.m.time.delayedCall(fx, () => this.m.hitFxCtl.simpleSmashImpact(contactX, contactY, contactZ, false));
    }
    // REMATE del globo del rival: la misma onda, sacudida y, si fue justo al cierre del aro, SMASH! dorado
    const rg = this.m.netRemateGrade;
    this.m.netRemateGrade = null;
    if (fx >= 0 && rg) {
      const pr = project(contactX, contactY, contactZ);
      this.m.time.delayedCall(fx, () => {
        this.m.ball.setImpactTrail(rg === 'perfect' ? 1 : 0.9, rg === 'perfect' ? 0xffd23f : 0xffffff);
        this.m.cameras.main.shake(rg === 'perfect' ? 240 : 150, rg === 'perfect' ? 0.017 : 0.01);
        for (const [d, col] of [[0, 0xffffff], [90, 0xffd23f]] as const) {
          const ring = this.m.add.ellipse(pr.sx, pr.sy, 40 * pr.s, 26 * pr.s).setStrokeStyle(7 * pr.s, col, 0.95).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
          this.m.tweens.add({ targets: ring, scale: 7, alpha: { from: 0.95, to: 0 }, duration: 480, delay: d, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
        }
        if (rg === 'perfect') {
          superSmashFx(this.m, pr.sx, pr.sy);
          this.m.botDriver.showBotSuperSmash();
        } else {
          this.m.hitFxCtl.simpleSmashImpact(contactX, contactY, contactZ, false); // remate flojo: impacto contra la pelota (sprite del saque)
          this.m.smashImpact.simpleSmashText(bt, 0); // smash simple
        }

      });
    }
    // cortita cargada del rival: el mismo aviso que ve él sobre su personaje
    if (fx >= 0 && h.charged && h.shotKind === 'drop') {
      this.m.time.delayedCall(fx, () => {
        const hd = this.m.headPos(bt);
        this.m.popText(hd.x, hd.y - 10, 'CORTITA', '#ff9aa3', 30);
      });
    }
    if (fx >= 0 && h.shock) {
      const pc = project(s.x, s.y, s.z);
      this.m.time.delayedCall(fx, () => {
        shockFx(this.m, pc.sx, pc.sy, pc.s);
        sfx(this.m, 'electricidad', 0.8); // choque eléctrico del golpe cargado al 100 %
        this.m.hitsCtl.maxContactFlash(pc.sx, pc.sy, pc.s);
      });
    }
    if (h.inferno) {
      // INFERNO DRIVE: esfera de fuego en vuelo, explosión, sacudida y sonido, como en el teléfono del rival
      this.m.shot.launchInfernoBall();
      this.m.ball.quietFx = true;
      // la bola del rival es la de SU poder (llega con 'inferno-cine'); si no llegó, la de su personaje (Mai = hielo)
      this.m.shot.setInfernoEl(infernoElementFor(this.m.vsOpp?.skin, this.m.infernoCtl.netRivalInferno));
      this.m.fire.setElement(this.m.shot.infernoEl);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this.m, b.sx, b.sy, b.s, this.m.shot.infernoEl);
      infernoShake(this.m);
      infernoSound.impact(this.m, this.m.shot.infernoEl);
    }
    if (h.power || h.inferno) {
    }
    this.m.netApplying = false;
  }

  netApplyAction(a: ActionMsg) {
    if (a.kind === 'like') return this.m.netLike(a.data); // ME GUSTA del 2v2 (también tras el partido)
    // el DEFENSIVO del rival no se activó: su motivo sobre él (una vez cada 5 s)
    if (a.kind === 'def-fail') return this.m.userDef.defFail('bot', String(a.data?.c ?? ''), true);
    if (a.kind !== 'ping' && a.kind !== 'pong') this.m.wdTouch();
    if (a.kind === 'rally-clock') {
      if (this.m.net?.role === 'guest' && this.m.phase === 'rally' && (this.m.netPtOff || a.data?.pt === this.m.netPt) && this.m.rallyRemaining === null) {
        this.m.rallyRemaining = Math.max(0, RALLY_LIMIT.countdown - this.m.netRtt / 2000);
      }
      return;
    }
    const bt = this.m.bot;
    // ULTI LEGENDARIA propia en curso: su aturdido y su raqueta se ven al terminar la cinemática
    if (this.m.legendCtl.legend && this.m.legendCtl.legend.att === 'player' && (a.kind === 'stunned' || a.kind === 'racket')) {
      this.m.legendCtl.legendTodo.push(() => this.netApplyAction(a));
      return;
    }
    // 2v2 online: el ritmo de la red y el saque del host siguen su camino de siempre; las habilidades del compañero y de los bots, por net2ApplyAction
    // (las demás acciones del compañero —defensivos, estirada, remate…— aún no se muestran)
    if (this.m.net2 && a.kind !== 'toss' && a.kind !== 'ping' && a.kind !== 'pong' && a.kind !== 'catch' && a.kind !== 'serve-swing') {
      this.m.net2Ctl.net2ApplyAction(a);
      return;
    }
    if (a.kind === 'toss') {
      const kind = (a.data?.kind as ServeKind) ?? 'normal';
      this.m.netLink.netEarlyStart();
      if (!this.netRemoteServes()) return;
      if (this.m.phase === 'serve') this.m.serveFlow.beginToss(kind);
      else this.m.netPendingToss = kind;
    } else if (a.kind === 'lunge') this.netRemoteLunge(a.data);
    else if (a.kind === 'timing') this.m.netLink.netRemoteTiming(a.data);
    else if (a.kind === 'ping') this.m.net?.sendAction('pong', { t: Number(a.data?.t) || 0 });
    else if (a.kind === 'pong') this.m.netLink.netOnPong(Number(a.data?.t));
    else if (a.kind === 'serve-swing') {
      // golpe del saque del rival: del lanzamiento al clip del golpe y su salto (como en su teléfono)
      if (this.netRemoteServes() && this.m.phase === 'toss') {
        const sa = this.m.serveFlow.srvActor();
        sa.ch.serveRelease();
        this.m.serveFlow.serveJump(sa, sa.ch.serveContactDelay());
      }
    } else if (a.kind === 'catch') {
      if (this.netRemoteServes() && this.m.phase === 'toss') {
        this.m.netApplying = true;
        this.m.serveFlow.catchBall();
        this.m.netApplying = false;
      }
    } else if (a.kind === 'sprint-start') {
      // DASH del rival: carrera de sprint + el mismo destello y sombras que ve quien lo hace (DashFx).
      // Su posición se dibuja netInterp.delayMs en el pasado: el sprint arranca cuando aquí empieza a correr (antes
      // corría en el sitio y la frenada caía con el cuerpo aún lanzado).
      const dirX = -(Number(a.data?.dirX) || 0);
      if (isSmashPower(a.data?.element)) this.m.netRivalSmashEl = a.data.element; // su poder equipado, antes de que arme el primer ESPECIAL
      const hitter = this.m.lastHitter;
      this.m.time.delayedCall(this.m.netInterp.delayMs, () => {
        if (this.m.phase !== 'rally' || this.m.lastHitter !== hitter) return; // ya golpeó o acabó el punto: el golpe manda
        bt.ch.setSprint(true, dirX);
        const p = project(bt.x, bt.y);
        this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
        sfx(this.m, dashSfx(this.m.netRivalSmashEl));
        this.m.hitFxCtl.dustFx(bt.x, bt.y);
        const h = this.m.headPos(bt);
        this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26);
        this.m.netBotDash = { t: 0, ghosts: 0 };
      });
    } else if (a.kind === 'sprint-end') {
      // frenada, como en su teléfono, con el mismo retraso que su posición
      this.m.time.delayedCall(this.m.netInterp.delayMs, () => {
        bt.ch.setSprint(false, 0, true);
        this.m.netBotDash = null;
      });
    }
    else if (a.kind === 'defensive') this.m.netRemotePowers.netRemoteDefensive(a.data);
    else if (a.kind === 'racket') this.m.netRemotePowers.netRemoteRacket(a.data);
    else if (a.kind === 'combo-pause' || a.kind === 'precision-aim') this.m.remoteComboCtl.netRemoteComboPause(this.m.bot, a.data?.ms);
    else if (a.kind === 'ball-hold') {
      // el rival usó su DEFENSIVO con la pelota a su alcance: aquí también se queda quieta hasta su golpe (o hasta `ms`; 0 = suéltala)
      const ms = clamp(Number(a.data?.ms) || 0, 0, DEF_HOLD_MAX_MS);
      this.m.netBallHoldUntil = ms > 0 && this.m.phase === 'rally' ? performance.now() + ms : 0;
    }
    else if (a.kind === 'combo-ready') this.m.starGlow(this.m.bot); // su COMBO está listo: su brillo de estrella
    else if (a.kind === 'remate-start') this.m.netRemotePowers.netRemoteRemate(true, a.data);
    else if (a.kind === 'remate-end') this.m.netRemotePowers.netRemoteRemate(false, a.data);
    else if (a.kind === 'stunned') this.m.netRemotePowers.netBotStunned(Number(a.data?.ms), a.data?.kind, a.data?.resist === true, a.data?.block === true);
    else if (a.kind === 'sky-launch') this.m.skyCtl.skyLaunch(this.m.bot, true); // el rival salió volando con mi ESPECIAL
    else if (a.kind === 'bump') this.m.zoneCtl.netRemoteBump(bt, a.data);
    else if (a.kind === 'duel-start') this.m.duelCtl.netRemoteDuelStart(a.data);
    else if (a.kind === 'duel-tap') this.m.duelCtl.netRemoteDuelTap(Number(a.data?.r), Number(a.data?.ms));
    else if (a.kind === 'duel-round') this.m.duelCtl.netRemoteDuelRound(a.data);
    else if (a.kind === 'duel-result') this.m.duelCtl.netRemoteDuelResult(Number(a.data?.w));
    else if (a.kind === 'duel-aim') this.m.duelCtl.netRemoteDuelAim(Number(a.data?.side));
    else if (a.kind === 'emote') this.m.emotes.showRemote(String(a.data?.kind ?? ''), () => this.m.headPos(this.m.bot), typeof a.data?.skin === 'string' ? a.data.skin : this.m.skinOf(this.m.bot));
    else if (a.kind === 'smash-armed') {
      // el rival armó su SMASH: aura con el color de SU poder (sin dato, fuego)
      this.m.netRivalSmashEl = isSmashPower(a.data?.element) ? a.data.element : 'fire';
      this._netRivalArmed = true; // su brillo leve de "ESPECIAL armado", igual que en su teléfono
    }
    else if (a.kind === 'smash-disarmed') this._netRivalArmed = false; else if (a.kind === 'smash-cine') this.m.netRemotePowers.netRemoteSmashCine(a.data);
    else if (a.kind === 'inferno-cine') {
      if (!this.m.ultiCtl.ultiAcceptRemote()) return; // sin ULTI contra ULTI: la mía salió primero (o gana el anfitrión si se cruzaron)
      this.m.ultiCtl.ultiStart('bot', this.m.player); // la suya salió primero: mi ULTI queda bloqueada hasta que recupere la raqueta el que la recibe
      // poder de su INFERNO (antes de la cinemática: aunque aquí no se pueda mostrar, su bola debe ser la suya)
      const power = a.data?.power;
      this.m.infernoCtl.netRivalInferno = isInfernoPower(power) ? power : null;
      // su ULTI LEGENDARIA: la cinemática extra (mismo guion, espejado)
      // APOCALIPSIS: legendaria (su guion, espejado); sus imágenes se piden ya si no estaban (el meteorito sale segundos después)
      if (power === 'apocalipsis') ensureApocalipsisArt(this.m);
      if (isInfernoPower(power) && isLegendaryInferno(power)) this.m.legendCtl.netRemoteLegend(a.data);
      else this.m.netRemotePowers.netRemoteInfernoCine(a.data);
    }
  }
}
