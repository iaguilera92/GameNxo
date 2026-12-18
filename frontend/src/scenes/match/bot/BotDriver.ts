/**
 * TEMA: el rival bot: ir a la pelota (steerBotToBall, predictBotMeet, rivalContact / rivalChasesOutside), su golpe (botHit,
 * applyBotShot, botSmashRoll), su saque (planBotServe), su tiro cargado (botChargeTick), sus DEFENSIVOS (botFly, botBlink,
 * sendBotDefensive, botDefensiveEta, botDefHeld / botHoldReachable: la pelota retenida), su SUPER SMASH (showBotSuperSmash), qué
 * poderes tiene (botAbilityUnlocked) y el LOG del DEFENSIVO (botDefLog*, solo localhost). Movido tal cual desde MatchScene.ts.
 * NO HACE: el cuadro del rival (stageRival sigue en la escena: ahí se cambia y se restaura ai.speed, no partirlo), su remate
 * (BotRemateCtl.ts), su COMBO (combo/RemoteComboCtl.ts), su ULTI (powers/UltiCtl.ts), su estirada del duelo (duel/DuelCtl.ts).
 * ESTADO PROPIO (private): botHoldUntil, botHoldBall, botDefLogHead, botRollKey, botRollWant, botChargeKey / Used / Still / Move.
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): botHitsPoint, botServeFaultPlanned, rivalSpecialUsed.
 * ESCRIBE COMPARTIDO: m.bot (posición, golpe), la pelota al golpear el bot, m.state (botes, saque, por sus setters), m.shot, m.botRunTo,
 * m.botDefTrace, m.botSuperSmashAt, m.botServeFaultPlanned; la red (en 2v2 el host manda los bots).
 * LEE: m.ball, m.player, m.ai, m.brain, m.phase, m.net, m.tut (ganchos del tutorial).
 * ETAPA del cuadro: rival (stageRival llama a steerBotToBall, botHit, botChargeTick…). CICLO: por golpe / punto.
 * CASOS: usuario — · rival bot ✔ · rival online — (en red el rival es el otro teléfono; en 2v2 los bots del host).
 */
import type { MatchScene } from '../../MatchScene';
import { devLog, devLogOn } from '../../../debug/devLog';
import { COURT, DEFENSIVE_CONTACT_Z, HIT_MAX_Z, HIT_RANGE, NET_X, GRAVITY, SERVE, BOT_SERVE, SHOT_SPEED, SMASH_SPEED_MULT } from '../../../config';
import { type BallState, aimShot, aimNoLob, clearsNet, isInCourt, stepBall } from '../../../objects/Ball';
import { Character, lookForSkin, playerLook } from '../../../objects/Character';
import { BotBrain } from '../../../ai/BotBrain';
import { BOT_PRODUCTION } from '../../../ai/botProduction';
import { getProfile } from '../../../logic/Profile';
import { COMBO, applyComboSpin, type PrecisionTarget } from '../../../logic/Combo';
import { getPlayer } from '../../../domain/playerStore';
import { VIEW, project } from '../../../view/projection';
import { SMASH_CINE, smashCineEnabled, spritesIn } from '../../../fx/SmashCinematic';
import { smashCine } from '../../../fx/smashFx';
import { infernoImpactFx, infernoShake, infernoSound, type InfernoElement } from '../../../fx/InfernoFx';
import { isDevMode } from '../../../domain/devMode';
import { ZONE } from '../../../logic/Zone';
import { type ActionMsg } from '../../../net/protocol';
import { BLINK, JUMP, SHADOW, SKATE } from '../../../logic/DefensiveMoves';
import { sfx } from '../../../fx/sfx';
import { zoneStatPercent } from '../../../domain/zoneProgress';
import { SPECIAL_IMPACT_HOLD_MS, SPECIAL_HOLD_FRAME, ZONE_PUSH_MS, BOT_DASH_REACH, DEF_HOLD_MAX_MS, DEF_HOLD_MAX_Z, SERVICE_LINE_K, DEF_HOLD_DEPTH, BOT_OUTSIDE_CONTACT_METERS, BOT_WIDE_RUN, LAT_C, B_X, rand, clamp, OVERHEAD_Z, NET_ZONE_X, STRENGTH_COMBO, BOT_DROP0_LEVEL, BOT_LOB_MAX_STRETCH, BOT_FLAT } from '../constants';
import { type Who, type Actor } from '../types';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';

