/**
 * TEMA: COMBO del usuario: carga de la barra (comboCharge, comboReady y sus brillos), activación con doble toque (comboTap,
 * comboActivate), la pausa de 1 s del COMBO (startComboPause, tickComboPause, clearComboPause), el empuje tras el COMBO (armComboPush),
 * el sonido de AGILIDAD, el impacto y el nombre del COMBO (también los del rival) y comboReset. Movido tal cual desde MatchScene.ts.
 *       Además: la cinemática de AGILIDAD (startComboAgilityCine, comboAgilityContact, comboAgilityReach).
 *       (16-12-2026) La CINEMÁTICA de entrada de tu COMBO con figura (startComboIntro: banda con el nombre y qué hace, COMBO_INTRO_MS antes
 *       de las figuras), la ayuda mientras eliges (tickIntroHint) y la salida rápida de cámara al completar (beginQuickOut).
 * NO HACE: la figura del dedo y la mira de PRECISIÓN (ComboGesture.ts), la pantalla dividida (ComboSplit.ts), el COMBO del rival bot y
 * online (RemoteComboCtl.ts), el golpe del COMBO (playerHit / startComboAgilityCine siguen en la escena: rally).
 * ESTADO PROPIO (private): introObjs, introHint, quickOut, _comboArmed (se lee comboArmed; se arma en comboActivate y se gasta con disarmCombo), comboActivatedAt, comboWhiteToken, comboReadyBurstToken, comboReadyGlow, comboFullAt, comboAbsorbAt, comboNameAt.
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): comboBlockHeld, comboResponseSoundPending, comboResistUntil.
 * Siguen en la escena (los leen golpes, tutorial y red): comboPause, playerCombo, comboGesture*, comboResistUntil…
 * ESCRIBE COMPARTIDO: m.comboPause, m.playerCombo, el empuje (zoneCtl.armZonePush), la cámara de la pausa, el realce y la interfaz por el
 * árbitro (ui.set / release combo, comboGesture, comboHud).
 * LEE: m.player, m.bot, m.ball, m.phase, m.net, m.tut (ganchos del tutorial).
 * ETAPA del cuadro: pausaCombo (stageComboPause -> tickComboPause). CICLO: comboReset() al empezar el punto (resetPointCombo).
 * CASOS: usuario ✔ · rival bot ✔ (la pausa la arranca RemoteComboCtl.startBotCombo) · rival online ✔ (su pausa: RemoteComboCtl).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X } from '../../../config';
import { ComboPauseFx } from '../../../fx/comboPauseFx';
import { getProfile } from '../../../logic/Profile';
import { COMBO, chargeCombo, consumeCombo, newCombo, precisionTargets, type ComboHit, type ComboKind, type PrecisionTarget } from '../../../logic/Combo';
import { getPlayer } from '../../../domain/playerStore';
import { PASSIVES, passiveOf } from '../../../domain/characterPassives';
import { project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { comboImpactFx } from '../../../fx/ImpactFx';
import { missionCombo, missionDef, missionReward } from '../../../domain/matchMissions';
import { showMissionAlert } from '../../../fx/missionAlert';
import { vibrate } from '../../../fx/timingFx';
import { STAR_GLOW_MS } from '../../../fx/starPowerFx';
import { sfx } from '../../../fx/sfx';
import { COMBO_AGILITY_SFX_MIN_MS, COMBO_PUSH_MAX_MS, COMBO_PUSH_MIN_MS, LAT_C, clamp, COMBO_SPLIT, STRENGTH_COMBO, RIVAL_COMBO_SHOW_MS, RIVAL_PRECISION_ZOOM, RIVAL_SPIN_ZOOM, RIVAL_RESIST_ZOOM, COMBO_NAME_GAP_MS, SPIN_COMBO_ZOOM_K, PRECISION_CAM_DOWN, PRECISION_X_INSET, COMBO_ARMED_GLOW_MS, COMBO_INTRO_MS } from '../constants';
import { textStyle } from '../../../ui/theme';
import { type Actor } from '../types';
import { LUNGE_RECOVER, LUNGE_CONTACT_S } from '../../../config';
import { comboMasteryMultiplier } from '../../../logic/Combo';
import { masteryLevel } from '../../../domain/characterPassives';
import { P_X, AGILITY_COMBO_HOLD_MS, DEF_HOLD_MAX_Z } from '../constants';
import { Y_MIN, Y_MAX } from '../lane';

/** (16-12-2026, usuario) la cinemática de entrada de TU COMBO: qué hace cada pasiva (debajo de su nombre) */
const INTRO_SUB: Record<string, string> = {
  agility: 'SE LANZA A LA PELOTA',
  strength: 'GOLPE CON TODA SU FUERZA',
  precision: 'TIRO DIRECTO A LA ESQUINA',
  spin: 'GOLPE CON CURVA',
  resistance: 'ESCUDO QUE AGUANTA EL GOLPE',
};

export class ComboCtl {
  constructor(private readonly m: MatchScene) {}
  /** (16-12-2026) la cinemática de entrada de tu COMBO (banda, nombre y qué hace) y la ayuda que queda mientras eliges figura */
  private introObjs: Phaser.GameObjects.GameObject[] = [];
  private introHint?: Phaser.GameObjects.Text;
  /** figura completada: la cámara sale en `ms` (no en COMBO.gestureZoomTransitionMs) para que el golpe salga rápido */
  private quickOut: { pause: object; ms: number } | null = null;
  /** ComboGesture al completar la figura: la salida de la cámara (y de la pantalla dividida) dura `ms` */
  beginQuickOut(pause: object, ms: number) {
    this.quickOut = { pause, ms };
  }
  private _comboBlockHeld = false;
  /** el sprite combo-block ya está puesto desde la pausa de RESISTENCIA (el impacto no lo vuelve a empezar) */
  get comboBlockHeld() { return this._comboBlockHeld; }
  setComboBlockHeld(v: typeof this._comboBlockHeld) { this._comboBlockHeld = v; }
  private _comboResponseSoundPending = false;
  /** El siguiente contacto del Combo usa el mismo golpe sonoro de un saque perfecto. */
  get comboResponseSoundPending() { return this._comboResponseSoundPending; }
  setComboResponseSoundPending(v: typeof this._comboResponseSoundPending) { this._comboResponseSoundPending = v; }
  private _comboResistUntil = 0;
  get comboResistUntil() { return this._comboResistUntil; }
  setComboResistUntil(v: typeof this._comboResistUntil) { this._comboResistUntil = v; }
  private _comboArmed: ComboKind | null = null;
  /** tu COMBO armado: el efecto se consume al usarlo y se aplica en el siguiente contacto compatible */
  get comboArmed() { return this._comboArmed; }
  /** el COMBO armado se gastó (golpe, impacto o estirada): queda desarmado */
  disarmCombo() { this._comboArmed = null; }
  /** cuándo se activó tu COMBO (doble toque) */
  private comboActivatedAt = -Infinity;
  private comboWhiteToken = 0;
  /** Invalida la explosión de energía si el punto termina o el Combo se consume. */
  private comboReadyBurstToken = 0;
  /** Destello breve que recuerda que el Combo está listo, sin dejar al personaje blanco fijo. */
  private comboReadyGlow?: Phaser.Time.TimerEvent;
  /** Tiempos monotónicos locales para correlacionar carga, transferencia y uso del Combo. */
  private comboFullAt = 0;
  private comboAbsorbAt = 0;
  /** cuándo salió el nombre del COMBO de cada uno (para no repetirlo) */
  private comboNameAt = new Map<Actor, number>();
  /**
   * TU COMBO (cualquier pasiva) deja armado el arrastre para cuando el rival devuelva la pelota: figura completa = el DOBLE
   * del de la ZONA (COMBO_PUSH_MAX_MS) y el doble de distancia; incompleta, ese tiempo por lo alcanzado (comboGestureScore); muy poco, sin empuje.
   * Solo contra el bot (1v1 local), como el de la ZONA
   */
  comboPushMs() {
    const score = this.m.comboGesturePerfect ? 1 : Math.max(0, Math.min(1, this.m.comboGestureScore));
    const ms = Math.round(COMBO_PUSH_MAX_MS * score);
    return ms < COMBO_PUSH_MIN_MS ? 0 : ms;
  }
  armComboPush() {
    // en red lo aplica el otro teléfono (simula a su personaje): viaja en el golpe (HitMsg.comboPush)
    if (this.m.net || this.m.doubles) return;
    const ms = this.comboPushMs();
    if (!ms) return;
    const score = ms / COMBO_PUSH_MAX_MS;
    this.m.zoneCtl.armZonePush('bot', false, 1 + score, ms);
  }
  /**
   * AGILIDAD: al moverse en su COMBO (la estirada) suena 'dash-electirco-1', pero no antes de 0,2 s desde el doble toque
   * (COMBO_AGILITY_SFX_MIN_MS): si se mueve antes, espera lo que falte
   */
  agilityComboSfx() {
    const wait = Math.max(0, COMBO_AGILITY_SFX_MIN_MS - (this.m.time.now - this.comboActivatedAt));
    if (wait <= 0) sfx(this.m, 'dash-electirco-1');
    else this.m.time.delayedCall(wait, () => this.m.sys.isActive() && sfx(this.m, 'dash-electirco-1'));
  }

