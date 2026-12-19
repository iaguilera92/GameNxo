/**
 * TEMA: los golpes del usuario: registrar quién golpeó (recordHit), si llega a la pelota (checkHits, atContact, waitBallDrop,
 * defensiveContact, maxContactFlash, ballToSpriteCenter), la estirada (lungeContact, playerLunge, lungeShot), el golpe en sí
 * (playerHit, aún sin partir) con su tiempo (applyTiming) y la dirección desde el joystick (shotDir, shotFromJoystick, inputVector). Movido tal cual desde MatchScene.ts.
 * NO HACE: los efectos del golpe (HitFxCtl.ts), el tiro cargado (ChargeCtl.ts), tu remate (RemateCtl.ts), el golpe del bot (bot/BotDriver.ts).
 * ESTADO PROPIO (private): lobCurve, comboSpinBulgeLast. Siguen en la escena: _lastHitter, returnShove, epicPoint, perfectStreak, comboArmed…
 * DUEÑO ÚNICO de (privados; se leen libre y se cambian con set<Nombre>): missionShot, rallyForcedShot.
 * ESCRIBE COMPARTIDO: m._lastHitter (por recordHit), m.state, m.shot, la pelota al golpear, el resultado del COMBO, m.netHit (por m.shot) y la red.
 * LEE: m.player, m.ball, m.joy, m.phase, m.tut.
 * ETAPA del cuadro: 'pelota' (checkHits). CICLO: por golpe.
 * CASOS: usuario ✔ · rival bot — (bot/BotDriver) · rival online — (net/NetRivalCtl).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, DEFENSIVE_CONTACT_Z, HIT_MAX_Z, HIT_RANGE, LUNGE_MAX_Z, LUNGE_RANGE, LUNGE_RECOVER, LUNGE_CONTACT_S, LUNGE_ARM, SMASH_REACH, NET_X, GRAVITY, SHOT_SPEED, SMASH_SPEED_MULT, BOUNCE_DAMP } from '../../../config';
import { type BallState, type ShotKind, aimDipShot, aimNetFault, aimOutFault, aimShot, aimNoLob, apexOf, clearsNet, NO_LOB_APEX, stepBall } from '../../../objects/Ball';
import { shockFx } from '../../../fx/shotFx';
import { getProfile } from '../../../logic/Profile';
import { COMBO, applyComboSpin, comboMasteryMultiplier, type ComboHit, type PrecisionTarget } from '../../../logic/Combo';
import { getPlayer } from '../../../domain/playerStore';
import { masteryLevel, passiveOf } from '../../../domain/characterPassives';
import { project } from '../../../view/projection';
import { LOB_SMASH, REMATE } from '../../../logic/LobSmash';
import { superSmashFx } from '../../../fx/LobMarker';
import { spritesIn } from '../../../fx/SmashCinematic';
import { INFERNO } from '../../../logic/InfernoDrive';
import { missionHit, missionPointStart } from '../../../domain/matchMissions';
import { ZONE } from '../../../logic/Zone';
import { TIMING, type ShotClass, type TimingResult, applyError, evaluateCharge, nextStreak, timedSpeed, timingMods } from '../../../logic/PerfectTiming';
import { playStreakFx, playTimingFx } from '../../../fx/timingFx';
import { stopMotion } from '../../../logic/PlayerMotion';
import { sfx } from '../../../fx/sfx';
import { zoneStatPercent } from '../../../domain/zoneProgress';
import { SPECIAL_IMPACT_HOLD_MS, SPECIAL_HOLD_FRAME, BOT_WIDE_RUN, LAT_C, P_X, DIAG_X, B_X, rand, clamp, OVERHEAD_Z, NET_ZONE_X, NET_SMASH_Z, SHOT_HOLD_MS, SPIN_COMBO, STRENGTH_COMBO, G9C_AUTO_SPEED, SPIN_COMBO_DEPTH, SPIN_COMBO_BEND_K, PRECISION_SHOT_K, AGILITY_COMBO_K, PLAYER_CONTACT_Z, BOT_FLAT, MAX_LOB, DIRECT, RALLY_ZERO_GRACE_MS, CONTACT_NEAR, NET_SPECIAL_SPEED_K, NET_POWER_SPEED_K, devFlagOn } from '../constants';
import { type Who, type Actor } from '../types';
import { inInnerCircle } from './innerCircle';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';
import type { MissionShot } from '../../../domain/matchMissions';
import type { HitMsg } from '../../../net/protocol';

export class HitsCtl {
  constructor(private readonly m: MatchScene) {}
  private _missionShot: MissionShot = null;
  get missionShot() { return this._missionShot; }
  setMissionShot(v: typeof this._missionShot) { this._missionShot = v; }
  private _rallyForcedShot: HitMsg['rallyFault'];
  get rallyForcedShot() { return this._rallyForcedShot; }
  setRallyForcedShot(v: typeof this._rallyForcedShot) { this._rallyForcedShot = v; }
  /** el próximo golpe es el GLOBO DISPARADO normal: se le da efecto (curva) hacia su esquina al calcular la trayectoria */
  private lobCurve = false;
  private comboSpinBulgeLast: -1 | 0 | 1 = 0;
  recordHit(v: Who | null, defensive = false, hitter?: Actor, ulti = false) {
    if (v === 'bot') this.m.botDefTry = false;
    // (17-12-2026, usuario) la pelota vuelve: el lado que la recibe suelta la pose del golpe de su COMBO (prioridad: devolverla).
    // dir > 0 = juega desde tu lado (le pega hacia el rival)
    if (v) for (const a of this.m.everyone()) if ((a.dir > 0) === (v === 'bot')) a.ch.cancelComboPose();
    const shove = this.m.zoneCtl.returnShove;
    this.m.zoneCtl.setReturnShove(null);
    // Cada devolución aplica el empuje al actor que tocó la pelota. En red lo aplica quien simula a ese actor.
    // la ULTI es la habilidad más fuerte: si quien devuelve usa su ULTI, ANULA el empuje / aturdimiento de la ZONA o del golpe cargado
    // (el ESPECIAL y el DEFENSIVO siguen como estaban)
    if (v && !ulti && shove?.receiver === v && (!this.m.netApplying || !this.m.net || (hitter === this.m.ally && !this.m.allyRemote))) {
      this.m.zoneCtl.zonePush(hitter ?? (v === 'player' ? this.m.player : this.m.bot), false, shove.extraMs, true, shove.distanceK ?? 1, shove.zone);
    }
    if (v === 'player' && defensive) this.m.tutMission('tDef'); // misión del tutorial
    // NIVEL 2: paso 0 = el juego te muestra el DEFENSIVO; paso 1 = lo usas tú (o, pasados 10 s, lo hace solo)
    if (v === 'player' && defensive) this.m.tut.onPlayerDefensive(); // nivel 2: el DEFENSIVO de la práctica
    if (defensive && this.m.net && !this.m.netApplying) this.m.shot.netHit.defensive = true;
    // el golpe cuenta como hecho antes del 0 si llega hasta RALLY_ZERO_GRACE_MS
    // después: el golpe se ve empezar (swing) antes de que la raqueta toque la pelota, y el 0 caía justo entre medio
    const timeUp = this.m.rallyRemaining === 0 && performance.now() - this.m.rallyZeroAt > RALLY_ZERO_GRACE_MS;
    if (v && this.m._lastHitter && this.m.phase === 'rally' && !this.m.serving && !this.rallyForcedShot && (!this.m.net || !this.m.netApplying || this.m.net.role === 'host')) {
      const botRallyLimit = v === 'bot' && this.m.tutorialBetMissAt > 0 && this.m.botDriver.addBotHit() >= this.m.tutorialBetMissAt;
      const safeAlly = this.m.intro2v2 && v === 'player' && hitter === this.m.ally;
      if (!safeAlly && (timeUp || botRallyLimit || this.m.tutNetGuard(v))) {
        const s = this.m.ball.s;
        const dir = v === 'player' ? 1 : -1;
        const preferOut = defensive || this.m.ball.power || Math.abs(s.x - NET_X) <= NET_X - NET_ZONE_X;
        const out = preferOut && aimOutFault(s, dir, this.m.doubles);
        if (!out) aimNetFault(s, dir);
        this.m.dropZeroBack = null;
        this._rallyForcedShot = out ? 'out' : 'net';
        this.m.diag?.log('rally-fail', { who: v, fault: this.rallyForcedShot, timeUp: this.m.rallyRemaining === 0, botRallyLimit });
      }
    }
    if (this.rallyForcedShot === 'out') this.m.rallyOutMarkPending = true;
    // golpes del punto (saque = 1, resto = 2…): las habilidades se bloquean hasta que el resto ya salió (serveLock)
    this.m.shotsThisPoint = v === null ? 0 : this.m.shotsThisPoint + 1;
    this.m._lastHitter = v;
    // 2v2: quién del equipo pegó (el más cercano a la pelota) para acreditarle el punto en la pantalla de victoria
    if (this.m.doubles) {
      if (v === null) this.m.lastActorBySide = {};
      else {
        const team = v === 'player' ? [this.m.player, this.m.ally] : this.m.rivalActors;
        let best: Actor | null = null;
        let bd = Infinity;
        for (const a of team) {
          if (!a) continue;
          const d = (a.x - this.m.ball.s.x) ** 2 + (a.y - this.m.ball.s.y) ** 2;
          if (d < bd) { bd = d; best = a; }
        }
        if (best) this.m.lastActorBySide[v] = best;
      }
    }
    // MISIONES POR PARTIDA (domain/matchMissions.ts): cada golpe del punto; el del jugador lleva su etiqueta (ESPECIAL / GLOBO máximo)
    if (v === null) missionPointStart(this.m.missions);
    if (v === null) this.m.epicPoint = false;
    else missionHit(this.m.missions, v === 'player' ? 'player' : 'rival', v === 'player' ? this.missionShot : null);
    if (v === 'player') this._missionShot = null;
    if (v === 'player' && this.m.net && !this.m.netApplying) this.m.shot.setNetHitPending(true);
    // 2v2: el equipo que RECIBE ya devolvió el saque: desde aquí el punto es libre para los cuatro
    if (v && this.m.serveReceiver && v !== this.m.server) this.m.serveReceiver = null;
    if (v === 'player' && this.m.doubles) this.m.pickRival(); // 2v2: la pelota va hacia el rival más cercano a donde cae
  }
  atContact(a: Actor, s: BallState, near = CONTACT_NEAR) {
    // TÚ (de espaldas, cerca de la cámara): el contacto se mide a la altura de tus pies (la raqueta 15 por delante,
    // como reachDist, dejaba la pelota ~100 px de pantalla por delante del dibujo al golpear)
    const dist = (b: { x: number; y: number }) => (a === this.m.player ? Math.hypot(b.x - (a.x + a.dir * 2), (b.y - a.y) * 1.25) : this.m.reachDist(a, b as BallState));
    const d0 = dist(s);
    if (d0 <= HIT_RANGE * near) return true;
    const dt = 1 / 60;
    const d1 = dist({ x: s.x + s.vx * dt, y: s.y + s.vy * dt });
    return d1 >= d0 - 0.01;
  }

  /** Solo permite el paso de ajuste si la pelota real ya está junto a la raqueta y a su altura. */
  defensiveContact(a: Actor, s: BallState, backhand = false, approaching = false) {
    const maxZ = a === this.m.player ? this.m.userDef.defensiveMaxZ() : DEFENSIVE_CONTACT_Z;
    // con la pelota RETENIDA por tu DEFENSIVO no avanza:
    // nunca llegaba a su punto más cercano (atContact) y el golpe esperaba a que se soltara (hasta ~0,9 s después). Quieta, basta con estar a su alcance
    const held = a === this.m.player && this.m.userDef.ballHeldNow();
    if ((a.vanished && !approaching) || a.racket || a.stun > 0 || s.z > maxZ || this.m.reachDist(a, s) > HIT_RANGE * 0.8 || (!held && !this.atContact(a, s))) return null;
    const facing = backhand ? -1 : s.y >= a.y ? 1 : -1;
    const yMargin = a === this.m.player ? 0 : BOT_WIDE_RUN;
    const x = clamp(s.x - a.dir * 12, a.dir > 0 ? P_X[0] : B_X[0], a.dir > 0 ? P_X[1] : this.m.rivalWallLimit());
    const y = clamp(s.y - facing * (this.m.ball.power ? 8 : 14), Y_MIN - yMargin, Y_MAX + yMargin);
    if (Math.hypot(s.x - (x + a.dir * 15), (s.y - y) * 1.25) > HIT_RANGE * 0.4) return null;
    return { x, y, facing };
  }

  /**
   * PRECISIÓN del golpe: dentro del alcance, el golpe no sale apenas la pelota entra al radio (se veía pegarle a la
   * pelota lejos de su sprite) sino cuando ya está muy cerca de la raqueta o en su punto MÁS CERCANO (el siguiente paso se alejaría).
   */
  /**
   * Tu golpe normal salía con la pelota muy ALTA (z 80-120, sobre la cabeza del dibujo; la raqueta queda a
   * ~z 35). Si viene BAJANDO y, sin moverte, seguirá a tu alcance cuando llegue a la altura de la raqueta, espera (true). Si no, golpea ya.
   */
  waitBallDrop(s: BallState, reach: number) {
    if (!(s.z > PLAYER_CONTACT_Z + 20) || !(s.vz < 0) || this.m.smashImpact.smashArmed || this.m.inferno.armed) return false;
    const c = { ...s };
    for (let i = 0; i < 24; i++) {
      stepBall(c, 1 / 60);
      if (!this.m.inReach(this.m.player, c, reach)) return false;
      if (c.z <= PLAYER_CONTACT_Z + 8) return true;
      if (c.vz > 0) return false; // botó antes: mejor ahora
    }
    return false;
  }

  /**
   * Estirada: solo si está cargando y la pelota pasa por el alcance ampliado pero NO va a entrar en el alcance
   * normal (el jugador está quieto, así que se puede predecir). Busca el punto más cercano de la trayectoria y
   * arranca la estirada LUNGE_CONTACT_S antes, para que el frame de contacto del clip coincida con la pelota.
   * Devuelve ese contacto (tiempo y posición) o null.
   */
  lungeContact(reachMult = 1): { t: number; x: number; y: number; z: number } | null {
    const pl = this.m.player;
    const s0 = this.m.ball.s;
    if ((!this.m.charging && !this.agilityDiveOn()) || pl.vanished || pl.stun > 0) return null;
    // con el COMBO de otra pasiva armado no hay estirada
    if (this.m.comboCtl.comboArmed && this.m.comboCtl.comboArmed !== 'agility') return null;
    const s = { ...s0 };
    let bounces = this.m.bounces;
    const dt = 1 / 120;
    let best: { t: number; x: number; y: number; z: number; d: number } | null = null;
    if (this.m.inReach(pl, s0, LUNGE_RANGE * reachMult, LUNGE_MAX_Z, true)) best = { t: 0, x: s0.x, y: s0.y, z: s0.z, d: this.m.reachDist(pl, s0) };
    // COMBO de AGILIDAD: en cuanto la pelota entra en su alcance, la pausa (pelota quieta y pantalla oscurecida) empieza YA y el
    // personaje se estira hasta ella desde ahí; antes esperaba a su punto más cercano y, con la pelota rápida, no llegaba
    if (this.agilityDiveOn() && best) return best;
    for (let t = dt; t < 1.2; t += dt) {
      const ev = stepBall(s, dt);
      if (ev === 'net' || s.x >= NET_X) break;
      if (ev === 'bounce' && ++bounces >= 2) break;
      // La estirada normal solo sirve para pelotas lejanas. El combo elegido también devuelve pelotas cercanas.
      if (!this.agilityDiveOn() && this.m.inReach(pl, s, HIT_RANGE, HIT_MAX_Z, true)) return null;
      if (this.m.inReach(pl, s, LUNGE_RANGE * reachMult, LUNGE_MAX_Z, true)) {
        const d = this.m.reachDist(pl, s);
        if (!best || d < best.d - 0.5) best = { t, x: s.x, y: s.y, z: s.z, d };
      }
    }
    // el punto más cercano aún está lejos en el tiempo: esperar
    if (!best || best.t > LUNGE_CONTACT_S + 1e-6) return null;
    return best;
  }

  /**
   * El jugador se lanza a por la pelota y devuelve SIEMPRE un globo, casi cayéndose. Se desplaza para que la
   * raqueta tendida llegue al punto de contacto justo en el frame del contacto; el golpe sale en ese momento
   * (lungeShot), no al empezar a tirarse.
   */
  playerLunge(c: { t: number; x: number; y: number; z: number }) {
    const pl = this.m.player;
    this.m.comboAgilityDive = false;
    this.m.chargeCtl.stopCharge();
    this.m.timing.clear(); // la estirada no se evalúa con Perfect Timing
    const side = c.y > pl.y ? 1 : -1; // lado de la pantalla hacia el que se tira
    pl.ch.facing = side;
    // hojas nuevas de NXO: estirada + recuperación dibujadas; si no, golpe y cuerpo inclinado de siempre
    const dived = pl.ch.lunge(side);
    if (!dived) pl.ch.swing();
    if (this.m.net) this.m.shot.setNetHit({ charged: false, overhead: false, volley: false, lunge: side }); // el rival repite la estirada

    // el cuerpo va a por la pelota en profundidad; de lado solo lo que no cubre el brazo tendido del clip
    const arm = dived ? LUNGE_ARM : HIT_RANGE / 1.25 * 0.6;
    const gapY = Math.abs(c.y - pl.y);
    // el cuerpo se desplaza de LADO hacia la pelota (en profundidad casi nada): el brazo tendido cubre como mucho el
    // 30 %; el resto lo recorre el cuerpo. El desplazamiento termina justo con el CONTACTO del sprite de la estirada (lungeSync)
    const tx = clamp(pl.x + clamp(c.x - pl.dir * 15 - pl.x, -25, 25), P_X[0], P_X[1]);
    const ty = clamp(c.y - side * Math.min(arm * 0.3, gapY), Y_MIN, Y_MAX);
    const ms = Math.max(60, c.t * 1000);
    if (dived) pl.ch.lungeSync(ms / 1000);
    this.m.tweens.add({ targets: pl, x: tx, y: ty, duration: ms, ease: 'Quad.easeOut' });
    // en red el rival ve la estirada AL EMPEZAR (no 0,2 s tarde con el golpe): lado y punto de llegada
    this.m.net?.sendAction('lunge', { side, x: pl.x, y: pl.y, tx, ty, ms });
    // inclinación de "casi me caigo" y recuperación tambaleante
    const rig = pl.ch.rig;
    this.m.tweens.killTweensOf(rig);
    if (!dived) this.m.tweens.chain({
      targets: rig,
      tweens: [
        { angle: 38 * side, duration: 120, ease: 'Quad.easeOut' },
        { angle: 38 * side, duration: 220 },
        { angle: 0, duration: 520, ease: 'Elastic.easeOut', easeParams: [1.2, 0.45] },
      ],
    });
    pl.stun = LUNGE_RECOVER + c.t; // tirado hasta el contacto y luego la recuperación de siempre
    this.m.hitFxCtl.dustFx(pl.x, pl.y);
    this.m.time.delayedCall(ms, () => this.m.hitFxCtl.dustFx(tx, ty)); // cae al suelo en el contacto
    this.m.lungeAt = this.m.time.now + c.t * 1000;
    if (c.t < 1 / 60) this.lungeShot(); // ya está en el punto más cercano: golpe en este frame
  }
  /** Contacto de la estirada; la variante de Combo puede devolver una pelota normal. */
  lungeShot(normalReturn = false) {
    this.m.hitDbg?.why('lunge');
    this.m.lungeAt = 0;
    if (this.m.player.racket || this.m.player.ch.pickingUp) return;
    this.m.tutMission('tDive'); // misión del tutorial: estirada
    if (!normalReturn) this.m.ev?.mark('dive');
    const s = this.m.ball.s;
    // La estirada normal devuelve un globo; la del Combo de Agilidad devuelve un golpe común.
    // nivel 9, P1: la estirada del COMBO de AGILIDAD va a una esquina (lejos del rival)
    // con la figura completada, a ESA figura (antes, en el tutorial, siempre a la esquina lejos del rival)
    const figAim = normalReturn ? this.m.comboGestureAim : null;
    if (normalReturn) this.m.comboGestureAim = null;
    // (usuario) de la figura, solo el lado (la profundidad, la de siempre); sin figura tocada, al medio
    const corner = figAim ? { x: NET_X + (COURT.right - NET_X) * rand(0.72, 0.85), y: clamp(figAim.y, COURT.top + 30, COURT.bottom - 30) }
      : normalReturn && this.m.comboNoFigure ? { x: NET_X + (COURT.right - NET_X) * rand(0.72, 0.85), y: LAT_C }
        : normalReturn ? this.m.tut.comboCornerSpot() : null;
    // COMBO de AGILIDAD: la calidad del golpe sigue a la figura (0 = trazo malo, 1 = círculos completos): golpe NORMAL y poco profundo si salió mal
    const q = normalReturn ? (this.m.comboGesturePerfect ? 1 : clamp(this.m.comboGestureScore, 0, 1)) : 0;
    const tgx = normalReturn && !figAim && !this.m.comboGesturePerfect ? NET_X + (COURT.right - NET_X) * (0.5 + 0.28 * q + rand(0, 0.07)) : corner?.x ?? NET_X + (COURT.right - NET_X) * rand(0.6, 0.85);
    const comboAgilityY = this.m.comboCtl.comboArmed === 'agility' && this.m.comboAgilitySide !== 0 ? LAT_C + this.m.comboAgilitySide * (HALF_W - 30) : undefined;
    const tgy = corner?.y ?? comboAgilityY ?? LAT_C + rand(-0.45, 0.45) * (HALF_W - 30);
    s.z = Math.max(s.z, 18);
    const guidedLob = this.m.tut.lungeLobSpot(); // nivel 9: círculo en la T del rival; nivel 7, P1: globo con círculo
    if (guidedLob) this.m.smashableLob(s, guidedLob.x, guidedLob.y); // nivel 7, P1: globo con círculo (su SMASH) // nivel 9, P1 con AGILIDAD: igual
    // nivel 9, P1: figura bien completada = golpe DIRECTO y muy rápido, como un SUPER SMASH
    // (usuario) y en TODAS las partidas (antes solo en el tutorial): con la figura incompleta, el golpe normal (más lento)
    else if (normalReturn && this.m.comboGesturePerfect) {
      aimShot(s, tgx, tgy, SHOT_SPEED * SMASH_SPEED_MULT * AGILITY_COMBO_K, 6);
      this.m.flattenShot(s, tgx, tgy, SHOT_SPEED * SMASH_SPEED_MULT * AGILITY_COMBO_K, 6);
      if (apexOf(s) > NO_LOB_APEX) aimNoLob(s, tgx, tgy, SHOT_SPEED * SMASH_SPEED_MULT * AGILITY_COMBO_K, 6); // (17-12-2026) nunca un globo
    }
    // (17-12-2026, usuario: "pegado a la red sale un globo demasiado arriba; como máximo un golpe normal, mejor que toque la red y siga") el
    // COMBO apunta con aimNoLob: pegado a la red aimShot alargaba el vuelo hasta pasar la cinta (a 15-30 px el arco subía 240-540, normal ~110)
    else if (normalReturn) aimNoLob(s, tgx, tgy, SHOT_SPEED * (1 + (AGILITY_COMBO_K * 1.4 - 1) * q), 18); // de un golpe normal (q 0) a lo más rápido (q 1)
    else aimShot(s, tgx, tgy, SHOT_SPEED * 0.72, 80); // estirada normal (DEFENSIVO): globo
    if (normalReturn && q >= 0.6) this.m.oneBounce(s, tgx); // (usuario) el golpe del COMBO bota UNA vez en la cancha rival; solo si la figura salió bien: el empujón del bote hacía un globo raro con el golpe flojo
    this.m.ball.setPower(false);
    // ESPECIAL armado: la estirada NO lo gasta (se pagó su recarga al armarlo) y sigue armado para tu próximo golpe, pero
    // este globo no es un tiro de poder: se apaga el fuego de la pelota y vuelve a encenderse cuando el rival la devuelve
    // (botHit / netApplyHit). Antes la pelota seguía encendida como si fuera un SMASH.
    if (this.m.smashImpact.smashArmed) this.m.ball.setIgnited(false);
    if (!normalReturn) this.m.raiseLobForBot(s);
    this.m.ball.setKind(normalReturn ? 'normal' : 'lob');
    if (normalReturn) this.m.ball.setComboTrail(passiveOf(getPlayer().equipped.skin)?.color ?? 0xffffff, this.m.comboGesturePerfect); // (usuario) estrella al 100 %
    if (normalReturn && this.m.net) this.m.shot.setNetHit({ combo: true, comboPush: this.m.comboCtl.comboPushMs() }); // con su empuje
    this.m.lastHitter = 'player';
    if (normalReturn) this.m.comboCtl.comboNameText(this.m.player);
    if (normalReturn) this.m.comboCtl.armComboPush(); // la estirada de AGILIDAD también empuja, como los demás COMBOS
    this.m.state.setBounces(0, 'lungeShot');
    this.m.ai.onPlayerHit(false);
    const comboSound = normalReturn && this.m.comboCtl.comboResponseSoundPending ? 'disparo' : undefined; // golpe del COMBO: disparo
    this.m.comboCtl.setComboResponseSoundPending(false);
    this.m.hitFxCtl.hitFx(s.x, s.y, s.z, false, 0.15, false, undefined, comboSound);
  }

  /**
   * (usuario) pone la pelota (y el punto de contacto c) en el CENTRO del dibujo de a: la altura sale de la proyección y el lado, de cuánto se
   * mueve en pantalla un paso lateral. Para la estirada del COMBO de AGILIDAD, con el cuerpo ladeado
   */
  ballToSpriteCenter(a: Actor, c: { x: number; y: number; z: number }) {
    const sp = spritesIn(a.ch).find((o) => o.visible);
    if (!sp) return;
    const b = sp.getBounds();
    const g0 = project(c.x, c.y, 0);
    const up = g0.sy - project(c.x, c.y, 1).sy;
    const side = project(c.x, c.y + 1, 0).sx - g0.sx;
    if (Math.abs(side) > 1e-3) c.y = clamp(c.y + (b.centerX - g0.sx) / side, Y_MIN - 40, Y_MAX + 40);
    const g1 = project(c.x, c.y, 0);
    if (up > 1e-3) c.z = clamp((g1.sy - b.centerY) / up, 12, HIT_MAX_Z * 1.6);
    Object.assign(this.m.ball.s, { x: c.x, y: c.y, z: c.z });
    this.m.ball.render(0);
  }

  /**
   * (usuario, 18-12-2026) la estirada del COMBO de AGILIDAD armado solo corre si nada con más prioridad la reemplaza: el DEFENSIVO que estás
   * usando, el ESPECIAL o la ULTI armados (estos salen primero y el COMBO queda guardado para la siguiente devolución).
   */
  agilityDiveOn(): boolean {
    if (!this.m.comboAgilityDive) return false;
    if (this.m.userDef.dashRun) return false;
    if (!this.m.serveLock && (this.m.smashImpact.smashArmed || this.m.inferno.armed || this.m.infernoCtl.infernoPending)) return false;
    return true;
  }

  checkHits() {
    if (this.rallyForcedShot || this.m.tut.ballHeld()) return; // nivel 9, P1: pelota parada en las pausas del COMBO (y el guion de AGILIDAD)
    const s = this.m.ball.s;
    // el SAQUE no se golpea hasta que bota; si antes toca a alguien del equipo que recibe, el punto es del que saca
    if (this.m.serving) {
      if (!this.m.tut.serveRestGuided()) this.m.serveFlow.checkServeBodyTouch();
      return;
    }
    if (this.m.tut.blockHits(s)) return; // los golpes de la guía (guideCheckHits)
    if (performance.now() < this.m.duelLobUntil) return; // globo del duelo recién salido: aún sobre la red, nadie lo alcanza
    // REMATE del BOT: el golpe lo da tickBotRemate
    if (this.m.botRemate) return;
    if (this.m.botRemateCtl.canBotStartRemate(s)) {
      this.m.botRemateCtl.startBotRemate();
      return;
    }
    if (this.m.lastHitter !== 'player' && s.x < NET_X && s.vx < 0) {
      if (this.m.shot.dashHit?.flash) return;
      // 2v2: el aliado bot SIN RAQUETA al que le llega el ESPECIAL rival: ¡A LAS ESTRELLAS! (como tú)
      const al = this.m.ally;
      if (this.m.doublesOffline && al && al.racket && !al.launched && this.m.ball.power && !this.m.shot.infernoFlight && this.m.lastHitter === 'bot' && !this.m.serveBlocked(al) && this.m.inReach(al) && !this.m.inReach(this.m.player)) {
        this.m.skyCtl.skyLaunch(al);
        return;
      }
      // 2v2: el aliado devuelve la pelota que tú no alcanzas. Contra bots también el ESPECIAL / ULTI rival: le revienta igual que
      // a ti (aturdido + devolución floja; la ULTI además le hace volar la raqueta: allyImpact)
      if (this.m.doubles && (!this.m.ball.power || this.m.doublesOffline) && !this.m.lungeAt && this.m.doublesCtl.allyCanHit(s)) {
        // como el rival: espera a tener la pelota junto a la raqueta y da el paso hasta ella (antes le pegaba apenas
        // entraba en su alcance, a veces lejos)
        const contact = this.m.allyDashBall ? this.defensiveContact(al!, s) : null;
        if (this.m.allyDashBall ? !contact : !this.atContact(al!, s)) return;
        if (contact) this.m.alignDefensiveContact(al!, contact);
        else this.m.snapToBall(al!, true);
        if (this.m.ball.power && this.m.lastHitter === 'bot') this.m.doublesCtl.allyImpact();
        else this.m.doublesCtl.allyHit();
        return;
      }
      // 2v2: el resto del saque es de tu compañero (bot o humano): tú no la alcanzas
      if (this.m.serveBlocked(this.m.player)) return;
      // sin raqueta (ULTI recibida) no se devuelve nada: la pelota pasa... salvo el ESPECIAL del rival: ¡A LAS ESTRELLAS!
      if (this.m.player.racket) {
        if (this.m.ball.power && !this.m.shot.infernoFlight && this.m.lastHitter === 'bot' && this.m.inReach(this.m.player)) this.m.skyCtl.skyLaunch(this.m.player);
        return;
      }
      // REMATE del globo: el golpe lo da el toque o el aro (tickRemate); tras un golpe al aire, un instante sin golpear
      if (this.m.remateCine || this.m.remateRecover > 0 || this.m.remateFall) return;
      // golpe al aire (MUY PRONTO): no se le pega de inmediato; tras el bote sí (hay que ir a buscarla)
      if (this.m.remateWhiffBlock) {
        if (this.m.bounces === 0) return;
        this.m.remateWhiffBlock = false;
      }
      if (this.m.shot.dashHit && !this.m.shot.dashHit.slowmo && s.z > DEFENSIVE_CONTACT_Z) {
        if (this.defensiveContact(this.m.player, s)) this.m.smashImpact.forcedHit();
        else if (this.m.inferno.armed && !this.m.serveLock) this.m.infernoCtl.tryInferno();
        return;
      }
      if (!this.m.comboCtl.comboArmed && this.m.remateCtl.canStartRemate(s)) {
        this.m.remateCtl.startRemate();
        return;
      }
      const defending = this.m.shot.dashHit && !this.m.shot.dashHit.slowmo;
      const contact = defending ? this.defensiveContact(this.m.player, s, !!this.m.shot.dashHit?.blink) : null;
      if (defending && !contact) {
        if (this.m.inferno.armed && !this.m.serveLock) this.m.infernoCtl.tryInferno();
        return;
      }
      if (contact) this.m.alignDefensiveContact(this.m.player, contact);
      // ULTI del rival: si la tocas te aturde SIEMPRE (aunque estés en ZONA o tengas tu ULTI armada)
      if (this.m.ball.power && this.m.lastHitter === 'bot' && this.m.shot.infernoFlight) {
        if (this.m.inReach(this.m.player)) this.m.smashImpact.playerImpact();
        return;
      }
      // ESPECIAL (SMASH) del rival: si la alcanzas te revienta (aturdido + devolución floja). En ZONA lo resistes (aturdido menos).
      // ya no hay devolución PERFECT (tocar justo en el bote la devolvía): el ESPECIAL no se devuelve
      if (this.m.ball.power && this.m.lastHitter === 'bot' && !this.m.inferno.armed && !this.m.zone.active('player')) {
        if (this.m.inReach(this.m.player)) this.m.smashImpact.playerImpact();
        return;
      }
      // en ZONA lo RESISTES: "¡RESISTE!" y aturdido solo 1 s
      if (this.m.ball.power && this.m.lastHitter === 'bot' && !this.m.inferno.armed && this.m.zone.active('player')) {
        if (this.m.inReach(this.m.player)) this.m.smashImpact.playerImpact(true);
        return;
      }
      // INFERNO DRIVE armada: contacto viable con el desplazamiento especial → cinemática de 2 s
      // (durante el saque y su resto no salen: quedan armados para el siguiente golpe)
      // estirada en curso: el golpe sale en el frame del contacto
      if (this.m.lungeAt) {
        if (this.m.time.now >= this.m.lungeAt) this.lungeShot();
        return;
      }
      if (this.m.inferno.armed && !this.m.serveLock && this.m.infernoCtl.tryInferno()) return;
      // ESPECIAL armado: un poco más de alcance para la pelota que viene cerca (SMASH_REACH)
      const reach = this.m.smashImpact.smashArmed && !this.m.serveLock ? HIT_RANGE * SMASH_REACH : HIT_RANGE;
      // si tu COMPAÑERO humano también la alcanza y está claramente
      // más cerca, la deja él: solo pega uno (antes pegaban los dos y al invitado se le "deshacía" el golpe)
      if (this.m.net2 && this.m.allyRemote && this.m.ally && !this.m.serveLock && this.m.inReach(this.m.ally, s) && this.m.reachDist(this.m.ally, s) + 10 < this.m.reachDist(this.m.player, s)) return;
      if (this.m.net2 && this.m.net2Ctl.mateRemating) return; // (18-12-2026) su REMATE en curso: esa pelota es de él
      // golpe normal / cargado: además del alcance en el suelo, la pelota tiene que tocar el CÍRCULO INTERNO del personaje (match/rally/innerCircle.ts)
      if (!this.agilityDiveOn() && this.m.inReach(this.m.player, s, reach) && inInnerCircle(this.m.player, s)) {
        // espera al punto MÁS CERCANO de la pelota a la raqueta (antes bastaba con 0,45 del alcance)
        const nextS = { ...s, x: s.x + s.vx / 60, y: s.y + s.vy / 60, z: s.z + s.vz / 60 };
        if (!contact && !this.atContact(this.m.player, s, 0.15) && this.m.inReach(this.m.player, nextS, reach)) return;
        if (!contact && this.waitBallDrop(s, reach)) return;
        // SMASH de habilidad con contacto confirmado: 1 s de cinemática y luego el golpe (una vez)
        if (!(this.m.smashImpact.smashArmed && !this.m.serveLock && this.m.smashImpact.startSmashCine())) this.playerHit();
      }
      else {
        let c = this.agilityDiveOn() ? this.m.comboCtl.comboAgilityContact() : this.lungeContact(1);
        // (16-12-2026, usuario: "a veces no lo hace") AGILIDAD armada sin punto de estirada (globo alto, pelota ya encima, el cálculo del
        // DEFENSIVO no da contacto): con la pelota a tu alcance normal se estira AHÍ MISMO. Antes no golpeaba y el punto se perdía
        if (!c && this.agilityDiveOn() && this.m.inReach(this.m.player, s, reach) && inInnerCircle(this.m.player, s) && this.atContact(this.m.player, s)) c = { t: 0, x: s.x, y: s.y, z: s.z };
        if (c) {
          if (this.agilityDiveOn()) this.m.comboCtl.startComboAgilityCine(c);
          else this.playerLunge(c);
        }
      }
    } else if (this.m.simBots && !this.m.net2Ctl.botRemote && this.m.lastHitter !== 'bot' && s.x > NET_X && s.vx > 0 && this.m.bot.racket && this.m.ball.power && !this.m.shot.infernoFlight && this.m.inReach(this.m.bot)) {
      this.m.skyCtl.skyLaunch(this.m.bot); // el bot sin raqueta recibe tu ESPECIAL: ¡A LAS ESTRELLAS!
    } else if (this.m.simBots && !this.m.net2Ctl.botRemote && this.m.lastHitter !== 'bot' && s.x > NET_X && s.vx > 0 && this.m.bot.stun <= 0 && !this.m.bot.racket && !this.m.bot.ch.pickingUp && !this.m.bot.remateLanding && !this.m.tut.botReturnScripted()) { // no golpea a mitad de la recogida // nivel 8, P2: devuelve el guion
      // nivel 2, P2: el SAQUE CON EFECTO no se devuelve (punto tuyo)
      const outside = this.m.botDriver.rivalChasesOutside(s);
      const contact = this.m.brain.dashBall || outside ? this.m.botDriver.rivalContact(s, outside) : null;
      // tras su DEFENSIVO, si el contacto alineado no sirve (pelota junto a
      // la red o más de 2 m), le queda el golpe normal con su alcance de siempre (antes esperaba solo ese contacto y la pelota pasaba)
      if (outside && !contact) return;
      // nivel 2, P3: el bot SIEMPRE devuelve tu saque (alcance amplio): es la MISMA pelota, no una nueva
      const near = !!contact || this.m.inReach(this.m.bot) || (this.m.tut.guidedLobInPlay() && this.m.inReach(this.m.bot, s, HIT_RANGE * 2.4));
      // ESPECIAL del BOT: con él listo (y decidido para esta pelota) llega un poco más lejos, y ese golpe es su ESPECIAL
      // (16-12-2026, usuario: "a veces el rival no hace el COMBO") con su COMBO listo, su golpe ES el COMBO: ni remate normal, ni ESPECIAL
      // (con el alcance del ESPECIAL igual llega, pero golpea con el COMBO), ni ULTI
      const comboFirst = this.m.remoteComboCtl.botComboFirst(this.m.bot);
      const smashReach = !near && !this.m.ball.power && !this.m.serveLock && this.m.botDriver.botSmashRoll() && this.m.inReach(this.m.bot, s, HIT_RANGE * SMASH_REACH);
      // GLOBO del duelo: el bot se tira a por él (estirada) si no llega con el alcance normal
      if (!near && !smashReach && this.m.duelCtl.duelDefend === 'bot' && this.m.ball.shotKind === 'lob' && this.m.duelCtl.botDuelLunge(s)) return;
      if (this.m.botDefTrace && this.m.brain.dashBall && !contact) this.m.botDefTrace.noContact = this.m.botDriver.rivalContactWhy(s, outside);
      // COMBO de AGILIDAD: se estira desde lejos (pausa + cinemática), como el tuyo
      if (!near && !smashReach && !contact && this.m.remoteComboCtl.botAgilityDive(s)) return;
      if (near || smashReach) {
        if (this.m.botDefTrace) this.m.botDriver.botDefLog(`GOLPEA: ${contact ? 'contacto del DEFENSIVO' : near ? 'golpe normal (sin contacto del DEFENSIVO)' : 'alcance del ESPECIAL'} · ${this.m.botDriver.botDefPos(s)}`, true);
        // DESTELLO con la pelota retenida: golpea cuando ya reapareció (antes podía golpear, y lanzar su ESPECIAL, a mitad del destello)
        if (this.m.bot.vanished && this.m.brain.dashBall && this.m.botDriver.botDefHeld()) return;
        if (contact) {
          const fly = this.m.netBotFly?.actor === this.m.bot ? this.m.netBotFly : null;
          // con la pelota RETENIDA por su
          // DEFENSIVO, el vuelo (SOMBRA, SUPERSALTO, VOLTERETA, PATINAJE) termina entero en el punto del golpe y recién entonces golpea (y, si le
          // toca, su ESPECIAL con su cinemática). Sin la pelota retenida, como antes: corta el vuelo y golpea ya
          if (fly && this.m.botDriver.botDefHeld() && fly.t < fly.dur) {
            if (!fly.aimed) {
              fly.aimed = true;
              fly.to = { x: contact.x, y: contact.y };
            }
            return;
          }
          if (fly) {
            fly.to = { x: contact.x, y: contact.y };
            this.m.netRemotePowers.netEndBotFly(true);
          }
          this.m.alignDefensiveContact(this.m.bot, contact, !!this.m.brain.dashBall);
        } else {
          if (!this.atContact(this.m.bot, s)) return;
          this.m.snapToBall(this.m.bot, true);
        }
        // en ZONA el rival RESISTE el ESPECIAL; la ULTI aturde siempre
        if (this.m.ball.power && (this.m.shot.infernoFlight || !this.m.zone.active('bot'))) this.m.smashImpact.fireImpact();
        else if (this.m.ball.power && !this.m.shot.infernoFlight) this.m.smashImpact.fireImpact(true);
        else if (near && !contact && !comboFirst && this.m.botRemateCtl.canBotUseNormalSmash(s)) this.m.botRemateCtl.botNormalSmash();
        else if (smashReach) this.m.botDriver.botHit(false, 'fire', !comboFirst);
        else if (contact || comboFirst || !this.m.ultiCtl.botUlti(s)) this.m.botDriver.botHit();
      }
    }
  }

  /**
   * GOLPE CARGADO AL MÁXIMO: destello corto en el contacto de la raqueta con la pelota (estrella blanca de 4 puntas que
   * gira y se apaga + núcleo brillante). ~180 ms; se suma a la onda expansiva de siempre (shockFx).
   */
  maxContactFlash(x: number, y: number, k: number) {
    const s = Math.max(0.7, k);
    const ADD = Phaser.BlendModes.ADD;
    const core = this.m.add.circle(x, y, 16 * s, 0xffffff, 1).setDepth(3600).setBlendMode(ADD);
    this.m.tweens.add({ targets: core, scale: { from: 0.6, to: 2.2 }, alpha: { from: 1, to: 0 }, duration: 160, ease: 'Quad.easeOut', onComplete: () => core.destroy() });
    const halo = this.m.add.circle(x, y, 26 * s, 0xfff3a0, 0.55).setDepth(3599).setBlendMode(ADD);
    this.m.tweens.add({ targets: halo, scale: { from: 0.8, to: 2.6 }, alpha: { from: 0.6, to: 0 }, duration: 220, ease: 'Cubic.easeOut', onComplete: () => halo.destroy() });
    for (const [rot, len] of [[0, 1], [Math.PI / 4, 0.55]] as const) {
      const st = this.m.add.star(x, y, 4, 3 * s, 46 * s * len, 0xffffff, 1).setDepth(3601).setBlendMode(ADD).setRotation(rot);
      this.m.tweens.add({ targets: st, scale: { from: 0.4, to: 1.15 }, angle: st.angle + 35, alpha: { from: 1, to: 0 }, duration: 190, ease: 'Cubic.easeOut', onComplete: () => st.destroy() });
    }
  }

  /** partes de playerHit: a dónde va el golpe y con qué fuerza según su tipo (COMBO, ESPECIAL / ULTI, remate, cargado o normal) */
  private chooseShotTarget(o: {
    precisionTarget: PrecisionTarget | undefined; strengthHit: boolean; netVolley: boolean; power: boolean; atNet: boolean; inferno: boolean;
    shortSpecial: boolean; superHit: boolean; specialAimX: number | undefined; remate: boolean; rs: MatchScene['remateShot']; aerialDefensive: boolean;
    forced: boolean; charged: boolean; comboRelease: { target?: PrecisionTarget; direction?: Phaser.Math.Vector2; intent?: ReturnType<HitsCtl['shotFromJoystick']> } | undefined;
    volley: boolean; c: number; fxDelay: number;
  }) {
    const { precisionTarget, strengthHit, netVolley, power, atNet, inferno, shortSpecial, superHit, specialAimX, remate, rs, aerialDefensive, forced, charged, comboRelease, volley, c, fxDelay } = o;
    const depth = (a: number, b: number) => NET_X + (COURT.right - NET_X) * rand(a, b);
    const lat = (k: number) => LAT_C + clamp(k, -1, 1) * (HALF_W - 30);
    let tx: number;
    let ty: number;
    let speed = SHOT_SPEED;
    let margin = 18;
    let kind: ShotKind = 'normal';
    let dead = false;
    /** cortita CARGADA: bote aún más bajo que la dejada normal */
    let deadHard = false;
    /** DROP SHOT 0: cortita cargada al máximo con efecto hacia atrás */
    let dropZero = false;
    /** parte de `speed` que aporta la carga (0 sin cargar): TEMPRANO solo penaliza esto (Perfect Timing) */
    let chargePart = 0;

    if (precisionTarget) {
      tx = precisionTarget.x;
      ty = precisionTarget.y;
      kind = 'side';
      // golpe fuerte y plano al cuadro elegido
      const boost = (COMBO.precisionSpeed - 1) * comboMasteryMultiplier(masteryLevel(getProfile().masteryPoints));
      speed = SHOT_SPEED * (1 + boost * (this.m.comboGesturePerfect ? 1 : 0.3 + 0.5 * this.m.comboGestureScore)) * PRECISION_SHOT_K; // (usuario) más fuerte
      margin = this.m.comboGesturePerfect ? COMBO.precisionMargin : COMBO.precisionMargin + 8;
    } else if (strengthHit) {
      // Fuerza usa la dirección lateral, incluso al apuntar arriba o abajo.
      const side = this.m.comboStrengthSide !== 0 ? this.m.comboStrengthSide : this.shotSide();
      tx = netVolley ? depth(0.5, 0.8) : depth(0.6, 0.88);
      ty = lat(side === 0 ? rand(-0.35, 0.35) : side * rand(0.75, 1));
      speed = SHOT_SPEED * (netVolley ? 1.25 : 1);
      kind = side === 0 ? 'normal' : 'side';
      this.lobCurve = false;
    } else if (power) {
      const netSpecial = atNet && !inferno;
      const rivalServiceLine = COURT.right - (this.m.guideServiceLine() - COURT.left);
      // cerca de la línea de la T (el fondo del cuadro de saque del rival), no a mitad de camino
      tx = shortSpecial ? rivalServiceLine - 35
        : netSpecial ? clamp(rivalServiceLine, NET_X + 110, COURT.right - 90) : depth(0.72, 0.9);
      // ESPECIAL y ULTI: sin joystick, al MEDIO; derecha / izquierda, a ese lado (antes el ESPECIAL iba
      // siempre a la esquina contraria al rival)
      {
        // solo el joystick de AHORA: la cinemática congela el reloj del juego y la "última dirección reciente" de antes
        // (venía corriendo) seguía contando, por eso la ULTI salía a un lado sin tocar el joystick
        const d = this.m.autoPlay ? this.m.autoAim : this.inputVector();
        const aimX = shortSpecial && Math.abs(d.x) <= 0.3 ? specialAimX ?? d.x : d.x;
        if (shortSpecial && Math.abs(aimX) > 0.3) ty = this.m.guideTargetY(Math.sign(aimX));
        else if (shortSpecial || netSpecial) ty = clamp(this.m.player.y, COURT.top + 24, COURT.bottom - 24);
        else ty = Math.abs(aimX) > 0.3 ? LAT_C + Math.sign(aimX) * rand(0.7, 0.92) * (HALF_W - 30) : LAT_C + rand(-0.08, 0.08) * HALF_W;
      }
      // multiplicadores una sola vez (el potenciado del globo solo existe armando el SMASH normal)
      speed = SHOT_SPEED * SMASH_SPEED_MULT * (inferno ? INFERNO.speedMult : superHit ? LOB_SMASH.powerMult : 1) * (shortSpecial ? NET_SPECIAL_SPEED_K : 1); // ESPECIAL en la red: +30 %
      margin = 6;
    } else if (remate && rs) {
      // REMATE con cámara lenta: al cuadro elegido; SMASH! = más fuerte
      tx = rs.tx;
      ty = rs.ty;
      speed = rs.speed;
      margin = REMATE.margin;
    } else if (remate) {
      // fuerte, plano y profundo; el joystick elige el lado (si no, lejos del rival)
      const d = this.shotDir();
      tx = depth(0.7, 0.9);
      ty = Math.abs(d.x) > 0.3 ? lat(Math.sign(d.x) * rand(0.7, 0.95)) : this.m.bot.y > LAT_C ? COURT.top + rand(30, 70) : COURT.bottom - rand(30, 70);
      // desde el fondo, menos fuerte; y si sale del DEFENSIVO, más flojo todavía
      speed = SHOT_SPEED * LOB_SMASH.remateMult * this.m.backcourtSmashK() * (aerialDefensive || forced ? LOB_SMASH.defensiveK : 1);
      margin = 6;
    } else if (charged) {
      // tiro cargado: más rápido cuanto más carga; el joystick decide el tipo
      // la CORTITA cargada (joystick abajo) recién desde el nivel 5: antes sale un cargado normal
      const shot0 = comboRelease?.intent ?? this.shotFromJoystick();
      const shot = shot0 === 'drop' && !this.m.chargeCtl.chargeDropOk() ? 'normal' : shot0;
      const d = comboRelease?.direction ?? this.shotDir();
      // abajo = cortita y arriba = globo SIEMPRE (también de volea); la volea plana solo sin esas direcciones
      if (volley && shot !== 'drop' && shot !== 'lob') {
        // volea rápida y plana
        tx = depth(0.55, 0.8);
        ty = lat(d.x * 0.9 + rand(-0.15, 0.15));
        speed = SHOT_SPEED * (1.4 + 0.35 * c);
        chargePart = SHOT_SPEED * 0.35 * c;
        margin = 6;
        kind = Math.abs(d.x) > 0.3 ? 'side' : 'normal';
      } else if (shot === 'drop') {
        // cortita cargada (en diagonal, a ese lado). Solo AL MÁXIMO es la muerta (pegada a la red y casi sin bote); con
        // menos carga cae algo más lejos y bota como una dejada normal (antes, a media carga ni botaba)
        const full = c >= 0.995 && this.m.tut.dropZeroAllowed() && this.m.chargeCtl.chargeDropOk(); // antes: this.guide !== 'spin' // DROP SHOT 0 desde el nivel 5
        const short = 1 - c; // 0 al máximo
        tx = full ? depth(0.08, 0.2) : depth(0.12 + 0.1 * short, 0.24 + 0.1 * short);
        ty = lat(this.diagLat(d));
        speed = SHOT_SPEED * (0.85 + 0.15 * c);
        chargePart = SHOT_SPEED * 0.15 * c;
        margin = full ? 5 : 8;
        dead = true;
        deadHard = full; // solo al máximo casi no levanta al botar
        kind = 'drop';
        // AL MÁXIMO es el DROP SHOT 0: efecto hacia atrás (al botar en su campo vuelve a tu cancha y es tu
        // punto; el rival solo lo salva tocándola ANTES del bote). Lleva el efecto de ventilador (DropZeroFx).
        dropZero = full;
        // aviso sobre el jugador: es un golpe que suele dar punto (se ve en el instante del golpe)
        this.m.time.delayedCall(fxDelay, () => {
          const h = this.m.headPos(this.m.player);
          this.m.popText(h.x, h.y - 10, full ? '¡DROP SHOT 0!' : 'CORTITA', full ? '#bfffe0' : '#9dffb0', full ? 34 : 30);
        });
      } else if (shot === 'lob' && c >= 0.995) {
        // GLOBO DISPARADO: cargado al MÁXIMO sale rápido y tenso a una de las dos ESQUINAS del fondo rival:
        // la que marque el joystick (izquierda / derecha); sin lado, la contraria a donde está el rival. La cámara se
        // aleja mientras vuela (maxLob) y la pelota lleva el brillo y los rayos del máximo con su estela amarilla
        const side = d.x < -0.2 ? -1 : d.x > 0.2 ? 1 : this.m.bot.y > LAT_C ? -1 : 1;
        tx = depth(0.93, 0.965);
        ty = lat(side * rand(0.88, 0.95));
        speed = SHOT_SPEED * MAX_LOB.speed;
        chargePart = SHOT_SPEED * 0.2;
        margin = MAX_LOB.margin;
        kind = 'lob';
        this.m.maxLob = { hitter: 'player' };
        this.m.maxLobWide = false;
        this.lobCurve = true;
        this._missionShot = 'maxLob'; // MISIONES: ESPECIAL + GLOBO MÁXIMO
        this.m.tutMission('tChargedLob'); // tutorial
        const h = this.m.headPos(this.m.player);
        this.m.popText(h.x, h.y - 10, '¡GLOBO!', '#ffe680', 30);
      } else if (shot === 'lob') {
        // arriba: GLOBO cargado, alto y muy profundo (más carga = más alto y más al fondo)
        tx = depth(0.86 + 0.06 * c, 0.95 + 0.03 * c);
        ty = lat(this.diagLat(d));
        speed = SHOT_SPEED * (0.9 + 0.15 * c);
        chargePart = SHOT_SPEED * 0.15 * c;
        margin = 80 + 30 * c;
        kind = 'lob';
      } else if (shot === 'left' || shot === 'right') {
        tx = depth(0.55, 0.85);
        ty = lat((shot === 'left' ? -1 : 1) * rand(0.85, 1));
        speed = SHOT_SPEED * (1.3 + 0.3 * c);
        chargePart = SHOT_SPEED * 0.3 * c;
        margin = 10;
        kind = 'side';
      } else {
        tx = depth(0.65, 0.9);
        ty = lat(rand(-0.4, 0.4));
        speed = SHOT_SPEED * (1.25 + 0.3 * c);
        chargePart = SHOT_SPEED * 0.3 * c;
        margin = 12;
      }
    } else {
      // tipo de golpe según el joystick JUSTO al golpear (o su última dirección reciente)
      const shot = comboRelease?.intent ?? this.shotFromJoystick();
      const d = comboRelease?.direction ?? this.shotDir();
      // volea en la red (sin cargar): plana y rápida al lado que marque el joystick (abajo = dejada, arriba = globo)
      const netShot = netVolley && (shot === 'normal' || shot === 'left' || shot === 'right');
      if (netShot) {
        tx = depth(0.5, 0.8);
        ty = lat(shot === 'left' ? -rand(0.7, 0.95) : shot === 'right' ? rand(0.7, 0.95) : d.x * 0.8 + rand(-0.25, 0.25));
        speed = SHOT_SPEED * 1.25;
        margin = 6;
        kind = shot === 'normal' ? 'normal' : 'side';
      } else switch (shot) {
        case 'drop': // abajo: pelota corta, junto a la red (abajo + lado = cortita a ese lado)
          tx = depth(0.1, 0.25);
          ty = lat(this.diagLat(d));
          speed = SHOT_SPEED * 0.8;
          margin = 8;
          kind = 'drop';
          break;
        case 'lob': // arriba: globo alto y profundo (arriba + lado = globo a ese lado)
          tx = depth(0.82, 0.94);
          ty = lat(this.diagLat(d));
          speed = SHOT_SPEED * 0.85;
          margin = 75;
          kind = 'lob';
          break;
        case 'left': // izquierda de la pantalla = y menor
          tx = depth(0.6, 0.88);
          ty = lat(-rand(0.75, 1));
          kind = 'side';
          break;
        case 'right':
          tx = depth(0.6, 0.88);
          ty = lat(rand(0.75, 1));
          kind = 'side';
          break;
        default: // neutro: golpe normal
          tx = depth(0.55, 0.88);
          ty = lat(rand(-0.35, 0.35));
      }
    }
    return { tx, ty, speed, margin, kind, dead, deadHard, dropZero, chargePart };
  }

  /** parte de playerHit: aviso de BIEN / PERFECTO, racha de PERFECTO, misiones y ganchos del tutorial del golpe */
  private hitRewards(timed: TimingResult | null, charged: boolean, kind: ShotKind, s: BallState, fxDelay: number, power: boolean, inferno: boolean, remate: boolean, rs: MatchScene['remateShot'], c: number) {
    // CORTITA cargada: solo su aviso "CORTITA" (es peligrosa y tiene que leerse); sin BIEN / PERFECTO encima
    if (timed && timed.grade !== 'none' && !(charged && kind === 'drop')) {
      const grade = timed.grade;
      const contact = project(s.x, s.y, s.z);
      this.m.time.delayedCall(fxDelay, () => playTimingFx(this.m, grade, this.m.headPos(this.m.player), { x: contact.sx, y: contact.sy }));
    }
    // RACHA de PERFECTO (golpes con toque evaluado; el golpe forzado del DEFENSIVO no la toca)
    if (timed) {
      this.m.perfectStreak = nextStreak(this.m.perfectStreak, timed.grade);
      const n = this.m.perfectStreak;
      if (n >= TIMING.streak.from) {
        this.m.smashBtn.reduceCooldown(TIMING.streak.cdS);
        this.m.dashBtn.reduceCooldown(TIMING.streak.cdS);
        this.m.time.delayedCall(fxDelay, () => playStreakFx(this.m, n, this.m.headPos(this.m.player)));
      }
      // en red el rival ve tu nota (¡PERFECTO! / BIEN / PRONTO / TARDE) y tu racha sobre tu personaje
      if (timed.grade !== 'none' && timed.grade !== 'off' && !(charged && kind === 'drop')) this.m.net?.sendAction('timing', { grade: timed.grade, streak: n, ms: fxDelay });
    }
    if (power && !inferno) this._missionShot = 'special'; // MISIONES: tu ESPECIAL (la ULTI no cuenta); el GLOBO máximo se marca en su rama
    // misiones del tutorial (domain/tutorialMissions.ts)
    if (power && !inferno) this.m.tutMission('tSpecial');
    if (inferno) this.m.tutMission('tUlti');
    if (remate) this.m.tutMission('tRemate');
    // SMASH SIMPLE (remate automático o remate sin acertar el aro): "SMASH" chico y blanco; el SUPER SMASH tiene el suyo grande
    if (remate && !power && !rs?.perfect) this.m.smashImpact.simpleSmashText(this.m.player, fxDelay);
    if (charged && !power && c >= 0.5) this.m.tutMission('tCharge');
    if (timed?.grade === 'good' || timed?.grade === 'perfect') this.m.tutMission('tGood');
    if (timed && this.m.perfectStreak >= 2) this.m.tutMission('tStreak2');
    this.m.tut.onChargedHit(charged, c); // nivel 2: paso de la práctica de la carga
    this.m.lessonPlayerHit(!!power && !inferno); // ejercicio de los niveles 3 y 4
  }

  /** parte de playerHit: efectos del impacto (choque del cargado al 100 %, destello del estilo, onda del remate, SUPER SMASH) */
  private hitImpactFx(s: BallState, fxDelay: number, power: boolean, charged: boolean, c: number, remate: boolean, lobRemate: boolean, rs: MatchScene['remateShot'], superHit: boolean) {
    if (charged && !power && c >= 0.995) {
      const pc = project(s.x, s.y, s.z);
      this.m.time.delayedCall(fxDelay, () => {
        shockFx(this.m, pc.sx, pc.sy, pc.s);
        sfx(this.m, 'electricidad', 0.8); // choque eléctrico del golpe cargado al 100 %
        this.maxContactFlash(pc.sx, pc.sy, pc.s);
      });
    }
    // estilo equipado: destello de su color en la raqueta (el clásico no añade nada)
    const look = this.m.look;
    if (!power && getProfile().style !== 'classic') {
      const p0 = project(s.x, s.y, s.z);
      this.m.time.delayedCall(fxDelay, () => {
        const ring = this.m.add.circle(p0.sx, p0.sy, 10 * p0.s, look.trail, 0).setStrokeStyle(5 * p0.s, look.trail, 0.9).setDepth(3499).setBlendMode(Phaser.BlendModes.ADD);
        this.m.tweens.add({ targets: ring, scale: 3.2, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      });
    }
    if (remate) {
      const [rx, ry, rz] = [s.x, s.y, s.z];
      this.m.time.delayedCall(fxDelay, () => {
        this.m.ball.setImpactTrail(0.9, 0xffffff);
        this.m.cameras.main.shake(rs?.perfect ? 260 : lobRemate ? 190 : 110, rs?.perfect ? 0.02 : lobRemate ? 0.013 : 0.007);
        if (rs?.perfect) {
          // SMASH!: el destello del remate potenciado y estela dorada
          const pp = project(s.x, s.y, s.z);
          superSmashFx(this.m, pp.sx, pp.sy);
          this.m.ball.setImpactTrail(1, 0xffd23f);
        }
        // remate normal o flojo (sin SMASH! ni globo): impacto de golpe contra la pelota
        if (!rs?.perfect && !power) this.m.hitFxCtl.simpleSmashImpact(rx, ry, rz, true); // el sprite del saque
        if (lobRemate) {
          // onda expansiva del remate: dos anillos aplastados (perspectiva) que se abren desde el impacto
          const p1 = project(s.x, s.y, s.z);
          for (const [d, col] of [[0, 0xffffff], [90, 0xffd23f]] as const) {
            const ring = this.m.add.ellipse(p1.sx, p1.sy, 40 * p1.s, 26 * p1.s).setStrokeStyle(7 * p1.s, col, 0.95).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
            this.m.tweens.add({ targets: ring, scale: 7, alpha: { from: 0.95, to: 0 }, duration: 480, delay: d, ease: 'Cubic.easeOut', onStart: () => ring.setAlpha(0.95), onComplete: () => ring.destroy() });
          }
          const flash = this.m.add.circle(p1.sx, p1.sy, 34 * p1.s, 0xffffff, 0.85).setDepth(3500).setBlendMode(Phaser.BlendModes.ADD);
          this.m.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 220, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
        }
      });
    }
    this.m.shot.setSuperFlight(superHit);
    if (superHit || rs?.perfect) this.m.diag?.log('super-smash', { super: !!superHit, perfect: !!rs?.perfect, power: !!power, lob: !!lobRemate }); // LOG: golpe del SUPER SMASH
    if (superHit) {
      // efectos propios del potenciado (además del fuego del SMASH), en el instante del impacto visual
      const p = project(s.x, s.y, s.z);
      this.m.time.delayedCall(fxDelay, () => {
        superSmashFx(this.m, p.sx, p.sy);
        this.m.ball.setImpactTrail(1, 0xffd23f);
      });
    }
  }
  /** `forced`: devolución garantizada del DASH (sin toque del jugador: no se evalúa el timing). */
  playerHit(forced = false, swingPlayed = false, comboRelease?: {
    target?: PrecisionTarget;
    direction?: Phaser.Math.Vector2;
    intent?: ReturnType<HitsCtl['shotFromJoystick']>;
  }, specialAimX?: number, aerialDefensive = false) {
    if (this.m.comboPause || this.m.player.racket || this.m.player.ch.pickingUp || this.m.serveBlocked(this.m.player)) return; // 2v2: el resto del saque es de tu compañero
    const precisionTarget = (this.m.comboCtl.comboArmed === 'precision' || this.m.comboCtl.comboArmed === 'spin') ? comboRelease?.target : undefined;
    if (this.m.duelCtl.duelDefend === 'player') {
      this.m.duelCtl.setDuelDefend(null);
      this.m.duelCtl.releaseDuelActors();
    }
    this._missionShot = null; // (MISIONES) la etiqueta es solo de este golpe
    // golpe forzado del DASH (DEFENSIVO) contra el SMASH o la ULTI rival: también te revienta (la ULTI, aun en ZONA)
    if (this.m.ball.power && this.m.lastHitter === 'bot' && !this.m.infernoCtl.infernoPending && (this.m.shot.infernoFlight || !this.m.zone.active('player'))) {
      this.m.smashImpact.playerImpact(false, forced);
      return;
    }
    const s0 = this.m.ball.s;
    if (this.m.comboCtl.comboArmed && this.m.comboCtl.comboArmed !== 'agility' && !comboRelease && !forced && !swingPlayed && !this.m.ball.power
      && !this.m.infernoCtl.infernoPending && !(this.m.smashImpact.smashArmed && !this.m.serveLock)) {
      // EFECTO: solo izquierda / derecha (sin cortita ni globo), elegido con el
      // joystick DURANTE la pausa (antes se tomaba al armarla, y con el AUTO era su dirección al azar)
      const spin = this.m.comboCtl.comboArmed === 'spin';
      const d0 = spin && !this.m.autoPlay ? this.shotDir() : null;
      if (spin) this.m.comboSpinSide = d0 && Math.abs(d0.x) > 0.3 ? (d0.x < 0 ? -1 : 1) : 0;
      const spinAim = () => {
        const side = this.m.comboSpinSide;
        return { direction: new Phaser.Math.Vector2(side, 0), intent: (side < 0 ? 'left' : side > 0 ? 'right' : 'normal') as ReturnType<HitsCtl['shotFromJoystick']> };
      };
      // con la pelota lejos de
      // la raqueta no se arma la pausa (espera a tenerla cerca); si ya se le pasa, da el paso hasta ella y la pausa queda con la pelota junto a él
      const far = this.m.reachDist(this.m.player, s0) > HIT_RANGE * 0.75;
      if (far && this.m.reachDist(this.m.player, s0) > HIT_RANGE && !this.atContact(this.m.player, s0)) return; // aún viene hacia él: espera
      if (far) this.m.snapToBall(this.m.player, true);
      // La nueva figura aparece solo con el personaje ya colocado frente a la pelota, justo antes del contacto.
      if (!this.atContact(this.m.player, this.m.ball.s, CONTACT_NEAR)) return;
      if (this.m.comboCtl.startComboPause(this.m.player, (target) => this.playerHit(false, false, spin ? { target, ...spinAim() } : { target }), this.m.comboCtl.comboArmed === 'precision')) return;
    }
    // PUNTO ÉPICO: devolución del DASH (defensivo) o de un ESPECIAL / ULTI del rival
    if (forced || (this.m.ball.power && this.m.lastHitter === 'bot')) this.m.epicPoint = true;
    const s = this.m.ball.s;
    // el golpe que devuelvo venía cargado al máximo: empujón leve al final (más abajo)
    const pushed = this.m.zoneCtl.maxPushOn === 'player';
    this.m.zoneCtl.maxPushOn = null;
    const zp = this.m.zoneCtl.takeZonePush();
    const zonePushed = zp.on === 'player'; // la tiró el rival EN ZONA
    const zonePushLong = zonePushed && zp.long; // o con su COMBO de FUERZA (1 s más)
    const zonePushDistance = zonePushed ? zp.distance : 1;
    // INFERNO DRIVE usa el golpe de máxima potencia (como el SMASH) con su propio multiplicador
    const inferno = this.m.infernoCtl.infernoPending;
    // ESPECIAL armado: no sale en el resto del saque (serveLock); queda armado para el siguiente golpe
    const power = !aerialDefensive && ((this.m.smashImpact.smashArmed && !this.m.serveLock) || inferno);
    const strengthHit = !!comboRelease && this.m.comboCtl.comboArmed === 'strength' && !power;
    // el SMASH tiene prioridad sobre el tiro cargado
    const charged = this.m.charging && !power && !strengthHit && !aerialDefensive;
    const c = this.m.charge;
    // Perfect Timing: el toque (inicio de carga) frente al instante real de este contacto. Se consume siempre.
    let chargeTimed = false; // PERFECTO por carga llena justo al golpear (cuenta como golpe máximo)
    let timed: TimingResult | null = forced || !this.m.chargeCtl.timingOn() ? null : this.m.timing.evaluate(this.m.contactClock);
    // carga larga (el toque quedó fuera de la ventana del swing): se evalúa si el medidor llegó al 100 % justo al golpear
    if (timed && charged && (timed.grade === 'none' || timed.grade === 'off')) {
      const ch = evaluateCharge(this.m.chargeCtl.chargeFillTime(), this.m.contactClock);
      if (ch.grade !== 'none') {
        timed = ch;
        chargeTimed = true;
      }
    }
    this.m.timing.clear();
    this.m.chargeFullAt = null;
    const volley = this.m.bounces === 0; // golpe antes de que bote = volea
    // SMASH potenciado: armado en la ventana del globo y, AHORA, dentro del círculo, bajando y a altura de remate
    const lobOk = this.m.lob.qualifies('player', this.m.player.x, this.m.player.y, s);
    const superHit = power && this.m.smashImpact.superArmed && lobOk;
    // en la red sin botar: pelota alta = REMATE automático; si no, VOLEA (animación y tiro de volea)
    const atNet = volley && this.m.player.x >= NET_ZONE_X;
    // ESPECIAL en la red (1v1 también, antes solo 2v2): va al lado que apuntas y cae en el CUADRO DE SAQUE del rival (no más atrás)
    const shortSpecial = power && !inferno && this.m.player.x >= NET_ZONE_X;
    const netSmash = !power && atNet && s.z >= NET_SMASH_Z;
    const netVolley = !power && atNet && !netSmash;
    // cargando + joystick abajo = CORTITA cargada: la elección del jugador manda sobre el remate automático
    // (antes, dentro del círculo del globo el remate la anulaba y la pelota salía fuerte al fondo)
    const chargedDrop = charged && this.shotFromJoystick() === 'drop' && this.m.chargeCtl.chargeDropOk();
    // cargando + joystick ARRIBA = GLOBO cargado: lo que pidió el jugador manda sobre el remate automático (antes, en la red o dentro
    // del círculo de un globo, el remate lo anulaba y salía un golpe directo aunque estuviera al máximo)
    const chargedLob = charged && this.shotFromJoystick() === 'lob';
    // REMATE: globo recibido dentro del círculo sin SMASH (o pelota alta en la red) → golpe fuerte y directo automático
    const remate = !comboRelease && (aerialDefensive || (!power && (lobOk || netSmash) && !chargedDrop && !chargedLob) || !!this.m.remateShot);
    /** remate del globo (con salto): el automático de siempre o el del REMATE con cámara lenta */
    const lobRemate = !aerialDefensive && (lobOk || !!this.m.remateShot);
    const rs = this.m.remateShot;
    this.m.smashImpact.setSuperArmed(false);
    this.m.chargeCtl.stopCharge();
    if (power) {
      if (this.m.smashImpact.smashArmed) this.m.net?.sendAction('smash-disarmed'); // el rival deja de ver tu aura
      this.m.smashImpact.setSmashArmed(false);
      this.m.smashBtn.setArmed(false);
      // (el aura de llamas ya no se enciende al armar el SMASH: es de la ZONA)
      this.m.chargeCtl.fadeOutSnd(this.m.smashImpact.smashSnd); // el sonido de cargando del ESPECIAL termina con el golpe
      this.m.smashImpact.setSmashSnd(null);
    }
    // remate (animación 'smash', con salto en el SMASH): solo con el remate del globo o una pelota alta / que
    // llega en globo; el SMASH contra una pelota normal usa el golpe fuerte (derecha / revés potente)
    // ms hasta que la raqueta llega visualmente a la pelota (el golpe físico es AHORA; solo el destello espera)
    // ESPECIAL: golpe fuerte de derecha / revés, nunca el remate con salto (la ULTI conserva su regla)
    const overhead = !comboRelease && (remate || (power ? (inferno ? this.m.smashImpact.powerOverhead(s) : false) : s.z > OVERHEAD_Z));
    // Si otro golpe tiene prioridad, el Combo queda armado para la siguiente devolución.
    const waitingForCombo = !!this.m.comboCtl.comboArmed && !comboRelease;
    const comboKind = comboRelease ? this.m.comboCtl.comboArmed : null;
    const comboStroke = !swingPlayed && !power && !overhead && (
      comboKind === 'strength' || comboKind === 'precision' || comboKind === 'spin' || comboKind === 'resistance'
    );
    // pelota ALTA (z > 45): el dibujo del golpe CARGADO (levanta más la raqueta); solo el dibujo, la fuerza no cambia
    const highBall = !overhead && !netVolley && s.z > PLAYER_CONTACT_Z + 7;
    const fxDelay = aerialDefensive ? this.m.remateCtl.aerialDefensiveSwing(this.m.player, s.z)
      : swingPlayed ? 0 : this.m.player.ch.swing(power || charged || remate || highBall, overhead, (power && overhead) || (remate && lobRemate), netVolley && !overhead, false, comboStroke, power && !inferno);
    if (power && !inferno && !swingPlayed) this.m.player.ch.holdFollowThrough(SPECIAL_HOLD_FRAME, SPECIAL_IMPACT_HOLD_MS); // ESPECIAL: 0,8 s en el cuadro 8 (final del golpe)
    // en red: los datos REALES de este golpe (el rival repite exactamente la misma animación); `charged` = carga o remate
    if (this.m.net) this.m.shot.setNetHit({ charged: charged || remate, overhead, volley: netVolley && !overhead, special: (power && overhead) || (remate && lobRemate), shock: charged && !power && c >= 0.995 && comboKind !== 'spin', chargePerfect: charged && !power && c >= 0.995, combo: !!comboKind, ...(comboKind ? { comboPush: this.m.comboCtl.comboPushMs() } : {}), defensive: aerialDefensive });

    const shotPlan = this.chooseShotTarget({ precisionTarget, strengthHit, netVolley, power, atNet, inferno, shortSpecial, superHit, specialAimX, remate, rs, aerialDefensive, forced, charged, comboRelease, volley, c, fxDelay });
    let { tx, ty, speed, margin } = shotPlan;
    const { kind, dead, deadHard, dropZero, chargePart } = shotPlan;
    // COMBO de FUERZA: el momento del golpe no la desvía
    const aimTx = tx;
    const aimTy = ty;
    if (!precisionTarget && timed && timed.grade !== 'none') {
      ({ tx, ty, speed, margin } = this.applyTiming(timed, power ? 'ability' : remate ? 'remate' : chargeTimed || (charged && c >= 0.995) ? 'max' : 'normal', kind, tx, ty, speed, margin, chargePart, shortSpecial ? 1 : this.m.precisionCut()));
    }
    if (strengthHit) {
      tx = aimTx;
      ty = aimTy;
      speed *= this.m.comboGesturePerfect ? STRENGTH_COMBO.speedMult : 1 + (STRENGTH_COMBO.speedMult - 1) * 0.8 * this.m.comboGestureScore;
      margin = STRENGTH_COMBO.margin;
    }
    // FUERZA con la figura completada: a esa figura (antes, en el tutorial, a la esquina)
    const figAim = comboKind ? this.m.comboGestureAim : null;
    if (comboKind) this.m.comboGestureAim = null;
    // (usuario: "FUERZA al 100 % salió muy débil") la figura está pegada a la red: de ella solo el LADO; la profundidad es la del golpe
    if (figAim && !precisionTarget) ty = clamp(figAim.y, COURT.top + 30, COURT.bottom - 30);
    // (usuario: "si no aprieto ninguna figura el golpe va al medio")
    else if (comboKind && !precisionTarget && this.m.comboNoFigure) ty = LAT_C + rand(-0.08, 0.08) * HALF_W;
    else if (comboKind && !precisionTarget && this.m.tut.comboCorner() && !this.m.comboNoFigure && !(comboKind === 'spin' && this.m.comboSpinSide !== 0)) ({ x: tx, y: ty } = this.m.tut.comboCornerSpot()!); // comboCorner() => hay esquina // nivel 9, P1: el COMBO a una esquina
    if (!this.m.tut.guidedDash()) s.z = Math.max(s.z, 22);
    // FUERZA (pasiva de Jun): golpes más rápidos, siempre (no globos ni dejadas); se suma aparte de la ZONA
    if (this.m.passiveStrength > 0 && kind !== 'lob' && kind !== 'drop') speed *= 1 + this.m.passiveStrength;
    // ZONA: golpes más fuertes (no globos ni dejadas)
    if (this.m.zone.active('player') && kind !== 'lob' && kind !== 'drop') speed *= ZONE.shotMult * this.m.zoneCtl.zoneStatMultiplier('player', 'strength');
    if (this.m.zone.active('bot')) speed *= 1 - zoneStatPercent(this.m.zoneCtl.zoneLevels.bot.resistance);
    const comboEff = comboKind ? COMBO.effectiveness(masteryLevel(getProfile().masteryPoints)) : 0;
    if (comboKind === 'resistance') this.m.comboCtl.setComboResistUntil(this.m.time.now + COMBO.resistMs(comboEff));
    if (strengthHit) speed *= 1 + (this.m.comboGesturePerfect ? 0.55 : 0.1 + 0.35 * this.m.comboGestureScore) * comboEff;
    if (comboKind === 'precision') margin = Math.max(4, margin * (1 - (this.m.comboGesturePerfect ? 0.55 : 0.18) * comboEff));
    speed *= this.m.pointsCtl.rallyRushK(kind); // cuenta de la DESCONCENTRACIÓN: al doble
    if (this.m.tut.autoRallyFast()) speed *= G9C_AUTO_SPEED; // nivel 9, P1 // peloteo del COMBO (cinemática) más rápido
    // ULTI / ESPECIAL desde cerca de la red: más rápido y directo (NET_POWER_SPEED_K)
    const netPower = power && s.x >= NET_ZONE_X;
    if (netPower) speed *= NET_POWER_SPEED_K;
    if (shortSpecial || netPower) {
      // ESPECIAL en la red: buena velocidad (antes el vuelo duraba como mínimo 0,55 s: ~500 de velocidad) y un buen bote para que siga y el rival pueda
      // devolverla. Cae corto con gravedad propia (aimDipShot); `damp` = 1 + restitución le devuelve el bote natural del primer bote (Ball.stepBall).
      const dipT = Math.max(0.3, Math.hypot(tx - s.x, ty - s.y) / (speed * 0.8));
      aimDipShot(s, tx, ty, dipT, margin);
      // el bote es el normal (BOUNCE_DAMP) pero sin pasar de ~100 de alto: desde muy cerca de la red la caída es muy rápida y el bote saldría altísimo
      if (s.g) s.damp = 1 + Math.min(BOUNCE_DAMP, 420 / Math.max(1, Math.abs(s.vz - s.g * dipT)));
    } else aimShot(s, tx, ty, speed, margin);
    // sin el PERFECTO del peloteo tus
    // golpes que NO son globo ni cortita salían desde el fondo con arcos de ~260 de alto. Mismo tope que los del bot (BOT_FLAT): un poco más
    // rápidos (hasta ×1,3) hasta que la altura máxima baje de 150
    if (kind !== 'lob' && kind !== 'drop' && !power && !remate && !precisionTarget && !this.lobCurve) {
      const apex = () => s.z + (s.vz > 0 ? (s.vz * s.vz) / (2 * (s.g ?? GRAVITY)) : 0);
      const base = speed;
      while (apex() > BOT_FLAT.apex && speed < base * BOT_FLAT.maxSpeed) {
        speed = Math.min(base * BOT_FLAT.maxSpeed, speed * 1.06);
        aimShot(s, tx, ty, speed, margin);
      }
    }
    if (kind !== 'lob' && kind !== 'drop' && !power && !remate && (this.m.bot.x < NET_X + DIRECT.botNear || strengthHit)) this.m.flattenShot(s, tx, ty, speed, margin); // FUERZA: siempre plana
    // EFECTO (pasiva de Mat e Isa): tu golpe también curva hacia su lado (bota en el mismo punto)
    if (this.m.passiveSpin > 0 && !this.lobCurve && kind !== 'lob' && kind !== 'drop' && !power && !remate && s.vx > 0) {
      const T = (tx - s.x) / s.vx;
      if (T > 0.2) {
        const ay = 1200 * this.m.passiveSpin * (Math.sign(ty - s.y) || 1); // nivel 10 (+10 %) = 120
        s.vy = (ty - s.y - 0.5 * ay * T * T) / T;
        s.ay = ay;
      }
    }
    if (this.lobCurve && !precisionTarget) {
      this.lobCurve = false;
      this.m.curveLob(s, tx, ty);
      this.m.highLob(s, (tx - s.x) / s.vx); // sube el TRIPLE de alto en el mismo tiempo de vuelo
    }
    if (precisionTarget) this.lobCurve = false;
    const spinCombo = comboKind === 'spin';
    if (spinCombo) {
      // bote más a un lado, plano, y la curva se nota más
      const side = this.m.comboSpinSide !== 0 ? this.m.comboSpinSide : ty >= LAT_C ? 1 : -1;
      ty = this.m.comboNoFigure ? LAT_C : LAT_C + side * SPIN_COMBO.side * (HALF_W - 30); // (usuario) sin figura tocada: al medio
      tx = NET_X + (COURT.right - NET_X) * SPIN_COMBO_DEPTH; // (usuario) un poco más atrás de la T del rival
      const bulge = this.m.comboSpinBulge || undefined;
      this.comboSpinBulgeLast = this.m.comboSpinBulge;
      // más lenta (sin aplanar) y con la curva lateral más amplia
      aimShot(s, tx, ty, SHOT_SPEED * SPIN_COMBO.speed, SPIN_COMBO.margin);
      // (usuario) lo alcanzado de la figura: más círculos, más curva y más rápido (completada: lo máximo, y abajo el tiro potente)
      const k = this.m.comboGesturePerfect ? 1 : this.m.comboGestureScore;
      if (!this.m.comboGesturePerfect) aimShot(s, tx, ty, SHOT_SPEED * (SPIN_COMBO.speed + (SMASH_SPEED_MULT - SPIN_COMBO.speed) * 0.6 * k), SPIN_COMBO.margin);
      applyComboSpin(s, { x: tx, y: ty }, comboEff * (0.3 + 0.7 * k) * SPIN_COMBO_BEND_K, bulge, SPIN_COMBO_BEND_K);
      this.m.comboSpinBulge = 0;
    }
    // nivel 9, P1: con la figura bien completada el golpe del COMBO sale DIRECTO y muy rápido, como un SUPER SMASH (el de
    // EFECTO conserva su curva)
    // (usuario: "va muy lenta la pelota del COMBO") en TODAS las partidas (antes solo el tutorial): figura completa = tiro potente; incompleta,
    // el de antes (más lento)
    if (comboKind && this.m.comboGesturePerfect) {
      const fast = SHOT_SPEED * SMASH_SPEED_MULT;
      aimShot(s, tx, ty, fast, 6);
      this.m.flattenShot(s, tx, ty, fast, 6);
      if (spinCombo) applyComboSpin(s, { x: tx, y: ty }, comboEff * SPIN_COMBO_BEND_K, this.comboSpinBulgeLast || undefined, SPIN_COMBO_BEND_K);
    }
    // (18-12-2026, usuario: "tras el DEFENSIVO cerca de la red, el ESPECIAL fue a la red; eso nunca") el ESPECIAL / la ULTI SIEMPRE pasan la cinta:
    // si el vuelo calculado no la pasa, cae al mismo punto con el arco que la pasa (aimDipShot). La falta de la DESCONCENTRACIÓN (tiempo cumplido)
    // se pone después, en recordHit, y sigue igual
    if (power && !clearsNet(s)) {
      aimDipShot(s, tx, ty, Math.max(0.3, Math.hypot(tx - s.x, ty - s.y) / Math.max(1, speed * 0.8)), Math.max(margin, 10));
      this.m.diag?.log('power-net-fix', { x: Math.round(s.x), z: Math.round(s.z) }); // LOG: se corrigió un ESPECIAL que iba a la red
    }
    // (usuario: "máximo un bote") COMBO, ESPECIAL y ULTI botan UNA sola vez en la cancha rival (desde la red daban 2 o 3 botes)
    if ((comboKind || power) && kind !== 'lob' && kind !== 'drop') this.m.oneBounce(s, tx);
    if (dead) {
      // la cortita cargada SIN llegar al máximo botaba casi nada: algo más de bote (0,22 → 0,36; normal 0,62)
      s.damp = deadHard ? 0.12 : 0.36;
      s.fric = deadHard ? 0.4 : 0.6;
    }
    if (dropZero) s.back = 1; // DROP SHOT 0: vuelve hacia ti al botar (Ball.stepBall)
    if (kind === 'lob' && !power) this.m.raiseLobForBot(s);
    // SMASH (no INFERNO): la pelota, su humo, el golpe y el impacto son los de tu poder
    if (power && !inferno) this.m.smashImpact.setSmashFlight(this.m.smashEl);
    this.m.ball.setPower(power);
    // ESPECIAL armado que no salió en este golpe (resto del saque): la pelota que va al rival no va encendida
    if (!power && this.m.smashImpact.smashArmed) this.m.ball.setIgnited(false);
    this.m.ball.setKind(kind, charged || remate, this.m.trailLook);
    if (spinCombo) this.m.ball.setComboSpin(true);
    // devolución del DEFENSIVO de verdad: el REMATE (SUPER SMASH) también llega con `forced`, y el ESPECIAL / ULTI / INFERNO / COMBO no son del
    // defensivo: con ellos no sale el IMPACTO ni se gasta la EVOLUCIÓN (usuario 16-12-2026: el SUPER SMASH pegaba en la red y caía la cortita)
    const defReturn = (forced || aerialDefensive) && !power && !rs && !comboKind && !strengthHit && !inferno;
    if (defReturn && forced && getProfile().defensive === 'slowmo') this.m.meteorCtl.aimReturn(s); // IMPACTO: cae en el medio del cuadro de saque
    if (defReturn && this.m.defEvoCtl.takeCharge()) this.m.defEvoCtl.shapeReturn(s); // EVOLUCIÓN: pega en la red y cae una cortita
    if (comboKind === 'precision') this.m.ball.setComboPrecision(true); // estela morada de PRECISIÓN
    // (usuario) figura al 100 %: rastro de la ESTRELLA (el color del COMBO); si no, del color de la pasiva
    if (comboKind) this.m.ball.setComboTrail(passiveOf(getPlayer().equipped.skin)?.color ?? 0xffffff, this.m.comboGesturePerfect);
    if (spinCombo) {
      // impacto de la raqueta en el contacto (cuadro 5), cuadro 7 sostenido 1 s y la cámara se aleja como en el GLOBO DISPARADO
      const hx = s.x, hy = s.y, hz = s.z;
      this.m.time.delayedCall(fxDelay, () => this.m.hitFxCtl.spinHitFx(hx, hy, hz));
      this.m.player.ch.holdFollowThrough(SPIN_COMBO.holdFrame, SPIN_COMBO.holdMs);
      const lock = (fxDelay + SPIN_COMBO.holdMs) / 1000;
      this.m.player.stun = Math.max(this.m.player.stun, lock);
      this.m.player.softUntil = Math.max(this.m.player.softUntil ?? 0, this.m.time.now + lock * 1000 + 300);
      stopMotion(this.m.motion);
      this.m.spinCamOut = true;
    }
    if (strengthHit) {
      // impacto fuerte y la pelota con su estela de FUERZA
      this.m.ball.setComboStrength(true);
      const hx = s.x, hy = s.y, hz = s.z;
      this.m.time.delayedCall(fxDelay, () => this.m.hitFxCtl.strengthHitFx(hx, hy, hz));
      this.m.hitFxCtl.strengthFollow(this.m.player, fxDelay);
    }
    // cargado al máximo: pelota brillante con rayos y sin estela (objects/Ball.setMaxCharge)
    this.m.ball.setMaxCharge(charged && !power && c >= 0.995 && !spinCombo);
    const maxSide = this.m.ball.isMax && !remate && kind === 'side';
    // cargado al máximo (no cortita, globo ni remate): el rival que lo reciba retrocede un poco. En red lo decide SU teléfono
    if (!this.m.net && !maxSide && charged && !power && !remate && c >= 0.995 && kind !== 'drop' && kind !== 'lob') this.m.zoneCtl.maxPushOn = 'bot';
    if (pushed && !remate && !inferno) this.m.zoneCtl.maxPush(this.m.player); // la ULTI anula el empujón del golpe cargado
    // ZONA: tu golpe (salvo la cortita y los poderes) arrastra hacia atrás al rival cuando lo devuelva; y si te la tiró él en ZONA, a ti
    if (!maxSide && !this.m.net && !this.m.doubles && this.m.zone.active('player') && kind !== 'drop' && !power && !inferno) this.m.zoneCtl.setZonePushOn('bot');
    // Las secuencias de golpe de ESPECIAL y ULTI deben terminar completas.
    if (zonePushed && !remate && !power && !inferno) this.m.zoneCtl.zonePush(this.m.player, false, zonePushLong ? STRENGTH_COMBO.pushExtraMs : 0, false, zonePushDistance, zonePushLong ? undefined : 'bot');
    this.hitRewards(timed, charged, kind, s, fxDelay, power, inferno, remate, rs, c);
    this.recordHit('player', forced || !!this.m.shot.dashHit || !!this.m.userDef.dashRun, undefined, inferno);
    this.m.evPlayerHit({ kind, charged, grade: timed?.grade, volley, remate, superSmash: superHit || !!rs?.perfect, power, inferno }); // EVENTOS
    if (maxSide && !this.rallyForcedShot) {
      this.m.zoneCtl.setReturnShove({ receiver: 'bot', extraMs: comboKind === 'strength' && !this.m.net && !this.m.doubles ? STRENGTH_COMBO.pushExtraMs : 0 });
    }
    const comboHit: ComboHit = power ? 'ability' : aerialDefensive ? 'defensive' : remate ? 'normal' : forced || !!this.m.shot.dashHit || !!this.m.userDef.dashRun ? 'defensive' : dropZero ? 'dropZero' : this.m.maxLob?.hitter === 'player' ? 'maxLob' : charged && c >= 0.995 ? 'chargedMax' : charged ? 'charged' : timed?.grade === 'perfect' ? 'perfect' : timed?.grade === 'good' ? 'good' : 'normal';
    this.m.comboCtl.comboCharge(this.m.player, comboHit);
    // TODO golpe de tu COMBO empuja al rival al devolverlo, según lo bien hecha que esté la figura: completa = el DOBLE de
    // tiempo que la ZONA; incompleta, menos (antes: FUERZA siempre 2 s; las demás 1 s y solo con la figura completa)
    if (!maxSide && comboKind) this.m.comboCtl.armComboPush();
    if (comboKind) this.m.diag?.log('combo-hit', { kind: comboKind, shot: kind }); // LOG: el golpe del combo salió
    if (comboKind) {
      this.m.comboCtl.disarmCombo();
      this.m.comboStrengthSide = 0;
      this.m.comboAgilitySide = 0;
    }
    if (comboKind) this.m.comboCtl.comboNameText(this.m.player, fxDelay);
    if (comboKind) this.m.comboCtl.comboImpact(s.x, s.y, s.z, fxDelay, this.m.player);
    this.m.state.setBounces(0, 'playerHit');
    this.m.ai.onPlayerHit(power || remate);
    // el golpe del COMBO suena a 'disparo' en TODAS las pasivas (antes saque perfecto; FUERZA, el del remate)
    const comboSound = comboKind || (this.m.comboCtl.comboResponseSoundPending && !waitingForCombo) ? 'disparo' : undefined;
    if (!waitingForCombo) this.m.comboCtl.setComboResponseSoundPending(false);
    this.m.hitFxCtl.hitFxAt(fxDelay, s.x, s.y, s.z, power, charged ? c : remate ? 1 : 0.15, this.m.infernoCtl.infernoPending, this.m.infernoCtl.infernoPending ? getProfile().inferno : power ? this.m.smashEl : undefined, comboSound ?? (remate && lobRemate && !power ? 'ball-saque-2' : undefined), charged && !power && c >= 0.995); // Combo: sonido de saque perfecto; REMATE: ball-saque-2
    this.hitImpactFx(s, fxDelay, power, charged, c, remate, lobRemate, rs, superHit);
  }

  /**
   * Aplica Perfect Timing al golpe ya decidido (no cambia el tipo de golpe ni el destino elegido):
   * velocidad × calidad (con tope y antiacumulación), red más justa en el PERFECTO y error en el bote
   * si fue TEMPRANO / TARDE. Ver TIMING en src/logic/PerfectTiming.ts.
   */
  applyTiming(t: TimingResult, cls: ShotClass, kind: ShotKind, tx: number, ty: number, speed: number, margin: number, chargePart = 0, zonePrecision = 0) {
    const mods = timingMods(t.grade, cls, kind, t.deltaMs);
    mods.errLat *= 1 - zonePrecision;
    mods.errDep *= 1 - zonePrecision;
    const base = { tx, ty, speed, margin };
    speed = timedSpeed(speed, mods, SHOT_SPEED, cls, chargePart);
    margin = Math.max(4, margin * mods.marginMult);
    if (mods.errLat > 0 || mods.errDep > 0) {
      const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2; // ~ N(0,1)
      // acotado y dentro de la pista: el mal timing coloca peor (más corta / menos ángulo), no regala el punto
      ({ tx, ty } = applyError(tx, ty, mods, { netX: NET_X, right: COURT.right, top: COURT.top, bottom: COURT.bottom, halfW: HALF_W }, g));
    }
    if (devFlagOn('dev.timingDebug')) {
      const sb = this.m.ball.s;
      console.info(
        `[timing] ${t.grade} Δ=${t.deltaMs.toFixed(0)}ms clase=${cls} tipo=${kind} vel ${base.speed.toFixed(0)}→${speed.toFixed(0)} ` +
        `margen ${base.margin.toFixed(0)}→${margin.toFixed(0)} bote (${base.tx.toFixed(0)},${base.ty.toFixed(0)})→(${tx.toFixed(0)},${ty.toFixed(0)}) ` +
        `contacto z=${sb.z.toFixed(0)} dist=${this.m.reachDist(this.m.player, sb).toFixed(0)}`,
      );
    }
    return { tx, ty, speed, margin };
  }

  // ---------------------------------------------------------------- update
  /** Vector de entrada en pantalla: x = derecha, y = abajo. */
  inputVector(): Phaser.Math.Vector2 {
    if (this.m.tut.controlsBlocked()) return new Phaser.Math.Vector2();
    if (this.m.autoPlay) return this.m.extraButtons.autoMoveVector();
    // nivel 9, P1: desde el anuncio del COMBO hasta tu golpe con él, sin moverte (ni con el joystick ya apretado ni con
    // el teclado: el candado del joystick solo frena el toque nuevo). Antes, al apagarse el AUTO (estirada de AGILIDAD) te podías mover
    if (this.m.tut.inputFrozen()) return new Phaser.Math.Vector2(0, 0); // nivel 6, P3: quieto con el reloj de la raqueta // nivel 2: quieto hasta el DEFENSIVO; nivel 3, P3: quieto ante el ESPECIAL
    return this.manualInputVector();
  }

  manualInputVector(): Phaser.Math.Vector2 {
    const v = this.m.joy.value.clone();
    const k = this.m.keys;
    if (k && v.lengthSq() === 0) {
      v.x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
      v.y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
      if (v.lengthSq() > 1) v.normalize();
    }
    return v;
  }

  /** Dirección para el golpe: joystick actual, o la última en los últimos 250 ms. */
  shotDir(): Phaser.Math.Vector2 {
    if (this.m.autoPlay) return this.m.autoAim.clone(); // AUTO: dirección de golpe propia (no la de su movimiento)
    const v = this.inputVector();
    if (v.lengthSq() > 0.09) return v;
    if (this.m.time.now - this.m.lastDirAt < 250) return this.m.lastDir.clone();
    return new Phaser.Math.Vector2();
  }

  /**
   * Lado de una CORTITA o un GLOBO en DIAGONAL: joystick abajo/arriba + a un lado (|x| ≥ DIAG_X) = -1 izquierda / +1
   * derecha; recto = 0.
   */
  shotSide(d = this.shotDir()): -1 | 0 | 1 {
    return Math.abs(d.x) >= DIAG_X ? (d.x < 0 ? -1 : 1) : 0;
  }

  /** Lateral (-1..1) del bote de una cortita / globo: en diagonal, claramente a ese lado; recto, cerca del centro. */
  diagLat(d: Phaser.Math.Vector2): number {
    const side = this.shotSide(d);
    return side !== 0 ? side * rand(0.65, 0.92) : d.x * 0.6 + rand(-0.2, 0.2);
  }

  /** abajo = corta, arriba = globo, izquierda/derecha = a esa esquina, neutro = normal. */
  shotFromJoystick(d = this.shotDir()): 'drop' | 'lob' | 'left' | 'right' | 'normal' {
    if (d.lengthSq() < 0.09) return 'normal';
    if (Math.abs(d.y) >= Math.abs(d.x)) {
      // venir CORRIENDO hacia la red (o hacia atrás) con el joystick mantenido no es pedir un globo / cortita:
      // si arriba / abajo lleva más de SHOT_HOLD_MS apretado sin cargar, el golpe sale normal. El globo y la cortita se
      // piden con un toque al golpear (o apuntando mientras se carga)
      if (!this.m.autoPlay && !this.m.charging && this.m.vertDir !== 0 && this.m.time.now - this.m.vertSince > SHOT_HOLD_MS) return 'normal';
      return d.y > 0 ? 'drop' : 'lob';
    }
    return d.x < 0 ? 'left' : 'right';
  }
}
