/**
 * TEMA: ULTI LEGENDARIA (BOLA DE ENERGÍA y la base de HURACÁN, HELICÓPTERO y APOCALIPSIS; paso 9): el guion con semilla (legendPowerOf /
 *       legendPlan), su arranque propio y el del rival online (startLegend, netRemoteLegend), la carga de 6 s (legendCharge, legendChargeFrame) con
 *       su ZONA (legendZoneOn / Frame / Off), el peloteo automático (legendRallyStart, tickLegend), el salto del HELICÓPTERO (tickHelicopterJump,
 *       legendHeliRing, legendHeliCam), el golpe final (legendFinalSwing, legendFinalLaunch, legendHitFx, legendLeanFallback), el final y el
 *       corte (legendRelease, legendFinish, legendEnd, legendCancel) y el sonido del tornado (tornadoSnd*). Movido tal cual desde MatchScene.ts.
 * NO HACE: el HURACÁN (HurricaneCtl), el APOCALIPSIS (ApocalipsisCtl), su salto con tornado / círculo (PowerLift), las cinemáticas compartidas
 *          (m.cine, m.energyCine siguen en la escena: las usan también la ULTI, el SMASH, el duelo y el DEFENSIVO del rival online), las banderas
 *          del golpe en vuelo (infernoFlight…: paso 10, ShotFlags).
 * ESTADO PROPIO (private): legendGrow, camBack (la vuelta suave de la cámara del TORNADO / HURACÁN al partido: legendCamBack); públicos (la escena los usa por reenvío): legend, legendFade, legendDropHitUntil, legendStunShownAt,
 *      legendTodo.
 * ESCRIBE COMPARTIDO: los actores del guion, la pelota, la cámara, m.energyCine, m.zone (su ZONA), el realce y la interfaz por el árbitro
 *      (apocHideUi, release 'apoc'); la red ('legend').
 * LEE: m.player, m.bot, m.net, getProfile()…
 * ETAPA del cuadro: 'legendaria' (stageLegend -> tickLegend). CICLO: por ULTI (legendEnd / legendCancel).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (netRemoteLegend: el mismo guion con la misma semilla en los dos teléfonos) · 2v2 online ✔
 *        (18-12-2026: net2RemoteLegend, la de tu compañero contra un bot; el que la lanza y la víctima van en run.A / run.V).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { shockFx } from '../../../fx/shotFx';
import { getProfile } from '../../../logic/Profile';
import { project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { INFERNO, INFERNO_CINE } from '../../../logic/InfernoDrive';
import { INFERNO_LOOK, infernoImpactFx, infernoShake, infernoSound } from '../../../fx/InfernoFx';
import { HELICOPTER, HELICOPTER_GUARD_LEAD_MS, HELICOPTER_LAST_FRAME, HURRICANE, HURRICANE_MATCH_CINE, attackerLiftAt, helicopterPose, planHurricane, ultiCamEase } from '../../../logic/EnergyRally';
import { ENERGY_CINE, ENERGY_MATCH_CINE, ENERGY_MATCH_K, ENERGY_RALLY, attackerAt, mirrorP, planEnergyRally, shotAt, shotBallAt, victimAt, type EnergyRallyPlan, type P2, type RallyShot } from '../../../logic/EnergyRally';
import { APOC_CHARGE_PAL, ensureApocalipsisArt } from '../../../fx/apocalipsisCine';
import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE, planApocalipsis } from '../../../logic/EnergyRally';
import { HeliRingFx } from '../../../fx/heliRing';
import { mirrorX, mirrorY } from '../../../net/mirror';
import { BodyTintFx } from '../../../fx/bodyTintFx';
import { stunMsFor } from '../../../logic/PowerImpact';
import { ensureLooseRacket } from '../../../objects/NxoActor';
import { applyCharColor } from '../../../fx/CharColorFx';
import { powerImpactFx, ultiImpactFx } from '../../../fx/ImpactFx';
import { electricWave } from '../../../fx/elementImpactFx';
import { APOC_SPHERE_COL, drawTornadoSpinLightning, ensureHurricaneFx, HURRICANE_COL, TORNADO_ART, wallKnockFx } from '../../../fx/hurricaneFx';
import { showInfernoGaze } from '../../../fx/infernoGaze';
import { type Side as ZoneSide } from '../../../logic/Zone';
import type { ActionMsg } from '../../../net/protocol';
import { stopMotion } from '../../../logic/PlayerMotion';
import { starPowerGlow } from '../../../fx/starPowerFx';
import * as defFx from '../../../fx/defensiveFx';
import { sfx } from '../../../fx/sfx';
import { ENERGY_FULL_LEAD_MS, HURRICANE_TORNADO_DELAY_MS, HURRICANE_COL_CHARGE, clamp, GAZE_END_BEFORE_HIT_MS, INFERNO_PRE_MS } from '../constants';
import type { Who, LegendRun, Actor } from '../types';

/** qué ULTI LEGENDARIA es `p` (lo que no sea HURACÁN, la BOLA DE ENERGÍA de siempre: así un aviso viejo sin `power` sigue igual). */
function legendPowerOf(p: unknown): LegendRun['power'] {
  return p === 'hurricane' || p === 'helicopter' || p === 'apocalipsis' ? p : 'energy';
}
/** Guion de la ULTI LEGENDARIA (los dos teléfonos lo calculan igual con los mismos datos). */
function legendPlan(power: LegendRun['power'], a: P2, v: P2, seed: number): EnergyRallyPlan {
  if (power === 'apocalipsis') return planApocalipsis(a, v, seed);
  return power === 'energy' ? planEnergyRally(a, v, seed) : planHurricane(a, v, seed, power === 'helicopter');
}