export class BotDriver {
  constructor(private readonly m: MatchScene) {}
  private _botHitsPoint = 0;
  /** golpes del rival en este punto y en cuál falla a propósito (0 = no) */
  get botHitsPoint() { return this._botHitsPoint; }
  setBotHitsPoint(v: typeof this._botHitsPoint) { this._botHitsPoint = v; }
  /** suma un golpe del bot en este punto y devuelve cuántos lleva */
  addBotHit() { return ++this._botHitsPoint; }
  private _botServeFaultPlanned = false;
  get botServeFaultPlanned() { return this._botServeFaultPlanned; }
  setBotServeFaultPlanned(v: typeof this._botServeFaultPlanned) { this._botServeFaultPlanned = v; }
  private _rivalSpecialUsed = false;
  /** el equipo rival ya usó un ESPECIAL / ULTI en este punto: el compañero no lanza otro (coordinación) */
  get rivalSpecialUsed() { return this._rivalSpecialUsed; }
  setRivalSpecialUsed(v: typeof this._rivalSpecialUsed) { this._rivalSpecialUsed = v; }
  /** ¿la pelota sigue retenida por tu DEFENSIVO? (mientras su golpe esté pendiente; si algo lo corta, se suelta sola) */
  /**
   * la misma pausa del DEFENSIVO para el BOT (solo contra el bot, sin
   * red): con su DEFENSIVO usado para esta pelota, cuando la pelota llega casi a la mitad de SU cuadro de saque se queda quieta hasta que él llega y
   * golpea (o pasan DEF_HOLD_MAX_MS). Mientras, el bot corre hasta ella (chaseTarget).
   */
  private botHoldUntil = 0;
  private botHoldBall: BallState | null = null;
  private botDefLogHead = false;
  private botRollKey = '';
  private botRollWant = false;
  /** carga visual del bot: una por pelota (clave del golpe), tiempo quieto antes de empezar y tiempo moviéndose mientras carga */
  private botChargeKey = '';
  private botChargeUsed = false;
  private botChargeStill = 0;
  private botChargeMove = 0;
  botHoldZoneX() {
    return NET_X + (COURT.right - NET_X) * SERVICE_LINE_K * DEF_HOLD_DEPTH;
  }
  botDefHeld(): boolean {
    const s = this.m.ball.s;
    const can = !this.m.net && !this.m.doubles && this.m.phase === 'rally' && this.m.lastHitter === 'player' && !this.m.serving && this.m.brain.dashBall && !this.m.ball.power
      && s.vx > 0 && s.x >= this.botHoldZoneX() && s.z <= DEF_HOLD_MAX_Z && this.m.bounces < 2 && !this.m.bot.racket && this.m.bot.stun <= 0;
    if (!can) {
      this.botHoldBall = null;
      return false;
    }
    if (this.botHoldBall !== s) {
      this.botHoldBall = s;
      this.botHoldUntil = performance.now() + DEF_HOLD_MAX_MS;
    }
    return performance.now() < this.botHoldUntil;
  }
  /** ¿La pelota que viene llega a la zona de la pausa del bot (casi la mitad de su cuadro de saque) antes de su 2.º bote y a una altura que él alcanza? */
  botHoldReachable(): boolean {
    if (this.m.net || this.m.doubles) return false;
    const s = { ...this.m.ball.s };
    let bounces = this.m.bounces;
    const zx = this.botHoldZoneX();
    for (let t = 0; t < 3; t += 1 / 60) {
      const ev = stepBall(s, 1 / 60);
      if (ev === 'net') return false;
      if (ev === 'bounce' && s.x > NET_X && ++bounces >= 2) return false;
      if (s.x >= zx && s.z <= DEF_HOLD_MAX_Z) return s.y >= Y_MIN - BOT_WIDE_RUN && s.y <= Y_MAX + BOT_WIDE_RUN && s.x <= B_X[1] + 40;
    }
    return false;
  }
  botAbilityUnlocked(key: 'defensive' | 'special' | 'ulti') {
    if (isDevMode() || this.m.net) return true;
    if (this.m.guide && key !== 'defensive') return false;
    return this.m.chargeCtl.unlocked(key);
  }

  rivalChasesOutside(s: BallState) {
    return s.x > NET_X && s.vx > 0 && this.m.bot.x <= 2 * NET_X - NET_ZONE_X &&
      !isInCourt(s.x, s.y, this.m.doubles) && (!this.m.backWall || s.x < this.m.backWall.x || !this.m.pointsCtl.backWallOn());
  }

  rivalContact(s: BallState, outside: boolean) {
    const a = this.m.bot;
    const range = HIT_RANGE * (this.m.brain.dashBall ? BOT_DASH_REACH : 1);
    if (!this.m.inReach(a, s, range)) return null;
    if (this.m.backWall && s.x >= this.m.backWall.x && s.z < this.m.backWall.fenceZ && this.m.pointsCtl.backWallOn()) return null;
    const facing = s.y >= a.y ? 1 : -1;
    const x = clamp(s.x - a.dir * 12, B_X[0], this.m.rivalWallLimit());
    const yMargin = BOT_WIDE_RUN + (outside ? HIT_RANGE : 0);
    const y = clamp(s.y - facing * (this.m.ball.power ? 8 : 14), Y_MIN - yMargin, Y_MAX + yMargin);
    // La escala de profundidad y la lateral corresponden a los 23,77 × 8,23 m de individuales.
    const meters = Math.hypot((s.x - x) * 23.77 / (COURT.right - COURT.left), (s.y - y) * 8.23 / (COURT.bottom - COURT.top));
    return meters < BOT_OUTSIDE_CONTACT_METERS ? { x, y, facing } : null;
  }

  /** por qué rivalContact no dio contacto (misma lógica que rivalContact) */
  rivalContactWhy(s: BallState, outside: boolean) {
    const a = this.m.bot;
    const range = HIT_RANGE * (this.m.brain.dashBall ? BOT_DASH_REACH : 1);
    const d = this.m.reachDist(a, s);
    if (!this.m.inReach(a, s, range)) return `fuera de alcance (dist ${d.toFixed(0)} > ${range.toFixed(0)} o z ${s.z.toFixed(0)} > ${HIT_MAX_Z})`;
    if (this.m.backWall && s.x >= this.m.backWall.x && s.z < this.m.backWall.fenceZ && this.m.pointsCtl.backWallOn()) return 'tras la pared del fondo';
    const facing = s.y >= a.y ? 1 : -1;
    const x = clamp(s.x - a.dir * 12, B_X[0], this.m.rivalWallLimit());
    const yMargin = BOT_WIDE_RUN + (outside ? HIT_RANGE : 0);
    const y = clamp(s.y - facing * (this.m.ball.power ? 8 : 14), Y_MIN - yMargin, Y_MAX + yMargin);
    const meters = Math.hypot((s.x - x) * 23.77 / (COURT.right - COURT.left), (s.y - y) * 8.23 / (COURT.bottom - COURT.top));
    return `contacto a ${meters.toFixed(2)} m (máx ${BOT_OUTSIDE_CONTACT_METERS}) · x de contacto limitada a [${B_X[0]}, ${this.m.rivalWallLimit().toFixed(0)}]`;
  }

  /** escribe una línea en _temp/logs/bot-defensivo.txt (vite dev en localhost; nada en el build). `end` = cierra la pelota */
  botDefLog(line: string, end = false) {
    if (!devLogOn() || this.m.net || this.m.doubles) return;
    if (!this.botDefLogHead) {
      this.botDefLogHead = true;
      devLog('bot-defensivo', `\n===== ${new Date().toLocaleString('es-CL')} · partido vs bot · DEFENSIVO del bot: ${this.m.botKit.defensive} · HIT_RANGE ${HIT_RANGE} · alcance tras DEFENSIVO ${(HIT_RANGE * BOT_DASH_REACH).toFixed(0)} · contacto z <= ${DEFENSIVE_CONTACT_Z} =====`);
    }
    const sc = `${this.m.score.points[0]}-${this.m.score.points[1]}`;
    const t = this.m.botDefTrace ? ` +${((this.m.time.now - this.m.botDefTrace.t0) / 1000).toFixed(2)}s` : '';
    devLog('bot-defensivo', `[${new Date().toLocaleTimeString('es-CL')}] punto ${sc}${t} · ${line}`);
    if (end) this.m.botDefTrace = null;
  }

