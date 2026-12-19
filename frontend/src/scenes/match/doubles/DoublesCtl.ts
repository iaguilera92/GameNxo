/**
 * TEMA: 2v2 sin red: la formación y el movimiento del aliado y del rival que no recibe (doublesTick, doublesCover,
 * doublesBallRef, allyMove), el DEFENSIVO del aliado (allyDefensiveCheck, allyDefensive), su golpe (allyCanHit, allyHit,
 * applyAllyShot, allyUlti, allyImpact) y el tiro del aliado en la intro (keepIntroAllyShotIn). Movido tal cual desde MatchScene.ts.
 * NO HACE: la red 2v2 (net2*: siguen en la escena hasta el paso de la red), quién saca en 2v2 (allyServes, net2ServerIsHost), crear los
 * actores del 2v2 (resetMatchDoubles / create).
 * ESTADO PROPIO (private): allyDefKey. Siguen en la escena: ally, allyDash, allyDashBall, allyCover, rivalCover, rivalBrains, serveFormation.
 * ESCRIBE COMPARTIDO: los actores del 2v2 (posición, golpe), la pelota al golpear el aliado, m.state (botes), m.allyDash*, m.rivalCover.
 * LEE: m.ally, m.player, m.bot, m.rivalActors, m.ball, m.phase, m.net.
 * ETAPA del cuadro: apoyo (stageSupport -> doublesTick). CICLO: por partido de 2v2.
 * CASOS: usuario ✔ (su aliado) · rival bot ✔ (el rival que no recibe) · rival online — (net2*, en la escena).
 */
import type { MatchScene } from '../../MatchScene';
import { COURT, HIT_RANGE, KNOCKBACK_DIST, NET_X, GRAVITY, PLAYER_SPEED, SERVE, SHOT_SPEED } from '../../../config';
import { type BallState, type NetCrossing, aimDipShot, aimShot, isInCourt, stepBall } from '../../../objects/Ball';
import { BotBrain } from '../../../ai/BotBrain';
import { coverY, homeY as doublesHomeY, smoothToward } from '../../../ai/doublesPositioning';
import { COMBO, applyComboSpin, type PrecisionTarget } from '../../../logic/Combo';
import { VIEW, project } from '../../../view/projection';
import { smashCineEnabled, spritesIn } from '../../../fx/SmashCinematic';
import { smashCine } from '../../../fx/smashFx';
import { infernoImpactFx, infernoShake, infernoSound } from '../../../fx/InfernoFx';
import { POWER_IMPACT, type PowerKind, stunMsFor } from '../../../logic/PowerImpact';
import { powerImpactFx } from '../../../fx/ImpactFx';
import { mirrorX } from '../../../net/mirror';
import { dashSfx, sfx } from '../../../fx/sfx';
import { SPECIAL_IMPACT_HOLD_MS, SPECIAL_HOLD_FRAME, BOT_DASH_REACH, SERVICE_LINE_K, DEF_HOLD_DEPTH, BOT_WIDE_RUN, ALLY_DASH, LAT_C, P_X, B_X, DOUBLES_NET_GAP, rand, clamp, OVERHEAD_Z, NET_ZONE_X, BOT_LOB_MAX_STRETCH, FLIGHT_MAX_S, BOT_FLAT } from '../constants';
import { type Actor } from '../types';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';

export class DoublesCtl {
  constructor(private readonly m: MatchScene) {}
  /** pelota (golpe del punto) para la que el aliado ya decidió si usa su DEFENSIVO */
  private allyDefKey = '';
  /** lateral de referencia de la pelota para colocarse: dónde va a caer (en cualquier campo) o, sin bote previsto, dónde está */
  doublesBallRef(): number {
    const s = this.m.ball.s;
    if (this.m.phase !== 'rally') return LAT_C + (s.y - LAT_C) * 0.5;
    const land = s.vx < 0 ? this.m.landingMine() : this.m.predictLanding();
    return land ? land.y : s.y;
  }
  /** lateral donde cubre `self`, compañero de `mate` (suavizado: no copia al instante cada paso del otro) */
  doublesCover(cov: { y: number; side: -1 | 0 | 1 }, self: Actor, mate: Actor, ref: number, dt: number) {
    const c = coverY(mate.y, ref, { top: LAT_C - HALF_W, bottom: LAT_C + HALF_W }, cov.side);
    cov.side = c.side;
    cov.y = Number.isFinite(cov.y) ? smoothToward(cov.y, c.y, dt) : self.y;
    return clamp(cov.y, Y_MIN + 40, Y_MAX - 40);
  }

