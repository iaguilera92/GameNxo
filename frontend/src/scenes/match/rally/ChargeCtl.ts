/**
 * TEMA: el tiro cargado y los botones de habilidad: cargar y soltar (toggleCharge, stopCharge, updateCharge, chargeFullBurst,
 * renderCharge, canCharge, chargeDropOk), el aro de tiempo (timingOn, updateTimingRing) y cuándo se encienden los botones de
 * DEFENSIVO / ESPECIAL (liveAbilityTick, syncAbilityLock, lockAbilities, unlocked). Movido tal cual desde MatchScene.ts.
 *       Además: los efectos de carga del rival (rivalChargeFx).
 * NO HACE: el golpe (HitsCtl.ts), activar los poderes (escena y powers/), la carga del rival (rivalChargeFx en la escena).
 * ESTADO PROPIO (private): chargeAt, liveLock, liveLockAt, tutPowerOk, ringGold, chargeSpriteOn.
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): rivalChargeT.
 * ESCRIBE COMPARTIDO: m.charge, m.chargeFull, m.charging, los botones por el árbitro, el sonido de carga.
 * LEE: m.player, m.ball, m.phase, m.tut.
 * ETAPA del cuadro: 'jugador' (updateCharge, updateTimingRing, liveAbilityTick). CICLO: stopCharge al terminar el punto.
 * CASOS: usuario ✔ · rival bot — · rival online —.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { SERVE, MAX_LEVEL } from '../../../config';
import { stepBall } from '../../../objects/Ball';
import { CHARGE_FULL_BURST } from '../../../domain/chargeFx';
import { CHARGE_FOREHAND_DX, isSpriteCharge } from '../../../fx/chargeFx';
import { AbilityButton } from '../../../ui/AbilityButton';
import { getPlayer } from '../../../domain/playerStore';
import { VIEW, project } from '../../../view/projection';
import { type UnlockKey, isUnlocked } from '../../../domain/unlocks';
import { isDevMode } from '../../../domain/devMode';
import { TIMING } from '../../../logic/PerfectTiming';
import { getSettings } from '../../../logic/Settings';
import { MOTION } from '../../../logic/PlayerMotion';
import { clamp, CHARGE_PLAY_LEVEL } from '../constants';
import { RIVAL_CHARGE_VOL } from '../constants';

export class ChargeCtl {
  constructor(private readonly m: MatchScene) {}
  private _rivalChargeT = 0;
  get rivalChargeT() { return this._rivalChargeT; }
  setRivalChargeT(v: typeof this._rivalChargeT) { this._rivalChargeT = v; }
  private chargeAt = 0;
  /**
   * bloqueo EN VIVO de los botones: con el punto terminado (o sin poder llegar a la pelota que viene) el ESPECIAL y el
   * DEFENSIVO se ven apagados y no se pueden apretar (antes se gastaban o salía "¡Muy tarde!"). Se calcula cada 100 ms (liveAbilityTick).
   */
  private liveLock = { dash: false, spec: false };
  /** Último aviso local de por qué no se pudo lanzar el DEFENSIVO. */
  private tutPowerOk = false;
  private liveLockAt = 0;
  private ringGold = false;
  /** CARGANDO GOLPE elegido (sprites) ya a la vista: el primer ~1 s se ve la carga CLÁSICA y luego cambia a la elegida */
  private chargeSpriteOn = false;

  /**
   * Botones DEFENSIVO / ESPECIAL apagados mientras dura el saque y su resto (serveLock) o si aún no se desbloquean por
   * nivel. Solo cambia algo cuando el estado cambia. Durante el saque propio los botones ni se ven (setServeUi).
   */
  /** ver liveLock: punto terminado o pelota inalcanzable → DEFENSIVO / ESPECIAL apagados */
  liveAbilityTick() {
    const now = this.m.time.now;
    if (now - this.liveLockAt < 100) return;
    this.liveLockAt = now;
    let dash = false;
    let spec = false;
    // los partidos guiados del tutorial llevan sus propios bloqueos (pausas con la pelota quieta): no se tocan
    if (!this.m.guide && !this.m.tut.scriptedPoint()) {
      const dead = this.m.phase === 'pointover' || this.m.phase === 'over';
      // la pelota viene a tu campo y ya no hay punto de golpeo posible (ni con el DEFENSIVO): el punto está perdido
      const lost = this.m.phase === 'rally' && this.m.lastHitter === 'bot' && !this.m.serving && !this.m.userDef.dashPlan(0.05);
      // el DEFENSIVO solo sirve si hay dónde llegar (sin pelota que venga hacia ti tampoco)
      dash = dead || (this.m.phase === 'rally' && !this.m.serving && !this.m.userDef.dashPlan(0.05));
      // el botón se enciende recién cuando el DEFENSIVO se puede
      // usar de verdad: la pelota del rival ya pasó la red y llegó a la zona de activación (la misma regla de activateDash; antes se encendía con la
      // previsión, con la pelota aún en su campo)
      if (!dash && this.m.phase === 'rally' && this.m.lastHitter === 'bot' && !this.m.serving && !this.m.userDef.defDeep()) dash = true;
      spec = dead || lost;
    }
    // nivel 9: el ESPECIAL se enciende al salir ¡RIVAL SIN RAQUETA! (antes nadie volvía a revisar el bloqueo)
    const powerReady = this.m.tut.powerPressReady();
    if (dash !== this.liveLock.dash || spec !== this.liveLock.spec || powerReady !== this.tutPowerOk) {
      this.liveLock = { dash, spec };
      this.tutPowerOk = powerReady;
      this.syncAbilityLock();
    }
  }

  syncAbilityLock() {
    if (this.m.serveFlow.serveUiOn()) return;
    // sin raqueta tampoco hay habilidades; ni durante el DUELO RED (hasta que sale el globo)
    // ni ATURDIDO: los botones se apagan mientras dura el aturdimiento y vuelven al terminar
    // en los puntos guiados (globo, cortita, remate...) tampoco: se ven en gris
    // nivel 5, P3: el ESPECIAL se enciende recién al terminar el reloj
    // el bloqueo de la guía (puntos guiados, niveles 4-7 y 9) en this.tut.abilityLock(), en el mismo lugar (al final)
    // nivel 6: P2 solo la ULTI tras el reloj; P3 nada · nivel 7: solo el DEFENSIVO de su pausa · nivel 9, P1: todo bloqueado
    const lock = this.m.serveLock || !!this.m.player.racket || !!this.m.duel || this.m.player.stun > 0 || this.m.tut.abilityLock();
    // nivel 4, P1: el ESPECIAL se ve ENCENDIDO al pedirlo (aunque sea el resto del saque); DEFENSIVO apagado en los 3 guiados
    // niveles 4, 5, 6 y 9: el botón que pide la guía se ve ENCENDIDO aunque otro bloqueo lo apague (this.tut.powerButtonForced())
    const want = (btn: AbilityButton, key: UnlockKey, extraLock = false, force = false) => {
      const on = force || (!lock && !extraLock && this.unlocked(key));
      if (btn.enabled !== on) btn.setEnabled(on);
    };
    want(this.m.dashBtn, 'defensive', this.liveLock.dash || this.m.tut.defensiveButtonLocked()); // nivel 5 guiado: DEFENSIVO apagado (ESPECIAL y SMASH)
    // en modo ULTI el botón del ESPECIAL usa el desbloqueo de la ULTI; y sin ULTI contra ULTI: si el rival lanzó la suya
    // primero, la tuya queda apagada hasta que el que recibe su golpe recupere la raqueta
    want(this.m.smashBtn, this.m.smashBtn.inferno ? 'ulti' : 'special', this.liveLock.spec || (this.m.smashBtn.inferno && this.m.ultiCtl.ultiBlocked('player')) || this.m.tut.specialButtonLocked(), this.m.tut.powerButtonForced());
  }

  unlocked(key: UnlockKey) {
    // partido en red antes del nivel 20 = con AMIGOS (el JUGAR del tutorial es contra el bot): todas las habilidades
    if (this.m.net && !isDevMode() && getPlayer().level < MAX_LEVEL) return true;
    // CARGANDO GOLPE en el partido desde el nivel 4 (se enseña en su partido guiado); los 3 puntos guiados lo
    // controlan aparte (g4ChargeOk). El DROP SHOT 0 (carga + joystick abajo) recién desde el nivel 5 (chargeDropOk)
    if (key === 'charge' && getPlayer().level >= CHARGE_PLAY_LEVEL && !this.m.tut.chargeLessonNow()) return true;
    return isUnlocked(key, getPlayer().level);
  }

  /** DROP SHOT 0 del jugador (carga + abajo): en el tutorial se enseña en el nivel 5 */
  chargeDropOk() {
    return !this.m.tutorial || getPlayer().level >= CHARGE_PLAY_LEVEL + 1;
  }

  // ---------------------------------------------------------------- tiro cargado
  canCharge() {
    if (this.m.player.vanished || this.m.player.racket || this.m.remateFall) return false;
    if (this.m.phase === 'rally') return true;
    // mientras saca el rival también se puede preparar el resto
    return (this.m.phase === 'serve' || this.m.phase === 'toss') && this.m.server === 'bot';
  }

  /** 1er toque: empieza a cargar (quieto). 2º toque: cancela y vuelve a moverse. */
  toggleCharge(eventMs?: number) {
    if (this.m.tut.tapBlocked()) return; // niveles 8 y 9: el toque no hace nada
    // DUELO EN LA RED: durante el cara a cara el toque es el del duelo; en el resto del duelo no se hace nada
    if (this.m.duel) {
      if (!this.m.paused) this.m.duelCtl.duelTap();
      return;
    }
    // niveles 4, 6 y 7 y puntos guiados: this.tut.chargeBlocked() (abajo). nivel 7: cargar solo en la pausa de
    // la ESTIRADA // nivel 6, P2 y P3: sin CARGAR golpe (solo el botón de la ULTI; el toque del SMASH sí pasa). (B2) el del nivel 5 también va ahí
    // nivel 2, P3 GLOBO: mientras se explica o se espera el joystick, los toques no hacen nada
    if (this.m.tut.chargeBlocked()) return; // (y nivel 3: CORTITA y REMATE)
    // REMATE en curso: el toque es el golpe
    if (this.m.remateCine && !this.m.paused && this.m.tut.remateClockRunning()) return; // nivel 5: primero el reloj
    if (this.m.remateCine && !this.m.paused) {
      this.m.remateCtl.remateHit();
      return;
    }
    if (this.m.paused || this.m.cineLock) return;
    // DASH sprint en curso: no se carga (frenaría en seco), pero el gesto cuenta para Perfect Timing
    if (this.m.userDef.dashRun) {
      if (this.m.phase === 'rally') this.m.timing.registerTap(this.tapClock(eventMs));
      return;
    }
    if (this.m.charging) {
      this.stopCharge();
      this.m.timing.clear(); // cancelar la carga no cuenta como golpe
      return;
    }
    if (!this.canCharge()) return;
    // Perfect Timing: el toque que empieza la carga es el "swing" del jugador
    if (this.m.phase === 'rally') this.m.timing.registerTap(this.tapClock(eventMs));
    // CARGANDO GOLPE bloqueado por nivel (domain/unlocks.ts): el toque cuenta para el timing, pero no carga
    if (!this.unlocked('charge') && !this.m.tut.chargeAllowed()) return;
    this.m.chargeFullAt = null;
    this.m.charging = true;
    this.m.charge = 0;
    this.m.chargeSnd?.destroy();
    this.m.chargeSnd = null;
    if (this.m.cache.audio.exists('cargando')) {
      this.m.chargeSnd = this.m.sound.add('cargando', { volume: 0.7 });
      this.m.chargeSnd.play();
    }
    this.m.chargeFull = false;
    this.ringGold = false;
    this.m.player.ch.setCharging(true);
    // primero la carga CLÁSICA (aro + brillo); la elegida entra a ~1 s (renderCharge)
    this.chargeSpriteOn = false;
    this.m.chargeRing.setVisible(true);
    this.m.chargeSprite.setCharge(0);
    this.m.chargeMeter.begin();
  }

  /**
   * Instante de un toque en el reloj de simulación. Los eventos llegan entre fotogramas: se suma el
   * tiempo real transcurrido desde el último update (con el mismo tope que el dt de la física).
   * Usa el timeStamp del evento si es fiable (mismo origen que performance.now()).
   */
  tapClock(eventMs?: number) {
    const now = performance.now();
    const at = eventMs !== undefined && eventMs > 0 && Math.abs(now - eventMs) < 1000 ? eventMs : now;
    return this.m.simClock + clamp((at - this.m.simRealAt) / 1000, 0, 0.05);
  }

  /** ¿Inercia del jugador activa? (MOTION.enabled y sin 'dev.playerInertia' = '0') */
  inertiaOn() {
    if (!MOTION.enabled) return false;
    try {
      return localStorage.getItem('dev.playerInertia') !== '0';
    } catch {
      return true;
    }
  }

  /** ¿Perfect Timing activo? (TIMING.enabled y sin 'dev.perfectTiming' = '0') */
  timingOn() {
    if (!TIMING.enabled) return false;
    try {
      return localStorage.getItem('dev.perfectTiming') !== '0';
    } catch {
      return true;
    }
  }

  /**
   * ANILLO GUÍA del Perfect Timing: con la pelota viniendo hacia ti y sin haber tocado aún, predice cuándo entrará en
   * tu alcance (quieto donde estás) y cierra un aro sobre la pelota que encaja en el instante ideal del toque
   * (contacto − TIMING.idealLeadMs). Al tocar (empezar a cargar) desaparece.
   */
  updateTimingRing() {
    const pl = this.m.player;
    const b = this.m.ball;
    const show =
      getSettings().timingGuide &&
      this.m.phase === 'rally' &&
      !this.m.serving &&
      !this.m.charging &&
      !this.m.cineLock &&
      !b.power &&
      this.m.lastHitter !== 'player' &&
      b.s.vx < 0 &&
      !pl.vanished &&
      pl.stun <= 0 &&
      b.sprite.visible &&
      this.timingOn();
    if (!show) return this.m.timingRing.hide();
    // contacto previsto (mismo recorrido que la física; el jugador quieto donde está)
    const s = { ...b.s };
    let bounces = this.m.bounces;
    const dt = 1 / 120;
    const lead = TIMING.idealLeadMs / 1000;
    let contactT = -1;
    if (this.m.inReach(pl, s)) contactT = 0;
    else
      for (let t = dt; t <= TIMING.ring.showS + lead + 0.05; t += dt) {
        const ev = stepBall(s, dt);
        if (ev === 'net' || (ev === 'bounce' && ++bounces >= 2)) break;
        if (this.m.inReach(pl, s)) {
          contactT = t;
          break;
        }
      }
    const left = contactT - lead;
    if (contactT < 0 || left > TIMING.ring.showS || left < -0.15) return this.m.timingRing.hide();
    const p = project(b.s.x, b.s.y, b.s.z);
    this.m.timingRing.show(b.sprite.x, b.sprite.y, p.s, left);
  }

  /** Baja el volumen en 120 ms y para el sonido (sin corte seco). */
  fadeOutSnd(snd: Phaser.Sound.BaseSound | null) {
    if (!snd) return;
    this.m.tweens.add({ targets: snd, volume: 0, duration: 120, onComplete: () => { snd.stop(); snd.destroy(); } });
  }

  /** Termina la carga: oculta el indicador (con desvanecido suave) y apaga el brillo del personaje. */
  stopCharge(soft = true) {
    if (!this.m.charging) return;
    this.m.charging = false;
    this.m.charge = 0;
    this.m.chargeFull = false;
    this.fadeOutSnd(this.m.chargeSnd);
    this.m.chargeSnd = null;
    this.m.player.ch.setCharging(false);
    this.m.chargeRing.setVisible(false);
    this.m.chargeSprite.setCharge(null); // se disipa con sus últimos frames
    this.m.chargeMeter.end(soft);
    this.m.chargeAura.hide();
    this.m.chargeSparks.hide();
  }


  updateCharge(dt: number) {
    if (!this.m.charging) return;
    const prev = this.m.charge;
    this.m.charge = Math.min(this.m.tut.chargeCap() || 1, this.m.charge + dt / 1.1);
    this.m.chargeFull = this.m.charge >= 1;
    // instante exacto (reloj de simulación) en que el medidor llega al 100 %: para la CARGA PERFECTA
    if (prev < 1 && this.m.chargeFull) this.m.chargeFullAt = this.m.simClock + (1 - prev) * 1.1;
    if (prev < 1 && this.m.chargeFull) this.chargeFullBurst();
    this.chargeAt = this.m.simClock + dt; // instante al que corresponde `charge`
  }

  /** VOLCÁN / GALAXIA (legendarios): al llenar la carga tiembla la pantalla y sale una onda de su color desde los pies */
  chargeFullBurst() {
    const col = this.chargeSpriteOn ? CHARGE_FULL_BURST[this.m.chargeKind] : undefined;
    if (col === undefined) return;
    this.m.cameras.main.shake(this.m.chargeKind === 'volcan' ? 320 : 240, this.m.chargeKind === 'volcan' ? 0.007 : 0.005);
    const p = project(this.m.player.x, this.m.player.y);
    const w = 150 * p.s * VIEW.CHAR_K;
    for (const [d, a] of [[0, 0.9], [110, 0.6]] as const) {
      const e = this.m.add.ellipse(p.sx, p.sy, w, w * 0.32).setStrokeStyle(6, col, a).setFillStyle(col, 0.12).setBlendMode(Phaser.BlendModes.ADD).setDepth(p.sy - 0.5 + (this.m.player.depthBoost ?? 0)).setScale(0.8);
      this.m.tweens.add({ targets: e, scale: 2.6, alpha: 0, delay: d, duration: 480, ease: 'Cubic.easeOut', onComplete: () => e.destroy() });
    }
  }

  /** Instante de llenado del medidor: el real si ya se llenó, o el previsto si le falta poco. */
  chargeFillTime(): number {
    return this.m.chargeFullAt ?? this.chargeAt + (1 - this.m.charge) * 1.1;
  }


  renderCharge() {
    const dt = this.m.game.loop.delta / 1000;
    const p = project(this.m.player.x, this.m.player.y);
    // ~1 s cargando con la CLÁSICA (la de todos) y luego la ELEGIDA (si tiene una con sprites): se apaga la clásica
    if (this.m.charging && !this.chargeSpriteOn && isSpriteCharge(this.m.chargeKind) && this.m.charge >= 0.9) {
      this.chargeSpriteOn = true;
      this.m.chargeRing.setVisible(false);
      this.m.chargeAura.hide();
      this.m.chargeSparks.hide();
    }
    const sprite = isSpriteCharge(this.m.chargeKind) && this.chargeSpriteOn;
    // con el oscurecido del tutorial, la carga (aro / sprites y medidor) también se ve, como tu personaje
    const boost = this.m.player.depthBoost ?? 0;
    this.m.chargeMeter.setDepth(boost ? 6080 : 4400);
    // efecto con sprites: también se dibuja al soltar (se disipa con sus últimos frames)
    if (sprite) {
      if (this.m.charging) this.m.chargeSprite.setCharge(this.m.charge);
      this.m.chargeSprite.render(dt, p.sx, p.sy, p.s, p.sy + boost, this.m.charging ? (this.m.player.ch.chargingForehand() ? CHARGE_FOREHAND_DX : 0) : undefined);
    }
    if (!this.m.charging) return;
    const k = p.s * VIEW.CHAR_K;
    const pulse = 0.5 + 0.5 * Math.sin(this.m.time.now / (this.m.chargeFull ? 70 : 140));
    // aro en el suelo (clásico): azul y, al máximo, dorado
    if (!sprite) {
      if (this.m.chargeFull !== this.ringGold) {
        this.ringGold = this.m.chargeFull;
        this.m.chargeRing.setFillStyle(this.ringGold ? 0xffc72e : 0x6ec1ff, 0.25).setStrokeStyle(5, this.ringGold ? 0xfff2a8 : 0xd6f0ff, 0.9);
      }
      this.m.chargeRing
        .setPosition(p.sx, p.sy)
        .setScale(p.s * (0.55 + 0.55 * this.m.charge + pulse * 0.06))
        .setAlpha(0.45 + pulse * 0.4)
        .setDepth(p.sy - 0.8 + boost);
    }
    // indicador único sobre la cabeza: potencia + dirección real
    const h = this.m.headPos(this.m.player);
    this.m.chargeMeter.setValue(this.m.charge);
    // flecha del golpe; cortita / globo en diagonal = flecha inclinada hacia ese lado
    this.m.chargeMeter.setShot(this.m.hitsCtl.shotFromJoystick(), this.m.hitsCtl.shotSide());
    // más arriba: chocaba con el sprite (la raqueta levantada de la carga); centrado en el personaje
    const mk = Phaser.Math.Clamp(p.s / 1.45, 0.8, 1);
    this.m.chargeMeter.place(p.sx, h.y - 10 - 38 * mk, mk);
    this.m.chargeMeter.tick(dt);
    // brillo alrededor del personaje y su raqueta (clásico)
    if (sprite) return;
    this.m.chargeAura.update(dt, p.sx, p.sy, k, this.m.player.ch.facing, this.m.charge, p.sy);
    if (this.m.chargeFull) this.m.chargeSparks.update(dt, p.sx, p.sy, k);
    else this.m.chargeSparks.hide();
  }

  /** DASH y SMASH visibles pero bloqueados un momento tras sacar (evita pulsarlos sin querer). */
  lockAbilities() {
    this.m.dashBtn.setEnabled(false);
    this.m.smashBtn.setEnabled(false);
    this.m.time.delayedCall(SERVE.abilityLock * 1000, () => {
      if (this.m.serveFlow.serveUiOn()) return; // ya se está sacando otra vez: los controla setServeUi
      this.m.dashBtn.setEnabled(this.unlocked('defensive') && !this.m.tut.defensiveButtonOff());
      this.m.smashBtn.setEnabled(this.unlocked('special'));
    });
  }
  private rivalSpriteOn = false;

  /** Carga del rival vista desde aquí: aro en el suelo, brillo del cuerpo y la raqueta y, al máximo, chispas (como las suyas). */
  rivalChargeFx(dt: number) {
    // sonido de "cargando" del rival (bot y online): el mismo del tuyo pero más bajo, como si sonara más lejos
    if (this.m.chargeCtl.rivalChargeT > 0 && !this.m.rivalChargeSnd && this.m.cache.audio.exists('cargando')) {
      this.m.rivalChargeSnd = this.m.sound.add('cargando', { volume: RIVAL_CHARGE_VOL });
      this.m.rivalChargeSnd.play();
    } else if (this.m.chargeCtl.rivalChargeT <= 0 && this.m.rivalChargeSnd) {
      this.m.chargeCtl.fadeOutSnd(this.m.rivalChargeSnd);
      this.m.rivalChargeSnd = null;
    }
    const bt = this.m.bot;
    // efecto con sprites (su carga elegida o la de su personaje): como el tuyo, ~1 s de carga CLÁSICA y luego la elegida;
    // al soltar, la elegida se disipa (si llegó a verse)
    if (isSpriteCharge(this.m.rivalChargeKind)) {
      if (this.m.chargeCtl.rivalChargeT >= 1) this.rivalSpriteOn = true;
      else if (this.m.chargeCtl.rivalChargeT > 0) this.rivalSpriteOn = false;
    } else this.rivalSpriteOn = false;
    if (!this.rivalSpriteOn && isSpriteCharge(this.m.rivalChargeKind)) this.m.rivalChargeSprite.hide(); // mientras va la clásica
    if (this.rivalSpriteOn) {
      this.m.rivalChargeSprite.setCharge(this.m.chargeCtl.rivalChargeT > 0 ? Math.min(1, this.m.chargeCtl.rivalChargeT / 1.1) : null);
      const pr = project(bt.x, bt.y);
      this.m.rivalChargeSprite.render(dt, pr.sx, pr.sy, pr.s, pr.sy);
      this.m.rivalAura.hide();
      this.m.rivalSparks.hide();
      this.m.rivalRing.setVisible(false);
      return;
    }
    if (this.m.chargeCtl.rivalChargeT <= 0) {
      this.m.rivalAura.hide();
      this.m.rivalSparks.hide();
      this.m.rivalRing.setVisible(false);
      return;
    }
    const value = Math.min(1, this.m.chargeCtl.rivalChargeT / 1.1);
    const full = value >= 1;
    const p = project(bt.x, bt.y);
    const k = p.s * VIEW.CHAR_K;
    const pulse = 0.5 + 0.5 * Math.sin(this.m.time.now / (full ? 70 : 140));
    if (full !== this.m.rivalRingGold) {
      this.m.rivalRingGold = full;
      this.m.rivalRing.setFillStyle(full ? 0xffc72e : 0x6ec1ff, 0.25).setStrokeStyle(5, full ? 0xfff2a8 : 0xd6f0ff, 0.9);
    }
    this.m.rivalRing
      .setVisible(true)
      .setPosition(p.sx, p.sy)
      .setScale(p.s * (0.55 + 0.55 * value + pulse * 0.06))
      .setAlpha(0.45 + pulse * 0.4)
      .setDepth(p.sy - 0.8);
    this.m.rivalAura.update(dt, p.sx, p.sy, k, bt.ch.facing, value, p.sy);
    if (full) this.m.rivalSparks.update(dt, p.sx, p.sy, k);
    else this.m.rivalSparks.hide();
  }
}