  botDefPos(s: BallState) {
    const b = this.m.bot;
    return `bot (${b.x.toFixed(0)}, ${b.y.toFixed(0)}) · pelota (${s.x.toFixed(0)}, ${s.y.toFixed(0)}, z ${s.z.toFixed(0)}) v (${s.vx.toFixed(0)}, ${s.vy.toFixed(0)}, ${s.vz.toFixed(0)}) · dist ${this.m.reachDist(b, s).toFixed(0)} · botes ${this.m.bounces}`;
  }

  /** la decisión que tomó BotBrain para esta pelota (usa / no llega / recarga / sorteo…) */
  botDefLogDecision() {
    const d = this.m.brain.lastDash!;
    this.m.brain.lastDash = null;
    if (!devLogOn() || this.m.net || this.m.doubles) return;
    const p = d.plan ? `corte (${d.plan.x.toFixed(0)}, ${d.plan.y.toFixed(0)}) en ${d.plan.t.toFixed(2)}s` : 'sin corte (la pelota no baja a z<=68 en su profundidad)';
    const eta = d.eta !== null ? ` · su DEFENSIVO tarda ${d.eta.toFixed(2)}s (+0,08 margen)` : '';
    this.m.botDefTrace = null;
    this.botDefLog(`DECIDE ${d.why}${d.forced ? ' (forzado)' : ''} · a su velocidad le faltan ${d.need.toFixed(2)}s (umbral 0,62) · velocidad ${d.speed.toFixed(0)} · objetivo (${d.target.x.toFixed(0)}, ${d.target.y.toFixed(0)}) · ${p}${eta} · ${this.botDefPos(this.m.ball.s)}`);
    if (d.why === 'USA' || d.why === 'NO-LLEGA') this.m.botDefTrace = { t0: this.m.time.now, minD: Infinity, minAt: '', noContact: '', frames: 0 };
  }

  /** cada cuadro mientras su pelota está en juego: guarda lo más cerca que estuvo */
  botDefTraceTick() {
    const tr = this.m.botDefTrace;
    if (!tr) return;
    if (this.m.phase !== 'rally' || this.m.lastHitter !== 'player') return;
    const s = this.m.ball.s;
    const d = this.m.reachDist(this.m.bot, s);
    tr.frames++;
    if (d < tr.minD) {
      tr.minD = d;
      tr.minAt = this.botDefPos(s) + (this.m.bot.vanished ? ' · DESAPARECIDO' : '') + (this.m.bot.stun > 0 ? ' · ATURDIDO' : '') + (this.m.bot.racket ? ' · SIN RAQUETA' : '');
    }
  }

  /** fin del punto con su DEFENSIVO en juego */
  botDefLogPoint(w: Who, reason: string) {
    const tr = this.m.botDefTrace!;
    const min = tr.minD === Infinity ? 'sin datos' : `lo más cerca: dist ${tr.minD.toFixed(0)} (alcance ${HIT_RANGE}, tras DEFENSIVO ${(HIT_RANGE * BOT_DASH_REACH).toFixed(0)}) cuando ${tr.minAt}`;
    this.botDefLog(`PUNTO para ${w === 'bot' ? 'el BOT' : 'TI'} (${reason}) · ${min}${tr.noContact ? ` · último motivo sin contacto: ${tr.noContact}` : ''} · ${tr.frames} cuadros`, true);
  }
  showBotSuperSmash() {
    if (this.m.time.now - this.m.botSuperSmashAt < 1100) return;
    this.m.botSuperSmashAt = this.m.time.now;
    const h = this.m.aboveHeadPos(this.m.bot);
    this.m.popText(h.x, h.y, 'SUPER SMASH!', '#ff3b4a', 44);
  }

  /** `ulti` = golpe de la ULTI del rival (tras su cinemática); `el` = su poder (la bola y los efectos). */
  /** ¿El BOT usará su ESPECIAL con la pelota que viene? Se decide UNA vez por pelota (con su probabilidad de siempre). */
  botSmashRoll(): boolean {
    if (!this.botAbilityUnlocked('special')) return false;
    const key = `${this.m.score.gameIndex}-${this.m.score.points.join('-')}-${this.m.shotsThisPoint}`;
    if (this.botRollKey !== key) {
      this.botRollKey = key;
      this.botRollWant = this.m.brain.smashReady && Math.random() < this.m.brain.smashChance;
    }
    return this.botRollWant;
  }

