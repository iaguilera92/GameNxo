/**
 * TEMA: HURACÁN (ULTI LEGENDARIA; paso 9): cada cuadro de su guion con el partido congelado (tickHurricane: logic/EnergyRally.ts planHurricane,
 *       primer golpe, viento, carrera con sus estelas, golpe final), y su variante HELICÓPTERO (mismo guion con helicopter). Movido tal cual
 *       desde MatchScene.ts; lo llama tickLegend por reenvío. hurDash: las estelas de su carrera (lo crea create).
 * NO HACE: el salto con el tornado y el círculo (tickHurricaneLift sigue en la escena: lo comparte con el APOCALIPSIS), el salto del
 *          HELICÓPTERO (tickHelicopterJump, legendHeli*), la LEGENDARIA en general (tickLegend, legendEnd…).
 * ESTADO PROPIO (private): ninguno; público (lo crea la escena por reenvío): hurDash.
 * ESCRIBE COMPARTIDO: los actores del guion (posición, poses), la pelota, el fuego del golpe (m.fire), la cámara; el estado del guion (LegendRun).
 * LEE: el LegendRun (plan, tiempos), m.player, m.bot, m.ball…
 * ETAPA del cuadro: 'legendaria' (tickLegend -> tickHurricane). CICLO: por ULTI.
 * CASOS: usuario ✔ · rival bot ✔ (mismo guion) · rival online ✔ (cada teléfono reproduce el guion con la misma semilla).
 */
import type { MatchScene } from '../../MatchScene';
import { shockFx } from '../../../fx/shotFx';
import { VIEW, project } from '../../../view/projection';
import { infernoImpactFx } from '../../../fx/InfernoFx';
import { HELICOPTER, HURRICANE, attackerLiftAt } from '../../../logic/EnergyRally';
import { ENERGY_RALLY, attackerAt, shotAt, shotBallAt, victimAt, type P2 } from '../../../logic/EnergyRally';
import { ultiImpactFx } from '../../../fx/ImpactFx';
import { windBlast } from '../../../fx/elementImpactFx';
import { wallKnockFx, windShotFx } from '../../../fx/hurricaneFx';
import { DashFx } from '../../../fx/dashFx';
import { sfx } from '../../../fx/sfx';
import { HURRICANE_RUN_TINT, HURRICANE_RUN_GHOST_MS } from '../constants';
import type { LegendRun } from '../types';

