/**
 * TEMA: ZONA (remontada) y los EMPUJONES del partido: entrar en ZONA (zoneStart, con su
 * entrada y la misión del tutorial por gancho), su aura y la mirada (zoneRender / renderZoneFx), sus mejoras por lado (zoneLevels,
 * zoneStatMultiplier), el estilo (zoneLook), el EMPUJÓN de la ZONA (zonePush*, zoneKnock, playZoneShove) y el de la CARGA MÁXIMA
 * (maxPushOn, maxPush), y el aviso del rival online ('bump': netRemoteBump). Movido tal cual desde MatchScene.ts.
 * NO HACE: la lógica de la ZONA (logic/Zone.ts, m.zone sigue en la escena: la leen golpes, saque, puntos, rival…), la ZONA de la LEGENDARIA
 * (legendZoneOn / Frame / Off siguen en la escena: son de la LEGENDARIA), returnShove (lo usan también el COMBO y la red: recordHit).
 * ESTADO PROPIO (private): _zonePushOn, _zonePushLong, _zonePushDistance, _zonePushComboMs (se leen libre; se cambian con armZonePush,
 *   setZonePushOn y takeZonePush). Público: zoneLevels, zoneFx, zoneLook, maxPushOn.
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): returnShove.
 * ESCRIBE COMPARTIDO: el actor empujado (stun, softUntil, x por tween), la cámara (shake), m.motion (stopMotion) y la red ('bump').
 * LEE: m.zone, m.phase, m.player, m.bot, m.ball, m.net, m.tutorial…; m.tut.zoneMissionLater() (gancho), m.tutMission.
 * ETAPA del cuadro: 'dibujo' (zoneRender); el resto por evento (golpes, punto, red). CICLO: resetPointZone (pointTo), zoneOffAll (fin).
 * CASOS: usuario ✔ · rival bot ✔ (la aplica la escena: applyBotShot) · rival online ✔ (netRemoteBump; su ZONA llega con su estado).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { getProfile } from '../../../logic/Profile';
import { VIEW, project } from '../../../view/projection';
import { MAX_PUSH, knockbackX } from '../../../logic/PowerImpact';
import { ZONE_SKINS, type ZoneSkinDef } from '../../../domain/zoneSkins';
import { playZoneEntrance } from '../../../fx/zoneDemo';
import { type Side as ZoneSide } from '../../../logic/Zone';
import { ZoneFx } from '../../../fx/ZoneFx';
import type { ActionMsg } from '../../../net/protocol';
import { stopMotion } from '../../../logic/PlayerMotion';
import { type ZoneStatLevels, emptyZoneStats, zoneKnockK, zoneStatPercent } from '../../../domain/zoneProgress';
import { ZONE_PUSH_MS, ZONE_ENTRY_BOARD_BOTTOM, P_X, B_X, clamp } from '../constants';
import type { Who, Actor } from '../types';

export class ZoneCtl {
  constructor(private readonly m: MatchScene) {}
  private _returnShove: { receiver: Who; extraMs: number; distanceK?: number; zone?: ZoneSide } | null = null;
  /** Arrastre pendiente al devolver un lateral al máximo o un golpe de Zona en 1v1 online. */
  get returnShove() { return this._returnShove; }
  setReturnShove(v: typeof this._returnShove) { this._returnShove = v; }
  zoneLevels: Record<ZoneSide, ZoneStatLevels> = { player: emptyZoneStats(), bot: emptyZoneStats() };
  /** hasta cuándo se ve la franja de la mirada del INFERNO (para no repetirla) */
  zoneFx: Partial<Record<ZoneSide, ZoneFx>> = {};
  /** ESTILO DE ZONA de cada lado (domain/zoneSkins.ts) */
  zoneLook: Record<ZoneSide, ZoneSkinDef> = { player: ZONE_SKINS.electric, bot: ZONE_SKINS.electric };
  /** quién recibirá un golpe cargado al máximo (empujón leve al devolverlo). Se fija al golpear y se gasta al recibirlo; el fin del punto lo borra */
  maxPushOn: Who | null = null;
  /** la pelota en juego la tiró alguien EN ZONA (no cortita): quien la devuelva es arrastrado hacia atrás 1 s (zonePush) */
  private _zonePushOn: Who | null = null;
  get zonePushOn() { return this._zonePushOn; }
  /** el arrastre pendiente viene del COMBO de FUERZA: dura STRENGTH_COMBO.pushExtraMs más */
  private _zonePushLong = false;
  get zonePushLong() { return this._zonePushLong; }
  /** Empuje reforzado pendiente del gesto perfecto del COMBO: la ZONA normal, pero con el doble de distancia. */
  private _zonePushDistance = 1;
  get zonePushDistance() { return this._zonePushDistance; }
  /** arrastre pendiente de TU COMBO: su duración total en ms (según la figura); null = el de la ZONA / FUERZA del bot */
  private _zonePushComboMs: number | null = null;
  get zonePushComboMs() { return this._zonePushComboMs; }
  /** arma el arrastre pendiente: quién lo recibirá al devolver, si es el largo (FUERZA), su distancia y la duración de TU COMBO */
  armZonePush(on: Who | null, long = false, distance = 1, comboMs: number | null = null) {
    this._zonePushOn = on;
    this._zonePushLong = long;
    this._zonePushDistance = distance;
    this._zonePushComboMs = comboMs;
  }
  /** cambia solo a quién arrastrará (saque o golpe en ZONA); lo demás queda como está */
  setZonePushOn(on: Who | null) { this._zonePushOn = on; }
  /** lo gasta quien devuelve la pelota: entrega el arrastre pendiente y lo deja vacío */
  takeZonePush() {
    const p = { on: this._zonePushOn, long: this._zonePushLong, distance: this._zonePushDistance, comboMs: this._zonePushComboMs };
    this.armZonePush(null);
    return p;
  }
  /**
   * EMPUJÓN LEVE (MAX_PUSH) al que devuelve un golpe cargado al máximo: retrocede un poco hacia su fondo y se queda un instante
   * sin moverse, con polvo y un golpecito de cámara. Sin estrellas ni cambio de animación (sigue su golpe). Lo aplica el
   * teléfono de quien lo recibe: si es el usuario, avisa al rival ('bump') y su posición llega con el estado; el bot local
   * lo aplica aquí mismo; el rival online solo lo muestra (netRemoteBump).
   */
  maxPush(a: Actor) {
    if (a.vanished || a.racket || this.m.phase !== 'rally') return;
    const isPlayer = a === this.m.player;
    a.stun = Math.max(a.stun, MAX_PUSH.stunS);
    a.softUntil = this.m.time.now + MAX_PUSH.stunS * 1000;
    if (isPlayer) stopMotion(this.m.motion);
    const to = isPlayer ? clamp(a.x - MAX_PUSH.dist, P_X[0], P_X[1]) : knockbackX(a.x, B_X[1], MAX_PUSH.dist);
    this.m.tweens.add({ targets: a, x: to, duration: MAX_PUSH.ms, ease: 'Cubic.easeOut' });
    this.m.hitFxCtl.dustFx(a.x, a.y);
    this.m.cameras.main.shake(MAX_PUSH.shake.ms, MAX_PUSH.shake.intensity);
    if (isPlayer) {
      navigator.vibrate?.(30);
      this.m.net?.sendAction('bump', { ms: Math.round(MAX_PUSH.stunS * 1000) });
    }
  }
  /**
   * EMPUJÓN DE LA ZONA: el que devuelve una pelota de alguien EN ZONA (salvo la cortita) es ARRASTRADO hacia atrás durante
   * 1 s (pierde ese segundo: sin moverse ni golpear) con el sprite de recibir golpe y polvo; luego suelta. La carga máxima lateral usa el mismo empuje.
   */
  /**
   * DERRIBAR (atributo de ZONA, antes VELOCIDAD): lo fuerte que empuja el golpe en ZONA de side. 0 = nada; 1 = el empujón completo
   * (10 puntos). El bot sin datos de su cuenta, a la mitad. En el tutorial, completo (enseña el empujón).
   */
  private zoneKnock(side: ZoneSide) {
    if (this.m.tutorial) return 1;
    if (side === 'bot' && !this.m.net && !this.m.vsOpp) return 0.5;
    return zoneKnockK(this.zoneLevels[side].speed);
  }
  zonePush(a: Actor, alreadyOnGround = false, extraMs = 0, sync = false, distanceK = 1, zoneBy?: ZoneSide) {
    if (a.vanished || a.racket || this.m.phase !== 'rally') return;
    // empujón de la ZONA (no del COMBO): según el DERRIBAR de quien lo tiró; con 0, no empuja
    const kk = zoneBy ? this.zoneKnock(zoneBy) : 1;
    if (kk <= 0) return;
    const kz = zoneBy ? 0.3 + 0.7 * kk : 1;
    distanceK *= kz;
    const isPlayer = a === this.m.player;
    const MS = (ZONE_PUSH_MS + extraMs) * kz; // COMBO de FUERZA: como la ZONA, 1 s más (extraMs)
    a.stun = Math.max(a.stun, MS / 1000);
    // NO queda aturdido: sin las estrellas del mareo (softUntil las oculta) y el bloqueo termina justo al soltar
    a.softUntil = this.m.time.now + MS + 500;
    this.m.time.delayedCall(MS, () => {
      if (a.stun > 0 && a.stun <= 0.3) a.stun = 0;
    });
    if (isPlayer) stopMotion(this.m.motion);
    const DIST = 95 * (zoneBy ? distanceK : Math.max(1, distanceK));
    const to = a.dir > 0 ? clamp(a.x - DIST, P_X[0], P_X[1]) : knockbackX(a.x, B_X[1], DIST);
    this.m.tweens.add({ targets: a, x: to, duration: 800, ease: 'Cubic.easeOut' });
    this.playZoneShove(a, MS, alreadyOnGround);
    if (isPlayer) navigator.vibrate?.(40);
    // En el derribo guiado el impacto ya se mostró al empezar la pausa.
    if (!alreadyOnGround) {
      const bs = this.m.ball.s;
      this.m.hitFxCtl.smashHitImpact(bs.x, bs.y, bs.z);
    }
    if (sync) {
      const tag = this.m.net2Ctl.net2Tag(a);
      if (tag) this.m.net?.sendAction('bump', { ...tag, shove: true, ms: MS });
    }
  }
  private playZoneShove(a: Actor, ms: number, alreadyOnGround = false) {
    for (let k = 0; k < 5; k++) this.m.time.delayedCall(k * 150, () => this.m.phase === 'rally' && this.m.hitFxCtl.dustFx(a.x, a.y));
    this.m.cameras.main.shake(140, 0.006);
    // tras su golpe, se LEVANTA (cuadros 5-8 de su estirada; con raqueta y sin estrellas) mientras lo arrastran, hasta soltar
    if (alreadyOnGround) a.ch.zoneShove(ms);
    else this.m.time.delayedCall(180, () => {
      if (a.stun <= 0 || this.m.phase !== 'rally') return;
      a.ch.zoneShove(ms - 180);
    });
  }
  /** El retroceso remoto llega con la posición del actor. El aviso sincroniza su pose y efectos. */
  netRemoteBump(a: Actor, data?: ActionMsg['data']) {
    if (this.m.phase !== 'rally') return;
    if (data?.shove === true) {
      const ms = ZONE_PUSH_MS;
      a.stun = Math.max(a.stun, ms / 1000);
      a.softUntil = this.m.time.now + ms + 500;
      this.playZoneShove(a, ms);
      return;
    }
    this.m.hitFxCtl.dustFx(a.x, a.y);
    this.m.cameras.main.shake(MAX_PUSH.shake.ms, MAX_PUSH.shake.intensity);
  }
  /** reinicio: empujones (ZONA, DERRIBAR, GLOBO DISPARADO, COMBO): nada pendiente para el punto siguiente. Antes, líneas de pointTo (mismo orden, mismo lugar). */
  resetPointZone() {
    this.maxPushOn = null;
    this._returnShove = null;
    this.armZonePush(null);
  }
  /** terminado el partido nadie sigue en ZONA (quedaban con el rayo y el aura prendidos en la celebración) */
  zoneOffAll() {
    for (const sd of ['player', 'bot'] as ZoneSide[]) {
      if (this.m.zone.left[sd] > 0) this.m.diag?.log('zone-end', { side: sd, score: 'match-end' });
      this.m.zone.left[sd] = 0;
      this.zoneFx[sd]?.stop();
    }
    if (this.m.aura?.active) this.m.aura.stop();
    if (this.m.botAura?.active) this.m.botAura.stop();
  }
  zoneStatMultiplier(side: ZoneSide, stat: keyof ZoneStatLevels) {
    return 1 + zoneStatPercent(this.zoneLevels[side][stat]);
  }
  // ================================================================ ZONA (remontada)
  showZoneEntrance(side: ZoneSide, color?: string) {
    const { width, height } = this.m.scale;
    const player = side === 'player';
    const zh = Math.min(width * 0.46, height * 0.32);
    playZoneEntrance(this.m, player ? getProfile().skin : this.m.skinOf(this.m.bot), this.zoneLook[side], {
      cx: width * (player ? 0.17 : 0.83),
      // rival a la altura de los botones RENDIRSE / EMOTES (antes 0,4 H: muy al medio de la pantalla), pero con la cabeza
      // BAJO el marcador (llega hasta y ~150): el personaje asoma 0,38 h sobre `cy` (ZoneDemo: pies a 0,9 h del recuadro, alto 0,78 h)
      cy: player ? height * 0.55 : Math.max(this.m.surrenderBtn.y + 38, ZONE_ENTRY_BOARD_BOTTOM + 0.38 * zh),
      h: zh,
      depth: 6078,
      from: player ? 'left' : 'right',
      color,
    });
  }
  /**
   * (17-12-2026, usuario) Enciende el rayo de los ojos de ese lado, salvo con la ZONA por defecto (Eléctrica, sin estilo de la Tienda):
   * en el partido se veía raro. Los estilos comprados (especial/épica/legendaria) llevan su aura y su rayo. Usuario, rival bot y online.
   */
  startZoneEye(side: ZoneSide) {
    if (this.zoneLook[side].noAura) return;
    const fx = this.zoneFx[side];
    if (fx && !fx.active) fx.start();
  }
  /** Entra en Zona: aura + rayo en los ojos durante 2 puntos (logic/Zone.ts); con la Zona por defecto, ninguno de los dos. */
  zoneStart(side: ZoneSide, tutorialEntrance = false) {
    this.startZoneEye(side);
    // El sonido sale desde `playZoneEntrance`, justo al encender el rayo y el aura (una sola vez).
    // destello del color de su ESTILO DE ZONA (azul eléctrico por defecto)
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const fl = this.m.add.rectangle(0, 0, W, H, this.zoneLook[side].flash, 0.3).setOrigin(0).setScrollFactor(0).setDepth(6000).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: fl, alpha: 0, duration: 500, onComplete: () => fl.destroy() });
    if (side === 'player') navigator.vibrate?.(80);
    if (!tutorialEntrance) this.showZoneEntrance(side, this.m.colorStyle[side].id);
    // misión del tutorial. nivel 8, P1: no al entrar en ZONA sino al GANAR el punto (pointTo)
    if (side === 'player' && !this.m.tut.zoneMissionLater()) this.m.tutMission('tZone');
  }
  /** Dibuja el aura y el rayo de quien esté en Zona (cada fotograma). */
  zoneRender(dt: number) {
    for (const side of ['player', 'bot'] as ZoneSide[]) {
      // aura de llamas (HyperAura) mientras dure la ZONA de ese lado; en azul eléctrico como la Zona
      const aura = side === 'player' ? this.m.aura : this.m.botAura;
      const inZone = this.m.zone.active(side);
      // la Zona por defecto no lleva aura (solo el rayo de los ojos): el aura es de los estilos de Zona de la Tienda
      if (aura && inZone && !aura.active && !this.zoneLook[side].noAura) aura.start(this.zoneLook[side].aura);
      else if (aura && !inZone && aura.active) aura.stop();
      const fx = this.zoneFx[side];
      if (!fx?.active) continue;
      this.renderZoneFx(dt, side === 'player' ? this.m.player : this.m.bot, fx, side === 'player');
    }
  }
  renderZoneFx(dt: number, a: Actor, fx: ZoneFx, back: boolean) {
    const p = project(a.x, a.y);
    const side = (back ? a.ch.facing : -a.ch.facing) >= 0 ? 1 : -1;
    const eye = a.ch.zoneEye(side);
    fx.update(dt, this.m.headPos(a), { x: p.sx, y: p.sy }, p.s * VIEW.CHAR_K, a.ch.depth, eye?.side ?? side, back, undefined, eye);
  }
}