  /** `forcePower` = llegó con el alcance extra del ESPECIAL: este golpe es su ESPECIAL. */
  botHit(ulti = false, el: InfernoElement = 'fire', forcePower = false) {
    if (this.m.duelCtl.duelDefend === 'bot') {
      this.m.duelCtl.setDuelDefend(null); // llegó al globo del duelo con su alcance normal
      this.m.duelCtl.releaseDuelActors();
    }
    if (!this.m.net) this.m.netRemotePowers.netEndBotFly(true); // golpea: su SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE (botFly) termina ya en el punto
    const s = this.m.ball.s;
    // a dónde y cómo devuelve: lo decide el cerebro; la física del golpe se aplica aquí como siempre
    // sin ESPECIAL en el resto del saque (serveLock: este golpe sería el 2º del punto) ni con su COMBO listo (16-12-2026: el golpe es el COMBO)
    if (this.m.botMissAt) this.m.brain.forceOut = ++this._botHitsPoint >= this.m.botMissAt ? 1 : 0; // niveles 1-2: falla al 3.º-4.º
    let shot = this.m.brain.planShot(s, { playerX: this.m.player.x, playerY: this.m.player.y, botX: this.m.bot.x, botY: this.m.bot.y }, ulti,
      !this.m.tut.botSpecialForced() && (this.m.serveLock || !this.botAbilityUnlocked('special') || (this.m.rivalSpecialLimit && !ulti) || (!ulti && !forcePower && this.m.remoteComboCtl.botComboFirst(this.m.bot))), forcePower || this.m.tut.botSpecialForced(), !this.m.tut.botDropZeroOff() && !(this.m.tutorial && getPlayer().level < BOT_DROP0_LEVEL)); // nivel 6, P1: sin DROP SHOT 0 // el rival sin DROP SHOT 0 hasta después de enseñarlo
    // DROP SHOT 0 del rival solo con la carga COMPLETA, como el tuyo (1,1 s quieto cargando); si no, cortita normal
    if (shot.dropZero && this.m.chargeCtl.rivalChargeT < 1.1 * 0.995) {
      const { dropZero: _dz, ...rest } = shot;
      shot = rest;
    }
    shot = this.m.tut.botRallyShot(shot, this.m.brain.forceOut === 1); // nivel 8, P1: a tu sitio bajo la T
    // BOT PRODUCCIÓN: con la carga COMPLETA tira el DROP SHOT 0 (BOT_PRODUCTION.dropZero), con su propia recarga
    if (this.m.botProd && !this.m.net) {
      const DZ = BOT_PRODUCTION.dropZero;
      if (!shot.dropZero && !ulti && !shot.power && !this.m.serveLock && this.m.chargeCtl.rivalChargeT >= 1.1 * 0.995 && this.m.time.now >= this.m.botDropZeroAt && Math.random() < DZ.chance) {
        shot = {
          ...shot,
          tx: NET_X - (NET_X - COURT.left) * rand(0.1, 0.2),
          ty: LAT_C + (this.m.player.y > LAT_C ? -1 : 1) * rand(0.2, 0.7) * (HALF_W - 40), // al lado contrario al tuyo
          speed: SHOT_SPEED * 0.9,
          kind: 'drop',
          margin: 5,
          intent: 'drop',
          dropZero: true,
        };
      }
      if (shot.dropZero) this.m.botDropZeroAt = this.m.time.now + DZ.cooldownS * 1000;
    }
    // nivel 3, P3: el ESPECIAL del rival SIEMPRE (el cerebro lo negaba sin la habilidad cargada o con mal contacto)
    if (this.m.tut.botSpecialForced() && !shot.power) {
      shot = {
        ...shot,
        tx: NET_X - (NET_X - COURT.left) * rand(0.7, 0.85),
        ty: this.m.player.y > LAT_C ? COURT.top + rand(25, 60) : COURT.bottom - rand(25, 60), // lejos de ti
        speed: SHOT_SPEED * SMASH_SPEED_MULT,
        kind: 'normal',
        margin: 6,
        intent: 'deep',
        power: true,
      };
    }
    if (this.m.doubles && shot.power) this._rivalSpecialUsed = true;
    // ESPECIAL del BOT: la misma cinemática que el tuyo (pantalla oscura y foco en él, partido congelado); el golpe sale
    // al terminar, una sola vez. Su clip arranca ya en la preparación (la segunda llamada a swing no lo reinicia).
    // también en el ANFITRIÓN del 2v2 online: avisa al invitado ('smash-cine' con el actor) y los dos teléfonos la ven a la vez
    if (shot.power && !ulti && (!this.m.net || this.m.net2host) && smashCineEnabled() && !this.m.cineLock && this.m.phase === 'rally') {
      const over = false; // ESPECIAL del BOT: golpe fuerte de derecha / revés, como el tuyo
      const lead = this.m.bot.ch.swing(true, over, over, false, true, false, true);
      const windup = this.m.bot.ch.specialCineWindup();
      if (this.m.net2host) {
        const tag = this.m.net2Ctl.net2Tag(this.m.bot);
        if (tag) this.m.net?.sendAction('smash-cine', { x: this.m.bot.x, y: this.m.bot.y, overhead: false, ms: SMASH_CINE.hitAtMs, element: this.m.botKit.smash, alternateForehand: !!windup, ...tag });
      }
      this.m.cine.start({
        profile: smashCine(this.m.botKit.smash),
        freeze: this.m.doubles ? this.m.freezeSprites() : [...spritesIn(this.m.bot.ch), ...spritesIn(this.m.player.ch)],
        executor: spritesIn(this.m.bot.ch),
        leadMs: Math.min(lead, 150),
        windup,
        focus: () => this.m.smashImpact.cineFocus(this.m.bot),
        onHit: () => {
          if (this.m.phase === 'rally' && this.m.lastHitter !== 'bot') this.applyBotShot(shot, ulti, el);
        },
      });
      return;
    }
    this.applyBotShot(shot, ulti, el);
  }