export class HurricaneCtl {
  constructor(private readonly m: MatchScene) {}
  /** (21-11-2026, usuario) efecto de VELOCIDAD de la carrera a la T del HURACÁN: sombras, destello y estela en dorado (fx/dashFx.ts) */
  hurDash!: DashFx;
  /**
   * (17-11-2026) Cada fotograma del guion del HURACÁN (logic/EnergyRally.ts planHurricane), partido congelado:
   *   shot 0  golpe cargado al máximo con VIENTO (windShotFx) → el rival sale despedido contra el fondo y queda tendido (knock)
   *   shot 1  el GLOBITO vuelve y se queda alto sobre el que la lanza
   *   lift    el TORNADO lo sube hasta la pelota; arriba sale envuelto en la ESFERA AMARILLA
   *   final   SMASH al rival tendido → legendFinish (el impacto de siempre de la ULTI)
   * Los tres casos del partido: usuario (att = player), rival online (att = bot, espejado) y el bot no la usa (sin legendarias).
   */
  tickHurricane(run: LegendRun, t: number, dtMs: number) {
    const plan = run.plan;
    const R = ENERGY_RALLY;
    const A = run.att === 'player' ? this.m.player : this.m.bot;
    const V = run.att === 'player' ? this.m.bot : this.m.player;
    const dt = dtMs / 1000;
    const helicopter = run.power === 'helicopter';
    // posiciones: el que la lanza en su sitio (y en el aire con el tornado); el rival, despedido hacia el fondo
    this.m.legendLocal(run, attackerAt(plan, t, run.pa), run.pa);
    A.x = run.pa.x;
    A.y = run.pa.y;
    A.lift = attackerLiftAt(plan, t);
    this.m.legendLocal(run, victimAt(plan, t, run.pv), run.pv);
    V.x = run.pv.x;
    V.y = run.pv.y;
    const [s0, s1, fin] = plan.shots;
    const K = plan.knock!;
    // 1) golpe de viento (golpe cargado al máximo)
    if (!(run.done[0] & 1) && t >= s0.t0 - R.swingLeadMs) {
      run.done[0] |= 1;
      A.ch.setCharging(false);
      // (09-12-2026, usuario) TORNADO: el 1.er golpe con el swing de la ULTI (cuadros 5, 6, 7 y 8 de ulti, como las demás), no el smash. Sin hoja de ULTI: el de siempre
      // (14-12-2026, usuario) HURACÁN también: el 1.er golpe con ulti-1 (antes salía el sprite del smash)
      if (A.ch.infernoHold()) {
        A.ch.infernoPre();
        A.ch.swing(false, true, false, false);
      } else A.ch.swing(true, false, false, false);
    }
    if (!(run.done[0] & 2) && t >= s0.t0) {
      run.done[0] |= 2;
      // (21-11-2026, usuario) este 1.er golpe tras la carga es MAS POTENTE: efecto al doble de tamano, sonido de inferno.mp3, mas sacudida y destello
      const FH = HURRICANE.firstHit;
      shotBallAt(s0, s0.t0, run.pb);
      this.m.legendLocal(run, run.pb, run.pb);
      // (09-12-2026, usuario) TORNADO: el 1.er golpe con el sprite del golpe de la ULTI (ulti-impact) en vez del choque eléctrico
      const up = project(run.pb.x, run.pb.y, run.pb.z);
      // (09-12-2026, usuario) HURACÁN también: sin el rayo grande, el sprite de la ULTI (dorado)
      if (ultiImpactFx(this.m, helicopter ? 'helicopter' : 'hurricane', up.sx, up.sy, up.s, 3502)) {
        sfx(this.m, FH.sound, FH.volume);
        if (helicopter) this.m.cameras.main.flash(160, 220, 240, 255);
        else this.m.cameras.main.flash(160, 255, 244, 190);
      } else this.m.legendHitFx(run.pb.x, run.pb.y, run.pb.z, FH.k, FH.sound, FH.volume);
      // (30-11-2026) HELICÓPTERO: el 1.er golpe ya sale como la pelota eléctrica de la ULTI (el HURACÁN, con su viento)
      if (helicopter) this.m.fire.setElement('helicopter');
      else {
        const a = project(run.pb.x, run.pb.y, run.pb.z);
        this.m.legendLocal(run, s0.to, run.pv);
        const b = project(run.pv.x, run.pv.y, s0.to.z);
        windShotFx(this.m, a.sx, a.sy, a.s * FH.k, b.sx - a.sx, b.sy - a.sy);
        this.m.fire.setElement('hurricane');
        this.m.fire.hurricaneScale = FH.ball;
        this.m.fire.hurricaneSpin = -1;
        this.m.legendLocal(run, victimAt(plan, t, run.pv), run.pv);
      }
      this.m.cameras.main.shake(FH.shakeMs, FH.shake); // (sin flash de cámara completo: tapaba el golpe)
    }
    // 2) el rival recibe el viento: sale despedido y cae (la estirada que se queda tendida, hacia el centro)
    if (!(run.done[0] & 4) && t >= K.t0) {
      run.done[0] |= 4;
      const hp = project(V.x, V.y, 52);
      // (19-11-2026, usuario) la bola de energía EXPLOTA en el rival: impacto del huracán (brillo, aros y ráfagas) y sacudida fuerte
      const FH = HURRICANE.firstHit;
      if (helicopter) {
        // (30-11-2026) la pelota eléctrica revienta en el rival: descarga y chispazo de la ULTI
        shockFx(this.m, hp.sx, hp.sy, hp.s * FH.impactK);
        infernoImpactFx(this.m, hp.sx, hp.sy, Math.max(0.7, hp.s) * FH.impactK, 'helicopter');
      } else {
        windBlast(this.m, hp.sx, hp.sy, Math.max(0.7, hp.s) * 0.9 * FH.blast, 3800);
        infernoImpactFx(this.m, hp.sx, hp.sy, Math.max(0.7, hp.s) * FH.impactK, 'hurricane');
        this.m.fire.hurricaneScale = 1.25;
        this.m.fire.hurricaneSpin = 1;
      }
      this.m.cameras.main.shake(FH.impactShakeMs, FH.impactShake);
      this.m.legendLocal(run, { x: plan.vic.x, y: plan.vic.y + K.side * 10 }, run.pv);
      const side = run.pv.y > V.y ? 1 : -1;
      V.ch.facing = side;
      if (!V.ch.lunge(side, true)) this.m.legendLeanFallback(V, side, true);
    }
    if (!(run.done[1] & 4) && t >= K.t1) {
      run.done[1] |= 4;
      const fp = project(V.x, V.y);
      wallKnockFx(this.m, fp.sx, fp.sy, fp.s);
      this.m.cameras.main.shake(260, 0.016); // (18-11-2026, usuario) sin golpe-fuerte: en el HURACÁN suena solo en el 1.er golpe
    }
    // 3) el globito sale del rival (rebote): sin golpe, solo la pelota
    if (!(run.done[1] & 2) && t >= s1.t0) {
      run.done[1] |= 2;
      this.m.ball.setMaxCharge(false);
      this.m.ball.setKind('lob');
    }
    // (18-11-2026, usuario) 3b) tras su golpe corre a detrás de la T (plan.move): carrera mientras dura
    const M = plan.move;
    if (M && !run.hMove && t >= M.t0) {
      run.hMove = 1;
      A.ch.setMoving(true, run.mirror ? -1 : 1, 1); // a toda velocidad
      // (21-11-2026, usuario) corre CON VELOCIDAD a la T: destello y anillos en los pies, estela de haces hacia la T y sombras doradas por el camino
      const p0 = project(A.x, A.y);
      const k0 = p0.s * VIEW.CHAR_K;
      const dest: P2 = { x: 0, y: 0 };
      this.m.legendLocal(run, M.to, dest);
      const tint = helicopter ? 0x7fc8ff : HURRICANE_RUN_TINT;
      this.hurDash.burst(p0.sx, p0.sy, k0, A.ch.depth, tint);
      // (09-12-2026, usuario) sin las líneas de luz hacia la T (TORNADO y HURACÁN): solo el destello y las sombras
      run.hGhostT = t;
      run.hGhosts = 0;
    }
    if (M && run.hMove === 1 && t - (run.hGhostT ?? t) >= HURRICANE_RUN_GHOST_MS) {
      run.hGhostT = t;
      this.hurDash.ghost(A.ch, (run.hGhosts = (run.hGhosts ?? 0) + 1) % 3, A.ch.depth);
    }
    if (M && run.hMove === 1 && t >= M.t1) {
      run.hMove = 2;
      A.ch.setMoving(false, 0);
      // (08-12-2026, usuario) HURACÁN: al llegar a la T ya se pone en la pose de SALTO (el clip del SMASH, golpes-8); el tornado sale después, ya saltando
      // (09-12-2026, usuario) como el TORNADO: llega a la T de pie (golpes-8 cuadro 1); el cuadro 2 y el salto los pone tickHurricaneLift. Sin hoja especial: la pose de salto de siempre desde ya
      if (!helicopter) {
        A.ch.setCharging(false);
        run.hPoseOk = A.ch.rematePose(0);
        if (!run.hPoseOk) {
          if (!A.ch.remateJump()) A.ch.setCharging(true);
          run.hJumpPose = true;
        }
      }
    }
    const customSmash = helicopter && this.m.tickHelicopterJump(run, A, t);
    this.m.legendHeliCam(run, A, t); // TORNADO: zoom del salto; HURACÁN: zoom chico desde el cuadro 2 en la T
    if (!helicopter) this.m.powerLift.tickHurricaneLift(run, A, t, dt);
    // SMASH final: con el sprite de Helicóptero, el cuadro de impacto y la salida de la pelota coinciden.
    if (!(run.done[2] & 1) && t >= fin.t0 - (customSmash ? 0 : R.swingLeadMs)) {
      run.done[2] |= 1;
      A.ch.setCharging(false);
      this.m.ball.setKind('lob');
      this.m.legendFinalSwing(run, fin);
      if (this.m.legend !== run) return;
    }
    if (!(run.done[2] & 2) && t >= fin.t0) {
      run.done[2] |= 2;
      this.m.legendFinalLaunch(run, fin);
      if (this.m.legend !== run) return;
    }
    // La pelota quieta sobre la T espera el contacto.
    const sh = shotAt(plan, t);
    shotBallAt(sh, t, run.pb);
    this.m.legendLocal(run, run.pb, run.pb);
    const s = this.m.ball.s;
    const fl = Math.max(1, sh.t1 - sh.t0) / 1000;
    const m = run.mirror ? -1 : 1;
    const waiting = t >= s1.t1 && t < fin.t0;
    s.vx = waiting ? 0 : (m * (sh.to.x - sh.from.x)) / fl;
    s.vy = waiting ? 0 : (m * (sh.to.y - sh.from.y)) / fl;
    s.vz = 0;
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.pb.z + (waiting ? 3 * Math.sin(t / 90) : 0);
    if (helicopter) this.m.legendHeliRing(run, t, s1.t1 + HELICOPTER.frame5Ms, fin.t0, A.ch.depth - 0.5); // el aro aparece ya en el cuadro 6
    this.m.ball.render(dt);
    this.m.fire.update(s, run.finalFired || (t >= s0.t0 && t < K.t0), true);
    this.m.renderActors();
    if (!helicopter) this.m.legendBodyGlow(run, A, t);
    this.m.legendZoneFrame(run, dt);
    this.m.energyCine.drawDark(t >= plan.endMs - 250 ? 0.12 : 0.38, dt);
    if (t >= plan.endMs) this.m.legendFinish(run);
  }
}

