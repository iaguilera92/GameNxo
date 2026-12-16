/**
 * TEMA: DEFENSA DEL PERRO (DEFENSIVO de la mascota; paso 9): la mascota corre a la pelota, la devuelve y vuelve con su dueño (startDogDef,
 *       dogCanReach, playDogDef, dogShot, dogReturn, tickDogDef, endDogDef), y la del rival online ('defensive' de la mascota: netRemoteDog).
 *       Movido tal cual desde MatchScene.ts.
 * NO HACE: la mascota de siempre (renderPet / renderPetFollower siguen en la escena: preguntan dogDef y llaman a tickDogDef por reenvío), el
 *          DASH (updateDashHit llama a dogReturn por reenvío), el vigilante de la pelota (ballWatchdog no es de este poder).
 * ESTADO PROPIO (private): ninguno; público (la escena lo lee por reenvío): dogDef (la carrera en curso).
 * ESCRIBE COMPARTIDO: la pelota en su golpe, la mascota (sprite, posición), m.dashHit; la red ('defensive').
 * LEE: m.player, m.ball, la mascota equipada (getProfile), m.net…
 * ETAPA del cuadro: la de la mascota (renderPetFollower -> tickDogDef). CICLO: por uso.
 * CASOS: usuario ✔ · rival bot — (no lo usa) · rival online ✔ (netRemoteDog: su mascota hace lo mismo en tu pantalla).
 */
import type { MatchScene } from '../../MatchScene';
import Phaser from 'phaser';
import { COURT, NET_X, SHOT_SPEED } from '../../../config';
import { type BallState, aimShot } from '../../../objects/Ball';
import { playServeImpact } from '../../../fx/shotFx';
import { getProfile } from '../../../logic/Profile';
import { isMascotaId, petArt, petDefReady } from '../../../mascotas/mascotaArt';
import { DOG_DEF_PJ, dogDefHitMs, dogDefLayout, dogDefPose, dogDefRunMs, petDashFx } from '../../../mascotas/mascotaArt';
import { petOfDefensive } from '../../../domain/defensivePowers';
import type { MascotaId } from '../../../domain/player';
import { VIEW, project } from '../../../view/projection';
import { SMASH_CINE, spritesIn } from '../../../fx/SmashCinematic';
import type { ActionMsg } from '../../../net/protocol';
import { mirrorX, mirrorY } from '../../../net/mirror';
import { sfx } from '../../../fx/sfx';
import { LAT_C, P_X, DASH_BACK_REACH, B_X, rand, clamp, PET_SIDE_Y, PET_MATCH_K, PET_MATCH_H, PET_FRAME_VIS_H, DOG_DEF_FX } from '../constants';
import { HALF_W, Y_MIN, Y_MAX } from '../lane';