  /**
   * 2v2: cada fotograma mueve al aliado y al rival que no recibe (el activo lo mueve su cerebro, como siempre). FORMACIÓN "uno arriba, uno atrás":
   * si el que recibe / el jugador está atrás, su compañero sube a la red; si está en la red, el compañero cubre el fondo.
   * EN LATERAL ya no se pone en el espejo del otro (si ibas pegado a un lado, el aliado se iba pegado al otro y nadie
   * cubría el medio; al medio, los dos quedaban encimados): la pareja se corre junta hacia la pelota y cada uno cubre su mitad (coverY).
   * El rival que acaba de golpear vuelve al centro de SU mitad, no al medio de la cancha (homeY).
   */
  doublesTick(dt: number) {
    const ally = this.m.ally;
    if (!ally) return;
    const s = this.m.ball.s;
    const live = (this.m.phase === 'rally' || this.m.phase === 'serve' || this.m.phase === 'toss') && !this.m.entering;
    const calm = live; // antes llevaba "&& phase !== 'pointover'", que aquí nunca se cumplía (live ya exige rally, serve o toss)
    const ref = calm && !this.m.serveReceiver ? this.doublesBallRef() : LAT_C;
    const allyServeSpot = this.m.serveReceiver && this.m.serveFormation.get(ally);
    // --- aliado: va a la pelota si le cae más cerca que a ti; si no, cubre su mitad (en la red si tú estás atrás)
    const allyNet = this.m.player.x < NET_X - 250;
    let ax = allyNet ? NET_X - DOUBLES_NET_GAP : COURT.left + 60;
    if (!calm) this.m.allyCover.y = NaN; // al volver a jugar, empieza desde donde está
    let ay = ally.y;
    let chase = false;
    if (allyServeSpot) {
      const target = this.m.serveReturnTarget(ally, PLAYER_SPEED * 0.85) ?? allyServeSpot;
      ax = target.x;
      ay = target.y;
    } else if (calm) {
      ay = this.doublesCover(this.m.allyCover, ally, this.m.player, ref, dt);
    }
    if (!this.m.serveReceiver && this.m.phase === 'rally' && this.m.lastHitter !== 'player' && s.vx < 0 && s.x < NET_X + 60) {
      const land = this.m.landingMine();
      if (land && this.m.lobOwner !== this.m.player && Math.abs(land.y - ally.y) < Math.abs(land.y - this.m.player.y) - 10) {
        ax = clamp(land.x - 12, P_X[0], P_X[1]);
        ay = clamp(land.y, Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN); // también la pelota abierta
        chase = true;
      }
    }
    // el ALIADO bot que SACA no se mueve de su sitio de saque mientras se prepara / lanza (antes seguía en espejo al
    // jugador y se le veía subir o bajar de su fila)
    const allyServing = this.m.allyServes && (this.m.phase === 'serve' || this.m.phase === 'toss');
    if (!this.m.allyRemote) {
      // ESTADOS del aliado bot: el aturdido corre aquí (antes no bajaba nunca), sus recargas también, y sin raqueta
      // (ULTI recibida) va a buscarla en vez de cubrir
      if (ally.stun > 0) ally.stun -= dt;
      if (this.m.phase !== 'intro' && this.m.phase !== 'over') this.m.allyBrain?.tickCooldowns(this.m.serveCooldownFrozen ? 0 : dt);
      if (ally.racket && calm) {
        ax = ally.racket.x;
        ay = ally.racket.y;
      } else if (chase) this.allyDefensiveCheck(ax, ay);
    }
    const allyBusy = ally.stun > 0 || ally.vanished || !!ally.launched; // aturdido, en pleno DESTELLO o volando ¡A LAS ESTRELLAS!: no se mueve
    if (this.m.allyRemote) {
      /* el compañero humano lo mueve su teléfono (net2Tick) */
    } else if (this.m.netBotFly?.actor === ally) {
      this.m.netRemotePowers.netBotFlyTick(dt); // su SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE: su recorrido manda
    } else if (allyServing || (allyBusy && !this.m.entering)) {
      ally.ch.setMoving(false, 0);
    } else if (this.m.entering) {
      /* ENTRADA: la caminata la lleva entranceWalk (antes aquí se le paraba en cada fotograma y no caminaba) */
    } else if (calm) this.allyMove(ax, ay, dt);
    else ally.ch.setMoving(false, 0);
    this.m.updateFacing(ally);
    // --- el rival que NO recibe: sube a la red si el que recibe está atrás; si no, cubre el fondo. Su cerebro lleva su sitio de espera (homeX) para volear
    const other = this.m.otherRival();
    // (19-12-2026) 2v2 online: un rival humano (equipo B) lo mueve su teléfono (Net2Ctl.net2Tick)
    if (other && !this.m.net2Ctl.rivalIsRemote(other)) {
      const idx = this.m.rivalActors.indexOf(other);
      const serveSpot = this.m.serveReceiver && this.m.serveFormation.get(other);
      const otherNet = this.m.bot.x > NET_X + 250;
      if (this.m.rivalCover.who !== other || !calm) this.m.rivalCover = { y: NaN, side: 0, who: other }; // cambió quién cubre: empieza donde está
      const oy = serveSpot ? serveSpot.y : calm ? this.doublesCover(this.m.rivalCover, other, this.m.bot, ref, dt) : other.y;
      const ob = this.m.rivalBrains[idx];
      ob.ai.homeX = otherNet ? NET_X + DOUBLES_NET_GAP : null;
      // tras golpear, cada rival vuelve al centro de SU mitad (BotBrain.onShot usa ai.home), no al medio de la cancha
      const lane = { top: LAT_C - HALF_W, bottom: LAT_C + HALF_W };
      this.m.brain.ai.homeY = doublesHomeY(this.m.bot.y, other.y, lane);
      ob.ai.homeY = doublesHomeY(other.y, this.m.bot.y, lane);
      // ESTADOS del rival que no recibe: su aturdido y sus recargas siguen corriendo (antes solo corrían con la pelota
      // para él: BotBrain.tick) y, sin raqueta, va a buscarla
      if (other.stun > 0) other.stun -= dt;
      if (this.m.phase !== 'intro' && this.m.phase !== 'over') ob.tickCooldowns(this.m.serveCooldownFrozen ? 0 : dt);
      const busy = other.stun > 0 || other.vanished || !!other.launched;
      if (this.m.entering) {
        /* ENTRADA: camina con entranceWalk (no se le para) */
      } else if (this.m.netBotFly?.actor === other) {
        /* en pleno DEFENSIVO (SOMBRA / SUPERSALTO…): su recorrido manda (netBotFlyTick) */
        this.m.netRemotePowers.netBotFlyTick(dt);
      } else if (busy) other.ch.setMoving(false, 0);
      else if (calm && other.racket) this.m.followTo(other, other.racket.x, other.racket.y, dt, this.m.rivalBrains[idx].ai.speed, [B_X[0], B_X[1]]);
      else if (calm) this.m.followTo(other, serveSpot ? serveSpot.x : otherNet ? NET_X + DOUBLES_NET_GAP : COURT.right + 40, oy, dt, PLAYER_SPEED * 0.8, [B_X[0], B_X[1]]);
      else other.ch.setMoving(false, 0);
      this.m.updateFacing(other);
    }
  }
  /** Mueve al aliado bot hacia (tx, ty): a su paso de siempre o, con su DASH en curso, al sprint (con sus 3 sombras, como el del rival). */
  allyMove(tx: number, ty: number, dt: number) {
    const a = this.m.ally!;
    const d = this.m.allyDash;
    const yr: [number, number] = [Y_MIN - BOT_WIDE_RUN, Y_MAX + BOT_WIDE_RUN]; // sale de la cancha a por la pelota abierta, como el rival
    if (!d) {
      this.m.followTo(a, tx, ty, dt, PLAYER_SPEED * 0.85, [P_X[0], P_X[1]], yr);
      return;
    }
    d.t += dt;
    this.m.followTo(a, tx, ty, dt, PLAYER_SPEED * 0.85 * ALLY_DASH.mult, [P_X[0], P_X[1]], yr);
    if (d.ghosts < 3 && d.t >= 0.09 * (d.ghosts + 1)) {
      this.m.view.renderActorPose(a);
      this.m.dashFx.ghost(a.ch, d.ghosts, a.ch.depth);
      d.ghosts++;
    }
    const near = Math.hypot(tx - a.x, ty - a.y) <= ALLY_DASH.landDist;
    if (d.t >= ALLY_DASH.time || near) {
      this.m.allyDash = null;
      a.ch.setSprint(false, ty - a.y, near); // llegó: frenada de la hoja; cortado lejos: sigue corriendo
    }
  }

