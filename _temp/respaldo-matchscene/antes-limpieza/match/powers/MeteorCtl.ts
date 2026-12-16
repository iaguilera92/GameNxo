/**
 * TEMA: METEORO (DEFENSIVO LEGENDARIO, id 'slowmo'; paso 9, docs/ANALISIS-PARTIR-MATCHSCENE.md D.1): la preparación con la pantalla negra
 *       (pausa breve: tú y la pelota a la vista, la cámara sobre ti), el salto muy alto, la caída en picada con fuego y su devolución asegurada
 *       (startMeteor), y el golpe en el suelo (meteorLandFx, también el del rival online y el del 2v2). Movido tal cual desde MatchScene.ts.
 * NO HACE: la pantalla negra (defDim: la comparte con el SAMURAI), el DASH que lo devuelve (dashHit / updateDashHit siguen en la escena).
 * ESTADO PROPIO (private): ninguno (lo del salto vive en los cierres de startMeteor).
 * ESCRIBE COMPARTIDO: el jugador (pose, lift, posición), m.dashHit, la cámara (zoom / scroll de la preparación), la opacidad del compañero (2v2);
 *      el realce por el árbitro (m.ui 'meteor'); la red ('defensive').
 * LEE: m.player, m.ball, m.everyone(), m.ally, m.cine…
 * ETAPA del cuadro: ninguna propia (la caída la llevan sus tweens y updateDashHit). CICLO: por uso.
 * CASOS: usuario ✔ (es su DEFENSIVO) · rival bot — (no lo usa) · rival online ✔ (su caída: net2Defensive / netEndBotFly llaman a meteorLandFx).
 *        (14-12-2026, usuario) su DEVOLUCIÓN cae casi en el medio del cuadro de saque del rival (aimReturn; la MISMA de EN ACCIÓN: fx/meteorFx.impactReturnTarget).
 */