export class DogDefenseCtl {
  constructor(private readonly m: MatchScene) {}
  /**
   * (usuario) EMBESTIDA del PERRO en curso (la tuya: 'player'; la del rival online: 'bot'). Partido congelado (cine) mientras corre y salta;
   * tras el cabezazo terminan sus cuadros con el partido ya en marcha. `t0` = performance.now() al empezar (tiempo real).
   */
  dogDef: { who: 'player' | 'bot'; pet: MascotaId; spr: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse; from: { x: number; y: number }; ball: { x: number; y: number; z: number }; runMs: number; t0: number; sfxOn?: boolean } | null = null;
  /**
   * (usuario) EMBESTIDA, el DEFENSIVO del PERRO: como el FLASH, si la pelota ya está en tu campo y al alcance se congela la jugada al momento;
   * si no, espera a que llegue (dashHit.dog) y entonces se congela. Sin ESPECIAL ni ULTI del rival en juego (esas las devuelve tu raqueta).
   */
  startDogDef(): boolean {
    if (this.m.serveBlocked(this.m.player) || this.m.rallyForcedShot || this.m.ball.power || this.m.shot.infernoFlight) return false;
    if (!petDefReady(this.m, petOfDefensive(getProfile().defensive))) return false;
    const plan = this.m.dashPlan(0.05);
    if (!plan) return false;
    this.m.stopCharge();
    // (usuario) empieza cuando la pelota ya botó en tu campo; si aún no, espera al punto previsto (tras el bote)
    if (this.m.bounces >= 1 && this.dogReturn()) return true;
    this.m.shot.dashHit = { ...plan, elapsed: 0, dog: true };
    return true;
  }
  /** La pelota está donde el perro puede devolverla: en tu campo, viniendo hacia ti y a altura de golpe. */
  private dogCanReach(b: BallState) {
    return b.vx < 0 && b.x <= NET_X - 30 && b.x >= P_X[0] - DASH_BACK_REACH && b.y >= Y_MIN - 30 && b.y <= Y_MAX + 30 && b.z <= this.m.defensiveMaxZ();
  }
  /** Congela la jugada y lanza la EMBESTIDA (tu perro sale de tu lado). El rival online ve lo mismo ('defensive' kind 'perro'). */
  dogReturn(): boolean {
    if (this.m.cineLock || this.m.phase !== 'rally' || this.m.serving || this.m.ball.power || this.m.shot.infernoFlight) return false;
    const b = this.m.ball.s;
    if (!this.dogCanReach(b)) return false;
    const pl = this.m.player;
    const mine = this.m.petOf('player')?.pos;
    const from = mine ? { ...mine } : { x: clamp(pl.x, P_X[0], P_X[1]), y: clamp(pl.y + PET_SIDE_Y, Y_MIN - 20, Y_MAX + 60) };
    const ball = { x: b.x, y: b.y, z: b.z };
    const pet = petOfDefensive(getProfile().defensive) ?? 'perro';
    const runMs = dogDefRunMs(Math.hypot(ball.x - from.x, ball.y - from.y), pet);
    this.m.stopCharge();
    // (09-12-2026) kind 'perro' para todas las mascotas (así lo entienden las versiones anteriores); `pet` dice cuál
    this.m.net?.sendAction('defensive', { kind: 'perro', pet, x: from.x, y: from.y, bx: ball.x, by: ball.y, bz: ball.z, run: runMs });
    this.playDogDef('player', pet, from, ball, runMs, { hit: () => this.dogShot() });
    return true;
  }
  /** El cabezazo: devolución normal (sin carga ni poder) hacia el fondo del rival; cuenta como DEFENSIVO (recordHit). */
  private dogShot() {
    if (this.m.phase !== 'rally' || this.m.lastHitter === 'player' || this.m.serving) return;
    this.m.hitDbg?.why('perro');
    const s = this.m.ball.s;
    this.m.timing.clear();
    this.m.stopCharge();
    const tgx = NET_X + (COURT.right - NET_X) * rand(0.55, 0.85);
    const tgy = LAT_C + rand(-0.6, 0.6) * (HALF_W - 30);
    s.z = Math.max(s.z, 20);
    aimShot(s, tgx, tgy, SHOT_SPEED * 1.1, 12);
    this.m.ball.setPower(false);
    this.m.ball.setKind('normal');
    if (this.m.net) this.m.shot.netHit = { charged: false, overhead: false, volley: false };
    this.m.recordHit('player', true);
    this.m.state.setBounces(0, 'DogDefenseCtl.dogShot');
    this.m.ai.onPlayerHit(false);
    sfx(this.m, 'golpe-fuerte', 0.7);
  }
  /** EMBESTIDA del rival online: su perro (de su lado, mirando a la derecha) hace lo mismo con el partido congelado; su golpe llega con game:hit. */
  netRemoteDog(d: ActionMsg['data']) {
    if (this.m.cineLock || this.m.phase !== 'rally' || this.m.duel) return;
    const pet: MascotaId = isMascotaId(d?.pet) ? d.pet : 'perro';
    if (!petDefReady(this.m, pet)) return;
    const n = [d?.x, d?.y, d?.bx, d?.by, d?.bz].map(Number);
    if (!n.every(Number.isFinite)) return;
    const [x, y, bx, by, bz] = n;
    const runMs = clamp(Number(d?.run) || 400, 200, 1700);
    this.m.netDeferred = [];
    this.m.netRemoteCine = true;
    this.playDogDef('bot', pet, { x: mirrorX(x), y: mirrorY(y) }, { x: mirrorX(bx), y: mirrorY(by), z: clamp(bz, 0, 400) }, runMs, {
      // su golpe (defensivo) no hace el golpe de raqueta del rival: lo dio el perro
      hit: () => {
        this.m.netFlashSwing = { actor: this.m.bot, at: performance.now() };
        this.m.netEndRemoteCine();
      },
      cancel: () => this.m.netEndRemoteCine(true),
    });
  }
  /** Crea el perro de la EMBESTIDA y congela el partido hasta el cabezazo (SmashCinematic sin efectos: solo los sprites del perro). */
  private playDogDef(who: 'player' | 'bot', pet: MascotaId, from: { x: number; y: number }, ball: { x: number; y: number; z: number }, runMs: number, cb: { hit: () => void; cancel?: () => void }) {
    this.endDogDef();
    const spr = this.m.add.sprite(0, 0, petArt(pet).dash, 0).setOrigin(0.5, 1);
    const shadow = this.m.add.ellipse(0, 0, 10, 4, 0x000000, 0.3);
    this.dogDef = { who, pet, spr, shadow, from, ball, runMs, t0: performance.now() };
    // el que te sigue sale corriendo: no se ve mientras dura (con el partido congelado renderPetFollower no lo oculta)
    const follow = this.m.petOf(who); // (10-12-2026) también la del rival online
    follow?.spr.setVisible(false);
    follow?.shadow?.setVisible(false);
    this.tickDogDef();
    const hitMs = dogDefHitMs(runMs, pet);
    const bs = project(ball.x, ball.y, ball.z);
    // (usuario) con la pelota quieta: penumbra (solo se ven los personajes, la mascota y la pelota) y la cámara se ACERCA a la pelota y vuelve a
    // alejarse justo al cabezazo (curva seno: 0 → 1 → 0). Al terminar, la cámara queda exactamente como estaba
    const cam = this.m.cameras.main;
    const cam0 = { zoom: cam.zoom, x: cam.scrollX, y: cam.scrollY };
    const restoreCam = () => {
      cam.setZoom(cam0.zoom);
      cam.scrollX = cam0.x;
      cam.scrollY = cam0.y;
    };
    // (08-12-2026, usuario: "el personaje también debe correr a la pelota") como los demás DEFENSIVOS, tu personaje corre con la mascota y queda JUNTO
    // a la pelota (a su izquierda: la mascota, en la pelota, sigue a su derecha) y ahí sigue tras la devolución. Sin ventaja de posición
    // (09-12-2026, online) el rival online ve lo MISMO: su personaje (aquí `bot`) corre junto a la pelota, en espejo (antes se quedaba quieto y al
    // terminar la cinemática aparecía de golpe allí con su posición de red)
    // (10-12-2026, usuario: "en el partido va mucho más rápido y usa otros sprites") IGUAL que EN ACCIÓN de PERSONALIZAR (powerDemo.execDog):
    // su CARRERA NORMAL (setMoving, no el sprint del DASH) a velocidad fija DOG_DEF_PJ.speed con la animación más lenta (DOG_DEF_PJ.anim); se
    // para al llegar o al golpear la mascota y queda en reposo, al lado de la pelota (DOG_DEF_PJ.back) del lado del que venía. El rival, en espejo
    const pl = who === 'player' ? this.m.player : this.m.bot;
    const plFrom = { x: pl.x, y: pl.y };
    const plSide = Math.sign(ball.y - pl.y) || 1;
    const plTo = who === 'player'
      ? { x: clamp(ball.x - DOG_DEF_PJ.ahead, P_X[0], P_X[1]), y: clamp(ball.y - plSide * DOG_DEF_PJ.back, Y_MIN, Y_MAX) }
      : { x: clamp(ball.x + DOG_DEF_PJ.ahead, B_X[0], B_X[1]), y: clamp(ball.y - plSide * DOG_DEF_PJ.back, Y_MIN, Y_MAX) };
    const plDist = Math.hypot(plTo.x - plFrom.x, plTo.y - plFrom.y);
    const plRun = plDist > 6;
    // (15-12-2026, usuario: "tras un duelo en la red la mascota devolvió y el personaje no la siguió") llega SIEMPRE junto a la pelota antes del golpe de la
    // mascota (como el DASH, que te deja donde devuelves): si a su velocidad no alcanzaba, corre más rápido para llegar a tiempo
    const plRunMs = Math.max(1, Math.min((plDist / DOG_DEF_PJ.speed) * 1000, hitMs - 40));
    const plDir = Math.sign(plTo.y - plFrom.y) || 1;
    const plSprites = spritesIn(pl.ch);
    const plAnimRate = (r: number) => plSprites.forEach((sp) => sp.anims && (sp.anims.timeScale = r));
    let plWalking = plRun;
    const stopPl = () => {
      if (!plWalking) return;
      plWalking = false;
      pl.ch.setMoving(false, 0);
      plAnimRate(1);
    };
    if (plRun) {
      pl.ch.setReady(false);
      pl.ch.setMoving(true, plDir);
      plAnimRate(DOG_DEF_PJ.anim);
    }
    const placePl = (ms: number) => {
      if (!plRun) return;
      const k = Math.min(1, ms / plRunMs);
      pl.x = plFrom.x + (plTo.x - plFrom.x) * k;
      pl.y = plFrom.y + (plTo.y - plFrom.y) * k;
      pl.snapVis = undefined;
      this.m.renderActorPose(pl);
      if (k >= 1) stopPl();
    };
    this.m.legendFade = false;
    this.m.cine.start({
      profile: { ...SMASH_CINE, durationMs: hitMs, hitAtMs: hitMs },
      drawFx: false,
      freeze: plRun ? this.m.freezeSprites().filter((sp) => !plSprites.includes(sp)) : this.m.freezeSprites(),
      executor: [],
      leadMs: 0,
      focus: () => ({ x: bs.sx, y: bs.sy, s: bs.s, depth: spr.depth, racketX: bs.sx, racketY: bs.sy }),
      onFrame: (e) => {
        this.tickDogDef();
        placePl(e);
        this.m.energyCine.drawDark(DOG_DEF_FX.dark, 0.016);
        const k = Math.sin(Math.PI * clamp(e / hitMs, 0, 1));
        cam.setZoom(cam0.zoom * (1 + DOG_DEF_FX.zoom * k));
        cam.scrollX = cam0.x + (bs.sx - this.m.scale.width / 2 - cam0.x) * DOG_DEF_FX.center * k;
        cam.scrollY = cam0.y + (bs.sy - this.m.scale.height / 2 - cam0.y) * DOG_DEF_FX.center * k;
      },
      onHit: () => {
        restoreCam();
        placePl(plRunMs); // (15-12-2026) ya junto a la pelota (aunque un cuadro lento no lo haya dejado allí); antes de anclar su posición de red
        // (09-12-2026, log online: el rival "se teletransporta" 265-305 px al terminar su DEFENSIVO de mascota) durante la cinemática no llegan estados suyos: al
        // acabar, la interpolación lo devolvía al sitio de ANTES de correr. Su posición de red pasa a ser donde quedó junto a la pelota (como el DESTELLO / RELÁMPAGO)
        if (who === 'bot' && this.m.net && !this.m.net2) {
          this.m.netAnchor(pl.x, pl.y);
          if (this.m.netRemote) this.m.netRemote = { ...this.m.netRemote, x: pl.x, y: pl.y, moving: false };
        }
        stopPl(); // (como EN ACCIÓN) al golpear la mascota se queda quieto donde está
        this.m.legendFade = true; // la penumbra se va sola (update)
        // el cabezazo: el impacto del SMASH normal (sprite del saque) y la pelota sale con la estela algo más ancha que un golpe normal
        // (usuario: "no veo bien el impacto") el del saque, más grande y por encima de todo; sin su hoja, el impacto de siempre
        if (!playServeImpact(this.m, bs.sx, bs.sy, 1, bs.s, who === 'player', DOG_DEF_FX.impact)) this.m.smashHitImpact(ball.x, ball.y, ball.z);
        cb.hit();
        this.m.ball.setImpactTrail(DOG_DEF_FX.trail, 0xffffff);
        this.m.time.delayedCall(40, () => this.m.ball.setImpactTrail(DOG_DEF_FX.trail, 0xffffff)); // (el golpe del rival online llega después y pondría la suya)
      },
      onCancel: () => {
        restoreCam();
        stopPl();
        this.m.legendFade = true;
        this.endDogDef();
        cb.cancel?.();
      },
    });
  }
  /**
   * Cada fotograma de la EMBESTIDA: carrera en bucle (perro-dash) desde su sitio hasta quedar con la cabeza en la pelota y el cabezazo
   * (perro-embestida, una vez), saltando hasta la altura de la pelota. Siempre de perfil mirando a la derecha y con la escala de la mascota.
   */
  tickDogDef() {
    const d = this.dogDef;
    if (!d) return;
    const pose = dogDefPose(performance.now() - d.t0, d.runMs, d.pet);
    if (pose.done) {
      this.endDogDef();
      return;
    }
    const scaleAt = (s: number) => (150 * s * VIEW.CHAR_K * PET_MATCH_K * PET_MATCH_H) / PET_FRAME_VIS_H;
    const L = dogDefLayout(pose, project(d.from.x, d.from.y), project(d.ball.x, d.ball.y), project(d.ball.x, d.ball.y, d.ball.z), scaleAt);
    d.spr.setTexture(pose.key, pose.frame).setFlipX(L.flip).setOrigin(0.5, L.originY).setScale(L.scale).setPosition(L.sx, L.sy + 2 - L.lift).setDepth(L.sy + 0.5);
    if (pose.kind === 'dash') petDashFx(this.m.add, this.m.tweens, d.spr, L.flip ? -1 : 1, d.pet); // (09-12-2026) efecto de velocidad
    if (pose.kind === 'dash' && !d.sfxOn) {
      d.sfxOn = true; // (cambio 861) el sonido del DASH al arrancar la carrera de la mascota
      sfx(this.m, 'dash-1');
    }
    const shW = 150 * L.s * VIEW.CHAR_K * PET_MATCH_K * 0.2; // (cambio 984) la mitad, como la del peloteo
    d.shadow.setPosition(L.sx, L.sy).setDisplaySize(shW, shW / 3).setDepth(L.sy - 1.01).setAlpha(0.3 * (1 - 0.5 * pose.lift));
  }
  private endDogDef() {
    const d = this.dogDef;
    if (!d) return;
    this.dogDef = null;
    d.spr.destroy();
    d.shadow.destroy();
    // tu perro sigue desde donde dio el cabezazo (vuelve corriendo a tu lado)
    // (10-12-2026) la del rival online igual, en su lado y en espejo
    const follow = this.m.petOf(d.who);
    if (follow) {
      follow.pos.x = d.who === 'player' ? clamp(d.ball.x, P_X[0], P_X[1]) : clamp(d.ball.x, B_X[0], B_X[1]);
      follow.pos.y = d.ball.y + (d.who === 'player' ? -20 : 20);
    }
  }
}

