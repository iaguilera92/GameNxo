/**
 * TEMA: el SALTO de las LEGENDARIAS con tornado y círculo (paso 9): desde la T, el TORNADO (hoja de 8 cuadros) que lo cubre, el CÍRCULO
 *       (amarillo en el HURACÁN; rojo con rayos en el APOCALIPSIS, sin tornado), la pose del smash hasta el golpe (tickHurricaneLift). Movido
 *       tal cual desde MatchScene.ts: lo COMPARTEN HurricaneCtl y ApocalipsisCtl (m.powerLift).
 * NO HACE: el resto de cada ULTI (HurricaneCtl / ApocalipsisCtl), el sonido del tornado (tornadoSndStart / Stop siguen en la escena: también
 *          los usan el HELICÓPTERO y el fin de la LEGENDARIA).
 * ESTADO PROPIO (private): ninguno (lo del salto vive en el LegendRun).
 * ESCRIBE COMPARTIDO: el actor que salta (pose, lift), el tornado / la esfera (fx), el estado del guion (LegendRun).
 * LEE: el LegendRun, el actor, m.cameras…
 * ETAPA del cuadro: 'legendaria' (tickLegend -> tickHurricane / tickApocalipsis -> tickHurricaneLift). CICLO: por ULTI.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (mismo guion en los dos teléfonos).
 */
import type { MatchScene } from '../../MatchScene';
import { VIEW, project } from '../../../view/projection';
import { HURRICANE } from '../../../logic/EnergyRally';
import { APOC_SPHERE_COL, TORNADO_ART, TornadoSprite, sphereBreakFx } from '../../../fx/hurricaneFx';
import { starPowerGlow } from '../../../fx/starPowerFx';
import * as defFx from '../../../fx/defensiveFx';
import { HURRICANE_TORNADO_DELAY_MS, APOC_RISE_FRAME_MS } from '../constants';
import type { LegendRun, Actor } from '../types';

