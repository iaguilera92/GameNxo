/**
 * TEMA: SMASH GUIADO que comparten SOLO los niveles 5 y 6 del tutorial: el SMASH del círculo con su reloj y su remate (g5SmashFlow),
 *       si está en curso (g5Sm: nivel 5 o el SMASH del nivel 6, g6Smash) y su estado (g5St, g5Hold, g5Vel, g5Pin, g5RemAt, g5RemBall).
 *       Movido tal cual desde MatchScene.ts en el paso 6 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1). Nombres de antes.
 * NO HACE: el resto de cada nivel (levels/L5.ts, levels/L6.ts) ni el remate del partido (MatchScene: tickRemate / canStartRemate).
 * ESTADO PROPIO (private): ninguno; todo público porque lo leen L5, L6 y, por reenvío, el remate del partido (tickRemate, canStartRemate,
 *      stageLob, stagePlayer, stageBall, toggleCharge, syncAbilityLock, activateSmash, guideServeBounce, tickGuide, tickGuideDim).
 * ESCRIBE COMPARTIDO: la pelota, el bot y el remate de la escena por sus métodos, como antes.
 * LEE: m.tutDirector.l5.g5Point(), m.tutDirector.l5.g5Freeze(), m.tutDirector.l5.g5Clock / m.tutDirector.l5.g5At (nivel 5, por reenvío), m.ball, m.bot, m.player, m.phase, m.lastHitter, m.remateCine…
 * ETAPA del cuadro: 'tutorial' (la llaman tickG5 / tickG6). CICLO: lo reinician g5Reset / g6Reset.
 * CASOS: usuario ✔ · rival bot ✔ (el guion lo mueve) · rival online — (no hay tutorial en red).
 * Lo tiene TutorialDirector en `smash`; L5 y L6 lo reciben en su constructor (`sf`).
 */
import type { MatchScene } from '../../../MatchScene';
import type { GuideShared } from './GuideShared';
import { NET_X, GRAVITY } from '../../../../config';
import { type BallState } from '../../../../objects/Ball';
import { LOB_SMASH, REMATE } from '../../../../logic/LobSmash';
import { spritesIn } from '../../../../fx/SmashCinematic';
import { stopMotion } from '../../../../logic/PlayerMotion';
import { clamp, G5_TEXT, G5_CIRCLE_MS, G5_RING_FROM } from '../../constants';

export class SmashFlow {
  constructor(private readonly m: MatchScene, private readonly gs: GuideShared) {}

  // ---------------------------------------------------------------- NIVEL 5 GUIADO (26-11-2026, usuario)
  /**
   * P1 = DROP SHOT 0: sacas; el rival devuelve al medio; la pelota se para junto a ti: CARGA al máximo y JOYSTICK ABAJO (no la alcanza).
   * P2 = SMASH con el CÍRCULO: sacas; el rival no llega bien, se estira y te tira un globo: aparece el círculo; 2 s de pausa con reloj
   * (CAMINA AL CÍRCULO); vas a él y rematas (TOCA PARA REMATAR): misión SMASH CARGADO.
   */
  g5St: 'serve' | 'ret' | 'fly' | 'fed' | 'approach' | 'run' | 'charge' | 'drop' | 'circle' | 'go' | 'spwait' | 'spcine' | 'spfly' | 'botsp' | 'botlob' | 'done' = 'serve';

  g5Hold: { x: number; y: number; z: number } | null = null;

  g5Vel: { vx: number; vy: number; vz: number } | null = null;

  g5Pin: { x: number; y: number } | null = null;

  /** (26-11-2026) pausa del REMATE con el aro cerrado: cuándo empezó (performance.now; 0 = no) y la pelota quieta */
  g5RemAt = 0;

  g5RemBall: BallState | null = null;

