/**
 * TEMA: los BOTONES EXTRA del partido: AUTO (makeAutoButton, autoTick, autoMoveVector: el personaje juega solo), RENDIRSE
 *       (makeSurrenderIcon, openSurrender, closeSurrender, surrender), cambio de personaje del nivel 9 (makeSkinSwapButton,
 *       toggleSkinPicker) y los botones de PRUEBA (makeTestButton / devSkyTest, makeSkyMeButton / devSkyMeTest: ¡A LAS ESTRELLAS!).
 * NO HACE: los botones de habilidades y de saque (los crea setup/MatchSetupCtl); mostrarlos u ocultarlos (árbitro m.ui, grupo
 *          'base' y 'tests'); los golpes (AUTO pide el golpe a rally/HitsCtl como un toque).
 * ESTADO PROPIO (private): autoAimAt, autoGap, autoServeT, autoContactT, autoChargeWant, autoAbilFor (lo que AUTO decidió).
 * ESCRIBE COMPARTIDO: m.autoPlay, m.paused (rendirse), m.skinSwapping, m.skinPicker, m.motion (AUTO), estado de las pruebas.
 * LEE: m.phase, m.ball, m.player, m.serveCtl, m.tutorial / guide, perfil del jugador.
 * ETAPA del cuadro: autoTick corre en la etapa del jugador (lo llama la escena); lo demás, al tocar los botones.
 * CASOS: usuario ✔ · rival bot ✔ (pruebas solo contra el bot) · rival online: AUTO y rendirse ✔.
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { HIT_MAX_Z, NET_X, SHOT_SPEED } from '../../../config';
import { aimShot, stepBall } from '../../../objects/Ball';
import { CATALOG } from '../../../characters/catalog';
import { tutorialSkinSwap } from '../../../domain/tutorialSkinSwap';
import { homeY as doublesHomeY } from '../../../ai/doublesPositioning';
import { BUTTON_ART } from '../../../ui/buttonArt';
import { showConfirm } from '../../../ui/ConfirmDialog';
import { getPlayer } from '../../../domain/playerStore';
import { passiveOf } from '../../../domain/characterPassives';
import { C } from '../../../ui/theme';
import { project } from '../../../view/projection';
import { powerImpactFx } from '../../../fx/ImpactFx';
import { stopMotion } from '../../../logic/PlayerMotion';
import { LAT_C, P_X, clamp } from '../constants';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';
import { tutFlags } from '../tutorial/tutFlags';

export class ExtraButtonsCtl {
  constructor(private readonly m: MatchScene) {}
  private autoAimAt = 0;
  private autoGap = 0;
  private autoServeT = 0;
  /** s hasta el punto de golpeo previsto (−1 = no hay) y si cargará el golpe de esta pelota */
  private autoContactT = -1;
  private autoChargeWant = false;
  /** ya decidió habilidades para la pelota actual del rival (una vez por pelota) */
  private autoAbilFor = false;

  // ---------------------------------------------------------------- PRUEBA (botón bajo AUTO, solo contra el bot)
  /**
   * Botón de PRUEBA (matraz, bajo AUTO): simula "ULTI + ESPECIAL" para ver ¡A LAS ESTRELLAS! sin tener que lograrlo
   * jugando. No aparece en partidos online.
   */
  makeTestButton() {
    const R = 26;
    const c = this.m.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.m.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x6a2a9a).fillCircle(0, 5, R);
    g.fillStyle(0x9b5cff).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -11, 30, 10);
    // matraz de laboratorio (icono de "prueba")
    g.fillStyle(0xffffff, 1).fillRect(-4, -14, 8, 9);
    g.fillStyle(0xffffff, 1).fillTriangle(-4, -6, 4, -6, 13, 12).fillTriangle(-4, -6, -13, 12, 13, 12);
    g.fillStyle(0x46e8a0, 1).fillTriangle(-9, 5, 9, 5, 12, 11).fillTriangle(-9, 5, -12, 11, 12, 11);
    g.lineStyle(2, C.outline, 1).strokeRect(-4, -14, 8, 9);
    c.add(g);
    c.setSize(R * 2 + 14, R * 2 + 14).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.m.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      this.devSkyTest();
    });
    if (this.m.net) c.setVisible(false); // en red rompería la sincronía con el otro teléfono
    return c;
  }

  /**
   * PRUEBA de ¡A LAS ESTRELLAS!: 1) el rival recibe tu ULTI (impacto, aturdido sin raqueta, raqueta al suelo);
   * 2) ~1,3 s después le mandas tu ESPECIAL directo → sale volando al cielo y es tu punto.
   */
  devSkyTest() {
    if (this.m.net || this.m.phase === 'over' || this.m.phase === 'intro' || this.m.cineLock || this.m.duel) return;
    const bt = this.m.bot;
    const pl = this.m.player;
    // punto en juego (aunque estuviera en el saque)
    this.m.remateCtl.endRemate();
    this.m.state.setPhase('rally', 'devSkyTest');
    this.m.state.setServing(false, 'devSkyTest');
    this.m.serveCtl.state = 'SERVE_RESULT';
    this.m.serveFlow.setServeClock(0);
    this.m.serveCountdown.hide();
    this.m.board?.setInfo(null);
    this.m.serveFlow.setServeUi(false);
    // 1) ULTI recibida por el rival
    const feet = project(bt.x, bt.y);
    powerImpactFx(this.m, 'inferno', feet.sx, feet.sy - 40 * feet.s, feet.s, this.m.shot.infernoEl);
    bt.stun = 2.6; // quieto hasta que llegue el ESPECIAL
    bt.ch.impactStun('inferno', 2600, false);
    this.m.smashImpact.ultiStunOn(bt, 2600);
    this.m.racketCtl.loseRacket(bt);
    const h = this.m.headPos(bt);
    this.m.popText(h.x, h.y - 10, 'PRUEBA: ULTI', '#c9a4ff', 26);
    // 2) tu ESPECIAL directo al rival
    this.m.time.delayedCall(1300, () => {
      if (this.m.phase !== 'rally' || !bt.racket || bt.launched) return;
      const s = this.m.ball.s;
      s.x = pl.x + 20;
      s.y = pl.y;
      s.z = 60;
      this.m.lastHitter = 'player';
      this.m.state.setBounces(0, 'devSkyTest');
      this.m.shot.setInfernoFlight(false);
      this.m.smashImpact.setSmashFlight(this.m.smashEl);
      this.m.ball.setPower(true);
      this.m.ball.setKind('normal', true);
      aimShot(s, bt.x + 40, bt.y, SHOT_SPEED * 1.6, 20);
      pl.ch.swing(true);
      const hp = this.m.headPos(pl);
      this.m.popText(hp.x, hp.y - 10, 'PRUEBA: ESPECIAL', '#c9a4ff', 26);
    });
  }

  /**
   * Botón de PRUEBA bajo AUTO (estrella roja): ¡A LAS ESTRELLAS! RECIBIDO: el rival te manda su ULTI y luego su ESPECIAL,
   * para ver cómo se ve cuando le llega al JUGADOR. Solo contra el bot (en red rompería la sincronía).
   */
  makeSkyMeButton() {
    const R = 26;
    const c = this.m.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.m.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x8a1f2a).fillCircle(0, 5, R);
    g.fillStyle(0xff4f5e).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -11, 30, 10);
    // estrella (icono de ¡A LAS ESTRELLAS!)
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 6 : 14;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r + 1 });
    }
    g.fillStyle(0xffffff, 1).fillPoints(pts, true);
    g.lineStyle(2, C.outline, 1).strokePoints(pts, true);
    c.add(g);
    c.setSize(R * 2 + 14, R * 2 + 14).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.m.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      this.devSkyMeTest();
    });
    if (this.m.net) c.setVisible(false);
    return c;
  }

  /** PRUEBA: 1) TÚ recibes la ULTI del rival (impacto, aturdido sin raqueta); 2) ~1,3 s después su ESPECIAL directo a ti → ¡A LAS ESTRELLAS! */
  devSkyMeTest() {
    if (this.m.net || this.m.phase === 'over' || this.m.phase === 'intro' || this.m.cineLock || this.m.duel) return;
    const bt = this.m.bot;
    const pl = this.m.player;
    this.m.remateCtl.endRemate();
    this.m.state.setPhase('rally', 'devSkyMeTest');
    this.m.state.setServing(false, 'devSkyMeTest');
    this.m.serveCtl.state = 'SERVE_RESULT';
    this.m.serveFlow.setServeClock(0);
    this.m.serveCountdown.hide();
    this.m.board?.setInfo(null);
    this.m.serveFlow.setServeUi(false);
    // 1) ULTI recibida por TI
    const feet = project(pl.x, pl.y);
    powerImpactFx(this.m, 'inferno', feet.sx, feet.sy - 40 * feet.s, feet.s, this.m.shot.infernoEl);
    pl.stun = 2.6; // quieto hasta que llegue su ESPECIAL
    pl.ch.impactStun('inferno', 2600, false);
    this.m.smashImpact.ultiStunOn(pl, 2600);
    this.m.racketCtl.loseRacket(pl);
    const h = this.m.headPos(pl);
    this.m.popText(h.x, h.y - 10, 'PRUEBA: ULTI DEL RIVAL', '#ff9aa4', 24);
    // 2) su ESPECIAL directo a ti (al llegarte sin raqueta, sales volando)
    this.m.time.delayedCall(1300, () => {
      if (this.m.phase !== 'rally' || !pl.racket || pl.launched) return;
      const s = this.m.ball.s;
      s.x = bt.x - 20;
      s.y = bt.y;
      s.z = 60;
      this.m.lastHitter = 'bot';
      this.m.state.setBounces(0, 'devSkyMeTest');
      this.m.shot.setInfernoFlight(false);
      this.m.smashImpact.setSmashFlight(this.m.botKit.smash);
      this.m.ball.setPower(true);
      this.m.ball.setKind('normal', true);
      aimShot(s, pl.x, pl.y, SHOT_SPEED * 1.6, 20);
      bt.ch.swing(true);
      const hb = this.m.headPos(bt);
      this.m.popText(hb.x, hb.y - 10, 'PRUEBA: ESPECIAL DEL RIVAL', '#ff9aa4', 24);
    });
  }

  /** Botón redondo AUTO (bajo los emojis): verde = encendido. */
  /**
   * PRUEBAS, tutorial nivel 9: cambia tu personaje por el siguiente del catálogo (todos, aunque no los tengas) y el
   * partido vuelve a empezar desde el P1 con él (y un rival distinto). Al terminar el partido vuelve el personaje con el que pulsaste JUGAR
   * (domain/tutorialSkinSwap.ts). Encima del oscuro de las pausas, así se puede usar siempre.
   */
  makeSkinSwapButton() {
    const R = 30;
    const c = this.m.add.container(0, 0).setScrollFactor(0).setDepth(6100);
    const g = this.m.add.graphics();
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(0x6a3fb0).fillCircle(0, 5, R);
    g.fillStyle(0x9a6bff).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -13, 34, 12);
    const font = '"Lilita One", "Arial Black", sans-serif';
    const top = this.m.add.text(0, -7, 'PJ', { fontFamily: font, fontSize: '17px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
    const name = this.m.add.text(0, 11, 'elegir', { fontFamily: font, fontSize: '12px', color: '#e6dcff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5);
    c.add([g, top, name]);
    c.setSize(R * 2 + 16, R * 2 + 16).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      if (this.m.skinSwapping) return;
      this.toggleSkinPicker();
    });
    return c;
  }
  toggleSkinPicker() {
    if (this.m.skinPicker) {
      this.m.skinPicker.destroy();
      this.m.skinPicker = undefined;
      return;
    }
    const W = this.m.scale.width;
    const H = this.m.scale.height;
    const font = '"Lilita One", "Arial Black", sans-serif';
    const p = this.m.add.container(0, 0).setScrollFactor(0).setDepth(6200);
    this.m.skinPicker = p;
    const shade = this.m.add.rectangle(W / 2, H / 2, W, H, 0x050a1c, 0.72).setInteractive();
    shade.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.toggleSkinPicker();
    });
    p.add(shade);
    const cw = Math.min(170, (W - 60) / 3);
    const chh = 92;
    const gap = 12;
    const x0 = W / 2 - cw - gap;
    const y0 = H / 2 - chh - gap + 20;
    p.add(this.m.add.text(W / 2, y0 - chh / 2 - 40, 'ELIGE PERSONAJE', { fontFamily: font, fontSize: '28px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5));
    const cur = getPlayer().equipped.skin;
    CATALOG.forEach((d, i) => {
      const x = x0 + (i % 3) * (cw + gap);
      const y = y0 + Math.floor(i / 3) * (chh + gap);
      const pas = passiveOf(d.id);
      const col = pas?.color ?? 0x4a5f99;
      const card = this.m.add.container(x, y);
      const bg = this.m.add.graphics();
      bg.fillStyle(C.outline).fillRoundedRect(-cw / 2, -chh / 2 + 4, cw, chh, 14);
      bg.fillStyle(col, 0.85).fillRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      bg.fillStyle(0xffffff, 0.18).fillRoundedRect(-cw / 2 + 6, -chh / 2 + 5, cw - 12, chh * 0.32, 10);
      if (d.id === cur) bg.lineStyle(4, 0xffffff, 1).strokeRoundedRect(-cw / 2, -chh / 2, cw, chh, 14);
      const nm = this.m.add.text(0, -12, d.name.toUpperCase(), { fontFamily: font, fontSize: '26px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 5 }).setOrigin(0.5);
      const ps = this.m.add.text(0, 20, pas?.name ?? '', { fontFamily: font, fontSize: '15px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
      card.add([bg, nm, ps]);
      card.setSize(cw, chh).setInteractive({ useHandCursor: true });
      card.on('pointerdown', (_q: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e?.stopPropagation?.();
        if (this.m.skinSwapping) return;
        if (d.id === cur) {
          this.toggleSkinPicker();
          return;
        }
        this.m.skinSwapping = true;
        tutorialSkinSwap(d.id);
        tutFlags.skipToCombo = true;
        // de nuevo desde el P1, con un rival distinto al personaje nuevo (sin el que eligió el menú)
        this.m.scene.restart({ ...this.m.initData, rivalSkin: undefined });
      });
      p.add(card);
    });
  }

  makeAutoButton() {
    const R = 30;
    const c = this.m.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.m.add.graphics();
    const txt = this.m.add.text(0, 1, 'AUTO', { fontFamily: '"Lilita One", "Arial Black", sans-serif', fontSize: '17px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5);
    const draw = () => {
      g.clear();
      g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
      g.fillStyle(this.m.autoPlay ? 0x1f8a3a : 0x2a3a66).fillCircle(0, 5, R);
      g.fillStyle(this.m.autoPlay ? 0x3ccf5a : 0x4a5f99).fillCircle(0, 0, R - 2);
      g.fillStyle(0xffffff, 0.25).fillEllipse(-4, -13, 34, 12);
    };
    draw();
    c.add([g, txt]);
    // OPACO en reposo (como EMOTES y RENDIRSE: no estorba la vista) y del todo visible al pulsarlo; con AUTO encendido queda algo más
    // visible (0,7) para que se vea que está activo
    const rest = () => (this.m.autoPlay ? 0.7 : 0.4);
    g.setAlpha(rest());
    txt.setAlpha(rest());
    c.setSize(R * 2 + 16, R * 2 + 16).setInteractive({ useHandCursor: true });
    c.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e?.stopPropagation?.();
      this.m.autoPlay = !this.m.autoPlay;
      this.autoServeT = 0;
      if (!this.m.autoPlay) stopMotion(this.m.motion);
      draw();
      this.m.tweens.killTweensOf([g, txt]);
      g.setAlpha(1);
      txt.setAlpha(1);
      this.m.tweens.add({ targets: [g, txt], alpha: rest(), delay: 1600, duration: 400 });
      this.m.tweens.add({ targets: c, scale: { from: 0.88, to: 1 }, duration: 200, ease: 'Back.easeOut' });
      const h = this.m.headPos(this.m.player);
      this.m.popText(h.x, h.y - 10, this.m.autoPlay ? 'AUTO ON' : 'AUTO OFF', this.m.autoPlay ? '#9dffb0' : '#cfe0ff', 24);
    });
    return c;
  }

  /**
   * Movimiento del AUTO (en ejes del joystick): con la pelota viniendo, va al punto donde podrá golpearla (tras el bote,
   * a altura cómoda; con la misma física stepBall); si no, vuelve al centro cerca del fondo.
   */
  autoMoveVector(): Phaser.Math.Vector2 {
    const pl = this.m.player;
    const b = this.m.ball.s;
    // al sacar se queda un momento quieto en su sitio (como una persona): si salía corriendo al instante, el otro teléfono
    // aún lo tenía en la posición de saque y se veía un salto
    if (this.m.phase === 'serve' && this.m.meServes && this.m.serveCtl.state === 'POSITIONING' && this.autoServeT < 0.6) return new Phaser.Math.Vector2();
    let tx = P_X[0] + (P_X[1] - P_X[0]) * 0.15;
    let ty = LAT_C;
    // 2v2 (online o contra bots): espera en SU mitad, no en el medio de la cancha
    const mate = this.m.doubles ? this.m.ally : null;
    if (mate) ty = doublesHomeY(pl.y, mate.y, { top: LAT_C - HALF_W, bottom: LAT_C + HALF_W });
    // el resto del saque es de quien está en el cuadro cruzado: si recibe el compañero, no va
    const mateReceives = !!mate && this.m.serving && this.m.serveReceiver === mate;
    if (this.m.phase === 'rally' && this.m.lastHitter !== 'player' && b.vx < 0 && !mateReceives) {
      const s = { ...b };
      let bounces = this.m.bounces;
      const dt = 1 / 60;
      let pick: { x: number; y: number } | null = null;
      this.autoContactT = -1;
      for (let t = 0; t < 2.5; t += dt) {
        const ev = stepBall(s, dt);
        if (ev === 'net') break;
        if (ev === 'bounce' && ++bounces >= 2) break;
        if (s.x < NET_X - 30 && s.z < HIT_MAX_Z * 0.8 && (bounces >= 1 || s.z > 40)) {
          pick = { x: s.x, y: s.y };
          this.autoContactT = t;
          if (bounces >= 1 && s.vz < 0) break; // ya botó y baja: buen punto de golpeo
        }
      }
      // 2v2: va solo si le queda más cerca que a su compañero (o si el resto es suyo); si no, cubre su mitad
      const mine = !mate || (this.m.serving && this.m.serveReceiver === pl) || (!!pick && Math.hypot(pick.x - pl.x, pick.y - pl.y) <= Math.hypot(pick.x - mate.x, pick.y - mate.y) + 10);
      if (pick && mine) {
        tx = clamp(pick.x - 15, P_X[0], P_X[1]);
        ty = clamp(pick.y, Y_MIN, Y_MAX);
      } else this.autoContactT = -1;
    }
    // cancha -> joystick: derecha = +y, arriba = hacia la red (+x)
    const vx = ty - pl.y;
    const vy = -(tx - pl.x);
    const len = Math.hypot(vx, vy);
    this.autoGap = len;
    if (len < 6) return new Phaser.Math.Vector2();
    const k = Math.min(1, len / 50) / len;
    return new Phaser.Math.Vector2(vx * k, vy * k);
  }

  /** Cada fotograma del AUTO: dirección de golpe, saque y habilidades. */
  autoTick(dt: number) {
    if (!this.m.autoPlay || this.m.paused || this.m.cineLock) return;
    const now = this.m.time.now;
    if (this.m.lessonAim) this.m.autoAim.copy(this.m.lessonAim); // el ejercicio pide esa dirección
    else if (this.m.tut.autoAimStraight()) this.m.autoAim.set(0, 0); // nivel 9, P1: golpes rectos (el rival llega siempre)
    else if (now > this.autoAimAt) {
      const r = Math.random();
      this.m.autoAim.set(r < 0.5 ? 0 : r < 0.7 ? -1 : r < 0.9 ? 1 : 0, r >= 0.9 ? (r < 0.95 ? -1 : 1) : 0);
      this.autoAimAt = now + 900;
    }
    // saque: se coloca un instante, lanza y golpea en lo alto
    if (this.m.meServes && this.m.phase === 'serve' && this.m.serveCtl.state === 'POSITIONING') {
      this.autoServeT += dt;
      if (this.autoServeT > 0.8) {
        this.autoServeT = 0;
        this.m.serveFlow.onServeButton('normal', true);
      }
    } else if (this.m.meServes && this.m.phase === 'toss' && this.m.serveCtl.state === 'AIMING' && this.m.ball.s.vz <= 0) {
      this.m.serveFlow.onServeButton(this.m.serveCtl.kind ?? 'normal');
    } else this.autoServeT = 0;
    // habilidades: una decisión por cada pelota del rival (ESPECIAL / ULTI a veces; DEFENSIVO si no llega)
    const fresh = this.m.lastHitter === 'bot' && !this.autoAbilFor;
    this.autoAbilFor = this.m.lastHitter === 'bot';
    if (fresh) this.autoChargeWant = !this.m.tut.comboLesson() && Math.random() < 0.55; // cargar este golpe (más de la mitad de las veces) // nivel 9, P1: sin cargar
    if (fresh && this.m.phase === 'rally' && !this.m.serveLock && !this.m.tut.comboLesson()) { // (02-12-2026, usuario) nivel 9, P1: peloteo simple, sin habilidades
      // ULTI cargada: la arma SIEMPRE (prueba su cinemática, la raqueta perdida y el aturdido del rival);
      // si no, ESPECIAL a veces
      if (this.m.smashBtn.inferno && this.m.smashBtn.ready && !this.m.inferno.armed) this.m.smashBtn.tryActivate();
      else if (!this.m.smashBtn.inferno && this.m.smashBtn.ready && !this.m.smashImpact.smashArmed && Math.random() < 0.35) this.m.smashBtn.tryActivate();
    }
    // golpe cargado: ya colocado y con la pelota a ~0,2–1,4 s, empieza a cargar (sale al contacto, como el tuyo)
    if (
      this.autoChargeWant &&
      !this.m.charging &&
      this.m.phase === 'rally' &&
      this.m.lastHitter === 'bot' &&
      !this.m.smashImpact.smashArmed &&
      !this.m.inferno.armed &&
      this.autoGap < 14 &&
      this.autoContactT >= 0.2 &&
      this.autoContactT <= 1.4 &&
      this.m.chargeCtl.unlocked('charge')
    ) {
      this.autoChargeWant = false;
      this.m.chargeCtl.toggleCharge();
    }
    // solo si la pelota es SUYA (en el 2v2, lejos de su mitad por ir a cubrir no es motivo para el DEFENSIVO)
    if (!this.m.tut.comboLesson() && this.m.phase === 'rally' && this.m.lastHitter === 'bot' && !this.m.serveLock && this.autoContactT >= 0 && this.autoGap > 150 && this.m.dashBtn.ready && !this.m.userDef.dashRun && !this.m.shot.dashHit) { // (02-12-2026) nivel 9, P1: sin DEFENSIVO (adelantaba la pausa del COMBO)
      this.m.dashBtn.tryActivate();
    }
  }

  // ---------------------------------------------------------------- rendirse
  /** Icono de bandera blanca (arriba a la derecha). */
  makeSurrenderIcon() {
    const c = this.m.add.container(0, 0).setScrollFactor(0).setDepth(5600);
    const g = this.m.add.graphics();
    const R = 30;
    g.fillStyle(C.outline).fillCircle(0, 4, R + 6);
    g.fillStyle(C.greyDark).fillCircle(0, 5, R);
    g.fillStyle(C.grey).fillCircle(0, 0, R - 2);
    g.fillStyle(0xffffff, 0.3).fillEllipse(-4, -13, 34, 12);
    // mástil + bandera blanca
    g.fillStyle(C.outline).fillRoundedRect(-13, -19, 7, 40, 3);
    g.fillStyle(0xe8e8f0).fillRect(-11, -17, 3, 36);
    g.fillStyle(C.outline).fillPoints(
      [new Phaser.Math.Vector2(-9, -20), new Phaser.Math.Vector2(17, -14), new Phaser.Math.Vector2(13, -5), new Phaser.Math.Vector2(18, 4), new Phaser.Math.Vector2(-9, 2)],
      true,
    );
    g.fillStyle(0xffffff).fillPoints(
      [new Phaser.Math.Vector2(-7, -16), new Phaser.Math.Vector2(12, -12), new Phaser.Math.Vector2(9, -5), new Phaser.Math.Vector2(13, 1), new Phaser.Math.Vector2(-7, -1)],
      true,
    );
    // con la imagen del botón (BUTTON_ART.surrender): OPACO en reposo (no estorba la vista) y se aclara del todo al pulsarlo
    // (el diálogo de RENDIRSE se abre; el botón vuelve a su opacidad al rato). Sin la imagen, el dibujo de siempre.
    let art: Phaser.GameObjects.Image | null = null;
    if (this.m.textures.exists(BUTTON_ART.surrender.key)) {
      g.destroy();
      art = this.m.add.image(0, 0, BUTTON_ART.surrender.key).setDisplaySize(R * 2 + 12, R * 2 + 12).setAlpha(0.4);
      c.add(art);
    } else c.add(g);
    c.setSize(R * 2 + 16, R * 2 + 16);
    c.setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      this.m.tweens.add({ targets: c, scale: { from: 0.85, to: 1 }, duration: 250, ease: 'Back.easeOut' });
      if (art) {
        this.m.tweens.killTweensOf(art);
        art.setAlpha(1);
        this.m.tweens.add({ targets: art, alpha: 0.4, delay: 1600, duration: 400 });
      }
      this.openSurrender();
    });
    return c;
  }

  openSurrender() {
    if (this.m.tutorial || this.m.paused || this.m.phase === 'over' || this.m.cineLock) return;
    if (!this.m.net) {
      this.m.paused = true;
      this.m.time.paused = true;
    }
    this.m.joy.release();
    this.m.joy.enabled = false;

    // diálogo (diseño en ui/ConfirmDialog.ts): RENDIRSE se habilita tras 6 s de cuenta atrás
    this.m.dialog = showConfirm(this.m, {
      title: '¿RENDIRSE?',
      message: '¿Seguro que quieres rendirte?',
      detail: 'El partido contará como derrota',
      confirmLabel: 'RENDIRSE',
      cancelLabel: 'SEGUIR',
      onConfirm: () => this.surrender(),
      onCancel: () => this.closeSurrender(),
      lockSeconds: 6,
      depth: 8000,
    });
  }

  closeSurrender() {
    this.m.dialog.forEach((o) => o.destroy());
    this.m.dialog = [];
    this.m.paused = false;
    this.m.time.paused = false;
    this.m.joy.enabled = true;
  }

  surrender() {
    this.closeSurrender();
    this.m.net?.leave(); // el rival gana por abandono
    this.m.pointsCtl.endMatch(false, true);
  }
}