export class PowerLift {
  constructor(private readonly m: MatchScene) {}
  tickHurricaneLift(run: LegendRun, A: Actor, t: number, dt: number) {
    // 4) TORNADO (hoja de 8 cuadros, como en la demostración): sale al saltar desde la T, lo cubre completo; desde el cuadro 5 es el CÍRCULO
    // AMARILLO; al terminar el tornado el círculo se desarma y se le ve con la pose del smash (hoverMs) hasta el golpe
    // (14-12-2026, usuario) APOCALIPSIS: el mismo salto SIN el tornado; el círculo, ROJO fuerte con rayos (WindSphereFx.setPalette)
    const apoc = run.power === 'apocalipsis';
    this.m.tornadoImg ??= new TornadoSprite(this.m);
    if (!run.hWarm) {
      run.hWarm = true;
      if (!apoc) this.m.tornadoImg.warm(-500, -500, 0); // se sube a la GPU ahora (no al saltar)
      this.m.windSphere.setPalette(apoc ? APOC_SPHERE_COL : undefined, apoc);
    }
    const HU = HURRICANE;
    const af = this.m.cineFocus(A);
    const feet = project(A.x, A.y);
    const j = t - run.plan.lift!.t0;
    // (09-12-2026, usuario) en la T, ya en el cuadro 2 de golpes-8 (se agacha): se queda HURRICANE.prepHoldMs viendo cómo va a saltar; ahí empieza a ponerse amarillo
    const prepAt = run.plan.lift!.t0 - HU.prepHoldMs;
    if (run.hPoseOk && !run.hStage2 && t >= prepAt && j < 0) {
      run.hStage2 = true;
      A.ch.rematePose(1);
    }
    // (14-12-2026, usuario) METEORO: la estrella roja empieza AGACHADO (cuadro 2 de golpes-8) y va tomando fuerza hasta el salto; dura hasta el golpe
    if (apoc && !run.apocStar && t >= prepAt) {
      const finT0 = run.plan.shots[run.plan.shots.length - 1].t0;
      run.apocStar = starPowerGlow(this.m, A.ch, Math.max(400, finT0 - t + 250), 'red', HU.prepHoldMs + 250);
    }
    const coverAt = HURRICANE_TORNADO_DELAY_MS + (HU.tornadoMs - HURRICANE_TORNADO_DELAY_MS) * (4 / TORNADO_ART.frames); // (08-12-2026) con el retraso del tornado
    if (j >= 0 && j < HU.tornadoMs) {
      if (!run.hTornado) {
        run.hTornado = true;
        // (18-11-2026, usuario) salta con el clip del SMASH (se congela con los pies atrás hasta el golpe) y SIN el sonido de cargando
        // (08-12-2026) la pose ya se puso al llegar a la T (hJumpPose): no se repite
        A.ch.setMoving(false, 0);
        if (run.hPoseOk) A.ch.rematePose(3); // (09-12-2026, usuario) despega con el cuadro 4 de golpes-8
        else if (!run.hJumpPose) {
          A.ch.setCharging(false);
          if (!A.ch.remateJump()) A.ch.setCharging(true);
        }
        this.m.energyCine.hideCharge();
        if (!apoc) this.m.tornadoSndStart(); // empieza el tornado (el que la lanza: tú, o el rival online en tu pantalla); termina con el golpe final
        else {
          // APOCALIPSIS: despega con el polvo del SUPER SMASH (sin tornado ni su sonido)
          defFx.superSmashTakeoff(this.m, A.x, A.y, A.ch.depth); // (en la cancha, como el salto del TORNADO)
          // (sin el círculo: brilla con la estrella roja, que ya empezó agachado; aquí solo si no hubo cuadro de agacharse)
          if (!run.apocStar) {
            const finT0 = run.plan.shots[run.plan.shots.length - 1].t0;
            run.apocStar = starPowerGlow(this.m, A.ch, Math.max(400, finT0 - t + 250), 'red', 250);
          }
        }
      }
      const top = project(A.x, A.y, HU.liftZ + 170).sy;
      // (08-12-2026, usuario) el tornado aparece un poco DESPUÉS de empezar el salto (se le ve despegar con la pose); sus cuadros se reparten en lo que queda
      const tj = Math.max(0, (j - HURRICANE_TORNADO_DELAY_MS) / (HU.tornadoMs - HURRICANE_TORNADO_DELAY_MS));
      if (j >= HURRICANE_TORNADO_DELAY_MS && !apoc) {
        if (this.m.tornadoImg.ok) this.m.tornadoImg.draw(tj * TORNADO_ART.frames, feet.sx, feet.sy, top, A.ch.depth + 0.6);
        else this.m.tornado.draw(dt, tj, feet.sx, feet.sy, top, feet.s * VIEW.CHAR_K, A.ch.depth);
      }
      // (14-12-2026, usuario) METEORO: despega con el cuadro 4 de golpes-8 y en seguida, mientras sube, el cuadro 3 hasta arriba
      if (apoc && run.hPoseOk && !run.apocRise && j >= APOC_RISE_FRAME_MS) {
        run.apocRise = true;
        A.ch.rematePose(2);
      }
      // dentro del tornado ya no se le ve; desde el cuadro 5 es la esfera (APOCALIPSIS, sin tornado: se esconde justo cuando sale el círculo)
      A.ch.setAlpha(!apoc && j >= coverAt - 120 ? 0 : 1); // (METEORO: sin círculo, siempre a la vista)
    }
    if (!(j >= 0 && j < HU.tornadoMs) && run.hTornado) {
      this.m.tornado.hide();
      this.m.tornadoImg.hide();
    }
    // cineFocus ignora la altura del salto: se sube la esfera lo mismo que se elevó el cuerpo
    const liftPx = feet.sy - project(A.x, A.y, A.lift ?? 0).sy;
    const sx = af.x;
    const sy = af.y - liftPx - (af.hh ?? 60) * 0.3;
    const sr = (af.hh ?? 60) * 1.5;
    const sphereA = apoc || j < coverAt || j >= HU.tornadoMs ? 0 : Math.min(1, (j - coverAt) / 80);
    if (j >= HU.tornadoMs && run.hTornado && !run.hBroke) {
      run.hBroke = true;
      if (!apoc) sphereBreakFx(this.m, sx, sy, sr, A.ch.depth);
      A.ch.setAlpha(1);
      run.hGlow?.hide(); // sale de la esfera con sus colores
      if (run.hPoseOk) A.ch.rematePose(2); // (09-12-2026, usuario) se le ve con el cuadro 3 de golpes-8; el golpe sigue en el 4 y el 5 (impacto)
    }
    // (18-11-2026, usuario) círculo amarillo limpio que envuelve todo el cuerpo (con la raqueta arriba): más grande y algo más arriba
    this.m.windSphere.draw(dt, sx, sy, sr, A.ch.depth, sphereA, sphereA);
  }
}

