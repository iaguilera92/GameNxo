/**
 * TEMA: COMBO del rival: el bot (readyBotCombo, botComboFirst, startBotCombo, tickRivalComboCue, releaseBotCombo, botComboContact, su figura y su
 * mira: drawRivalAim, drawRivalSpin, rivalShieldFinger, rivalSpinTarget, la estirada de AGILIDAD: botAgilityDive) y el rival online
 * (netRemoteComboPause, tickRemoteComboFx, clearRemoteComboFx / Pause, resumeRemoteComboFrozen, netComboHitFx, rivalComboCue), y el
 * botón de prueba del COMBO del rival (make / toggleRivalComboPicker). Movido tal cual desde MatchScene.ts.
 * NO HACE: la pausa del COMBO en sí (ComboCtl.startComboPause, que usa también el bot), la pose de AGILIDAD del rival (RivalAgilityCtl.ts),
 * el tiro del bot (applyBotShot sigue en la escena).
 * ESTADO PROPIO (private): botDiveTo, remoteComboFx. Siguen en la escena: remoteComboUntil, remoteComboActor, remoteComboFrozen, botCombos…
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): rivalComboArmed.
 * ESCRIBE COMPARTIDO: m.comboPause (por ComboCtl), m.remoteCombo*, m.rivalSpinAim, m.botComboSlowUntil, m.rivalSpinCamOut, el realce y la
 * interfaz por el árbitro (ui.set / release remoteCombo).
 * LEE: m.bot, m.ball, m.net, m.phase, m.botCombos.
 * ETAPA del cuadro: comboRemoto (stageRemoteCombo -> tickRemoteComboFx) y la del rival (tickRivalComboCue). CICLO: por COMBO.
 * CASOS: usuario — (ComboCtl) · rival bot ✔ · rival online ✔ (netRemoteComboPause).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, LUNGE_MAX_Z, LUNGE_RANGE, NET_X, SHOT_SPEED } from '../../../config';
import { type BallState } from '../../../objects/Ball';
import { CATALOG } from '../../../characters/catalog';
import { BotBrain } from '../../../ai/BotBrain';
import { ComboPauseFx } from '../../../fx/comboPauseFx';
import { getProfile } from '../../../logic/Profile';
import { COMBO, consumeCombo, precisionTargets, type ComboKind, type PrecisionTarget } from '../../../logic/Combo';
import { PASSIVES, passiveOf, type PassiveId } from '../../../domain/characterPassives';
import { C } from '../../../ui/theme';
import { project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { type HitMsg } from '../../../net/protocol';
import { mirrorX } from '../../../net/mirror';
import { sfx } from '../../../fx/sfx';
import { COMBO_AGILITY_SFX_MIN_MS, LAT_C, clamp, NET_ZONE_X, BOT_COMBO_RECOVER_MS, SPIN_COMBO, STRENGTH_COMBO, AGILITY_COMBO_HOLD_MS, RIVAL_COMBO_FIGURE_MS, RIVAL_COMBO_STAR_MS, RIVAL_AGILITY_STAR_MS, RIVAL_AGILITY_NET_GAP } from '../constants';
import { type Actor } from '../types';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';
import { tutFlags } from '../tutorial/tutFlags';

export class RemoteComboCtl {
  constructor(private readonly m: MatchScene) {}
  private _rivalComboArmed = false;
  get rivalComboArmed() { return this._rivalComboArmed; }
  setRivalComboArmed(v: typeof this._rivalComboArmed) { this._rivalComboArmed = v; }

  /** estirada del COMBO de AGILIDAD del bot: de dónde sale y a dónde llega (lo usa startBotCombo) */
  private botDiveTo: { x0: number; y0: number; tx: number; ty: number } | null = null;
  /** (usuario) presentación de la pausa del COMBO del rival online (se quita al terminar o cortarse) */
  private remoteComboFx?: { actor: Actor; total: number; dim: Phaser.GameObjects.Rectangle; fx?: ComboPauseFx; aim?: NonNullable<MatchScene['comboPause']>['aim'] };

  readyBotCombo(actor: Actor): ComboKind | undefined {
    // PRUEBA del nivel 9: el rival usa el COMBO elegido en su próximo golpe (sin barra, también en el P1 guiado)
    if (actor === this.m.bot && this.rivalComboArmed && this.m.rivalComboTest) return this.m.rivalComboTest;
    if (this.m.tut.comboLesson()) return;
    if (this.m.duel) return; // DUELO RED: el bot no usa su COMBO (tú tampoco puedes)
    const state = this.m.botCombos.get(actor);
    if (state && !state.used && state.energy >= COMBO.max) return this.m.passiveFor(actor)?.id;
  }

  /**
   * (16-12-2026, usuario: "a veces el rival no hace el COMBO") ¿el bot tiene su COMBO listo para esta pelota? Entonces su golpe ES el COMBO:
   * no remata ni usa ESPECIAL / ULTI (antes mostraba el brillo del COMBO y pegaba otra cosa, y el COMBO quedaba para después)
   */
  botComboFirst(actor: Actor): boolean {
    if (this.m.net && !this.m.net2host) return false; // el rival online decide en su teléfono
    if (this.m.comboPause || this.m.lastHitter === 'bot') return false;
    return !!this.readyBotCombo(actor);
  }

  startBotCombo(actor: Actor, kind: ComboKind, fire: (target?: PrecisionTarget) => void): boolean {
    const agility = kind === 'agility';
    // AGILIDAD: al salir de la pausa suelta su cuadro congelado de la estirada y golpea
    const go = agility ? (t?: PrecisionTarget) => { this.m.rivalAgilityCtl.release(actor); fire(t); } : fire;
    const pause = this.m.comboCtl.startComboPause(actor, go, kind === 'precision', !agility);
    if (!pause) return false;
    if (agility) {
      actor.ch.facing = this.m.ball.s.y > actor.y ? 1 : -1;
      this.m.rivalAgilityCtl.strike(actor, this.m.ball.s.y > actor.y, AGILITY_COMBO_HOLD_MS); // con su hoja o, sin ella, la estirada de siempre
      // AGILIDAD: deja fluir los cuadros 1–5 y se congela en el del golpe (6.º de su hoja, o el contacto de la estirada) hasta que termina la figura.
      this.m.time.delayedCall(AGILITY_COMBO_HOLD_MS, () => { if (this.m.comboPause === pause) this.m.rivalAgilityCtl.hold(actor); });
      const dive = this.botDiveTo;
      this.botDiveTo = null;
      if (dive && actor === this.m.bot) {
        const t0 = this.m.time.now;
        pause.onProgress = () => {
          const k = Phaser.Math.Easing.Cubic.Out(Math.min(1, (this.m.time.now - t0) / 700));
          actor.x = Phaser.Math.Linear(dive.x0, dive.tx, k);
          actor.y = Phaser.Math.Linear(dive.y0, dive.ty, k);
        };
        this.m.hitFxCtl.dustFx(actor.x, actor.y);
      }
    }
    // el bot / compañero con AGILIDAD: el mismo sonido eléctrico al estirarse, 0,2 s después de activar su COMBO
    if (agility) this.m.time.delayedCall(COMBO_AGILITY_SFX_MIN_MS, () => this.m.sys.isActive() && sfx(this.m, 'dash-electirco-1'));
    return true;
  }

  /**
   * PRECISIÓN del RIVAL: visor sobre el rival; la mira sale de la PELOTA (junto a él), con un láser desde ella, y
   * recorre TUS esquinas como si eligiera; termina fija (con pulso) en la que eligió, que es adonde va el golpe
   */
  drawRivalAim(pause: NonNullable<MatchScene['comboPause']>) {
    const aim = pause.aim;
    if (!aim) return;
    const g = aim.graphics.setVisible(true).clear();
    const col = this.m.passiveFor(pause.actor)?.color ?? 0x5fd7ff;
    const now = this.m.time.now;
    const el = pause.total - pause.remaining;
    const INTRO = 450;
    const LOCK = 550;
    const ball = this.m.P(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z);
    const T = aim.targets.map((t) => this.m.P(t.x, t.y));
    const unknown = aim.selected === null; // rival ONLINE: no sabemos a qué esquina irá: la mira sigue recorriéndolas (confunde) y no se fija
    const sel = aim.selected ?? 0;
    const order = [(sel + 1) % 4, (sel + 3) % 4, (sel + 2) % 4, sel];
    let pos = ball;
    let grow = 1;
    if (el < INTRO) grow = Phaser.Math.Easing.Back.Out(el / INTRO);
    else {
      const u = Math.min(1, (el - INTRO) / Math.max(1, pause.total - INTRO - LOCK));
      const seg = unknown ? ((el - INTRO) / 520) % order.length : Math.min(order.length - 0.0001, u * order.length);
      const i = Math.floor(seg);
      const f = Phaser.Math.Easing.Cubic.InOut(Math.min(1, (seg - i) * 1.7)); // viaja rápido y se queda mirando
      const from = i === 0 ? (unknown ? T[order[order.length - 1]] : ball) : T[order[i - 1]];
      pos = new Phaser.Math.Vector2(Phaser.Math.Linear(from.x, T[order[i]].x, f), Phaser.Math.Linear(from.y, T[order[i]].y, f));
    }
    aim.cursor.copy(pos);
    const locked = !unknown && el >= pause.total - LOCK;
    // visor sobre el rival (esquinas)
    const a = pause.actor;
    const foot = this.m.P(a.x, a.y);
    const head = this.m.headPos(a);
    const h = Math.max(50, foot.y - head.y);
    const bx = foot.x, by = foot.y - h * 0.55, bw = h * 0.42, bh = h * 0.62, L = h * 0.14;
    g.lineStyle(2.5, col, 0.85);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      const cx = bx + sx * bw, cy = by + sy * bh;
      g.lineBetween(cx, cy, cx - sx * L, cy).lineBetween(cx, cy, cx, cy - sy * L);
    }
    // láser desde la pelota
    g.lineStyle(4, col, 0.22).lineBetween(ball.x, ball.y, pos.x, pos.y);
    g.lineStyle(1.4, 0xffffff, 0.7).lineBetween(ball.x, ball.y, pos.x, pos.y);
    // mira
    const pulse = locked ? 1 + 0.18 * Math.sin(now / 45) : 1;
    const r = 17 * grow * pulse;
    const c2 = locked ? 0xff4d5e : col;
    g.lineStyle(5, c2, 0.3).strokeCircle(pos.x, pos.y, r);
    g.lineStyle(2, c2, 0.95).strokeCircle(pos.x, pos.y, r);
    g.lineStyle(2, 0xffffff, 0.9);
    g.lineBetween(pos.x - r * 1.5, pos.y, pos.x - r * 0.45, pos.y).lineBetween(pos.x + r * 0.45, pos.y, pos.x + r * 1.5, pos.y);
    g.lineBetween(pos.x, pos.y - r * 1.5, pos.x, pos.y - r * 0.45).lineBetween(pos.x, pos.y + r * 0.45, pos.x, pos.y + r * 1.5);
    g.fillStyle(c2, 1).fillCircle(pos.x, pos.y, 2.6 * grow);
  }
  /**
   * RESISTENCIA del rival: el "dedo" que recorre su escudo (1,2 vueltas durante el tiempo de la figura) y enciende los hexágonos;
   * al terminar la vuelta, un latido del escudo
   */
  rivalShieldFinger(pause: NonNullable<MatchScene['comboPause']>): { x: number; y: number } | null {
    const sh = pause.fx?.shield;
    if (pause.actor === this.m.player || this.m.passiveFor(pause.actor)?.id !== 'resistance' || !sh) return null;
    const INTRO = 300;
    const el = pause.total - pause.remaining;
    const u = (el - INTRO) / RIVAL_COMBO_FIGURE_MS;
    if (u >= 1 && !pause.rivalPulsed) {
      pause.rivalPulsed = true;
      pause.fx?.pulse();
      this.m.time.delayedCall(260, () => this.m.comboPause === pause && pause.fx?.pulse());
    }
    if (u <= 0 || u >= 1) return null;
    const a = -Math.PI / 2 + Math.PI * 2 * 1.2 * Phaser.Math.Easing.Sine.InOut(u);
    return { x: sh.cx + Math.cos(a) * sh.r * 0.62, y: sh.cy + Math.sin(a) * sh.r * 0.62 };
  }

  /** adónde va el tiro con EFECTO del COMBO de un bot (lo usan releaseBotCombo y la curva de su pausa) */
  rivalSpinTarget(shot: ReturnType<BotBrain['planShot']>) {
    const minDepth = NET_X - (NET_X - COURT.left) * 0.6;
    const side = shot.ty >= LAT_C ? 1 : -1;
    return { x: Math.min(shot.tx, minDepth), y: LAT_C + side * SPIN_COMBO.side * (HALF_W - 30) };
  }
  /**
   * EFECTO del RIVAL: mientras "hace su figura" se dibuja la CURVA de su tiro desde la pelota hacia tu cancha (se abre
   * hacia un lado y se cierra al otro, como la pelota con efecto), con rayas que corren; al completarse, punta de flecha y el bote marcado
   */
  drawRivalSpin(pause: NonNullable<MatchScene['comboPause']>) {
    const g = pause.rivalG;
    const T = pause.spinAim;
    if (!g || !T) return;
    g.clear();
    const col = this.m.passiveFor(pause.actor)?.color ?? 0xb06bff;
    const now = this.m.time.now;
    const el = pause.total - pause.remaining;
    const INTRO = 300;
    const LOCK = 550;
    const drawU = clamp((el - INTRO) / RIVAL_COMBO_FIGURE_MS, 0, 1);
    if (drawU <= 0) return;
    const B = this.m.ball.s;
    const side = Math.sign(T.y - B.y) || 1;
    const bend = Math.min(HALF_W * 0.5, Math.abs(T.x - B.x) * 0.32); // se abre hacia el lado contrario y se cierra (applyComboSpin)
    const at = (u: number, ground = false) => {
      const x = Phaser.Math.Linear(B.x, T.x, u);
      const y = Phaser.Math.Linear(B.y, T.y, u) - side * bend * 4 * u * (1 - u);
      const z = ground ? 0 : Math.max(0, B.z * (1 - u) + 90 * 4 * u * (1 - u));
      return this.m.P(x, y, z);
    };
    const N = 48;
    const n = Math.max(2, Math.round(N * drawU));
    const air = Array.from({ length: n + 1 }, (_, i) => at((i / n) * drawU));
    const shadow = Array.from({ length: n + 1 }, (_, i) => at((i / n) * drawU, true));
    g.lineStyle(3, 0x000000, 0.25).strokePoints(shadow, false);
    g.lineStyle(9, col, 0.22).strokePoints(air, false);
    g.lineStyle(3.5, col, 0.85).strokePoints(air, false);
    // rayas blancas que corren por la curva (el efecto)
    const flow = (now / 90) % 2;
    for (let i = 0; i < n; i++) {
      if ((i + Math.floor(flow * 2)) % 4 > 1) continue;
      g.lineStyle(2, 0xffffff, 0.9).lineBetween(air[i].x, air[i].y, air[i + 1].x, air[i + 1].y);
    }
    // punta de la curva: chispa que gira mientras se dibuja
    const tip = air[air.length - 1];
    if (drawU < 1) {
      const a = now / 70;
      for (let k = 0; k < 3; k++) {
        const ang = a + (k * Math.PI * 2) / 3;
        g.lineStyle(2, 0xffffff, 0.8).lineBetween(tip.x, tip.y, tip.x + Math.cos(ang) * 9, tip.y + Math.sin(ang) * 9);
      }
      g.fillStyle(0xffffff, 1).fillCircle(tip.x, tip.y, 3.2);
      return;
    }
    // completa: flecha al final y el bote marcado (late; los últimos LOCK ms, en blanco)
    const prev = air[air.length - 4];
    const ang = Math.atan2(tip.y - prev.y, tip.x - prev.x);
    const hl = 16;
    g.fillStyle(col, 1).fillTriangle(
      tip.x + Math.cos(ang) * 6, tip.y + Math.sin(ang) * 6,
      tip.x + Math.cos(ang + 2.5) * hl, tip.y + Math.sin(ang + 2.5) * hl,
      tip.x + Math.cos(ang - 2.5) * hl, tip.y + Math.sin(ang - 2.5) * hl,
    );
    const locked = el >= pause.total - LOCK;
    const gp = this.m.P(T.x, T.y);
    const pulse = 1 + 0.15 * Math.sin(now / (locked ? 45 : 110));
    const c2 = locked ? 0xffffff : col;
    g.lineStyle(5, col, 0.3).strokeEllipse(gp.x, gp.y, 46 * pulse, 18 * pulse);
    g.lineStyle(2, c2, 0.95).strokeEllipse(gp.x, gp.y, 46 * pulse, 18 * pulse);
    g.fillStyle(c2, 0.9).fillCircle(gp.x, gp.y, 3);
  }
  /**
   * el bot con el COMBO de AGILIDAD listo y la pelota a distancia de estirada (no al alcance normal): se lanza a por ella
   * con su COMBO (pausa, oscurecido y estirada), igual que tú. Devuelve true si empezó
   */
  botAgilityDive(s: BallState): boolean {
    const bt = this.m.bot;
    if (this.m.net || this.m.doubles || this.m.comboPause || bt.stun > 0 || bt.vanished || bt.racket) return false;
    if (this.readyBotCombo(bt) !== 'agility') return false;
    if (!this.m.inReach(bt, s, LUNGE_RANGE * 1.6, LUNGE_MAX_Z, true)) return false;
    const side = s.y > bt.y ? 1 : -1;
    // (16-12-2026, usuario) no se lanza hasta la red: como mucho hasta RIVAL_AGILITY_NET_GAP de ella
    this.botDiveTo = { x0: bt.x, y0: bt.y, tx: Math.max(s.x - bt.dir * 12, NET_X + RIVAL_AGILITY_NET_GAP), ty: clamp(s.y - side * 26, Y_MIN, Y_MAX) };
    this.m.botDriver.botHit();
    if ((this.m.comboPause as MatchScene['comboPause'])?.actor !== bt) {
      this.botDiveTo = null;
      return false;
    }
    return true;
  }
  /**
   * el rival ACTIVA su COMBO (como tu doble toque) en cuanto lo tiene listo y la pelota va hacia él: suena y se pone el
   * brillo de ESTRELLA, que sigue hasta su golpe. Al golpear: oscurecido y su cinemática (startComboPause)
   */
  tickRivalComboCue() {
    this.m.rivalAgilityCtl.tick();
    const bt = this.m.bot;
    if (this.m.net || this.m.doubles || this.m.phase !== 'rally' || this.m.lastHitter === 'bot' || this.m.starGlows.has(bt)) return;
    if (this.m.duel) return; // en DUELO RED no se activa el COMBO (como el tuyo: comboCanTap)
    if (this.m.tut.comboLesson() && !this.rivalComboArmed) return;
    if (!this.readyBotCombo(bt)) return;
    const key = `${this.m.score.played}-${this.m.shotsThisPoint}`;
    if (this.m.rivalCueKey === key) return;
    this.m.rivalCueKey = key;
    // AGILIDAD: queda en la pose de carga con la estrella HASTA su golpe (la estrella se corta en releaseBotCombo)
    const agility = this.m.passiveFor(bt)?.id === 'agility';
    this.rivalComboCue(bt, agility ? RIVAL_AGILITY_STAR_MS : RIVAL_COMBO_STAR_MS);
    if (agility) this.m.rivalAgilityCtl.begin(bt);
  }

  /** El plan de la IA apunta al campo de abajo, también cuando se calcula para el aliado. */
  releaseBotCombo(actor: Actor, kind: ComboKind, shot: ReturnType<BotBrain['planShot']>, target?: PrecisionTarget): ReturnType<BotBrain['planShot']> {
    const state = this.m.botCombos.get(actor);
    if (state) this.m.botCombos.set(actor, consumeCombo(state));
    if (actor === this.m.bot) this._rivalComboArmed = false; // la prueba del COMBO rival ya salió
    this.m.stopStarGlow(actor);
    const effectiveness = COMBO.effectiveness(0);
    if (kind === 'resistance') {
      this.m.comboBotResistUntil.set(actor, this.m.time.now + COMBO.resistMs(effectiveness));
      return shot;
    }
    const minDepth = NET_X - (NET_X - COURT.left) * 0.6;
    const directShot = { ...shot, tx: Math.min(shot.tx, minDepth), kind: 'normal' as const, dropZero: false };
    if (kind === 'precision') {
      return { ...directShot, tx: target?.x ?? directShot.tx, ty: target?.y ?? shot.ty, kind: 'side', speed: SHOT_SPEED * COMBO.precisionSpeed, margin: COMBO.precisionMargin };
    }
    if (kind === 'strength') {
      const x = actor.dir > 0 ? actor.x : mirrorX(actor.x);
      const volley = this.m.bounces === 0 && x >= NET_ZONE_X;
      return { ...directShot, speed: SHOT_SPEED * (volley ? 1.25 : 1) * STRENGTH_COMBO.speedMult * (1 + 0.55 * effectiveness), margin: STRENGTH_COMBO.margin };
    }
    if (kind === 'spin') {
      const t = this.rivalSpinTarget(shot);
      return { ...directShot, tx: t.x, ty: t.y, speed: SHOT_SPEED * SPIN_COMBO.speed, margin: SPIN_COMBO.margin };
    }
    if (kind === 'agility') {
      // (17-12-2026, usuario) AGILIDAD: la pelota sale a UNA de sus 2 direcciones, cruzada a la línea lateral (izquierda o derecha, al
      // azar), como las 2 de tu figura (HitsCtl: comboAgilitySide, HALF_W - 30). Profundidad media de tu cancha.
      const side = Math.random() < 0.5 ? -1 : 1;
      return { ...directShot, tx: NET_X - (NET_X - COURT.left) * (0.6 + Math.random() * 0.12), ty: LAT_C + side * (HALF_W - 30), speed: SHOT_SPEED, margin: 38 };
    }
    return { ...directShot, speed: SHOT_SPEED, margin: 38 };
  }

  botComboContact(actor: Actor, kind: ComboKind, delay: number) {
    if (actor === this.m.bot) this.m.botComboSlowUntil = this.m.time.now + delay + BOT_COMBO_RECOVER_MS;
    if (kind === 'spin') this.m.ball.setComboSpin(true);
    if (kind === 'spin' && (actor === this.m.bot || this.m.rivalActors.includes(actor))) this.m.rivalSpinCamOut = true; // (usuario) se aleja para ver la curva
    if (kind === 'precision') this.m.ball.setComboPrecision(true);
    if (kind === 'strength') {
      this.m.ball.setComboStrength(true);
      const { x, y, z } = this.m.ball.s;
      this.m.time.delayedCall(delay, () => this.m.hitFxCtl.strengthHitFx(x, y, z, false));
      this.m.hitFxCtl.strengthFollow(actor, delay);
    }
    this.m.comboCtl.comboImpact(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z, delay, actor);
    this.m.comboCtl.comboNameText(actor, delay);
    this.m.ball.setComboTrail(this.m.passiveFor(actor)?.color ?? 0xffffff); // (usuario) rastro del color de su pasiva
  }
  netRemoteComboPause(actor: Actor, ms?: unknown) {
    const passive = this.m.passiveFor(actor);
    if (this.m.phase !== 'rally' || this.m.cineLock || !passive) return;
    if (this.m.remoteComboActor && this.m.remoteComboActor !== actor) this.clearRemoteComboPause();
    // El golpe remoto libera la espera. Si tarda o se pierde, el juego se reanuda solo.
    // si el aviso trae su duración real (ms) se usa esa (hasta 11 s); su golpe la libera antes. Sin ella (versión vieja), la de siempre
    const sent = Number(ms);
    const base = Number.isFinite(sent) && sent > 0 ? clamp(sent, 300, 11000) : passive.id === 'precision' ? COMBO.precisionPauseMs : passive.id === 'agility' ? COMBO.agilityPauseMs : COMBO.pauseMs;
    this.m.remoteComboUntil = this.m.time.now + base + 250; // PRECISIÓN: 2,5 s para elegir
    if ((passive.id === 'strength' || passive.id === 'precision') && actor.ch.holdComboCharge(passive.id)) this.m.remoteComboActor = actor;
    // rival online con AGILIDAD: el sonido eléctrico de su estirada, 0,2 s después de que activa su COMBO
    if (passive.id === 'agility') {
      this.m.time.delayedCall(COMBO_AGILITY_SFX_MIN_MS, () => this.m.sys.isActive() && sfx(this.m, 'dash-electirco-1'));
      // (16-12-2026, usuario) como el bot: su estirada del COMBO y queda congelado en el cuadro previo al golpe hasta que llega su golpe
      // (netApplyHit → rivalAgilityCtl.release); antes se veía corriendo toda la pausa
      const until = this.m.remoteComboUntil;
      actor.ch.facing = this.m.ball.s.y > actor.y ? 1 : -1;
      // (16-12-2026, usuario: "va a la pelota") en su teléfono se estira HASTA la pelota: aquí también se desliza hasta ella en la pausa
      this.m.rivalAgilityCtl.strike(actor, this.m.ball.s.y > actor.y, AGILITY_COMBO_HOLD_MS, actor === this.m.bot);
      this.m.time.delayedCall(AGILITY_COMBO_HOLD_MS, () => { if (this.m.remoteComboUntil === until) this.m.rivalAgilityCtl.hold(actor); });
    }
    // (usuario: "FLO y JUN de rival no usan combo-block") rival ONLINE con RESISTENCIA: su pose del COMBO durante su pausa (no la guardia)
    else if (passive.id === 'resistance' && !actor.racket && actor.ch.comboBlock(Math.max(1, this.m.remoteComboUntil - this.m.time.now))) actor.ch.setMoving(false, 0);
    else actor.ch.setReady(true);
    // los demás quedan quietos también en su animación mientras dura su pausa (como en startComboPause)
    this.resumeRemoteComboFrozen();
    this.m.remoteComboFrozen = this.m.everyone().filter((a) => a !== actor).flatMap((a) => spritesIn(a.ch)).filter((sp) => sp.anims?.isPlaying);
    for (const sp of this.m.remoteComboFrozen) sp.anims.pause();
    // (usuario: "de rival no se opaca la pantalla") como el del bot: oscurecido, el rival y la pelota encima, los efectos de su pasiva, sonido y
    // brillo. Sin zoom ni su figura (eso solo lo ve quien lo usa)
    this.clearRemoteComboFx();
    const view = this.m.cameras.main.worldView;
    const total = this.m.remoteComboUntil - this.m.time.now;
    this.remoteComboFx = {
      actor,
      total,
      dim: this.m.add.rectangle(view.centerX, view.centerY, view.width * 2 + 400, view.height * 2 + 400, 0x020817, 0.62).setDepth(5580),
      // (18-12-2026, usuario: "la pasiva PRECISIÓN del rival no se veía en el opaco") también PRECISIÓN: sus láseres y, abajo, su mira recorriendo TUS esquinas
      fx: passive.id === 'spin' || passive.id === 'agility' || passive.id === 'resistance' || passive.id === 'strength' || passive.id === 'precision' ? new ComboPauseFx(this.m, passive.id, actor.ch, passive.color) : undefined,
      ...(passive.id === 'precision' ? { aim: this.rivalOnlineAim(actor) } : {}),
    };
    this.m.ui.set('remoteCombo', { boosts: [[actor, 6000]], ballBoost: 6000 });
    this.rivalComboCue(actor);
  }
  tickRemoteComboFx(deltaMs: number) {
    const r = this.remoteComboFx;
    if (!r?.fx) return;
    const a = r.actor;
    const f = project(a.x, a.y);
    const head = this.m.headPos(a);
    const b = project(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z);
    const bg = project(this.m.ball.s.x, this.m.ball.s.y, 0);
    const p = 1 - Math.max(0, this.m.remoteComboUntil - this.m.time.now) / Math.max(1, r.total);
    r.fx.update(deltaMs / 1000, p, { footX: f.sx, footY: f.sy, bodyH: Math.max(60, f.sy - head.y), actorDepth: f.sy + 6000, ballX: b.sx, ballY: b.sy, ballDepth: bg.sy + 2 + 6000, ballK: b.s });
    // su mira (PRECISIÓN online): el mismo dibujo que la del bot, pero sin saber a qué esquina irá el golpe: recorre las 4 sin fijarse
    if (r.aim) this.drawRivalAim({ actor: a, total: r.total, remaining: Math.max(0, this.m.remoteComboUntil - this.m.time.now), aim: r.aim } as unknown as NonNullable<MatchScene['comboPause']>);
  }
  /** la mira del PRECISIÓN del rival ONLINE: tus 4 esquinas y un gráfico sobre el oscurecido (sin esquina elegida: no se conoce) */
  private rivalOnlineAim(actor: Actor): NonNullable<MatchScene['comboPause']>['aim'] {
    const targets = precisionTargets(actor.dir > 0 ? 1 : -1, COURT);
    const center = { x: (targets[0].x + targets[2].x) / 2, y: (targets[0].y + targets[1].y) / 2 };
    return { targets, center, selected: null, tapped: false, cursor: this.m.P(center.x, center.y), graphics: this.m.add.graphics().setDepth(5604) };
  }
  clearRemoteComboFx() {
    const r = this.remoteComboFx;
    if (!r) return;
    this.remoteComboFx = undefined;
    this.m.ui.release('remoteCombo');
    r.dim.destroy();
    r.fx?.destroy();
    r.aim?.graphics.destroy();
  }
  /** (usuario) al activar el rival (bot, compañero u online) su COMBO: su sonido y el brillo de estrella */
  rivalComboCue(actor: Actor, starMs: number = RIVAL_COMBO_STAR_MS) {
    if (this.m.cache.audio.exists('combo')) this.m.sound.play('combo', { volume: 0.7 });
    sfx(this.m, 'power-up', 0.45);
    this.m.starGlow(actor, starMs);
  }
  resumeRemoteComboFrozen() {
    for (const sp of this.m.remoteComboFrozen) if (sp.active && sp.anims?.isPaused) sp.anims.resume();
    this.m.remoteComboFrozen = [];
  }

  netComboHitFx(actor: Actor, hit: HitMsg, delay: number) {
    this.m.comboCtl.comboNameText(actor, delay);
    this.m.comboCtl.comboImpact(hit.ball.x, hit.ball.y, hit.ball.z, delay, actor);
    if (this.m.passiveFor(actor)?.id !== 'strength' || hit.shotKind === 'lob' || hit.shotKind === 'drop' || delay < 0) return;
    this.m.ball.setComboStrength(true);
    actor.ch.holdFollowThrough(STRENGTH_COMBO.holdFrame, STRENGTH_COMBO.holdMs);
    const { x, y, z } = hit.ball;
    this.m.time.delayedCall(delay, () => this.m.hitFxCtl.strengthHitFx(x, y, z, false));
  }

  clearRemoteComboPause() {
    this.clearRemoteComboFx();
    this.resumeRemoteComboFrozen();
    this.m.remoteComboActor?.ch.releaseComboCharge();
    this.m.remoteComboActor = undefined;
    this.m.remoteComboUntil = 0;
  }
  makeRivalComboButton() {
    const R = 30;
    const c = this.m.add.container(0, 0).setScrollFactor(0).setDepth(6100);
    const g = this.m.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0xb0333f).fillCircle(0, 5, R);
    g.fillStyle(0xff5d6c).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -13, 34, 12);
    const font = '"Lilita One", "Arial Black", sans-serif';
    const top = this.m.add.text(0, -7, 'COMBO', { fontFamily: font, fontSize: '13px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
    const name = this.m.add.text(0, 10, 'rival', { fontFamily: font, fontSize: '12px', color: '#ffe0e4', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
    c.add([g, top, name]);
    c.setSize(R * 2 + 16, R * 2 + 16).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toggleRivalComboPicker();
    });
    return c;
  }
  toggleRivalComboPicker() {
    if (this.m.rivalComboPicker) {
      this.m.rivalComboPicker.destroy();
      this.m.rivalComboPicker = undefined;
      return;
    }
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const font = '"Lilita One", "Arial Black", sans-serif';
    const p = this.m.add.container(0, 0).setScrollFactor(0).setDepth(6200);
    this.m.rivalComboPicker = p;
    const shade = this.m.add.rectangle(W / 2, H / 2, W, H, 0x050a1c, 0.72).setInteractive();
    shade.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toggleRivalComboPicker();
    });
    p.add(shade);
    const kinds: PassiveId[] = ['agility', 'precision', 'strength', 'spin', 'resistance'];
    const cw = Math.min(300, W - 80);
    const chh = 62;
    const gap = 12;
    const y0 = H / 2 - ((kinds.length - 1) * (chh + gap)) / 2 + 20;
    p.add(this.m.add.text(W / 2, y0 - chh / 2 - 44, 'COMBO DEL RIVAL', { fontFamily: font, fontSize: '28px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5));
    kinds.forEach((k, i) => {
      const def = Object.values(PASSIVES).find((d) => d.id === k);
      if (!def) return;
      const y = y0 + i * (chh + gap);
      const card = this.m.add.container(W / 2, y);
      const bg = this.m.add.graphics();
      bg.fillStyle(C.outline).fillRoundedRect(-cw / 2, -chh / 2 + 4, cw, chh, 14);
      bg.fillStyle(def.color, 0.9).fillRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      bg.fillStyle(0xffffff, 0.18).fillRoundedRect(-cw / 2 + 6, -chh / 2 + 5, cw - 12, chh * 0.32, 10);
      if (k === this.m.rivalComboTest) bg.lineStyle(4, 0xffffff, 1).strokeRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      const nm = this.m.add.text(0, 0, def.name, { fontFamily: font, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5);
      card.add([bg, nm]);
      card.setSize(cw, chh).setInteractive({ useHandCursor: true });
      card.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e?.stopPropagation?.();
        // PUNTO NUEVO: tú golpeas en automático y el rival responde con este COMBO (de nuevo desde el P1, mismo rival)
        if (this.m.skinSwapping) return;
        this.m.skinSwapping = true;
        tutFlags.rivalComboTest = k;
        tutFlags.skipToCombo = false;
        // el rival es un PERSONAJE con esa pasiva (no todos tienen los mismos sprites del COMBO); si puede, distinto al tuyo
        const mine = getProfile().skin;
        const withPassive = CATALOG.filter((c) => passiveOf(c.id)?.id === k);
        const rival = withPassive.find((c) => c.id !== mine) ?? withPassive[0];
        this.m.scene.restart({ ...this.m.initData, rivalSkin: rival?.id ?? this.m.initData?.rivalSkin });
      });
      p.add(card);
    });
  }
}
