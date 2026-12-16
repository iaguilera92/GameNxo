/**
 * TEMA: RAQUETA PERDIDA (paso 9, docs/ANALISIS-PARTIR-MATCHSCENE.md D.1): la ULTI hace volar la raqueta (loseRacket: vuelo, marca en el suelo y
 *       sombra), el aviso de que no se puede usar un poder sin raqueta (noRacketHint), la flecha que te lleva a ella (drawRacketArrow, solo
 *       del usuario), recogerla al pasar (racketPickup / recoverRacket, con su desaparición: pickupVanish), saltarse la recogida con el
 *       DEFENSIVO (skipPickup), el rival bot que corre a por la suya (botFetchRacket), dejar las raquetas en la mano al punto siguiente
 *       (clearRacket) y la raqueta del rival online ('racket': netRemoteRacket). Movido tal cual desde MatchScene.ts.
 * NO HACE: la ULTI ni el aturdido (MatchScene), el saque (placeForServe llama a clearRacket por reenvío).
 * ESTADO PROPIO (private): pickingRackets, pickupVanish, pickEndAt / afterPickup (cambio 985: el DEFENSIVO que sale al terminar la recogida). Público (lo usan la escena, GuideDim y el nivel 6 por m.racketArrow): racketArrow.
 * ESCRIBE COMPARTIDO: actor.racket (y su raqueta suelta), softUntil del que la recoge (cambio 985: ya no stun ni m.motion: se mueve a media velocidad), la red ('racket').
 * LEE: m.phase, m.player, m.bot, m.net…; ganchos del tutorial: m.tut.racketFliesFar, rivalRacketLeft, rivalSmashLesson, racketArrowOnTop.
 * ETAPA del cuadro: 'apoyo' (racketPickup), 'rival' (botFetchRacket); el resto por evento (impacto de la ULTI, punto, red).
 * CASOS: usuario ✔ (flecha, recogida) · rival bot ✔ (botFetchRacket) · rival online ✔ (netRemoteRacket: cae donde dice su teléfono).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X } from '../../../config';
import type { BotBrain } from '../../../ai/BotBrain';
import { textStyle } from '../../../ui/theme';
import { VIEW, project } from '../../../view/projection';
import { RACKET_LOSS } from '../../../logic/PowerImpact';
import { ensureLooseRacket, looseRacketColor } from '../../../objects/NxoActor';
import { applyCharColor } from '../../../fx/CharColorFx';
import { drawWarningIcon } from '../../../ui/icons';
import type { ActionMsg } from '../../../net/protocol';
import { sfx } from '../../../fx/sfx';
import { REMATE_RESCUE, P_X, B_X, rand, clamp } from '../constants';
import type { Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class RacketLostCtl {
  constructor(private readonly m: MatchScene) {}
  /** Aviso al pulsar una habilidad durante el saque o su resto. Devuelve false (no se usó). */
  /** Sin raqueta (ULTI recibida): ni habilidades ni golpes hasta recogerla. */
  noRacketHint(): false {
    const h = this.m.headPos(this.m.player);
    // (21-11-2026, usuario) solo "RAQUETA" con el icono de advertencia (antes "¡Recoge tu raqueta!")
    const t = this.m.add.text(0, 0, 'RAQUETA', textStyle(26, '#ffd23f')).setOrigin(0, 0.5);
    const left = -(36 + t.width) / 2; // icono (36 px) + texto, centrados en el aviso
    t.setX(left + 36);
    const ig = this.m.add.graphics({ x: left + 17, y: 1 });
    drawWarningIcon(ig, 15, 0xffd23f);
    const c = this.m.add.container(h.x, h.y, [ig, t]).setDepth(4000).setScale(0.3);
    this.m.tweens.add({ targets: c, scale: 1, y: h.y - 50, duration: 350, ease: 'Back.easeOut' });
    this.m.tweens.add({ targets: c, alpha: 0, delay: 650, duration: 250, onComplete: () => c.destroy() });
    return false;
  }
  loseRacket(a: Actor, at?: { x: number; y: number }) {
    a.ch.dropThrownRacket(); // (13-12-2026) la que tiró el dibujo del aturdido (APOCALIPSIS) se cambia por la de verdad
    this.clearRacket(a);
    a.ch.setNoRacket(true); // reposo y carrera sin raqueta (si la hoja los trae) hasta recogerla

    const R = RACKET_LOSS;
    let pos = at;
    if (!pos) {
      const half = a === this.m.player || a === this.m.ally ? P_X : B_X; // (23-11-2026) la del aliado cae en su campo, no en el rival
      const room = (sd: number) => (sd > 0 ? COURT.bottom - 12 - a.y : a.y - COURT.top - 12);
      let side = Math.random() < 0.5 ? -1 : 1;
      // (27-11-2026, usuario) tutorial nivel 6, P2: la raqueta del rival sale más alta y cae más lejos
      const far = this.m.tut.racketFliesFar(a) ? 1.4 : 1; // (27-11-2026, usuario) también la tuya en el P3
      if (room(side) < R.side[0] * far) side = -side; // pegado a una banda: cae hacia el otro lado
      pos = {
        x: clamp(a.x + rand(-R.depth, R.depth) * far, half[0], half[1]),
        y: clamp(a.y + side * rand(R.side[0], R.side[1]) * far, COURT.top + 12, COURT.bottom - 12),
      };
    }
    const to = pos;
    const racketTexture = ensureLooseRacket(this.m, a.ch.skinId);
    const head = this.m.headPos(a);
    const feet = project(a.x, a.y);
    const p = project(to.x, to.y);
    const charH = Math.max(40, feet.sy - head.y);
    const hPx = charH * R.sizeK;
    // lado de la pantalla al que sale volando (izquierda / derecha de quien la pierde)
    const dir = p.sx >= feet.sx ? 1 : -1;
    const col = a === this.m.player ? 0xffd23f : 0xff6b78;
    const mark = this.m.add.ellipse(p.sx, p.sy, hPx * 1.3, hPx * 0.45).setStrokeStyle(3, col, 0.9).setFillStyle(col, 0.15).setDepth(p.sy - 0.5).setAlpha(0);
    // sale de la mano, a media altura y ya hacia su lado, cuando el clip deja la mano vacía (launchMs)
    const x0 = feet.sx + dir * charH * 0.22;
    const y0 = feet.sy - charH * 0.62;
    const x1 = p.sx;
    const y1 = p.sy - hPx * 0.18;
    const peak = charH * R.arcK * (this.m.tut.racketFliesFar(a) ? 1.8 : 1); // (27-11-2026) nivel 6, P2: más alta
    const img = this.m.add.image(x0, y0, racketTexture).setDepth(Math.max(feet.sy, p.sy) + 0.5).setAlpha(0).setAngle(-dir * 30);
    // mismo ESTILO DE COLOR que el personaje (una raqueta morada no sale volando roja)
    const style = this.m.colorStyle[a === this.m.player ? 'player' : 'bot'];
    const tint = (o: Phaser.GameObjects.Image) => {
      if (style.id !== 'classic') applyCharColor(o, style.id, style.skin);
      return o;
    };
    tint(img);
    img.setScale(hPx / img.height);
    // sombra en el suelo bajo la raqueta: deja leer hacia dónde cae
    const shadow = this.m.add.ellipse(feet.sx, feet.sy, hPx * 0.8, hPx * 0.22, 0x000000, 0.3).setDepth(Math.min(feet.sy, p.sy) - 0.6).setAlpha(0);
    const rec = { x: to.x, y: to.y, img, mark, shadow, landed: false };
    a.racket = rec;
    if (a !== this.m.player && a !== this.m.ally) this.m.tutMission('tRacket'); // (24-11-2026) misión del tutorial
    // (19-11-2026, usuario) la raqueta del JUGADOR aturdido se ve NÍTIDA sobre la niebla: se ve dónde cayó
    const sharp = a === this.m.player ? (o: Phaser.GameObjects.GameObject) => this.m.stunFog.keepSharp(o) : null;
    sharp?.(img);
    sharp?.(mark);
    sharp?.(shadow);
    const alive = () => a.racket === rec;
    // 2 vueltas girando hacia su lado y queda tumbada
    const a0 = -dir * 30;
    const a1 = dir * ((a === this.m.player || a === this.m.ally ? 720 : 360) + 100); // (27-11-2026, usuario) la del rival: una sola vuelta (con 2 se veía raro)
    const t = { k: 0 };
    let trailAt = 0;
    this.m.tweens.add({
      targets: t,
      k: 1,
      delay: a.ch.racketReleaseMs ?? R.launchMs,
      duration: R.flyMs,
      ease: 'Linear',
      onStart: () => {
        img.setAlpha(1);
        shadow.setAlpha(1);
      },
      onUpdate: () => {
        if (!alive()) return; // recogida o quitada en pleno vuelo (fin del punto)
        const k = t.k;
        // tiro parabólico: avanza de lado y sube / baja
        img.setPosition(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k - 4 * peak * k * (1 - k));
        img.setAngle(a0 + (a1 - a0) * Phaser.Math.Easing.Quadratic.Out(k));
        const lift = Math.sin(k * Math.PI);
        shadow.setPosition(feet.sx + (p.sx - feet.sx) * k, feet.sy + (p.sy - feet.sy) * k).setScale(1 - 0.45 * lift).setAlpha(0.6 + 0.4 * (1 - lift));
        // estela: copias que se apagan
        if (this.m.time.now - trailAt > 35 && k < 0.95) {
          trailAt = this.m.time.now;
          const g = tint(this.m.add.image(img.x, img.y, racketTexture).setScale(img.scaleX).setAngle(img.angle).setAlpha(0.35).setDepth(img.depth - 0.1));
          sharp?.(g);
          this.m.tweens.add({ targets: g, alpha: 0, scale: img.scaleX * 0.8, duration: 220, onComplete: () => g.destroy() });
        }
      },
      onComplete: () => {
        if (!alive()) return;
        shadow.destroy();
        this.m.dustFx(to.x, to.y);
        // Al tocar la cancha, la raqueta rebota y gira como una raqueta real: toda la
        // amortiguación dura exactamente lo que dura `raqueta-suelo`.
        const groundSound = this.m.cache.audio.exists('raqueta-suelo') ? this.m.sound.add('raqueta-suelo', { volume: 0.72 }) : undefined;
        const landMs = Phaser.Math.Clamp((groundSound?.duration || 0.62) * 1000, 380, 1400);
        groundSound?.once(Phaser.Sound.Events.COMPLETE, () => groundSound.destroy());
        groundSound?.play();
        const landing = { k: 0 };
        this.m.tweens.add({
          targets: landing,
          k: 1,
          duration: landMs,
          ease: 'Quad.easeOut',
          onUpdate: () => {
            if (!alive()) return;
            // Tres pequeños botes con altura y giro cada vez menores.
            const wave = Math.abs(Math.sin(landing.k * Math.PI * 3));
            const damp = Math.pow(1 - landing.k, 1.3);
            img.y = y1 - hPx * (0.18 + wave * damp * 0.34);
            img.setAngle(a1 + dir * Math.sin(landing.k * Math.PI * 3) * damp * 32);
          },
          onComplete: () => {
            if (!alive()) return;
            rec.landed = true;
            img.setPosition(x1, y1 - hPx * 0.18).setAngle(a1);
            mark.setAlpha(1);
            this.m.tweens.add({ targets: mark, scale: { from: 0.85, to: 1.15 }, alpha: { from: 1, to: 0.5 }, duration: 500, yoyo: true, repeat: -1 });
            // aviso en el lateral izquierdo, en rojo (como PUNTO DE PARTIDO), no sobre la cabeza
            if (a === this.m.player) this.m.sideNotice('Raqueta', 0xff3b4e, 1800, 'warning'); // (21-11-2026, usuario) antes "¡Ve por tu raqueta!"
          },
        });
      },
    });
    const tag = this.m.net2Tag(a); // mi jugador, o (2v2 online, host) un bot
    if (tag) this.m.net?.sendAction('racket', { lost: true, x: to.x, y: to.y, ...tag });
  }
  /** raquetas del suelo que se están recogiendo (clip pickup): se quitan al agarrarlas, al cortarse o al acabar el punto */
  private pickingRackets = new Set<Phaser.GameObjects.Image>();
  clearRacket(a: Actor) {
    this.pickEndAt.delete(a); // (cambio 985) sin DEFENSIVO pendiente de la recogida
    this.afterPickup.delete(a);
    a.ch.setNoRacket(false); // vuelve a la mano sin animación (fin del punto / colocarse para sacar)
    // raqueta del suelo que se estaba recogiendo (clip pickup) y cuyo agarre no llegó (un golpe lo cortó): se quita
    for (const img of this.pickingRackets) if (img.active) img.destroy();
    this.pickingRackets.clear();
    const r = a.racket;
    if (!r) return;
    a.racket = null;
    this.m.tweens.killTweensOf(r.img);
    this.m.tweens.killTweensOf(r.mark);
    r.img.destroy();
    r.mark.destroy();
    r.shadow.destroy();
  }
  /** La recoge: vuelve a golpear y a tener habilidades. La raqueta salta del suelo a su mano. */
  private recoverRacket(a: Actor) {
    const r = a.racket;
    if (!r) return;
    a.racket = null;
    this.m.tweens.killTweensOf(r.img);
    this.m.tweens.killTweensOf(r.mark);
    r.mark.destroy();
    r.shadow.destroy();
    const h = this.m.headPos(a);
    const feet = project(a.x, a.y);
    const img = r.img;
    // Con hoja de la ULTI completa: se agacha y la recoge (clip pickup). La del suelo se quita en el cuadro
    // donde el clip empieza a dibujarla. Mientras dura, se queda quieto. El rival en red solo lo muestra: su
    // posición llega de su teléfono.
    const vanish = () => {
      this.pickingRackets.delete(img);
      if (!img.active) return;
      this.m.tweens.killTweensOf(img);
      img.destroy();
    };
    // (05-12-2026) REMATE_RESCUE: con tu SUPER SMASH en juego el rival la recoge al vuelo (sin agacharse) y, si llega a tiempo, usa el DEFENSIVO
    // (09-12-2026, usuario) el BOT recoge su raqueta con tu ESPECIAL / ULTI en camino: la agarra al vuelo (sin agacharse, como REMATE_RESCUE) y puede usar el
    // DEFENSIVO enseguida (antes perdía el segundo de la recogida y no llegaba nunca)
    // (cambio 985, usuario: "siempre debe hacer la animación de recoger") ya no la agarra al vuelo: la recogida se ve SIEMPRE (más rápida,
    // NxoActor PICKUP_SPEED) y su DEFENSIVO sale al TERMINARLA (afterPickup), con la pelota esperando en su zona (MatchScene.pickupBallHold)
    const powerIncoming = a === this.m.bot && !this.m.net && this.m.phase === 'rally' && this.m.ball.power && this.m.lastHitter === 'player';
    const rescue = (a === this.m.remateRescue || powerIncoming) && this.m.phase === 'rally';
    let botDef = false;
    if (rescue) {
      this.m.remateRescue = null;
      const s = this.m.ball.s;
      const lead = s.vx > 0 ? (a.x - s.x) / s.vx : this.m.remateCine ? Infinity : 0; // aún saltando: la pelota no salió (el cerebro espera a que salga)
      botDef = a === this.m.bot && (powerIncoming || lead >= REMATE_RESCUE.minLeadS);
    }
    const pickMs = a.ch.pickupRacket(vanish);
    if (botDef) {
      if (pickMs > 0) this.afterPickup.set(a, () => this.m.phase === 'rally' && this.m.brain.forceDefensive());
      else this.m.brain.forceDefensive();
    }
    if (pickMs > 0) {
      // (cambio 985) fin de la recogida: lo pendiente (el DEFENSIVO) sale ahí
      this.pickEndAt.set(a, this.m.time.now + pickMs);
      this.m.time.delayedCall(pickMs, () => this.endPickup(a));
      sfx(this.m, 'recoger-raqueta'); // al empezar a agacharse (usuario, bot y rival online: todos pasan por aquí)
      // si algo corta la recogida antes del agarre (otro golpe, aturdido), la del suelo no se queda para siempre
      this.pickingRackets.add(img);
      this.pickupVanish.set(a, vanish);
      this.m.time.delayedCall(pickMs + 250, () => {
        vanish();
        if (!a.racket) a.ch.setNoRacket(false); // la recogida anterior no repone una raqueta que volvió a perder
      });
      // (cambio 985, usuario) ya no queda quieto (antes stun = la recogida): se mueve a media velocidad (MatchScene) y puede pedir el DEFENSIVO
      if (a === this.m.bot && this.m.tut.rivalSmashLesson() && this.m.phase !== 'rally') {
        // (27-11-2026, usuario) nivel 6, P2 perdido: al recogerla, su reacción de punto perdido (no el aturdido)
        this.m.time.delayedCall(pickMs + 30, () => {
          if (!this.m.sys.isActive()) return;
          this.m.bot.stun = 0;
          this.m.bot.ch.pointEnd(false, false, true);
        });
      }
      a.softUntil = Math.max(a.softUntil ?? 0, this.m.time.now + pickMs + 250); // (27-11-2026, usuario) ese 'stun' es solo de la recogida: sin estrellas de aturdido al terminarla
    }
    // mano de la raqueta: a la derecha de la pantalla de espaldas (jugador), a la izquierda de frente (rival)
    const hand = (a === this.m.player || a === this.m.ally ? 1 : -1) * (feet.sy - h.y) * 0.22; // el aliado también va de espaldas
    if (pickMs <= 0 && img.active) this.m.tweens.add({
      targets: img,
      x: feet.sx + hand,
      y: feet.sy - (feet.sy - h.y) * 0.55,
      angle: Math.round(img.angle / 360) * 360,
      scale: img.scaleX * 0.7,
      alpha: 0,
      duration: 180,
      ease: 'Quad.easeIn',
      onComplete: () => img.destroy(),
    });
    // (27-11-2026, usuario) ¡RECUPERADA!, del color de su raqueta
    if (a === this.m.player) this.m.tutMission('tPickRacket'); // (27-11-2026, usuario) misión: recoger tu raqueta (nivel 6, P3)
    this.m.popText(h.x, h.y - 10, '¡RECUPERADA!', '#' + looseRacketColor(a.ch.skinId).toString(16).padStart(6, '0'), 36);
    if (a === this.m.player) navigator.vibrate?.(30);
    const tag = this.m.net2Tag(a);
    if (tag) this.m.net?.sendAction('racket', { lost: false, ...tag });
  }
  /** (cambio 985) cuándo termina (time.now) la recogida en curso de cada actor, y lo que sale al terminarla (su DEFENSIVO) */
  private pickEndAt = new Map<Actor, number>();
  private afterPickup = new Map<Actor, () => void>();
  /** (cambio 985) `fn` sale al terminar la recogida en curso de `a` (el DEFENSIVO pedido mientras se agacha). false = no está recogiendo */
  queueAfterPickup(a: Actor, fn: () => void): boolean {
    if (!a.ch.pickingUp || !this.pickEndAt.has(a)) return false;
    this.afterPickup.set(a, fn);
    return true;
  }
  /** (cambio 985) ¿`a` tiene algo esperando a que termine su recogida? */
  pickupQueued(a: Actor): boolean {
    const end = this.pickEndAt.get(a);
    return end !== undefined && this.afterPickup.has(a) && this.m.time.now < end + 300;
  }
  /** (cambio 985) ms que le quedan a la recogida de `a` (0 = ninguna) */
  pickupLeftMs(a: Actor): number {
    const end = this.pickEndAt.get(a);
    return end === undefined ? 0 : Math.max(0, end - this.m.time.now);
  }
  private endPickup(a: Actor) {
    this.pickEndAt.delete(a);
    const fn = this.afterPickup.get(a);
    this.afterPickup.delete(a);
    fn?.();
  }
  /** flecha a los pies del jugador que apunta a su raqueta en el suelo */
  racketArrow: Phaser.GameObjects.Graphics | null = null;
  /** (09-12-2026) recogida en curso de cada actor: quita la raqueta del suelo (la usa skipPickup) */
  private pickupVanish = new Map<Actor, () => void>();
  /**
   * (09-12-2026, usuario) DEFENSIVO durante la recogida de la raqueta: en cuanto la recogió (aunque el clip de agacharse siga), la recogida termina YA y
   * el DEFENSIVO sale al tiro (antes perdía ese segundo y no llegaba al SMASH / ESPECIAL). true = había una recogida en curso.
   */
  skipPickup(a: Actor): boolean {
    if (!a.ch.pickingUp) return false;
    a.ch.setNoRacket(false); // fuera el clip de agacharse: vuelve a tener raqueta
    this.pickupVanish.get(a)?.();
    this.pickupVanish.delete(a);
    a.stun = 0;
    a.softUntil = this.m.time.now;
    return true;
  }
  /** Cada fotograma: quien pasa por encima de su raqueta (ya sin aturdido) la recupera. El rival en red avisa él. */
  racketPickup() {
    // (23-11-2026) los cuatro del 2v2 (antes solo tú y el rival activo: el aliado bot y el otro rival se quedaban sin raqueta todo el punto)
    for (const a of this.m.everyone()) {
      const r = a.racket;
      if (a === this.m.ally && this.m.allyRemote) continue; // el compañero humano recoge la suya en su teléfono
      const rival = a !== this.m.player && a !== this.m.ally;
      if (!r || a.stun > 0 || a.vanished || (rival && this.m.net && !this.m.net2host) || this.m.phase === 'over') continue; // (02-12-2026) terminado: nadie va por su raqueta
      if (this.m.net && !this.m.doubles && !r.landed) continue;
      if (a === this.m.bot && this.m.tut.rivalRacketLeft() && this.m.phase === 'rally') continue;
      if (Math.hypot(a.x - r.x, a.y - r.y) <= RACKET_LOSS.pickR) this.recoverRacket(a);
    }
    this.drawRacketArrow();
  }
  /** Sin raqueta (ya en el suelo): flecha que late a los pies del jugador y apunta hacia ella. */
  private drawRacketArrow() {
    const pl = this.m.player;
    const r = pl.racket;
    const show = !!r && r.landed && !pl.vanished && this.m.phase !== 'over' && Math.hypot(pl.x - r.x, pl.y - r.y) > RACKET_LOSS.pickR * 1.4;
    if (!show) {
      this.racketArrow?.setVisible(false);
      return;
    }
    if (!this.racketArrow) this.racketArrow = this.m.add.graphics();
    const g = this.racketArrow;
    const feet = project(pl.x, pl.y);
    const p = project(r.x, r.y);
    const ang = Math.atan2(p.sy - feet.sy, p.sx - feet.sx);
    const k = feet.s * VIEW.CHAR_K;
    const beat = Math.sin(this.m.time.now / 110);
    const d = (78 + beat * 10) * k;
    const s = 28 * k;
    const cx = feet.sx + Math.cos(ang) * d;
    const cy = feet.sy - 6 * k + Math.sin(ang) * d * 0.6;
    const pt = (fx: number, fy: number) => ({ x: cx + Math.cos(ang) * fx - Math.sin(ang) * fy, y: cy + Math.sin(ang) * fx + Math.cos(ang) * fy });
    const tip = pt(s, 0);
    const l = pt(-s * 0.7, -s * 0.8);
    const rr = pt(-s * 0.7, s * 0.8);
    g.clear().setVisible(true).setDepth(this.m.tut.racketArrowOnTop() ? 6012 : feet.sy + 1); // (27-11-2026) nivel 6, P3: sobre el oscuro
    g.fillStyle(0xffd23f, 0.75 + 0.25 * beat).lineStyle(3, 0x0a1638, 0.9);
    g.fillTriangle(tip.x, tip.y, l.x, l.y, rr.x, rr.y).strokeTriangle(tip.x, tip.y, l.x, l.y, rr.x, rr.y);
  }
  /** El BOT sin raqueta corre hacia ella (a su velocidad); devuelve el movimiento con la forma del del cerebro. */
  botFetchRacket(dt: number): ReturnType<BotBrain['tick']> {
    const bt = this.m.bot;
    const r = bt.racket!;
    // (14-11-2026) con tu ESPECIAL armado o ya en vuelo hacia él, el bot SIN RAQUETA no va por ella: se queda / corre hacia
    // la pelota (para que se vea ¡A LAS ESTRELLAS!)
    const s = this.m.ball.s;
    const especialFlying = this.m.ball.power && !this.m.shot.infernoFlight && this.m.lastHitter === 'player' && s.vx > 0;
    if (especialFlying || this.m.smashArmed) {
      if (!especialFlying) return { moving: false, dirX: 0, sprint: null, readyToToss: false };
      const tx = clamp(Math.max(s.x, NET_X + 40), B_X[0], B_X[1]);
      const ty = clamp(s.y, Y_MIN, Y_MAX);
      const ex = tx - bt.x;
      const ey = ty - bt.y;
      const de = Math.hypot(ex, ey);
      const st = Math.min(de, this.m.ai.speed * 1.15 * dt);
      if (de > 0.5) {
        bt.x += (ex / de) * st;
        bt.y += (ey / de) * st;
      }
      return { moving: de > 0.5, dirX: Math.sign(ey), sprint: null, readyToToss: false };
    }
    const dx = r.x - bt.x;
    const dy = r.y - bt.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, this.m.ai.speed * dt);
    if (d > 0.5) {
      bt.x += (dx / d) * step;
      bt.y += (dy / d) * step;
    }
    return { moving: d > 0.5, dirX: Math.sign(dy), sprint: null, readyToToss: false };
  }
  /** Raqueta del rival (red): la perdió (cae donde dice su teléfono) o la recogió. */
  netRemoteRacket(d: ActionMsg['data']) {
    if (d?.lost === true) {
      const at = this.m.netBotPos(d.x, d.y);
      if (at) this.loseRacket(this.m.bot, at);
    } else if (this.m.bot.racket) this.recoverRacket(this.m.bot);
  }
}