  /**
   * (26-11-2026, usuario) el SMASH guiado con el CÍRCULO: el globo del rival pasa la red y se para (reloj), CORRE AL CÍRCULO, saltas y, con el aro
   * cerrándose despacio, `ringText` (pausa) y tocas = SUPER SMASH. Nivel 5 (P2 y P3) y (27-11-2026) nivel 6, P2 (tras la ULTI).
   */
  g5SmashFlow(pt: number, ringText: string): string {
    const s = this.m.ball.s;
    const pl = this.m.player;
    const now = this.m.time.now;
    // (26-11-2026, usuario) se pausa cuando el globo YA PASÓ LA RED (en el aire, en tu lado de la cancha), con el círculo a la vista
    if (this.g5St === 'fed' && this.m.lastHitter === 'bot' && this.m.lob.state.active && this.m.lob.state.receiver === 'player' && this.m.ball.s.x < NET_X - 40) {
      // salió el círculo: pausa de 2 s con el reloj
      this.g5St = 'circle';
      this.g5Hold = { x: s.x, y: s.y, z: s.z };
      this.g5Vel = { vx: s.vx, vy: s.vy, vz: s.vz };
      this.g5Pin = { x: pl.x, y: pl.y };
      // (02-12-2026, usuario) el personaje queda PARADO (sin carrera ni impulso) antes de CORRE AL CÍRCULO: se enseña que, al llegar al
      // círculo y quedarse quieto, salta solo
      stopMotion(this.m.motion);
      pl.ch.setMoving(false, 0);
      this.m.tutDirector.l5.g5At = now;
      this.m.tutDirector.l5.g5Clock?.destroy();
      this.m.tutDirector.l5.g5Clock = this.m.guideClock(G5_CIRCLE_MS, this.m.scale.height * 0.32 + 110); // (27-11-2026, usuario) bajo CORRE AL CÍRCULO (el reloj se queda ahí)
    }
    if (this.g5St === 'circle') {
      // 2 s con el reloj (tú quieto); luego CORRES al círculo con la pelota y el rival aún en pausa
      this.m.tutDirector.l5.g5Freeze();
      pl.ch.freezePose(); // (26-11-2026, usuario) tu sprite también quieto
      if (now - this.m.tutDirector.l5.g5At >= G5_CIRCLE_MS) {
        this.g5Pin = null;
        this.m.tutDirector.l5.g5Clock?.destroy();
        this.m.tutDirector.l5.g5Clock = undefined;
        for (const sp of spritesIn(pl.ch)) if (sp.anims?.isPaused) sp.anims.resume();
        this.g5St = 'run';
      }
      this.m.lobMarker.setOnTop(true); // el círculo, sobre el oscuro
      return G5_TEXT.circle;
    }
    if (this.g5St === 'run') {
      this.m.tutDirector.l5.g5Freeze();
      this.m.lobMarker.setOnTop(true);
      // (26-11-2026, usuario) al llegar al círculo sigue el globo: saltas con el REMATE y, antes del golpe, la pausa del aro
      if (this.m.lob.contains(pl.x, pl.y)) {
        Object.assign(s, this.g5Hold, this.g5Vel);
        this.g5Hold = null;
        this.gs.g4Unfreeze();
        this.g5St = 'go';
      } else return G5_TEXT.circle;
    }
    this.m.lobMarker.setOnTop(this.g5St === 'go' && !this.m.remateCine);
    if (this.g5St === 'go') {
      if (this.g5RemAt && this.g5RemBall && this.m.remateCine) {
        // (26-11-2026, usuario) en la pausa del aro la pelota SIGUE la trayectoria del globo, despacio (al ritmo del aro), hasta llegarte
        // (el círculo marca dónde cae: así termina sobre tu raqueta). Antes se deslizaba en línea recta hacia ti
        const b = this.g5RemBall;
        const rc = this.m.remateCine;
        const tau = clamp(rc.t / rc.T, G5_RING_FROM, REMATE.contactAt) * rc.T - rc.T * G5_RING_FROM;
        const gv = b.g ?? GRAVITY;
        s.x = b.x + b.vx * tau;
        s.y = b.y + b.vy * tau + 0.5 * (b.ay ?? 0) * tau * tau;
        s.z = Math.max(REMATE.contactZ * 0.8, b.z + b.vz * tau - 0.5 * gv * tau * tau);
        s.vx = s.vy = s.vz = 0;
        return ringText; // (26-11-2026, usuario) solo este texto (sin TOCA EL LADO DERECHO)
      }
      if (this.m.lastHitter === 'player') {
        this.m.lobMarker.setOnTop(false);
        this.g5St = 'done';
        if (pt === 1) this.m.tutMission('t05Smash');
        return '';
      }
      // (02-12-2026, usuario) ya estabas EN el círculo cuando salió CORRE AL CÍRCULO: el salto sigue igual (se detecta que estás dentro) en
      // cuanto el globo baja a la altura del salto
      if (!this.m.remateCine && this.m.lastHitter === 'bot' && this.m.lob.contains(pl.x, pl.y, LOB_SMASH.jumpRadiusK) && s.vz < 0 && s.z <= REMATE.startZ && s.z > REMATE.contactZ * 0.8) this.m.startRemate();
      return this.m.remateCine ? G5_TEXT.tap : G5_TEXT.circle;
    }
    return '';
  }

  /** (27-11-2026) P2: tras la pausa del rival aturdido, el SMASH del círculo (usa los estados del nivel 5: g5SmashFlow) */
  g6Smash = false;

  /** ¿SMASH guiado con el círculo (nivel 5 o nivel 6, P2)? */
  g5Sm() {
    return this.m.tutDirector.l5.g5Point() !== null || this.g6Smash;
  }

}