  /**
   * DEFENSIVO del ALIADO bot: una vez por pelota, si va a por ella y a su paso no llega a tiempo (misma regla que el
   * rival: BotBrain DASH_AI.needS) y su DEFENSIVO está listo, lo usa. Nunca en el saque y su resto, sin raqueta, aturdido ni desaparecido.
   */
  allyDefensiveCheck(tx: number, ty: number) {
    const a = this.m.ally!;
    const brain = this.m.allyBrain;
    const key = `${this.m.score.played}-${this.m.shotsThisPoint}`;
    if (this.allyDefKey === key) return;
    // como el tuyo y el del rival: no antes de que la pelota pase DEF_HOLD_DEPTH hacia tu línea de saque (se decide al llegar ahí)
    if (this.m.ball.s.x > NET_X - (NET_X - COURT.left) * SERVICE_LINE_K * DEF_HOLD_DEPTH) return;
    this.allyDefKey = key;
    this.m.allyDashBall = false; // pelota nueva: el DEFENSIVO de la anterior ya no cuenta
    if (!brain || !this.m.doublesOffline || this.m.serveLock || a.racket || a.stun > 0 || a.vanished || this.m.netBotFly || this.m.allyDash || !brain.dashReady) return;
    if (Math.hypot(tx - a.x, ty - a.y) / (PLAYER_SPEED * 0.85) <= ALLY_DASH.needS) return; // llega a su paso
    brain.useDash();
    this.m.allyDashBall = true;
    this.allyDefensive({ x: tx, y: ty });
  }

