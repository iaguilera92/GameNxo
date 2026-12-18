/**
 * TEMA: tu ESPECIAL / SMASH y los impactos de poderes: armar y disparar (updateSmashGlow, disarmUnusedSmash, activateSmash,
 * startSmashCine, setSmashFlight, powerOverhead, forcedHit, simpleSmashText), el INFERNO al impactar (infernoDashStep, infernoImpact,
 * gazeY, cineFocus), el impacto al jugador (fireImpact, playerImpact, makeDizzy, ultiStunOn) y la RESISTENCIA (resistAuraFx,
 * resistShield*, resistReturnFx, tickResistAura, playComboBlock). Movido tal cual desde MatchScene.ts.
 * NO HACE: las ULTIS grandes (powers/UltiCtl, InfernoCtl, LegendCtl…), el golpe normal (rally/HitsCtl).
 * ESTADO PROPIO (private): ninguno (smashArmed, smashSnd, smashEl, resistAura siguen en la escena).
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): smashArmed, smashSnd, superArmed, playerDizzy.
 * ESCRIBE COMPARTIDO: m.smashArmed, m.cine, m.shot (superFlight, infernoEl…), aturdido y raqueta de los actores, la cámara, la red.
 * LEE: m.player, m.bot, m.ball, m.net, m.zone.
 * ETAPA del cuadro: por golpe / impacto; 'tiempo' y 'dibujo' (tickResistAura, updateSmashGlow). CICLO: por poder.
 * CASOS: usuario ✔ · rival bot ✔ (fireImpact, playerImpact al recibir) · rival online ✔ (impactos que llegan por la red).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, DEFENSIVE_CONTACT_Z, HIT_RANGE, KNOCKBACK_DIST, NET_HEIGHT, NET_X, SHOT_SPEED } from '../../../config';
import { type BallState, aimShot } from '../../../objects/Ball';
import { getProfile } from '../../../logic/Profile';
import { COMBO } from '../../../logic/Combo';
import { masteryLevel } from '../../../domain/characterPassives';
import { C } from '../../../ui/theme';
import { project } from '../../../view/projection';
import { SMASH_CINE, type CineFocus, smashCineEnabled, spritesIn } from '../../../fx/SmashCinematic';
import { SMASH_LOOK, smashCine } from '../../../fx/smashFx';
import { type SmashPower, smashArmedGlow } from '../../../domain/smashPowers';
import { type InfernoElement } from '../../../fx/InfernoFx';
import { POWER_IMPACT, type PowerKind, knockbackX, stunMsFor } from '../../../logic/PowerImpact';
import { powerImpactFx } from '../../../fx/ImpactFx';
import { stopMotion } from '../../../logic/PlayerMotion';
import { sfx } from '../../../fx/sfx';
import { RESIST_STUN_MS, LAT_C, P_X, B_X, rand, clamp, DEF_CONTACT_MS, RESIST_RELEASE_MS, RESIST_RETURN_TRAIL, RESIST_PASSIVE } from '../constants';
import { type Actor } from '../types';
import { HALF_W } from '../lane';

export class SmashImpactCtl {
  constructor(private readonly m: MatchScene) {}
  private _smashArmed = false;
  get smashArmed() { return this._smashArmed; }
  setSmashArmed(v: typeof this._smashArmed) { this._smashArmed = v; }
  private _smashSnd: Phaser.Sound.BaseSound | null = null;
  /** sonido de "cargando" del ESPECIAL armado (se apaga al golpear) */
  get smashSnd() { return this._smashSnd; }
  setSmashSnd(v: typeof this._smashSnd) { this._smashSnd = v; }
  private _superArmed = false;
  /** el SMASH se armó dentro de la ventana del globo (si al golpear se cumple todo, sale potenciado) */
  get superArmed() { return this._superArmed; }
  setSuperArmed(v: typeof this._superArmed) { this._superArmed = v; }
  private _playerDizzy = false;
  get playerDizzy() { return this._playerDizzy; }
  setPlayerDizzy(v: typeof this._playerDizzy) { this._playerDizzy = v; }

  /**
   * ESPECIAL armado: brillo leve y suave del color del poder alrededor del personaje mientras dure el armado (sin preFX:
   * no se puede en los sprites dentro de un Container). Avisa de que el próximo golpe es el ESPECIAL.
   */
  updateSmashGlow() {
    const sides: ['player' | 'bot' | 'mate', Actor, boolean, SmashPower][] = [
      ['player', this.m.player, this.smashArmed && this.m.phase !== 'over', this.m.smashEl],
      ['bot', this.m.bot, !!this.m.net && this.m.netRival.netRivalArmed && this.m.phase !== 'over', this.m.netRivalSmashEl],
    ];
    if (this.m.ally) sides.push(['mate', this.m.ally, this.m.net2 && this.m.allyRemote && this.m.net2Ctl.net2MateArmed && this.m.phase !== 'over', this.m.net2MateEl]);
    for (const [k, a, on, el] of sides) {
      let g = this.m.smashGlow[k];
      if (!on || a.vanished || !smashArmedGlow(el)) {
        if (g) {
          g.destroy();
          this.m.smashGlow[k] = null;
        }
        continue;
      }
      const feet = project(a.x, a.y);
      const head = this.m.headPos(a);
      const h = Math.max(20, feet.sy - head.y);
      if (!g) {
        const col = SMASH_LOOK[el].ring;
        g = this.m.textures.exists('fx-inferno-glow')
          ? this.m.add.image(0, 0, 'fx-inferno-glow').setTint(col)
          : this.m.add.ellipse(0, 0, 100, 100, col, 0.5);
        g.setBlendMode(Phaser.BlendModes.ADD);
        this.m.smashGlow[k] = g;
      }
      const pulse = 0.22 + 0.08 * Math.sin(this.m.time.now / 260);
      g.setPosition(feet.sx, feet.sy - h * 0.5)
        .setDisplaySize(h * 1.25, h * 1.5)
        .setAlpha(pulse)
        .setDepth(a.ch.depth - 0.5); // detrás del personaje: un halo, no lo tapa
    }
  }

  /** Fin del punto con el ESPECIAL armado sin usar: se desarma y el botón queda listo otra vez (hay que volver a pulsarlo). */
  disarmUnusedSmash() {
    if (!this.smashArmed) return;
    this._smashArmed = false;
    this._superArmed = false;
    this.m.smashBtn.setArmed(false);
    this.m.smashBtn.resetCooldown();
    this.m.chargeCtl.fadeOutSnd(this.smashSnd);
    this._smashSnd = null;
    this.m.net?.sendAction('smash-disarmed');
  }

  activateSmash(): boolean {
    if (this.m.remateFall || (this.m.remateCine && !this.m.bot.racket)) return false;
    const guided = this.m.tut.specialPress(); // niveles 4, 5 y 8: el guion decide el ESPECIAL
    if (guided !== null) return guided;
    // (18-12-2026, usuario) LOG: el ESPECIAL pedido que no se armó (y por qué)
    const fail = (why: string) => {
      if (why !== 'armed') this.m.diag?.log('special-fail', { why, phase: this.m.phase });
      return false;
    };
    if (this.m.paused || this.m.cineLock || this.m.duel) return fail('busy');
    if (this.m.phase === 'over' || this.m.phase === 'intro' || this.m.phase === 'pointover') return fail(`phase-${this.m.phase}`); // ni con el punto terminado
    if (this.smashArmed) return fail('armed');
    if (!this.m.chargeCtl.unlocked('special')) return fail('locked');
    if (this.m.player.racket) return (fail('no-racket'), this.m.racketCtl.noRacketHint());
    if (this.m.serveLock) return (fail('serve'), this.m.serveFlow.serveLockHint());
    this.m.diag?.log('special-armed', { phase: this.m.phase });
    // REMATE en el aire contra un rival SIN RAQUETA (ULTI recibida): el ESPECIAL cancela el salto. Baja enseguida y el
    // golpe sale como ESPECIAL (no remate), la única forma de mandarlo ¡A LAS ESTRELLAS! con un globo en el círculo
    if (this.m.remateCine && this.m.bot.racket) this.m.remateCtl.cancelRemateForSmash();
    this._smashArmed = true;
    // sonido de CARGANDO, el mismo del golpe cargado (se apaga al golpear)
    this.smashSnd?.destroy();
    this._smashSnd = null;
    if (this.m.cache.audio.exists('cargando')) {
      this._smashSnd = this.m.sound.add('cargando', { volume: 0.7 });
      this._smashSnd.play();
    }
    // armado dentro de la ventana del globo: candidato a SMASH potenciado (antes de abrirse = demasiado pronto)
    this._superArmed = this.m.lob.windowOpenFor('player', this.m.player.x, this.m.player.y);
    this.m.smashBtn.setArmed(true);
    // la pelota NO cambia de color al pulsar: toma el color de tu poder recién cuando le pegas con el ESPECIAL
    // (playerHit: setSmashFlight + setPower). El aviso de "armado" es el botón y el sonido de carga.
    this.m.net?.sendAction('smash-armed', { element: this.m.smashEl }); // el rival sabe el color de tu poder
    return true;
  }
  // vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  infernoDashStep(e: number, a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, sprites: Phaser.GameObjects.Sprite[], st: { sound: boolean; flashed?: boolean }, el: InfernoElement = 'fire') {
    return this.m.infernoCtl.infernoDashStep(e, a, from, to, sprites, st, el);
  }

  /** y de pantalla (cámara de interfaz) donde queda la franja de la mirada del INFERNO: a la altura de la red */
  gazeY(): number {
    const cam = this.m.cameras.main;
    const mid = this.m.scale.height / 2;
    const wy = project(NET_X, LAT_C, NET_HEIGHT / 2).sy;
    return (wy - cam.scrollY - mid) * cam.zoom + mid;
  }
  /** Punto de concentración de una cinemática (SMASH / INFERNO) sobre el actor que la ejecuta. */
  cineFocus(a: Actor): CineFocus {
    const s = this.m.ball.s;
    const p = project(a.x, a.y);
    const h = this.m.headPos(a);
    // la raqueta va al encuentro de la pelota: punto entre la cabeza y la pelota
    const b = project(s.x, s.y, s.z);
    return { x: p.sx, y: (h.y + p.sy) / 2, hh: (p.sy - h.y) / 2, racketX: h.x + (b.sx - h.x) * 0.5, racketY: h.y + (b.sy - h.y) * 0.5, s: p.s, depth: a.ch.depth };
  }
  // vive en match/powers/InfernoCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  infernoImpact(c: { x: number; y: number }) {
    return this.m.infernoCtl.infernoImpact(c);
  }

  /** SMASH / INFERNO: ¿remate por arriba (con salto)? SOLO si la pelota llega en globo; si no, golpe fuerte. */
  powerOverhead(s: BallState) {
    return this.m.ball.shotKind === 'lob' || this.m.lob.qualifies('player', this.m.player.x, this.m.player.y, s);
  }

  /** La pelota que va a volar es un SMASH de este poder: su aspecto (pelota, humo) y el de su impacto (fuego / hielo). */
  setSmashFlight(el: SmashPower) {
    this.m.smashFlightEl = el;
    this.m.smashImpactBounced = false;
    this.m.ball.setElement(el);
    this.m.smoke.setElement(el);
    this.m.elementFx.setElement(el);
  }

  /** Cierra la devolución del DEFENSIVO en el contacto real. */
  forcedHit(swingPlayed = false, backhand = swingPlayed) {
    this.m.hitDbg?.why('forced');
    const pl = this.m.player;
    const contact = this.m.hitsCtl.defensiveContact(pl, this.m.ball.s, backhand);
    if (!contact) {
      this.m.hitDbg?.why('forced-far');
      return;
    }
    if (!swingPlayed) this.m.alignDefensiveContact(pl, contact);
    else if (!this.m.ball.power) this.m.hitFxCtl.setDefensiveFxUntil(this.m.time.now + 1500);
    const rivalPower = this.m.ball.power && this.m.lastHitter === 'bot';
    const aerial = !swingPlayed && !this.m.ball.power && this.m.ball.s.z > DEFENSIVE_CONTACT_Z && !this.m.serving;
    if (!aerial && !swingPlayed && !rivalPower && this.smashArmed && !this.m.serveLock && this.startSmashCine()) return;
    this.m.hitsCtl.playerHit(true, swingPlayed, undefined, undefined, aerial);
  }

  startSmashCine(): boolean {
    if (!smashCineEnabled() || this.m.cineLock || this.m.phase !== 'rally') return false;
    const pl = this.m.player;
    const specialAimX = this.m.doubles ? (this.m.autoPlay ? this.m.autoAim : this.m.hitsCtl.inputVector()).x : undefined;
    // misma llamada que hará playerHit con el SMASH: arranca el clip en su preparación y se congela ahí;
    // al reanudar, la segunda llamada no reinicia el clip (ya está golpeando) → sin saltos visuales
    this.m.chargeCtl.stopCharge(); // antes de la pose (al soltar la carga el personaje no debe cambiar de animación)
    // ESPECIAL: siempre el golpe FUERTE de derecha / revés (sin el sprite de remate con salto; decisión del usuario)
    const overhead = false;
    // congelado en la pose de carga (frame 4 de las filas 3-4 de la hoja 2) también si venía corriendo
    const lead = pl.ch.swing(true, overhead, overhead, false, true, false, true);
    const windup = pl.ch.specialCineWindup();
    this.m.cine.start({
      profile: smashCine(this.m.smashEl), // fuego = el de siempre; hielo / viento / rayo = mismos tiempos con su aura, rayos y destello
      freeze: this.m.doubles ? this.m.freezeSprites() : [...spritesIn(pl.ch), ...spritesIn(this.m.bot.ch)],
      executor: spritesIn(pl.ch),
      leadMs: Math.min(lead, 150),
      windup,
      smoke: spritesIn(pl.ch)[0], // humo detrás del personaje en la pose de carga (cuadro 4 de golpes-3 y de golpes-10: el ESPECIAL alterna los dos); solo el jugador por ahora
      focus: () => this.cineFocus(pl),
      onHit: () => {
        // golpe pendiente: se consume una vez (playerHit desarma el SMASH)
        if (this.m.phase === 'rally' && this.smashArmed && this.m.lastHitter !== 'player') this.m.hitsCtl.playerHit(false, false, undefined, specialAimX);
      },
    });
    // en red: el rival ve la misma cinemática (posición del que remata, si salta y cuánto dura la parte congelada)
    this.m.net?.sendAction('smash-cine', { x: pl.x, y: pl.y, overhead, ms: SMASH_CINE.hitAtMs, element: this.m.smashEl, alternateForehand: !!windup });
    return true;
  }

  /**
   * IMPACTO DIRECTO: el rival alcanza una pelota de SMASH o INFERNO DRIVE (contacto real, el mismo de
   * siempre). Devuelve flojo, sale despedido y queda aturdido (logic/PowerImpact.ts); explosión según
   * el ataque (fx/ImpactFx.ts). Puntuación y física de los tiros: como antes.
   */
  /** `resist`: el rival en ZONA resiste el ESPECIAL: "¡RESISTE!" y aturdido solo RESIST_STUN_MS. */
  fireImpact(resist = false) {
    this.m.hitDbg?.why('impact');
    const s = this.m.ball.s;
    const b = this.m.bot;
    const kind: PowerKind = this.m.shot.infernoFlight ? 'inferno' : 'smash';
    const comboResist = this.m.time.now < (this.m.comboBotResistUntil.get(b) ?? 0);
    const stunMs = (resist ? RESIST_STUN_MS : stunMsFor(kind)) * (comboResist ? COMBO.resistStunFactor : 1);
    const blocked = kind === 'smash' && comboResist && this.playComboBlock(b, stunMs);
    // impacto contra el rival ANTES de botar: este es su efecto (no habrá explosión de suelo)
    this.m.shot.endInfernoBall();
    this.m.ball.quietFx = false;
    this.m.fire.clear(); // la bola de fuego desaparece en el impacto: sigue la pelota normal
    // explosión: SMASH centrada en el rival (media altura); INFERNO en el punto de contacto de la bola de fuego
    const feet = project(b.x, b.y);
    const head = this.m.headPos(b);
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    // el IMPACTO del golpe recibido se ve NÍTIDO sobre la niebla del aturdido (antes quedaba difuminado):
    // todo lo que se cree en los próximos 0,9 s (explosión, chispas, destellos con retraso) va a la cámara nítida
    this.m.stunFog.keepNew(new Set(this.m.children.list), 900);
    if (!blocked) powerImpactFx(this.m, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.m.shot.infernoEl : this.m.smashFlightEl, kind === 'inferno' ? feet.sy : undefined); // ULTI: el suelo real bajo sus pies (la huella del impacto)
    if (kind === 'smash' && !blocked) this.m.pointsCtl.tutorialBotSurprisedBySmash();
    // la bola de la ULTI se acaba en el impacto (como en fireImpact): si no, la devolución floja salía hacia el otro
    // teléfono marcada como ULTI (`inferno` en el golpe) y quien devolvía ese globo quedaba TAMBIÉN aturdido y sin raqueta
    this.m.shot.setInfernoFlight(false);
    this.m.ball.quietFx = false;
    this.m.fire.clear();
    if (!blocked) b.ch.swing();
    // devolución débil: GLOBO de verdad al centro (genera el círculo del SMASH para quien lanzó el poder)
    let tx = NET_X - (NET_X - COURT.left) * rand(0.45, 0.7);
    let ty = LAT_C + rand(-0.5, 0.5) * HALF_W;
    const stunLob = this.m.tut.stunLobSpot(); // nivel 6, P2: al otro lado del jugador
    if (stunLob) ({ x: tx, y: ty } = stunLob);
    const guidedDisarm = kind === 'inferno' && this.m.tut.ultiDisarmLesson();
    s.z = Math.max(s.z, 22);
    if (guidedDisarm) {
      const pl = this.m.tut.ultiDisarmSpot(); // bajo la T, para que la instrucción no te tape
      aimShot(s, clamp(pl.x + 52, COURT.left + 30, NET_X - 70), pl.y, SHOT_SPEED * 0.8, 18);
    } else {
      this.m.smashableLob(s, tx, ty);
      // El rival quedó aturdido por tu ESPECIAL: su globo conserva la altura para
      // activar el círculo, pero su primer bote rebota bajo y queda respondible
      // si decides no hacer el SUPER SMASH.
      if (kind === 'smash') s.damp = 0.42;
    }
    this.m.ball.setPower(false);
    this.m.ball.setKind(guidedDisarm ? 'normal' : 'lob');
    if (blocked) this.resistReturnFx(b); // (usuario) el rival bloqueó con su COMBO de RESISTENCIA: mismo sonido y rastro
    this.m.lastHitter = 'bot';
    this.m.state.setBounces(0, 'fireImpact');
    this.m.ai.onBotHit();

    // retroceso rápido que frena progresivamente (sin salir de su zona) + aturdimiento
    b.stun = stunMs / 1000;
    if (stunMs > 0) b.powerStunUntil = this.m.time.now + stunMs; // su mascota
    if (!blocked) this.m.ev?.mark('stun'); // EVENTOS: tu ESPECIAL / ULTI lo aturdió
    if (kind === 'smash' && !(this.m.lesson === 4 && this.m.lessonStep === 0)) this.m.tutMission('t04Stun'); // nivel 4 (la demostración no cuenta)
    const kb = POWER_IMPACT.knockback;
    this.m.tweens.killTweensOf(b);
    if (!blocked) {
      this.m.tweens.add({ targets: b, x: knockbackX(b.x, B_X[1], KNOCKBACK_DIST), duration: kb.ms, ease: 'Cubic.easeOut' });
      if (!b.ch.impactStun(kind, stunMs, kind !== 'inferno')) {
        this.m.tweens.add({ targets: b.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * b.ch.facing, to: 0 }, duration: stunMs, ease: 'Elastic.easeOut' });
      }
    }
    const resisted = resist || blocked;
    this.m.time.delayedCall(blocked ? 0 : kb.ms * 0.85, () => this.m.sys.isActive() && this.m.stunPop(b, blocked ? '¡RESISTENCIA!' : resisted ? '¡RESISTE!' : '¡ATURDIDO!', blocked ? this.m.passiveFor(b)?.css ?? '#ffb98f' : resisted ? '#9ff0ff' : '#ffd23f'));
    // 2v2 online (host): el compañero ve el aturdido del bot y su devolución floja llega como golpe del bot (sin animación de golpe)
    const tag = this.m.net2host ? this.m.net2Ctl.net2Tag(b) : null;
    if (tag?.a) {
      this.m.net?.sendAction('stunned', { ...tag, ms: stunMs, kind, ...(resisted ? { resist: true } : {}), ...(blocked ? { block: true } : {}) });
      this.m.shot.setNetHit({ charged: false, overhead: false, volley: false, impact: true });
      this.m.shot.setNetHitPending(true);
      this.m.shot.setNetHitA(tag.a);
    }
    if (kind === 'inferno') {
      this.ultiStunOn(b, stunMs);
      this.m.racketCtl.loseRacket(b); // la ULTI le hace volar la raqueta
      if (guidedDisarm) this.m.tut.onUltiDisarm();
    }
  }

  /** texto del SMASH SIMPLE sobre `a` (todos los partidos): "SMASH" blanco y chico, menos llamativo que el SUPER SMASH */
  simpleSmashText(a: Actor, delayMs: number) {
    const show = () => {
      // Un SUPER SMASH rival ya mostró su aviso grande. No dejar que una ruta
      // residual de SMASH simple agregue un segundo texto durante el mismo golpe.
      if (a === this.m.bot && this.m.time.now - this.m.botSuperSmashAt < 1100) return;
      const h = this.m.aboveHeadPos(a);
      this.m.popText(h.x, h.y, 'SMASH', '#ffffff', 28);
    };
    if (delayMs > 0) this.m.time.delayedCall(delayMs, show);
    else show();
  }
  // vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  ultiStunOn(a: Actor, ms: number) {
    return this.m.ultiCtl.ultiStunOn(a, ms);
  }

  /**
   * IMPACTO DIRECTO al jugador: alcanzas la bola de fuego del SMASH rival. Igual que fireImpact pero al
   * revés: devolución floja (globo al centro de su campo), retroceso y aturdido. Sin puntuación especial.
   */
  /** `resist`: en ZONA resistes el ESPECIAL: "¡RESISTE!" y aturdido solo RESIST_STUN_MS. */
  /**
   * ESCUDO de la
   * RESISTENCIA: círculo con halo, anillo grueso, segmentos que giran y brillo; sale en la pausa del COMBO y se rompe hacia afuera al devolver
   * (resistShieldBurst). Color de la pasiva.
   */
  resistAuraFx(a: Actor) {
    this.resistShieldClear();
    const f = project(a.x, a.y);
    const head = this.m.headPos(a);
    const r = Math.max(48, (f.sy - head.y) * 0.78);
    const col = this.m.passiveFor(a)?.color ?? 0xff8a4a;
    const c = this.m.add.container(f.sx, (f.sy + head.y) / 2).setDepth(f.sy + 6050).setScale(0.2).setAlpha(0);
    const glow = this.m.add.circle(0, 0, r + 14, col, 0.16).setBlendMode(Phaser.BlendModes.ADD);
    const body = this.m.add.circle(0, 0, r, col, 0.2).setBlendMode(Phaser.BlendModes.ADD);
    const g = this.m.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    g.fillStyle(0xffffff, 0.1).fillCircle(0, 0, r * 0.84);
    g.lineStyle(7, col, 1).strokeCircle(0, 0, r);
    g.lineStyle(2.5, 0xffffff, 0.95).strokeCircle(0, 0, r - 4);
    g.lineStyle(1.5, 0xffffff, 0.35).strokeCircle(0, 0, r * 0.84); // más grande: los pies quedaban fuera
    g.fillStyle(0xffffff, 0.55).fillEllipse(-r * 0.32, -r * 0.42, r * 0.5, r * 0.2); // brillo
    // segmentos (6 placas) que giran por fuera
    const seg = this.m.add.graphics().setBlendMode(Phaser.BlendModes.ADD);
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2 + 0.12;
      seg.lineStyle(5, 0xffffff, 0.9).beginPath().arc(0, 0, r + 9, a0, a0 + Math.PI / 3 - 0.24).strokePath();
      seg.lineStyle(9, col, 0.45).beginPath().arc(0, 0, r + 9, a0, a0 + Math.PI / 3 - 0.24).strokePath();
    }
    c.add([glow, body, g, seg]);
    this.m.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 240, ease: 'Back.easeOut' });
    this.m.tweens.add({ targets: seg, angle: 360, duration: 2600, repeat: -1 });
    this.m.tweens.add({ targets: [glow, body], alpha: { from: 1, to: 0.55 }, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.m.resistAura = { bubble: c, x: a.x, y: a.y, at: this.m.time.now, dy: (f.sy + head.y) / 2 - f.sy, r, col };
  }
  /** quita el escudo sin explosión (pausa cortada, fin de punto) */
  resistShieldClear() {
    const ra = this.m.resistAura;
    this.m.resistAura = null;
    if (!ra) return;
    this.m.tweens.killTweensOf(ra.bubble);
    for (const ch of ra.bubble.list) this.m.tweens.killTweensOf(ch);
    ra.bubble.destroy();
  }
  /** al DEVOLVER la pelota: el escudo se rompe hacia afuera (destello, onda y partículas en todas direcciones) */
  resistShieldBurst() {
    const ra = this.m.resistAura;
    if (!ra) return;
    this.m.resistAura = null;
    const c = ra.bubble;
    for (const ch of c.list) this.m.tweens.killTweensOf(ch);
    this.m.tweens.killTweensOf(c);
    const { x, y, depth } = c;
    this.m.tweens.add({ targets: c, scale: 1.45, alpha: 0, duration: 260, ease: 'Cubic.easeOut', onComplete: () => c.destroy() });
    // destello más suave: el blanco tapaba al personaje y el texto ¡RESISTENCIA!
    const flash = this.m.add.circle(x, y, ra.r * 0.75, 0xffffff, 0.45).setDepth(depth + 2).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: flash, scale: 1.5, alpha: 0, duration: 180, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    const ring = this.m.add.circle(x, y, ra.r, ra.col, 0).setStrokeStyle(8, ra.col, 1).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.m.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2 + rand(-0.1, 0.1);
      const sx = x + Math.cos(ang) * ra.r * 0.9;
      const sy = y + Math.sin(ang) * ra.r * 0.9;
      const big = i % 3 === 0;
      const p = big
        ? this.m.add.rectangle(sx, sy, 9, 4, i % 2 ? 0xffffff : ra.col, 1).setRotation(ang) // fragmentos del escudo
        : this.m.add.circle(sx, sy, rand(2, 3.6), i % 2 ? 0xffffff : ra.col, 1);
      p.setDepth(depth + 3).setBlendMode(Phaser.BlendModes.ADD);
      const dist = ra.r * rand(1.1, 2.1);
      this.m.tweens.add({
        targets: p,
        x: sx + Math.cos(ang) * dist,
        y: sy + Math.sin(ang) * dist,
        alpha: 0,
        scale: big ? 0.4 : 0.2,
        duration: rand(420, 700),
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }
    this.m.cameras.main.shake(120, 0.005);
  }
  /**
   * (usuario) DEVOLUCIÓN con el COMBO de RESISTENCIA: el sonido del saque fuerte y la pelota con un rastro ancho del color de la pasiva
   * (la estela de impacto se vuelve a poner un instante después: el golpe de red que llega luego pondría la suya)
   */
  resistReturnFx(a: Actor) {
    const color = this.m.passiveFor(a)?.color ?? 0xff8a3d;
    sfx(this.m, 'ball-saque-2', 0.9);
    this.m.ball.setImpactTrail(RESIST_RETURN_TRAIL, color);
    this.m.time.delayedCall(40, () => this.m.ball.setImpactTrail(RESIST_RETURN_TRAIL, color));
  }
  /** sigue al jugador; si queda suelto (sin devolución) a los 4 s se rompe igual */
  tickResistAura() {
    const ra = this.m.resistAura;
    if (!ra) return;
    const pl = this.m.player;
    const f = project(pl.x, pl.y);
    ra.bubble.setPosition(f.sx, f.sy + ra.dy);
    if (this.m.time.now - ra.at > 4000) this.resistShieldBurst();
  }

  playComboBlock(a: Actor, ms: number): boolean {
    if (a.racket || !a.ch.comboBlock(ms)) return false;
    a.ch.setMoving(false, 0);
    a.softUntil = Math.max(a.softUntil ?? 0, this.m.time.now + ms);
    return true;
  }

  playerImpact(resist = false, defensive = false, comboReturn = false) {
    if (this.m.comboPause || this.m.player.racket || this.m.player.ch.pickingUp) return;
    if (this.m.comboCtl.comboArmed === 'resistance') {
      // la mitad del alcance del de AGILIDAD: si la pelota aún viene, espera;
      // si ya se pasa sin llegar al rango, el impacto es normal (el COMBO sigue armado)
      const s0 = this.m.ball.s;
      const inRange = this.m.reachDist(this.m.player, s0) <= HIT_RANGE * COMBO.resistReach;
      if (!inRange && !defensive && !this.m.hitsCtl.atContact(this.m.player, s0)) return;
      if (inRange && this.m.comboCtl.startComboPause(this.m.player, () => {
        this.m.comboCtl.setComboResistUntil(this.m.time.now + COMBO.resistMs(COMBO.effectiveness(masteryLevel(getProfile().masteryPoints))));
        this.m.comboCtl.disarmCombo();
        this.m.comboCtl.setComboResponseSoundPending(false);
        this.playerImpact(resist, defensive, true);
      })) return;
    }
    const s = this.m.ball.s;
    const pl = this.m.player;
    // ULTI del rival (esfera de fuego): su impacto propio, en el punto de contacto; si no, el del SMASH de siempre
    const kind: PowerKind = this.m.shot.infernoFlight ? 'inferno' : 'smash';
    const comboResist = this.m.time.now < this.m.comboCtl.comboResistUntil;
    // nivel 9, P1 (tutorial): con el COMBO de RESISTENCIA no te aturdes nada
    const comboLessonResist = this.m.tut.comboLesson() && comboResist;
    if (comboLessonResist) resist = true;
    const stunMs = comboLessonResist ? 0 : (resist ? RESIST_STUN_MS : stunMsFor(kind)) * (this.m.passiveResistOn ? RESIST_PASSIVE.stunK : 1) * (comboResist ? COMBO.resistStunFactor : 1);
    const blocked = kind === 'smash' && comboResist && (this.m.comboCtl.comboBlockHeld || this.playComboBlock(pl, stunMs));
    this.m.comboCtl.setComboBlockHeld(false);
    const resisted = resist || blocked;
    // el rival ve el aturdido (misma duración) y la devolución floja llega sin animación de golpe
    if (this.m.net) {
      this.m.net.sendAction('stunned', { ms: stunMs, kind, ...(resisted ? { resist: true } : {}), ...(blocked ? { block: true } : {}) });
      this.m.shot.setNetHit({ charged: false, overhead: false, volley: false, impact: true, combo: comboReturn });
    }
    this.m.chargeCtl.stopCharge();
    this.m.timing.clear();
    this.m.shot.setInfernoBounced(true); // el impacto directo ya es su efecto: no habrá explosión de suelo
    const feet = project(pl.x, pl.y);
    const head = this.m.headPos(pl);
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    // nivel 9, P1: con el COMBO de RESISTENCIA no hay impacto: un aura protectora lo anula
    // escudo: el de la pausa del COMBO (o uno nuevo en el tutorial) se rompe al devolver
    if (!this.m.resistAura && comboLessonResist) this.resistAuraFx(pl);
    if (this.m.resistAura) this.m.time.delayedCall(60, () => this.resistShieldBurst());
    else if (!blocked) {
      // el impacto de aturdir se ve NÍTIDO sobre la niebla del aturdido (como en el rival): lo nuevo de 0,9 s va a la cámara nítida
      this.m.stunFog.keepNew(new Set(this.m.children.list), 900);
      powerImpactFx(this.m, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.m.shot.infernoEl : this.m.smashFlightEl, kind === 'inferno' ? feet.sy : undefined);
    }
    // devolución débil: GLOBO de verdad al centro del campo rival (genera su círculo del SMASH)
    const tx = NET_X + (COURT.right - NET_X) * rand(0.45, 0.7);
    const ty = LAT_C + rand(-0.5, 0.5) * HALF_W;
    s.z = Math.max(s.z, 22);
    // (usuario) COMBO de RESISTENCIA: la devuelve DIRECTO, en línea recta desde donde está el personaje hasta la cancha rival, fuerte y con un bote
    const resistStraight = comboLessonResist || (comboResist && blocked);
    if (resistStraight) {
      const sx = NET_X + (COURT.right - NET_X) * 0.8;
      const sy = clamp(pl.y, COURT.top + 30, COURT.bottom - 30);
      aimShot(s, sx, sy, SHOT_SPEED * 1.6, 12);
      this.m.flattenShot(s, sx, sy, SHOT_SPEED * 1.6, 12);
      this.m.oneBounce(s, sx);
      if (!blocked) pl.ch.swing();
      // y vuelve a moverse: fuera la pose de bloqueo y sin aturdido
      if (blocked) this.m.time.delayedCall(RESIST_RELEASE_MS, () => this.m.sys.isActive() && pl.ch.endComboBlock());
    } else this.m.smashableLob(s, tx, ty);
    this.m.ball.setPower(false);
    this.m.ball.setKind(resistStraight ? 'normal' : 'lob');
    if (comboResist && (blocked || comboLessonResist)) this.resistReturnFx(pl); // (usuario) devolución de RESISTENCIA: saque fuerte y rastro de su color
    this.m.hitsCtl.recordHit('player', defensive || !!this.m.shot.dashHit || !!this.m.userDef.dashRun);
    // (usuario: "se duplica RESISTENCIA") con el bloqueo ya sale el ¡RESISTENCIA! grande (stunTxt, abajo): sin el nombre del COMBO encima
    if (comboReturn && !(comboResist && (blocked || comboLessonResist))) this.m.comboCtl.comboNameText(pl);
    this.m.state.setBounces(0, 'playerImpact');
    this.m.ai.onPlayerHit(false);

    // retroceso hacia su fondo + aturdido (bloquea el movimiento con pl.stun)
    if (!(comboResist && blocked) && stunMs > 0) pl.powerStunUntil = this.m.time.now + stunMs;
    pl.stun = comboResist && blocked ? 0 : stunMs / 1000; // el mismo de arriba (con la pasiva RESISTENCIA, más corto); (usuario) tras devolver con el COMBO, se mueve
    this._playerDizzy = false;
    stopMotion(this.m.motion);
    const kb = POWER_IMPACT.knockback;
    this.m.tweens.killTweensOf(pl);
    // DEFENSIVO contra el ESPECIAL: primero se ve que DEVUELVE (cuadro 6 de la derecha / revés, golpes-1 / golpes-2,
    // en contacto con la pelota) y recién después retrocede aturdido
    // nivel 3, P4: el golpe defensivo debe leerse antes del aturdido.
    // Conserva solo los primeros cuadros de `impactContact`; no deja terminar el swing completo.
    const contactDuration = this.m.tut.guidedDefContact() ? 260 : DEF_CONTACT_MS;
    const contactMs = defensive && !blocked && !comboLessonResist && stunMs > 0 && pl.ch.impactContact(contactDuration) ? contactDuration : 0;
    const stunNow = () => {
      if (!this.m.sys.isActive()) return;
      if (!comboLessonResist && !blocked) this.m.tweens.add({ targets: pl, x: clamp(pl.x - KNOCKBACK_DIST, P_X[0], P_X[1]), duration: kb.ms, ease: 'Cubic.easeOut' });
      if (!blocked && stunMs > 0 && !pl.ch.impactStun(kind, Math.max(1, stunMs - contactMs), kind !== 'inferno')) {
        // sin hoja: giro de siempre y las estrellas del juego (con hoja, el aturdido ya trae sus estrellas y humo dibujados)
        this._playerDizzy = true;
        pl.ch.swing();
        this.m.tweens.add({ targets: pl.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * pl.ch.facing, to: 0 }, duration: stunMs, ease: 'Elastic.easeOut' });
      }
      if (!blocked && stunMs > 0) this.m.stunFog.start(Math.max(1, stunMs - contactMs)); // pierde visión mientras dura el aturdido (todo difuso menos su personaje)
    };
    if (contactMs) this.m.time.delayedCall(contactMs, stunNow);
    else stunNow();
    navigator.vibrate?.(kind === 'inferno' ? [60, 40, 140] : [40, 30, 80]);
    if (kind === 'inferno') {
      this.ultiStunOn(pl, stunMs);
      this.m.racketCtl.loseRacket(pl); // la ULTI te hace volar la raqueta: hay que ir a buscarla
    }
    // se ve NÍTIDO sobre la niebla del aturdido (la niebla difumina todo lo demás), más grande
    // sale cuando YA retrocedió por el impacto y pegado a su cabeza (antes salía en la cabeza de antes del empujón y
    // quedaba muy arriba)
    void head;
    const stunOnTop = this.m.tut.stunTextOnTop();
    const quick = this.m.tut.stunTextQuick();
    this.m.time.delayedCall(blocked ? 0 : contactMs + kb.ms * 0.85, () => {
      if (!this.m.sys.isActive()) return;
      const h2 = this.m.headPos(pl);
      // con el COMBO de RESISTENCIA: "¡RESISTENCIA!" en el color de la pasiva (la ZONA sigue diciendo ¡RESISTE!)
      const comboTxt = comboResist && (blocked || comboLessonResist);
      const lift = this.m.stunTextLift();
      const stunTxt = this.m.popText(h2.x, h2.y + 10 - lift, comboTxt ? '¡RESISTENCIA!' : resisted ? '¡RESISTE!' : '¡ATURDIDO!', comboTxt ? this.m.passiveFor(pl)?.css ?? '#ffb98f' : resisted ? '#9ff0ff' : '#ff9aa3', 38);
      this.m.stunFog.keepSharp(stunTxt);
      if (comboTxt) stunTxt.setDepth(20000); // encima del escudo y su estallido
      // se queda más que un texto normal (1,5 s) para que se lea
      this.m.tweens.killTweensOf(stunTxt);
      if (stunOnTop) stunTxt.setAlpha(0.35); // nivel 6, P3: ¡ATURDIDO! opaco (lo importante: la raqueta)
      this.m.tweens.add({ targets: stunTxt, scale: 1, y: h2.y - 22 - lift, duration: 350, ease: 'Back.easeOut' });
      this.m.tweens.add({ targets: stunTxt, alpha: 0, delay: quick ? 500 : 1500, duration: 300, onComplete: () => stunTxt.destroy() }); // nivel 5, P4: 1 s antes
    });
  }

  makeDizzy() {
    const c = this.m.add.container(0, 0).setDepth(4500).setVisible(false);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      c.add(this.m.add.star(Math.cos(a) * 26, Math.sin(a) * 9, 5, 4, 10, 0xffd23f).setStrokeStyle(2, C.outline));
    }
    this.m.tweens.add({ targets: c, angle: 360, duration: 700, repeat: -1 });
    return c;
  }
}
