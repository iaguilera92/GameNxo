/**
 * TEMA: APOCALIPSIS (ULTI LEGENDARIA; paso 9): su arranque (apocStart: la cinemática de fx/apocalipsisCine.ts, la víctima, la oscuridad), cada
 *       cuadro de su guion (tickApocalipsis: carrera, salto rojo por m.powerLift, aro que se cierra, golpe final, la luz que vuelve y la pelota
 *       sobre el negro por el árbitro: 'apoc' 9003 / 0) y la víctima (apocVictim / apocVictimTick). Movido tal cual desde MatchScene.ts.
 * NO HACE: ocultar la interfaz (apocHideUi sigue en la escena: también la usa el COMBO dividido), el fin de la LEGENDARIA (legendEnd suelta
 *          'apoc' y destruye la cinemática), el golpe final compartido (legendFinalLaunch), las banderas del golpe en vuelo (paso 10).
 * ESTADO PROPIO (private): ninguno; públicos (la escena los usa por reenvío): apoc (la cinemática), apocVictim.
 * ESCRIBE COMPARTIDO: los actores del guion, la pelota, la cámara, el realce de la pelota por el árbitro (m.ui 'apoc'), el estado del guion.
 * LEE: el LegendRun, m.player, m.bot, m.ball…
 * ETAPA del cuadro: 'legendaria' (tickLegend -> tickApocalipsis), 'relojes' (apocVictimTick). CICLO: por ULTI (legendEnd).
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (mismo guion con la misma semilla; la víctima también lo ve).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { ALLEY, COURT, NET_X } from '../../../config';
import { VIEW, project } from '../../../view/projection';
import { infernoImpactFx, infernoSound } from '../../../fx/InfernoFx';
import { HURRICANE, attackerLiftAt } from '../../../logic/EnergyRally';
import { ENERGY_RALLY, attackerAt, shotAt, shotBallAt } from '../../../logic/EnergyRally';
import { ApocalipsisCine } from '../../../fx/apocalipsisCine';
import { APOCALIPSIS } from '../../../logic/EnergyRally';
import { drawApocClosingRing } from '../../../fx/ImpactFx';
import { sfx } from '../../../fx/sfx';
import { spritesIn } from '../../../fx/SmashCinematic';
import { APOC_RING_MS, APOC_AMB_DOWN, APOC_JUMP_DARK, APOC_JUMP_DARK_LEAD_MS, LAT_C, clamp } from '../constants';
import type { LegendRun, Actor } from '../types';

export class ApocalipsisCtl {
  constructor(private readonly m: MatchScene) {}
  /** (13-12-2026) ULTI APOCALIPSIS: el dibujo de su guion (fx/apocalipsisCine.ts); sigue vivo tras el último golpe hasta que se va el cráter */
  apoc: ApocalipsisCine | null = null;
  /** (13-12-2026) APOCALIPSIS: la víctima que quedó con el aturdido de la cinemática (sin raqueta de mentira) hasta que llegue el golpe real */
  apocVictim: { a: Actor; until: number } | null = null;
  /** (cambio 984, usuario) sprites de la víctima en pausa mientras cae el meteorito (hasta el choque): quieta en su cuadro */
  private apocFrozen: Phaser.GameObjects.Sprite[] = [];
  /** (cambio 984) suelta la pausa de la víctima (choque, fin o corte de la ULTI) */
  apocUnfreeze() {
    for (const sp of this.apocFrozen) if (sp.active && sp.anims?.isPaused) sp.anims.resume();
    this.apocFrozen = [];
  }
  /**
   * (13-12-2026, usuario) ULTI APOCALIPSIS (logic/EnergyRally.ts planApocalipsis; dibujo: fx/apocalipsisCine.ts). Fin de la carga: el golpe al
   * cielo (el swing de la ULTI, que se queda en el cuadro 8 de ulti-1) y empieza el dibujo. La pelota real no se ve hasta que sale el globo.
   */
  apocStart(run: LegendRun) {
    const A = run.att === 'player' ? this.m.player : this.m.bot;
    const V = run.att === 'player' ? this.m.bot : this.m.player;
    this.m.fire.clear();
    this.m.shot.infernoFlight = false;
    this.m.ball.quietFx = false;
    this.m.ball.setPower(false);
    this.m.ball.setKind('normal');
    this.m.ball.setMaxCharge(false);
    this.m.netCineSeen = true;
    // el golpe al cielo: el swing de la ULTI desde su pose de espera, y se queda en el cuadro 8
    A.ch.setCharging(false);
    A.ch.facing = 1;
    if (A.ch.infernoHold()) A.ch.infernoPre();
    A.ch.swing(true, false, false, false);
    A.ch.holdFollowThrough(7);
    const rf = this.m.cineFocus(A);
    const bp = { sx: rf.racketX ?? rf.x, sy: rf.racketY ?? rf.y, s: rf.s };
    infernoImpactFx(this.m, bp.sx, bp.sy, bp.s, 'apocalipsis');
    infernoSound.impact(this.m, 'apocalipsis', 1.35); // (14-12-2026, usuario) más fuerte // (14-12-2026, usuario) el golpe al cielo con la columna: el sonido de la ULTI de FUEGO (ulti-fuego)
    this.m.apocHideUi(true); // (14-12-2026, usuario) sin controles mientras dura
    run.apocChargeStar?.(); // (14-12-2026) fuera la estrella roja de la carga: ya golpeó
    run.apocChargeStar = undefined;
    this.m.fire.setApocEnergy(false); // la bola de fuego del golpe al cielo (la de energía roja es solo del golpe final)
    this.m.ball.sprite.setVisible(false);
    this.m.ball.shadow.setVisible(false);
    // la mitad de la víctima en pantalla: el rival = de su fondo a la red; yo = de la red a mi fondo
    const mine = V === this.m.player;
    const far = project(mine ? NET_X : COURT.right, LAT_C);
    const near = project(mine ? COURT.left : NET_X, LAT_C);
    const nearX = mine ? COURT.left : NET_X;
    const nearW = Math.abs(project(nearX, COURT.bottom + ALLEY).sx - project(nearX, COURT.top - ALLEY).sx); // hasta las líneas de dobles (el cráter: la media cancha entera)
    const feet = project(V.x, V.y);
    const af = project(A.x, A.y);
    // (13-12-2026, usuario) el meteorito cae en la T de la mitad de la víctima
    const tX = mine ? NET_X - (NET_X - COURT.left) * APOCALIPSIS.tFrac : NET_X + (COURT.right - NET_X) * APOCALIPSIS.tFrac;
    const tP = project(tX, LAT_C);
    this.apoc?.destroy();
    const plan = run.plan;
    this.apoc = new ApocalipsisCine(
      this.m,
      {
        victim: V.ch,
        land: { x: tP.sx, y: tP.sy },
        attacker: A.ch,
        feet: { x: af.sx, y: af.sy },
        ball: { x: bp.sx, y: bp.sy },
        attW: 62 * af.s * VIEW.CHAR_K,
        half: { top: far.sy, bottom: near.sy, bottomW: nearW, cx: near.sx },
        persp: feet.s,
        impactMs: plan.apoc!.impactMs,
        peakMs: plan.apoc!.peakMs,
        // (cambio 984, usuario: "en el partido tiembla demasiado") el temblor en px, como en EN ACCIÓN: la intensidad de Phaser es px / tamaño
        // de la cámara (× zoom), cada empujón reinicia el anterior
        shake: (ms, px) => {
          const cam = this.m.cameras.main;
          const z = Math.max(0.05, cam.zoom);
          cam.shake(ms, new Phaser.Math.Vector2(px / Math.max(1, cam.width * z), px / Math.max(1, cam.height * z)), true);
        },
      },
      {
        // el meteorito: la víctima queda como con toda ULTI, aturdida y sin raqueta (solo el dibujo: el golpe real es el último)
        impact: () => {
          if (this.m.legend !== run) return;
          run.apocHit = true;
          sfx(this.m, 'explosion-meteoro', 1); // (14-12-2026, usuario) el meteorito choca: su explosión (antes ulti-fuego + impacto-ulti-fuego; ulti-fuego suena ahora en el golpe al cielo)
          const stunMs = plan.endMs - plan.apoc!.impactMs + 1200;
          this.m.tweens.killTweensOf(V);
          this.apocUnfreeze(); // (cambio 984) vuelve a animarse con el aturdido
          V.ch.impactStun('inferno', stunMs, true);
        },
        peak: () => {},
      },
    );
  }
  /**
   * (13-12-2026, usuario) Cada fotograma del APOCALIPSIS (partido congelado): el dibujo (golpe al cielo, columna, negro, cielo, rayos, meteorito,
   * explosión y cráter) y, en el máximo de la explosión, el GLOBO que sale del cráter hacia el que la lanza; éste corre a ponerse debajo y lo
   * devuelve con su smash (smash-power, ~0,2 s de cámara lenta antes del contacto) = el golpe REAL de la ULTI (legendFinalSwing) y la
   * devolución de toda ULTI (legendRelease). Los tres casos: usuario (att = player), rival online (att = bot, espejado; aquí soy la víctima) y el
   * bot no la usa.
   */
  tickApocalipsis(run: LegendRun, dtMs: number) {
    const plan = run.plan;
    const AP = APOCALIPSIS;
    const A = run.att === 'player' ? this.m.player : this.m.bot;
    const V = run.att === 'player' ? this.m.bot : this.m.player;
    const [lob, fin] = plan.shots;
    // cámara lenta justo antes del contacto (el reloj del guion avanza menos)
    if (run.t > fin.t0 - AP.slowMs && run.t - dtMs < fin.t0) run.t -= dtMs * (1 - AP.slowK);
    const t = run.t;
    const dt = dtMs / 1000;
    // (13-12-2026, usuario) al ponerse oscuro la cámara se ALEJA (como en el globo máximo), con transición; vuelve con la luz
    // (14-12-2026) ANTES de la cinemática: el cielo se pega al borde de arriba de la cámara de ESTE cuadro (antes iba un cuadro atrasado)
    {
      const cam = this.m.cameras.main;
      const f = (run.camFrom ??= { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY });
      const kin = clamp((t - AP.camAt) / AP.camMs, 0, 1);
      const kout = clamp((t - plan.apoc!.peakMs) / AP.camMs, 0, 1);
      const u = Math.min(kin, 1 - kout);
      const e = u * u * (3 - 2 * u);
      const fr = this.m.ambienteFrame;
      if (fr) {
        // (14-12-2026, usuario: "el ambiente queda muy abajo: que se vea toda su imagen, en medio, y el alejamiento también en medio") se aleja
        // hasta que entra la imagen ENTERA del ambiente y se centra en ella
        const toZoom = Math.min(f.zoom, cam.width / fr.w, cam.height / fr.h);
        const c0x = f.x + cam.width / 2;
        const c0y = f.y + cam.height / 2;
        cam.setZoom(f.zoom + (toZoom - f.zoom) * e);
        // (14-12-2026, usuario: "bajemos el ambiente un 10 %") el centro sube un 10 % de lo que se ve: la imagen queda más abajo
        const ty = fr.cy - APOC_AMB_DOWN * (cam.height / toZoom);
        cam.centerOn(c0x + (fr.cx - c0x) * e, c0y + (ty - c0y) * e);
      } else {
        // sin imagen de ambiente: como antes (se aleja y sube)
        cam.setZoom(f.zoom * (1 - AP.camOut * e));
        cam.setScroll(f.x, f.y - AP.camUp * e);
      }
    }
    this.apoc?.update(t, dtMs);
    // (cambio 984, usuario: "mientras cae el meteorito el sprite del rival sigue animándose") hasta el choque la víctima queda en su cuadro
    if (!run.apocHit) {
      for (const sp of spritesIn(V.ch)) {
        if (!sp.anims?.isPlaying) continue;
        sp.anims.pause();
        this.apocFrozen.push(sp);
      }
    }
    // posiciones: el rival quieto en su sitio; el que la lanza corre a la T y salta (como el HURACÁN)
    this.m.legendLocal(run, attackerAt(plan, t, run.pa), run.pa);
    A.x = run.pa.x;
    A.y = run.pa.y;
    A.lift = attackerLiftAt(plan, t);
    this.m.legendLocal(run, plan.vic, run.pv);
    V.x = run.pv.x;
    V.y = run.pv.y;
    // el globo sale del humo del cráter: se ve la pelota, con su estela de fuego roja
    if (!run.apocPeak && t >= lob.t0) {
      run.apocPeak = true;
      this.m.ball.sprite.setVisible(true);
      this.m.ball.shadow.setVisible(true);
      this.m.ball.setKind('lob');
      this.m.shot.infernoEl = 'apocalipsis';
      this.m.fire.setElement('apocalipsis');
      // (14-12-2026, usuario) el globo es una pelota NORMAL (la energía roja sale recién con el smash final)
    }
    const M = plan.move;
    if (M && !run.apocMove && t >= M.t0) {
      run.apocMove = 1;
      A.ch.releaseFollowThrough(); // deja la pose fija (cuadro 8 de ulti-1)
      A.ch.setMoving(true, run.mirror ? -1 : 1, 1);
    }
    if (M && run.apocMove === 1 && t >= M.t1) {
      run.apocMove = 2;
      A.ch.setMoving(false, 0);
      // (14-12-2026, usuario) como el HURACÁN: llega a la T de pie (golpes-8 cuadro 1); el cuadro 2, el salto y el círculo los pone tickHurricaneLift
      A.ch.setCharging(false);
      run.hPoseOk = A.ch.rematePose(0);
      if (!run.hPoseOk) {
        if (!A.ch.remateJump()) A.ch.setCharging(true);
        run.hJumpPose = true;
      }
    }
    // (14-12-2026, usuario) el salto en la T con el círculo ROJO con rayos (sin el sprite del tornado)
    if (M && run.apocMove === 2) this.m.powerLift.tickHurricaneLift(run, A, t, dt);
    // ÚLTIMO GOLPE: el smash del HURACÁN (smash-power, por arriba: la pelota llega en globo y alta)
    if (!(run.done[1] & 1) && t >= fin.t0 - ENERGY_RALLY.swingLeadMs) {
      run.done[1] |= 1;
      A.ch.setCharging(false);
      A.ch.setMoving(false, 0);
      this.m.ball.setKind('lob');
      this.m.legendFinalSwing(run, fin);
      if (this.m.legend !== run) return;
    }
    if (!(run.done[1] & 2) && t >= fin.t0) {
      run.done[1] |= 2;
      this.m.cameras.main.shake(180, 0.012);
      // (14-12-2026, usuario) el golpe final vuela como BOLA DE ENERGÍA ROJA (sin la bola de fuego)
      this.m.fire.setApocEnergy(true);
      run.apocRingG?.destroy(); // (14-12-2026, usuario) el aro se va al golpear
      run.apocRingG = undefined;
      // (14-12-2026, usuario: "al hacer el super smash debe ir desapareciendo la cancha destruida") el cráter se apaga desde el smash
      // (antes, recién al soltar la cinemática). Ya hay luz (peakMs + lightMs < fin.t0)
      this.apoc?.releaseCrater();
      this.m.legendFinalLaunch(run, fin);
      if (this.m.legend !== run) return;
    }
    // la pelota (oculta hasta el globo)
    const sh = shotAt(plan, t);
    shotBallAt(sh, t, run.pb);
    this.m.legendLocal(run, run.pb, run.pb);
    const s = this.m.ball.s;
    const fl = Math.max(1, sh.t1 - sh.t0) / 1000;
    const m = run.mirror ? -1 : 1;
    s.vx = (m * (sh.to.x - sh.from.x)) / fl;
    s.vy = (m * (sh.to.y - sh.from.y)) / fl;
    s.vz = 0;
    s.x = run.pb.x;
    s.y = run.pb.y;
    s.z = run.pb.z;
    this.m.ui.set('apoc', { ballBoost: this.apoc?.lit && (run.done[1] & 2) === 0 ? 9003 : 0 }); // (14-12-2026, usuario) con la bola de energía del golpe final, sin realce: la energía va bajo el personaje y tapa la pelota // (paso 7) sobre el negro mientras vuelve la luz
    this.m.ball.render(dt);
    // (14-12-2026, usuario) antes del golpe final, el ARO rojo que se cierra sobre la pelota (llega justo al golpear)
    {
      // (14-12-2026, usuario) sale cuando ya está ARRIBA esperando el smash (al terminar de subir) y se cierra hasta el golpe
      // (después) con la pelota ya QUIETA arriba (cuando termina el globo, lob.t1)
      const ringFrom = Math.max(lob.t1, plan.lift ? plan.lift.t0 + HURRICANE.riseMs : fin.t0 - APOC_RING_MS);
      const u = (t - ringFrom) / Math.max(1, fin.t0 - ringFrom);
      if (u > 0 && u < 1) {
        const bp2 = project(s.x, s.y, s.z);
        run.apocRingG ??= this.m.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(5000);
        drawApocClosingRing(run.apocRingG, bp2.sx, bp2.sy, Math.max(0.6, bp2.s), u);
      } else if (run.apocRingG) {
        run.apocRingG.destroy();
        run.apocRingG = undefined;
      }
    }
    this.m.fire.update(s, (run.done[1] & 2) !== 0, this.m.ball.sprite.visible); // (14-12-2026) el globo, pelota normal; desde el smash, la bola de energía roja
    this.m.renderActors();
    // la víctima y el que la lanza, iluminados sobre el negro; el brillo de fuego del golpe al cielo
    if (this.apoc?.lit) {
      V.ch.setDepth(9002);
      A.ch.setDepth(9002.5);
    }
    this.apoc?.drawBurn();
    // (14-12-2026) sin el tinte rojo del cuerpo (el del HURACÁN es amarillo): ahora brilla la estrella roja desde que se agacha
    // (14-12-2026, usuario) al saltar la pantalla se oscurece (como el HURACÁN) hasta el remate; después queda una penumbra que se va al soltar
    // (14-12-2026, usuario: "cuando se mueva a la T que se empiece a oscurecer") desde que empieza a correr (plan.move.t0)
    const LJ = plan.lift;
    if (LJ && t >= (plan.move?.t0 ?? LJ.t0 - APOC_JUMP_DARK_LEAD_MS)) {
      run.apocDark = true;
      this.m.energyCine.drawDark(t < fin.t0 + 120 ? APOC_JUMP_DARK : 0.12, dt);
    }
    this.m.legendZoneFrame(run, dt);
    if (t >= plan.endMs) this.m.legendFinish(run);
  }
  // ================================================================ RAQUETA PERDIDA (ULTI recibida)
  /**
   * La ULTI recibida hace volar la raqueta: cae a la izquierda o a la derecha de quien la recibe (dentro de su campo) y
   * queda en el suelo, marcada con un aro. Sin ella no se devuelve ninguna pelota ni se usan habilidades; se recupera
   * pasando por encima (RACKET_LOSS.pickR) y vuelve sola al empezar el punto siguiente. `at` = dónde cae (red: lo
   * decide el teléfono del que la pierde).
   */
  /**
   * (13-12-2026) APOCALIPSIS: tras el último golpe la víctima sigue con el aturdido del meteorito (sin raqueta de dibujo) hasta que le llega el
   * golpe real (loseRacket pone la de verdad). Si no la alcanza, se levanta al pasar el tiempo.
   */
  apocVictimTick() {
    const v = this.apocVictim;
    if (!v) return;
    if (v.a.racket || this.m.phase !== 'rally') {
      this.apocVictim = null;
      if (this.m.phase !== 'rally') v.a.ch.resetPose();
      return;
    }
    if (this.m.time.now < v.until) return;
    this.apocVictim = null;
    v.a.ch.resetPose();
  }
}