  /** El aliado lanza SU DEFENSIVO (allyKit) hacia `to`: DASH (sprint), DESTELLO o SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE (los del rival bot). */
  allyDefensive(to: { x: number; y: number }) {
    const a = this.m.ally!;
    const kind = this.m.allyKit.defensive;
    if (kind === 'blink') return this.m.botDriver.botBlink(a, to, P_X);
    if (kind === 'shadow' || kind === 'jump' || kind === 'skate') return this.m.botDriver.botFly(kind, a, to, P_X);
    a.ch.setSprint(true, to.y - a.y);
    const h = this.m.headPos(a);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#8fd0ff', 26);
    this.m.hitFxCtl.dustFx(a.x, a.y);
    const p = project(a.x, a.y);
    this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, a.ch.depth);
    sfx(this.m, dashSfx(this.m.allyKit.smash));
    this.m.allyDash = { t: 0, ghosts: 0 };
  }

  /** ¿El aliado devuelve esta pelota? (tú tienes prioridad: si tú llegas, golpeas tú) */
  allyCanHit(s: BallState) {
    const a = this.m.ally;
    if (!this.m.doubles || !a || this.m.allyRemote || a.stun > 0 || a.vanished || a.racket) return false;
    // resto del SAQUE: solo el del cuadro cruzado (si eres tú, el aliado no la toca; si es él, la devuelve aunque tú estés cerca)
    if (this.m.serveReceiver === this.m.player) return false;
    // llegaste tú primero al círculo del globo: es tuyo (salto o ESPECIAL), el aliado no la toca
    if (this.m.lob.state.active && this.m.lob.state.receiver === 'player' && this.m.lobOwner === this.m.player) return false;
    // con su DEFENSIVO usado para esta pelota llega un poco más lejos (como el rival bot: BOT_DASH_REACH)
    const reach = this.m.inReach(a, s) || (this.m.allyDashBall && this.m.inReach(a, s, HIT_RANGE * BOT_DASH_REACH));
    if (this.m.serveReceiver === a) return reach;
    return reach && !this.m.inReach(this.m.player, s);
  }

  /**
   * El aliado devuelve con el MISMO cerebro de los bots (BotBrain.planShot) pero en coordenadas espejadas: la pelota y los rivales se ven "como si el
   * aliado fuera el rival de arriba". El plan (tx, ty) se desespeja. Elige profundo, cruzado, dejada…; sin ESPECIAL ni ULTI (por ahora).
   */
  allyHit() {
    const a = this.m.ally!;
    const s = this.m.ball.s;
    const brain = this.m.allyBrain;
    a.ch.facing = s.y > a.y ? 1 : -1;
    // contra bots el aliado usa su ULTI y su ESPECIAL en cuanto puede (sus recargas: BotBrain.eager), con las reglas de
    // siempre: nunca en el saque y su resto, ni en plena cinemática, ni ULTI contra ULTI (ultiBlocked)
    const abilities = this.m.doublesOffline && !!brain && !this.m.serveLock && !this.m.cineLock && this.m.phase === 'rally';
    if (abilities && this.allyUlti(s)) return;
    if (brain) {
      const m = { ...s, x: mirrorX(s.x), vx: -s.vx };
      const power = abilities && brain.smashReady;
      const shot = brain.planShot(m, { playerX: mirrorX(this.m.bot.x), playerY: this.m.bot.y, botX: mirrorX(a.x), botY: a.y }, false, !power, power);
      // ESPECIAL del aliado: la misma cinemática que el tuyo y el del rival (partido congelado, foco en él); el golpe sale al terminar
      if (shot.power && smashCineEnabled()) {
        const lead = a.ch.swing(true, false, false, false, true, false, true);
        this.m.cine.start({
          profile: smashCine(this.m.allyKit.smash),
          freeze: this.m.freezeSprites(),
          executor: spritesIn(a.ch),
          leadMs: Math.min(lead, 150),
          windup: a.ch.specialCineWindup(),
          focus: () => this.m.smashImpact.cineFocus(a),
          onHit: () => {
            if (this.m.phase === 'rally' && this.m.lastHitter !== 'player') this.applyAllyShot(shot, false);
          },
        });
        return;
      }
      this.applyAllyShot(shot, false);
      return;
    }
    // sin cerebro (no debería pasar): un golpe normal al campo rival
    const ty = LAT_C + clamp((this.m.bot.y > LAT_C ? -1 : 1) * rand(0.25, 0.85), -1, 1) * (HALF_W - 28);
    // tx en coordenadas espejadas, como las del cerebro (applyAllyShot lo pasa al campo rival)
    this.applyAllyShot({ tx: NET_X - (NET_X - COURT.left) * rand(0.55, 0.9), ty, speed: SHOT_SPEED * rand(0.88, 1.0), kind: 'normal', margin: 18, intent: 'normal', quality: 1 }, false);
  }

  /**
   * Aplica el golpe del ALIADO ya decidido (`shot` en coordenadas espejadas de BotBrain.planShot). Con `power`: su ESPECIAL (bola de su
   * poder); con `ulti`: su ULTI (esfera de su poder, como la del rival: applyBotShot). Para el rival es un golpe de tu equipo ('player'):
   * su ESPECIAL / ULTI le revienta igual que el tuyo (fireImpact) y sin raqueta lo manda ¡A LAS ESTRELLAS!
   */
  applyAllyShot(shot: ReturnType<BotBrain['planShot']>, ulti: boolean, comboRelease?: { target?: PrecisionTarget }) {
    if (this.m.comboPause) return;
    const a = this.m.ally!;
    const s = this.m.ball.s;
    if (this.m.netBotFly?.actor === a) this.m.netRemotePowers.netEndBotFly(true); // golpea: su SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE termina ya en el punto
    const power = !!shot.power;
    const readyCombo = !ulti && !power ? this.m.remoteComboCtl.readyBotCombo(a) : undefined;
    if (readyCombo && !comboRelease && this.m.remoteComboCtl.startBotCombo(a, readyCombo, (target) => this.applyAllyShot(shot, ulti, { target }))) return;
    const combo = comboRelease ? readyCombo : undefined;
    const target = comboRelease?.target;
    if (combo) shot = this.m.remoteComboCtl.releaseBotCombo(a, combo, shot, target && { x: mirrorX(target.x), y: target.y });
    const el = this.m.allyKit.inferno;
    const volley = this.m.bounces === 0 && a.x >= NET_ZONE_X;
    const ultiOver = ulti && s.z > OVERHEAD_Z;
    const fxDelay = combo === 'agility' && a.ch.releaseComboAgility() ? 0
      : a.ch.swing(power, ultiOver, ultiOver, !power && volley, false, !!combo && combo !== 'agility', power && !ulti);
    if (power && !ulti) a.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS);
    s.z = Math.max(s.z, 22);
    const tx = mirrorX(shot.tx);
    const ty = shot.ty;
    const speed = shot.speed * this.m.pointsCtl.rallyRushK(shot.kind);
    aimShot(s, tx, ty, speed, shot.margin, !combo && (shot.kind === 'lob' || !power) ? BOT_LOB_MAX_STRETCH : Infinity);
    if (shot.kind !== 'lob' && !power && !combo) {
      const apex = () => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
      for (let sp = speed; apex() > BOT_FLAT.apex && sp < speed * BOT_FLAT.maxSpeed;) {
        sp = Math.min(speed * BOT_FLAT.maxSpeed, sp * 1.06);
        aimShot(s, tx, ty, sp, shot.margin, BOT_LOB_MAX_STRETCH);
      }
    }
    if (combo === 'strength') this.m.flattenShot(s, tx, ty, speed, shot.margin);
    if (combo === 'spin') applyComboSpin(s, { x: tx, y: ty }, COMBO.effectiveness(0));
    if ((combo || power) && shot.kind !== 'lob' && shot.kind !== 'drop') this.m.oneBounce(s, tx); // (usuario) un solo bote
    if (this.m.intro2v2) this.keepIntroAllyShotIn(tx, ty);
    if (power && !ulti) this.m.smashImpact.setSmashFlight(this.m.allyKit.smash);
    this.m.ball.setPower(power);
    this.m.ball.setKind(shot.kind);
    if (combo) this.m.remoteComboCtl.botComboContact(a, combo, fxDelay);
    const wasApplying = this.m.netApplying;
    this.m.netApplying = true; // el golpe del BOT aliado no se envía como golpe mío
    this.m.hitsCtl.recordHit('player', this.m.allyDashBall, a);
    this.m.comboCtl.comboCharge(a, power || ulti ? 'ability' : this.m.allyDashBall ? 'defensive' : shot.dropZero ? 'dropZero' : 'normal');
    this.m.netApplying = wasApplying;
    this.m.state.setBounces(0, 'applyAllyShot');
    // (19-12-2026) 2v2 online: el golpe del bot que juega por mi compañero (se fue) lo ven los rivales humanos (a = 3 = mi compañero)
    if (this.m.net2host) {
      this.m.shot.setNetHit({ defensive: this.m.allyDashBall });
      this.m.shot.setNetHitPending(true);
      this.m.shot.setNetHitA(3);
    }
    this.m.allyDashBall = false;
    this.m.ai.onPlayerHit(power);
    this.m.hitFxCtl.hitFxAt(fxDelay, s.x, s.y, s.z, power, 0.15, ulti, ulti ? el : power ? this.m.allyKit.smash : undefined);
    const h = this.m.headPos(a);
    if (ulti) {
      // ULTI: esfera de su poder en vuelo, explosión, sacudida y sonido (los mismos que la del rival y la tuya)
      this.m.shot.launchInfernoBall(el);
      this.m.fire.setElement(el);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this.m, b.sx, b.sy, b.s, el);
      infernoShake(this.m);
      infernoSound.impact(this.m, el);
      this.m.ball.quietFx = true;
    } else if (power) this.m.popText(h.x, h.y - 10, 'ESPECIAL', '#8fd0ff', 28);
  }
  // vive en match/powers/UltiCtl.ts; reenvío con el mismo nombre (se borra en el paso 15)
  allyUlti(s: BallState): boolean {
    return this.m.ultiCtl.allyUlti(s);
  }

  /**
   * IMPACTO al ALIADO bot (contra bots): alcanza el ESPECIAL o la ULTI del rival. Como el tuyo (playerImpact): devolución floja (globo al
   * campo rival), retroceso y aturdido; la ULTI además le hace volar la raqueta y tiene que ir a buscarla (doublesTick). Sin niebla ni vibración
   * (eso es solo del usuario).
   */
  allyImpact() {
    const s = this.m.ball.s;
    const a = this.m.ally!;
    if (this.m.netBotFly?.actor === a) this.m.netRemotePowers.netEndBotFly(true);
    const kind: PowerKind = this.m.shot.infernoFlight ? 'inferno' : 'smash';
    const comboResist = this.m.time.now < (this.m.comboBotResistUntil.get(a) ?? 0);
    const stunMs = stunMsFor(kind) * (comboResist ? COMBO.resistStunFactor : 1);
    const blocked = kind === 'smash' && comboResist && this.m.smashImpact.playComboBlock(a, stunMs);
    const feet = project(a.x, a.y);
    const head = this.m.headPos(a);
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: feet.sx, sy: (feet.sy + head.y) / 2 };
    this.m.stunFog.keepNew(new Set(this.m.children.list), 900);
    if (!blocked) powerImpactFx(this.m, kind, at.sx, at.sy, feet.s, kind === 'inferno' ? this.m.shot.infernoEl : this.m.smashFlightEl, kind === 'inferno' ? feet.sy : undefined);
    // la bola de la ULTI se acaba en el impacto (como en fireImpact)
    this.m.shot.endInfernoBall();
    this.m.ball.quietFx = false;
    this.m.fire.clear();
    this.m.allyDash = null;
    // devolución débil: GLOBO al centro del campo rival (genera su círculo del SMASH)
    const tx = NET_X + (COURT.right - NET_X) * rand(0.45, 0.7);
    const ty = LAT_C + rand(-0.5, 0.5) * HALF_W;
    s.z = Math.max(s.z, 22);
    this.m.smashableLob(s, tx, ty);
    if (this.m.intro2v2) this.keepIntroAllyShotIn(tx, ty);
    this.m.ball.setPower(false);
    this.m.ball.setKind('lob');
    const wasApplying = this.m.netApplying;
    this.m.netApplying = true;
    this.m.hitsCtl.recordHit('player', false, this.m.intro2v2 ? a : undefined);
    this.m.netApplying = wasApplying;
    this.m.state.setBounces(0, 'allyImpact');
    this.m.allyDashBall = false;
    this.m.ai.onPlayerHit(false);
    a.stun = stunMs / 1000;
    this.m.tweens.killTweensOf(a);
    a.squat = undefined;
    if (!blocked) this.m.tweens.add({ targets: a, x: clamp(a.x - KNOCKBACK_DIST, P_X[0], P_X[1]), duration: POWER_IMPACT.knockback.ms, ease: 'Cubic.easeOut' });
    if (!blocked && !a.ch.impactStun(kind, stunMs, kind !== 'inferno')) {
      a.ch.swing();
      this.m.tweens.add({ targets: a.ch.rig, angle: { from: -POWER_IMPACT.recoilDeg * a.ch.facing, to: 0 }, duration: stunMs, ease: 'Elastic.easeOut' });
    }
    void head;
    if (!blocked) this.m.time.delayedCall(POWER_IMPACT.knockback.ms * 0.85, () => this.m.sys.isActive() && this.m.stunPop(a, '¡ATURDIDO!', '#ff9aa3')); // tras el empujón
    if (kind === 'inferno') {
      this.m.smashImpact.ultiStunOn(a, stunMs);
      this.m.racketCtl.loseRacket(a);
    }
  }

  /** Corrige el vuelo del compañero del nivel 11 si pega en la red o el primer bote sería malo. */
  keepIntroAllyShotIn(tx: number, ty: number, serve = false) {
    const s = this.m.ball.s;
    const flight = { ...s };
    const crossing: NetCrossing = { y: 0 };
    const dt = 1 / 120;
    for (let t = 0; t < FLIGHT_MAX_S; t += dt) {
      const event = stepBall(flight, dt, crossing);
      if (event === 'net' || (serve && (crossing.clearance ?? Infinity) <= SERVE.letBand)) break;
      if (event === 'bounce') {
        const inBounds = serve ? this.m.serveFlow.inServiceBox(flight.x, flight.y) : isInCourt(flight.x, flight.y, true);
        if (flight.x > NET_X && inBounds) return;
        break;
      }
    }
    // Conserva el destino y el efecto lateral al rehacer la trayectoria con caída tras la red.
    const duration = clamp((tx - s.x) / s.vx, 0.6, 1.4);
    const ay = s.ay;
    aimDipShot(s, tx, ty - 0.5 * (ay ?? 0) * duration * duration, duration, 24);
    s.ay = ay;
  }
}