  /** Añade carga solo al contacto que realmente devolvió la pelota. */
  comboCharge(actor: Actor, hit: ComboHit) {
    if (!this.comboOn()) return; // tutorial antes del nivel 10: sin COMBO (ni el tuyo ni el del rival)
    if (this.m.phase === 'pointover' || this.m.phase === 'over' || this.m.phase === 'intro') return; // punto o partido terminado: el golpe ya no carga el COMBO
    const isPlayer = actor === this.m.player;
    // En el P1 del nivel 9 se enseña el COMBO del jugador; el rival no acumula ni puede activar el suyo.
    if (!isPlayer && this.m.tut.comboLesson()) return;
    const before = isPlayer ? this.m.playerCombo : this.m.botCombos.get(actor) ?? newCombo();
    // nivel 9, P1: solo esta vez, 3 golpes tuyos llenan la barra (y la celebración espera a la pausa)
    const g9c = isPlayer && this.m.tut.comboLesson();
    const next = g9c ? (before.used ? before : { ...before, energy: Math.min(COMBO.max, before.energy + Math.ceil(COMBO.max / 3)) }) : chargeCombo(before, hit);
    if (next.energy === before.energy) return;
    if (!isPlayer) {
      this.m.botCombos.set(actor, next);
      // su COMBO está listo: brillo de estrella 2,5 s (bot, aliado y rivales del 2v2)
      if (before.energy < COMBO.max && next.energy >= COMBO.max) this.m.starGlow(actor);
    } else {
      this.m.playerCombo = next;
      const completes = before.energy < COMBO.max && next.energy >= COMBO.max;
      if (completes) this.m.comboReadyPending = true;
      if (completes) sfx(this.m, 'equipar', 0.4); // (usuario: "cuando se llena la barra no suena nada") sonido leve de llenado
      if (completes) {
        this.comboFullAt = performance.now();
        this.comboAbsorbAt = 0;
        this.m.diag?.log('combo-full', { hit, energy: next.energy, ...this.comboDiagState() });
      }
      // nivel 9, P1: cada carga de la barra se nota (destello y chispas) y se llena más rápido (es cinemática)
      this.m.comboHud.setEnergy(next.energy, undefined, g9c);
      if (g9c && next.energy > before.energy && next.energy < COMBO.max) sfx(this.m, 'equipar', 0.18);
      if (completes && !g9c) {
        // El reloj de la escena puede quedar pausado durante un especial o un
        // super smash. No dependemos del onComplete del tween para habilitar el
        // COMBO: fijamos el 100 % y arrancamos la transferencia inmediatamente.
        // La animación de partículas queda como presentación y completeAbsorb()
        // la puede cerrar al tocar el botón.
        this.m.comboHud.completeEnergy();
        this.comboReady();
      }
    }
  }

  /** (combo-impact) golpe del COMBO (sprite): en el punto de contacto, tras delayMs */
  /** (usuario) `over`: quien golpea se ve SOBRE el sprite del impacto (va justo debajo de su profundidad) */
  comboImpact(x: number, y: number, z: number, delayMs = 0, over?: Actor) {
    this.m.time.delayedCall(Math.max(0, delayMs), () => {
      const p = project(x, y, z);
      comboImpactFx(this.m, p.sx, p.sy, p.s, over ? this.m.underActorDepth(over) : 11250);
    });
  }

  /** Al 100 %, la barra se incorpora al personaje; no se abre ningún panel ni se pausa el punto. */
  comboReady() {
    if (this.m.playerCombo.used) return;
    if (this.m.phase === 'over') return; // partido terminado: la barra ya no se incorpora al personaje
    if (this.m.comboHud.isAbsorbing) return;
    const passive = passiveOf(getPlayer().equipped.skin);
    if (!passive) return;
    // El ancla del Character son sus pies. El centro visual del cuerpo está a media
    // altura (72 px locales) y esta posición es la misma que usa `placeActor`.
    // `getBounds()` de un Container incluye hijos con offsets y desplazaba el final
    // hacia arriba/izquierda en algunas poses.
    const ch = this.m.player.ch;
    const cam = this.m.cameras.main;
    // La cámara del partido amplía alrededor de su centro, no desde (0, 0).
    // Sin esa compensación, con zoom los fragmentos terminaban arriba a la
    // izquierda del personaje.
    const target = {
      x: cam.x + (ch.x - cam.scrollX - cam.width / 2) * cam.zoom + cam.width / 2,
      y: cam.y + (ch.y - 72 * ch.scaleY - cam.scrollY - cam.height / 2) * cam.zoom + cam.height / 2,
    };
    this.comboAbsorbAt = performance.now();
    this.m.diag?.log('combo-absorb-start', { sinceFull: this.comboFullAt ? this.comboAbsorbAt - this.comboFullAt : undefined, ...this.comboDiagState() });
    this.m.comboHud.absorbTo(target.x, target.y, passive.color, (arrived) => {
      this.m.comboReadyPending = false;
      if (arrived) this.comboReadyBurst();
    });
  }
  /** Nombre de la pasiva sobre quien ejecuta el golpe del combo. */
  comboNameText(actor: Actor, delayMs = 0) {
    const passive = this.m.passiveFor(actor);
    if (!passive) return;
    // (usuario: "RESISTENCIA sale dos veces al completar la figura y golpear") una sola vez por COMBO: varios caminos del golpe lo pedían
    const now = this.m.time.now;
    if (now - (this.comboNameAt.get(actor) ?? -Infinity) < COMBO_NAME_GAP_MS) return;
    this.comboNameAt.set(actor, now);
    this.m.time.delayedCall(Math.max(0, delayMs), () => {
      const h = this.m.aboveHeadPos(actor);
      this.m.popText(h.x, h.y, `¡${passive.name}!`, passive.css, 44).setDepth(11300);
    });
  }

  comboActivate(kind: ComboKind, pointer?: Phaser.Input.Pointer) {
    const usedAt = performance.now();
    this.m.diag?.log('combo-use', {
      kind,
      sinceFull: this.comboFullAt ? usedAt - this.comboFullAt : undefined,
      sinceAbsorb: this.comboAbsorbAt ? usedAt - this.comboAbsorbAt : undefined,
      ...this.comboDiagState(),
    });
    // Si la energía todavía está viajando al personaje, la completamos ahora:
    // activar el combo tiene prioridad sobre la animación y no debe perderse el turno.
    this.m.comboHud.completeAbsorb();
    this.m.chargeCtl.stopCharge();
    this.m.timing.clear();
    this.stopComboReadyGlow();
    this.m.stopStarGlow(this.m.player);
    this.comboReadyBurstToken++;
    this.m.playerCombo = consumeCombo(this.m.playerCombo);
    this.m.comboHud.setEnergy(this.m.playerCombo.energy);
    this._comboArmed = kind;
    // Confirmación inmediata del doble toque: solo el pulso de activación (pulso.m4a).
    this.m.starGlow(this.m.player, kind === 'agility' && this.m.lastHitter === 'player' ? COMBO_ARMED_GLOW_MS : COMBO.gesturePauseMs); // AGILIDAD armada ANTES de que llegue la pelota: queda ACTIVADA (brillo de estrella) hasta usarla, como el ESPECIAL armado
    const passive = this.m.passiveFor(this.m.player);
    const pp = pointer ? { x: pointer.x, y: pointer.y } : (() => { const p = project(this.m.player.x, this.m.player.y); return { x: p.sx, y: p.sy - 48 }; })();
    this.comboActivatePulse(pp.x, pp.y, passive?.color ?? 0xffffff);
    // MISIÓN 'Combo x2': usar el COMBO de la pasiva 2 veces en el partido (mismas condiciones que las demás misiones)
    if (this.m.guide !== 'first' && !this.m.tutMissions && !this.m.ev) {
      for (const id of missionCombo(this.m.missions)) this.m.time.delayedCall(350, () => this.m.sys.isActive() && this.m.phase !== 'over' && showMissionAlert(this.m, missionDef(id).title, missionReward(missionDef(id), this.m.doubles)));
    }
    this.m.comboAgilityDive = kind === 'agility';
    this.comboActivatedAt = this.m.time.now; // para el sonido de la estirada de AGILIDAD
    this.m.ev?.mark('combo'); // EVENTOS
    this._comboResponseSoundPending = true;
    this.clearComboWhite();
    // (16-12-2026, usuario) EFECTO: al activarlo solo el aura de estrella y sigue moviéndose normal; su sprite (combo-passive) sale recién
    // al golpear, con la pausa del COMBO (startComboPause → holdComboCharge). Antes pasaba a ese sprite ya con el doble toque
  }

