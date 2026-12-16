/**
 * TEMA: la ULTI EN JUEGO (paso 9): quién la lanzó y a quién (ultiStart, ultiOwner, ultiVictim, ultiLanded, ultiSeenAt), sin ULTI contra ULTI
 *       (ultiBlocked), cuándo se libera (ultiTick, ultiHit, ultiRecovered: suelta el atenuado 'ulti' del árbitro), la aceptación de la del rival
 *       online (ultiAcceptRemote), el aturdido largo (ultiStunOn), la ULTI del rival bot y del compañero (botUlti, allyUlti) y su reinicio al
 *       empezar el punto (resetPointUlti). Movido tal cual desde MatchScene.ts.
 * NO HACE: armar / lanzar / la carrera / el impacto del INFERNO (InfernoCtl), la LEGENDARIA (LegendCtl), los impactos del ESPECIAL y la ULTI
 *          (fireImpact, playerImpact, allyImpact siguen en la escena: son de los dos poderes), la cinemática (m.cine, compartida), las
 *          banderas del golpe en vuelo (infernoFlight…: paso 10).
 * ESTADO PROPIO (private): ultiSeenAt; públicos (la escena los usa por reenvío): ultiOwner, ultiVictim, ultiLanded.
 * ESCRIBE COMPARTIDO: el aturdido del que la recibe, la pelota (bot / compañero), m.inferno; los controles por el árbitro ('ulti').
 * LEE: m.player, m.bot, m.ally, m.ball, m.cineLock, m.infernoFlight…
 * ETAPA del cuadro: 'relojes' (ultiTick). CICLO: resetPointUlti en startPoint.
 * CASOS: usuario ✔ · rival bot ✔ (botUlti) · rival online ✔ (ultiAcceptRemote; net / net2ApplyAction llaman a ultiStart).
 */
