/**
 * TEMA: INFERNO DRIVE (la ULTI; paso 9), la parte de la escena: la carga por puntos ganados y el botón en modo ULTI (onInfernoPoint), armarla
 *       (armInferno), lanzarla al contacto (tryInferno, startInferno: la mirada, la cinemática infernoCine, los controles atenuados por el
 *       árbitro 'ulti'), la carrera hacia la pelota del rival bot / compañero (infernoDashStep), el impacto (infernoImpact) y la del rival online
 *       (netRemoteInfernoCine, netRivalInferno). Movido tal cual desde MatchScene.ts.
 * NO HACE: la lógica de la carga (logic/InfernoDrive.ts: m.inferno sigue en la escena), la ULTI en juego (ultiTick, ultiOwner…: UltiCtl), la
 *          ULTI LEGENDARIA (startInferno llama a startLegend: LegendCtl), las banderas del golpe en vuelo (infernoFlight, infernoBounced,
 *          infernoEl, superFlight: se quedan en la escena para el paso 10, ShotFlags).
 * ESTADO PROPIO (private): ninguno; públicos (la escena los usa por reenvío): infernoPending, netRivalInferno.
 * ESCRIBE COMPARTIDO: m.inferno (carga / armada), el contenido del botón ESPECIAL (medidor, modo ULTI, armado: no su visibilidad ni su
 *      opacidad), la pelota y el que la lanza (carrera); los controles por el árbitro ('ulti'); la red.
 * LEE: m.player, m.bot, m.ball, m.net, getProfile()…
 * ETAPA del cuadro: ninguna propia (golpes y puntos). CICLO: por punto (la carga) y por ULTI.
 * CASOS: usuario ✔ · rival bot ✔ (botUlti / allyUlti -> infernoDashStep) · rival online ✔ (netRemoteInfernoCine).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { HIT_MAX_Z, HIT_RANGE } from '../../../config';
import { getProfile } from '../../../logic/Profile';
import { project } from '../../../view/projection';
import { spritesIn } from '../../../fx/SmashCinematic';
import { INFERNO, INFERNO_CINE, planInfernoContact } from '../../../logic/InfernoDrive';
import { INFERNO_LOOK, infernoCine, infernoElementFor, infernoImpactFx, infernoShake, infernoSound, type InfernoElement } from '../../../fx/InfernoFx';
import { isLegendaryInferno } from '../../../domain/infernoPowers';
import { apocalypseContactFx } from '../../../fx/ImpactFx';
import { lightDashFlash, shadowDashFlash, lightningBodyFx, lightningDashFlash } from '../../../fx/elementImpactFx';
import { showInfernoGaze } from '../../../fx/infernoGaze';
import type { ActionMsg } from '../../../net/protocol';
import { P_X, GAZE_END_BEFORE_HIT_MS, ULTI_HUD_DIM, INFERNO_PRE_MS } from '../constants';
import type { Actor } from '../types';
import { Y_MIN, Y_MAX } from '../lane';

export class InfernoCtl {
  constructor(private readonly m: MatchScene) {}
  /** en red: poder del último INFERNO del rival (llega en 'inferno-cine'); null = no llegó (se usa el de su personaje) */
  netRivalInferno: InfernoElement | null = null;
  /** playerHit en curso es el de INFERNO DRIVE (lo pone la cinemática justo antes de golpear) */
  infernoPending = false;
  /**
   * Cinemática del SMASH especial. Solo se llama desde checkHits con el contacto YA confirmado
   * (inReach) y el SMASH armado. Reserva el golpe: el jugador queda en la pose de preparación del
   * remate especial, todo se congela 1 s y al terminar se ejecuta playerHit() exactamente una vez,
   * con la pelota en el mismo sitio (dirección, potencia y Perfect Timing salen igual que sin pausa:
   * el reloj de simulación y el contacto no avanzan durante la cinemática).
   */
  // ---------------------------------------------------------------- INFERNO DRIVE
  /** Punto ganado: +1 de carga; al completarla el botón SMASH pasa a INFERNO DRIVE. */
  onInfernoPoint() {
    if (!this.m.chargeCtl.unlocked('ulti')) return; // ULTI bloqueada por nivel: no se carga
    const nowReady = this.m.inferno.onPointWon();
    this.m.smashBtn.setMeter(this.m.inferno.charge, INFERNO.pointsToCharge);
    if (nowReady) {
      this.m.smashBtn.setInferno(true);
      this.m.smashBtn.pulseMeter();
    }
  }
  /** Botón en modo INFERNO: arma la técnica (no consume la carga). */
  armInferno(): boolean {
    // (18-12-2026, usuario) LOG: la ULTI que se pidió y no se armó, con el motivo (para revisar "no la podía usar")
    const fail = (why: string) => {
      this.m.diag?.log('ulti-fail', { why, power: getProfile().inferno, phase: this.m.phase });
      return false;
    };
    if (this.m.remateCine || this.m.remateFall) return fail('remate');
    if (this.m.ultiCtl.ultiBlocked('player')) return fail('rival-ulti'); // el rival lanzó su ULTI primero: la tuya espera a que recupere la raqueta el que la recibe
    if (this.m.paused || this.m.cine.busy || this.m.legendCtl.legend || this.m.duel) return fail('busy');
    if (this.m.phase !== 'rally') return fail(`phase-${this.m.phase}`);
    if (this.m.smashImpact.smashArmed) return fail('special-armed');
    if (this.m.player.vanished || !this.m.chargeCtl.unlocked('ulti')) return fail('locked');
    if (this.m.player.racket) return (fail('no-racket'), this.m.racketCtl.noRacketHint());
    if (this.m.serveLock) return (fail('serve'), this.m.serveFlow.serveLockHint());
    if (!this.m.inferno.arm()) return fail('not-charged');
    this.m.diag?.log('ulti-armed', { power: getProfile().inferno });
    this.m.smashBtn.setArmed(true);
    // al armar la ULTI estando cargando, se quita YA el panel de carga (no debe ensuciar la pantalla ni la ULTI)
    if (this.m.charging) this.m.chargeCtl.stopCharge(false);
    return true;
  }
  /** Valida el contacto con el alcance especial (+25 %) y, si es viable, lanza la cinemática. */
  tryInferno(): boolean {
    if (this.m.cineLock || this.m.phase !== 'rally') return false;
    if (this.m.ultiCtl.ultiBlocked('player')) return false; // sin ULTI contra ULTI (queda armada hasta que se libere)
    const pl = this.m.player;
    if (pl.vanished || pl.stun > 0) return false;
    const c = planInfernoContact({
      px: pl.x,
      py: pl.y,
      dir: pl.dir,
      ball: this.m.ball.s,
      hitRange: HIT_RANGE,
      maxZ: HIT_MAX_Z,
      bounds: { xMin: P_X[0], xMax: P_X[1], yMin: Y_MIN, yMax: Y_MAX },
    });
    if (!c) return false; // aún (o nunca) alcanzable: no se activa ni se consume
    this.startInferno(c);
    return true;
  }
  /**
   * Cinemática de 2 s: 0–1000 concentración (todo congelado) · 1000–1650 desplazamiento con 4 sombras
   * hasta la posición de contacto validada · 1650 golpe (una vez) y el partido sigue · hasta 2000 la luz vuelve.
   */
  startInferno(c: { x: number; y: number }) {
    this.m.diag?.log('ulti-start', { power: getProfile().inferno, legendary: isLegendaryInferno(getProfile().inferno) }); // (18-12-2026) LOG: qué ULTI salió
    this.m.ultiCtl.ultiStart('player', this.m.bot); // la tuya salió primero: la ULTI del rival queda bloqueada hasta que recupere la raqueta
    this.m.ui.set('ulti', { controlsDim: ULTI_HUD_DIM }); // controles más opacos mientras dura la ULTI
    // ULTI LEGENDARIA (BOLA DE ENERGÍA): su cinemática extra (carga de 6 s, peloteo automático y bola final)
    if (isLegendaryInferno(getProfile().inferno)) {
      this.m.legendCtl.startLegend(c);
      return;
    }
    const pl = this.m.player;
    this.m.inferno.begin();
    this.m.chargeCtl.stopCharge();
    // cargando: pose de espera con la raqueta atrás (la de "guardia" de siempre), congelada; el golpe
    // de máxima potencia arranca desde ahí al llegar a la pelota
    // NXO con la hoja del INFERNO: su pose de espera propia (frame 8); si no hay hoja, la guardia de siempre
    if (!pl.ch.infernoHold()) pl.ch.setCharging(true);
    const sprites = spritesIn(pl.ch);
    const from = { x: pl.x, y: pl.y };
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this.m);
    // aspecto del poder elegido (fuego, hielo…): franja de la mirada, energía de la carga, sombras y golpe
    const el = getProfile().inferno;
    // franja con la mirada del personaje (NXO, MAI) apenas empieza el INFERNO (toda la cinemática, ~2 s)
    showInfernoGaze(this.m, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.m.smashImpact.gazeY(), getProfile().skin, el);
    this.m.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.m.doubles);
    this.m.cine.start({
      profile: infernoCine(el),
      freeze: this.m.doubles ? this.m.freezeSprites() : [...sprites, ...spritesIn(this.m.bot.ch)],
      executor: sprites,
      leadMs: 0, // la pose de espera no avanza: el golpe empieza al llegar
      focus: () => this.m.smashImpact.cineFocus(pl),
      onCancel: () => {
        pl.ch.infernoRelease();
        pl.ch.setCharging(false);
        this.m.ghosts.clear();
        this.m.inferno.abort();
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) pl.ch.infernoPre();
        if (e < D.fromMs) return;
        this.m.inferno.phase = 'GHOST_DASH';
        this.infernoDashStep(e, pl, from, c, sprites, dashSt, el);
      },
      onHit: () => this.infernoImpact(el === 'default' ? from : c), // DEFAULT: golpea desde donde está
    });
    // en red: el rival ve la misma cinemática (desde dónde sale, a dónde llega y cuánto dura la parte congelada)
    // `power`: poder del INFERNO elegido, para que el rival vea la misma bola (el servidor reenvía `data` tal cual)
    this.m.net?.sendAction('inferno-cine', { x: from.x, y: from.y, tx: c.x, ty: c.y, ms: INFERNO_CINE.hitAtMs, power: getProfile().inferno });
  }
  /**
   * Desplazamiento fantasma del INFERNO DRIVE (compartido por la cinemática propia y por la del rival en red):
   * muy rápido pero visible, a velocidad constante (sombras repartidas por el camino) y sin teletransporte;
   * llega un poco antes del impacto. `st.sound`: el sonido y el inicio de las sombras salen una sola vez.
   */
  infernoDashStep(e: number, a: Actor, from: { x: number; y: number }, to: { x: number; y: number }, sprites: Phaser.GameObjects.Sprite[], st: { sound: boolean; flashed?: boolean; b0?: { x: number; y: number } }, el: InfernoElement = 'fire') {
    const D = INFERNO.dash;
    // RAYO: sin sombras. El cuerpo se carga de electricidad (brillante, con rayos) en su sitio y luego viaja como un
    // destello-rayo hasta la pelota; allí golpea con la pose de la ULTI de siempre
    // LUZ: igual que el RAYO (sin sombras, se teletransporta) pero todo blanco, con partículas blancas y sin electricidad
    // SOMBRA: lo mismo en oscuridad (cuerpo negro, sombras que irradian, estela oscura)
    if (el === 'lightning' || el === 'light' || el === 'shadow') {
      const light = el === 'light' || el === 'shadow';
      const anchor = () => {
        const f = project(a.x, a.y);
        return { x: f.sx, y: f.sy, headY: this.m.headPos(a).y };
      };
      if (!st.sound) {
        st.sound = true;
        infernoSound.dash(this.m);
        lightningBodyFx(this.m, anchor, D.toMs - D.fromMs + 450, a.ch, undefined, el === 'shadow' ? 'shadow' : light ? 'light' : false);
      }
      const u = Math.min(1, (e - D.fromMs) / (D.toMs - D.fromMs - 120));
      if (u < 0.5) {
        a.x = from.x;
        a.y = from.y;
      } else {
        if (!st.flashed) {
          st.flashed = true;
          const pa = project(from.x, from.y);
          const pb = project(to.x, to.y);
          const head = pa.sy - this.m.headPos(a).y;
          (el === 'shadow' ? shadowDashFlash : light ? lightDashFlash : lightningDashFlash)(this.m, pa.sx, pa.sy, pb.sx, pb.sy, pa.s, head);
        }
        a.x = to.x;
        a.y = to.y;
      }
      this.m.view.renderActors();
      return;
    }
    // ULTI DEFAULT: el mismo avance rápido hasta la pelota, pero SIN sombras de colores (la Default no lleva tanto estilo)
    const plain = el === 'default';
    if (!st.sound) {
      st.sound = true;
      infernoSound.dash(this.m);
      if (!plain) this.m.ghosts.begin(D.toMs - D.fromMs - 120);
    }
    const u = Math.min(1, (e - D.fromMs) / (D.toMs - D.fromMs - 120));
    if (plain) {
      // ULTI DEFAULT: el personaje queda en su sitio y es la
      // PELOTA (congelada) la que llega a él, con el mismo recorrido: queda igual de cerca de la raqueta que antes al llegar él
      const s = this.m.ball.s;
      st.b0 ??= { x: s.x, y: s.y };
      s.x = st.b0.x + (from.x - to.x) * u;
      s.y = st.b0.y + (from.y - to.y) * u;
      this.m.ball.render(0);
      a.x = from.x;
      a.y = from.y;
      this.m.view.renderActors();
      return;
    }
    a.x = from.x + (to.x - from.x) * u;
    a.y = from.y + (to.y - from.y) * u;
    this.m.view.renderActors();
    // 4 sombras en posiciones anteriores reales (solo mientras se desplaza; luego se quedan y se desvanecen)
    if (u < 1) this.m.ghosts.record(sprites[0], a.ch.depth);
    else this.m.ghosts.end(Math.max(0, INFERNO_CINE.hitAtMs - e) + 60); // enteras hasta el impacto; luego se desvanecen
  }
  /** Impacto de INFERNO DRIVE: golpe único, consumo de la carga y efectos. */
  infernoImpact(c: { x: number; y: number }) {
    const pl = this.m.player;
    pl.x = c.x;
    pl.y = c.y;
    pl.ch.setCharging(false); // suelta la pose de espera: el golpe sigue desde la raqueta atrás
    this.m.ghosts.end();
    if (this.m.phase !== 'rally' || this.m.lastHitter === 'player') {
      pl.ch.infernoRelease();
      this.m.inferno.abort();
      return;
    }
    this.m.inferno.phase = 'SPECIAL_IMPACT';
    this.infernoPending = true;
    try {
      this.m.hitsCtl.playerHit();
    } finally {
      this.infernoPending = false;
    }
    this.m.inferno.consume();
    this.m.shot.setInfernoFlight(true);
    this.m.smashBtn.setArmed(false);
    this.m.smashBtn.setInferno(false);
    this.m.smashBtn.setMeter(0, INFERNO.pointsToCharge);
    const s = this.m.ball.s;
    const b = project(s.x, s.y, s.z);
    // la bola es la del poder elegido en PERSONALIZACIÓN (sin elegir: la del personaje, Mai = hielo)
    this.m.shot.setInfernoEl(getProfile().inferno);
    this.m.fire.setElement(this.m.shot.infernoEl);
    // METEORO (su golpe final): sin la hoja de la ULTI de fuego; el contacto de energía roja
    if (this.m.shot.infernoEl === 'apocalipsis') apocalypseContactFx(this.m, b.sx, b.sy, b.s);
    else infernoImpactFx(this.m, b.sx, b.sy, b.s, this.m.shot.infernoEl);
    infernoShake(this.m);
    infernoSound.impact(this.m, this.m.shot.infernoEl);
    this.m.ball.quietFx = true; // la pelota es ahora la esfera de fuego (sin estela propia)
    this.m.shot.setInfernoBounced(false); // su primer bote tendrá explosión de fuego
  }
  /**
   * INFERNO DRIVE del rival visto desde aquí: concentración congelada, desplazamiento con sombras hasta el punto de
   * contacto y reanudación al golpear (misma cinemática y mismas sombras: fx/SmashCinematic.ts + fx/InfernoFx.ts).
   */
  netRemoteInfernoCine(d: ActionMsg['data']) {
    if (this.m.cineLock || this.m.phase === 'over') return;
    const from = this.m.netRemotePowers.netBotPos(d?.x, d?.y);
    const to = this.m.netRemotePowers.netBotPos(d?.tx, d?.ty);
    if (!from || !to) return;
    const bt = this.m.bot;
    this.m.netRemotePowers.netBotSnap(from);
    this.m.netRemotePowers.setNetDeferred([]);
    this.m.netRemotePowers.setNetRemoteCine(true);
    // misma pose de espera que en su teléfono (hoja del INFERNO) o, sin ella, la guardia de siempre
    if (!bt.ch.infernoHold()) bt.ch.setCharging(true);
    const sprites = spritesIn(bt.ch);
    const D = INFERNO.dash;
    const dashSt = { sound: false };
    infernoSound.charge(this.m);
    // aspecto de SU poder (llega con 'inferno-cine'; si no, el de su personaje): mirada, energía de la carga y sombras
    const el = infernoElementFor(this.m.vsOpp?.skin, this.netRivalInferno);
    // la franja con SUS ojos, igual que la ve él (necesita su imagen cargada: preload)
    const gazeSkin = this.m.skinOf(bt); // 2v2: el compañero y cada bot con SUS ojos
    showInfernoGaze(this.m, INFERNO_CINE.hitAtMs - GAZE_END_BEFORE_HIT_MS, this.m.smashImpact.gazeY(), gazeSkin, el);
    this.m.ghosts.setLook(INFERNO_LOOK[el].ghostTint, INFERNO_LOOK[el].ghostRamp, this.m.doubles);
    this.m.cine.start({
      profile: infernoCine(el),
      freeze: this.m.net2 ? this.m.freezeSprites() : [...sprites, ...spritesIn(this.m.player.ch)],
      executor: sprites,
      leadMs: 0,
      focus: () => this.m.smashImpact.cineFocus(bt),
      onCancel: () => {
        bt.ch.infernoRelease();
        bt.ch.setCharging(false);
        this.m.ghosts.clear();
        this.m.netRemotePowers.netEndRemoteCine(true);
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - INFERNO_PRE_MS) bt.ch.infernoPre();
        if (e < D.fromMs) return;
        this.infernoDashStep(e, bt, from, to, sprites, dashSt, el);
      },
      onHit: () => {
        const at = el === 'default' ? from : to; // DEFAULT: no avanzó
        bt.x = at.x;
        bt.y = at.y;
        if (this.m.net2) this.m.netRemotePowers.netPlaceRemote(bt, at.x, at.y);
        else {
          if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x: at.x, y: at.y };
          this.m.netRival.netAnchor(at.x, at.y);
        }
        bt.ch.setCharging(false); // suelta la pose de espera: su golpe sigue desde la raqueta atrás
        this.m.ghosts.end();
        this.m.netRemotePowers.netEndRemoteCine();
      },
    });
  }
}