  /** Aplica el golpe del BOT ya decidido (física, poder, efectos y textos). */
  applyBotShot(shot: ReturnType<BotBrain['planShot']>, ulti: boolean, el: InfernoElement, comboRelease?: { target?: PrecisionTarget }) {
    if (this.m.comboPause) return;
    const bot = this.m.bot;
    const s = this.m.ball.s;
    // nivel 2, P3: devuelve tu saque con un golpe NORMAL hacia ti (sin globo, cortita ni poder) y luego sube a la red
    const lobFeed = !comboRelease && this.m.tut.guidedLobInPlay();
    if (lobFeed) shot = this.m.tut.guidedFeedShot(shot); // puntos guiados: el golpe del rival lo pone el guion
    const power = !!shot.power;
    const readyCombo = !ulti && !power ? this.m.remoteComboCtl.readyBotCombo(bot) : undefined;
    if (readyCombo && !comboRelease && !lobFeed) {
      this.m.rivalSpinAim = readyCombo === 'spin' && bot === this.m.bot ? this.m.remoteComboCtl.rivalSpinTarget(shot) : null; // la curva de su pausa
      if (this.m.remoteComboCtl.startBotCombo(bot, readyCombo, (target) => this.m.asBot(bot, () => this.applyBotShot(shot, ulti, el, { target })))) return;
      this.m.rivalSpinAim = null;
    }
    const botCombo = comboRelease ? readyCombo : undefined;
    if (botCombo) shot = this.m.remoteComboCtl.releaseBotCombo(bot, botCombo, shot, comboRelease?.target);
    // lo que devuelve venía cargado al máximo (lo tiraste tú): retrocede un poco; el bot no carga, así que no empuja a nadie
    const pushed = this.m.zoneCtl.maxPushOn === 'bot';
    this.m.zoneCtl.maxPushOn = null;
    if (pushed && !power) this.m.zoneCtl.maxPush(this.m.bot);
    // ZONA: lo que devuelve venía de ti EN ZONA → arrastrado 1 s; y si él está EN ZONA, su golpe (salvo cortita y poderes) te arrastrará a ti
    const zp = this.m.zoneCtl.takeZonePush();
    const zonePushed = zp.on === 'bot';
    const zonePushLong = zonePushed && zp.long;
    const zonePushDistance = zonePushed ? zp.distance : 1;
    const zonePushComboMs = zonePushed ? zp.comboMs : null;
    this.m.zoneCtl.setZonePushOn(!this.m.net && !this.m.doubles && this.m.zone.active('bot') && shot.kind !== 'drop' && !power && !ulti ? 'player' : null);
    const showZonePush = zonePushed && !power && this.m.tut.zonePushLesson();
    // con TU COMBO, el tiempo que dio la figura (zonePush suma extraMs a ZONE_PUSH_MS: puede ser negativo)
    const pushExtra = zonePushComboMs !== null ? zonePushComboMs - ZONE_PUSH_MS : zonePushLong ? STRENGTH_COMBO.pushExtraMs : 0;
    if (zonePushed && !power && !ulti && !showZonePush) this.m.zoneCtl.zonePush(this.m.bot, false, pushExtra, false, zonePushDistance, zonePushComboMs === null && !zonePushLong ? 'player' : undefined);
    // SMASH del rival: golpe fuerte (remate si la pelota viene alta) y bola de fuego
    // ESPECIAL del rival: golpe fuerte de derecha / revés (sin el remate con salto), igual que el tuyo
    // (la ULTI del rival conserva el remate por arriba si la pelota viene alta)
    const ultiOver = ulti && this.m.ball.s.z > OVERHEAD_Z;
    const botComboStroke = !!botCombo && botCombo !== 'agility';
    const botAgilityCombo = botCombo === 'agility';
    const fxDelay = botAgilityCombo
      ? (this.m.rivalAgilityCtl.release(this.m.bot) ? 0 : this.m.bot.ch.swing()) // la estirada sigue: no la pisa un golpe normal
      : this.m.bot.ch.swing(power, power && ultiOver, power && ultiOver, false, false, botComboStroke, power && !ulti);
    if (showZonePush) this.m.tut.onZonePushLesson(fxDelay); // nivel 8, P1: la pausa del empujón de la ZONA
    if (power && !ulti) this.m.bot.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS); // ESPECIAL del rival: 0,8 s en el cuadro 8
    s.z = Math.max(s.z, 22);
    let shotSpeed = shot.speed * (this.m.zone.active('bot') && shot.kind !== 'lob' && shot.kind !== 'drop' ? ZONE.shotMult * this.m.zoneCtl.zoneStatMultiplier('bot', 'strength') : 1);
    if (this.m.zone.active('player')) shotSpeed *= 1 - zoneStatPercent(this.m.zoneCtl.zoneLevels.player.resistance);
    shotSpeed *= this.m.pointsCtl.rallyRushK(shot.kind); // cuenta de la DESCONCENTRACIÓN: al doble (bot y rivales bot del 2v2)
    if (botCombo === 'strength' && !this.m.net && !this.m.doubles) {
      this.m.zoneCtl.armZonePush('player', true);
    }
    const margin = shot.margin;
    // (17-12-2026, usuario) COMBO de AGILIDAD del rival: nunca un globo (aimNoLob: pegado a la red, roza la cinta y sigue)
    if (botCombo === 'agility') aimNoLob(s, shot.tx, shot.ty, shotSpeed, margin);
    else aimShot(s, shot.tx, shot.ty, shotSpeed, margin, shot.kind === 'lob' ? BOT_LOB_MAX_STRETCH : Infinity);
    // golpes del bot que NO son globo: sin arcos altos (desde el fondo salían pelotas de ~240 de alto que se iban
    // por arriba de la pantalla y parecían globos). Se aplanan como los tuyos (DIRECT.apex), con más velocidad.
    if (!botCombo && shot.kind !== 'lob' && !power) {
      const apex = () => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
      aimShot(s, shot.tx, shot.ty, shotSpeed, margin, BOT_LOB_MAX_STRETCH);
      // un poco más rápido hasta que la altura máxima baje del tope (como mucho BOT_FLAT.maxSpeed: no lo vuelve imposible)
      for (let sp = shotSpeed; apex() > BOT_FLAT.apex && sp < shotSpeed * BOT_FLAT.maxSpeed;) {
        sp = Math.min(shotSpeed * BOT_FLAT.maxSpeed, sp * 1.06);
        aimShot(s, shot.tx, shot.ty, sp, margin, BOT_LOB_MAX_STRETCH);
      }
    }
    // (17-12-2026, usuario) la devolución de su DEFENSIVO nunca va a la red: si el golpe aplanado (estirado como mucho BOT_LOB_MAX_STRETCH) no
    // pasa la cinta (pelota baja cerca de la red), se apunta sin ese tope: aimShot alarga el vuelo hasta pasarla
    // (18-12-2026, usuario) su ESPECIAL / ULTI tampoco va a la red (la falta de la DESCONCENTRACIÓN se pone después, en recordHit)
    if ((this.m.brain.dashBall || power) && !botCombo && !clearsNet(s)) aimShot(s, shot.tx, shot.ty, shotSpeed, Math.max(margin, 18));
    if (botCombo === 'strength') this.m.flattenShot(s, shot.tx, shot.ty, shotSpeed, margin);
    if (botCombo === 'spin') applyComboSpin(s, { x: shot.tx, y: shot.ty }, COMBO.effectiveness(0));
    if ((botCombo || power) && shot.kind !== 'lob' && shot.kind !== 'drop') this.m.oneBounce(s, shot.tx); // (usuario) un solo bote, también el rival
    if (shot.dropZero && !power) {
      // DROP SHOT 0 del rival: efecto hacia atrás (Ball.stepBall) y bote muerto; aviso sobre él
      s.damp = 0.12;
      s.fric = 0.4;
      s.back = 1;
      this.m.time.delayedCall(fxDelay, () => {
        const hb = this.m.headPos(this.m.bot);
        this.m.popText(hb.x, hb.y - 10, '¡DROP SHOT 0!', '#ffb3c0', 34);
      });
    }
    if (power && !ulti) this.m.smashImpact.setSmashFlight(this.m.botKit.smash); // ESPECIAL del BOT según su personaje (Mai = hielo, Nxo = fuego)
    this.m.ball.setPower(power);
    this.m.ball.setKind(shot.kind);
    if (botCombo) this.m.remoteComboCtl.botComboContact(bot, botCombo, fxDelay);
    this.m.hitsCtl.recordHit('bot', this.m.brain.dashBall, undefined, ulti);
    this.m.comboCtl.comboCharge(bot, power || ulti ? 'ability' : this.m.brain.dashBall ? 'defensive' : shot.dropZero ? 'dropZero' : 'normal');
    this.m.state.setBounces(0, 'applyBotShot');
    if (this.m.net2host) {
      this.m.shot.setNetHit({ overhead: ultiOver, special: ultiOver, defensive: this.m.brain.dashBall, combo: !!botCombo });
      this.m.shot.setNetHitPending(true);
      this.m.shot.setNetHitA(this.m.rivalActors.indexOf(this.m.bot) + 1);
    }
    this.m.brain.onShot(shot); // se recoloca según su golpe (recuperación táctica)
    // su impacto en la pelota se nota según la fuerza del golpe (antes siempre el más suave)
    const botLv = power ? 0.15 : clamp(0.25 + (shotSpeed / SHOT_SPEED - 0.8) * 0.6, 0.2, 0.75);
    this.m.hitFxCtl.hitFxAt(fxDelay, s.x, s.y, s.z, power, botLv, ulti, ulti ? el : power ? this.m.botKit.smash : undefined, botCombo ? 'disparo' : undefined, !!shot.dropZero && !power); // COMBO del bot: disparo
    const h = this.m.headPos(this.m.bot);
    if (ulti) {
      // ULTI: esfera de fuego en vuelo, explosión, sacudida y sonido (los mismos que cuando la lanza el jugador)
      this.m.shot.launchInfernoBall(el);
      this.m.fire.setElement(el);
      const b = project(s.x, s.y, s.z);
      infernoImpactFx(this.m, b.sx, b.sy, b.s, el);
      infernoShake(this.m);
      infernoSound.impact(this.m, this.m.shot.infernoEl);
      this.m.ball.quietFx = true;
      // (sin texto: la ULTI ya se anuncia con la mirada)
    } else if (power) this.m.popText(h.x, h.y - 10, 'ESPECIAL', '#ffb347', 28);
  }

  /**
   * DESTELLO del BOT (kit de Mai, ai/botKit.ts): en vez del sprint del DASH desaparece con la estela del destello y
   * reaparece en el punto que predijo su IA. Breve (BLINK.fast*) porque mientras no se ve no puede golpear (inReach).
   */
  /** `bt` / `target` / `xr`: también lo usa el ALIADO bot del 2v2 (su zona es P_X) */
  botBlink(bt: Actor = this.m.bot, target: { x: number; y: number } = this.m.ai.target, xr: number[] = B_X) {
    const from = { x: bt.x, y: bt.y };
    const wide = bt.dir < 0 ? BOT_WIDE_RUN : 0;
    const tx = clamp(target.x, xr[0], bt.dir < 0 ? this.m.rivalWallLimit() : xr[1]);
    const ty = clamp(target.y, Y_MIN - wide, Y_MAX + wide);
    const a = project(from.x, from.y);
    const b = project(tx, ty);
    const k = a.s * VIEW.CHAR_K;
    this.m.dashFx.burst(a.sx, a.sy, k, bt.ch.depth, 0x45d9ff);
    sfx(this.m, 'dash-destello');
    if (Math.hypot(tx - from.x, ty - from.y) > 40) {
      for (let i = 0; i < 3; i++) {
        const f = (i + 1) / 4;
        bt.x = from.x + (tx - from.x) * f;
        bt.y = from.y + (ty - from.y) * f;
        this.m.view.renderActorPose(bt); // la sombra copia la pose en esa posición
        this.m.dashFx.ghost(bt.ch, i, bt.ch.depth);
      }
      bt.x = from.x;
      bt.y = from.y;
      this.m.view.renderActorPose(bt);
    }
    this.m.dashFx.streak(a.sx, a.sy - 70 * k, b.sx, b.sy - 70 * k, k, bt.ch.depth);
    this.m.userDef.portalFx(from.x, from.y, 0x45d9ff, 0xd9f7ff);
    const h = this.m.headPos(bt);
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26); // el rival: solo el tipo de habilidad
    // 2v2 online (host): el invitado ve el DESTELLO de este bot (antes solo lo veía aparecer en otro sitio)
    this.sendBotDefensive(bt, { kind: 'blink', x: from.x, y: from.y, tx, ty, out: BLINK.fastOut * 1000, in: BLINK.fastIn * 1000, delay: 0 });
    bt.vanished = true;
    this.m.tweens.add({
      targets: bt,
      warp: 0,
      duration: BLINK.fastOut * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        bt.x = tx;
        bt.y = ty;
        this.m.userDef.portalFx(tx, ty, 0x45d9ff, 0xd9f7ff);
        this.m.tweens.add({ targets: bt, warp: 1, duration: BLINK.fastIn * 1000, ease: 'Back.easeOut', onComplete: () => (bt.vanished = false) });
      },
    });
  }

  /**
   * SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE del BOT (kit variado, ai/botKit.ts): en vez del sprint del DASH va al punto
   * que predijo su IA con el mismo recorrido y efectos que se ven del rival online (netBotFly / netBotFlyTick / netEndBotFly).
   * La duración sale de la distancia, dentro del rango de cada poder (logic/DefensiveMoves.ts), y es corta para llegar a tiempo.
   */
  /** duración (s) del recorrido de SOMBRA / SUPERSALTO / VOLTERETA / PATINAJE del bot: sale de la distancia, dentro del rango de cada poder */
  botFlyDur(kind: 'shadow' | 'jump' | 'skate', from: { x: number; y: number }, to: { x: number; y: number }) {
    const range = kind === 'shadow' ? [SHADOW.runMin, SHADOW.runMax] : kind === 'jump' ? [JUMP.airMin, JUMP.airMax] : [SKATE.minT, SKATE.maxT];
    return clamp(Math.hypot(to.x - from.x, to.y - from.y) / 1100, range[0], range[0] + (range[1] - range[0]) * 0.4);
  }

  /**
   * s que tarda el DEFENSIVO del bot (su kit) en llevarlo de `from` a `to`: BotBrain lo usa para no gastarlo en una pelota
   * a la que no llega. DESTELLO: lo que tarda en desaparecer (reaparece ya en el punto); SOMBRA / SALTO / VOLTERETA / PATINAJE: su recorrido; DASH: el sprint.
   */
  botDefensiveEta(from: { x: number; y: number }, to: { x: number; y: number }) {
    const dk = this.m.botKit.defensive;
    if (dk === 'blink') return BLINK.fastOut;
    if (dk === 'shadow' || dk === 'jump' || dk === 'skate') return this.botFlyDur(dk, from, to);
    return this.m.brain.sprintEta(from, to);
  }

  /** `bt` / `target` / `xr`: también lo usa el ALIADO bot del 2v2 (su zona es P_X y su clon de SOMBRA va de espaldas) */
  botFly(kind: 'shadow' | 'jump' | 'skate', bt: Actor = this.m.bot, target: { x: number; y: number } = this.m.ai.target, xr: number[] = B_X) {
    const from = { x: bt.x, y: bt.y };
    const wide = bt.dir < 0 ? BOT_WIDE_RUN : 0;
    const to = { x: clamp(target.x, xr[0], bt.dir < 0 ? this.m.rivalWallLimit() : xr[1]), y: clamp(target.y, Y_MIN - wide, Y_MAX + wide) };
    const dur = this.botFlyDur(kind, from, to);
    this.m.netRemotePowers.netEndBotFly(false);
    bt.ch.setMoving(false, 0);
    bt.ch.setCharging(false);
    const fly: NonNullable<MatchScene['netBotFly']> = { kind, from, to, t: 0, dur, ghosts: 0, puff: { t: 0 }, actor: bt };
    const h = this.m.headPos(bt);
    const p = project(bt.x, bt.y);
    if (kind === 'shadow') {
      const clone = bt === this.m.ally
        ? new Character(this.m, 0, 0, playerLook(this.m.skinOf(bt)), 'back', { inMatch: true })
        : new Character(this.m, 0, 0, bt === this.m.bot ? this.m.rivalLk() : lookForSkin(this.m.skinOf(bt), 'front', getProfile().skin), 'front', { inMatch: true }); // 2v2: el clon del 2.º rival con SU personaje
      for (const sp of spritesIn(clone)) sp.setTint(SHADOW.tint);
      clone.setAlpha(SHADOW.alpha);
      clone.setSprint(true, to.y - from.y);
      fly.clone = clone;
      this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this.m, 'dash-shadow');
    } else if (kind === 'skate') {
      bt.ch.setSprint(true, Math.sign(to.y - from.y) || 1);
      fly.trail = this.m.userDef.newIceTrail();
      fly.trail.add(from.x, from.y);
      this.m.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, bt.ch.depth);
      sfx(this.m, 'dash-destello', 0.7);
    } else {
      this.m.hitFxCtl.dustFx(bt.x, bt.y);
      this.m.userDef.takeoffSquash(bt);
      if (kind === 'jump') this.m.userDef.jumpTakeoffFx(bt.x, bt.y);
      sfx(this.m, 'dash-jump');
    }
    this.m.popText(h.x, h.y - 10, 'DEFENSIVO', '#c9a4ff', 26); // el rival: solo el tipo de habilidad
    this.sendBotDefensive(bt, { kind, x: from.x, y: from.y, tx: to.x, ty: to.y, ms: dur * 1000 }); // 2v2 online: el invitado lo ve
    this.m.netBotFly = fly;
    this.m.netRemotePowers.netBotFlyTick(0);
  }

  /**
   * 2v2 ONLINE, host: avisa al invitado del DEFENSIVO de uno de sus bots (con `a` = el bot), con los mismos datos que
   * manda un humano; el invitado lo muestra con net2Defensive / net2Dash (su recorrido llega por los estados). En el 1v1 o contra bots, nada.
   */
  sendBotDefensive(bt: Actor, d: Record<string, string | number>, kind: 'defensive' | 'sprint-start' | 'sprint-end' = 'defensive') {
    if (!this.m.net2host) return;
    const tag = this.m.net2Ctl.net2Tag(bt);
    if (!tag?.a) return;
    this.m.net?.sendAction(kind, { ...d, ...tag } as ActionMsg['data']);
  }

  /**
   * CARGA del BOT (solo visual): quieto esperando una pelota tuya que ya viene hacia su lado, muestra la pose y el
   * efecto de carga de su personaje (Mai = tulipán, Nxo = fuego), igual que se ve al rival en red. No cambia su golpe.
   */
  botChargeTick(dt: number, moving: boolean) {
    const bt = this.m.bot;
    const s = this.m.ball.s;
    // En los tutoriales iniciales el rival todavía no enseña CARGANDO GOLPE.
    // La carga visual empieza desde el nivel 3.
    // sin carga durante su DASH (sprint y frenada): la pose de carga cortaba la animación
    // nivel 1: mientras retiene la pelota esperando a que llegues al cuadro, sigue en la pose de carga
    const chargePoseWait = this.m.tut.botChargePose();
    if (this.m.tutorial && getPlayer().level < 3) {
      // sin el efecto de CARGANDO GOLPE (rivalChargeT 0), pero en la pausa del nivel 1 sí la POSE de carga del sprite
      this.m.chargeCtl.setRivalChargeT(0);
      bt.ch.setCharging(chargePoseWait);
      this.m.chargeCtl.rivalChargeFx(dt);
      return;
    }
    // antes se encendía cada vez que quedaba quieto y se apagaba al
    // moverse: acomodándose a pasitos (p. ej. nivel 9, guiado por steerBotToBall) parpadeaba. Ahora UNA carga por pelota: empieza tras
    // 0,2 s quieto; si se mueve más de 0,15 s mientras carga, la suelta y ya no vuelve a cargar con esa pelota
    // (usuario: "el rival en el círculo del SUPER SMASH suena a cargando") bajo un globo alto espera para rematar: sin carga (ni su sonido)
    const apex = s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
    const eligible = this.m.phase === 'rally' && this.m.lastHitter === 'player' && s.vx > 0 && s.x > NET_X - 80 && bt.stun <= 0 && !bt.vanished && !bt.ch.dashing && !bt.remateLanding && apex < 230;
    const key = `${this.m.score.played}-${this.m.shotsThisPoint}`;
    if (key !== this.botChargeKey) {
      this.botChargeKey = key;
      this.botChargeUsed = false;
      this.botChargeStill = 0;
      this.botChargeMove = 0;
    }
    let on = false;
    if (chargePoseWait) on = true;
    else if (eligible && !this.botChargeUsed) {
      const charging = this.m.chargeCtl.rivalChargeT > 0;
      if (moving) {
        this.botChargeStill = 0;
        this.botChargeMove += dt;
        if (charging && this.botChargeMove > 0.15) this.botChargeUsed = true; // se movió: suelta la carga (y no vuelve con esta pelota)
        else on = charging;
      } else {
        this.botChargeMove = 0;
        this.botChargeStill += dt;
        on = charging || this.botChargeStill >= 0.2;
      }
    }
    if (on) this.m.chargeCtl.setRivalChargeT(this.m.chargeCtl.rivalChargeT + (dt));
    else this.m.chargeCtl.setRivalChargeT(0);
    bt.ch.setCharging(on);
    this.m.chargeCtl.rivalChargeFx(dt);
  }

  /**
   * niveles guiados (nivel 2, P1 y P3): el bot va a donde irá TU pelota (se pone a su lado y detrás de ella, como
   * corriendo a buscarla) para devolver la MISMA pelota. true = ya le llegó (golpea ahora).
   */
  steerBotToBall() {
    const bt = this.m.bot;
    const s = this.m.ball.s;
    // sin saltos raros: se queda a su profundidad y va en línea recta (a su velocidad) al lado por donde le
    // llegará TU pelota tras su bote; ese punto se calcula una vez por golpe (simulando la pelota)
    if (!this.m.botRunTo || this.m.botRunTo.vx !== s.vx) this.m.botRunTo = { ...this.predictBotMeet(), vx: s.vx, at: this.m.time.now };
    const dt = this.m.game.loop.delta / 1000;
    const dx = this.m.botRunTo.x - bt.x;
    const dy = this.m.botRunTo.y - bt.y;
    const d = Math.hypot(dx, dy);
    // llega ANTES que la pelota: al menos a su velocidad, o más rápido si hace falta
    const left = Math.max(0.12, this.m.botRunTo.t - (this.m.time.now - this.m.botRunTo.at) / 1000 - 0.08);
    const step = Math.min(d, Math.max(this.m.ai.speed * 1.4, d / left) * dt);
    if (d > 0.5) {
      bt.x += (dx / d) * step;
      bt.y += (dy / d) * step;
    }
    // corre de verdad (animación): el movimiento del bot lo toma de aquí mientras el guion lo lleva (update)
    this.m.botRun = { on: d > 2, dirX: Math.sign(dy) };
    // golpea con la pelota A SU LADO (no a dos metros): junto a su raqueta y en lo más cerca; si ya se le pasa, golpea igual
    if (this.m.serving) return false;
    // tu pelota ya botó 2 veces en su campo (saque directo muy rápido): igual va a ELLA y la devuelve (nunca otra de la nada)
    if (this.m.tut.ballLate()) return this.m.reachDist(bt, s) <= HIT_RANGE;
    return s.vx > 0 && s.z <= HIT_MAX_Z * 1.4 && ((this.m.reachDist(bt, s) <= HIT_RANGE * 0.6 && this.m.hitsCtl.atContact(bt, s)) || s.x >= bt.x + 20);
  }
  /**
   * Dónde estará tu pelota cuando, ya botada, llegue a la profundidad del bot (simulación con la física real). si la
   * pelota es CORTA (no llegaría a su profundidad antes del 2.º bote), el bot SUBE a buscarla: el punto es donde, tras el bote, baja a
   * altura de golpe (antes se quedaba atrás, no llegaba y salía otra pelota de la nada).
   */
  predictBotMeet() {
    const bt = this.m.bot;
    const p: BallState = { ...this.m.ball.s };
    let bounced = !this.m.serving && this.m.bounces > 0;
    let last = { x: p.x, y: p.y };
    let t = 0;
    for (let i = 0; i < 480; i++) {
      if (stepBall(p, 1 / 120) === 'bounce') bounced = true;
      t += 1 / 120;
      last = { x: p.x, y: p.y };
      if (bounced && (p.x >= bt.x - 45 || (p.vz < 0 && p.z <= HIT_MAX_Z))) break;
    }
    return { x: clamp(last.x + 30, NET_X + 70, COURT.right + 160), y: clamp(last.y, COURT.top - 30, COURT.bottom + 30), t };
  }
  /** saque del rival; nivel 3, P3: normal y limpio (le pega en lo más alto del lanzamiento) para que lo respondas */
  planBotServe() {
    // sin DOBLE FALTA del rival: como mucho 1 FALTA por partido, solo en el 1.er servicio y pocas veces (BOT_SERVE.faultChance)
    this._botServeFaultPlanned =
      this.m.faults === 0 && !this.m.doingGuidePoint() && this.m.botServeFaults < BOT_SERVE.maxFaultsPerMatch && Math.random() < BOT_SERVE.faultChance;
    const plan = this.m.serveAI.plan(this.m.faults, this.m.ai.d, true);
    if (this.m.guide !== 'l3' || this.m.score.played !== 2) return plan;
    return { ...plan, kind: 'normal' as const, pressAt: Math.max(0, SERVE.tossVz / GRAVITY - this.m.bot.ch.serveContactDelay()) };
  }
}
