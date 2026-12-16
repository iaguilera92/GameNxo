/**
 * TEMA: el punto: empezar (startPoint, que reinicia cada tema en orden fijo: resetPointCombo / Smash / Rally / Net…), botes y
 *       paredes (handleBounce, checkBackWall, backWallOn, checkDropZeroBack, outMark), quién gana el punto (pointTo), el fin del
 *       partido (endMatch, stepFinaleBall, hideMatchUi), las reacciones del bot al punto (botEmoteOnPoint) y los ganchos del tutorial
 *       al punto (tutorialGuardPoint, tutorialBotSurprisedBySmash…). Movido tal cual desde MatchScene.ts (paso 14).
 * NO HACE: el saque (ServeFlowCtl.ts), los golpes (HitsCtl.ts), el marcador visual (ui/ScoreBoard), el resultado del partido (MatchEndScene).
 * ESTADO PROPIO (private): ninguno propio (el punto usa m.score, m.state y los reinicios de cada tema).
 * ESCRIBE COMPARTIDO: m.state (fase, botes, faltas), m.score, m.shot, el reinicio de varios temas en startPoint (orden fijo: no cambiarlo), la red (punto).
 * LEE: m.ball, m.player, m.bot, m.net, m.tut.
 * ETAPA del cuadro: 'pelota' (handleBounce, checkBackWall); startPoint / pointTo por eventos. CICLO: es el que reinicia el punto.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (en red, el punto lo decide quien corresponde: netApplyPoint).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, GAMES_TO_WIN, GOLDEN_POINT, NET_X, SERVE } from '../../../config';
import { isInCourt, stepBall } from '../../../objects/Ball';
import { type ServeKind } from '../../../logic/ServeController';
import { getProfile } from '../../../logic/Profile';
import { hasEmoteArt } from '../../../ui/Emotes';
import { COMMON_EMOTE_VARIANTS, type EmoteKind, hasEmoteVariant } from '../../../domain/emotes';
import { getPlayer } from '../../../domain/playerStore';
import { C } from '../../../ui/theme';
import { VIEW, project } from '../../../view/projection';
import { playResultMusic } from '../../../fx/matchMusic';
import { dropZeroBounceFx } from '../../../fx/smashElementFx';
import { type FxElement } from '../../../fx/InfernoFx';
import { infernoGroundFx } from '../../../fx/ImpactFx';
import { playMatchEnd } from '../../../fx/matchEnd';
import { missionDef, missionPoint, missionReward } from '../../../domain/matchMissions';
import { TUTORIAL_BET, botForcedOutChance } from '../../../domain/tutorialMatch';
import { hasPaidTutorialBet } from '../../../logic/tutorialBet';
import { showMissionAlert } from '../../../fx/missionAlert';
import { POINT_SPLASH_MS, isMatchPoint, showPointSplash } from '../../../fx/pointSplash';
import { playMatchFinale } from '../../../fx/matchFinale';
import { stopMotion } from '../../../logic/PlayerMotion';
import { sfx } from '../../../fx/sfx';
import { WALL, wallHit, wallOutcome } from '../../../logic/BackWall';
import { LAT_C, rand, clamp } from '../constants';
import { type Who, type Actor } from '../types';
import { endPowerFx } from '../powers/endPowerFx';

export class PointsCtl {
  constructor(private readonly m: MatchScene) {}
  startPoint(secondServe = false) {
    this.m.dropZeroCameBack = false; // (02-12-2026) punto nuevo: nada pendiente del DROP SHOT 0 anterior
    if (this.m.phase === 'over') return;
    this.hudSafety(); // (cambio 959) punto nuevo: el marcador SIEMPRE a la vista
    this.m.updateHud(); // (20-11-2026) respaldo: el marcador de arriba se actualiza con el splash; aquí queda seguro al día
    // en red, un saque / lanzamiento del rival puede adelantar el punto: la llamada retrasada ya no hace nada
    if (this.m.net && this.m.phase !== 'pointover' && this.m.phase !== 'intro') return;
    this.m.resetRallyClock();
    // (12-12-2026, usuario) punto nuevo: ningún brillo de ESTRELLA del punto anterior sigue en la cancha (al completar la barra o al activar el COMBO)
    this.resetPointCombo();
    // (27-11-2026, usuario) ESPECIAL pulsado tras sacar (falta, o con el punto ya decidido) que no salió: se desarma al volver a sacar
    // (también su sonido de carga, que seguía sonando)
    this.resetPointSmash();
    this.m.tutDirector.resetPoint(secondServe); // (paso 6, B4) siempre, como antes
    this.m.resistShieldClear(); // (02-12-2026) el escudo no pasa al punto siguiente
    this.m.tutDirector.resetPointRest();
    // (25-11-2026, usuario) puntos guiados: nivel 1 = saca el bot el 1.º y tú los otros 2; nivel 2 = sacas tú los 2. Después, el turno normal
    // por los puntos que cuentan (empiezas tú: 1 tú, 2 el bot, 2 tú)
    // (25-11-2026, usuario) nivel 3: sacas tú en P1 (cortita) y P2 (remate); en P3 saca el rival (lo respondes y luego su ESPECIAL)
    this.m.score.fixedServer = this.m.guide === 'first' && this.m.score.played < 3 ? (this.m.score.played === 0 ? 1 : 0) : this.m.guide === 'spin' && this.m.score.played < 3 ? 0 : this.m.guide === 'l3' && this.m.score.played < 4 ? (this.m.score.played === 2 ? 1 : 0) : this.m.guide === 'l4' && this.m.score.played < 3 ? (this.m.score.played === 0 ? 0 : 1) : this.m.guide === 'l5' && this.m.score.played < 4 ? (this.m.score.played < 2 ? 0 : 1) : this.m.guide === 'l6' && this.m.score.played < 3 ? (this.m.score.played < 2 ? 0 : 1) : this.m.guide === 'l7' && this.m.score.played < 3 ? 0 : this.m.guide === 'l8' && this.m.score.played < 2 ? 0 : this.m.guide === 'l9' && this.m.score.played < 2 ? 0 : null;
    this.m.tutDirector.resetPointPause(); // (paso 6, B4) siempre, como antes
    this.m.netNextSecond = false;
    this.m.rallyOutMarkPending = false;
    this.m.chargeCtl.stopCharge();
    if (!secondServe) this.m.state.setFaults(0, 'startPoint');
    // el rival sortea su modo (NORMAL / CONCENTRADO / COMPETITIVO) al empezar cada punto
    if (!secondServe) this.m.brain.onPointStart(this.m.score.points, this.m.score.games);
    this.tutorialGuardPoint(secondServe);
    this.tutorialBotNervousAtMatchPoint(secondServe);
    // 2v2: el que saca y el que recibe primero es siempre el rival 1 (el activo vuelve a ser él); el 2.º rival también sortea su ánimo
    if (this.m.doubles && this.m.rivalActors.length === 2) {
      // saque alternado entre los dos rivales (cada juego que sacan, uno distinto). (19-11-2026, dobles reales) recibiendo, el del lado del
      // cuadro cruzado: cada rival tiene su lado FIJO (el 1.º, el de y < centro: puntos pares; el 2.º, el otro: puntos impares)
      const even = (this.m.score.points[0] + this.m.score.points[1]) % 2 === 0; // mismo lado que placeForServe (`side`)
      const idx = this.m.score.server === 1 ? Math.floor((this.m.score.alternateServeEachPoint ? this.m.score.points[0] + this.m.score.points[1] : this.m.score.gameIndex) / 2) % 2 : even ? 0 : 1; // nivel 11: rival 1 y luego rival 2
      this.m.bot = this.m.rivalActors[idx];
      this.m.brain = this.m.rivalBrains[idx];
      this.m.ai = this.m.brain.ai;
      this.m.useRivalKit(idx);
      if (!secondServe) this.m.rivalBrains[1 - idx].onPointStart(this.m.score.points, this.m.score.games);
      this.m.rivalSpecialUsed = false;
      this.m.allyDash = null;
      this.m.allyDashBall = false;
    }
    this.m.bot.ch.setSprint(false); // DASH del rival cortado por el fin del punto
    this.resetPointRally();
    // INFERNO DRIVE: se puede volver a usar; lo que quedó armado sin ejecutarse se desarma (no se consume)
    if (this.m.inferno.armed) this.m.smashBtn.setArmed(false);
    this.m.tut.onPointPowers(); // (paso 6, B4) nivel 9, P2: la ULTI llena y lista
    this.m.resetPointUlti();
    this.m.rivalAgilityCtl.resetPoint(); // (14-12-2026) suelta la pose de carga del COMBO de AGILIDAD del rival
    this.m.serveFlow.resetPointServe();
    this.m.serveFlow.placeForServe();
    this.m.state.setPhase('serve', 'startPoint');
    {
      // (08-12-2026) EVENTOS: punto nuevo, sin lava (los charcos no salen cerca de quien saca)
      const sa = this.m.serveFlow.srvActor();
      this.m.ev?.pointStart({ x: sa.x, y: sa.y });
      this.m.evServeKind = null;
    }
    this.m.serveClock = this.m.meServes ? SERVE.timeLimit : 0; // 5 s para sacar (solo el jugador)
    this.m.serveClockText.setVisible(false);
    this.m.board?.setInfo(null);
    this.m.serveFlow.computeServeBox();
    // (25-11-2026, usuario) el cuadro de saque resaltado solo cuando sacas tú (ya no se marca dónde sacará el rival)
    if (this.m.meServes) this.m.serveFlow.showServeHint();
    else this.m.serveFlow.hideServeHint();
    // zona de colocación: la mitad de la línea de fondo del lado desde el que se saca
    const srvA = this.m.serveFlow.srvActor();
    this.m.serveZone = srvA.y > LAT_C ? [LAT_C + 10, COURT.bottom] : [COURT.top, LAT_C - 10];
    if (this.m.meServes) this.m.joy.release();
    else if (this.m.allyServes) {
      // el aliado bot saca solo, con el plan del rival (tipo, destino y momento del golpe)
      this.m.botPlan = this.m.serveAI.plan(this.m.faults, this.m.allyBrain?.ai.d ?? this.m.ai.d, this.m.intro2v2);
      this.m.allyTossAt = this.m.time.now + this.m.botPlan.wait * 1000;
    } else if (this.m.simBots && this.m.server === 'bot') {
      // el rival decide ya su saque (tipo, destino y momento) y se coloca antes de lanzar
      this.m.botPlan = this.m.planBotServe();
      this.m.brain.serveWait = this.m.botPlan.wait;
      this.m.botServeY = clamp(LAT_C + Math.sign(srvA.y - LAT_C) * rand(40, 150), this.m.serveZone[0], this.m.serveZone[1]);
    }
    this.m.serveFlow.setServeUi(this.m.meServes);
    if (this.m.tutorial && this.m.score.shortMatch && !secondServe && !this.m.winGoalShown && this.m.score.played === this.m.tut.guidedPointCount()) {
      this.m.winGoalShown = true;
      this.m.showWinGoal();
    }
    // menos textos: el turno lo indica la etiqueta SERVICIO sobre quien saca y el marcador ya mostró Iguales/Ventaja
    if (secondServe) this.m.sideNotice('2º servicio', 0xff9a1f, 1100); // aviso lateral (estilo único de avisos)
    // en red: lanzamiento del rival que llegó antes
    if (this.m.net && this.m.netPendingToss && this.m.netRemoteServes()) {
      const k = this.m.netPendingToss as ServeKind;
      this.m.netPendingToss = null;
      this.m.serveFlow.beginToss(k);
    }
  }

  /** (paso 4) reinicio: COMBO: ningún brillo de ESTRELLA ni destello blanco del punto anterior. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  resetPointCombo() {
    this.m.stopAllStarGlows();
    this.m.clearComboWhite();
  }

  /** (paso 4) reinicio: ESPECIAL armado que no salió: se desarma y se corta su sonido de carga. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  resetPointSmash() {
    this.m.disarmUnusedSmash();
    this.m.chargeCtl.fadeOutSnd(this.m.smashSnd);
    this.m.smashSnd = null;
  }

  /** (paso 4) reinicio: el punto empieza sin saque en curso, sin último golpe ni botes, y la pelota sin poder. Antes, líneas de startPoint (mismo orden, mismo lugar). */
  resetPointRally() {
    this.m.state.setServing(false, 'resetPointRally');
    this.m.lungeAt = 0;
    this.m.lastHitter = null;
    this.m.state.setBounces(0, 'resetPointRally');
    this.m.ball.setPower(false);
    this.m.ball.setElement(this.m.smashEl);
    this.m.ball.setIgnited(false); // con el ESPECIAL armado la pelota sigue normal hasta tu golpe
  }

  /** (paso 4) reinicio: (red) ESPECIAL armado del rival online y del compañero del 2v2 online: se desarma. Antes, líneas de pointTo (mismo orden, mismo lugar). */
  resetPointNet() {
    this.m.netRivalArmed = false; // (red) el del rival también
    this.m.net2MateArmed = false; // (2v2 online) y el del compañero
  }

  /**
   * (cambio 959, usuario: "valida que el marcador exista al siguiente punto") al empezar cada punto el marcador queda visible y entero, sin
   * importar qué cinemática o COMBO lo haya ocultado (en el tutorial, tickGuideDim le vuelve a poner su opacidad en el mismo cuadro)
   */
  hudSafety() {
    // (paso 7, C) se sueltan las cinemáticas; el APOCALIPSIS, la pausa del COMBO y el DUELO, solo si ya no siguen (la guía no se suelta)
    const keep = [...(this.m.ui.has('apocUi') ? ['apocUi'] : []), ...(this.m.comboPause ? ['combo', 'comboGesture'] : []), ...(this.m.duel ? ['duel', 'duelBtns', 'duelHud'] : [])];
    this.m.ui.releaseCinematics(keep);
  }

  /** Avanza la pelota del DROP SHOT 0 que dio el partido y lanza el final al segundo bote en la cancha de quien lo tiró. */
  stepFinaleBall(dt: number) {
    const f = this.m.finaleBall;
    if (!f) return;
    f.t += dt;
    const sub = 3;
    for (let i = 0; i < sub; i++) {
      const px = this.m.ball.s.x;
      const vz0 = this.m.ball.s.vz;
      const ev = stepBall(this.m.ball.s, dt / sub);
      this.checkBackWall(px);
      if (ev !== 'bounce' || vz0 > -80) continue; // un bote de verdad (rodando no cuenta)
      this.m.hitFxCtl.bounceFx(this.m.ball.s.x, this.m.ball.s.y);
      const home = f.side === 'player' ? this.m.ball.s.x < NET_X : this.m.ball.s.x > NET_X;
      if (home) f.bounces++;
    }
    if (f.bounces >= 2 || f.t >= 2.5) {
      this.m.finaleBall = null;
      this.m.time.delayedCall(f.bounces >= 2 ? 250 : 0, f.done);
    }
  }

  /**
   * (15-11-2026) DROP SHOT 0 de vuelta: si el rival lo devolvió (cambió quien golpeó) ya no cuenta; si la pelota volvió a pasar
   * la red hacia el lado de quien lo tiró sin que el rival la tocara, es su punto.
   */
  checkDropZeroBack() {
    const w = this.m.dropZeroBack;
    if (!w) return;
    if (this.m.lastHitter !== w) {
      this.m.dropZeroBack = null;
      return;
    }
    const x = this.m.ball.s.x;
    const home = w === 'player' ? x < NET_X : x > NET_X;
    if (!home) return;
    this.m.dropZeroBack = null;
    this.m.ball.setMaxCharge(false); // (15-11-2026) vuelve a su cancha: ya es punto, la pelota pierde el resplandor y los rayos del máximo
    this.pointTo(w, '¡DROP SHOT 0!', w === 'player' ? '#bfffe0' : '#ff9aa3');
  }

  /** ¿Pared del fondo activa? (WALL.enabled y sin localStorage 'dev.backWall' = '0') */
  backWallOn() {
    if (!WALL.enabled) return false; // también en red: rebote y efectos; el resultado del punto lo decide la autoridad de la red
    try {
      return localStorage.getItem('dev.backWall') !== '0';
    } catch {
      return true;
    }
  }

  /**
   * Pared del fondo del rival: si la pelota la alcanza en este subpaso, rebota con su impacto. Si el punto
   * seguía vivo, lo termina (tras botar bien → punto de quien golpeó; sin botar → fuera; saque → falta).
   */
  checkBackWall(prevX: number) {
    const w = this.m.backWall;
    if (!w || !this.backWallOn()) return;
    const s = this.m.ball.s;
    const kind = wallHit(prevX, s, w);
    if (!kind) return;
    const p = project(s.x, s.y, s.z);
    const ground = project(s.x, s.y, 0);
    const wasPower = this.m.ball.power;
    // (18-11-2026) la bola de la ULTI o del ESPECIAL choca con la pared: ball-impacto-pared (antes ball-ulti-pared, solo ULTI)
    if (this.m.shot.infernoFlight || wasPower) sfx(this.m, 'ball-impacto-pared');
    const wallEl: FxElement = this.m.shot.infernoFlight ? this.m.shot.infernoEl : this.m.smashFlightEl; // colores del poder de la bola (INFERNO o SMASH)
    // INFERNO DRIVE: al chocar con la pared se apaga la bola de fuego (vuelve la pelota normal)
    if (this.m.shot.infernoFlight) {
      this.m.shot.infernoFlight = false;
      this.m.shot.infernoBounced = true;
      this.m.ball.setPower(false);
      this.m.ball.quietFx = false;
      this.m.fire.clear();
    }
    // (15-11-2026) ESPECIAL (cualquier poder: fuego, hielo, viento, rayo, sombra, luz): al chocar con la pared se le quita el
    // aspecto del poder y vuelve como pelota normal (antes rebotaba con la bola, la estela y el efecto del elemento)
    if (wasPower) {
      this.m.ball.setPower(false);
      this.m.ball.quietFx = false; // (14-12-2026, usuario) la pelota vuelve a verse al chocar con la pared (APOCALIPSIS: el golpe final la dejaba oculta, sin bola de fuego que la reemplace)
      this.m.fire.clear();
      this.m.ball.setIgnited(false);
      this.m.ball.setKind('normal');
      this.m.shot.superFlight = false;
      this.m.smoke.clear();
      this.m.elementFx.clear();
    }
    // (26-11-2026, usuario) golpe CARGADO AL MÁXIMO (directo o globo): al chocar con la pared vuelve a ser pelota normal (sin brillo, rayos ni estela)
    if (this.m.ball.isMax) {
      this.m.ball.setMaxCharge(false);
      this.m.ball.setKind('normal');
      this.m.maxLob = null;
      this.m.returnShove = null;
    }
    this.m.wallFx.impact(kind, p.sx, p.sy, p.s, ground.sy + 3, wasPower, wallEl);
    // en red solo se ve el rebote: los puntos llegan por los mensajes de la red (pointTo / bote), no por la pared
    if (this.m.net) return;
    const out = wallOutcome({ rally: this.m.phase === 'rally', hitter: this.m.lastHitter, serving: this.m.serving, bounces: this.m.bounces });
    if (out.kind === 'fault') this.m.serveFlow.serviceFault();
    else if (out.kind === 'point' && this.m.lastHitter) {
      const hitter = this.m.lastHitter;
      const receiver: Who = hitter === 'player' ? 'bot' : 'player';
      if (out.winner === 'receiver') this.pointTo(receiver, '¡FUERA!', '#ff7a85');
      else this.pointTo(hitter, hitter === 'player' ? '¡PUNTO!' : 'Punto rival', hitter === 'player' ? '#8fd0ff' : '#ff9aa3');
    }
  }
  /**
   * (26-11-2026, usuario) EMOTES del rival bot (con SU cara): 2 puntos seguidos suyos = se ríe; pierde un juego = enojado o llorando.
   * Tutorial (partido corto): al llegar tú a 3 puntos, enojado o llorando, solo en 2 de cada 3 partidas (`tut3`).
   */
  botEmoteOnPoint(w: Who, botLostGame = false) {
    const e = this.m.botEmotes;
    e.won[w === 'player' ? 0 : 1]++;
    e.run = w === 'bot' ? e.run + 1 : 0;
    let kind: 'happy' | 'wow' | 'cry' | null = null;
    if (w === 'bot' && e.run === 2) kind = 'happy';
    else if (w === 'player' && botLostGame && !this.m.score.shortMatch) kind = Math.random() < 0.5 ? 'wow' : 'cry';
    else if (w === 'player' && this.m.score.shortMatch && this.m.tutorial && e.tut3 && this.m.score.points[0] === 3) {
      e.tut3 = false;
      kind = Math.random() < 0.5 ? 'wow' : 'cry';
    }
    if (!kind) return;
    // (08-12-2026, usuario) TUTORIAL: el bot usa solo SUS reacciones (las de su personaje). Partido normal: cualquiera de cualquier personaje, del mismo
    // ánimo (alegre o triste), menos las legendarias
    const own = this.m.skinOf(this.m.bot);
    let k: EmoteKind = kind;
    let art = own;
    if (!this.m.tutorial) {
      const mood: readonly EmoteKind[] = kind === 'happy' ? ['happy', 'laugh2', 'cool'] : ['wow', 'cry', 'furious', 'nervous', 'heartbreak'];
      const pool = COMMON_EMOTE_VARIANTS.filter((v) => mood.includes(v.kind) && hasEmoteArt(this.m, v.kind, v.skin));
      if (pool.length) {
        const v = Phaser.Utils.Array.GetRandom(pool);
        k = v.kind;
        art = v.skin;
      }
    } else if (!hasEmoteVariant(kind, own) || !hasEmoteArt(this.m, kind, own)) return; // no tiene la reacción o su textura aún no cargó
    // un instante después del punto, como una reacción
    this.m.time.delayedCall(Phaser.Math.Between(500, 1100), () => {
      if (this.m.sys.isActive()) this.m.emotes.showRemote(k, () => this.m.headPos(this.m.bot), art);
    });
  }

  /** (10-12-2026) En el tutorial, el rival se pone nervioso antes de un punto que el jugador puede cerrar. */
  tutorialPlayerMatchPoint() {
    if (!this.m.tutorial || getPlayer().level > 12) return false;
    const [p, r] = this.m.score.points;
    if (this.m.score.shortMatch) return p === 3 && p >= r;
    if (this.m.score.games[0] < GAMES_TO_WIN - 1) return false;
    const winsGame = p >= 3 && r >= 3 ? (p > r || (GOLDEN_POINT && p === r)) : p === 3;
    return winsGame;
  }

  /** (10-12-2026) Reacción contextual del rival: nervios antes del punto de partido. */
  tutorialBotNervousAtMatchPoint(secondServe: boolean) {
    if (secondServe || !this.tutorialPlayerMatchPoint()) return;
    const own = this.m.skinOf(this.m.bot);
    if (!hasEmoteVariant('nervous', own) || !hasEmoteArt(this.m, 'nervous', own)) return;
    this.m.time.delayedCall(320, () => {
      if (this.m.sys.isActive() && this.m.phase !== 'over') this.m.emotes.showRemote('nervous', () => this.m.headPos(this.m.bot), own);
    });
  }

  /** (10-12-2026) Reacción inmediata del rival al recibir un smash en el tutorial. */
  tutorialBotSurprisedBySmash() {
    if (!this.m.tutorial || getPlayer().level > 12 || !hasEmoteVariant('wow', this.m.skinOf(this.m.bot)) || !hasEmoteArt(this.m, 'wow', this.m.skinOf(this.m.bot))) return;
    const own = this.m.skinOf(this.m.bot);
    this.m.time.delayedCall(120, () => {
      if (this.m.sys.isActive() && this.m.phase === 'rally') this.m.emotes.showRemote('wow', () => this.m.headPos(this.m.bot), own);
    });
  }


  /**
   * (24-11-2026, usuario) Tutorial que se gana siempre (hasta el nivel 9, domain/tutorialMatch.ts): en los puntos libres el bot tira fuera más
   * cuanto mejor va (empatados la mitad, ganando siempre). No toca los puntos guiados (el guion manda).
   */
  tutorialGuardPoint(secondServe: boolean) {
    const lv = getPlayer().level;
    const on = this.m.tutorial && !this.m.doingGuidePoint();
    const chance = on ? botForcedOutChance(lv, this.m.score.points[0], this.m.score.points[1]) : 0;
    for (const b of this.m.doubles ? this.m.rivalBrains : [this.m.brain]) b.forceOut = chance;
    // (26-11-2026, usuario) niveles 1 y 2, puntos libres: el rival falla (fuera o a la red) tras 3 o 4 peloteos
    this.m.botHitsPoint = 0;
    this.m.botMissAt = on && lv <= 2 && !this.m.doubles ? Phaser.Math.Between(3, 4) : on ? this.m.tut.botMissAt() ?? 0 : 0; // (27-11-2026) nivel 8, P1: falla a los 2-3 // (27-11-2026, usuario) nivel 6, P1: tras 3 a 5 golpes
    if (this.m.botMissAt) this.m.brain.forceOut = 0;
    if (!secondServe) {
      this.m.tutorialBetMissAt = on && lv === TUTORIAL_BET.fromLevel && !this.m.doubles && hasPaidTutorialBet(this.m.registry)
        ? Phaser.Math.Between(5, 8)
        : 0;
    }
  }
  pointTo(w: Who, reason: string, color: string) {
    if (this.m.phase !== 'rally') return;
    // (07-12-2026) el BOT usó su DEFENSIVO para esta pelota y no llegó: el motivo sobre él
    // (09-12-2026, usuario) o no lo usó porque ni con él llegaba (BotBrain.dashHopeless): solo el NO LLEGÓ, y guarda el DEFENSIVO
    if (w === 'player' && (this.m.botDefTry || this.m.brain.dashHopeless) && !this.m.net && !this.m.doubles) this.m.defFail('bot', 'missed');
    if (this.m.botDefTrace) this.m.botDefLogPoint(w, reason);
    this.m.botDefTry = false;
    if (this.m.netGate('point', w, reason, color)) return;
    if (this.m.tut.onPointEnd(w, reason) === 'retry') return; // (paso 5) la guía se ocupa del punto (guidePointEnd)
    if (this.m.lessonPractice()) {
      this.m.feedLessonBall(); // (24-11-2026) ejercicio del nivel 3 / 4: la pelota vuelve hasta terminarlo
      return;
    }
    // (25-11-2026, usuario) el tutorial ya no repite el punto: si pierdes el partido, se repite el nivel (sin EXP ni premios: MatchEndScene)
    this.m.coach.cancel(); // (24-11-2026) el punto terminó: el turno del ejercicio en curso se cancela
    this.m.tut.onPointMissions(w); // (paso 6, B4) misiones de la guía al decidirse el punto (niveles 1, 2 y 8)
    // (log) solo el punto que se aplica de verdad (antes se anotaba también el que decide el otro teléfono)
    this.m.diag?.log('point', { w, reason, score: `${this.m.score.points.join('-')} / ${this.m.score.games.join('-')}` });
    this.m.ev?.point(w, reason, this.m.lastHitter); // (08-12-2026) EVENTOS: Drop Shot 0 y errores para el resumen
    // (02-12-2026) 2v2 online (host): por qué perdieron el punto los BOTS rivales (para afinarlos): quién recibía, a qué distancia quedó cada
    // uno de la pelota, su dificultad y si usaron habilidades
    if (this.m.net2host && w === 'player' && this.m.rivalActors.length === 2) {
      const b = this.m.ball.s;
      const d = (a: Actor) => Math.round(Math.hypot(a.x - b.x, (a.y - b.y) * 1.25));
      const [r0, r1] = this.m.rivalActors;
      this.m.diag?.log('bot-miss', { reason, recv: this.m.rivalActors.indexOf(this.m.bot), d0: d(r0), d1: d(r1), lastHitter: this.m.lastHitter ?? '-', bounces: this.m.bounces, tier: this.m.brain.profile?.tier ?? '-', ball: `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.z)}` });
    }
    // MISIONES POR PARTIDA: antes de limpiar el estado del punto (duelo, rival volando, cadena ESPECIAL → GLOBO).
    // (23-11-2026, usuario) también en el 2v2, las mismas (allí no hay DUELO RED; ¡A LAS ESTRELLAS! vale con cualquiera de los dos rivales)
    if (this.m.guide !== 'first' && !this.m.tutMissions && !this.m.ev) { // (08-12-2026) EVENTOS: sin misiones (no dan monedas)
      const rivalLaunched = this.m.doubles ? this.m.rivalActors.some((a) => !!a.launched) : !!this.m.bot.launched;
      const fresh = missionPoint(this.m.missions, { winner: w === 'player' ? 'player' : 'rival', reason, rivalLaunched, duel: this.m.duelUsed });
      fresh.forEach((id, i) => this.m.time.delayedCall(350 + i * 120, () => this.m.sys.isActive() && this.m.phase !== 'over' && showMissionAlert(this.m, missionDef(id).title, missionReward(missionDef(id), this.m.doubles)))); // 2v2: lo que paga en monedas 2v2
    }
    if (this.m.doubles) {
      const who = this.m.lastActorBySide[w];
      if (who === this.m.player) this.m.pointStats.me++;
      else if (who && who === this.m.ally) {
        this.m.pointStats.ally++;
        if (w === 'player') this.m.tutMission('tTeamPoint'); // (24-11-2026) misión del tutorial
      }
      else if (who && who === this.m.rivalActors[0]) this.m.pointStats.r1++;
      else if (who && who === this.m.rivalActors[1]) this.m.pointStats.r2++;
    }
    if (w === 'player' && ++this.m.tutPointsWon >= 3) this.m.tutMission('tPoints3');
    this.m.tut.onPointAlerts(w); // (paso 6, B4) (24-11-2026) misiones del tutorial: niveles 6, 7 y 8
    if (w === 'player' && reason === '¡DROP SHOT 0!') this.m.tutMission('tDrop0');
    this.m.duelAbort('point'); // punto decidido (también el que llega por red): el duelo en curso se cancela
    this.m.stopAllStarGlows(); // respaldo: ninguna copia del aura queda viva al cerrar el punto
    this.m.releaseDuelActors();
    this.m.state.setPhase('pointover', 'pointTo');
    this.m.resetRallyClock();
    this.m.spectatorsCheer?.(); // (22-11-2026, usuario) aplauden en cada punto, gane quien gane (tambien el que llega por red)
    this.m.slowmoAbort(); // TIEMPO LENTO a medias: tiempo, cámara y personaje normales
    this.m.dropZeroBack = null;
    this.m.resetPointZone();
    this.m.chargeCtl.stopCharge();
    this.m.disarmUnusedSmash(); // ESPECIAL armado que no se usó en el punto: se desarma y queda listo otra vez
    this.resetPointNet();
    // marcador antes del punto (el centro muestra el cambio: 30 → 40)
    const prevLabels = this.m.score.labels();
    const prevGames: [string, string] = [String(this.m.score.games[0]), String(this.m.score.games[1])];
    // (25-11-2026, usuario) los puntos guiados también CUENTAN (antes no sumaban: Score.pointTo practice)
    const res = this.m.score.pointTo(w === 'player' ? 0 : 1, this.m.tut.pointIsPractice()); // (27-11-2026) nivel 6: P2 y P3 no suman
    if (!this.m.net) this.botEmoteOnPoint(w, res.gameWinner === 0);
    this.m.netPlaced = false; // (red) los estados que mande desde ahora son del punto siguiente, aún sin colocarse
    // La entrada en ZONA prepara los puntos siguientes. El cierre del partido apaga cualquier ZONA activa.
    if (res.matchWinner === null) {
      const zr = this.m.zone.onPoint(w, res.gameWinner !== null);
      // El rival lanzado al cielo no puede activar una Zona para el punto siguiente.
      if (this.m.bot.launched) {
        this.m.zone.left.bot = 0;
        this.m.zone.used.bot = true;
        this.m.zoneFx.bot?.stop();
        zr.ended = zr.ended.filter((sd) => sd !== 'bot');
        if (zr.entered === 'bot') zr.entered = null;
      }
      for (const sd of zr.ended) this.m.zoneFx[sd]?.stop();
      if (zr.entered) this.m.zoneStart(zr.entered);
      // (02-12-2026) LOG: ZONA (quién entra / sale, con el marcador). 'player' = este teléfono
      for (const sd of zr.ended) this.m.diag?.log('zone-end', { side: sd, score: `${this.m.score.points.join('-')} / ${this.m.score.games.join('-')}` });
      if (zr.entered) this.m.diag?.log('zone-start', { side: zr.entered, score: `${this.m.score.points.join('-')} / ${this.m.score.games.join('-')}` });
    }
    if (w === 'player') this.m.onInfernoPoint();
    else for (const b of this.m.doubles ? this.m.rivalBrains : [this.m.brain]) b.onPointWon(); // la ULTI del rival se carga igual: 3 puntos ganados (en 2v2 la carga es de los dos)
    if (w === 'player' && this.m.doublesOffline) this.m.allyBrain?.onPointWon(); // (23-11-2026) la ULTI del ALIADO bot: 3 puntos ganados por tu equipo
    // el motivo (FUERA, RED, DOBLE FALTA…) va dentro del marcador central, no flotando junto al jugador
    const why = reason === '¡PUNTO!' || reason === 'Punto rival' ? null : reason.replace(/[¡!]/g, '');
    void color;
    // (20-11-2026, usuario) el marcador de arriba cambia A LA VEZ que la cifra del marcador del centro (onChange del splash);
    // al terminar el partido no hay splash: se actualiza ya
    if (res.matchWinner !== null) this.m.updateHud();

    if (res.matchWinner !== null) {
      const win = res.matchWinner === 0;
      this.m.petCelebrateMatch(win); // (09-12-2026, usuario) la mascota celebra el partido ganado hasta el final (la del rival online, si gana él)
      if (win) this.m.tutMission('tWin'); // (24-11-2026) misión del tutorial "Gana el partido"
      // (19-11-2026, usuario) en el 2v2, los CUATRO: celebra la pareja ganadora y la otra hace su derrota
      const tm = this.m.teams();
      for (const a of win ? tm.mine : tm.rivals) this.m.afterRemateLanding(a, () => a.ch.victory());
      // (02-12-2026, usuario) sin raqueta (perdió con tu ULTI) no hace su derrota (sus sprites llevan raqueta): se queda ahí, quieto
      for (const a of win ? tm.rivals : tm.mine) if (!a.racket) this.m.afterRemateLanding(a, () => a.ch.defeat());
      this.m.zoneOffAll();
      this.m.state.setPhase('over', 'pointTo'); // ya terminó: el fin oficial del servidor (red) no vuelve a lanzar endMatch a mitad del final
      // FIN DEL PARTIDO con espectáculo (fx/matchFinale.ts): marcador final, sello, confeti / ceniza y sonido; luego la
      // pantalla de resultados de siempre
      const finale = () => {
        if (!this.m.sys.isActive()) return;
        this.m.diag?.log('end-pose', { at: 'finale', win, me: this.m.diagActor(this.m.player), rival: this.m.diagActor(this.m.bot) });
        playResultMusic(this.m, win); // el soundtrack del partido se corta ya: suena el de victoria / derrota
        this.hideMatchUi(); // (14-11-2026) solo el final: fuera marcador, joystick, botones, rendirse y emojis
        // (21-11-2026, usuario) JUEGO, SET Y PARTIDO: la cámara deja de seguir al jugador y se asienta al centro del ambiente
        // (09-12-2026, usuario) la pantalla se CENTRA en el mapa (el centro del ambiente) y vuelve al zoom NORMAL del partido, sin acercar ni alejar; el zoom que se va
        // alejando es el de la pantalla de resultados (MatchEndScene.fitMap), que ya parte de este centro
        const camEnd = this.m.cameras.main;
        const frEnd = this.m.ambienteFrame;
        camEnd.pan(frEnd ? frEnd.cx : VIEW.W / 2, frEnd ? frEnd.cy : camEnd.height / 2, 700, 'Sine.easeInOut', true);
        camEnd.zoomTo(VIEW.CAM_ZOOM, 700, 'Sine.easeInOut', true);
        const ms = playMatchFinale(this.m, { win, playerName: this.m.doubles ? `${getProfile().name} / ${this.m.allyName}` : getProfile().name, rivalName: this.m.doubles ? `${this.m.botName} / ${this.m.rival2Name}` : this.m.botName, games: this.m.score.shortMatch ? [...this.m.score.points] : [...this.m.score.games] });
        this.m.time.delayedCall(ms + 150, () => this.endMatch(win));
      };
      // (21-11-2026) DROP SHOT 0 que da el partido: el punto se cuenta al cruzar la red de vuelta, pero el final espera a que la pelota bote en
      // la cancha de quien lo tiró y dé otro bote (se ve que volvió). Mientras, la pelota sigue (finaleBall en update). Usuario, bot y online
      // (el teléfono que recibe el punto también lo ve con el mismo motivo).
      if (reason === '¡DROP SHOT 0!') {
        this.m.finaleBall = { side: w, bounces: 0, t: 0, done: finale };
        return;
      }
      finale();
      return;
    }
    // reacción al punto (hojas nuevas de NXO; no-op para el resto)
    // (18-11-2026, usuario: "no usa el sprite de ganar / perder punto") la carrera (inercia, IA) o la carga la cortaban al instante:
    // se paran antes y durante 'pointover' no se mueven (ver `frozen` y el bot en update)
    for (const a of this.m.everyone()) {
      a.ch.setMoving(false, 0);
      a.ch.setCharging(false);
      a.ch.setReady(false);
    }
    stopMotion(this.m.motion);
    this.m.afterRemateLanding(this.m.player, () => this.m.player.ch.pointEnd(w === 'player', w === 'player' && this.m.epicPoint));
    const rival = this.m.bot;
    this.m.afterRemateLanding(rival, () => rival.ch.pointEnd(w === 'bot'));
    if (this.m.doubles && this.m.ally) {
      this.m.ally.ch.pointEnd(w === 'player');
      const other = this.m.otherRival();
      if (other) this.m.afterRemateLanding(other, () => other.ch.pointEnd(w === 'bot'));
    }
    // marcador en mitad de la pantalla (~2 s): puntos, o JUEGOS cuando se gana un juego; aviso de punto de partido
    // (21-11-2026, usuario) 2v2: salen los 4 nombres, cada pareja con ' / ' entre los dos (antes solo el tuyo y el del rival 1)
    const names = this.m.doubles ? { playerName: `${getProfile().name} / ${this.m.allyName}`, rivalName: `${this.m.botName} / ${this.m.rival2Name}`, winner: w } : { playerName: getProfile().name, rivalName: this.m.botName, winner: w };
    const mp = this.m.score.shortMatch ? this.m.score.points.some((p) => p === 3) : isMatchPoint(this.m.score.points, this.m.score.games);
    if (res.gameWinner !== null) {
      const g2 = this.m.score.games;
      this.m.time.delayedCall(250, () =>
        showPointSplash(this.m, { ...names, labels: [String(g2[0]), String(g2[1])], prevLabels: prevGames, status: null, matchPoint: false, onChange: () => this.m.updateHud() }),
      );
      if (mp) this.m.time.delayedCall(450, () => this.m.sideNotice('Punto de partido', 0xff3b4e, 1800));
      this.m.time.delayedCall(250 + POINT_SPLASH_MS + 100 + this.m.tut.nextPointExtraMs(), () => this.startPoint());
      return;
    }
    const status = [why, this.m.score.status()].filter(Boolean).join(' · ') || null;
    this.m.time.delayedCall(250, () => showPointSplash(this.m, { ...names, labels: this.m.score.labels(), prevLabels, status: null, matchPoint: false, onChange: () => this.m.updateHud() }));
    // qué pasó (DOBLE FALTA, FUERA, IGUALES…) y PUNTO DE PARTIDO: avisos que entran desde la izquierda
    if (status) this.m.time.delayedCall(450, () => this.m.sideNotice(status, 0xffd23f, 1600));
    if (mp) this.m.time.delayedCall(650, () => this.m.sideNotice('Punto de partido', 0xff3b4e, 1600));
    this.m.time.delayedCall(250 + POINT_SPLASH_MS + 100 + this.m.tut.nextPointExtraMs(), () => this.startPoint());
  }

  /**
   * (14-11-2026) JUEGO, SET Y PARTIDO: se apaga (fundido) TODA la interfaz fija en pantalla (scrollFactor 0: marcador,
   * joystick, botones de golpe / habilidades / saque, rendirse, emojis, avisos y botones de prueba) y deja de responder.
   * Lo que crea el final después (fx/matchFinale.ts) no se toca.
   */
  hideMatchUi() {
    this.m.joy.release();
    this.m.joy.enabled = false;
    this.m.ui.set('end', { emotes: false }); // (paso 7, B)
    this.m.ui.release('guide:focus'); // el botón que enseñaba la guía tampoco queda a la vista
    // (paso 7, B) al terminar el fundido de abajo, los controles quedan ocultos por el árbitro: nada que se suelte después los vuelve a mostrar
    this.m.time.delayedCall(250, () => this.m.ui.set('end', { hud: 0, joystick: false, dash: false, smash: false, serveBtns: false, emotes: false, surrender: false, auto: false, comboHud: false, backdrop: false, tests: false }));
    for (const o of [...this.m.children.list]) {
      const sf = o as unknown as { scrollFactorX?: number; visible?: boolean; alpha?: number };
      if (sf.scrollFactorX !== 0 || !sf.visible) continue;
      o.disableInteractive?.();
      if (o instanceof Phaser.GameObjects.Container) o.each((c: Phaser.GameObjects.GameObject) => c.disableInteractive?.());
      this.m.tweens.add({ targets: o, alpha: 0, duration: 250, onComplete: () => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible?.(false) });
    }
  }
  endMatch(win: boolean, surrendered = false, rivalLeft = false) {
    this.m.petCelebrateMatch(win); // (09-12-2026) también al ganar por rendición / fin del servidor (red)
    this.m.duelAbort('end');
    this.m.zoneOffAll();
    this.m.state.setPhase('over', 'endMatch');
    this.m.resetRallyClock();
    playResultMusic(this.m, win); // (rendición / fin del servidor: aquí; tras el final con espectáculo ya suena y no se reinicia)
    // poses finales aseguradas: si algo cortó la celebración / derrota (p. ej. un estado del rival en red), se vuelven a
    // poner antes de la pantalla de resultados (que usa esas mismas poses en sus cuadros)
    // (19-11-2026, usuario) en el 2v2, los CUATRO (cada pareja con su pose)
    const tm = this.m.teams();
    if (!surrendered) {
      for (const a of win ? tm.mine : tm.rivals) if (a.ch.debugInfo()?.state !== 'victory') a.ch.victory();
      for (const a of win ? tm.rivals : tm.mine) if (a.ch.debugInfo()?.state !== 'victory') a.ch.defeat(); // (defeat usa el mismo estado 'victory')
    }
    this.m.diag?.log('end-pose', { at: 'result', win, me: this.m.diagActor(this.m.player), rival: this.m.diagActor(this.m.bot) });
    this.m.diag?.flush();
    // final cinematográfico sobre el mismo mapa (fx/matchEnd.ts + scenes/MatchEndScene.ts)
    playMatchEnd(this.m, {
      winner: (win ? this.m.player : this.m.bot).ch,
      loser: (win ? this.m.bot : this.m.player).ch,
      ...(this.m.doubles ? { mate: this.m.ally?.ch, rival2: this.m.otherRival()?.ch } : {}),
      data: {
        win,
        surrendered,
        ...(rivalLeft ? { rivalLeft: true } : {}),
        playerName: this.m.doubles ? `${getProfile().name} / ${this.m.allyName}` : getProfile().name,
        rivalName: this.m.doubles ? `${this.m.botName} / ${this.m.rival2Name}` : this.m.botName,
        playerGames: this.m.score.shortMatch ? this.m.score.points[0] : this.m.score.games[0],
        rivalGames: this.m.score.shortMatch ? this.m.score.points[1] : this.m.score.games[1],
        guide: this.m.guide,
        ...(this.m.tutorial ? { tutorial: true } : {}), // (24-11-2026) un nivel por partido (MatchEndScene)
        ...(this.m.tutMissions ? { missionList: [...this.m.tutMissions], ...(this.m.tutMissionsRequired ? { missionsRequired: true } : {}) } : {}), // (24-11-2026) misiones del tutorial de este nivel
        botName: this.m.botName,
        rivalLevel: this.m.rivalLevel,
        rivalSkin: this.m.rivalPick ?? undefined, // (25-11-2026) la revancha, con el mismo rival
        ...(this.m.botRank ? { botRank: this.m.botRank } : {}), // (09-12-2026) y con el mismo nivel
        ...(this.m.doubles ? { likes: this.m.likeData(), doubles: { allyName: this.m.allyName, rival2Name: this.m.rival2Name, duo: this.m.duo ?? undefined }, pointStats: this.m.bot === this.m.rivalActors[1] ? { ...this.m.pointStats, r1: this.m.pointStats.r2, r2: this.m.pointStats.r1 } : { ...this.m.pointStats } } : {}),
        lan: !!this.m.net,
        ...(this.m.defEvoCtl.report() ? { defUses: this.m.defEvoCtl.report() } : {}), // (15-12-2026) usos de DEFENSIVO del partido (evolución)
        // MISIONES POR PARTIDA cumplidas (MatchEndScene las paga en ADICIONALES); en 2v2 no hay
        // (08-12-2026, usuario) EVENTOS: sin misiones; el resumen de retos y errores
        ...(this.m.ev ? { eventos: { map: this.m.ev.map, summary: this.m.ev.summary(), ambiente: this.m.ambienteKey } } : { missions: [...this.m.missions.done] }), // (23-11-2026, usuario) también en el 2v2: sección ADICIONALES al final del resultado
      },
    });
  }
  // ---------------------------------------------------------------- golpes
  handleBounce() {
    const s = this.m.ball.s;
    // DROP SHOT 0: este bote es el que la devuelve (Ball.stepBall)
    const dropZero = !!s.backBounced;
    s.backBounced = undefined;
    this.m.hitFxCtl.bounceFx(s.x, s.y);
    if (dropZero) {
      const g = project(s.x, s.y, 0);
      dropZeroBounceFx(this.m, g.sx, g.sy, g.s);
    }
    // (26-11-2026, usuario) DROP SHOT 0 que volvió y bota en el campo de quien lo tiró (punto terminado): sin el brillo blanco del máximo
    // (02-12-2026, usuario) y sin NINGÚN efecto: estela, giro, brillo; la pelota queda "sin energía" (antes solo si era el cargado al máximo)
    const backHome = (this.m.lastHitter === 'player' && s.x < NET_X) || (this.m.lastHitter === 'bot' && s.x > NET_X);
    if (!dropZero && backHome && (this.m.ball.isMax || this.m.dropZeroCameBack)) {
      this.m.ball.setMaxCharge(false);
      this.m.returnShove = null;
      this.m.ball.clearTrail();
      this.m.ball.setKind('normal');
    }
    if (!dropZero) this.m.dropZeroCameBack = false;
    else this.m.dropZeroCameBack = true;
    // INFERNO DRIVE: explosión de fuego en el punto exacto de su PRIMER bote (una sola vez; solo visual)
    if (this.m.shot.infernoFlight && !this.m.shot.infernoBounced) {
      this.m.shot.infernoBounced = true;
      const g = project(s.x, s.y, 0);
      infernoGroundFx(this.m, g.sx, g.sy, g.s, this.m.shot.infernoEl);
      // en tu lado de la cancha: el golpe de la ULTI se siente también en el teléfono
      if (s.x < NET_X) navigator.vibrate?.([50, 30, 90]);
    }
    if (!this.m.lastHitter) return;
    if (this.m.serving) {
      if (this.m.serveFlow.inServiceBox(s.x, s.y)) {
        if (this.m.lastHitter === 'player' && this.m.evServeKind) this.m.ev?.mark(this.m.evServeKind === 'spin' ? 'serveSpin' : 'serveNormal');
        this.m.state.setServing(false, 'handleBounce');
        this.m.state.setBounces(1, 'handleBounce');
        this.m.serveCtl.startRally();
        if (this.m.tut.onServeBounce()) { /* (paso 5) la guía se ocupó del bote del saque (guideServeBounce) */ }
        else if (this.m.lessonPractice()) this.m.feedLessonBall();
        else if (this.m.serveLet) this.m.serveFlow.serveLetCall();
      } else {
        this.outMark(s.x, s.y);
        this.m.serveFlow.serviceFault();
      }
      return;
    }
    if (this.m.tut.onBounce() === 'handled') return; // (paso 5) niveles 1 y 2: el bote lo lleva la guía (guideBounce)
    const hitter = this.m.lastHitter;
    const receiver: Who = hitter === 'player' ? 'bot' : 'player';
    if (this.m.bounces === 0) {
      const onReceiverSide = hitter === 'player' ? s.x > NET_X : s.x < NET_X;
      if (!isInCourt(s.x, s.y, this.m.doubles) || !onReceiverSide) {
        this.outMark(s.x, s.y);
        this.pointTo(receiver, '¡FUERA!' /* (02-12-2026, usuario) sin 'TIEMPO ·' */, '#ff7a85');
      } else if (dropZero) {
        // El primer bote del DROP SHOT 0 ya decide el punto. La pelota conserva su vuelta visual hacia quien lo lanzó,
        // pero el rival no puede interrumpirla con un golpe ni con otra animación.
        this.m.ball.setMaxCharge(false);
        this.pointTo(hitter, '¡DROP SHOT 0!', hitter === 'player' ? '#bfffe0' : '#ff9aa3');
      } else {
        this.m.state.setBounces(1, 'handleBounce');
      }
    } else {
      const poweredShot = this.m.ball.power || this.m.shot.infernoFlight;
      this.pointTo(hitter, hitter === 'player' ? '¡PUNTO!' : 'Punto rival', hitter === 'player' ? '#8fd0ff' : '#ff9aa3');
      // Los tiros de poder solo pueden completar un bote en la cancha rival; al
      // siguiente contacto se decide el punto y la pelota deja de acumular botes visibles.
      if (poweredShot) {
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
      }
      endPowerFx(this.m); // (14-12-2026, usuario) al 2.º bote se acaba la animación del ESPECIAL, la ULTI y el COMBO
    }
  }

  outMark(x: number, y: number) {
    const p = project(x, y);
    const g = this.m.add.graphics({ x: p.sx, y: p.sy }).setDepth(1).setScale(p.s);
    g.lineStyle(7, C.outline).lineBetween(-12, -6, 12, 6).lineBetween(-12, 6, 12, -6);
    g.lineStyle(4, 0xff4f5e).lineBetween(-12, -6, 12, 6).lineBetween(-12, 6, 12, -6);
    this.m.tweens.add({ targets: g, alpha: 0, delay: 900, duration: 300, onComplete: () => g.destroy() });
  }
}