import type { MatchScene } from '../../MatchScene';
import { type BallState } from '../../../objects/Ball';
import { project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { INFERNO, INFERNO_CINE } from '../../../logic/InfernoDrive';
import { INFERNO_LOOK, infernoCine, infernoSound, type InfernoElement } from '../../../fx/InfernoFx';
import { ensureElementFx, ultiStunFx } from '../../../fx/elementImpactFx';
import { showInfernoGaze } from '../../../fx/infernoGaze';
import { mirrorX } from '../../../net/mirror';
import { P_X, B_X, clamp, GAZE_END_BEFORE_HIT_MS, INFERNO_PRE_MS } from '../constants';
import type { Who, Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class UltiCtl {
  constructor(private readonly m: MatchScene) {}
  /**
   * ULTI del ALIADO bot (contra bots): con su carga completa (3 puntos de tu equipo) hace la cinemática del INFERNO de su poder (mirada,
   * energía, desplazamiento con sombras) y luego el golpe. Mismas reglas que la del rival (botUlti): sin ULTI contra ULTI. true = la lanzó.
   */
  allyUlti(s: BallState): boolean {
    const a = this.m.ally!;
    const brain = this.m.allyBrain;
    if (!brain || this.ultiBlocked('player') || this.ultiOwner === 'player' || this.m.inferno.armed) return false; // la tuya (o la del rival) en juego: espera
    const m = { ...s, x: mirrorX(s.x), vx: -s.vx };
    const ctx = { playerX: mirrorX(this.m.bot.x), playerY: this.m.bot.y, botX: mirrorX(a.x), botY: a.y };
    if (!brain.wantsUlti(m, ctx)) return false;
    this.ultiStart('player', this.m.bot);
    const el: InfernoElement = this.m.allyKit.inferno;
    const from = { x: a.x, y: a.y };
    const k = brain.ultiMoveToBall;
    const to = { x: clamp(from.x + (s.x - from.x) * k, P_X[0], P_X[1]), y: clamp(from.y + (s.y - from.y) * k, Y_MIN, Y_MAX) };
    if (!a.ch.infernoHold()) a.ch.setCharging(true);
    const sprites = spritesIn(a.ch);
    const dashSt = { sound: false };
    infernoSound.charge(this.m);
    showInfernoGaze(this.m, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.m.gazeY(), this.m.skinOf(a), el);
    this.m.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.m.doubles);
    this.m.cine.start({
      profile: infernoCine(el),
      freeze: this.m.freezeSprites(),
      executor: sprites,
      leadMs: 0,
      focus: () => this.m.cineFocus(a),
      onCancel: () => {
        a.ch.infernoRelease();
        a.ch.setCharging(false);
        this.m.ghosts.clear();
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) a.ch.infernoPre();
        if (e < INFERNO.dash.fromMs) return;
        this.m.infernoDashStep(e, a, from, to, sprites, dashSt, el);
      },
      onHit: () => {
        const at = el === 'default' ? from : to; // (cambio 984) ULTI DEFAULT: no avanza (la pelota llegó a él)
        a.x = at.x;
        a.y = at.y;
        a.ch.setCharging(false); // suelta la pose de espera: el golpe sigue desde la raqueta atrás
        this.m.ghosts.end();
        if (this.m.phase === 'rally' && this.m.lastHitter !== 'player' && a.stun <= 0) {
          const m2 = { ...this.m.ball.s, x: mirrorX(this.m.ball.s.x), vx: -this.m.ball.s.vx };
          this.m.applyAllyShot(brain.planShot(m2, { playerX: mirrorX(this.m.bot.x), playerY: this.m.bot.y, botX: mirrorX(a.x), botY: a.y }, true), true);
        } else a.ch.infernoRelease();
      },
    });
    return true;
  }
  /**
   * (21-11-2026, usuario) NO HAY ULTI CONTRA ULTI: la que se lanza primero queda "en juego" (`ultiOwner`) y la ULTI del otro lado queda
   * BLOQUEADA hasta que el golpe llega (`ultiLanded`) y quien lo recibió recupera su raqueta y deja el aturdido (`ultiVictim`). Se reinicia
   * en cada punto. Ver ultiStart / ultiBlocked / ultiTick.
   */
  ultiOwner: Who | null = null;
  ultiVictim: Actor | null = null;
  ultiLanded = false;
  /** última vez (time.now) que la ULTI en juego estaba en cinemática o en vuelo (si no llega a golpear, se libera sola) */
  private ultiSeenAt = 0;
  /** Empieza una ULTI (la lanza `owner`): desde ya el otro lado no puede lanzar la suya (`victim` = quien la va a recibir). */
  ultiStart(owner: Who, victim: Actor) {
    ensureElementFx(this.m); // (02-12-2026, rendimiento) texturas de viento / hielo listas antes del golpe
    // La ULTI anula un ESPECIAL que viene hacia quien la activa. Antes quedaban humo, rayos o la pelota elemental
    // del SMASH durante la concentración y se mezclaban con la cinemática de la ULTI.
    const returningSmash = this.m.ball.power && !this.m.shot.infernoFlight
      && ((owner === 'player' && this.m.lastHitter === 'bot') || (owner === 'bot' && this.m.lastHitter === 'player'));
    if (returningSmash) {
      this.m.ball.setPower(false);
      this.m.ball.setIgnited(false);
      this.m.ball.setKind('normal');
      this.m.ball.quietFx = false;
      this.m.smoke.clear();
      this.m.elementFx.clear();
      this.m.shot.superFlight = false;
    }
    this.ultiOwner = owner;
    this.ultiVictim = victim;
    this.ultiLanded = false;
    this.ultiSeenAt = this.m.time.now;
  }
  /** El golpe de la ULTI llegó a `a` (aturdido + raqueta fuera): ahora hay que esperar a que recupere la raqueta. */
  private ultiHit(a: Actor) {
    if (!this.ultiOwner) return;
    this.ultiLanded = true;
    this.ultiVictim = a;
  }
  /** ¿El que recibió la ULTI ya recuperó la raqueta y dejó el aturdido? */
  private ultiRecovered(): boolean {
    const v = this.ultiVictim;
    return !v || (!v.racket && v.stun <= 0);
  }
  /** ¿La ULTI de `side` está bloqueada porque el otro lado lanzó la suya primero y su golpe aún no se resolvió? */
  ultiBlocked(side: Who): boolean {
    const o = this.ultiOwner;
    if (!o || o === side) return false;
    if (this.ultiLanded && this.ultiRecovered()) {
      this.ultiOwner = null; // ya recuperó la raqueta: se vuelve a habilitar
      return false;
    }
    return true;
  }
  /** Cada fotograma: la ULTI en juego se libera sola si su golpe no llegó a nadie (fuera, rebote…) o ya se recuperó la raqueta. */
  ultiTick() {
    if (!this.ultiOwner) {
      this.m.ui.release('ulti'); // terminó la ULTI: los controles vuelven a su opacidad (paso 7, C: la que pidan los demás)
      return;
    }
    if (this.m.cineLock || this.m.shot.infernoFlight) this.ultiSeenAt = this.m.time.now;
    else if (this.ultiLanded) {
      if (this.ultiRecovered()) this.ultiOwner = null;
    } else if (this.m.time.now - this.ultiSeenAt > 1000) this.ultiOwner = null;
  }
  /**
   * Llegó la ULTI del rival (red) mientras tengo la mía: si la mía ya salió y está en vuelo, la suya no vale (salió primero la mía). Si las dos
   * salieron a la vez (se cruzaron por la red), gana la del ANFITRIÓN: el invitado cancela la suya (sigue armada y con su carga) y muestra la del
   * anfitrión; el anfitrión ignora la del invitado. true = se muestra la del rival.
   */
  ultiAcceptRemote(): boolean {
    if (this.ultiOwner !== 'player') return true;
    if (this.m.net?.role === 'host' || !this.m.cineLock) return false;
    if (this.m.legend) this.m.legendCancel();
    else this.m.cine.cancel();
    this.ultiOwner = null;
    return true;
  }
  /** ULTI de RAYO / VIENTO: el aturdido lleva encima su efecto (electrocutado / remolino) mientras dura. */
  ultiStunOn(a: Actor, ms: number) {
    this.ultiHit(a); // el golpe de la ULTI llegó: la del otro lado se habilita cuando `a` recupere la raqueta
    ultiStunFx(this.m, this.m.shot.infernoEl, () => {
      if (a.vanished || a.launched) return null; // ya salió volando: su efecto de aturdido se va con él
      const f = project(a.x, a.y);
      return { x: f.sx, y: f.sy, headY: this.m.headPos(a).y };
    }, ms);
  }
  /** (paso 4) reinicio: ULTI / INFERNO: libres otra vez, sin vuelo ni víctima, controles con su opacidad normal. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  resetPointUlti() {
    this.m.inferno.onPointStart();
    this.m.shot.infernoFlight = false;
    this.ultiOwner = null; // punto nuevo: las dos ULTIS vuelven a estar libres
    this.m.ui.release('ulti');
    this.ultiVictim = null;
    this.ultiLanded = false;
  }
  /**
   * ULTI del rival (BOT): con la carga completa y buen contacto, en vez del golpe normal hace la cinemática del
   * INFERNO (mirada, energía, desplazamiento con sombras) y luego el golpe con la esfera de fuego. true = la lanzó
   * (el golpe lo da la cinemática al terminar).
   */
  /** `force` (27-11-2026, nivel 6 guiado): la lanza sí o sí (sin desbloqueo, sin su decisión ni el bloqueo de ULTI contra ULTI) */
  botUlti(s: BallState, force = false): boolean {
    if (!force && !this.m.botAbilityUnlocked('ulti')) return false;
    if (this.m.cineLock || this.m.phase !== 'rally' || this.m.serveLock) return false; // sin ULTI en el resto del saque
    if (!force && this.ultiBlocked('bot')) return false; // sin ULTI contra ULTI: tu ULTI salió primero y el rival espera a recuperar la raqueta
    const bt = this.m.bot;
    const ctx = { playerX: this.m.player.x, playerY: this.m.player.y, botX: bt.x, botY: bt.y };
    if (this.m.rivalSpecialLimit) return false; // 2v2 online: el compañero ya lanzó un especial en este punto (contra bots no hay límite)
    if (!force && !this.m.brain.wantsUlti(s, ctx)) return false;
    if (this.m.doubles) this.m.rivalSpecialUsed = true;
    this.ultiStart('bot', this.m.player);
    // su carga visible (botChargeTick) se apaga ya: la escena se congela durante la cinemática
    this.m.rivalChargeT = 0;
    this.m.rivalChargeFx(0);
    this.m.rivalChargeSprite.hide();
    const skin = this.m.skinOf(bt); // (19-11-2026) el personaje de ESTE rival (en el 2v2 los dos rivales son distintos)
    const el: InfernoElement = this.m.botKit.inferno; // su kit (ai/botKit.ts): Mai = hielo, Nxo = fuego
    const from = { x: bt.x, y: bt.y };
    // se acerca a la pelota durante el desplazamiento (como el jugador), sin salir de su zona
    const k = this.m.brain.ultiMoveToBall;
    const to = { x: clamp(from.x + (s.x - from.x) * k, B_X[0], B_X[1]), y: clamp(from.y + (s.y - from.y) * k, Y_MIN, Y_MAX) };
    if (!bt.ch.infernoHold()) bt.ch.setCharging(true);
    const sprites = spritesIn(bt.ch);
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this.m);
    showInfernoGaze(this.m, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.m.gazeY(), skin, el);
    this.m.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.m.doubles);
    // 2v2 online (host): el compañero ve la misma cinemática del bot (mismo guion; la posición final va en `tx` / `ty`)
    if (this.m.net2host) this.m.net?.sendAction('inferno-cine', { a: this.m.rivalActors.indexOf(bt) + 1, x: from.x, y: from.y, tx: to.x, ty: to.y, ms: INFERNO_CINE.hitAtMs, power: el });
    this.m.cine.start({
      profile: infernoCine(el),
      freeze: this.m.doubles ? this.m.freezeSprites() : [...sprites, ...spritesIn(this.m.player.ch)],
      executor: sprites,
      leadMs: 0,
      focus: () => this.m.cineFocus(bt),
      onCancel: () => {
        bt.ch.infernoRelease();
        bt.ch.setCharging(false);
        this.m.ghosts.clear();
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) bt.ch.infernoPre();
        if (e < D.fromMs) return;
        this.m.infernoDashStep(e, bt, from, to, sprites, dashSt, el);
      },
      onHit: () => {
        const at = el === 'default' ? from : to; // (cambio 984) ULTI DEFAULT: no avanza (la pelota llegó a él)
        bt.x = at.x;
        bt.y = at.y;
        bt.ch.setCharging(false); // suelta la pose de espera: el golpe sigue desde la raqueta atrás
        this.m.ghosts.end();
        if (this.m.phase === 'rally' && this.m.lastHitter !== 'bot' && bt.stun <= 0) this.m.botHit(true, el);
        else bt.ch.infernoRelease();
      },
    });
    return true;
  }
}