export class LegendCtl {
  constructor(private readonly m: MatchScene) {}
  /** ULTI LEGENDARIA (BOLA DE ENERGÍA) en curso: el partido está congelado (cineLock) */
  legend: LegendRun | null = null;
  /** la penumbra del peloteo se está yendo (tras el impacto) */
  legendFade = false;
  /** la BOLA DE ENERGÍA está creciendo en la raqueta (antes del golpe final) */
  private legendGrow = false;
  /**
   * (18-12-2026, usuario: "el zoom muy de golpe") TORNADO / HURACÁN: la cámara con la que terminó la cinemática (acercada) y cuánto lleva de
   * la vuelta al encuadre del partido (ms). La lleva legendCamBack desde la etapa 'camara'.
   */
  private camBack: { zoom: number; x: number; y: number; to: { zoom: number; x: number; y: number }; ms: number } | null = null;
  /** red (víctima): hasta aquí se ignora el golpe de la ULTI del rival que llegue tarde (ya se vio en la cinemática) */
  legendDropHitUntil = 0;
  /** red (el que la lanza): cuándo se vio aquí el impacto final (el 'stunned' del rival no lo repite) */
  legendStunShownAt = 0;
  /** red (el que la lanza): golpe / aturdido / raqueta del rival que llegan durante la cinemática: se aplican al terminar */
  legendTodo: Array<() => void> = [];
  /** ULTI LEGENDARIA propia (este teléfono la lanza): guion con semilla y la carga de 6 s. `c` = contacto validado de la ULTI. */
  startLegend(c: { x: number; y: number }) {
    const pl = this.m.player;
    this.m.inferno.begin();
    this.m.chargeCtl.stopCharge();
    // la semilla viaja como número de 'inferno-cine' (el servidor recorta los números a ±1e5)
    const seed = Math.floor(Math.random() * 99991);
    const bot = { x: this.m.bot.x, y: this.m.bot.y };
    const from = { x: pl.x, y: pl.y };
    // el que la lanza se ACERCA a la pelota como en las demás ULTIS (desplazamiento al contacto c) y desde ahí
    // pelotea; el rival se queda en su sitio (su fila)
    const power = legendPowerOf(getProfile().inferno);
    // APOCALIPSIS: sin el acercamiento a la pelota (golpea al cielo desde donde está)
    const at = power === 'apocalipsis' ? from : { x: c.x, y: c.y };
    const plan = legendPlan(power, at, bot, seed);
    this.legendCharge('player', from, plan, false, power);
    const vi: Record<string, number> = this.m.net2 ? { vi: this.m.rivalActors.indexOf(this.m.bot) } : {}; // 2v2 online: a qué bot va (los demás teléfonos)
    this.m.net?.sendAction('inferno-cine', { x: from.x, y: from.y, tx: at.x, ty: at.y, ms: ENERGY_MATCH_CINE.hitAtMs, power, bx: bot.x, by: bot.y, seed, ...vi });
  }
  /** ULTI LEGENDARIA del rival (red): el mismo guion, espejado, visto desde aquí (mi jugador es la víctima, de espaldas). */
  netRemoteLegend(d: ActionMsg['data']) {
    if (this.m.cine.active || this.legend || this.m.duel || this.m.phase !== 'rally') return;
    const from = this.m.netRemotePowers.netBotPos(d?.x, d?.y);
    const tx = Number(d?.tx);
    const ty = Number(d?.ty);
    const bx = Number(d?.bx);
    const by = Number(d?.by);
    const seed = Number(d?.seed);
    if (!from || ![tx, ty, bx, by, seed].every(Number.isFinite)) {
      this.m.netRemotePowers.netRemoteInfernoCine(d); // sin los datos del guion: la cinemática de la ULTI de siempre
      return;
    }
    // tx, ty = su contacto de la ULTI (en SUS coordenadas, las canónicas del guion): el mismo plan que calculó él
    const power = legendPowerOf(d?.power);
    const plan = legendPlan(power, { x: tx, y: ty }, { x: bx, y: by }, seed);
    this.m.netRemotePowers.netBotSnap(from);
    this.m.netRemotePowers.setNetDeferred([]);
    this.m.netRemotePowers.setNetRemoteCine(true); // su golpe (la ULTI) llega durante la cinemática: se descarta al terminar (ya se vio)
    // mi jugador queda donde lo veía el rival (los dos teléfonos ven el mismo peloteo). (18-12-2026, usuario: "dio un salto brusco") salvo en el
    // APOCALIPSIS, ya no se coloca de golpe: la carga lo lleva a ese sitio con transición (legendCharge, v0 -> vTo)
    const pl = this.m.player;
    this.m.chargeCtl.stopCharge();
    stopMotion(this.m.motion);
    if (legendPowerOf(d?.power) === 'apocalipsis') {
      const vp = mirrorP({ x: bx, y: by }, { x: 0, y: 0 });
      pl.x = vp.x;
      pl.y = vp.y;
    }
    pl.ch.setMoving(false, 0);
    this.m.view.renderActors();
    this.legendCharge('bot', from, plan, true, power);
  }
  /**
   * (18-12-2026, usuario: "la ULTI de TORNADO no la podía usar en el 2v2 online") ULTI LEGENDARIA de tu COMPAÑERO en el 2v2 online contra un
   * bot rival: el mismo guion y la misma semilla que en su teléfono. En el 2v2 nada se espeja; aquí solo se ve (spect). Su golpe real llega
   * durante la cinemática y se aplica al soltarla (netDeferred); el impacto en el bot lo decide el anfitrión con la pelota, como en toda ULTI.
   */
  net2RemoteLegend(mate: Actor, d: ActionMsg['data'], rival = false) {
    if (this.legend?.att === 'player' && !this.m.net2host) this.legendCancel(); // las dos a la vez: gana la del anfitrión
    if (this.m.cine.active || this.legend || this.m.duel || this.m.phase !== 'rally') return;
    const nums = [d?.x, d?.y, d?.tx, d?.ty, d?.bx, d?.by, d?.seed, d?.vi].map(Number);
    if (!nums.every(Number.isFinite)) return;
    // (19-12-2026) la de un RIVAL humano (2v2 con 4): `vi` es el índice en SUS rivales = mi equipo por puesto (el menor primero);
    // sus coordenadas llegan ya espejadas a las mías (MatchNet), y el guion se calcula con las suyas (canónicas) y se espeja, como en el 1v1
    let V: Actor | null | undefined = this.m.rivalActors[nums[7]];
    if (rival) {
      const net = this.m.net;
      const vs = net ? (net.seat & ~1) + nums[7] : -1;
      V = !net ? null : vs === net.seat ? this.m.player : this.m.ally;
    }
    if (!V) return;
    const [x, y, tx, ty, bx, by, seed] = nums;
    const power = legendPowerOf(d?.power);
    this.m.ultiCtl.ultiStart(rival ? 'bot' : 'player', V);
    this.m.diag?.log('ulti-remote', { power, vi: nums[7] });
    // los dos en el sitio que tenían en su teléfono (el guion sale de ahí)
    mate.x = x;
    mate.y = y;
    this.m.netRemotePowers.netPlaceRemote(mate, x, y, true);
    mate.ch.setMoving(false, 0);
    mate.ch.setCharging(false);
    if (V === this.m.player) {
      // la víctima soy yo: como en el 1v1 (netRemoteLegend) la carga me lleva a mi sitio con transición (salvo el APOCALIPSIS)
      this.m.chargeCtl.stopCharge();
      stopMotion(this.m.motion);
      if (power === 'apocalipsis') {
        V.x = bx;
        V.y = by;
      }
    } else {
      V.x = bx;
      V.y = by;
      if (!this.m.net2host || rival) this.m.netRemotePowers.netPlaceRemote(V, bx, by, true);
    }
    V.ch.setMoving(false, 0);
    this.m.view.renderActors();
    this.m.netRemotePowers.setNetDeferred([]);
    this.m.netRemotePowers.setNetRemoteCine(true);
    const plan = rival
      ? legendPlan(power, { x: mirrorX(tx), y: mirrorY(ty) }, { x: mirrorX(bx), y: mirrorY(by) }, seed)
      : legendPlan(power, { x: tx, y: ty }, { x: bx, y: by }, seed);
    this.legendCharge('bot', { x, y }, plan, rival, power, { A: mate, V });
  }
  /** Punto del guion (canónico: el del teléfono que lanza) en ESTE teléfono. */
  legendLocal<T extends { x: number; y: number }>(run: LegendRun, p: T, out: T): T {
    if (run.mirror) return mirrorP(p, out);
    out.x = p.x;
    out.y = p.y;
    return out;
  }
  /** Carga de 6 s (los dos teléfonos): mirada, ZONA + aura fuerte, la carga propia y el desplazamiento al sitio de peloteo. */
  private legendCharge(att: Who, from: { x: number; y: number }, plan: EnergyRallyPlan, mirror: boolean, power: LegendRun['power'] = 'energy', who?: { A: Actor; V: Actor }) {
    const A = who?.A ?? (att === 'player' ? this.m.player : this.m.bot);
    const V = who?.V ?? (att === 'player' ? this.m.bot : this.m.player);
    const run: LegendRun = {
      att,
      A,
      V,
      spect: !!who,
      power,
      plan,
      mirror,
      stage: 'charge',
      t: 0,
      done: new Uint8Array(plan.shots.length),
      finalFired: false,
      zoneWas: false,
      auraWas: false,
      lastAt: performance.now(),
      pb: { x: 0, y: 0, z: 0 },
      pa: { x: 0, y: 0 },
      pv: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
      v0: { x: V.x, y: V.y },
      vTo: { x: 0, y: 0 },
    };
    this.legendLocal(run, plan.att, run.to);
    this.legendLocal(run, plan.vic, run.vTo);
    if (power === 'hurricane') ensureHurricaneFx(this.m); // las texturas de sus golpes se crean y suben a la GPU ahora, no en el 1.er golpe
    // la raqueta que suelta la víctima en el impacto final se dibujaba (generateTexture) en ese mismo fotograma
    ensureLooseRacket(this.m, V.ch.skinId);
    const to = run.to;
    this.legend = run;
    this.legendTodo = [];
    if (!A.ch.infernoHold()) A.ch.setCharging(true);
    const sprites = spritesIn(A.ch);
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this.m);
    // la mirada dura LO MISMO que en las otras ULTIS (antes, casi toda la carga de 6 s)
    showInfernoGaze(this.m, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.m.smashImpact.gazeY(), this.m.skinOf(A), power);
    this.m.ghosts.setLook(INFERNO_LOOK[power].ghostTint, INFERNO_LOOK[power].ghostRamp, this.m.doubles);
    this.legendZoneOn(run);
    // TORNADO: la MISMA carga del HURACÁN (sprite de concentración de la ULTI, oro y viento)
    const hurCharge = power === 'hurricane' || power === 'helicopter';
    const apocCharge = power === 'apocalipsis';
    if (apocCharge) ensureApocalipsisArt(this.m);
    // la misma ESTRELLA ROJA del golpe final mientras CARGA el primer golpe; se quita al golpear (apocStart)
    if (apocCharge) {
      run.apocChargeStar?.();
      run.apocChargeStar = starPowerGlow(this.m, A.ch, 60000, 'red', 500);
    }
    this.m.energyCine.setPalette(apocCharge ? APOC_CHARGE_PAL : hurCharge ? HURRICANE_COL_CHARGE : undefined, apocCharge ? APOCALIPSIS.chargeOrbs : undefined, apocCharge); // HURACÁN: la misma carga en oro y viento; APOCALIPSIS, en rojo y con más partículas
    this.m.energyCine.start();
    this.m.cine.start({
      profile: apocCharge ? APOCALIPSIS_MATCH_CINE : hurCharge ? HURRICANE_MATCH_CINE : ENERGY_MATCH_CINE, // 1,8 s (antes 6 s)
      freeze: this.m.doubles ? this.m.freezeSprites() : [...sprites, ...spritesIn(V.ch)], // 2v2: los cuatro (como las demás cinemáticas)
      executor: sprites,
      leadMs: 0,
      focus: () => this.m.smashImpact.cineFocus(A),
      onCancel: () => {
        A.ch.infernoRelease();
        A.ch.setCharging(false);
        this.m.ghosts.clear();
        this.legendEnd(true);
      },
      onFrame: (e) => {
        this.legendChargeFrame(run, A, e);
        if (e >= ENERGY_MATCH_CINE.hitAtMs - INFERNO_PRE_MS) A.ch.infernoPre();
        // el desplazamiento fantasma de la ULTI al final de la carga: el MISMO acercamiento a la pelota que las demás ULTIS (hasta el contacto).
        // El rival se queda en su sitio (solo se corre lo justo si el guion acotó su posición, pegado a una banda)
        const de = e - ENERGY_RALLY.dashShiftMs;
        if (de >= D.fromMs && power !== 'apocalipsis') {
          const u = Math.min(1, (de - D.fromMs) / (D.toMs - D.fromMs));
          V.x = run.v0.x + (run.vTo.x - run.v0.x) * u;
          V.y = run.v0.y + (run.vTo.y - run.v0.y) * u;
          this.m.smashImpact.infernoDashStep(de, A, from, to, sprites, dashSt, power);
        }
      },
      onHit: () => this.legendRallyStart(run),
    });
  }
  /** Actualiza la carga legendaria y la ZONA. Huracán usa su sprite en SmashCinematic. */
  private legendChargeFrame(run: LegendRun, A: Actor, e: number) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - run.lastAt) / 1000);
    run.lastAt = now;
    // las tres ULTIS LEGENDARIAS: sprite de concentración (SmashCinematic) + partículas que llegan de lejos al cuerpo
    const of = Object.assign(this.m.orbFocusBuf, this.m.smashImpact.cineFocus(A)); // (rendimiento) siempre el mismo objeto: sin uno nuevo por cuadro
    of.feetY = 0;
    this.m.energyCine.drawOrbs(e / ENERGY_MATCH_K, of);
    this.legendZoneFrame(run, dt);
  }
  /** Enciende la ZONA del que la lanza (su ESTILO DE ZONA: rayo de los ojos + aura; con la Zona por defecto, sin rayo) con el aura más fuerte. */
  private legendZoneOn(run: LegendRun) {
    if (run.spect) return; // 2v2: la ZONA de 'bot' es la de los rivales (tu compañero no tiene aura aquí)
    const side: ZoneSide = run.att;
    const fx = this.m.zoneCtl.zoneFx[side];
    run.zoneWas = !!fx?.active;
    this.m.zoneCtl.startZoneEye(side);
    const aura = side === 'player' ? this.m.aura : this.m.botAura;
    run.auraWas = !!aura?.active;
    if (aura && !aura.active) aura.start(this.m.zoneCtl.zoneLook[side].aura, true); // también la ELÉCTRICA (que no trae aura): la LEGENDARIA sí la enciende
    aura?.setBoost(1.9);
  }
  /** Aura y rayo de los ojos del que la lanza durante la cinemática (el update normal no corre). */
  legendZoneFrame(run: LegendRun, dt: number) {
    if (run.spect) return;
    const side: ZoneSide = run.att;
    const a = run.A;
    const aura = side === 'player' ? this.m.aura : this.m.botAura;
    aura?.update(dt);
    const fx = this.m.zoneCtl.zoneFx[side];
    if (!fx?.active) return;
    this.m.view.renderZoneFx(dt, a, fx, side === 'player');
  }
  /** Apaga la ZONA de la cinemática (si no estaba ya en ZONA de verdad). */
  private legendZoneOff(run: LegendRun) {
    if (run.spect) return;
    const side: ZoneSide = run.att;
    const aura = side === 'player' ? this.m.aura : this.m.botAura;
    aura?.setBoost(1);
    const inZone = this.m.zone.active(side);
    if (aura?.active && !run.auraWas && !inZone) aura.stop();
    const fx = this.m.zoneCtl.zoneFx[side];
    if (fx?.active && !run.zoneWas && !inZone) fx.stop();
    if (run.power === 'helicopter' && run.helicopterSpin) {
      const look = this.m.zoneCtl.zoneLook[side];
      if (aura && !aura.active && (run.auraWas || (inZone && !look.noAura))) aura.start(look.aura);
      if (run.zoneWas || inZone) this.m.zoneCtl.startZoneEye(side);
    }
  }
  /** Fin de la carga: empieza el peloteo automático (el partido sigue congelado: lo mueve tickLegend). */
  private legendRallyStart(run: LegendRun) {
    if (this.legend !== run) return;
    const A = run.A;
    A.x = run.to.x;
    A.y = run.to.y;
    A.ch.setCharging(false);
    this.m.ghosts.end();
    if (this.m.phase !== 'rally') {
      this.legendEnd(true);
      return;
    }
    run.stage = 'rally';
    run.t = 0;
    this.m.energyCine.hideCharge();
    if (run.power === 'apocalipsis') {
      this.m.apocCtl.apocStart(run);
      return;
    }
    this.m.energyCine.setDark(ENERGY_CINE.darken);
    // la pelota del peloteo: la del golpe cargado al máximo (brillo y rayos, sin estela)
    this.m.fire.clear();
    this.m.shot.setInfernoFlight(false);
    this.m.ball.quietFx = false;
    this.m.ball.setPower(false);
    this.m.ball.setKind('normal');
    this.m.ball.setMaxCharge(true);
    this.m.netCineSeen = true;
  }
  /** Cada fotograma del peloteo (partido congelado). `deltaMs` = tiempo del fotograma (se para con la pausa). */
  tickLegend(deltaMs: number) {
    this.m.view.freezeForCine(); // (16-12-2026, usuario) la mascota quieta y con su cuadro congelado mientras dura
    const run = this.legend!;
    if (run.stage !== 'rally') return;
    if (this.m.phase === 'over') {
      this.legendEnd(true);
      return;
    }
    const dtMs = Math.min(deltaMs, 50);
    run.t += dtMs;
    const t = run.t;
    if (run.plan.kind === 'hurricane') {
      this.m.hurricaneCtl.tickHurricane(run, t, dtMs);
      return;
    }
    if (run.plan.kind === 'apocalipsis') {
      this.m.apocCtl.tickApocalipsis(run, dtMs);
      return;
    }
    const plan = run.plan;
    const R = ENERGY_RALLY;
    const A = run.A;
    const V = run.V;
    // posiciones del guion
    this.legendLocal(run, attackerAt(plan, t, run.pa), run.pa);
    A.x = run.pa.x;
    A.y = run.pa.y;
    this.legendLocal(run, victimAt(plan, t, run.pv), run.pv);
    V.x = run.pv.x;
    V.y = run.pv.y;
    // golpes, estiradas y contactos (cada uno una vez: bits de run.done)
    for (let i = 0; i < plan.shots.length; i++) {
      if (this.legend !== run) return; // el golpe final pudo cerrarla
      const sh = plan.shots[i];
      const d = run.done[i];
      // el 1.er golpe con el swing de la ULTI (ulti-1) y los demás del peloteo con golpes-3 (derecha
      // fuerte) ENTERO desde su cuadro 1: arranca ENERGY_FULL_LEAD_MS antes del contacto (lo que tarda ese clip en llegar a su impacto) y cada pelota tiene su
      // golpe aunque el anterior siga en curso (antes salía el revés en el 2.º y, con el golpe anterior sin terminar, a veces no golpeaba). El final, ulti-1
      const firstAtt = plan.shots.findIndex((q) => q.by === 'att' && !q.final) === i;
      const lead = sh.final || firstAtt ? R.swingLeadMs : ENERGY_FULL_LEAD_MS;
      if (sh.by === 'att' && !(d & 1) && t >= sh.t0 - lead) {
        run.done[i] |= 1;
        if (sh.final) this.legendFinalSwing(run, sh);
        else {
          A.ch.setCharging(false);
          A.ch.facing = 1;
          if (firstAtt && A.ch.infernoHold()) {
            A.ch.infernoPre();
            A.ch.swing(true, false, false, false);
          } else if (!A.ch.swingFull()) A.ch.swing(true, false, false, false);
        }
      }
      if (!(d & 2) && t >= sh.t0) {
        run.done[i] |= 2;
        if (sh.final) this.legendFinalLaunch(run, sh);
        else {
          shotBallAt(sh, sh.t0, run.pb);
          this.legendLocal(run, run.pb, run.pb);
          this.legendHitFx(run.pb.x, run.pb.y, run.pb.z, 1, undefined, 1, run.power); // BOLA DE ENERGÍA: el sprite de la ULTI en vez de los rayos
        }
      }
      // estirada del rival (la última lo deja tendido): lado de la pantalla hacia el que va la pelota
      if (sh.side && !(d & 4) && t >= sh.t1 - R.diveLeadMs) {
        run.done[i] |= 4;
        this.legendLocal(run, sh.to, run.pb);
        const side = run.pb.y > V.y ? 1 : -1;
        V.ch.facing = side;
        if (!V.ch.lunge(side, !!sh.lie)) this.legendLeanFallback(V, side, !!sh.lie);
      }
    }
    if (this.legend !== run) return;
    // la pelota
    const sh = shotAt(plan, t);
    shotBallAt(sh, t, run.pb);
    this.legendLocal(run, run.pb, run.pb);
    const s = this.m.ball.s;
    const fl = Math.max(1, sh.t1 - sh.t0) / 1000;
    const m = run.mirror ? -1 : 1;
    s.vx = (m * (sh.to.x - sh.from.x)) / fl;
    s.vy = (m * (sh.to.y - sh.from.y)) / fl;
    s.vz = 0;
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.pb.z;
    this.m.ball.render(dtMs / 1000);
    this.m.fire.update(s, run.finalFired, true);
    this.m.view.renderActors();
    this.legendZoneFrame(run, dtMs / 1000);
    // antes del golpe final la BOLA DE ENERGÍA CRECE en la raqueta (ENERGY_RALLY.growMs; la pelota espera ahí)
    const fin = plan.shots[plan.shots.length - 1];
    const g0 = fin.t0 - R.growMs;
    if (!run.finalFired && t >= g0 && t < fin.t0) {
      // el golpe final usa el swing de la ULTI (hoja ulti-1, inferno-swing), no el golpe potenciado:
      // al empezar a crecer la bola, el atacante vuelve a la pose de espera de la ULTI; su swing (legendFinalSwing) sale de ella
      if (!this.legendGrow) {
        A.ch.setCharging(false);
        A.ch.infernoHold();
      }
      if (t >= fin.t0 - INFERNO_PRE_MS) A.ch.infernoPre();
      this.legendGrow = true;
      // sin esfera en el personaje: partículas hacia él y rayos que le salen (energyBallCine.drawGrow); la bola
      // sale chica y crece durante su vuelo (finalMs) hasta su tamaño máximo
      const af = this.m.smashImpact.cineFocus(A);
      const afeet = project(A.x, A.y);
      this.m.energyCine.drawGrow(dtMs / 1000, (t - g0) / R.growMs, { x: af.x, y: af.y, racketX: af.racketX, racketY: af.racketY, s: af.s, hh: af.hh, depth: af.depth, feetY: afeet.sy });
      this.m.fire.energyGrowSec = R.finalMs / 1000;
    } else if (this.legendGrow) {
      this.legendGrow = false;
      this.m.energyCine.hideCharge(); // sale volando: la dibuja InfernoFire
    }
    this.m.energyCine.drawDark(t >= plan.endMs - 250 ? 0.12 : 0.38, dtMs / 1000);
    if (t >= plan.endMs) this.legendFinish(run);
  }
  /**
   * HURACÁN: desde el cuadro 2 de golpes-8 en la T el cuerpo se va poniendo AMARILLO (silueta con opacidad creciente, fx/bodyTintFx.ts)
   * hasta que el tornado lo tapa y es la esfera. Se llama tras colocar a los actores.
   */
  legendBodyGlow(run: LegendRun, A: Actor, t: number) {
    const L = run.plan.lift;
    if (!L || run.hBroke) return;
    const HU = HURRICANE;
    const start = L.t0 - HU.prepHoldMs;
    const coverAt = HURRICANE_TORNADO_DELAY_MS + (HU.tornadoMs - HURRICANE_TORNADO_DELAY_MS) * (4 / TORNADO_ART.frames);
    const full = L.t0 + coverAt - 120;
    if (t < start || t >= full) return run.hGlow?.hide();
    const u = clamp((t - start) / Math.max(1, full - start), 0, 1);
    run.hGlow ??= new BodyTintFx(this.m, run.power === 'apocalipsis' ? APOC_SPHERE_COL.gold : HURRICANE_COL.gold);
    run.hGlow.update(A.ch, 0.92 * u, A.ch.depth);
  }
  /**
   * TORNADO: mientras espera en los cuadros 5 y 6 (de que la pelota llega arriba al golpe) aparece un ARO que se hace visible y se
   * cierra hasta la pelota; cuando se cierra, la pelota queda con energía. Se apaga con el golpe (legendFinalSwing).
   */
  legendHeliRing(run: LegendRun, t: number, from: number, to: number, depth: number) {
    if (t < from || t >= to) {
      run.heliRing?.hide();
      return;
    }
    const u = (t - from) / Math.max(1, to - from);
    const p = project(run.pb.x, run.pb.y, run.pb.z);
    run.heliRing ??= new HeliRingFx(this.m);
    run.heliRing.draw(u, p.sx, p.sy, p.s, depth); // POR DETRÁS del personaje
    if (u >= 0.7 && !run.heliCharged) {
      run.heliCharged = true;
      this.m.ball.setMaxCharge(true);
    }
  }
  tickHelicopterJump(run: LegendRun, actor: Actor, t: number): boolean {
    const lift = run.plan.lift!;
    const hop = run.plan.hop!;
    if (t < lift.t0) {
      // en la T: golpes-8 cuadro 1 (de pie) y, a prepAt, cuadro 2 (se agacha) con el zoom y la pausa (HELICOPTER.prepHoldMs)
      const move = run.plan.move;
      if (move && t >= move.t1) {
        const stage = t >= hop.prepAt ? 2 : 1;
        if ((run.heliStage ?? 0) < stage) {
          run.heliStage = stage;
          actor.ch.setMoving(false, 0);
          actor.ch.setCharging(false);
          if (!actor.ch.rematePose(stage - 1) && stage === 1 && !actor.ch.remateHold()) actor.ch.setCharging(true);
        }
      }
      return false;
    }
    if (!run.helicopterJump) {
      run.helicopterJump = true;
      actor.ch.setMoving(false, 0);
      actor.ch.setCharging(false);
      // despega con el cuadro 4 de golpes-8 (sin hoja especial: el salto de siempre)
      if (!actor.ch.rematePose(3) && !actor.ch.remateJump()) actor.ch.remateHold();
      this.m.energyCine.hideCharge();
      const takeoff = this.legendLocal(run, hop.from, { ...hop.from });
      // el salto con el polvo (y sonido) del SUPER SMASH
      defFx.superSmashTakeoff(this.m, takeoff.x, takeoff.y, actor.ch);
    }
    const spinT = t - hop.spinAt;
    if (spinT < 0) return false;
    if (!run.helicopterSpin) {
      run.helicopterSpin = true;
      // arriba empieza a girar: el sonido del viento del HURACÁN hace de aspas (se corta en el golpe final, legendFinalLaunch)
      this.tornadoSndStart();
      sfx(this.m, 'dash-electirco-1', 0.7);
      // La Zona se oculta durante el giro y el remate.
      const aura = run.att === 'player' ? this.m.aura : this.m.botAura;
      aura?.stop();
      this.m.zoneCtl.zoneFx[run.att]?.stop();
      run.helicopterRigSx = actor.ch.rig.scaleX;
    }
    if (!run.helicopterUpright && spinT >= HELICOPTER.spinMs) {
      run.helicopterUpright = true;
      actor.ch.rig.scaleX = run.helicopterRigSx ?? actor.ch.rig.scaleX;
    }
    const pose = helicopterPose(spinT, actor.ch.hasUprightHelicopterSheet);
    actor.spin = (run.mirror ? -1 : 1) * pose.tilt;
    const custom = run.helicopterCustom !== false && actor.ch.setHelicopterFrame(pose.frame);
    if (custom && pose.align) {
      const contact = run.plan.shots[2].from;
      actor.ch.alignHelicopterContact(actor, this.legendLocal(run, contact, { ...contact }), pose.align);
    }
    // El color elegido en el perfil solo corresponde al personaje local; el rival
    // conserva su hoja frontal y sus colores propios.
    if (custom && run.att === 'player' && run.helicopterCustom === undefined && getProfile().color !== 'classic') {
      applyCharColor(actor.ch, getProfile().color, this.m.skinOf(actor));
    }
    run.helicopterCustom = custom;
    if (spinT < HELICOPTER.spinMs) {
      if (!custom) actor.ch.rig.scaleX = (run.helicopterRigSx ?? 1) * (Math.floor(spinT / (HELICOPTER.turnMs / 2)) % 2 ? -1 : 1);
      run.helicopterLightning = drawTornadoSpinLightning(this.m, actor, spinT, run.mirror, run.helicopterLightning);
    } else if (run.helicopterLightning) {
      run.helicopterLightning.destroy();
      run.helicopterLightning = undefined;
    }
    return custom;
  }
  /**
   * HELICÓPTERO: acercamiento de la cámara al que la lanza desde el salto (HELICOPTER.zoom, entra en zoomInMs) y sigue su
   * salto en diagonal mientras gira; con el smash se aleja (zoomOutMs) para ver el trueno sobre el rival. Los dos teléfonos (el rival online
   * también se acerca a quien la lanza).
   */
  legendHeliCam(run: LegendRun, A: Actor, t: number) {
    const L = run.plan.lift;
    const fin = run.plan.shots[run.plan.shots.length - 1];
    // HURACÁN: la misma cámara con un zoom chico (HURRICANE.zoom) que empieza en el cuadro 2 de la T; TORNADO: la de siempre
    const hur = run.power !== 'helicopter';
    const start = hur && L ? L.t0 - HURRICANE.prepHoldMs : (run.plan.hop?.prepAt ?? L?.t0 ?? 0);
    if (!L || t < start) return;
    const H = hur ? { zoom: HURRICANE.zoom, zoomInMs: HURRICANE.zoomInMs, zoomOutMs: HELICOPTER.zoomOutMs } : HELICOPTER;
    const cam = this.m.cameras.main;
    // (si la vuelta de la ULTI anterior seguía a medias, el encuadre de partido es su destino)
    const f = (run.camFrom ??= this.camBack ? { ...this.camBack.to } : { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY });
    this.camBack = null;
    const kin = clamp((t - start) / H.zoomInMs, 0, 1); // el zoom empieza en la T, con el cuadro 2
    const kout = clamp((t - fin.t0) / H.zoomOutMs, 0, 1);
    const k = ultiCamEase(Math.min(kin, 1 - kout)); // (18-12-2026) la misma curva de PERSONALIZAR / Tienda: entra y sale sin tirón
    const p = project(A.x, A.y, (A.lift ?? 0) + 60);
    cam.setZoom(f.zoom * (1 + (H.zoom - 1) * k));
    cam.scrollX = f.x + (p.sx - cam.width / 2 - f.x) * k;
    cam.scrollY = f.y + (p.sy - cam.height / 2 - f.y) * k;
  }
  /** Empieza la vuelta suave de la cámara (desde como quedó) al encuadre del partido; sin zoom puesto, nada. */
  private legendCamFrom(to: { zoom: number; x: number; y: number }) {
    const cam = this.m.cameras.main;
    if (Math.abs(cam.zoom - to.zoom) < 1e-4 && Math.abs(cam.scrollX - to.x) < 0.5 && Math.abs(cam.scrollY - to.y) < 0.5) return void (this.camBack = null);
    this.camBack = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY, to: { ...to }, ms: 0 };
  }
  /**
   * Etapa 'camara' (MatchView.stageCamera, después de poner el encuadre del partido): TORNADO / HURACÁN vuelven de su zoom al partido en
   * HELICOPTER.zoomOutMs con la misma curva que PERSONALIZAR / Tienda (ultiCamEase). Avanza con el reloj del cuadro (si una etapa ⛔ corta
   * el cuadro, la vuelta espera: no salta). `snap`: sin encuadre del partido (intro / fin): la cámara queda donde estaba antes de la ULTI.
   * Usuario, rival bot y rival online (la misma vuelta en los dos teléfonos).
   */
  legendCamBack(cam: Phaser.Cameras.Scene2D.Camera, dtMs: number, snap: boolean) {
    const b = this.camBack;
    if (!b) return;
    if (snap) {
      this.camBack = null;
      cam.setZoom(b.to.zoom).setScroll(b.to.x, b.to.y);
      return;
    }
    b.ms += dtMs;
    const k = ultiCamEase(b.ms / HELICOPTER.zoomOutMs);
    if (k >= 1) this.camBack = null;
    cam.setZoom(b.zoom + (cam.zoom - b.zoom) * k);
    cam.scrollX = b.x + (cam.scrollX - b.x) * k;
    cam.scrollY = b.y + (cam.scrollY - b.y) * k;
  }
  /**
   * Estirada del peloteo para un personaje SIN hoja de estiradas (hoy, MAI de frente: sus hojas nuevas están pendientes): el golpe de siempre
   * y el cuerpo que se tira hacia el lado de la pelota (como playerLunge sin hoja). En la última (lie) se queda caído hasta el golpe final.
   */
  legendLeanFallback(a: Actor, side: number, lie: boolean) {
    a.ch.swing();
    const rig = a.ch.rig;
    this.m.tweens.killTweensOf(rig);
    if (lie) {
      this.m.tweens.add({ targets: rig, angle: 72 * side, duration: 160, ease: 'Quad.easeOut' });
      return;
    }
    this.m.tweens.chain({
      targets: rig,
      tweens: [
        { angle: 42 * side, duration: 140, ease: 'Quad.easeOut' },
        { angle: 42 * side, duration: 120 },
        { angle: -8 * side, duration: 200, ease: 'Sine.easeInOut' },
        { angle: 0, duration: 160, ease: 'Sine.easeOut' },
      ],
    });
  }
  /** Golpe del peloteo (los dos): el del golpe cargado al máximo (destello fuerte, choque eléctrico y sonido). */
  legendHitFx(x: number, y: number, z: number, k = 1, snd?: string, vol = 1, el?: string) {
    this.m.hitFxCtl.hitFx(x, y, z, false, 1, !!snd); // con `snd` propio, sin el golpe-fuerte de siempre
    const p = project(x, y, z);
    // con el: el sprite del golpe de la ULTI (ulti-impact) en vez del choque eléctrico y el destello; sin la hoja, lo de siempre
    if (el && ultiImpactFx(this.m, el, p.sx, p.sy, p.s, 3502)) {
      if (snd) sfx(this.m, snd, vol);
      else sfx(this.m, 'electricidad', 0.6);
      return;
    }
    shockFx(this.m, p.sx, p.sy, p.s * k);
    if (snd) sfx(this.m, snd, vol);
    else sfx(this.m, 'electricidad', 0.6);
    this.m.hitsCtl.maxContactFlash(p.sx, p.sy, p.s * k);
  }
  /** Empieza el golpe final (antes del contacto: la raqueta llega a su frame). La pelota espera en la raqueta. */
  legendFinalSwing(run: LegendRun, sh: RallyShot) {
    shotBallAt(sh, sh.t0, run.pb);
    this.legendLocal(run, run.pb, run.pb);
    const s = this.m.ball.s;
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.pb.z;
    this.m.ball.setMaxCharge(false);
    if (run.att === 'player') {
      // el golpe REAL de la ULTI (consume la carga; golpe y efectos de siempre con la bola de energía); su vuelo lo lleva el guion
      const pl = this.m.player;
      this.m.smashImpact.infernoImpact({ x: pl.x, y: pl.y });
      if (this.m.hitsCtl.rallyForcedShot) {
        run.finalFired = true;
        this.legendEnd(true);
        return;
      }
      if (!this.m.shot.infernoFlight) {
        this.legendEnd(true); // no pudo golpear (el punto cambió): se cancela sin más
        return;
      }
      run.finalFired = true;
      run.finalVel = { vx: s.vx, vy: s.vy, vz: s.vz }; // el tiro real (apuntado como toda ULTI); sale así en legendRelease
      // el golpe se manda YA, con este tiro: antes
      // salía en el próximo fotograma, cuando el guion de la cinemática ya había puesto en la pelota la velocidad de SU peloteo (hacia el que la
      // lanza) y el otro teléfono, que ahora aplica ese golpe al soltar la cinemática, la veía irse hacia el fondo del atacante (FUERA)
      this.m.netLink.netFlushHit();
      // HURACÁN: tras el golpe se queda en el aire con la pose del golpe (frame 7) hasta caer (legendEnd lo suelta)
      if (run.power === 'hurricane' || run.power === 'apocalipsis') pl.ch.holdFollowThrough(HURRICANE.finishFrame); // APOCALIPSIS: ahora también remata en el aire
      // APOCALIPSIS: su golpe va en el suelo (el smash termina solo)
      // BOLA DE ENERGÍA: se queda con el frame 9 del swing de la ULTI (raqueta del último golpe) 1 s y luego siguen sus sprites
      else if (run.power === 'energy') pl.ch.holdFollowThrough(ENERGY_RALLY.finishFrame, ENERGY_RALLY.finishHoldMs);
    } else {
      // el rival (red): su golpe de la ULTI, como lo ve aquí netApplyHit (su golpe real se descarta al terminar)
      const bt = run.A;
      bt.ch.setCharging(false);
      // HURACÁN: el smash por arriba (remate con salto), como en su teléfono
      if (run.power !== 'energy') {
        bt.ch.swing(true, true, true, false);
        bt.ch.holdFollowThrough(HURRICANE.finishFrame);
      } else {
        // el golpe final usa el SWING DE LA ULTI (hoja ulti-1, clip inferno-swing), como en su teléfono: swing() solo lo
        // elige si viene de la pose de espera de la ULTI, así que se asegura aquí (si algo la soltó durante la carga, salía el golpe cargado)
        bt.ch.infernoHold();
        bt.ch.infernoPre();
        bt.ch.swing(true, false, false, false);
        bt.ch.holdFollowThrough(ENERGY_RALLY.finishFrame, ENERGY_RALLY.finishHoldMs); // el rival online: la misma pose 1 s
      }
    }
  }
  /** Sale la BOLA DE ENERGÍA (contacto del golpe final). */
  legendFinalLaunch(run: LegendRun, sh: RallyShot) {
    this.tornadoSndStop(true); // HURACÁN: el sonido del tornado termina con el golpe final (usuario y rival online)
    if (run.power === 'helicopter') {
      this.legendLocal(run, sh.from, run.pb);
      const p = project(run.pb.x, run.pb.y, sh.from.z);
      const attacker = run.A;
      electricWave(this.m, p.sx, p.sy, p.s, attacker.ch.depth + 4);
    }
    if (run.att === 'player') return void this.legendRelease(run, sh); // aquí ya lo hizo infernoImpact (efectos del golpe incluidos)
    shotBallAt(sh, sh.t0, run.pb);
    this.legendLocal(run, run.pb, run.pb);
    if (this.m.rallyRemaining === 0 && this.m.net?.role === 'host' && !run.spect) {
      this.legendEnd(true);
      Object.assign(this.m.ball.s, { x: run.pb.x, y: run.pb.y, z: run.pb.z });
      this.m.ball.setPower(false);
      this.m.ball.setKind('normal');
      this.m.hitsCtl.recordHit('bot', true);
      this.m.state.setBounces(0, 'LegendCtl.legendFinalLaunch');
      return;
    }
    const el = run.power;
    this.m.shot.setInfernoEl(el);
    this.m.fire.setElement(el);
    this.m.ball.setPower(true);
    this.m.ball.quietFx = true;
    const b = project(run.pb.x, run.pb.y, run.pb.z);
    this.m.hitFxCtl.hitFx(run.pb.x, run.pb.y, run.pb.z, true, 0.15, true, el);
    infernoImpactFx(this.m, b.sx, b.sy, b.s, el);
    infernoShake(this.m);
    infernoSound.impact(this.m, el);
    run.finalFired = true;
    this.legendRelease(run, sh);
  }
  /**
   * al salir el GOLPE FINAL de la ULTI LEGENDARIA (ENERGÍA, HURACÁN,
   * TORNADO) la cinemática se SUELTA: el rival se levanta y puede moverse, y la pelota vuela con el tiro REAL de la ULTI (apuntado como en toda
   * ULTI). Si el rival la alcanza, el impacto de siempre (aturdido + raqueta fuera); si no, puede ser punto directo. Antes el guion la llevaba
   * siempre al rival tendido (legendFinish). Usuario, y rival online (su golpe real, que llegó durante la cinemática, se aplica ahora).
   */
  private legendRelease(run: LegendRun, sh: RallyShot) {
    if (this.legend !== run) return;
    const s = this.m.ball.s;
    if (run.att === 'player') {
      shotBallAt(sh, sh.t0, run.pb);
      this.legendLocal(run, run.pb, run.pb);
      s.x = run.pb.x;
      s.y = run.pb.y;
      s.z = run.pb.z;
      if (run.finalVel) Object.assign(s, run.finalVel);
    }
    const V = run.V;
    this.legendEnd(false);
    // el rival se levanta (estaba tendido tras sus estiradas / el golpe de viento)
    this.m.tweens.killTweensOf(V);
    V.lift = 0;
    // APOCALIPSIS como las demás ULTIS: tras el último golpe el rival se levanta YA (con raqueta y sin aturdido) y tiene tiempo para devolver;
    // antes se quedaba quieto y aturdido APOCALIPSIS.finalMs + 900 ms (1,6 s) y no podía responder
    V.ch.resetPose();
    const todo = this.legendTodo;
    this.legendTodo = [];
    for (const f of todo) f();
    if (this.m.net2) this.net2Reanchor(run);
    if (run.att === 'bot') this.m.netRemotePowers.netEndRemoteCine(false); // su golpe real de la ULTI (diferido) sale ahora
  }
  /** 2v2 online: los personajes remotos siguen desde donde los dejó la cinemática (sin salto al volver sus estados) */
  private net2Reanchor(run: LegendRun) {
    for (const a of [run.A, run.V]) {
      if (a === this.m.player || (this.m.net2host && a !== this.m.ally)) continue; // los míos (el anfitrión mueve sus bots)
      this.m.netRemotePowers.netPlaceRemote(a, a.x, a.y);
    }
  }
  /** Llegó la BOLA DE ENERGÍA al rival tendido: el impacto de siempre de la ULTI y el partido sigue. */
  legendFinish(run: LegendRun) {
    const s = this.m.ball.s;
    this.legendLocal(run, run.plan.hit, run.pb);
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.plan.hit.z;
    // llegada DESTRUCTIVA (EnergyImpactFx: estrella, columna, ondas y grietas en el suelo, esquirlas, brasas y trozos de
    // cancha) + destello y sacudida fuertes, además del impacto de siempre de la ULTI. Sin hit-stop: el partido/red siguen su reloj
    const hp = project(run.pb.x, run.pb.y, run.plan.hit.z);
    if (run.power === 'helicopter') {
      // El teléfono del atacante online ya muestra aquí el impacto antes de recibir el aviso de aturdido.
      if (run.att === 'player' && this.m.net) {
        const feet = project(run.V.x, run.V.y);
        powerImpactFx(this.m, 'inferno', feet.sx, hp.sy, feet.s, 'helicopter', feet.sy);
      }
    } else if (run.power === 'hurricane') {
      // HURACÁN: el rival tendido recibe el smash: golpe contra el suelo con viento y destello amarillo (más el impacto de la ULTI de siempre)
      const fp = project(run.pb.x, run.pb.y);
      wallKnockFx(this.m, fp.sx, fp.sy, fp.s * 1.3);
      this.m.cameras.main.flash(110, 255, 246, 200);
    } else {
      this.m.energyImpact.play(hp.sx, hp.sy, project(run.pb.x, run.pb.y).sy, hp.s);
      this.m.cameras.main.flash(220, 240, 253, 255);
    }
    this.m.cameras.main.shake(420, 0.024);
    this.legendEnd(false);
    if (run.att === 'player') {
      if (!this.m.net || this.m.net2host) {
        this.m.smashImpact.fireImpact(); // aturdido + raqueta fuera + devolución floja (lo de siempre de la ULTI; 2v2: el anfitrión mueve los bots)
        return;
      }
      // red: el impacto lo aplica el teléfono del rival (al terminar su cinemática); aquí se ve ya
      this.m.netRemotePowers.netBotStunned(stunMsFor('inferno'), 'inferno');
      this.legendStunShownAt = performance.now();
      this.m.ball.setPower(false);
      s.vx = 0;
      s.vy = 0;
      s.vz = 0;
      const todo = this.legendTodo;
      this.legendTodo = [];
      for (const f of todo) f();
      return;
    }
    if (run.spect) { // 2v2: la de mi compañero (no soy la víctima): su golpe sigue; el bot lo recibe como toda ULTI
      if (this.m.net2) this.net2Reanchor(run);
      this.m.netRemotePowers.netEndRemoteCine(false);
      return;
    }
    // soy la víctima: el golpe de la ULTI que llegó durante la cinemática ya se vio (se descarta) y recibo el impacto
    this.m.netRemotePowers.netEndRemoteCine(true);
    this.legendDropHitUntil = performance.now() + 2500;
    this.m.lastHitter = 'bot';
    this.m.shot.setInfernoFlight(true);
    this.m.shot.setInfernoEl(run.power);
    this.m.ball.setPower(true);
    this.m.smashImpact.playerImpact();
  }
  /** Cierra la cinemática LEGENDARIA. `cancel` = cortada (punto repetido, fin de partido…): sin impacto. */
  private legendEnd(cancel: boolean) {
    const run = this.legend;
    if (!run) return;
    this.legend = null;
    this.legendGrow = false;
    this.tornadoSndStop(false); // por si se cortó antes del golpe final (punto repetido, fin de partido…)
    this.m.energyCine.hideCharge();
    this.legendFade = true; // la penumbra se va sola (update)
    this.legendZoneOff(run);
    this.m.netCineSeen = true;
    // HURACÁN: fuera el tornado y la esfera; el que la lanza vuelve al suelo
    this.m.tornado.hide();
    this.m.tornadoImg?.hide();
    this.m.fire.hurricaneScale = 1.25;
    this.m.fire.hurricaneSpin = 1; // por si se cortó en el vuelo del 1.er golpe (bola más grande)
    this.m.windSphere.hide();
    this.m.energyCine.setPalette();
    if (run.power === 'apocalipsis') {
      // tras el último golpe el cráter se desvanece; cortado antes, fuera todo
      this.m.apocCtl.apocUnfreeze(); // la víctima, si seguía en pausa (cortado antes del choque)
      if (cancel || !run.finalFired) this.m.apocCtl.apoc?.destroy();
      else this.m.apocCtl.apoc?.releaseCrater();
      if (run.camFrom) this.m.cameras.main.setZoom(run.camFrom.zoom).setScroll(run.camFrom.x, run.camFrom.y); // la cámara vuelve a como estaba
      this.m.apocCtl.apoc = null;
      this.m.view.setAmbientPaused(false); // el ambiente vuelve a moverse (se congeló en apocStart)
      this.m.apocHideUi(false); // vuelven los controles
      if (cancel) run.apocStar?.(); // cortado: fuera el brillo rojo del salto
      run.apocChargeStar?.();
      run.apocChargeStar = undefined;
      run.apocRingG?.destroy();
      run.apocRingG = undefined;
      this.m.ui.release('apoc');
      this.m.ball.sprite.setVisible(true);
      this.m.ball.shadow.setVisible(true);
      this.legendFade = !!run.apocDark; // la oscuridad del salto se va sola
      if (cancel) (run.A).ch.releaseFollowThrough();
    }
    {
      const A = run.A;
      // HURACÁN: la caída sigue tras el guion (lift.down1 pasa de endMs), despacio y en el frame 7 del smash hasta tocar el suelo
      const hurFall = (run.power === 'hurricane' || run.power === 'apocalipsis') && !cancel; // APOCALIPSIS: también salta
      const landingMs = (run.power === 'helicopter' || hurFall) && !cancel ? Math.max(0, (run.plan.lift?.down1 ?? run.t) - run.t) : 0;
      if (run.power === 'helicopter') {
        A.spin = 0;
        run.helicopterLightning?.destroy();
        run.heliRing?.destroy();
        run.heliRing = undefined;
        const settleNow = !A.lift || landingMs <= HELICOPTER_GUARD_LEAD_MS || !run.helicopterCustom;
        if (settleNow) A.ch.setHelicopterFrame();
        // (18-12-2026, usuario: MAT con TORNADO caía con el cuadro 7) baja SIEMPRE con el cuadro 8 (el último, tras el golpe): si la cinemática
        // terminaba justo después del contacto, quedaba el del golpe (helicopterPose aún no pasaba al 8)
        else if (run.helicopterCustom) A.ch.setHelicopterFrame(HELICOPTER_LAST_FRAME);
        A.ch.setCharging(false);
        A.ch.releaseRemate();
        // igual que EN ACCIÓN (tienda): sin tornado el personaje queda en reposo. El golpe final real (usuario) o el del rival online dejan el swing / la pose
        // congelada detrás del dibujo del tornado: al descubrirlo, caía con el cuadro de ese golpe en vez del de reposo
        if (settleNow && A.lift) A.ch.resetPose();
        if (run.helicopterRigSx !== undefined) A.ch.rig.scaleX = run.helicopterRigSx; // (se cortó en pleno giro sin hoja)
        if (cancel) A.ch.resetPose();
      }
      A.ch.setAlpha(1); // por si se cortó dentro del tornado / convertido en la esfera
      // TORNADO / HURACÁN: la cámara vuelve al partido SUAVE (legendCamBack, etapa 'camara'), no de golpe. La cinemática se suelta con el golpe
      // final (legendRelease), justo cuando empezaba el alejamiento: antes saltaba del zoom al encuadre del partido en un cuadro
      if ((run.power === 'hurricane' || run.power === 'helicopter') && run.camFrom) this.legendCamFrom(run.camFrom);
      run.hGlow?.destroy(); // por si se cortó mientras se ponía amarillo
      run.hGlow = undefined;
      // HURACÁN: cayó al suelo (o se cortó): suelta la pose del golpe y sigue con sus sprites. BOLA DE ENERGÍA: su pose dura 1 s
      // (la suelta sola) y solo se corta aquí si la cinemática se cancela
      // HURACÁN sin cortar: se suelta al tocar el suelo (abajo)
      if ((run.power !== 'energy' && !(hurFall && A.lift)) || cancel) A.ch.releaseFollowThrough();
      if (run.hMove === 1) A.ch.setMoving(false, 0);
      if (A.lift && hurFall) {
        // la misma curva del guion (attackerLiftAt) desde donde quedó hasta el suelo
        this.m.tweens.killTweensOf(A);
        const plan = run.plan;
        const t0 = run.t;
        // (tween SOBRE el actor: si algo lo corta con killTweensOf(A) —fin de punto, reinicio— la caída se detiene con él)
        this.m.tweens.add({
          targets: A, lift: 0, duration: Math.max(1, landingMs),
          onUpdate: (tw) => { A.lift = attackerLiftAt(plan, t0 + tw.progress * landingMs); },
          onComplete: () => {
            A.lift = 0;
            A.ch.releaseFollowThrough();
          },
        });
      } else if (A.lift) {
        this.m.tweens.killTweensOf(A);
        const descentMs = landingMs || 200;
        const guardProgress = 1 - HELICOPTER_GUARD_LEAD_MS / descentMs;
        let settled = false;
        const keepTornadoPose = landingMs > HELICOPTER_GUARD_LEAD_MS && run.helicopterCustom;
        this.m.tweens.add({
          targets: A, lift: 0, duration: descentMs, ease: landingMs ? 'Linear' : 'Quad.easeIn',
          onUpdate: keepTornadoPose ? (tween) => {
            if (tween.progress >= guardProgress && !settled) {
              settled = true;
              A.ch.resetPose(); // quita el tornado y deja el reposo (como EN ACCIÓN): sin el cuadro del golpe final
            }
          } : undefined,
          onComplete: () => {
            if (keepTornadoPose) A.ch.setHelicopterFrame();
            // TORNADO: al caer tras el último golpe, el aterrizaje del SUPERSALTO (sprite en el suelo, grietas y temblor)
            if (run.power === 'helicopter' && landingMs > 0) this.m.userDef.jumpLandFx(A.x, A.y, run.att === 'player');
          },
        });
      }
    }
    {
      // sin hoja de estiradas (legendLeanFallback) quedó caído de lado: se endereza
      const rig = (run.V).ch.rig;
      if (Math.abs(rig.angle) > 40) {
        this.m.tweens.killTweensOf(rig);
        this.m.tweens.add({ targets: rig, angle: 0, duration: 260, ease: 'Back.easeOut' });
      }
    }
    if (!cancel) return;
    this.m.energyCine.hide();
    this.legendFade = false;
    const V = run.V;
    if (run.stage === 'rally') {
      V.ch.resetPose(); // por si quedó tendido
      this.m.ball.setMaxCharge(false);
      if (!run.finalFired) {
        this.m.fire.clear();
        this.m.ball.quietFx = false;
      }
    }
    if (run.att === 'player' && !run.finalFired) this.m.inferno.abort();
    if (run.att === 'bot') this.m.netRemotePowers.netEndRemoteCine(true);
    const todo = this.legendTodo;
    this.legendTodo = [];
    for (const f of todo) f();
  }
  /** Corta la cinemática LEGENDARIA si hay una (punto repetido, duelo, fin). */
  legendCancel() {
    const run = this.legend;
    if (!run) return;
    if (run.stage === 'charge' && this.m.cine.active) this.m.cine.cancel(); // su onCancel la cierra
    else this.legendEnd(true);
  }
  /** Sonido del tornado de la ULTI HURACÁN (tornado-1): arranca con el tornado y se corta en el golpe final o al cerrar la cinemática. */
  private tornadoSnd: Phaser.Sound.BaseSound | null = null;
  tornadoSndStart() {
    this.tornadoSndStop(false);
    if (!this.m.cache.audio.exists('tornado-1')) return;
    this.tornadoSnd = this.m.sound.add('tornado-1', { volume: 0.8 });
    this.tornadoSnd.play();
  }
  private tornadoSndStop(fade: boolean) {
    const s = this.tornadoSnd;
    this.tornadoSnd = null;
    if (!s) return;
    // el cierre de 120 ms va en tiempo real (la cinemática pausa los tweens de la escena)
    if (fade) {
      const t0 = performance.now();
      const step = () => {
        const k = (performance.now() - t0) / 120;
        if (k >= 1 || !this.m.sys.isActive()) {
          s.stop();
          s.destroy();
          return;
        }
        (s as Phaser.Sound.WebAudioSound).volume = 0.8 * (1 - k);
        setTimeout(step, 16);
      };
      step();
    } else {
      s.stop();
      s.destroy();
    }
  }
}