import type { MatchScene } from '../../MatchScene';
import { METEOR, METEOR_PREP, METEOR_PREP_S, applySuperJump, impactReturnTarget, meteorLand, meteorPose, meteorTakeoff, meteorTrail } from '../../../fx/meteorFx';
import { aimShot, type BallState } from '../../../objects/Ball';
import { SHOT_SPEED } from '../../../config';
import { LAT_C } from '../constants';
import { HALF_W } from '../lane';
import { project } from '../../../view/projection';
import { SMASH_CINE, spritesIn } from '../../../fx/SmashCinematic';
import { stopMotion } from '../../../logic/PlayerMotion';
import * as defFx from '../../../fx/defensiveFx';
import { P_X, clamp } from '../constants';
import type { Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class MeteorCtl {
  constructor(private readonly m: MatchScene) {}
  /**
   * (14-12-2026, usuario) la devolución del IMPACTO (antes se iba al fondo): bota casi en el MEDIO del cuadro de saque del rival, del lado contrario
   * a donde está él. El tiro queda en la pelota `s` ya golpeada (playerHit); el rival online lo recibe con ese mismo tiro.
   */
  aimReturn(s: BallState) {
    const t = impactReturnTarget(this.m.bot.y > LAT_C ? -1 : 1, LAT_C, HALF_W);
    aimShot(s, t.x, t.y, SHOT_SPEED * 0.85, 18);
  }
  /**
   * (09-12-2026, usuario) METEORO (DEFENSIVO LEGENDARIO, id 'slowmo'): salta MUY alto hasta quedar sobre la pelota y cae en picada envuelto en fuego
   * (fx/meteorFx.ts); la caída sacude la cancha. Devolución asegurada como el SUPERSALTO (dashHit). El rival online ve lo mismo (aviso 'defensive'
   * kind 'meteor' → netRemoteDefensive / net2Defensive). El bot no lo usa (legendario).
   */
  startMeteor(): boolean {
    const pl = this.m.player;
    if (this.m.cine.active) return false;
    // (10-12-2026, usuario) la preparación congela el partido (cinemática): la pelota se queda QUIETA y el reloj del DEFENSIVO no corre. El vuelo se planea
    // desde que despega (sin sumar la preparación): antes llegaba ~0,4 s antes y esperaba a la pelota
    const plan = this.m.dashPlan(METEOR.airMin + 0.06);
    if (!plan) return false;
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.06, METEOR.airMin, METEOR.airMax);
    this.m.stopCharge();
    stopMotion(this.m.motion);
    const from = { x: pl.x, y: pl.y };
    pl.vanished = true; // preparándose y en el aire: sin moverse ni golpe normal
    pl.ch.setMoving(false, 0);
    this.m.shot.dashHit = { t: plan.t, elapsed: 0, x: tx, y: ty, smashHit: true };
    const h0 = this.m.headPos(pl);
    this.m.popText(h0.x, h0.y - 10, 'DEFENSIVO', '#ff9a4a', 26);
    navigator.vibrate?.(25);
    const launch = () => {
      meteorTakeoff(this.m, pl.x, pl.y);
      defFx.superSmashTakeoff(this.m, pl.x, pl.y, pl.ch.depth); // (10-12-2026, usuario) el polvo (y el sonido) del salto del SUPER SMASH al despegar
      const st = { k: 0 };
      const jump = { f: 3 };
      this.m.tweens.add({
        targets: st,
        k: 1,
        duration: dur * 1000,
        ease: 'Linear',
        onUpdate: () => {
          if (!pl.vanished) return void pl.ch.releaseRemate(); // el punto terminó o se canceló
          const po = meteorPose(from, { x: tx, y: ty }, st.k);
          pl.x = po.x;
          pl.y = po.y;
          pl.lift = po.lift;
          applySuperJump(pl.ch, st.k, jump);
          meteorTrail(this.m, po.x, po.y, po.lift, pl.ch.depth, po.falling);
        },
        onComplete: () => {
          pl.lift = 0;
          if (!pl.vanished) return void pl.ch.releaseRemate();
          pl.x = tx;
          pl.y = ty;
          pl.vanished = false;
          this.meteorLandFx(tx, ty, true, pl);
        },
      });
    };
    // Pausa cinematográfica breve para leer la preparación: solo el jugador y la pelota quedan iluminados.
    const prepMs = METEOR_PREP_S * 1000;
    const cam = this.m.cameras.main;
    const cam0 = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY };
    const focusActors = this.m.everyone();
    // (10-12-2026, usuario: "solo se ve personaje, rival, pelota y los efectos") el RIVAL queda a la vista (antes se apagaba al 18 %); solo se apaga tu compañero (2v2)
    const alpha0 = focusActors.filter((a) => a !== pl && a === this.m.ally).map((a) => [a, a.ch.alpha] as const);
    const restorePrep = () => {
      for (const [a, alpha] of alpha0) if (a.ch.active) a.ch.setAlpha(alpha);
      this.m.ui.release('meteor'); // (paso 7)
      cam.setZoom(cam0.zoom).setScroll(cam0.x, cam0.y);
      this.m.defDimCtl.defDim(false);
    };
    this.m.defDimCtl.defDim(true); // (10-12-2026, usuario) pantalla NEGRA en la preparación: solo tú, el rival, la pelota y los efectos
    for (const [a] of alpha0) a.ch.setAlpha(0.18);
    this.m.ui.set('meteor', { playerBoost: 6000, ballBoost: 6000 }); // (paso 7)
    pl.ch.rematePose(0);
    const prepProfile = {
      ...SMASH_CINE,
      durationMs: prepMs,
      hitAtMs: prepMs,
      activateMs: 80,
      focusMs: prepMs * 0.55,
      peakMs: prepMs,
      raysUntilMs: 0,
      releaseFromMs: prepMs,
      flashAtMs: prepMs,
      flashMs: 0,
      darken: 0.9, // (10-12-2026, usuario) pantalla NEGRA (antes 0,62): solo se ven los personajes, la pelota y los efectos
      rays: 0,
      particles: 0,
      glow: 0,
    };
    const frozenSprites = focusActors.flatMap((a) => spritesIn(a.ch));
    this.m.cine.start({
      profile: prepProfile,
      focus: () => this.m.cineFocus(pl),
      freeze: frozenSprites,
      executor: spritesIn(pl.ch),
      leadMs: 0,
      onFrame: (e) => {
        const k = clamp(e / prepMs, 0, 1);
        if (e >= METEOR_PREP.f1 * 1000) pl.ch.rematePose(1);
        const smooth = k * k * (3 - 2 * k);
        const zoom = 1 + 0.12 * smooth;
        const pp = project(pl.x, pl.y);
        cam.setZoom(cam0.zoom * zoom)
          .setScroll(
            cam0.x + (pp.sx - this.m.scale.width / 2) * (1 - 1 / zoom) / cam0.zoom,
            cam0.y + (pp.sy - this.m.scale.height / 2) * (1 - 1 / zoom) / cam0.zoom,
          );
      },
      onHit: () => {
        restorePrep();
        pl.ch.rematePose(3);
        launch();
      },
      onCancel: () => {
        restorePrep();
        pl.vanished = false;
        this.m.shot.dashHit = null;
        pl.ch.releaseRemate();
      },
    });
    // (10-12-2026, usuario) el rival ve también la preparación (cuadros 1 y 2 de golpes-8): el aviso sale al empezarla, `prep` ms antes del despegue
    this.m.net?.sendAction('defensive', { kind: 'meteor', x: from.x, y: from.y, tx, ty, ms: dur * 1000, prep: Math.round(prepMs) });
    // (10-12-2026) 1v1 online: el rival también deja QUIETA su pelota mientras te preparas (aquí la congela la cinemática; allá, 'ball-hold')
    if (!this.m.net2) this.m.net?.sendAction('ball-hold', { ms: Math.round(prepMs) });
    return true;
  }
  /** METEORO (caída): explosión de fuego, grietas, agachado, temblor fuerte y vibración. Usuario y rival online. */
  meteorLandFx(x: number, y: number, mine: boolean, a?: Actor) {
    meteorLand(this.m, x, y);
    if (a) this.m.landSquash(a);
    this.m.cameras.main.shake(180, mine ? 0.007 : 0.005);
    if (mine) navigator.vibrate?.([40, 20, 80]);
  }
}