  /** Dos pulsos en el punto del doble toque: el primero confirma y el segundo anuncia el combo sobre el oscurecido. */
  comboActivatePulse(x: number, y: number, color: number) {
    // por encima del oscurecido y de la mano del
    // tutorial (6066), con destello blanco, dos aros, chispas, vibración y una sacudida corta de la cámara
    const D = 6066;
    const flash = this.m.add.circle(x, y, 26, 0xffffff, 0.85).setScrollFactor(0).setDepth(D + 1);
    this.m.tweens.add({ targets: flash, scale: 2.2, alpha: 0, duration: 240, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    const ring = this.m.add.circle(x, y, 16).setStrokeStyle(8, color, 1).setScrollFactor(0).setDepth(D);
    this.m.tweens.add({ targets: ring, scale: 5, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const sp = this.m.add.circle(x, y, 5, i % 2 ? 0xffffff : color, 1).setScrollFactor(0).setDepth(D);
      this.m.tweens.add({ targets: sp, x: x + Math.cos(a) * 95, y: y + Math.sin(a) * 95, scale: 0.3, alpha: 0, duration: 420, ease: 'Quad.easeOut', onComplete: () => sp.destroy() });
    }
    vibrate(35);
    this.m.cameras.main.shake(110, 0.004);
    this.m.time.delayedCall(105, () => {
      if (!this.m.sys.isActive()) return;
      sfx(this.m, 'pulso', 1);
      vibrate(55);
      const pulse = this.m.add.circle(x, y, 14, color, 0.25).setScrollFactor(0).setDepth(D).setBlendMode(Phaser.BlendModes.ADD);
      pulse.setStrokeStyle(6, 0xffffff, 1);
      this.m.tweens.add({ targets: pulse, scale: 6, alpha: 0, duration: 680, ease: 'Cubic.easeOut', onComplete: () => pulse.destroy() });
    });
  }

  /** el COMBO existe fuera del tutorial y, en el tutorial, desde el nivel 10 */
  comboOn() {
    return !this.m.tutorial || getPlayer().level >= 10 || this.m.tut.comboTaughtNow(); // nivel 9: se enseña en el P1
  }

  /** Instantánea ligera para correlacionar eventos del Combo con red y fluidez. */
  comboDiagState() {
    const now = performance.now();
    const flu = this.m.flu;
    const elapsed = flu.at ? Math.max(1, now - (flu.at - 1000)) : 0;
    return {
      phase: this.m.phase,
      rtt: this.m.netRtt,
      fps: elapsed ? flu.frames * 1000 / elapsed : undefined,
      frameMax: flu.maxF,
      stateAge: this.m.netDiag.diagStateAt ? now - this.m.netDiag.diagStateAt : undefined,
      interp: this.m.netInterp.size,
      connected: this.m.net?.transport.connected ?? false,
      reconnecting: this.m.net?.reconnecting ?? false,
    };
  }

  /**
   * ¿se puede usar YA el COMBO? Barra llena, sin usar en este punto, en el peloteo y
   * con la pelota del rival (lastHitter bot), AUNQUE aún no haya pasado la red: así queda armado y se ejecuta al tener la pelota a tiro
   * (la AGILIDAD llega antes, etc.). Antes pedía la pelota ya en tu lado.
   */
  comboCanTap(): boolean {
    return this.comboBlock() === null;
  }
  /** (18-12-2026) por qué el COMBO no se puede usar ahora (null = sí se puede): comboCanTap y el LOG 'combo-blocked' */
  private comboBlock(): string | null {
    if (!this.comboOn()) return 'off';
    if (this.m.tut.comboTapBlocked()) return 'tutorial';
    if (this.m.playerCombo.energy < COMBO.max) return 'energy';
    if (this.m.playerCombo.used) return 'used';
    if (this.m.paused) return 'paused';
    if (this.m.phase !== 'rally') return `phase-${this.m.phase}`;
    // AGILIDAD: el doble toque también arma el COMBO con la pelota ya tuya en vuelo hacia el rival (lastHitter player): queda activo y se ejecuta cuando el rival la devuelva y esté a tu alcance; las demás pasivas, solo con la pelota del rival
    const agilityEarly = getProfile().passive.id === 'agility' && this.m.lastHitter === 'player' && !this.m.serving;
    if (this.m.lastHitter !== 'bot' && !agilityEarly) return 'my-ball';
    if (this.m.cineLock) return 'cine';
    if (this.m.comboPause) return 'combo-pause';
    if (this.m.duel) return 'duel';
    if (this.m.remateCine) return 'remate';
    if (this.m.serveBlocked(this.m.player)) return 'serve';
    if (!this.m.chargeCtl.canCharge()) return 'no-charge';
    if (this.m.player.ch.pickingUp) return 'picking-racket';
    if (this.m.player.stun > 0) return 'stunned';
    return getProfile().passive.id ? null : 'no-passive';
  }
  private comboMissAt = -1e9;
  /**
   * (18-12-2026, usuario: "registrar en el log si no salió el COMBO al presionar") toque con la barra llena pero sin poder usar el COMBO:
   * al LOG 'combo-blocked' con el motivo (como mucho uno cada 1,5 s). Devuelve 0 (hitTap reinicia su doble toque).
   */
  comboTapMiss(): number {
    const why = this.comboBlock();
    const now = performance.now();
    if (why && why !== 'off' && why !== 'energy' && why !== 'used' && why !== 'tutorial' && now - this.comboMissAt > 1500) {
      this.comboMissAt = now;
      this.m.diag?.log('combo-blocked', { why, phase: this.m.phase, lastHitter: this.m.lastHitter ?? '-' });
    }
    return 0;
  }

  comboTap(pointer?: Phaser.Input.Pointer): boolean {
    if (!this.comboCanTap()) return false;
    const kind = getProfile().passive.id;
    if (!kind) return false;
    this.comboActivate(kind, pointer); // (para la carga del 1.er toque: comboActivate la corta)
    return true;
  }

  comboReset() {
    this.clearComboPause();
    if (this.comboArmed === 'spin') this.m.player.ch.releaseComboCharge(); // EFECTO armado esperando en el cuadro 4: suelta la pose
    this.m.remoteComboCtl.clearRemoteComboPause();
    this.m.playerCombo = newCombo();
    this.m.botCombos.clear();
    this._comboArmed = null;
    this.m.comboStrengthSide = 0;
    this.m.comboAgilitySide = 0;
    this.m.comboGestureAim = null;
    this._comboResponseSoundPending = false;
    this.m.comboAgilityDive = false;
    this._comboResistUntil = 0;
    this._comboBlockHeld = false;
    this.m.comboBotResistUntil.clear();
    this.m.comboReadyPending = false;
    this.comboFullAt = 0;
    this.comboAbsorbAt = 0;
    this.comboReadyBurstToken++;
    this.stopComboReadyGlow();
    this.clearComboWhite();
    // las barras vuelven a 0: fuera el
    // brillo de ESTRELLA de todos (bot, compañero, rival online y tú)
    for (const a of [...this.m.starGlows.keys()]) this.m.stopStarGlow(a);
    this.m.rivalCueKey = '';
    this.m.comboHud?.completeAbsorb(false);
    this.m.ui.resync('comboHud');
    this.m.ui.set('comboHud', { comboHud: true }); // la etapa 'comboHud' lo vuelve a pedir en el cuadro siguiente
    this.m.comboHud?.setEnergy(0);
  }

  startComboPause(actor: Actor, fire: (target?: PrecisionTarget) => void, precision = false, ready = true) {
    if (this.m.phase !== 'rally' || this.m.cineLock) return null;
    const view = this.m.cameras.main.worldView;
    const dim = this.m.add.rectangle(view.centerX, view.centerY, view.width * 2 + 400, view.height * 2 + 400, 0x020817, 0.62).setDepth(5580);
    const resistMine = actor === this.m.player && this.comboArmed === 'resistance';
    const passive = this.m.passiveFor(actor)?.id;
    const agilityDive = !precision && passive === 'agility';
    const total = actor === this.m.player && this.comboArmed ? (this.m.tut.comboLesson() ? 10000 : COMBO.gesturePauseMs) + COMBO_INTRO_MS : precision ? (actor === this.m.player ? COMBO.precisionPauseMs : RIVAL_COMBO_SHOW_MS) : resistMine ? COMBO.resistPauseMs : agilityDive ? (actor === this.m.player ? COMBO.agilityPauseMs : RIVAL_COMBO_SHOW_MS) : (passive === 'spin' || passive === 'resistance') && actor !== this.m.player ? RIVAL_COMBO_SHOW_MS : COMBO.pauseMs;
    const pause: NonNullable<MatchScene['comboPause']> = { actor, remaining: total, total, dim, fire };
    this.m.comboPause = pause;
    if (actor === this.m.player) this.m.comboGesturePerfect = false;
    if (actor === this.m.player && this.comboArmed) {
      // ESPECIAL y DEFENSIVO se van SUAVE con la pantalla dividida (apocHideUi en startComboSplit), no de golpe aquí
      // sin joystick; tú y la pelota sobre el oscurecido (lo suelta clearComboPause)
      this.m.ui.set('combo', { joystick: false, playerBoost: 6000, ballBoost: 6000 });
    }
    // (usuario: "de rival no se siente que usa su COMBO") el que lo usa (bot o compañero), la pelota y sus efectos van SOBRE el oscurecido, y
    // suena y brilla al activarlo. Sin zoom (la cámara solo se acerca con TU COMBO)
    if (actor !== this.m.player) {
      // el rival está DETRÁS de la red: la red también sube, justo encima de él (si no, se le veía sobre la red)
      const behindNet = actor.x > NET_X;
      this.m.ui.set('combo', { boosts: behindNet ? [[actor, 6000], [this.m.netView, 6000.5]] : [[actor, 6000]], ballBoost: 6000 });
      // si ya activó su COMBO antes (brillo de estrella puesto al venir la pelota), aquí solo se oscurece
      if (!this.m.starGlows.has(actor)) this.m.remoteComboCtl.rivalComboCue(actor);
    }
    this.m.view.setAmbientPaused(true); // (usuario: "en APUNTA Y DESLIZA los sprites del ambiente no se frenaron")
    this.m.diag?.log('combo-pause-start', { ms: total, precision, ...this.comboDiagState() });
    // RESISTENCIA: bloqueo (combo-block) durante toda la pausa y un poco después (no la guardia)
    this._comboBlockHeld = resistMine && !actor.racket && actor.ch.comboBlock(total + COMBO.resistBlockHoldMs);
    if (this.comboBlockHeld) actor.ch.setMoving(false, 0);
    // RESISTENCIA del RIVAL: también su bloqueo (combo-block) toda la pausa, como el tuyo; la cámara se acerca a él y un
    // "dedo" invisible recorre su escudo encendiendo los hexágonos (como tu figura); al cerrar la vuelta, el escudo late
    const rivalResist = actor !== this.m.player && passive === 'resistance';
    const rivalBlock = rivalResist && !actor.racket && actor.ch.comboBlock(total); // solo la pausa: al salir, golpea
    if (rivalBlock) actor.ch.setMoving(false, 0);
    if (rivalResist && !this.m.doubles) {
      const cam = this.m.cameras.main;
      const f = this.m.P(actor.x, actor.y);
      const head = this.m.headPos(actor);
      const toZoom = cam.zoom * RIVAL_RESIST_ZOOM;
      const cx = f.x, cy = (f.y + head.y) / 2;
      pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: cx - cam.width / 2, toY: cy - cam.height / 2 };
    }
    if (resistMine) {
      this.m.smashImpact.resistAuraFx(actor); // el ESCUDO sale con la pausa del COMBO
      // (usuario: "la pelota del rival no nos llega") ya no se devuelve al borde del escudo: queda donde llegó, junto al personaje, y sale de ahí
    }
    pause.zoomPlayer = resistMine ? 1 : 0;
    // EFECTO del jugador: un acercamiento PEQUEÑO mientras carga (menos que FUERZA)
    if (passive === 'spin' && actor === this.m.player) pause.zoomPlayer = SPIN_COMBO_ZOOM_K;
    // en la pausa del COMBO los demás quedan quietos de verdad: también su
    // animación (corría en el sitio). Vale para el COMBO tuyo, el del bot y el del rival online (los dos usan esta pausa)
    pause.frozen = this.m.everyone().filter((a) => a !== actor).flatMap((a) => spritesIn(a.ch)).filter((sp) => sp.anims?.isPlaying);
    for (const sp of pause.frozen) sp.anims.pause();
    // efectos visuales de la pausa según la pasiva de quien usa el COMBO (tú, el bot o el rival online)
    // + FUERZA: aura y chispas; + PRECISIÓN: láseres y visor (solo con tu figura)
    if (passive === 'spin' || passive === 'agility' || passive === 'resistance' || passive === 'strength' || passive === 'precision') {
      pause.fx = new ComboPauseFx(this.m, passive, actor.ch, Object.values(PASSIVES).find((d) => d.id === passive)?.color ?? 0xffffff);
    }
    // EFECTO del RIVAL: la curva de su tiro se dibuja hacia tu cancha (drawRivalSpin) y la cámara se acerca un poco
    const spinAim = this.m.rivalSpinAim;
    this.m.rivalSpinAim = null;
    if (passive === 'spin' && actor !== this.m.player && spinAim) {
      // (usuario: "cuando golpea no debe anunciar para dónde irá la pelota") ya no se dibuja su curva (rivalG): solo un ZOOM PEQUEÑO a él;
      // al golpear la cámara se aleja para ver la trayectoria (rivalSpinCamOut)
      pause.spinAim = spinAim;
      if (!this.m.doubles) {
        const cam = this.m.cameras.main;
        const head = this.m.headPos(actor);
        const feet = this.m.P(actor.x, actor.y);
        const pts = [feet, head, { x: feet.x - 140, y: feet.y }, { x: feet.x + 140, y: head.y - 60 }];
        const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
        const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
        const toZoom = clamp(Math.min(cam.width / (maxX - minX + 160), cam.height / (maxY - minY + 220)), cam.zoom, cam.zoom * RIVAL_SPIN_ZOOM);
        pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 };
      }
    }
    if (passive === 'spin') {
      // (usuario) EFECTO: el sonido de CARGANDO mientras dura la figura; al golpear (fin de la pausa) se corta
      const charge = this.m.cache.audio.exists('cargando') ? this.m.sound.add('cargando', { volume: 0.6 }) : null;
      charge?.play();
      pause.cleanup = () => {
        charge?.stop();
        charge?.destroy();
      };
    }
    if (passive === 'strength') {
      const fxEnd = this.m.hitFxCtl.strengthChargeFx(actor, total);
      // el sonido es de esta pausa: se corta al terminar (al golpear)
      const charge = this.m.cache.audio.exists('cargando') ? this.m.sound.add('cargando', { volume: 0.6 }) : null;
      charge?.play();
      pause.cleanup = () => {
        fxEnd();
        charge?.stop();
        charge?.destroy();
      };
      this.m.hitFxCtl.strengthBallAhead(actor);
      // se acerca un poco (menos que RESISTENCIA). Antes la línea de RESISTENCIA lo pisaba con 0 (no se acercaba)
      if (actor === this.m.player) pause.zoomPlayer = STRENGTH_COMBO.zoomK;
    }
    if (ready && !this.comboBlockHeld && !rivalBlock) {
      const held = precision ? actor.ch.holdComboCharge('precision')
        : passive === 'strength' || passive === 'spin' ? actor.ch.holdComboCharge(passive) : false;
      if (!held) actor.ch.setReady(true);
    }
    if (precision) {
      const targets = precisionTargets(actor.dir > 0 ? 1 : -1, COURT);
      const center = { x: (targets[0].x + targets[2].x) / 2, y: (targets[0].y + targets[1].y) / 2 };
      let selected: number | null = null;
      if (actor !== this.m.player) {
        const defender = actor.dir > 0 ? this.m.bot : this.m.player;
        const distance = ({ x, y }: PrecisionTarget) => Phaser.Math.Distance.Squared(x, y, defender.x, defender.y);
        selected = targets.reduce((best, target, i) => distance(target) > distance(targets[best]) ? i : best, defender.y > LAT_C ? 0 : 1);
      }
      // la mira y los cuadros los ve SOLO el que usa el COMBO: si lo usa un bot (rival o compañero) no se dibujan;
      // se sigue viendo la pausa y el oscurecido mientras decide
      // TU COMBO de PRECISIÓN con figura: la mira sale primero sobre la PELOTA (al completar la figura viaja al objetivo)
      const startOnBall = actor === this.m.player && !!this.comboArmed;
      const cursor = startOnBall ? this.m.P(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z) : this.m.P(center.x, center.y);
      pause.aim = { targets, center, selected, tapped: false, cursor, graphics: this.m.add.graphics().setDepth(5604).setVisible(actor === this.m.player) };
      if (actor === this.m.player) {
        // encuadra los 4 cuadros (con margen) en la pantalla
        const cam = this.m.cameras.main;
        const pts = targets.map((t) => this.m.P(t.x, t.y));
        const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
        const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
        const toZoom = clamp(Math.min(cam.width / (maxX - minX + 220), cam.height / (maxY - minY + 260)), cam.zoom, cam.zoom * COMBO.precisionZoomMax);
        pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 };
      }
      if (actor === this.m.player) this.m.comboGestureCtl.drawPrecisionAim(pause.aim, pause.remaining, pause.total);
      // PRECISIÓN del RIVAL: la cámara se acerca un poco encuadrando al rival y tu cancha; la mira la dibuja drawRivalAim
      if (actor !== this.m.player && !this.m.doubles) {
        const cam = this.m.cameras.main;
        // (17-12-2026, usuario: "no puede quedar la cancha fuera, hay que ver las zonas donde apunta") encuadra al rival Y tus 4 zonas, con menos zoom
        const pts = [...targets.map((t) => this.m.P(t.x, t.y)), this.m.P(actor.x, actor.y), this.m.headPos(actor)];
        const minX = Math.min(...pts.map((q) => q.x)), maxX = Math.max(...pts.map((q) => q.x));
        const minY = Math.min(...pts.map((q) => q.y)), maxY = Math.max(...pts.map((q) => q.y));
        const toZoom = clamp(Math.min(cam.width / (maxX - minX + 200), cam.height / (maxY - minY + 240)), cam.zoom, cam.zoom * RIVAL_PRECISION_ZOOM);
        pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 };
      }
    }
    if (actor === this.m.player && this.comboArmed) {
      this.m.comboGestureCtl.createComboGesture(pause, this.comboArmed);
      // (16-12-2026, usuario: "su cinemática al principio antes de que aparezcan las figuras") las figuras salen tras la entrada
      if (pause.gesture) pause.gesture.createdAt += COMBO_INTRO_MS;
      // mientras deslizas la figura: sin marcador y sin el botón de cambiar personaje (pruebas del nivel 9)
      // el marcador se va SUAVE con la pantalla dividida (apocHideUi)
      // sin la franja de los controles: con el zoom de la pausa la
      // cancha ocupa toda la pantalla y se ve oscurecida pareja hasta abajo (la franja, aun oscurecida, se veía como un recuadro)
      this.m.ui.set('comboGesture', { tests: false, backdrop: false });
      this.m.tickGuideUiDim(false);
      if (pause.aim) this.m.comboGestureCtl.drawPrecisionAim(pause.aim, pause.remaining, pause.total, true); // solo la mira, sobre la pelota
      // El zoom es local: solo se aplica a la cámara de quien ejecuta el combo, nunca se transmite al rival.
      const cam = this.m.cameras.main;
      const pts = pause.gesture?.targets.map((t) => this.m.P(t.x, t.y)) ?? [];
      const minX = pts.length ? Math.min(...pts.map((q) => q.x)) : cam.width * 0.65;
      const maxX = pts.length ? Math.max(...pts.map((q) => q.x)) : cam.width * 0.95;
      const minY = pts.length ? Math.min(...pts.map((q) => q.y)) : cam.height * 0.2;
      const maxY = pts.length ? Math.max(...pts.map((q) => q.y)) : cam.height * 0.8;
      // nivel 9, P1: un poco menos de zoom (se ve más el lado del rival, donde están las figuras)
      // PRECISIÓN más cerca: sus 4 cuadrados se chocaban (con más zoom quedan más separados en pantalla)
      // en el tutorial PRECISIÓN encuadra los 4 cuadros con menos margen (antes 220 / 260:
      // el margen, no el tope, era lo que frenaba el zoom) y tope 2,4
      const tightPrecision = this.m.tut.comboLesson() && this.comboArmed === 'precision';
      // (usuario) PRECISIÓN: un poco menos de zoom (tope 2,1 y algo más de margen; antes 2,4 / 90 / 130)
      const zoomMax = this.m.tut.comboLesson() ? (tightPrecision ? 2.1 : 1.3) : 1.7;
      const padX = tightPrecision ? 130 : 220;
      const padY = tightPrecision ? 170 : 260;
      const toZoom = clamp(Math.min(cam.width / (maxX - minX + padX), cam.height / (maxY - minY + padY)), cam.zoom, cam.zoom * zoomMax);
      // (usuario) PRECISIÓN: la vista más abajo (un 15 % menos del ambiente de arriba y un 15 % más de abajo)
      const lower = this.comboArmed === 'precision' ? (cam.height * PRECISION_CAM_DOWN) / toZoom : 0;
      pause.cam = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, toZoom, toX: (minX + maxX) / 2 - cam.width / 2, toY: (minY + maxY) / 2 - cam.height / 2 + lower };
      // y la pantalla se DIVIDE: figuras arriba, tu personaje de cerca abajo (solo tu COMBO; el del rival, como siempre)
      // RESISTENCIA: sin dividir, solo el acercamiento al que se
      // defiende (pause.cam sobre el aro del escudo); la interfaz igual se va y vuelve SUAVE
      // AGILIDAD tampoco divide la pantalla
      if (pause.gesture?.kind === 'resistance' || pause.gesture?.kind === 'agility') {
        this.m.apocHideUi(true, COMBO_SPLIT.uiFadeMs);
        pause.uiHidden = true;
      } else if (pause.gesture) this.m.comboSplitCtl.startComboSplit(pause);
    }
    if (actor === this.m.player && pause.gesture) this.startComboIntro(pause);
    const tag = this.m.net2Ctl.net2Tag(actor);
    // la pausa real (3 s con el gesto) viaja con el aviso: antes el rival la suponía de 0,75 s (AGILIDAD) y la pelota seguía rodando en su pantalla mientras aquí estaba congelada
    if (tag) this.m.net?.sendAction('combo-pause', { ...tag, ms: Math.round(total) });
    this.m.ball.render(0);
    return pause;
  }

  clearComboPause(releaseCharge = true) {
    const pause = this.m.comboPause;
    this.m.comboPause = null;
    if (pause) this.m.diag?.log('combo-pause-end', { elapsed: pause.total - pause.remaining, ...this.comboDiagState() });
    pause?.cleanup?.();
    pause?.rivalG?.destroy();
    if (releaseCharge) {
      this._comboBlockHeld = false; // pausa cortada (fin de punto…): sin golpe que bloquear
      if (pause?.zoomPlayer) this.m.smashImpact.resistShieldClear();
    }
    if (pause?.split) this.m.comboSplitCtl.endComboSplit(pause); // sin el panel de abajo ni la línea
    if (pause?.uiHidden) this.m.apocHideUi(false, COMBO_SPLIT.uiFadeMs); // RESISTENCIA sin dividir: vuelve la interfaz
    if (pause?.cam) this.m.cameras.main.setZoom(pause.cam.zoom).setScroll(pause.cam.x, pause.cam.y); // la cámara vuelve a como estaba
    // el realce de la pausa (tuya o del rival) se suelta: queda el que sigan pidiendo otros (oscurecido del tutorial, TIEMPO LENTO…);
    // antes se guardaba y se devolvía, ahora sale solo de la regla del máximo
    // también el joystick: vuelve si nadie más lo oculta (la guía del nivel 9, el duelo…); DEFENSIVO y ESPECIAL no los ocultaba
    this.m.ui.release('combo');
    if (pause) this.m.view.setAmbientPaused(false); // (las pausas del tutorial lo vuelven a parar en su cuadro si siguen)
    pause?.dim.destroy();
    pause?.fx?.destroy();
    pause?.aim?.graphics.destroy();
    pause?.gesture?.graphics.destroy();
    pause?.gesture?.hand?.destroy();
    for (const hd of pause?.gesture?.tapHands ?? []) hd.destroy();
    if (pause?.gesture) {
      // vuelven el botón de cambiar personaje y la franja
      this.m.ui.release('comboGesture');
      this.m.tickGuideUiDim(!!this.m.guideDim?.visible);
    }
    this.m.comboGestureCtl.hideComboGestureTutorial();
    this.clearComboIntro();
    if (this.quickOut?.pause === pause) this.quickOut = null;
    for (const sp of pause?.frozen ?? []) if (sp.active && sp.anims?.isPaused) sp.anims.resume();
    if (releaseCharge) pause?.actor.ch.releaseComboCharge();
  }

  tickComboPause(deltaMs: number) {
    const pause = this.m.comboPause;
    if (!pause) return;
    if (this.m.phase !== 'rally') {
      this.clearComboPause();
      return;
    }
    const aim = pause.aim;
    // el candado del joystick se refresca en el bucle normal, que no corre
    // durante esta pausa: quedaba bloqueado por el guion. En TU pausa de PRECISIÓN / EFECTO el joystick se libera (al seguir, el bucle lo
    // vuelve a poner como corresponda)
    if (pause.actor === this.m.player && (aim || this.comboArmed === 'spin')) this.m.joy.setLocked(false);
    // EFECTO: el lado se elige con el joystick (o A / D) mientras dura la pausa; se queda con el último
    // (16-12-2026) con figura, el lado lo pone la figura (antes el joystick apretado lo cambiaba después de elegirla)
    if (!aim && !pause.gesture && pause.actor === this.m.player && this.comboArmed === 'spin') {
      const dx = this.m.hitsCtl.manualInputVector().x;
      if (Math.abs(dx) > 0.3) this.m.comboSpinSide = dx < 0 ? -1 : 1;
    }
    if (aim && pause.actor === this.m.player) {
      const d = this.m.hitsCtl.manualInputVector();
      const horizontal = Math.abs(d.x) > 0.3;
      const vertical = Math.abs(d.y) > 0.35;
      if (!horizontal && !vertical) aim.tapped = false;
      else if (!aim.tapped) {
        const current = aim.selected ?? 2;
        const col = horizontal ? (d.x > 0 ? 1 : 0) : current % 2;
        const row = vertical ? (d.y > 0 ? 2 : 0) : current - current % 2;
        aim.selected = row + col;
      }
      if (aim.selected !== null && !pause.gesture) aim.releaseAtRemaining ??= Math.max(0, pause.remaining - COMBO.precisionReleaseMs);
    }
    const gesture = pause.gesture;
    // (usuario) PRECISIÓN: siempre el cuadro de la mira (la X está en la esquina, sobre la línea); las demás, la figura elegida
    // (usuario: "el golpe debe ir preciso al círculo del medio de la X") con una X elegida, a su centro (en la esquina, apenas dentro)
    const xc = gesture?.kind === 'precision' && gesture.selected !== null ? gesture.targets[gesture.selected] : null;
    const target = xc
      ? { x: xc.x - Math.sign(xc.x - NET_X) * PRECISION_X_INSET, y: clamp(xc.y, COURT.top + PRECISION_X_INSET, COURT.bottom - PRECISION_X_INSET) }
      : aim ? (aim.selected === null ? aim.center : aim.targets[aim.selected])
        : gesture?.completed && gesture.selected !== null ? gesture.targets[gesture.selected] : undefined;
    pause.remaining = Math.max(0, pause.remaining - deltaMs);
    const remaining = pause.remaining - (aim?.releaseAtRemaining ?? 0);
    // figura completada: la salida de la cámara se comprime al tiempo que queda (el golpe sale rápido, sin saltos de zoom)
    const qo = this.quickOut?.pause === pause ? this.quickOut : null;
    const camLeft = qo ? remaining * (COMBO.gestureZoomTransitionMs / Math.max(1, qo.ms)) : remaining;
    pause.onProgress?.(1 - pause.remaining / pause.total);
    if (pause.zoomPlayer) {
      // se acerca en 0,3 s y se queda; al seguir el juego, la cámara normal lo suelta sola (slowCam baja en ~0,45 s)
      this.m.slowCtl.slowCam = Math.min(pause.zoomPlayer, (pause.total - pause.remaining) / 300); // zoomPlayer: hasta dónde (1 = RESISTENCIA)
      this.m.slowCtl.slowCamX = 0;
      this.m.slowCtl.slowmoCamera();
    }
    if (pause.split) this.m.comboSplitCtl.tickComboSplit(pause, camLeft);
    else if (pause.cam) {
      // entra en 0,3 s y vuelve en los últimos 0,3 s (suave)
      const c = pause.cam;
      const transitionMs = COMBO.gestureZoomTransitionMs;
      const raw = Math.min(1, (pause.total - pause.remaining) / transitionMs, Math.max(0, camLeft) / transitionMs);
      const k = raw * raw * (3 - 2 * raw);
      this.m.cameras.main.setZoom(c.zoom + (c.toZoom - c.zoom) * k).setScroll(c.x + (c.toX - c.x) * k, c.y + (c.toY - c.y) * k);
    }
    // lo que empiece a animarse durante la pausa (p. ej. el guion que lo
    // vuelve a poner a correr) también se congela: los demás quedan quietos en su cuadro hasta el final de la pausa
    for (const a of this.m.everyone()) {
      if (a === pause.actor) continue;
      for (const sp of spritesIn(a.ch)) {
        if (!sp.anims?.isPlaying) continue;
        sp.anims.pause();
        (pause.frozen ??= []).push(sp);
      }
    }
    if (gesture) this.m.comboGestureCtl.drawComboGesture(gesture);
    this.tickIntroHint(gesture, deltaMs);
    // tu personaje y la pelota siguen sobre el oscurecido toda la pausa: su pedido 'combo' dura hasta clearComboPause y
    // nadie más puede bajarlo (realce = el más alto)
    this.m.view.renderActorPose(pause.actor);
    this.m.ball.render(0);
    // efectos de la pasiva (EFECTO, AGILIDAD, RESISTENCIA)
    if (pause.fx) {
      const a = pause.actor;
      const f = project(a.x, a.y);
      const head = this.m.headPos(a);
      const b = project(this.m.ball.s.x, this.m.ball.s.y, this.m.ball.s.z);
      const bg = project(this.m.ball.s.x, this.m.ball.s.y, 0);
      pause.fx.update(deltaMs / 1000, 1 - pause.remaining / pause.total, {
        footX: f.sx, footY: f.sy, bodyH: Math.max(60, f.sy - head.y), actorDepth: f.sy + 6000, // sobre los oscurecidos (como el personaje realzado)
        ballX: b.sx, ballY: b.sy, ballDepth: bg.sy + 2 + 6000, ballK: b.s,
        // PRECISIÓN: las X de TU figura (láseres); RESISTENCIA: el dedo mientras deslizas (hexágonos del escudo)
        // al empezar una figura, el láser solo a ESA (las demás figuras se apagan)
        targets: gesture && gesture.kind === 'precision' && !gesture.completed && gesture.failedAt === undefined ? this.m.comboGestureCtl.gestureFigs(gesture).filter((_, i) => gesture.selected === null || i === gesture.selected).map((f) => ({ x: f.cx, y: f.cy })) : undefined,
        finger: gesture?.drawing ? gesture.points[gesture.points.length - 1] ?? null : this.m.remoteComboCtl.rivalShieldFinger(pause),
      });
    }
    if (remaining > 0) {
      if (aim && target) {
        // TU PRECISIÓN con figura: la mira sigue a la pelota hasta completar la figura y luego viaja SUAVE al objetivo
        const mine = pause.actor === this.m.player && !!gesture;
        // (usuario: "la mira debe seguir apuntando hasta que termine de decidir") mientras haces la X, la mira va APUNTANDO de una esquina a otra
        // (sin elegir: recorre las dos X; con una elegida: tiembla sobre ella) y al decidir viaja a la elegida
        if (mine && !gesture.completed && gesture.resultAt === undefined) aim.cursor.lerp(this.m.comboGestureCtl.precisionScan(gesture), 1 - Math.exp(-deltaMs / 90));
        else aim.cursor.lerp(this.m.P(target.x, target.y), 1 - Math.exp(-deltaMs / (mine ? 110 : 24)));
        if (pause.actor === this.m.player) {
          // (usuario: al terminar la X siguen saliendo los 4 cuadros) con figura queda solo la X y la mira
          if (!gesture) this.m.comboGestureCtl.drawPrecisionAim(aim, remaining, aim.selected === null ? pause.total : COMBO.precisionReleaseMs);
          else this.m.comboGestureCtl.drawPrecisionAim(aim, remaining, gesture.completed ? COMBO.precisionReleaseMs : pause.total, true);
        }
      }
      if (aim && pause.actor !== this.m.player) this.m.remoteComboCtl.drawRivalAim(pause); // la mira del rival recorre tus esquinas
      if (pause.rivalG) this.m.remoteComboCtl.drawRivalSpin(pause); // la curva del EFECTO del rival
      return;
    }
    // (16-12-2026, usuario) figura elegida y sin terminar al acabarse el tiempo: cuenta como fallada, así el golpe va a SU lado (más flojo)
    this.m.comboGestureCtl.settleUnresolved(gesture);
    this.clearComboPause(false);
    this.m.comboGesturePerfect = gesture?.completed ?? true;
    // (usuario: "con lo que se alcanzó hacer bien sale la potencia y el efecto") 0..1: los círculos de la figura elegida que borraste (garabato = 0)
    this.m.comboGestureScore = this.m.comboGestureCtl.gestureScore(gesture);
    this.m.comboNoFigure = !!gesture && gesture.selected === null;
    pause.fire(target);
    pause.actor.ch.releaseComboCharge();
  }

  /**
   * (16-12-2026, usuario: "que tenga su cinemática al principio antes de que aparezcan las figuras; que sea precisa y muestre lo que debe
   * hacer") TU COMBO con figura: una banda cruza la pantalla con el NOMBRE de la pasiva y QUÉ HACE (COMBO_INTRO_MS, mientras la cámara llega
   * y tu personaje toma su pose); se va justo cuando salen las figuras. Después queda una ayuda corta (qué hacer) hasta que eliges figura.
   */
  private startComboIntro(pause: NonNullable<MatchScene['comboPause']>) {
    this.clearComboIntro();
    const kind = pause.gesture?.kind;
    const passive = this.m.passiveFor(this.m.player);
    if (!kind || !passive) return;
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const cy = pause.split ? H * COMBO_SPLIT.topFrac * 0.5 : H * 0.34;
    const D = 6085;
    const bandH = 150;
    const add = <T extends Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d: number) => {
      o.setScrollFactor(0).setDepth(D + d);
      this.introObjs.push(o);
      return o;
    };
    const band = add(this.m.add.rectangle(W / 2, cy, W, bandH, 0x050a1c, 0.8), 0).setScale(1, 0);
    const lines = [cy - bandH / 2, cy + bandH / 2].map((y) => add(this.m.add.rectangle(W / 2, y, W, 5, passive.color, 1), 0.1).setScale(0, 1));
    const sweep = add(this.m.add.rectangle(-W * 0.25, cy, W * 0.3, bandH, 0xffffff, 0.2), 0.2).setBlendMode(Phaser.BlendModes.ADD);
    const title = add(this.m.add.text(W / 2, cy - 20, `¡${passive.name}!`, { ...textStyle(72, passive.css), stroke: '#050a1c', strokeThickness: 10 }), 0.3).setOrigin(0.5).setAlpha(0).setScale(1.7);
    const sub = add(this.m.add.text(W / 2, cy + 44, INTRO_SUB[kind] ?? 'COMBO', { ...textStyle(30, '#ffffff'), stroke: '#050a1c', strokeThickness: 6 }), 0.3).setOrigin(0.5).setAlpha(0);
    this.m.tweens.add({ targets: band, scaleY: 1, duration: 150, ease: 'Cubic.easeOut' });
    this.m.tweens.add({ targets: lines, scaleX: 1, duration: 240, ease: 'Cubic.easeOut' });
    this.m.tweens.add({ targets: sweep, x: W * 1.25, duration: 520, delay: 110, ease: 'Quad.easeInOut' });
    this.m.tweens.add({ targets: title, alpha: 1, scale: 1, duration: 260, delay: 60, ease: 'Back.easeOut' });
    this.m.tweens.add({ targets: sub, alpha: 1, duration: 200, delay: 220 });
    sfx(this.m, 'power-up', 0.35);
    // se va justo cuando empiezan a salir las figuras
    const objs = [...this.introObjs];
    this.m.time.delayedCall(COMBO_INTRO_MS - 190, () => {
      const alive = objs.filter((o) => o.active);
      if (!alive.length) return;
      this.m.tweens.add({ targets: alive, alpha: 0, duration: 190, ease: 'Quad.easeIn' });
      this.m.tweens.add({ targets: band.active ? band : [], scaleY: 0, duration: 190, ease: 'Quad.easeIn' });
    });
    // la ayuda (fuera del tutorial: el nivel 9 trae su propio "¡APUNTA Y DESLIZA!")
    if (!this.m.tut.comboLesson()) {
      const hint = kind === 'resistance' ? 'RECORRE EL ESCUDO CON EL DEDO' : 'DESLIZA UNA FIGURA\nEL GOLPE VA A ESE LADO';
      const hy = COMBO_SPLIT.titleY(H); // arriba: abajo (sin dividir) tapaba a tu personaje en la estirada
      this.introHint = this.m.add.text(W / 2, hy, hint, { ...textStyle(30, '#ffffff'), align: 'center', stroke: '#050a1c', strokeThickness: 7 }).setOrigin(0.5).setScrollFactor(0).setDepth(D).setAlpha(0);
    }
  }
  /** la ayuda aparece con las figuras y se va al elegir una (o al completar / fallar) */
  private tickIntroHint(gesture: NonNullable<MatchScene['comboPause']>['gesture'], deltaMs: number) {
    const h = this.introHint;
    if (!h?.active) return;
    const show = !!gesture && this.m.time.now >= gesture.createdAt && gesture.selected === null && !gesture.completed && gesture.failedAt === undefined;
    const a = Phaser.Math.Clamp(h.alpha + (show ? 1 : -1) * (deltaMs / 180), 0, 1);
    h.setAlpha(a);
    if (show) h.setScale(1 + 0.04 * Math.sin(this.m.time.now / 160));
  }
  private clearComboIntro() {
    for (const o of this.introObjs) {
      this.m.tweens.killTweensOf(o);
      o.destroy();
    }
    this.introObjs = [];
    this.introHint?.destroy();
    this.introHint = undefined;
  }

  comboWhitePulse() {
    const token = ++this.comboWhiteToken;
    for (const sp of spritesIn(this.m.player.ch)) sp.setTintFill(0xffffff);
    this.m.time.delayedCall(120, () => {
      if (token === this.comboWhiteToken) this.clearComboWhite();
    });
  }

  /** Explosión de llegada de la energía: 1,5 s de destellos blancos y chispas, sin aro de suelo. */
  comboReadyBurst() {
    const burstToken = ++this.comboReadyBurstToken;
    this.stopComboReadyGlow();
    if (this.m.cache.audio.exists('combo')) this.m.sound.play('combo', { volume: 0.82 });
    // Confirmación corta y reconocible de "Combo listo", además de la llegada
    // de la energía que ya usa combo.mp3.
    sfx(this.m, 'power-up', 0.55);

    const flash = () => {
      if (burstToken !== this.comboReadyBurstToken || this.m.playerCombo.used) return;
      const whiteToken = ++this.comboWhiteToken;
      for (const sp of spritesIn(this.m.player.ch)) sp.setTintFill(0xffffff);

      const p = project(this.m.player.x, this.m.player.y);
      const depth = this.m.player.ch.depth + 12;
      for (let i = 0; i < 26; i++) {
        const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const r = Phaser.Math.FloatBetween(6, 34);
        const spark = this.m.add.circle(p.sx + Phaser.Math.FloatBetween(-13, 13), p.sy - Phaser.Math.FloatBetween(26, 72), Phaser.Math.FloatBetween(1.5, 3.7), 0xffffff, 1)
          .setDepth(depth)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.m.tweens.add({
          targets: spark,
          x: spark.x + Math.cos(a) * r,
          y: spark.y + Math.sin(a) * r,
          alpha: 0,
          scale: Phaser.Math.FloatBetween(0.25, 0.65),
          duration: Phaser.Math.Between(240, 420),
          ease: 'Quad.easeOut',
          onComplete: () => spark.destroy(),
        });
      }
      this.m.time.delayedCall(145, () => {
        if (burstToken === this.comboReadyBurstToken && whiteToken === this.comboWhiteToken) this.clearComboWhite();
      });
    };

    // al llegarle la energía: un destello blanco y el BRILLO DE ESTRELLA (Mario Kart) 2,5 s; luego el pulso de siempre
    flash();
    this.m.starGlow(this.m.player);
    // el rival online (y el compañero del 2v2) también ve tu brillo
    const starTag = this.m.net2Ctl.net2Tag(this.m.player);
    if (starTag) this.m.net?.sendAction('combo-ready', starTag);
    this.m.time.delayedCall(STAR_GLOW_MS, () => {
      if (burstToken !== this.comboReadyBurstToken || this.m.playerCombo.used) return;
      this.clearComboWhite();
      this.startComboReadyGlow();
    });
  }

  clearComboWhite() {
    this.comboWhiteToken++;
    for (const sp of spritesIn(this.m.player.ch)) sp.clearTint();
  }

  /** Pulso blanco mientras el combo sigue disponible. */
  startComboReadyGlow() {
    this.stopComboReadyGlow();
    this.comboReadyGlow = this.m.time.addEvent({
      delay: 1500, loop: true, callback: () => {
        if (this.m.playerCombo.energy < COMBO.max || this.m.playerCombo.used) {
          this.stopComboReadyGlow();
          return;
        }
        this.comboWhitePulse();
      }
    });
  }

  stopComboReadyGlow() {
    this.comboReadyGlow?.remove(false);
    this.comboReadyGlow = undefined;
  }

  /**
   * Combo de AGILIDAD: congela el punto un segundo para que se vea la estirada completa hasta la pelota.
   * El personaje usa el mismo clip de estirada, con el alcance largo del defensivo/Combo, y al final sale
   * una devolución común (lungeShot limpia el poder visual de la pelota).
   */
  startComboAgilityCine(c: { t: number; x: number; y: number; z: number }) {
    const pl = this.m.player;
    this.m.stopStarGlow(pl); // ya se usa: fuera el brillo de AGILIDAD armada
    const side = c.y > pl.y ? 1 : -1;
    const tx = clamp(c.x - pl.dir * 12, P_X[0], P_X[1]);
    const ty = clamp(c.y - side * 26, Y_MIN, Y_MAX);
    const pause = this.m.comboCtl.startComboPause(pl, () => {
      pl.ch.releaseComboAgility();
      Object.assign(this.m.ball.s, { x: c.x, y: c.y, z: c.z });
      this.m.ball.setImpactTrail(0.45, 0xffffff);
      // (usuario) el personaje se ve SOBRE los sprites del impacto del COMBO
      this.m.hitFxCtl.smashHitImpact(c.x, c.y, c.z, this.m.underActorDepth(pl) - 0.1);
      this.m.comboCtl.comboImpact(c.x, c.y, c.z, 0, pl); // el sprite del golpe del COMBO también en la estirada de AGILIDAD
      this.m.cameras.main.shake(110, 0.004);
      pl.stun = LUNGE_RECOVER;
      this.m.hitsCtl.lungeShot(true);
      this.m.comboCtl.disarmCombo();
      this.m.hitFxCtl.dustFx(tx, ty);
    }, false, false);
    if (!pause) return;
    this.m.comboCtl.agilityComboSfx(); // se mueve: sonido eléctrico
    this.m.comboAgilityDive = false;
    pl.ch.facing = side;
    if (!pl.ch.comboAgility(side > 0, 500 / COMBO.agilityPauseMs)) {
      if (pl.ch.lunge(side)) pl.ch.lungeSync(COMBO.agilityPauseMs / 1000);
      else pl.ch.swing();
    }
    // La estirada fluye hasta el frame 6; queda ahí hasta completar el gesto y luego sigue por 7–8.
    this.m.time.delayedCall(AGILITY_COMBO_HOLD_MS, () => { if (this.m.comboPause === pause) pl.ch.holdComboAgility(); });
    this.m.chargeCtl.stopCharge();
    const x0 = pl.x;
    const y0 = pl.y;
    const t0 = this.m.time.now;
    // (usuario: avanzaba mucho con los cuadros 1 y 2) con su secuencia propia (NXO) el avance va PAREJO con los cuadros: 1-2 al principio, 3-4 a
    // mitad de camino, 5-6 al final; llega justo en el cuadro sostenido. Sin ella, como antes (rápido al principio, 0,7 s)
    const reachMs = pl.ch.comboAgilityReachMs();
    let centered = false;
    pause.onProgress = () => {
      // por TIEMPO, no por la fracción de la pausa: al completar la figura la pausa se acorta
      const u = Math.min(1, (this.m.time.now - t0) / (reachMs ?? 700));
      const k = reachMs ? u : Phaser.Math.Easing.Cubic.Out(u);
      pl.x = Phaser.Math.Linear(x0, tx, k);
      pl.y = Phaser.Math.Linear(y0, ty, k);
      // (usuario: la pelota salía en los pies) al llegar, la pelota se pone en el CENTRO del dibujo
      if (u >= 1 && !centered && reachMs) {
        centered = true;
        this.m.view.renderActorPose(pl);
        this.m.hitsCtl.ballToSpriteCenter(pl, c);
      }
    };
    Object.assign(this.m.ball.s, { x: c.x, y: c.y, z: c.z });
    this.m.ball.render(0);
    this.m.hitFxCtl.dustFx(pl.x, pl.y);
  }

  /**
   * el COMBO de AGILIDAD llega adonde llega el DEFENSIVO: el mismo punto de contacto (dashPlan: toda tu mitad, mejor tras el bote que en
   * la red) y sale cuando la pelota está a LUNGE_CONTACT_S de él. Antes salía apenas la pelota entraba en su alcance, casi pegada a la red.
   */
  comboAgilityContact(): { t: number; x: number; y: number; z: number } | null {
    const pl = this.m.player;
    if (pl.vanished || pl.stun > 0) return null;
    // (16-12-2026, usuario) como el DEFENSIVO: la pelota del rival que ya pasó la red y llegó a su zona (defDeep) se queda QUIETA donde está
    // (a la vista, sin saltar a un punto previsto) y el personaje va a ella y espera el golpe. Alta (sobre DEF_HOLD_MAX_Z): donde caerá (dashPlan)
    const s = this.m.ball.s;
    if (this.m.lastHitter === 'bot' && s.vx < 0 && s.z <= DEF_HOLD_MAX_Z && this.m.userDef.defDeep()) {
      const now = this.m.userDef.defContactNow(0);
      if (now) return now;
    }
    const plan = this.m.userDef.dashPlan(0);
    return plan && plan.t <= LUNGE_CONTACT_S + 1e-6 ? plan : null;
  }
  comboAgilityReach() {
    return 1 + 0.75 * comboMasteryMultiplier(masteryLevel(getProfile().masteryPoints));
  }
}
