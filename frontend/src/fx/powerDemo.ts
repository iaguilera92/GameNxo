import Phaser from 'phaser';
import { CHARGE_FULL_BURST } from '../domain/chargeFx';
import { NetView } from './NetView';
import { ALLEY, COURT, GRAVITY, HIT_MAX_Z, HIT_RANGE, LUNGE_ARM, NET_HEIGHT, NET_OVERHANG, NET_X, PLAYER_SPEED, SHOT_SPEED, SIDE_MARGIN, SMASH_SPEED_MULT } from '../config';
import { Character, playerLook } from '../objects/Character';
import { Ball, type BallState, aimShot, stepBall } from '../objects/Ball';
import { SmashCinematic } from './SmashCinematic';
import { CHARGE_FOREHAND_DX, ChargeSpriteFx, chargeFxReady, isSpriteCharge } from './chargeFx';
import type { ChargeFxId } from '../domain/chargeFx';
import { SmokeTrail } from './SmokeTrail';
import { SmashElementFx, smashBounceImpactFx, smashStrikeFx } from './smashElementFx';
import { INFERNO, INFERNO_CINE, planInfernoContact } from '../logic/InfernoDrive';
import { lightDashFlash, shadowDashFlash, lightningBodyFx, lightningDashFlash, lightningFloorTrail } from './elementImpactFx';
import { COURT_SHIFT, VIEW, project } from '../view/projection';
import { AMBIENTES, drawCourtView } from '../view/CourtView';
import { apocalypseContactFx, apocalypseFinalImpact, drawApocClosingRing } from './ImpactFx';
import { starPowerGlow } from './starPowerFx';

/**
 * (14-12-2026, usuario: PRUEBA) ambiente del PARTIDO en la pantalla completa (VISUALIZAR) del METEORO, para ajustar cómo queda la cinemática
 * en las partidas: con él, la escena se encuadra como el partido (720 × 1280 del mundo) y la cámara se aleja y sube como en él (camOut, camUp).
 * Lo pone ui/fullscreenDemo.ts solo mientras crea la demostración. null = la cancha de siempre de EN ACCIÓN.
 */
let testAmbiente: string | null = null;
/** (14-12-2026, usuario) METEORO en EN ACCIÓN: DOS máquinas en medio de la cancha rival (lateral de cada una respecto del centro) */
const APOC_M1_DY = -75;
const APOC_M2_DY = 75;
/** (14-12-2026, usuario) METEORO: tu personaje un poco a la IZQUIERDA (la columna de fuego se veía corrida a la derecha) */
// (14-12-2026, usuario, después) -35 quedó muy a la izquierda: -15
const APOC_PL_DY = -15;
export function setDemoAmbiente(key: string | null) {
  testAmbiente = key;
}
import { DashFx } from './dashFx';
import { DASH, type DashRun, createRun, planSprint, sampleTrajectory, stepRun } from '../logic/DashSprint';
import { SLOWMO_CINE } from './slowmoCine';
import { playDefensiveFlash } from './flashDefensive';
import { EnergyCineFx } from './energyBallCine';
import { runAnimRate } from '../logic/PlayerMotion';
import { BLINK, JUMP, LIGHTNING, SLOWMO, SHADOW, SKATE, skateEase, skateLean } from '../logic/DefensiveMoves';
import * as defFx from './defensiveFx';
import { FireWings, WINGS, wingsLand, wingsTakeoff } from './fireWings';
import { type PoseActor, placeActor } from './actorPose';
import { IceTrail, iceSprayFx } from './iceTrailFx';
import { spritesIn } from './SmashCinematic';
import { applyCharColor } from './CharColorFx';
import { dashSfx, sfx } from './sfx';
import { getProfile } from '../logic/Profile';
import type { DefensivePower } from '../domain/defensivePowers';
import { type SmashPower, smashArmedGlow } from '../domain/smashPowers';
import { SMASH_LOOK, smashCine } from './smashFx';
import { APOC_COVER_DEPTH, INFERNO_LOOK, InfernoFire, type FxElement, type InfernoElement, infernoCine, infernoImpactFx, infernoSound, playUltiFile, specialUltiSound } from './InfernoFx';
import { bounceImpactFx, defensiveImpactFx, infernoGroundFx, powerImpactFx, queueBounceFx, queueDefensiveImpactFx, queueSpecialImpactFx, queueStunImpactFx, queueUltiImpactFx, specialImpactFx, ultiImpactFx } from './ImpactFx';
import { playImpact, playServeImpact, queueHitFx } from './shotFx';
import { METEOR, METEOR_PREP, METEOR_PREP_S, applySuperJump, impactReturnTarget, meteorLand, meteorPose, meteorTakeoff, meteorTrail } from './meteorFx';
import type { DemoRect, PowerDemo } from '../ui/PowerDialog';
import { type TrailFx, type TrailLook, TrailParticles, drawRibbon } from './ballTrailFx';
import { EnergyDemo } from './energyDemo';
import { APOC, APOC_CHARGE_PAL, ApocalipsisCine, ensureApocalipsisArt } from './apocalipsisCine';
import { APOCALIPSIS, APOCALIPSIS_MATCH_CINE, ENERGY_MATCH_K, HURRICANE, apocalipsisPeakMs } from '../logic/EnergyRally';
import { WindSphereFx } from './hurricaneFx';
import { HELICOPTER } from '../logic/EnergyRally';
import { DOG_DEF_PJ, dogDefHitMs, dogDefLayout, dogDefPose, dogDefRunMs, ensurePetAnims, petArt, petDashFx, petDefReady } from '../mascotas/mascotaArt';
import { isDefensivePower, petOfDefensive } from '../domain/defensivePowers';
import type { MascotaId } from '../domain/player';
import { FONT } from '../ui/theme';
/** mascota de la demo: a la derecha del personaje (unidades de cancha en +y), como PET_SIDE_Y del partido */
const DEMO_PET_SIDE_Y = 58;
/**
 * (09-12-2026, usuario) DEFENSIVO DE MASCOTA en EN ACCIÓN: el personaje CAMINA hacia la pelota a velocidad fija (igual a izquierda y derecha, unidades de
 * cancha por segundo) con su animación de moverse más lenta (`anim`), y queda un poco detrás de la mascota, del lado del que viene (`back`)
 */
const DOG_PJ = DOG_DEF_PJ; // (09-12-2026, usuario) mascota más lenta (520) pero siempre antes que él; su carrera más lenta (el partido usa el mismo)
/** cámara de la EMBESTIDA: se acerca a la pelota y vuelve (zoom extra y cuánto se centra en ella), penumbra y estela ancha de la devolución */
/** (14-12-2026, usuario) IMPACTO (id slowmo): oscuridad de la preparación, la misma del partido (MeteorCtl: darken 0,9) */
const METEOR_DARK = 0.9;
/** (14-12-2026, usuario) APOCALIPSIS EN ACCIÓN: el fondo donde rebota la pelota del golpe final (la pared del partido queda a B_X[1] = COURT.right + 130) */
const APOC_BACK_WALL_X = COURT.right + 130;
const DOG_CAM = { zoom: 0.55, center: 0.75, dark: 0.55, trailK: 1.9 };

/**
 * DEMOSTRACIÓN DEL DEFENSIVO (selector de PERSONALIZAR, página 2 de la televisión): tu personaje, de espaldas, contra una MÁQUINA DE PELOTAS que
 * hace de rival (quieta al fondo, en medio). La máquina dispara una pelota y el personaje usa el DEFENSIVO elegido para llegar y devolverla; al
 * devolverla se corta (cortinilla) y vuelve a empezar, alternando derecha / revés.
 *
 * Usa lo MISMO que el partido: la proyección de la cancha (`view/projection`), la física de la pelota (`stepBall` / `aimShot`), los planes de
 * llegada del DASH (`logic/DashSprint`), los tiempos y la forma de cada movimiento (`logic/DefensiveMoves` y las constantes de cada poder), los
 * efectos (`fx/defensiveFx`, `fx/dashFx`, `fx/iceTrailFx`) y la colocación del personaje (`fx/actorPose`). Lo que cambie allí cambia aquí.
 * Todo vive en un contenedor (`stage`) con su escala y posición: los efectos se crean en la escena y un proxy los mete en el escenario.
 *
 * Es solo una demostración: no toca el partido, la red ni lo guardado. El bot, el rival online y la cuenta no intervienen.
 */

const LAT_C = (COURT.top + COURT.bottom) / 2;
const Y_MIN = COURT.top - SIDE_MARGIN;
const Y_MAX = COURT.bottom + SIDE_MARGIN;
/** zona del jugador y alcance hacia atrás del DEFENSIVO: los mismos números que MatchScene */
const P_X = [COURT.left - 70, NET_X - 45];
const DASH_BACK_REACH = 150;
const BOUNDS = { xMin: P_X[0], xMax: P_X[1], yMin: Y_MIN, yMax: Y_MAX };
const BOX = { xMin: P_X[0] - DASH_BACK_REACH, xMax: P_X[1] + 30, yMin: Y_MIN - 30, yMax: Y_MAX + 30 };
/** de dónde sale la pelota (boca de la máquina) y dónde está su base */
const MACHINE_X = COURT.right - 30; // (12-12-2026) 35 unidades más adelante hacia la T para que la demo se vea mejor.
/** ULTI TULIPÁN: máquina en la T rival (intersección de línea de saque y centro) para ver mejor el impacto de la flor. */
const TULIP_MACHINE_X = NET_X + (NET_X - COURT.left) * 0.538;
const MUZZLE_Z = 59;
/**
 * (17-11-2026, usuario: "la máquina tira muy lento") velocidad del tiro de la máquina en las demos de ESPECIAL / ULTI / CARGANDO GOLPE
 * (× SHOT_SPEED). Antes 0,8: la pelota tardaba ~1,95 s en llegar a la raqueta; con 1,15, ~1,35 s (le llega a ~48 de alto tras el bote)
 */
export const SPECIAL_SERVE_K = 1.15;

/**
 * (09-12-2026, usuario) hojas de efectos del partido que las demostraciones EN ACCIÓN (PERSONALIZAR y Tienda) también dibujan: rebote, aterrizaje del salto,
 * impacto del defensivo, golpe del ESPECIAL y de la ULTI, aturdir y golpe normal. La escena que muestra la demostración lo llama en su preload.
 */
function slowmoCineDev() {
  try {
    return localStorage.getItem('dev.slowmoCine') === '1';
  } catch {
    return false;
  }
}

export function queuePowerDemoFx(load: Phaser.Loader.LoaderPlugin) {
  queueBounceFx(load);
  defFx.queueLandingFx(load);
  defFx.queueSuperSmashDust(load); // (09-12-2026) salto de la ULTI TORNADO (energyDemo)
  queueDefensiveImpactFx(load);
  queueSpecialImpactFx(load);
  queueUltiImpactFx(load);
  queueStunImpactFx(load);
  queueHitFx(load);
}
/** dónde bota el ESPECIAL antes de llegar a la máquina (su cancha, entre la línea de saque y el fondo) */
const SPECIAL_BOUNCE_X = COURT.right - 200;
/** altura a la que la bola de la ULTI llega a la máquina (su cuerpo) */
const MACHINE_HIT_Z = 60;
/** segundos entre que acaba un ciclo y sale la siguiente pelota, y tras devolverla antes del corte */
const WAIT_S = 0.85;
const AFTER_S = 0.7;
/** cuánto antes del contacto arranca el golpe (el sprite tarda en llegar a su fotograma de impacto) */
const SWING_LEAD = 0.14;

/**
 * (03-12-2026, rendimiento) Máquina de pelotas dibujada UNA vez en una textura (antes, un Graphics que Phaser volvía a teselar en cada fotograma).
 * Caja del dibujo en unidades de la máquina (w × h) con su base (ox, oy) = los pies; se guarda a `res` veces para que no pierda nitidez con el zoom.
 */
const MACHINE_ART = { key: 'demo-ball-machine', w: 136, h: 176, ox: 68, oy: 160, res: 2 } as const;
function machineTexture(scene: Phaser.Scene): string {
  const A = MACHINE_ART;
  if (scene.textures.exists(A.key)) return A.key;
  const S = A.res;
  const X = (x: number) => (A.ox + x) * S;
  const Y = (y: number) => (A.oy + y) * S;
  const P = (pts: readonly (readonly [number, number])[]) => pts.map(([x, y]) => ({ x: X(x), y: Y(y) }));
  const g = scene.make.graphics({}, false);
  g.fillStyle(0x000000, 0.35).fillEllipse(X(0), Y(0), 124 * S, 30 * S);
  for (const wx of [-40, 40]) {
    g.fillStyle(0x0b1224, 1).fillCircle(X(wx), Y(-11), 14 * S).lineStyle(3 * S, 0x6b7a9e, 1).strokeCircle(X(wx), Y(-11), 14 * S);
    g.fillStyle(0x6b7a9e, 1).fillCircle(X(wx), Y(-11), 4 * S);
  }
  g.fillStyle(0x16224a, 1).fillRoundedRect(X(-50), Y(-48), 100 * S, 30 * S, 8 * S).lineStyle(3 * S, 0x0a1638, 1).strokeRoundedRect(X(-50), Y(-48), 100 * S, 30 * S, 8 * S);
  g.fillStyle(0x2f56b8, 1).fillRoundedRect(X(-44), Y(-114), 88 * S, 74 * S, 12 * S).lineStyle(4 * S, 0x0a1638, 1).strokeRoundedRect(X(-44), Y(-114), 88 * S, 74 * S, 12 * S);
  g.fillStyle(0xffffff, 0.14).fillRoundedRect(X(-38), Y(-110), 76 * S, 22 * S, 8 * S);
  g.fillStyle(0x45d9ff, 1).fillRoundedRect(X(-44), Y(-62), 88 * S, 6 * S, 3 * S);
  // tolva con pelotas
  const hopper = P([[-36, -114], [36, -114], [27, -136], [-27, -136]]);
  g.fillStyle(0x1c2f66, 1).fillPoints(hopper, true).lineStyle(3 * S, 0x0a1638, 1).strokePoints(hopper, true);
  for (const [bx, by] of [[-13, -141], [9, -144], [-1, -136]] as const) g.fillStyle(0x0a1638, 1).fillCircle(X(bx), Y(by), 9 * S).fillStyle(0xd7f53a, 1).fillCircle(X(bx), Y(by), 7.4 * S);
  // boca
  g.fillStyle(0x070d22, 1).fillCircle(X(0), Y(-76), 23 * S).lineStyle(5 * S, 0x45d9ff, 1).strokeCircle(X(0), Y(-76), 23 * S);
  g.fillStyle(0x02060f, 1).fillCircle(X(0), Y(-76), 14 * S);
  g.generateTexture(A.key, A.w * S, A.h * S);
  g.destroy();
  return A.key;
}

/** modos con pelota del partido: ESPECIAL (smash), ULTI (inferno) y CARGANDO GOLPE (charge, 21-11-2026) */
type DemoKind = 'smash' | 'inferno' | 'charge';
const clamp = Phaser.Math.Clamp;
/**
 * Sombras de la ULTI en la demostración (DashFx con el tinte del poder; GhostTrail usa preFX y no se puede dentro del escenario): 4, con los alfas del
 * INFERNO, y se quedan hasta el golpe y se desvanecen como las del partido (GhostTrail.end), no el parpadeo corto del DASH.
 */
const ultiGhosts = (el: string) => ({ ...DASH, ghostTint: INFERNO_LOOK[el as InfernoElement].ghostTint, ghosts: INFERNO.dash.ghosts, ghostAlpha: INFERNO.dash.ghostAlpha, ghostHoldMs: 420, ghostFadeMs: INFERNO.dash.ghostFadeMs });
const rand = Phaser.Math.FloatBetween;

type Run = {
  /** s desde que se activó el poder hasta el contacto */
  hitAt: number;
  /** s desde que se activó hasta que arranca el golpe */
  swingAt: number;
  /** lado del golpe: 1 derecha, -1 revés, 0 = según de qué lado venga la pelota */
  facing: -1 | 0;
  update(dt: number): void;
  cleanup(): void;
};

/** Cuadrantes (Quad.easeIn y Back.easeOut) para el DESTELLO. */
const easeIn = (u: number) => u * u;
const backOut = (u: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
};

class DefensiveDemo implements PowerDemo {
  private readonly stage: Phaser.GameObjects.Container;
  /** "escena" con la que se crean los efectos: todo lo que se añade va al escenario */
  private readonly st: Phaser.Scene;
  /** red del partido (fx/NetView.ts) */
  private netView!: NetView;
  private readonly curtain: Phaser.GameObjects.Rectangle;
  private readonly dashFx: DashFx;
  /** (21-11-2026) efecto de velocidad dorado de la carrera a la T del HURACÁN (EnergyDemo.speed) */
  private readonly hurDash: DashFx;
  private readonly pl: Character;
  private readonly pa: PoseActor & { warp: number };
  private readonly machine: Phaser.GameObjects.Container;
  private readonly machineLight: Phaser.GameObjects.Arc;
  private readonly ballC: Phaser.GameObjects.Container;
  private readonly ballShadow: Phaser.GameObjects.Ellipse;
  private readonly ballTrail: Phaser.GameObjects.Graphics;
  private readonly trailPts: { x: number; y: number }[] = [];
  private readonly ball: BallState;
  private readonly crop: { cx: number; cy: number; w: number; h: number };
  /** (14-12-2026, PRUEBA) ambiente del partido dibujado detrás (setDemoAmbiente) y el desplazamiento de la cancha que había antes (se devuelve) */
  private ambKey: string | null = null;
  /** (14-12-2026, usuario) METEORO: la 2.ª máquina (queda destruida en el suelo tras la explosión y el smash final la derriba otra vez) */
  private machine2: Phaser.GameObjects.Container | null = null;
  private apocM2Depth = 0;
  private apocKnocked = false;
  /** (14-12-2026) METEORO: las piezas de la 2.ª máquina en el suelo tras la explosión */
  private apocPieces: (Phaser.GameObjects.Rectangle | Phaser.GameObjects.Arc)[] = [];
  private apocRunFrom: { x: number; y: number } | null = null;
  private get apocDemo() {
    return this.special?.kind === 'inferno' && this.el === 'apocalipsis';
  }
  /** lateral de la máquina de siempre (con el METEORO va a un lado y la 2.ª al otro) */
  private get m1Y() {
    return this.apocDemo ? LAT_C + APOC_M1_DY : LAT_C;
  }
  private shiftWas = 0;
  /** (14-12-2026, PRUEBA) la imagen del ambiente dibujada (centro y tamaño, mundo): el alejamiento del METEORO la encuadra entera */
  private ambImg: { cx: number; cy: number; w: number; h: number } | null = null;
  /** zoom (relativo al encuadre del partido) con el que entra la imagen entera del ambiente */
  private ambFitZoom() {
    const img = this.ambImg;
    if (!img) return 1 - APOCALIPSIS.camOut;
    const i = this.inner;
    const k = Math.min(i.w / this.crop.w, i.h / this.crop.h);
    return Math.min(1, Math.min(i.w / img.w, i.h / img.h) / k);
  }
  private power: DefensivePower;
  private active = false;
  private destroyed = false;
  private phase: 'wait' | 'flight' | 'after' | 'cut' = 'wait';
  /** (13-12-2026, usuario) ULTI APOCALIPSIS: su cinemática (la del partido, fx/apocalipsisCine.ts) contra la máquina, y su reloj (ms) */
  private apoc: ApocalipsisCine | null = null;
  private apocT = 0;
  /** (14-12-2026) globo final del APOCALIPSIS: cuándo pega el remate (apocSwingAt) y cuándo pegó (apocHitAt); 0 = aún no */
  private apocSwingAt = 0;
  private apocHitAt = 0;
  /** (14-12-2026) salto del smash final: hay hoja golpes-8 (rematePose), etapa (1 agachado, 2 saltó, 3 salió del círculo, 4 en el suelo) y el círculo rojo */
  private apocPose = false;
  private apocStage = 0;
  private apocSphere: WindSphereFx | null = null;
  /** (14-12-2026) brillo de estrella roja del salto final (para cerrarlo) */
  private apocStar: (() => void) | null = null;
  /** (14-12-2026) estrella roja de la carga del primer golpe */
  private apocChargeStar: (() => void) | null = null;
  /** (14-12-2026) aro que se cierra sobre la pelota antes del golpe final */
  private apocRingG: Phaser.GameObjects.Graphics | null = null;
  private apocMachineDepth = 0;
  /** el encuadre de la cámara del escenario (worldView de this.st); con APOCALIPSIS sigue lo que se ve de verdad (zoom de la demostración) */
  private camView!: Phaser.Geom.Rectangle;
  private apocPlDepth = 0;
  private clock = 0;
  private bounces = 0;
  /** botes reales de la pelota devuelta (del otro lado) y cuánto lleva ya quieta: el ciclo espera a que termine de botear */
  private afterBounces = 0;
  /** botes de la pelota del ESPECIAL en el lado de la máquina antes de alcanzarla (como en el partido: bota y luego llega al rival) */
  private specialBounces = 0;
  private fireGroundImpactShown = false;
  private settle = 0;
  private ballOn = false;
  private activated = false;
  private swung = false;
  private struck = false;
  private run: Run | null = null;
  private runT = 0;
  private side = 1;
  private zoom = 1;
  private shakeX = 0;
  private shakeY = 0;
  private cutting = false;
  private readonly tick = (_t: number, delta: number) => this.frame(Math.min(0.05, delta / 1000));
  /**
   * MODO EFECTO DE PELOTA (Tienda, 16-11-2026): con `look` el personaje llega corriendo normal (sin DEFENSIVO) y su devolución lleva la
   * estela y las partículas de ese efecto (las mismas de Ball.render en el partido: drawRibbon + TrailParticles).
   */
  private look: TrailLook | null;
  /** EFECTO DE PELOTA en PERSONALIZAR (21-11-2026): con la lista se cambia de efecto (setPower): el aspecto de cada id */
  private lookOf: ((id: string) => TrailLook) | null = null;
  /**
   * MODO ESPECIAL / ULTI (21-11-2026): el personaje llega corriendo como en el efecto de pelota, pero su devolución es el SMASH o el INFERNO del
   * poder el: aura de armado, carga, remate, impacto del partido (powerImpactFx) contra la máquina, que se tambalea, y un globo flojo de vuelta.
   */
  private readonly special: { kind: DemoKind; el: string } | null;
  private infDash: DashFx | null = null;
  private el: string;
  private impacted = false;
  /** las piezas del partido para el ESPECIAL y la ULTI: pelota (objects/Ball), humo y efecto del elemento del SMASH, bola del INFERNO y la cinemática */
  private rb: Ball | null = null;
  private smoke: SmokeTrail | null = null;
  private elFx: SmashElementFx | null = null;
  private fireBall: InfernoFire | null = null;
  private cine: SmashCinematic | null = null;
  private infernoFlight = false;
  /** la demo de energía mantiene la bola de energía aunque la pelota no sea 'power' (1.er golpe del HURACÁN) */
  private keepFlight = false;
  /** brillo del ESPECIAL armado (MatchScene.updateSmashGlow) */
  private glow: Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse | null = null;
  private flashR: Phaser.GameObjects.Rectangle | null = null;
  /** CARGANDO GOLPE: el aro del suelo (sprites, como ChargeSpriteFx del partido; el clásico, el aro dibujado) y cuánto lleva cargando */
  private chargeFx: ChargeSpriteFx | null = null;
  private chargeRing: Phaser.GameObjects.Ellipse | null = null;
  private chargeT: number | null = null;
  /** CARGANDO GOLPE: espera hasta el frame de impacto antes de devolver la pelota. */
  private chargeStrikeMs: number | null = null;
  /** (09-12-2026) efecto de carga en uso y si ya hizo su estallido de carga llena (VOLCÁN / GALAXIA) */
  private chargeId: ChargeFxId = 'classic';
  private chargeBurstDone = false;
  private readonly fxParts: TrailParticles | null = null;
  private readonly ribbon: { x: number; y: number; col: number }[] = [];
  private lastDt = 1 / 60;
  /** (17-11-2026) ULTI LEGENDARIA BOLA DE ENERGÍA: su secuencia propia con 4 máquinas (fx/energyDemo.ts); se crea la primera vez que hace falta */
  private energy: EnergyDemo | null = null;
  private get energyOn() {
    return this.special?.kind === 'inferno' && (this.el === 'energy' || this.el === 'hurricane' || this.el === 'helicopter');
  }
  private get tulipUltiDemo() {
    return this.special?.kind === 'inferno' && this.el === 'tulip';
  }
  /** TULIPÁN abre el encuadre para enseñar más cancha y ambiente. */
  private get demoZoom() {
    return this.tulipUltiDemo ? 0.72 : 1;
  }
  /** Solo la demo de la ULTI TULIPÁN acerca la máquina a la T; las demás conservan su posición habitual. */
  private get machineX() {
    return this.tulipUltiDemo ? TULIP_MACHINE_X : MACHINE_X;
  }

  constructor(
    private readonly scene: Phaser.Scene,
    parent: Phaser.GameObjects.Container,
    private readonly outer: DemoRect,
    private readonly inner: DemoRect,
    private readonly skin: string,
    initial: DefensivePower,
    look?: TrailLook,
    special?: { kind: DemoKind; el: string },
  ) {
    this.power = initial;
    this.look = look ?? null;
    this.el = special?.el ?? 'fire';
    this.special = special ?? null;
    this.stage = scene.add.container(0, 0);
    parent.add(this.stage);
    // proxy de `add`: cada objeto que crean los efectos se mete en el escenario (que tiene su propia escala y posición)
    const stage = this.stage;
    const add = new Proxy(scene.add, {
      get(target, prop) {
        const v = Reflect.get(target, prop, target) as unknown;
        if (typeof v !== 'function') return v;
        return (...args: unknown[]) => {
          const o = (v as (...a: unknown[]) => unknown).apply(target, args);
          if (o instanceof Phaser.GameObjects.GameObject) stage.add(o);
          return o;
        };
      },
    });
    // (14-12-2026, PRUEBA) con el ambiente del partido la cancha se corre como en él (courtDY) ANTES de proyectar nada
    const ambTest = testAmbiente && special?.kind === 'inferno' && special.el === 'apocalipsis' && scene.textures.exists(testAmbiente) ? testAmbiente : null;
    if (ambTest) {
      this.shiftWas = COURT_SHIFT.y;
      COURT_SHIFT.y = AMBIENTES.find((a) => a.key === ambTest)?.courtDY ?? 0;
    }
    const foot = project(this.machineX, LAT_C);
    const top = foot.sy - 150 * foot.s * VIEW.CHAR_K - 14;
    const bottom = project(COURT.left - 40, LAT_C).sy + 26;
    this.crop = ambTest ? { cx: VIEW.W / 2, cy: VIEW.H / 2, w: VIEW.W, h: VIEW.H } : { cx: VIEW.W / 2, cy: (top + bottom) / 2, w: VIEW.W, h: bottom - top };
    // la "escena" de los efectos: la real, pero con `add` hacia el escenario y una cámara propia del escenario (los efectos del partido sacuden y
    // destellan la pantalla: aquí sacuden y destellan solo la demostración). La cinemática del partido congela tweens y reloj: aquí no (el
    // diálogo sigue vivo); la demostración se para sola mientras dura (frame).
    const view = new Phaser.Geom.Rectangle(0, top, VIEW.W, bottom - top);
    this.camView = view;
    const cam = {
      worldView: view,
      scrollX: 0,
      scrollY: 0,
      zoom: 1,
      shake: (_ms?: number, amp?: number) => this.shake(Math.min(10, (typeof amp === 'number' ? amp : 0.01) * 400)),
      flash: (ms = 90, r = 255, g = 255, b = 255) => this.flash(ms, Phaser.Display.Color.GetColor(r, g, b)),
      fadeIn: () => undefined,
      fadeOut: () => undefined,
    };
    const camStub = { main: new Proxy(cam, { get: (o, p) => (p in o ? (o as Record<string | symbol, unknown>)[p] : () => undefined) }) };
    const bindAll = <T extends object>(obj: T, over: Record<string, unknown>) =>
      new Proxy(obj, {
        get(target, prop) {
          if (typeof prop === 'string' && prop in over) return over[prop];
          const v = Reflect.get(target, prop, target) as unknown;
          return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
        },
        set(target, prop, value) {
          if (typeof prop === 'string' && prop in over) return true;
          return Reflect.set(target, prop, value, target);
        },
      });
    const tweens = bindAll(scene.tweens, { pauseAll: () => undefined, resumeAll: () => undefined });
    const time = bindAll(scene.time, { paused: false });
    this.st = new Proxy(scene, {
      get(target, prop) {
        if (prop === 'add') return add;
        if (prop === 'cameras') return camStub;
        if (prop === 'tweens') return tweens;
        if (prop === 'time') return time;
        const v = Reflect.get(target, prop, target) as unknown;
        return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
      },
    });
    this.dashFx = new DashFx(this.st, DASH);
    this.hurDash = new DashFx(this.st, { ...DASH, ghostTint: 0xffd84a });
    if (special?.kind === 'inferno') this.infDash = new DashFx(this.st, ultiGhosts(special.el));
    if (special?.kind === 'inferno' && special.el === 'apocalipsis') ensureApocalipsisArt(scene);

    // (14-12-2026, PRUEBA) el ambiente del partido (imagen, cielo, piso y su cancha) detrás de todo; si no se pudo, la cancha de siempre
    if (ambTest) {
      const dw = drawCourtView(this.st, ambTest);
      this.ambKey = dw ? ambTest : null;
      this.ambImg = dw ? { cx: dw.img.left + dw.img.w / 2, cy: dw.img.top + dw.img.h / 2, w: dw.img.w, h: dw.img.h } : null;
      if (!this.ambKey) COURT_SHIFT.y = this.shiftWas;
    }
    this.buildCourt();
    const m = this.buildMachine(this.machineX, special?.kind === 'inferno' && special.el === 'apocalipsis' ? LAT_C + APOC_M1_DY : LAT_C);
    this.machine = m.container;
    if (special?.kind === 'inferno' && special.el === 'apocalipsis') this.machine2 = this.buildMachine(this.machineX, LAT_C + APOC_M2_DY).container;
    this.machineLight = m.light;
    const b = this.buildBall();
    this.ballC = b.ball;
    this.ballShadow = b.shadow;
    this.ballTrail = b.trail;
    if (this.look) this.fxParts = new TrailParticles(this.st.add.graphics());
    if (special) {
      // la pelota, el humo, el efecto del elemento, la bola del INFERNO y la cinemática: los MISMOS objetos del partido
      this.rb = new Ball(this.st);
      this.rb.setVisible(false);
      this.ball = this.rb.s;
      if (special.kind === 'smash') {
        this.smoke = new SmokeTrail(this.st);
        this.elFx = new SmashElementFx(this.st);
      }
      if (special.kind === 'inferno') {
        this.fireBall = new InfernoFire(this.st);
        this.fireBall.apocCoverBase = APOC_COVER_DEPTH;
      }
      if (special.kind !== 'charge') this.cine = new SmashCinematic(this.st);
      this.ballC.setVisible(false);
      this.ballShadow.setVisible(false);
      this.ballTrail.setVisible(false);
      this.flashR = this.st.add.rectangle(VIEW.W / 2, this.crop.cy, VIEW.W * 3, 3000, 0xffffff, 0).setDepth(5000).setBlendMode(Phaser.BlendModes.ADD);
      if (special.kind === 'charge') this.useCharge(special.el as ChargeFxId);
    } else this.ball = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 };

    this.pl = new Character(scene, 0, 0, playerLook(skin), 'back');
    this.stage.add(this.pl);
    const color = getProfile().color;
    if (color !== 'classic') applyCharColor(this.pl, color, skin);
    this.pa = { x: COURT.left - 40, y: this.apocDemo ? LAT_C + APOC_PL_DY : LAT_C, warp: 1 };
    placeActor(this.pl, this.pa);

    // cortinilla (negra) sobre el escenario, para los cortes entre ciclos y al cambiar de poder
    this.curtain = scene.add.rectangle(outer.x + outer.w / 2, outer.y + outer.h / 2, outer.w, outer.h, 0x000000, 1).setAlpha(0);
    parent.add(this.curtain);
    this.layout();
    // (18-11-2026, usuario: "se pega al ver la ULTI legendaria") la secuencia de la BOLA DE ENERGÍA (4 máquinas, pools, aura) ya NO se
    // crea aquí (en el mismo fotograma del deslizamiento a EN ACCIÓN): se crea en reset() al activarse, con la cortinilla en negro
    if (this.energyOn) this.machine.setVisible(false);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.tick);
  }

  // ------------------------------------------------------------------ API
  setPower(id: string | undefined) {
    if (this.look) {
      // EFECTO DE PELOTA: otro efecto de la lista → su estela y sus partículas desde el próximo ciclo
      if (!id || !this.lookOf) return;
      const nl = this.lookOf(id);
      if (nl === this.look) return;
      this.look = nl;
      this.ribbon.length = 0;
      this.fxParts?.clear();
      if (this.active) this.cut(false);
      return;
    }
    if (this.special) {
      if (!id || id === this.el) return;
      this.el = id;
      if (this.special.kind === 'charge') this.useCharge(id as ChargeFxId);
      if (this.special.kind === 'inferno') {
        this.infDash?.clear();
        this.infDash = new DashFx(this.st, ultiGhosts(id));
      }
      if (this.active) this.cut(false);
      return;
    }
    const p = id as DefensivePower | undefined;
    if (!p || p === this.power) return;
    if (this.power === 'flash' || petOfDefensive(this.power)) this.cleanupRun();
    this.power = p;
    if (this.active) this.cut(false);
  }

  setActive(on: boolean) {
    if (this.destroyed || on === this.active) return;
    this.active = on;
    this.stage.setVisible(true);
    if (on) {
      // entrada: arranca de cero, con la cortinilla abriéndose
      this.reset();
      this.curtain.setAlpha(1);
      this.scene.tweens.add({ targets: this.curtain, alpha: 0, duration: 420, ease: 'Sine.easeOut' });
    } else {
      this.cleanupRun();
      this.stopSpecial(); // (la página se dejó: nada sigue sonando ni a medio dibujar)
      this.curtain.setAlpha(0);
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.ambKey) COURT_SHIFT.y = this.shiftWas; // (14-12-2026, PRUEBA) la cancha vuelve a su sitio para lo demás
    this.active = false;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.tick);
    this.cleanupRun();
    // los tweens de los objetos del escenario se quitan antes de destruirlos (si no, quedan huérfanos)
    const all: Phaser.GameObjects.GameObject[] = [this.curtain];
    const walk = (o: Phaser.GameObjects.GameObject) => {
      all.push(o);
      (o as Phaser.GameObjects.Container).list?.forEach(walk);
    };
    walk(this.stage);
    this.scene.tweens.killTweensOf(all);
    this.clearStun();
    this.stopSpecial();
    this.energy?.destroy();
    this.energy = null;
    this.apoc?.destroy();
    this.apoc = null;
    this.cine?.dispose();
    this.dashFx.clear();
    this.hurDash.clear();
    this.infDash?.clear();
    if (this.stage.scene) this.stage.destroy(true);
    this.curtain.destroy();
  }

  // ------------------------------------------------------------------ ciclo
  private frame(dt: number) {
    if (!this.active || this.destroyed || !this.stage.scene) return;
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 4);
    this.focusK += ((this.focusOn ? 1 : 0) - this.focusK) * Math.min(1, dt * 4);
    const realDt = dt;
    dt *= this.slowK; // TIEMPO LENTO: el mundo va lento mientras corre (el zoom y la cámara siguen en tiempo real)
    // (cambio 987, usuario: "en EN ACCIÓN no tiembla como en el partido") temblor CONTINUO (como el de la cámara de Phaser en el partido): mientras
    // dura, cada cuadro un desvío nuevo de hasta shakeAmp px; sin él, el empujón de siempre que se apaga
    if (this.shakeLeft > 0) {
      this.shakeLeft -= realDt * 1000;
      this.shakeX = rand(-this.shakeAmp, this.shakeAmp);
      this.shakeY = rand(-this.shakeAmp, this.shakeAmp);
    } else {
      this.shakeX *= 0.82;
      this.shakeY *= 0.82;
    }
    // cinemática del ESPECIAL / ULTI (la del partido): mientras dura, la demostración se congela como el partido (pelota quieta)
    if (this.dk && (this.darkWant > 0 || this.darkOn)) this.darkOn = this.dk.drawDark(this.darkWant, realDt);
    if (this.energyOn && this.energy) {
      // (17-11-2026) BOLA DE ENERGÍA: su secuencia con las 4 máquinas (fx/energyDemo.ts; la cinemática la mueve ella)
      if (this.phase !== 'cut') this.energy.update(dt);
    } else if (this.apoc) {
      // (13-12-2026) APOCALIPSIS: su cinemática (la de la ULTI puede seguir un instante tras el golpe)
      if (this.cine?.active) this.cine.update();
      this.stepApocalipsis(realDt);
    } else if (this.cine?.active) {
      this.cine.update();
    } else if (this.phase === 'wait') {
      this.clock += dt;
      this.machineLight.setFillStyle(this.clock > WAIT_S - 0.35 && Math.floor(this.clock * 12) % 2 === 0 ? 0xffd23f : 0x35c85a);
      if (this.clock >= WAIT_S) this.fire();
    } else if (this.phase === 'flight' || this.phase === 'after') {
      this.stepPhysics(dt);
      if (this.phase === 'flight') this.stepFlight(dt);
      else {
        if (this.special && !this.impacted && this.hitsMachine()) this.impactSpecial();
        // tras devolver: se deja que la pelota bote hasta quedar casi quieta (3 botes o parada) y se espera un instante antes del corte
        this.clock += dt;
        const b = this.ball;
        // ULTI: la pelota atravesó la máquina y se va; se corta cuando sale de la pantalla
        const gone = this.special?.kind === 'inferno' && this.impacted && b.x > this.machineX + 260;
        const stopped = gone || (this.special?.kind !== 'inferno' && this.afterBounces >= 3) || (this.afterBounces >= 1 && b.z <= 0.01 && Math.abs(b.vx) < 30 && Math.abs(b.vy) < 30);
        if (stopped) this.settle += dt;
        if (this.settle >= AFTER_S || this.clock >= 5) this.cut(true);
      }
    }
    this.lastDt = dt;
    this.netView.update(); // la red solo se redibuja mientras ondula
    this.renderBall();
    placeActor(this.pl, this.pa);
    if (this.apoc?.lit) this.pl.setDepth(9002.5); // (14-12-2026, usuario) APOCALIPSIS: placeActor lo devolvía a su profundidad normal y la bola de energía (9002,4) lo tapaba
    this.renderPet(realDt);
    // EMBESTIDA: la cámara se acerca y se aleja (seno 0 → 1 → 0) en lo que dura la pausa hasta el cabezazo (tiempo real: el mundo está quieto)
    const dr = this.dogRun;
    this.dogCam = dr && !this.struck ? Math.sin(Math.PI * Math.min(1, (performance.now() - dr.t0) / dr.hitMs)) : 0;
    // El contenedor no se ordena solo. Evita reordenarlo cuando las capas siguen en el mismo orden.
    const layers = this.stage.list as (Phaser.GameObjects.GameObject & { depth?: number })[];
    let previousDepth = -Infinity;
    for (const layer of layers) {
      const depth = layer.depth ?? 0;
      if (depth < previousDepth) {
        this.stage.sort('depth');
        break;
      }
      previousDepth = depth;
    }
    this.layout();
  }

  private targetZoom = 1;
  /** TIEMPO LENTO: velocidad del mundo (1 = normal) y cámara fija en el personaje (focusOn) con su avance suave (focusK) */
  private slowK = 1;
  /** TIEMPO LENTO: penumbra (solo se ven los personajes y la pelota) */
  private dk: EnergyCineFx | null = null;
  private darkWant = 0;
  private darkOn = false;
  private focusOn = false;
  private focusK = 0;
  private helicopterFocus = 0;

  private layout() {
    const i = this.inner;
    const heli = this.helicopterFocus;
    const k = Math.min(i.w / this.crop.w, i.h / this.crop.h) * this.zoom * (1 + (HELICOPTER.zoom - 1) * heli);
    // TIEMPO LENTO: el centro del encuadre se va al personaje mientras dura su cinemática
    let cx = this.crop.cx;
    let cy = this.crop.cy;
    if (heli > 0) {
      const f = project(this.pa.x, this.pa.y, (this.pa.lift ?? 0) + 60);
      cx += (f.sx - cx) * heli;
      cy += (f.sy - cy) * heli;
    } else if (this.focusK > 0.001) {
      const f = project(this.pa.x, this.pa.y);
      const e = this.focusK * this.focusK * (3 - 2 * this.focusK);
      cx += (f.sx - cx) * e;
      cy += (f.sy - 70 * f.s * VIEW.CHAR_K - cy) * e;
    }
    let kk = k;
    if (this.pet) {
      // MASCOTAS: cámara más cerca, entre el personaje y la mascota (lo que importa es la mascota y su habilidad)
      const f = project(this.pet.pos.x * 0.5 + this.pa.x * 0.5, this.pet.pos.y * 0.5 + this.pa.y * 0.5);
      void f; // (usuario) la cancha parte como siempre (sin el acercamiento a la mascota): solo se acerca durante la EMBESTIDA
      // (usuario) EMBESTIDA: con la pelota quieta la cámara se acerca a ella y vuelve a alejarse (dogCam: 0 → 1 → 0)
      const e = this.dogCam;
      if (e > 0.001 && this.dogCamPt) {
        cx += (this.dogCamPt.sx - cx) * DOG_CAM.center * e;
        cy += (this.dogCamPt.sy - cy) * DOG_CAM.center * e;
        kk *= 1 + DOG_CAM.zoom * e;
      }
    }
    // (14-12-2026, usuario: "más alto arriba") APOCALIPSIS: al alejarse, el encuadre también SUBE (12 % de lo que se ve, a medida que se aleja),
    // como camUp en el partido; con 12 % la cancha de abajo sigue entera
    // (14-12-2026, usuario: "un 20 % más arriba") 0,12 -> 0,21 (lo mismo que sube el partido, ~9 % más de lo que se ve)
    if (this.apoc && this.ambKey && this.ambImg) {
      // (PRUEBA) como en el partido: al alejarse se centra en la imagen ENTERA del ambiente
      const fit = this.ambFitZoom();
      const e = Phaser.Math.Clamp((1 - this.zoom) / Math.max(0.001, 1 - fit), 0, 1);
      cx += (this.ambImg.cx - cx) * e;
      // (14-12-2026, usuario) el ambiente un 10 % (de lo que se ve) más abajo, como en el partido
      cy += (this.ambImg.cy - 0.05 * (i.h / kk) - cy) * e; // (después) 10 % más abajo (como APOC_AMB_DOWN 0,05 del partido) // (después) 15 % más arriba que antes (como APOC_AMB_DOWN del partido)
    }
    else if (this.apoc && !this.ambKey) cy -= 0.21 * (i.h / kk) * Phaser.Math.Clamp((1.08 - this.zoom) / (1.08 - 0.74), 0, 1);
    this.stage.setScale(kk);
    this.stage.setPosition(i.x + i.w / 2 - kk * cx + this.shakeX, i.y + i.h / 2 - kk * cy + this.shakeY);
    // (13-12-2026, usuario) APOCALIPSIS: su cielo va pegado al borde de ARRIBA de la pantalla de EN ACCIÓN y con todo su ancho: el encuadre del
    // escenario es lo que se ve de verdad (con el zoom de la demostración alejado se ve más que la cancha)
    // (14-12-2026, usuario: "las nubes no están en el top de EN ACCIÓN") lo que se ve es TODA la pantalla de la tele (`outer`: en EN ACCIÓN no
    // hay barras de cine), no solo el hueco entre las barras (`inner`, donde se centra la escena): antes el cielo empezaba en el borde de
    // arriba de `inner` y sobre él quedaba una franja sin nubes
    if (this.apoc && this.camView) {
      const o = this.outer;
      const icx = i.x + i.w / 2;
      const icy = i.y + i.h / 2;
      this.camView.setTo(cx + (o.x - icx) / kk, cy + (o.y - icy) / kk, o.w / kk, o.h / kk);
    }
  }

  private shake(amp: number) {
    this.shakeX = rand(-amp, amp);
    this.shakeY = rand(-amp, amp);
  }
  /** (cambio 987) temblor continuo de `px` durante `ms` (reemplaza el que corre): el del APOCALIPSIS, igual que en el partido */
  private shakeLeft = 0;
  private shakeAmp = 0;
  private shakeFor(ms: number, px: number) {
    this.shakeLeft = ms;
    this.shakeAmp = px;
  }

  /** destello de "pantalla" (cameras.main.flash de los efectos del partido), solo sobre la demostración */
  private flash(ms: number, col: number) {
    const r = this.flashR;
    if (!r || !r.scene) return;
    this.scene.tweens.killTweensOf(r);
    r.setFillStyle(col, 1).setAlpha(0.45);
    this.scene.tweens.add({ targets: r, alpha: 0, duration: Math.max(120, ms * 2), ease: 'Quad.easeOut' });
  }

  /** Estado inicial de un ciclo: personaje en guardia, máquina cargada, sin pelota. */
  private reset() {
    this.cleanupRun();
    this.shakeLeft = 0; // (cambio 987) sin temblor que quede corriendo
    this.apoc?.destroy(); // (13-12-2026) APOCALIPSIS cortado a mitad
    this.apocChargeStar?.(); // (14-12-2026) y su estrella roja de la carga
    this.apocChargeStar = null;
    this.apoc = null;
    this.resetCamView();
    const a = this.pa;
    a.x = COURT.left - 40;
    a.y = this.apocDemo ? LAT_C + APOC_PL_DY : LAT_C;
    a.warp = 1;
    a.lift = 0;
    a.spin = undefined;
    a.squat = 0;
    this.scene.tweens.killTweensOf(a);
    this.pl.setSprint(false, 0);
    this.pl.facing = 1;
    this.pl.resetPose();
    this.pl.setReady(false);
    this.ballOn = false;
    this.keepFlight = false;
    this.trailPts.length = 0;
    this.wideTrail = false;
    this.ballTrail.clear();
    this.ribbon.length = 0;
    this.fxParts?.clear();
    this.phase = 'wait';
    this.clock = 0;
    this.bounces = 0;
    this.afterBounces = 0;
    this.specialBounces = 0;
    this.fireGroundImpactShown = false;
    this.settle = 0;
    this.activated = false;
    this.swung = false;
    this.struck = false;
    this.impacted = false;
    this.stopSpecial();
    this.clearStun();
    this.scene.tweens.killTweensOf(this.machine);
    this.machine.setAngle(0).setX(project(this.machineX, this.m1Y).sx).setVisible(true).setAlpha(1);
    if (this.machine2) {
      // (14-12-2026) METEORO: la 2.ª máquina vuelve entera a su sitio
      this.scene.tweens.killTweensOf(this.machine2);
      const q = project(this.machineX, LAT_C + APOC_M2_DY);
      this.machine2.setAngle(0).setPosition(q.sx, q.sy).setDepth(q.sy).setVisible(true).setAlpha(1);
      this.machine2.each((c: Phaser.GameObjects.GameObject) => {
        (c as Phaser.GameObjects.Image).clearTint?.();
        (c as Phaser.GameObjects.Arc).setVisible?.(true);
      });
    }
    this.wreck.forEach((o) => o.scene && o.destroy());
    this.wreck = [];
    this.syncEnergy();
    this.runT = 0;
    // (14-12-2026, usuario) TULIPÁN: el ciclo empieza con el encuadre de siempre (1) y se aleja SUAVE mientras la ULTI carga (armSpecial); antes arrancaba ya alejado y,
    // al pasar de otra habilidad a esta en EN ACCIÓN, el zoom saltaba
    this.targetZoom = 1;
    this.zoom = 1;
    this.slowK = 1;
    this.focusOn = false;
    this.focusK = 0;
    this.darkWant = 0;
    this.darkOn = false;
    this.dk?.hide();
    this.side = -this.side; // derecha / revés alternando
  }

  /** Corte entre ciclos: cortinilla que cierra, se reinicia y abre. `slow` = tras devolver (más pausado). */
  private cut(slow: boolean) {
    if (this.cutting) return;
    this.cutting = true;
    this.phase = 'cut';
    this.targetZoom = this.demoZoom + 0.1;
    this.scene.tweens.add({
      targets: this.curtain,
      alpha: 1,
      duration: slow ? 260 : 160,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (this.destroyed) return;
        this.reset();
        this.cutting = false;
        this.scene.tweens.add({ targets: this.curtain, alpha: 0, duration: 340, ease: 'Sine.easeOut' });
      },
    });
  }

  // ------------------------------------------------------------------ la pelota
  private fire() {
    const b = this.ball;
    b.x = this.machineX - 15;
    b.y = this.m1Y;
    b.z = MUZZLE_Z;
    b.damp = undefined;
    if (this.special) {
      // ESPECIAL / ULTI: la máquina tira DIRECTO al personaje (bota delante de él y le llega a la raqueta): no hace falta moverse
      // (bota a 340 de él: le llega a media altura, ~60 en el ESPECIAL y ~85 donde arranca la ULTI)
      // (la ULTI también: avanza lo justo desde donde está y sus sombras quedan separadas detrás de él, así se ven aunque el avance sea corto)
      aimShot(b, this.pa.x + 340, this.pa.y, SHOT_SPEED * SPECIAL_SERVE_K, 18);
      this.armSpecial();
    } else {
      // destino: en el fondo de su lado, a un costado (alterna): obliga a moverse
      const tx = COURT.left + 190;
      const ty = LAT_C + this.side * 135;
      aimShot(b, tx, ty, SHOT_SPEED * 0.8, 18);
    }
    this.ballOn = true;
    this.bounces = 0;
    this.phase = 'flight';
    this.clock = 0;
    // (09-12-2026, usuario) DEFENSIVO DE MASCOTA: mientras viene la pelota, el personaje sigue en REPOSO (movimientos-1), sin la guardia
    this.pl.setReady(!(petOfDefensive(this.power) && !this.special));
    this.machineLight.setFillStyle(0x35c85a);
    this.snd('golpe-fuerte', 0.5);
    // retroceso de la máquina y fogonazo en la boca
    const ks = this.machine.scaleX;
    this.scene.tweens.add({ targets: this.machine, scaleX: ks * 1.07, scaleY: ks * 0.93, duration: 70, yoyo: true, ease: 'Quad.easeOut' });
    const mp = project(this.machineX, LAT_C);
    const my = mp.sy - 76 * ks;
    const flash = this.st.add.circle(mp.sx, my, 26 * ks, 0xfff1b8, 0.9).setDepth(mp.sy + 3).setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({ targets: flash, scale: 2.4, alpha: 0, duration: 200, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
    for (let i = 0; i < 6; i++) {
      const puff = this.st.add.circle(mp.sx + rand(-10, 10) * ks, my + rand(-6, 6) * ks, rand(6, 11) * ks, 0xd8dcea, 0.55).setDepth(mp.sy + 2);
      this.scene.tweens.add({ targets: puff, x: puff.x + rand(-34, 34) * ks, y: puff.y + rand(10, 40) * ks, scale: 2.1, alpha: 0, duration: rand(280, 480), onComplete: () => puff.destroy() });
    }
  }

  private stepPhysics(dt: number) {
    if (!this.ballOn) return;
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) {
      const vz0 = this.ball.vz;
      const vx0 = this.ball.vx;
      const ev = stepBall(this.ball, dt / n);
      // un bote de verdad (la pelota rodando también da "bote" en cada paso: no cuenta)
      const real = ev === 'bounce' && vz0 < -120;
      if (real && this.special && !this.impacted && this.ball.x > NET_X) this.specialBounces++;
      if (real && this.struck && (!this.special || this.impacted)) this.afterBounces++;
      else if (real && this.ball.x < NET_X) this.bounces++;
      if (real) {
        const p = project(this.ball.x, this.ball.y);
        if (this.infernoFlight && this.el === 'fire' && !this.fireGroundImpactShown) {
          this.fireGroundImpactShown = true;
          infernoGroundFx(this.st, p.sx, p.sy, p.s, 'fire');
        } else if (!(this.rb?.power && !this.infernoFlight && this.special?.kind === 'smash'
          && this.ball.x > NET_X && this.specialBounces === 1
          && smashBounceImpactFx(this.st, this.el as SmashPower, p.sx, p.sy, p.s, p.sy - 0.4)) && !bounceImpactFx(this.st, p.sx, p.sy, p.s, p.sy - 0.4)) {
          const r = this.st.add.ellipse(p.sx, p.sy, 34 * p.s, 11 * p.s).setStrokeStyle(2.5 * p.s, 0xffffff, 0.8).setDepth(p.sy - 0.4);
          this.scene.tweens.add({ targets: r, scale: 2.4, alpha: 0, duration: 300, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
        }
      }
      if (ev === 'net') {
        this.netView.hit(this.ball.y, this.ball.z, vx0);
        this.ball.vx = Math.abs(this.ball.vx) * 0.2;
      }
    }
  }

  /** Mientras vuela hacia el jugador: al cruzar la red se activa el DEFENSIVO; luego se mueve el movimiento y se golpea en su momento. */
  private stepFlight(dt: number) {
    if (this.special) return this.stepSpecial(dt);
    if (!this.activated && this.ball.x < NET_X - 25) {
      this.activated = true;
      this.run = this.exec();
      this.runT = 0;
      if (!this.run) {
        this.cut(false);
        return;
      }
      this.targetZoom = 1.06;
    }
    const r = this.run;
    if (!r) return;
    this.runT += dt;
    r.update(dt);
    if (!this.swung && this.runT >= r.swingAt) {
      this.swung = true;
      this.pl.facing = r.facing !== 0 ? r.facing : this.ball.y > this.pa.y ? 1 : -1;
      if (this.special) this.pl.swing(true, true, true);
      else this.pl.swing(false, false, false, false);
    }
    if (!this.struck && this.runT >= r.hitAt) this.strike();
  }

  /** El contacto: la pelota sale devuelta hacia la máquina y se ve el golpe. */
  private strike() {
    this.struck = true;
    if (this.power === 'slowmo' && !this.special) {
      this.slowK = 1; // (09-12-2026) TIEMPO LENTO: al golpear, el mundo vuelve a su velocidad y se aclara
      this.darkWant = 0;
    }
    const b = this.ball;
    b.z = Math.max(b.z, 22);
    if (this.special) {
      this.launchSpecial();
      this.phase = 'after';
      this.clock = 0;
      this.pl.setReady(false);
      return;
    }
    // (14-12-2026, usuario) IMPACTO (id 'slowmo'): cae casi en el MEDIO del cuadro de saque, como en el partido (MeteorCtl.aimReturn, el mismo cálculo)
    if (this.power === 'slowmo' && !slowmoCineDev()) {
      const t = impactReturnTarget(-this.side, LAT_C, (COURT.bottom - COURT.top) / 2);
      aimShot(b, t.x, t.y, SHOT_SPEED * 0.85, 18);
    } else aimShot(b, COURT.right - 230, LAT_C - this.side * 90, SHOT_SPEED * 0.95, 18);
    this.bounces = 0;
    const p = project(b.x, b.y, b.z);
    // (09-12-2026) como en el partido: el golpe del DEFENSIVO lleva su escudo; el de un efecto de pelota, el golpe normal; sin las hojas, el aro de antes
    const drawn = this.look
      ? this.st.textures.exists('fx-golpe') && (playImpact(this.st, p.sx, p.sy, 0.5, p.s), true)
      : defensiveImpactFx(this.st, p.sx, p.sy, p.s, p.sy + 9);
    if (!drawn) {
      const ring = this.st.add.circle(p.sx, p.sy, 16, 0xffffff, 0).setStrokeStyle(6, 0xffffff, 0.95).setDepth(p.sy + 8).setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({ targets: ring, scale: 4, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
      const star = this.st.add.star(p.sx, p.sy, 8, 6, 44, 0xfff1b8, 0.9).setDepth(p.sy + 9).setBlendMode(Phaser.BlendModes.ADD).setScale(0.3);
      this.scene.tweens.add({ targets: star, scale: 1.2, angle: 40, alpha: 0, duration: 260, ease: 'Cubic.easeOut', onComplete: () => star.destroy() });
    }
    this.shake(3);
    this.snd('golpe-fuerte', 0.7);
    this.phase = 'after';
    this.clock = 0;
    this.pl.setReady(false);
  }

  private renderBall() {
    if (this.rb) {
      // ESPECIAL / ULTI: la pelota del partido con su humo, el efecto de su elemento y la bola del INFERNO (MatchScene.update)
      const rb = this.rb;
      rb.setVisible(this.ballOn);
      // (21-11-2026, usuario) HURACÁN, 1.er golpe: la pelota NO es 'power' pero sí vuela como BOLA DE ENERGÍA (como en el partido): la demo de energía lo pide con setBall(true, true)
      if (!rb.power && !this.keepFlight) this.infernoFlight = false;
      rb.quietFx = this.infernoFlight;
      rb.render(this.lastDt);
      const vis = this.ballOn && rb.sprite.visible;
      const smashOn = rb.power && !this.infernoFlight;
      this.smoke?.update(this.lastDt, rb.s, smashOn, false, vis);
      this.elFx?.update(this.lastDt, rb.s, smashOn, false, vis);
      this.fireBall?.update(rb.s, this.infernoFlight, vis);
      this.renderGlow();
      this.renderCharge();
      return;
    }
    this.ballC.setVisible(this.ballOn);
    this.ballShadow.setVisible(this.ballOn);
    this.ballTrail.setVisible(this.ballOn);
    if (!this.ballOn) return;
    const { x, y, z } = this.ball;
    const ground = project(x, y, 0);
    const air = project(x, y, z);
    const k = Math.max(0.5, 1 - z / 320);
    this.ballShadow.setPosition(ground.sx, ground.sy).setScale(k * ground.s * 0.95).setAlpha(0.55 * k + 0.1).setDepth(1);
    const scale = air.s * 0.8 * (1 + Math.min(z, 220) / 700);
    this.ballC.setPosition(air.sx, air.sy).setScale(scale).setDepth(ground.sy + 2);
    this.ballTrail.setDepth(ground.sy + 1);
    // MODO EFECTO DE PELOTA: la devolución lleva la estela del efecto (como en el partido); la pelota de la máquina, la blanca de siempre
    if (this.look && this.struck) {
      const fx: TrailFx = this.look.fx ?? 'plain';
      this.ribbon.push({ x: air.sx, y: air.sy, col: this.look.trail });
      if (this.ribbon.length > 20) this.ribbon.shift();
      this.ballTrail.clear();
      drawRibbon(this.ballTrail, this.ribbon, { scale, charged: false, boost: 0, fx, now: this.scene.time.now });
      if (this.fxParts) {
        this.fxParts.g.setDepth(ground.sy + 2);
        this.fxParts.tick(fx !== 'plain' ? fx : null, air.sx, air.sy, scale, this.lastDt);
      }
      return;
    }
    // estela corta, blanca
    this.trailPts.push({ x: air.sx, y: air.sy });
    if (this.trailPts.length > 14) this.trailPts.shift();
    const g = this.ballTrail.clear();
    const n = this.trailPts.length;
    for (let i = 1; i < n; i++) {
      const a = this.trailPts[i - 1];
      const b = this.trailPts[i];
      const t = i / n;
      const wk = this.wideTrail ? DOG_CAM.trailK : 1; // (usuario) la devolución de la EMBESTIDA, más ancha
      g.lineStyle((2 + t * 9) * scale * wk, 0xffffff, t * (this.wideTrail ? 0.55 : 0.4)).lineBetween(a.x, a.y, b.x, b.y);
    }
  }

  // ------------------------------------------------------------------ el movimiento de cada poder (los mismos pasos que el partido)
  /** Punto de golpeo (igual que MatchScene.dashPlan): el primero a partir de `minT` s, tras el 1er bote; si no hay, volea. */
  private plan(minT: number): { x: number; y: number; t: number } | null {
    const s = { ...this.ball };
    let bounces = this.bounces;
    let volley: { x: number; y: number; t: number } | null = null;
    const dt = 1 / 120;
    for (let t = 0; t < 4; t += dt) {
      const ev = stepBall(s, dt);
      if (ev === 'net') return null;
      if (ev === 'bounce' && s.x < NET_X && ++bounces >= 2) break;
      if (t < minT || s.x > NET_X - 30) continue;
      const reachable = s.x >= P_X[0] - DASH_BACK_REACH && s.x <= P_X[1] + 30 && s.y >= Y_MIN - 30 && s.y <= Y_MAX + 30 && s.z < HIT_MAX_Z * 0.85;
      if (!reachable) continue;
      if (bounces >= 1 && s.z < HIT_MAX_Z * 0.7) return { x: s.x, y: s.y, t };
      if (!volley) volley = { x: s.x, y: s.y, t };
    }
    return volley;
  }

  private exec(): Run | null {
    if (this.look) return this.execRun();
    switch (this.power) {
      case 'blink':
        return this.execBlink();
      case 'lightning':
        return this.execLightning();
      case 'slowmo':
        // (09-12-2026, usuario) METEORO (id 'slowmo'); la cinemática anterior de TIEMPO LENTO solo con localStorage 'dev.slowmoCine' = '1' (como el partido)
        return slowmoCineDev() ? this.execSlowmo() : this.execMeteor();
      case 'flash':
        return this.execFlash();
      case 'shadow':
        return this.execShadow();
      case 'wings':
        return this.execWings();
      case 'jump':
        return this.execJump();
      case 'skate':
        return this.execSkate();
      case 'perro':
      case 'flaca':
      case 'gorda':
      case 'oddie':
        return this.execDog() ?? this.execDash();
      default:
        return this.execDash();
    }
  }

  private ghost(i: number, ch: Phaser.GameObjects.Container = this.pl) {
    this.dashFx.ghost(ch, i, ch.depth, this.stage);
  }

  private snd(name: string, vol = 0.6) {
    try {
      sfx(this.scene, name, vol);
    } catch {
      /* sin audio */
    }
  }

  /** MODO EFECTO DE PELOTA: corre normal (sin DEFENSIVO) hasta el punto de golpeo y devuelve. */
  private execRun(): Run | null {
    const plan = this.plan(0.3);
    if (!plan) return null;
    const from = { x: this.pa.x, y: this.pa.y };
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const runT = Math.max(0.2, plan.t - 0.12);
    let t = 0;
    this.pl.setMoving(true, Math.sign(ty - from.y) || 1);
    return {
      hitAt: plan.t,
      swingAt: plan.t - SWING_LEAD,
      facing: 0,
      update: (dt) => {
        t += dt;
        const k = Math.min(1, t / runT);
        const e = k * k * (3 - 2 * k);
        this.pa.x = from.x + (tx - from.x) * e;
        this.pa.y = from.y + (ty - from.y) * e;
        if (k >= 1) this.pl.setMoving(false, 0);
      },
      cleanup: () => this.pl.setMoving(false, 0),
    };
  }

  /** DASH: sprint hasta la pelota con sombras (el de siempre). */
  private execDash(): Run | null {
    const from = { x: this.pa.x, y: this.pa.y };
    const smp = sampleTrajectory(this.ball, this.bounces, stepBall, NET_X, HIT_MAX_Z, BOX);
    const plan = smp ? planSprint(smp, from, PLAYER_SPEED, BOUNDS) : null;
    if (!plan) return null;
    const r: DashRun = createRun(from, plan, PLAYER_SPEED);
    this.pl.setSprint(true, r.dirX);
    const p = project(from.x, from.y);
    this.dashFx.burst(p.sx, p.sy, p.s * VIEW.CHAR_K, this.pl.depth);
    this.snd(dashSfx(getProfile().smash));
    let landed = false;
    let ended = false;
    return {
      hitAt: plan.t,
      swingAt: plan.t - SWING_LEAD,
      facing: 0,
      update: (dt) => {
        const st = stepRun(r, dt);
        this.pa.x = st.pos.x;
        this.pa.y = st.pos.y;
        if (st.ghosts.length) {
          placeActor(this.pl, this.pa);
          for (const i of st.ghosts) this.ghost(i);
        }
        if (st.entered === 'land' && !landed) {
          landed = true;
          this.pl.setSprint(false, r.dirX, true);
        }
        if (st.phase === 'done' && !ended) {
          ended = true;
          this.pl.setSprint(false, r.dirX, false);
        }
      },
      cleanup: () => this.pl.setSprint(false, r.dirX, false),
    };
  }

  /** DESTELLO: desaparece dejando una estela, reaparece junto a la pelota y devuelve de revés. */
  private execBlink(): Run | null {
    const normal = this.plan(BLINK.out + BLINK.in + BLINK.swingLead + 0.02);
    const plan = normal ?? this.plan(BLINK.fastOut + BLINK.fastIn + 0.1);
    if (!plan) return null;
    const fast = !normal;
    const from = { x: this.pa.x, y: this.pa.y };
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y + BLINK.side, Y_MIN, Y_MAX);
    const out = fast ? BLINK.fastOut : BLINK.out;
    const inn = fast ? BLINK.fastIn : BLINK.in;
    const a = project(from.x, from.y);
    const b = project(tx, ty);
    const k = a.s * VIEW.CHAR_K;
    this.dashFx.burst(a.sx, a.sy, k, this.pl.depth, 0x45d9ff);
    this.snd('dash-destello');
    if (Math.hypot(tx - from.x, ty - from.y) > 40) {
      for (let i = 0; i < 3; i++) {
        const f = (i + 1) / 4;
        this.pa.x = from.x + (tx - from.x) * f;
        this.pa.y = from.y + (ty - from.y) * f;
        placeActor(this.pl, this.pa);
        this.ghost(i);
      }
      this.pa.x = from.x;
      this.pa.y = from.y;
      placeActor(this.pl, this.pa);
    }
    this.dashFx.streak(a.sx, a.sy - 70 * k, b.sx, b.sy - 70 * k, k, this.pl.depth);
    defFx.portal(this.st, from.x, from.y, 0x45d9ff, 0xd9f7ff);
    let t = 0;
    let moved = false;
    return {
      hitAt: plan.t,
      swingAt: plan.t - BLINK.swingLead,
      facing: -1,
      update: (dt) => {
        t += dt;
        if (t < out) this.pa.warp = 1 - easeIn(t / out);
        else {
          if (!moved) {
            moved = true;
            this.pa.x = tx;
            this.pa.y = ty;
            defFx.portal(this.st, tx, ty, 0x45d9ff, 0xd9f7ff);
          }
          this.pa.warp = t < out + inn ? clamp(backOut((t - out) / inn), 0, 1) : 1;
        }
      },
      cleanup: () => {
        this.pa.warp = 1;
      },
    };
  }

  /** RELÁMPAGO (épico): azul neón, rayo hasta la pelota con rastro de rayos en el suelo, reaparece y devuelve de revés (como en el partido). */
  private execLightning(): Run | null {
    const normal = this.plan(LIGHTNING.chg + LIGHTNING.out + LIGHTNING.in + LIGHTNING.swingLead + 0.02);
    const plan = normal ?? this.plan(LIGHTNING.fastChg + LIGHTNING.fastOut + LIGHTNING.fastIn + 0.1);
    if (!plan) return null;
    const fast = !normal;
    const from = { x: this.pa.x, y: this.pa.y };
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y + LIGHTNING.side, Y_MIN, Y_MAX);
    const chg = fast ? LIGHTNING.fastChg : LIGHTNING.chg;
    const out = fast ? LIGHTNING.fastOut : LIGHTNING.out;
    const inn = fast ? LIGHTNING.fastIn : LIGHTNING.in;
    const a = project(from.x, from.y);
    const b = project(tx, ty);
    const pl = this.pl;
    this.snd('dash-electirco-1', 0.8);
    lightningBodyFx(this.st, () => {
      const f = project(this.pa.x, this.pa.y);
      return { x: f.sx, y: f.sy, headY: f.sy - 150 * f.s * VIEW.CHAR_K * 0.9 };
    }, (chg + out + inn) * 1000 + 220, pl, this.stage, true);
    let t = 0;
    let flashed = false;
    let moved = false;
    return {
      hitAt: plan.t,
      swingAt: plan.t - LIGHTNING.swingLead,
      facing: -1,
      update: (dt) => {
        t += dt;
        if (t < chg) return;
        if (!flashed) {
          flashed = true;
          lightningDashFlash(this.st, a.sx, a.sy, b.sx, b.sy, a.s, 150 * a.s * VIEW.CHAR_K * 0.9);
          lightningFloorTrail(this.st, a.sx, a.sy, b.sx, b.sy, a.s * VIEW.CHAR_K);
        }
        if (t < chg + out) this.pa.warp = 1 - easeIn((t - chg) / out);
        else {
          if (!moved) {
            moved = true;
            this.pa.x = tx;
            this.pa.y = ty;
          }
          this.pa.warp = t < chg + out + inn ? clamp(backOut((t - chg - out) / inn), 0, 1) : 1;
        }
      },
      cleanup: () => {
        this.pa.warp = 1;
      },
    };
  }

  private execFlash(): Run | null {
    const plan = this.plan(0.05);
    if (!plan) return null;
    const cine = (this.cine ??= new SmashCinematic(this.st));
    let elapsed = 0;
    let started = false;
    return {
      hitAt: Infinity,
      swingAt: Infinity,
      facing: -1,
      update: (dt) => {
        elapsed += dt;
        if (started || elapsed < plan.t) return;
        started = true;
        const to = { x: clamp(this.ball.x - 10, P_X[0], P_X[1]), y: clamp(this.ball.y + 18, Y_MIN, Y_MAX) };
        playDefensiveFlash(this.st, cine, this.pl, spritesIn(this.pl), this.pa, this.ball, {
          appear: () => Object.assign(this.pa, to),
          hit: () => this.strike(),
        });
      },
      cleanup: () => { if (started && cine.active) cine.cancel(); },
    };
  }

  /**
   * (usuario) EMBESTIDA del PERRO, como en el partido (MatchScene.playDogDef): al llegar la pelota se congela todo (slowK 0), el perro corre en
   * bucle (perro-dash) hasta ella, le da el cabezazo (perro-embestida, una vez) y la devuelve; el mundo sigue y acaba sus cuadros. Sin efectos.
   */
  /** cámara de la EMBESTIDA (0 = normal, 1 = cerca de la pelota) y el punto de la pelota (pantalla del escenario) */
  private dogCam = 0;
  private dogCamPt: { sx: number; sy: number } | null = null;
  private dogRun: { spr: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse; from: { x: number; y: number }; ball: { x: number; y: number; z: number }; runMs: number; hitMs: number; t0: number; sfxOn?: boolean } | null = null;
  /** la devolución del cabezazo lleva la estela más ancha (hasta el siguiente ciclo) */
  private wideTrail = false;

  private execDog(): Run | null {
    const p = this.pet;
    if (!p || !petDefReady(this.scene, this.petId)) return null;
    const plan = this.plan(0.05);
    if (!plan) return null;
    let elapsed = 0;
    let hitMs = 0;
    let pjFrom: { x: number; y: number } | null = null;
    let pjTo: { x: number; y: number } | null = null;
    let pjDir = 1;
    let pjRunMs = 1;
    let pjWalk = false;
    return {
      hitAt: Infinity,
      swingAt: Infinity,
      facing: -1,
      update: (dt) => {
        if (!this.dogRun) {
          if (this.struck) return;
          elapsed += dt;
          // (usuario) cuando la pelota da el BOTE (ya subiendo un poco) se pausa y empieza; sin bote (volea), en el punto previsto
          const bounced = this.bounces >= 1 && this.ball.z > 12 && this.ball.vz > 0;
          if (!bounced && elapsed < plan.t + 0.25) return;
          // la pelota llegó: se congela la jugada y sale el perro
          const ball = { x: this.ball.x, y: this.ball.y, z: this.ball.z };
          const from = { ...p.pos };
          const runMs = dogDefRunMs(Math.hypot(ball.x - from.x, ball.y - from.y), this.petId);
          hitMs = dogDefHitMs(runMs, this.petId);
          this.slowK = 0;
          // penumbra: solo se ven el personaje, la mascota y la pelota (la misma del TIEMPO LENTO)
          this.dk ??= new EnergyCineFx(this.st);
          this.darkWant = DOG_CAM.dark;
          this.darkOn = true;
          this.dogRun = { spr: this.st.add.sprite(0, 0, petArt(this.petId).dash, 0).setOrigin(0.5, 1), shadow: this.st.add.ellipse(0, 0, 10, 4, 0x000000, 0.3), from, ball, runMs, hitMs, t0: performance.now() };
          this.dogCamPt = project(ball.x, ball.y, ball.z);
          // (usuario) el personaje también va hacia la pelota, CAMINANDO y más lento que la mascota: queda a su lado, un poco detrás
          pjFrom = { x: this.pa.x, y: this.pa.y };
          const side = Math.sign(ball.y - this.pa.y) || 1;
          pjTo = { x: clamp(ball.x - DOG_PJ.ahead, P_X[0], P_X[1]), y: clamp(ball.y - side * DOG_PJ.back, Y_MIN, Y_MAX) };
          pjDir = Math.sign(pjTo.y - pjFrom.y) || 1;
          pjRunMs = Math.max(1, (Math.hypot(pjTo.x - pjFrom.x, pjTo.y - pjFrom.y) / DOG_PJ.speed) * 1000);
          pjWalk = true;
          // (09-12-2026, usuario) al pausarse la pelota sale CORRIENDO (de reposo a la carrera); al golpear la mascota vuelve al reposo
          this.pl.setReady(false);
          this.pl.setMoving(true, pjDir);
          this.pjAnimRate(DOG_PJ.anim);
          return;
        }
        // misma velocidad todo el camino; al llegar se para (aunque la mascota aún no golpee)
        if (pjFrom && pjTo && !this.struck) {
          const k = Math.min(1, (performance.now() - this.dogRun.t0) / pjRunMs);
          if (k >= 1 && pjWalk) {
            pjWalk = false;
            this.pl.setMoving(false, 0);
            this.pjAnimRate(1);
          }
          this.pa.x = pjFrom.x + (pjTo.x - pjFrom.x) * k;
          this.pa.y = pjFrom.y + (pjTo.y - pjFrom.y) * k;
        }
        if (!this.struck && performance.now() - this.dogRun.t0 >= hitMs) {
          this.slowK = 1;
          this.strikeDog();
          // (09-12-2026, usuario) al devolver la mascota, el personaje se queda QUIETO (reposo, movimientos-1) donde está
          if (pjFrom && pjWalk) {
            pjWalk = false;
            this.pl.setMoving(false, 0);
            this.pjAnimRate(1);
          }
        }
      },
      cleanup: () => {
        this.slowK = 1;
        this.darkWant = 0;
        this.scene.tweens.killTweensOf(this.pa);
        if (pjFrom) {
          this.pl.setSprint(false, 0);
          this.pl.setMoving(false, 0);
          this.pjAnimRate(1);
        }
        this.endDogRun();
      },
    };
  }

  /** Ritmo de las animaciones del personaje (1 = el de siempre). */
  private pjAnimRate(rate: number) {
    for (const sp of spritesIn(this.pl)) if (sp.anims) sp.anims.timeScale = rate;
  }

  /** El cabezazo de la demostración: la pelota vuelve hacia la máquina (sin el destello ni el escudo del golpe: solo los sprites del perro). */
  private strikeDog() {
    this.struck = true;
    const b = this.ball;
    b.z = Math.max(b.z, 20);
    // el impacto del SMASH normal (el sprite del saque, como MatchScene.simpleSmashImpact) y la estela más ancha
    const p = project(b.x, b.y, b.z);
    if (!playServeImpact(this.st, p.sx, p.sy, 1, p.s, true, 1.6)) playImpact(this.st, p.sx, p.sy, 0.9, p.s); // (usuario) más grande: que se note
    this.wideTrail = true;
    this.darkWant = 0;
    aimShot(b, COURT.right - 230, LAT_C - this.side * 90, SHOT_SPEED * 0.95, 18);
    this.bounces = 0;
    this.snd('golpe-fuerte', 0.6);
    this.shake(3);
    this.phase = 'after';
    this.clock = 0;
  }

  private endDogRun() {
    const d = this.dogRun;
    if (!d) return;
    this.dogRun = null;
    d.spr.destroy();
    d.shadow.destroy();
    // el perro de siempre sigue desde donde dio el cabezazo (vuelve corriendo al lado del personaje)
    if (this.pet) Object.assign(this.pet.pos, { x: clamp(d.ball.x, P_X[0], P_X[1]), y: d.ball.y - 20 });
  }

  /** Cada fotograma de la EMBESTIDA (la misma cuenta que el partido: mascotas/mascotaArt.ts). true = el perro de la EMBESTIDA está en pantalla. */
  private renderDogRun(): boolean {
    const d = this.dogRun;
    if (!d) return false;
    const pose = dogDefPose(performance.now() - d.t0, d.runMs, this.petId);
    if (pose.done) {
      this.endDogRun();
      return false;
    }
    const scaleAt = (s: number) => (150 * s * VIEW.CHAR_K * 1.2 * 0.42) / 185;
    const L = dogDefLayout(pose, project(d.from.x, d.from.y), project(d.ball.x, d.ball.y), project(d.ball.x, d.ball.y, d.ball.z), scaleAt);
    d.spr.setTexture(pose.key, pose.frame).setFlipX(L.flip).setOrigin(0.5, L.originY).setScale(L.scale).setPosition(L.sx, L.sy - L.lift).setDepth(L.sy + 0.5);
    if (pose.kind === 'dash') petDashFx(this.st.add, this.scene.tweens, d.spr, L.flip ? -1 : 1, this.petId);
    if (pose.kind === 'dash' && !d.sfxOn) {
      d.sfxOn = true; // (cambio 861) el sonido del DASH al arrancar la carrera de la mascota
      sfx(this.scene, 'dash-1');
    }
    const shW = 150 * L.s * VIEW.CHAR_K * 1.2 * 0.4;
    d.shadow.setPosition(L.sx, L.sy).setDisplaySize(shW, shW / 3).setDepth(L.sy - 1.01).setAlpha(0.3 * (1 - 0.5 * pose.lift));
    return true;
  }

  /** Corre en cámara lenta, se estira con la cámara cerca y devuelve la pelota. */
  private execSlowmo(): Run | null {
    const plan = this.plan(SLOWMO.minT);
    if (!plan) return null;
    const cine = (this.cine ??= new SmashCinematic(this.st));
    const from = { x: this.pa.x, y: this.pa.y };
    const side = plan.y > from.y ? 1 : -1;
    const tx = clamp(plan.x - 18 - SLOWMO.ax, P_X[0], P_X[1]);
    const ty = clamp(plan.y - side * (LUNGE_ARM + SLOWMO.ay), Y_MIN, Y_MAX);
    const runT = Math.max(0.3, plan.t - SLOWMO.lead);
    // ritmo de las zancadas = lo que avanza en pantalla (el mundo va a SLOWMO.k)
    const rate = runAnimRate(((Math.hypot(tx - from.x, ty - from.y) / runT) * SLOWMO.k) / PLAYER_SPEED);
    const pl = this.pl;
    this.slowK = SLOWMO.k;
    this.dk ??= new EnergyCineFx(this.st);
    this.dk.hide();
    this.darkWant = SLOWMO.dark;
    this.darkOn = true;
    pl.setSprint(true, Math.sign(ty - from.y) || 1);
    const p0 = project(from.x, from.y);
    this.dashFx.burst(p0.sx, p0.sy, p0.s * VIEW.CHAR_K, pl.depth, 0x9be7ff);
    this.snd('dash-destello', 0.6);
    this.flash(120, 0xbfe6ff);
    let t = 0;
    let stage = 0;
    let ghosts = 0;
    const run: Run = {
      hitAt: 1e9, // lo fija la cinemática al terminar
      swingAt: 1e9,
      facing: 0,
      update: (dt) => {
        if (stage !== 0) return;
        for (const sp of spritesIn(pl)) if (sp.anims) sp.anims.timeScale = rate;
        t += dt;
        const k = Math.min(1, t / runT);
        const e = k * k * (3 - 2 * k);
        this.pa.x = from.x + (tx - from.x) * e;
        this.pa.y = from.y + (ty - from.y) * e;
        if (ghosts < 3 && k >= (ghosts + 1) / 4) {
          placeActor(pl, this.pa);
          this.ghost(ghosts++);
        }
        if (k < 1) return;
        stage = 1;
        this.slowK = 1;
        pl.setSprint(false, 0);
        pl.facing = side;
        if (!pl.lunge(side)) pl.swing(false, false, false, false);
        const sprites = spritesIn(pl);
        for (const sp of sprites) if (sp.anims) sp.anims.timeScale = SLOWMO.spriteK;
        // la pelota queda quieta durante la cinemática: la estirada termina junto a ella
        const b = this.ball;
        const to = { x: clamp(b.x - 18, P_X[0], P_X[1]), y: clamp(b.y - side * LUNGE_ARM, Y_MIN, Y_MAX) };
        const st0 = { x: this.pa.x, y: this.pa.y };
        this.targetZoom = SLOWMO.demoZoom;
        this.focusOn = true;
        cine.start({
          profile: SLOWMO_CINE,
          freeze: sprites,
          executor: sprites,
          leadMs: SLOWMO.leadMs,
          focus: () => this.focus(),
          onFrame: (e) => {
            const u = Math.min(1, e / (SLOWMO.hitMs - 150));
            const m = u * u * (3 - 2 * u);
            this.pa.x = st0.x + (to.x - st0.x) * m;
            this.pa.y = st0.y + (to.y - st0.y) * m;
            this.targetZoom = SLOWMO.demoZoom + 0.35 * Math.max(0, (e - SLOWMO.zoomInMs) / (SLOWMO.hitMs - SLOWMO.zoomInMs));
          },
          onCancel: () => {
            this.focusOn = false;
            this.darkWant = 0;
          },
          onHit: () => {
            stage = 2;
            this.focusOn = false;
            this.darkWant = 0;
            this.pa.x = to.x;
            this.pa.y = to.y;
            this.targetZoom = 1.06;
            run.hitAt = 0; // el contacto: strike() en el próximo fotograma (pelota fuerte hacia la máquina)
            this.shake(5);
            this.snd('electricidad', 0.6);
          },
        });
      },
      cleanup: () => {
        this.slowK = 1;
        this.focusOn = false;
        this.darkWant = 0;
        cine.cancel();
        pl.setSprint(false, 0);
      },
    };
    return run;
  }
  /** SOMBRA: un clon oscuro corre hasta la pelota y cambias tu lugar con él. */
  private execShadow(): Run | null {
    const plan = this.plan(SHADOW.runMin + 0.08);
    if (!plan) return null;
    const from = { x: this.pa.x, y: this.pa.y };
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.08, SHADOW.runMin, SHADOW.runMax);
    const clone = new Character(this.scene, 0, 0, playerLook(this.skin), 'back');
    this.stage.add(clone);
    for (const sp of spritesIn(clone)) sp.setTint(SHADOW.tint);
    clone.setAlpha(SHADOW.alpha);
    clone.setSprint(true, ty - from.y);
    const p0 = project(from.x, from.y);
    this.dashFx.burst(p0.sx, p0.sy, p0.s * VIEW.CHAR_K, this.pl.depth);
    this.snd('dash-shadow');
    const puff = { t: 0 };
    let ghosts = 0;
    let swapped = false;
    let t = 0;
    return {
      hitAt: plan.t,
      swingAt: plan.t - SWING_LEAD,
      facing: 0,
      update: (dt) => {
        t += dt;
        if (swapped) return;
        const k = Math.min(1, t / dur);
        const p = project(from.x + (tx - from.x) * k, from.y + (ty - from.y) * k);
        clone.setPosition(p.sx, p.sy).setScale(p.s * VIEW.CHAR_K).setDepth(p.sy);
        if (ghosts < 3 && t >= (dur / 4) * (ghosts + 1)) this.ghost(ghosts++, clone);
        defFx.shadowTrailPuff(this.st, this.scene.time.now, clone, puff);
        if (k < 1) return;
        swapped = true;
        // CAMBIO DE LUGAR: humo donde estabas, apareces en el punto y el clon se deshace
        defFx.portal(this.st, this.pa.x, this.pa.y, 0x5a32b8, 0xd4bfff);
        defFx.shadowSmoke(this.st, this.pa.x, this.pa.y, false);
        this.pa.x = tx;
        this.pa.y = ty;
        this.pa.warp = 1;
        defFx.portal(this.st, tx, ty, 0x9a6bff, 0xffffff);
        defFx.shadowSmoke(this.st, tx, ty, true);
        this.shake(3);
        this.scene.tweens.add({ targets: clone, alpha: 0, duration: 160, onComplete: () => clone.destroy() });
      },
      cleanup: () => {
        this.scene.tweens.killTweensOf(clone);
        if (clone.scene) clone.destroy();
      },
    };
  }

  /** SUPERSALTO: salto en parábola hasta la pelota; cae con onda de choque y grietas. */
  private execJump(): Run | null {
    const plan = this.plan(JUMP.airMin + 0.06);
    if (!plan) return null;
    const from = { x: this.pa.x, y: this.pa.y };
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.06, JUMP.airMin, JUMP.airMax);
    this.pl.setMoving(false, 0);
    defFx.dust(this.st, from.x, from.y);
    defFx.jumpTakeoff(this.st, from.x, from.y);
    this.takeoffSquash();
    this.snd('dash-jump');
    let ghosts = 0;
    let landed = false;
    let t = 0;
    return {
      hitAt: plan.t,
      swingAt: plan.t - SWING_LEAD,
      facing: 0,
      update: (dt) => {
        t += dt;
        if (landed) return;
        const k = Math.min(1, t / dur);
        this.pa.x = from.x + (tx - from.x) * k;
        this.pa.y = from.y + (ty - from.y) * k;
        this.pa.lift = 4 * JUMP.height * k * (1 - k);
        if (ghosts < 3 && k >= (ghosts + 1) / 4) {
          placeActor(this.pl, this.pa);
          this.ghost(ghosts++);
        }
        if (k >= 1) {
          landed = true;
          this.pa.lift = 0;
          this.pa.x = tx;
          this.pa.y = ty;
          defFx.jumpLand(this.st, tx, ty);
          this.landSquash();
          this.shake(4);
        }
      },
      cleanup: () => {
        this.pa.lift = 0;
      },
    };
  }

  /** (03-12-2026) ALAS DE FUEGO: alas de fuego que aletean, vuelo en arco alto con plumas encendidas y caída con explosión de fuego. */
  private execWings(): Run | null {
    const plan = this.plan(WINGS.airMin + 0.06);
    if (!plan) return null;
    const from = { x: this.pa.x, y: this.pa.y };
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const dur = clamp(plan.t - 0.06, WINGS.airMin, WINGS.airMax);
    this.pl.setMoving(false, 0);
    wingsTakeoff(this.st, from.x, from.y);
    const jump = { f: 0 }; // (09-12-2026, usuario) los cuadros del salto del SUPER SMASH, como en el partido
    applySuperJump(this.pl, 0, jump);
    this.snd('jump-super-smash', 0.55); // (10-12-2026, usuario) el sonido del salto del SUPER SMASH
    const wings = new FireWings(this.st, this.pl, true); // (10-12-2026) de espaldas: las alas delante del cuerpo
    let landed = false;
    let t = 0;
    return {
      hitAt: plan.t,
      swingAt: plan.t - SWING_LEAD,
      facing: 0,
      update: (dt) => {
        t += dt;
        if (landed) return;
        const k = Math.min(1, t / dur);
        this.pa.x = from.x + (tx - from.x) * k;
        this.pa.y = from.y + (ty - from.y) * k;
        this.pa.lift = 4 * WINGS.height * k * (1 - k);
        placeActor(this.pl, this.pa);
        applySuperJump(this.pl, k, jump);
        wings.update(dt);
        if (k >= 1) {
          landed = true;
          wings.stop();
          this.pl.releaseRemate();
          this.pa.lift = 0;
          this.pa.x = tx;
          this.pa.y = ty;
          wingsLand(this.st, tx, ty);
          this.landSquash();
          this.shake(5);
        }
      },
      cleanup: () => {
        wings.stop();
        this.pl.releaseRemate();
        this.pa.lift = 0;
      },
    };
  }

  /** (09-12-2026, usuario) METEORO: salto altísimo hasta quedar sobre la pelota y caída en picada de fuego (los mismos pasos que el partido: fx/meteorFx.ts). */
  private execMeteor(): Run | null {
    // (10-12-2026, usuario) como en el partido: cuadro 1 y el 2 quieto 0,3 s en el suelo (METEOR_PREP) y despega con el 4
    const prepS = this.pl.rematePose(0) ? METEOR_PREP_S : 0;
    const plan = this.plan(METEOR.airMin + 0.06 + prepS);
    if (!plan) {
      if (prepS) this.pl.releaseRemate();
      return null;
    }
    const from = { x: this.pa.x, y: this.pa.y };
    const to = { x: clamp(plan.x - 18, P_X[0], P_X[1]), y: clamp(plan.y, Y_MIN, Y_MAX) };
    const dur = clamp(plan.t - 0.06 - prepS, METEOR.airMin, METEOR.airMax);
    this.pl.setMoving(false, 0);
    const jump = { f: 0 }; // (09-12-2026, usuario) los cuadros del salto del SUPER SMASH, como en el partido
    const takeoff = () => {
      meteorTakeoff(this.st, from.x, from.y);
      applySuperJump(this.pl, 0, jump);
      this.snd('jump-super-smash', 0.55); // (10-12-2026, usuario) el sonido del salto del SUPER SMASH
    };
    // (14-12-2026, usuario) IMPACTO: al empezar la pantalla se pone opaca (como defDim en el partido): solo se ven los personajes, la pelota y los efectos; se aclara al despegar
    if (prepS) {
      this.dk ??= new EnergyCineFx(this.st);
      this.darkWant = METEOR_DARK;
      this.darkOn = true;
    }
    if (!prepS) takeoff();
    let f1 = false;
    let landed = false;
    let t = -prepS;
    return {
      hitAt: plan.t,
      swingAt: plan.t - SWING_LEAD,
      facing: 0,
      update: (dt) => {
        const was = t;
        t += dt;
        if (landed) return;
        if (t < 0) {
          if (!f1 && t >= -prepS + METEOR_PREP.f1) {
            f1 = true;
            this.pl.rematePose(1);
          }
          return;
        }
        if (was < 0) {
          this.darkWant = 0;
          takeoff();
        }
        const k = Math.min(1, t / dur);
        const po = meteorPose(from, to, k);
        this.pa.x = po.x;
        this.pa.y = po.y;
        this.pa.lift = po.lift;
        placeActor(this.pl, this.pa);
        applySuperJump(this.pl, k, jump);
        meteorTrail(this.st, po.x, po.y, po.lift, this.pl.depth, po.falling);
        if (k >= 1) {
          landed = true;
          this.pl.releaseRemate();
          this.pa.lift = 0;
          this.pa.x = to.x;
          this.pa.y = to.y;
          meteorLand(this.st, to.x, to.y);
          this.landSquash();
          this.shake(7);
        }
      },
      cleanup: () => {
        this.darkWant = 0;
        this.pl.releaseRemate();
        this.pa.lift = 0;
      },
    };
  }


  /** PATINAJE: patina en línea hasta la pelota, inclinado, dejando un camino de hielo que se derrite. */
  private execSkate(): Run | null {
    const plan = this.plan(SKATE.minT + SKATE.lead);
    if (!plan) return null;
    const from = { x: this.pa.x, y: this.pa.y };
    const tx = clamp(plan.x - 18, P_X[0], P_X[1]);
    const ty = clamp(plan.y, Y_MIN, Y_MAX);
    const to = { x: tx, y: ty };
    const dur = clamp(plan.t - SKATE.lead, SKATE.minT, SKATE.maxT);
    const dirX = Math.sign(ty - from.y) || 1;
    this.pl.setMoving(false, 0);
    this.pl.setSprint(true, dirX);
    const trail = new IceTrail(this.st);
    trail.add(from.x, from.y);
    const p0 = project(from.x, from.y);
    this.dashFx.burst(p0.sx, p0.sy, p0.s * VIEW.CHAR_K, this.pl.depth);
    this.snd('dash-destello', 0.5);
    let ghosts = 0;
    let done = false;
    let t = 0;
    return {
      hitAt: plan.t,
      swingAt: plan.t - SWING_LEAD,
      facing: 0,
      update: (dt) => {
        t += dt;
        if (done) return;
        const k = Math.min(1, t / dur);
        const e = skateEase(k);
        this.pa.x = from.x + (tx - from.x) * e;
        this.pa.y = from.y + (ty - from.y) * e;
        this.pa.spin = skateLean(from, to, k);
        trail.add(this.pa.x, this.pa.y);
        if (ghosts < 2 && k >= (ghosts + 1) / 3) {
          placeActor(this.pl, this.pa);
          this.ghost(ghosts++);
        }
        if (k >= 1) {
          done = true;
          this.pa.spin = undefined;
          this.pa.x = tx;
          this.pa.y = ty;
          trail.finish();
          this.pl.setSprint(false, dirX, true);
          iceSprayFx(this.st, tx, ty, dirX);
        }
      },
      cleanup: () => {
        this.pa.spin = undefined;
        this.pl.setSprint(false, dirX, false);
        trail.destroy();
      },
    };
  }

  // ------------------------------------------------------------------ ESPECIAL y ULTI (modo `special`): los pasos del partido
  /** Al disparar la máquina: el ESPECIAL se arma (brillo del color del poder y sonido de carga, como activateSmash). La ULTI, armada sin más. */
  private armSpecial() {
    const sp = this.special!;
    if (sp.kind === 'charge') {
      // CARGANDO GOLPE: se pone en guardia de carga apenas sale la pelota y el aro crece hasta el máximo mientras viene
      this.pl.setCharging(true);
      this.chargeT = 0;
      this.chargeBurstDone = false;
      this.playCharge(0.5);
      return;
    }
    if (this.tulipUltiDemo) this.targetZoom = this.demoZoom; // (14-12-2026, usuario) TULIPÁN: se aleja mientras carga (lo suaviza el zoom de cada cuadro)
    this.rb?.setElement((sp.kind === 'smash' ? this.el : 'fire') as SmashPower);
    if (sp.kind === 'smash') {
      this.playCharge(0.6);
      if (!smashArmedGlow(this.el as SmashPower)) return; // (09-12-2026, usuario) épicos y legendarios: sin halo
      const col = SMASH_LOOK[this.el as SmashPower].ring;
      this.glow = this.scene.textures.exists('fx-inferno-glow') ? this.st.add.image(0, 0, 'fx-inferno-glow').setTint(col) : this.st.add.ellipse(0, 0, 100, 100, col, 0.5);
      this.glow.setBlendMode(Phaser.BlendModes.ADD);
    }
  }

  /** Elige el efecto de CARGA: con su hoja (fuego, energía, tulipán, rayo) el ChargeSpriteFx del partido; el clásico (o sin hoja), el aro dibujado. */
  private useCharge(id: ChargeFxId) {
    this.chargeId = id;
    this.chargeFx?.hide();
    this.chargeRing?.setVisible(false);
    if (isSpriteCharge(id) && chargeFxReady(this.scene, id)) {
      this.chargeFx ??= new ChargeSpriteFx(this.st);
      this.chargeFx.use(id);
    } else {
      this.chargeFx?.destroy();
      this.chargeFx = null;
      this.chargeRing ??= this.st.add.ellipse(0, 0, 120, 40, 0x6ec1ff, 0.25).setStrokeStyle(5, 0xd6f0ff, 0.9).setVisible(false);
    }
  }

  /** El aro de la carga bajo los pies (MatchScene.renderCharge): crece en ~1,1 s hasta el máximo y late; al golpear se disipa. */
  private renderCharge() {
    if (this.special?.kind !== 'charge') return;
    const dt = this.lastDt;
    if (this.chargeT !== null) this.chargeT += dt;
    const v = this.chargeT === null ? null : Math.min(1, this.chargeT / 1.1);
    const p = project(this.pa.x, this.pa.y);
    // (09-12-2026, usuario) VOLCÁN / GALAXIA: al llenar, temblor y destello de su color (como en el partido)
    const burst = CHARGE_FULL_BURST[this.chargeId];
    if (v !== null && v >= 1 && !this.chargeBurstDone && this.chargeFx && burst !== undefined) {
      this.chargeBurstDone = true;
      this.shake(this.chargeId === 'volcan' ? 7 : 5);
      this.flash(90, burst);
    }
    if (this.chargeFx) {
      if (v !== null) this.chargeFx.setCharge(v);
      this.chargeFx.render(dt, p.sx, p.sy, p.s, p.sy, this.chargeT !== null ? (this.pl.chargingForehand() ? CHARGE_FOREHAND_DX : 0) : undefined);
      return;
    }
    const r = this.chargeRing;
    if (!r) return;
    if (v === null) return void r.setVisible(false);
    const full = v >= 1;
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.time.now / (full ? 70 : 140));
    r.setVisible(true)
      .setFillStyle(full ? 0xffc72e : 0x6ec1ff, 0.25)
      .setStrokeStyle(5, full ? 0xfff2a8 : 0xd6f0ff, 0.9)
      .setPosition(p.sx, p.sy)
      .setScale(p.s * (0.55 + 0.55 * v + pulse * 0.06))
      .setAlpha(0.45 + pulse * 0.4)
      .setDepth(p.sy - 0.8);
  }

  /** Brillo del ESPECIAL armado alrededor del personaje (MatchScene.updateSmashGlow). */
  private renderGlow() {
    const g = this.glow;
    if (!g || !g.scene) return;
    const feet = project(this.pa.x, this.pa.y);
    const h = 150 * feet.s * VIEW.CHAR_K * 0.9;
    const pulse = 0.22 + 0.08 * Math.sin(this.scene.time.now / 260);
    g.setPosition(feet.sx, feet.sy - h * 0.5)
      .setDisplaySize(h * 1.25, h * 1.5)
      .setAlpha(pulse)
      .setDepth(this.pl.depth - 0.5);
  }

  /**
   * Mientras la pelota viene derecho al personaje: al llegarle a la raqueta sale la cinemática del partido. ESPECIAL (startSmashCine): pose de
   * carga congelada, cinemática del poder y golpe. ULTI (startInferno): pose de espera, cinemática del INFERNO con el dash de sombras hasta la
   * pelota y golpe.
   */
  private stepSpecial(dt: number) {
    if (this.activated) {
      if (this.chargeStrikeMs !== null) {
        this.chargeStrikeMs -= dt * 1000;
        if (this.chargeStrikeMs <= 0) {
          this.chargeStrikeMs = null;
          this.strike();
        }
      }
      return;
    }
    const b = this.ball;
    // (por si acaso) la pelota pasó de largo sin llegar a la raqueta: se corta y se repite
    if (b.x < this.pa.x - 80) return this.cut(false);
    if (this.bounces < 1) return;
    if (this.special!.kind === 'charge') {
      // golpe CARGADO al llegarle la pelota a la raqueta (sin cinemática)
      if (b.x > this.pa.x + 34 || b.z > HIT_MAX_Z) return;
      this.activated = true;
      this.targetZoom = 1.06;
      this.pl.setCharging(false);
      this.pl.facing = 1;
      // (09-12-2026, usuario) la DERECHA FUERTE (golpes-3) desde su pose de carga, como al soltar la carga en el partido. Antes el 2.º argumento
      // (overhead) iba en true: salía un remate (smash) y, sin esa animación (en la Tienda), el personaje se quedaba en la pose de carga
      // Los personajes con sprites devuelven el tiempo exacto hasta impacto; el vectorial tarda 160 ms (preparación + barrido).
      const hitMs = this.pl.swing(true, false, false, false, true) || 160;
      // La pelota queda en el punto de contacto mientras la raqueta completa la preparación.
      b.vx = 0;
      b.vy = 0;
      b.vz = 0;
      this.chargeStrikeMs = hitMs;
      return;
    }
    const inf = this.special!.kind === 'inferno';
    // ULTI: con su alcance especial (+25 %), un poco antes; ESPECIAL: ya en la raqueta
    const reach = inf ? HIT_RANGE * 1.25 : 34;
    if (b.x > this.pa.x + reach || b.z > HIT_MAX_Z) return;
    this.activated = true;
    this.targetZoom = inf && this.tulipUltiDemo ? this.demoZoom : this.ambKey ? 1 : 1.08; // (PRUEBA) con el ambiente del partido, su zoom (1)
    if (inf) this.startInfernoCine();
    else this.startSmashCine();
  }

  private focus() {
    const p = project(this.pa.x, this.pa.y);
    const k = p.s * VIEW.CHAR_K;
    const headY = p.sy - 150 * k * 0.9;
    const bb = project(this.ball.x, this.ball.y, this.ball.z);
    const hx = p.sx;
    return { x: p.sx, y: (headY + p.sy) / 2, hh: (p.sy - headY) / 2, racketX: hx + (bb.sx - hx) * 0.5, racketY: headY + (bb.sy - headY) * 0.5, s: p.s, depth: this.pl.depth };
  }

  /** MatchScene.startSmashCine: golpe fuerte desde la pose de carga, congelado durante la cinemática del poder. */
  private startSmashCine() {
    const pl = this.pl;
    this.pl.facing = 1;
    const lead = pl.swing(true, false, false, false, true);
    this.cine!.start({
      profile: smashCine(this.el as SmashPower),
      freeze: spritesIn(pl),
      executor: spritesIn(pl),
      leadMs: Math.min(lead, 150),
      smoke: spritesIn(pl)[0], // (09-12-2026, usuario) el HUMO detrás del personaje en la pose de carga, como en el partido
      focus: () => this.focus(),
      onHit: () => this.strike(),
    });
  }

  /** MatchScene.startInferno + infernoDashStep: pose de espera, concentración y desplazamiento con sombras (el RAYO, cuerpo eléctrico y destello). */
  private startInfernoCine() {
    const pl = this.pl;
    const el = this.el as InfernoElement;
    if (!pl.infernoHold()) pl.setCharging(true);
    this.playCharge(0.8); // (el de la ULTI: el mismo mp3 de carga; se corta al golpear)
    const from = { x: this.pa.x, y: this.pa.y };
    // el punto de contacto, el MISMO cálculo del partido (planInfernoContact): avanza desde donde está hasta dejar la pelota a la raqueta
    const c = planInfernoContact({ px: from.x, py: from.y, dir: 1, ball: this.ball, hitRange: HIT_RANGE, maxZ: HIT_MAX_Z, bounds: BOUNDS });
    const to = c ? { x: c.x, y: c.y } : { x: clamp(this.ball.x - 30, P_X[0], P_X[1]), y: clamp(this.ball.y, Y_MIN, Y_MAX) };
    const start = from;
    const D = INFERNO.dash;
    const dash = this.infDash ?? this.dashFx;
    let sound = false;
    let flashed = false;
    let ghosts = 0;
    const anchor = () => {
      const f = project(this.pa.x, this.pa.y);
      return { x: f.sx, y: f.sy, headY: f.sy - 150 * f.s * VIEW.CHAR_K * 0.9 };
    };
    const apoc = el === 'apocalipsis'; // (13-12-2026, usuario) la carga de ENERGÍA en color fuego, sin el acercamiento a la pelota
    if (apoc) {
      // la ENERGÍA que llega al personaje mientras carga, como las demás ULTIS legendarias (fx/energyBallCine.ts)
      this.dk ??= new EnergyCineFx(this.st);
      this.dk.setPalette(APOC_CHARGE_PAL, APOCALIPSIS.chargeOrbs, true);
      this.dk.start();
      // (14-12-2026, usuario) la misma ESTRELLA ROJA del golpe final mientras carga; se quita al golpear (startApocalipsis)
      this.apocChargeStar?.();
      this.apocChargeStar = starPowerGlow(this.st, pl, 60000, 'red', 500);
    }
    this.cine!.start({
      profile: apoc ? APOCALIPSIS_MATCH_CINE : infernoCine(el),
      freeze: spritesIn(pl),
      executor: spritesIn(pl),
      leadMs: 0,
      focus: () => this.focus(),
      onCancel: () => {
        pl.infernoRelease();
        pl.setCharging(false);
      },
      onFrame: (e) => {
        if (e >= INFERNO_CINE.hitAtMs - 45) pl.infernoPre();
        if (apoc && this.dk) this.dk.drawOrbs(e / ENERGY_MATCH_K, { ...this.focus(), feetY: 0 });
        if (e < D.fromMs || apoc) return;
        const u = Math.min(1, (e - D.fromMs) / (D.toMs - D.fromMs - 120));
        // (18-11-2026, usuario) LUZ: como el RAYO (se teletransporta, sin sombras) pero todo blanco y con partículas blancas, sin electricidad
        // SOMBRA (18-11-2026): lo mismo en oscuridad
        if (el === 'lightning' || el === 'light' || el === 'shadow') {
          const light = el === 'light' || el === 'shadow';
          if (!sound) {
            sound = true;
            infernoSound.dash(this.st);
            lightningBodyFx(this.st, anchor, D.toMs - D.fromMs + 450, pl, this.stage, el === 'shadow' ? 'shadow' : light ? 'light' : false);
          }
          if (u >= 0.5 && !flashed) {
            flashed = true;
            const pa = project(start.x, start.y);
            const pb = project(to.x, to.y);
            (el === 'shadow' ? shadowDashFlash : light ? lightDashFlash : lightningDashFlash)(this.st, pa.sx, pa.sy, pb.sx, pb.sy, pa.s, 150 * pa.s * VIEW.CHAR_K * 0.9);
          }
          this.pa.x = u < 0.5 ? start.x : to.x;
          this.pa.y = u < 0.5 ? start.y : to.y;
          return;
        }
        if (!sound) {
          sound = true;
          infernoSound.dash(this.st);
        }
        this.pa.x = start.x + (to.x - start.x) * u;
        this.pa.y = start.y + (to.y - start.y) * u;
        // sombras del color del poder por el camino (DashFx con su tinte: GhostTrail usa preFX, que no se puede dentro del escenario)
        // como GhostTrail en el partido: la 1.ª sombra es el personaje en el sitio de donde arrancó, y las otras 3 por el camino (las 4 antes del
        // impacto); quedan quietas hasta el golpe y se desvanecen. La 1.ª, la más tenue.
        // DELANTE del cuerpo, como GhostTrail cuando la sombra queda más cerca de la cámara (el personaje avanza hacia la red): DashFx las pone
        // detrás (depth − 0,3) y con un avance corto quedaban tapadas por el personaje; por eso no se veían en la demostración
        // (26-11-2026, usuario) la ULTI DEFAULT avanza sin sombras, como en el partido
        if (el !== 'default' && ghosts < D.ghosts && u >= ghosts / D.ghosts) {
          placeActor(pl, this.pa);
          dash.ghost(pl, ghosts++, pl.depth + 0.4, this.stage);
        }
      },
      onHit: () => {
        this.pa.x = to.x;
        this.pa.y = to.y;
        pl.setCharging(false);
        // (11-12-2026, usuario, cambio 868: 'mi personaje no golpea') sin remate (overhead): en la Tienda no está su clip y el personaje quedaba en la pose de carga; con la hoja de la ULTI sale su clip propio, sin ella la DERECHA FUERTE desde la carga
        pl.swing(false, true, false, false, true);
        if (el === 'apocalipsis') {
          this.dk?.hideCharge();
          this.dk?.setPalette();
          this.startApocalipsis();
          return;
        }
        this.strike();
      },
    });
  }

  /**
   * (13-12-2026, usuario) EN ACCIÓN de la ULTI APOCALIPSIS (PERSONALIZAR y Tienda): el golpe al cielo con su columna de fuego, la oscuridad
   * con el cielo y sus rayos, el meteorito que cae sobre la MÁQUINA (la víctima) y la explosión con el cráter; al volver la luz, corte y otra
   * vez. La misma cinemática del partido (fx/apocalipsisCine.ts) dentro del escenario (this.st: su cámara es la de la demostración).
   */
  private startApocalipsis() {
    this.stopChargeSnd();
    this.ballOn = false;
    this.rb?.setVisible(false);
    this.pl.holdFollowThrough(7); // se queda en el cuadro 8 de ulti-1
    const rf = this.focus();
    const bp = { sx: rf.racketX, sy: rf.racketY, s: rf.s };
    const mp = project(this.machineX, LAT_C);
    const far = project(COURT.right, LAT_C);
    const near = project(NET_X, LAT_C);
    const nearW = Math.abs(project(NET_X, COURT.bottom + ALLEY).sx - project(NET_X, COURT.top - ALLEY).sx); // hasta las líneas de dobles
    const af = project(this.pa.x, this.pa.y);
    const AP = APOCALIPSIS;
    const tP = project(NET_X + (COURT.right - NET_X) * AP.tFrac, LAT_C); // la T del rival: ahí cae
    this.apocPlDepth = this.pl.depth;
    const impactMs = AP.fallAt + AP.fallMs;
    const peakMs = apocalipsisPeakMs();
    this.apocT = 0;
    this.apocSwingAt = this.apocHitAt = 0;
    this.apocStage = 0;
    this.apocPose = false;
    this.apocChargeStar?.(); // ya golpeó: fuera la estrella de la carga
    this.apocChargeStar = null;
    this.apocKnocked = false;
    this.apocRunFrom = null;
    this.fireBall?.setApocEnergy(false);
    this.apocStar?.();
    this.apocStar = null;
    this.apocRingG?.destroy();
    this.apocRingG = null;
    this.apocPieces = [];
    this.apocM2Depth = this.machine2?.depth ?? 0;
    this.apocMachineDepth = this.machine.depth;
    this.apoc = new ApocalipsisCine(
      this.st,
      {
        victim: this.machine,
        land: { x: tP.sx, y: tP.sy },
        attacker: this.pl,
        feet: { x: af.sx, y: af.sy },
        ball: { x: bp.sx, y: bp.sy },
        attW: 62 * af.s * VIEW.CHAR_K,
        half: { top: far.sy, bottom: near.sy, bottomW: nearW, cx: near.sx },
        persp: mp.s,
        impactMs,
        peakMs,
        shake: (ms, px) => this.shakeFor(ms, px), // (cambio 984) en px, sin el tope de 10 de la cámara de la demostración // (cambio 987) continuo, como en el partido
      },
      {
        impact: () => {
          this.impacted = true;
          this.snd('explosion-meteoro', 1); // (14-12-2026, usuario) la explosión del meteorito
          this.apocWreck();
        },
        peak: () => {},
      },
    );
    infernoImpactFx(this.st, bp.sx, bp.sy, bp.s, 'apocalipsis');
    infernoSound.impact(this.st, 'apocalipsis', 1.35); // (14-12-2026, usuario) más fuerte // (14-12-2026, usuario) golpe al cielo: ulti-fuego
  }

  /** el encuadre de siempre del escenario (la cancha de la demostración) */
  private resetCamView() {
    const foot = project(this.machineX, LAT_C);
    const top = foot.sy - 150 * foot.s * VIEW.CHAR_K - 14;
    const bottom = project(COURT.left - 40, LAT_C).sy + 26;
    this.camView?.setTo(0, top, VIEW.W, bottom - top);
  }

  /** Cada cuadro del APOCALIPSIS de la demostración (tiempo real). Termina un rato después de volver la luz. */
  private stepApocalipsis(realDt: number) {
    const a = this.apoc!;
    this.apocT += realDt * 1000;
    a.update(this.apocT, realDt * 1000);
    this.machine.setDepth(a.lit ? 9002 : this.apocMachineDepth);
    // la 2.ª máquina: sobre el negro mientras dura; ya destruida, sobre el cráter (9001,5) y bajo la explosión (9010); con la luz, en su sitio
    this.machine2?.setDepth(a.lit ? 9002 : this.apocM2Depth);
    // las piezas: sobre el cráter (9001,5) y bajo la explosión mientras dura el negro; con la luz, en su sitio
    if (!this.apocKnocked) this.apocPieces.forEach((o, i) => o.setDepth(a.lit ? 9001.6 + i * 0.001 : this.apocM2Depth + i * 0.01));
    this.pl.setDepth(a.lit ? 9002.5 : this.apocPlDepth); // tu personaje también se ve sobre el negro
    a.drawBurn();
    const AP = APOCALIPSIS;
    const peak = apocalipsisPeakMs();
    // la cámara de la demostración se aleja al terminar la columna y vuelve con la luz
    // (PRUEBA, ambiente del partido) como en él: se aleja a 1 − camOut y vuelve a 1
    this.targetZoom = this.apocT >= AP.camAt && this.apocT < peak ? (this.ambKey ? this.ambFitZoom() : 0.74) : this.ambKey ? 1 : 1.08;
    // (14-12-2026, usuario) el SMASH final como el del HURACÁN, sin el tornado: con la luz, en su sitio, cuadro 1 y 2 de golpes-8; SALTA
    // (HURRICANE.riseMs hasta HURRICANE.liftZ), en el aire se vuelve el CÍRCULO ROJO con rayos (lo que dura el tornado), sale de él con la
    // pose del smash (hoverMs) y remata desde arriba el globo que salió del cráter; desde ese golpe el cráter se apaga y cae despacio
    const H = HURRICANE;
    const b = this.ball;
    const rb = this.rb;
    // (14-12-2026, usuario) apenas explotó corre a la T (como el HURACÁN), ahí cuadro 1 y 2 de golpes-8, salta con el 4 y sube con el 3; el globo
    // del cráter va a la T, arriba
    const spot = { x: NET_X - (NET_X - COURT.left) * H.tDepth, y: LAT_C };
    const runEnd = peak + H.runMs;
    const prepAt = runEnd + H.prepFrame1Ms;
    const jump0 = prepAt + H.prepHoldMs;
    const breakAt = jump0 + H.tornadoMs;
    const fin0 = breakAt + H.hoverMs;
    const from = { x: this.machineX - 10, y: LAT_C, z: 30 };
    const to = { x: spot.x + 26, y: spot.y, z: H.apexZ };
    const T = this.apocT;
    // (14-12-2026, usuario) al saltar la pantalla se oscurece hasta el remate
    this.darkWant = T >= peak && !this.apocHitAt ? 0.55 : 0; // (14-12-2026, usuario) desde que corre a la T
    if (T >= peak && !this.apocHitAt) {
      if (!this.ballOn) {
        this.ballOn = true;
        rb?.setKind('lob');
        rb?.setVisible(true);
        this.pl.releaseFollowThrough(); // deja la pose fija del golpe al cielo
        this.apocRunFrom = { x: this.pa.x, y: this.pa.y };
        // (14-12-2026, usuario) el globo es una pelota NORMAL; la energía roja sale con el smash final
        this.pl.setMoving(true, 1, 1);
      }
      if (this.apocStage < 1 && T < runEnd) {
        const k = (T - peak) / H.runMs;
        const e = k * k * (3 - 2 * k);
        const f0 = this.apocRunFrom ?? spot;
        this.pa.x = f0.x + (spot.x - f0.x) * e;
        this.pa.y = f0.y + (spot.y - f0.y) * e;
      } else if (this.apocStage < 1) {
        // en la T: de pie (cuadro 1)
        this.apocStage = 1;
        this.pa.x = spot.x;
        this.pa.y = spot.y;
        this.pl.setMoving(false, 0);
        this.apocPose = this.pl.rematePose(0);
      }
      if (this.apocStage >= 1 && this.apocStage < 2 && T >= prepAt) {
        this.apocStage = 2;
        if (this.apocPose) this.pl.rematePose(1); // se agacha
        // (14-12-2026, usuario) la estrella roja empieza agachado y va tomando fuerza hasta el salto; dura hasta el golpe
        this.apocStar?.();
        this.apocStar = starPowerGlow(this.st, this.pl, Math.max(400, fin0 - T + 250), 'red', H.prepHoldMs + 250, true); // lite: el personaje se ve, como en el partido (17-12-2026)
      }
      if (this.apocStage >= 1 && this.apocStage < 3 && T >= jump0) {
        this.apocStage = 3;
        if (this.apocPose) this.pl.rematePose(3); // despega con el cuadro 4
        defFx.superSmashTakeoff(this.st, this.pa.x, this.pa.y, this.pl);

      }
      if (this.apocStage === 3 && T >= jump0 + 90) {
        this.apocStage = 4;
        if (this.apocPose) this.pl.rematePose(2); // y sube con el cuadro 3 hasta arriba
      }
      // el salto: sube en riseMs y se queda arriba hasta el golpe
      this.pa.lift = T < jump0 ? 0 : H.liftZ * (1 - (1 - Math.min(1, (T - jump0) / H.riseMs)) ** 2);
      // (sin el círculo rojo: el brillo de estrella) al terminar lo que duraba el círculo, la pose del smash
      if (T >= breakAt && this.apocStage < 5) {
        this.apocStage = 5;
        if (this.apocPose) this.pl.rematePose(2);
      }
      const lobMs = fin0 - AP.lobWaitMs - peak; // (14-12-2026) la pelota llega antes y espera QUIETA (sale el aro)
      const u = Math.min(1, (T - peak) / lobMs);
      b.x = from.x + (to.x - from.x) * u;
      b.y = from.y + (to.y - from.y) * u;
      b.z = from.z + (to.z - from.z) * u + AP.lobArc * 4 * u * (1 - u); // quieta al llegar (sin el vaivén)
      b.vx = u < 1 ? (to.x - from.x) / (lobMs / 1000) : 0;
      b.vy = 0;
      b.vz = 0;
      // (14-12-2026, usuario) el ARO rojo que se cierra sobre la pelota (llega justo al golpear)
      {
        // sale cuando ya está ARRIBA esperando el smash (al terminar de subir) y se cierra hasta el golpe
        const ringFrom = Math.max(peak + lobMs, jump0 + H.riseMs); // con la pelota ya quieta arriba
        const ru = (T - ringFrom) / Math.max(1, fin0 - ringFrom);
        if (ru > 0 && ru < 1) {
          const bp2 = project(b.x, b.y, b.z);
          this.apocRingG ??= this.st.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(5000);
          drawApocClosingRing(this.apocRingG, bp2.sx, bp2.sy, Math.max(0.6, bp2.s), ru);
        } else if (this.apocRingG && ru >= 1) {
          this.apocRingG.destroy();
          this.apocRingG = null;
        }
      }
      if (!this.apocSwingAt && T >= fin0 - 150) {
        const lead = this.pl.swing(true, true, true, false); // el remate por arriba (como el del HURACÁN)
        this.apocSwingAt = T + Math.max(60, Math.min(400, lead || 150));
      }
      if (this.apocSwingAt && T >= this.apocSwingAt) {
        // el SUPER SMASH: va a la máquina que quedó destruida (la derriba otra vez) y la cancha destruida empieza a apagarse
        this.apocHitAt = T;
        this.apocRingG?.destroy(); // (14-12-2026, usuario) el aro se va al golpear (quedaba en pantalla)
        this.apocRingG = null;
        this.pl.holdFollowThrough(HURRICANE.finishFrame);
        const p = project(b.x, b.y, b.z);
        ultiImpactFx(this.st, 'apocalipsis', p.sx, p.sy, p.s, 3502); // (15-12-2026, usuario) METEORO: el sprite del golpe de la ULTI (rojo), como en los primeros golpes de ENERGÍA
        apocalypseContactFx(this.st, p.sx, p.sy, p.s * 1.3);
        this.flash(120, 0xffd2a0);
        this.shake(10);
        this.snd('inferno-hit', 0.8);
        rb?.setPower(true);
        this.infernoFlight = true;
        this.fireBall?.setApocEnergy(true); // (14-12-2026, usuario) vuela como BOLA DE ENERGÍA ROJA (sin la bola de fuego)
        // (14-12-2026, usuario) DIRECTO a la máquina destruida y potente (más rápido, más recto): bota en ella y sigue
        aimShot(b, this.machineX, LAT_C + APOC_M2_DY, SHOT_SPEED * SMASH_SPEED_MULT * 1.45, 6);
        a.releaseCrater();
      }
    } else if (this.apocHitAt) {
      stepBall(b, realDt);
      if (!this.apocKnocked && this.apocPieces.length && Math.abs(b.x - this.machineX) < 50 && Math.abs(b.y - (LAT_C + APOC_M2_DY)) < 70 && b.z < 140) this.apocKnockWreck();
      else if (!this.apocKnocked && T >= this.apocHitAt + 900) this.apocKnockWreck(); // por si la pelota pasó alta
      // (14-12-2026, usuario: "la pelota desaparece al tocar la pared") ya no se oculta al pasar la máquina: rebota en el fondo (como en la pared
      // del partido) y sigue a la vista hasta que termina la animación y se corta (craterFadeMs, abajo)
      if (b.x > APOC_BACK_WALL_X && b.vx > 0) {
        b.x = APOC_BACK_WALL_X;
        b.vx = -b.vx * 0.45;
        b.vy *= 0.6;
      }
      // cae despacio con la pose del golpe y al tocar el suelo la suelta
      const fall = Math.min(1, Math.max(0, (T - this.apocHitAt - H.downAfterMs) / H.fallMs));
      this.pa.lift = H.liftZ * (1 - fall * fall);
      if (fall >= 1 && this.apocStage < 6) {
        this.apocStage = 6;
        this.pa.lift = 0;
        this.pl.releaseFollowThrough();
      }
    }
    if (this.apocHitAt && this.apocT >= this.apocHitAt + APOC.craterFadeMs) {
      this.ballOn = false;
      this.infernoFlight = false;
      rb?.setPower(false);
      this.apocSwingAt = this.apocHitAt = 0;
      this.apocStage = 0;
      this.pa.lift = 0;
      this.pl.setAlpha(1);
      this.apocSphere?.hide();
      a.destroy();
      this.apoc = null;
      this.resetCamView();
      this.pl.releaseFollowThrough();
      this.cut(true);
    }
  }

  /** sonido de CARGA en curso (ESPECIAL armado, ULTI concentrándose, CARGANDO GOLPE): suena hasta el golpe */
  private chargeSnd: Phaser.Sound.BaseSound | null = null;

  /** Empieza el sonido de carga (como activateSmash / infernoSound.charge en el partido); se corta con stopChargeSnd al golpear. */
  private playCharge(vol: number) {
    this.stopChargeSnd();
    try {
      if (!this.scene.cache.audio.exists('cargando')) return;
      this.chargeSnd = this.scene.sound.add('cargando', { volume: vol });
      this.chargeSnd.play();
    } catch {
      this.chargeSnd = null;
    }
  }

  private stopChargeSnd() {
    const s = this.chargeSnd;
    this.chargeSnd = null;
    if (!s) return;
    s.stop();
    s.destroy();
  }

  /** El golpe (MatchScene.playerHit + setSmashFlight / infernoImpact): la pelota sale con el poder hacia la máquina. */
  private launchSpecial() {
    this.stopChargeSnd(); // la carga suena hasta el golpe
    const sp = this.special!;
    const rb = this.rb!;
    const b = this.ball;
    const inf = sp.kind === 'inferno';
    this.glow?.destroy();
    this.glow = null;
    if (sp.kind === 'charge') {
      // golpe cargado al máximo: sale rápido con la estela ancha del cargado y el aro se disipa (como al soltar en el partido)
      this.impacted = true;
      this.chargeT = null;
      this.chargeFx?.setCharge(null);
      aimShot(b, COURT.right - 200, LAT_C - this.side * 80, SHOT_SPEED * 1.35, 18);
      rb.setKind('normal', true);
      rb.setImpactTrail(1, 0xffd23f);
      this.snd('golpe-fuerte', 0.9);
      this.shake(4);
      return;
    }
    // la ULTI atraviesa la máquina y sigue de largo (sale de la pantalla); el ESPECIAL (17-11-2026, usuario) BOTA en la cancha de la máquina
    // y luego le llega, como el ESPECIAL del partido al rival (antes iba directo a la máquina por el aire); le pega y vuelve en globo
    if (inf) aimShot(b, this.machineX + 700, LAT_C, SHOT_SPEED * SMASH_SPEED_MULT * INFERNO.speedMult, 6);
    else aimShot(b, SPECIAL_BOUNCE_X, LAT_C, SHOT_SPEED * SMASH_SPEED_MULT, 6);
    if (inf) {
      // tiro TENSO: que llegue a la máquina a la altura de su cuerpo (antes pasaba alta en globo y "la tocaba" en pantalla mucho antes de explotar)
      const T = Math.max(0.2, (this.machineX - 40 - b.x) / b.vx);
      b.vz = (MACHINE_HIT_Z - b.z + 0.5 * GRAVITY * T * T) / T;
    }
    if (inf) {
      const el = this.el as InfernoElement;
      rb.setPower(true);
      rb.setKind('normal', true);
      this.infernoFlight = true;
      this.fireBall?.setElement(el);
      const p = project(b.x, b.y, b.z);
      infernoImpactFx(this.st, p.sx, p.sy, p.s, el);
      ultiImpactFx(this.st, el, p.sx, p.sy, p.s, 3502); // (09-12-2026) el golpe de la ULTI del partido (sprite)
      infernoSound.impact(this.st, el);
      this.shake(8);
    } else {
      const el = this.el as SmashPower;
      rb.setElement(el);
      this.smoke?.setElement(el);
      this.elFx?.setElement(el);
      rb.setPower(true);
      rb.setKind('normal', true);
      const p = project(b.x, b.y, b.z);
      if (!smashStrikeFx(this.st, el, p.sx, p.sy, p.s, 3500)) {
        specialImpactFx(this.st, el, p.sx, p.sy, p.s, 3501); // (09-12-2026) el golpe del ESPECIAL del partido (sprite del color del poder)
      }
      // (18-11-2026, usuario) ESPECIAL de SOMBRA o de LUZ: su propio golpe (especial-sombra-luz)
      const own = (el === 'shadow' || el === 'light') && this.scene.cache.audio.exists('especial-sombra-luz');
      // (20-11-2026, usuario) ESPECIAL DRAGÓN: ulti-fuego recortado como en la ULTI
      // (10-12-2026, usuario) LAVA como DRAGÓN; KRAKEN con ulti-hielo
      const ultiSnd = specialUltiSound(el);
      if (!(ultiSnd && playUltiFile(this.scene, ultiSnd, 0.9))) this.snd(own ? 'especial-sombra-luz' : 'golpe-fuerte', 0.9);
      this.shake(5);
    }
  }

  /** MatchScene.fireImpact: la pelota de poder alcanza a la máquina. Explosión, retroceso, aturdido y devolución débil (globo). */
  private impactSpecial() {
    const sp = this.special!;
    const rb = this.rb!;
    this.impacted = true;
    if (sp.kind === 'inferno') return this.destroyMachine();
    const kind = this.infernoFlight ? 'inferno' : 'smash';
    this.infernoFlight = false;
    rb.quietFx = false;
    this.fireBall?.clear();
    const mp = project(this.machineX, LAT_C);
    const ks = mp.s * VIEW.CHAR_K;
    const s = this.ball;
    const at = kind === 'inferno' ? project(s.x, s.y, s.z) : { sx: mp.sx, sy: mp.sy - 70 * ks };
    powerImpactFx(this.st, kind, at.sx, at.sy, mp.s, this.el as FxElement);
    s.z = Math.max(s.z, 22);
    // (17-11-2026, usuario) la pelota NO vuelve al jugador: rebota en la máquina y cae hacia un lado (fuera de la cancha), botando allí
    const off = this.side >= 0 ? 1 : -1;
    aimShot(s, this.machineX - 90, LAT_C + off * (COURT.bottom - COURT.top) * 0.62, SHOT_SPEED * 0.4, 0);
    s.vz = Math.max(s.vz, 260); // sale despedida hacia arriba un poco antes de caer
    rb.setPower(false);
    rb.setKind('lob');
    this.targetZoom = 1;
    // la máquina sale empujada, se tambalea y le dan vueltas las estrellas del aturdido
    this.scene.tweens.killTweensOf(this.machine);
    const mx = this.machine.x;
    this.scene.tweens.add({ targets: this.machine, x: mx + 18, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
    this.scene.tweens.chain({
      targets: this.machine,
      tweens: [
        { angle: -13, duration: 110, ease: 'Quad.easeOut' },
        { angle: 9, duration: 150, ease: 'Sine.easeInOut' },
        { angle: -6, duration: 170, ease: 'Sine.easeInOut' },
        { angle: 3, duration: 190, ease: 'Sine.easeInOut' },
        { angle: 0, duration: 200, ease: 'Sine.easeOut' },
      ],
    });
    this.clearStun();
    const stars = [0, 1, 2].map(() => this.st.add.star(0, 0, 5, 4, 9, 0xffe14a, 1).setDepth(mp.sy + 6));
    const topY = mp.sy - 150 * ks;
    const tw = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: kind === 'inferno' ? 1500 : 650,
      onUpdate: (c) => {
        const v = c.getValue() ?? 0;
        stars.forEach((st, i) => {
          if (!st.scene) return;
          const a = v * 14 + (i * Math.PI * 2) / 3;
          st.setPosition(mp.sx + Math.cos(a) * 34 * ks, topY + Math.sin(a) * 8 * ks).setAngle(v * 600).setAlpha(v > 0.8 ? (1 - v) * 5 : 1);
        });
      },
      onComplete: () => this.clearStun(),
    });
    this.stun = { tw, stars };
  }

  /** Deja las piezas del ESPECIAL / ULTI como al empezar (sin cinemática, sin poder en la pelota, sin brillo). */
  private stopSpecial() {
    this.stopChargeSnd();
    if (!this.special) return;
    this.energy?.stop();
    this.chargeT = null;
    this.chargeFx?.hide();
    this.chargeRing?.setVisible(false);
    this.cine?.cancel();
    this.pl.infernoRelease();
    this.pl.setCharging(false);
    this.infernoFlight = false;
    const rb = this.rb;
    if (rb) {
      rb.setPower(false);
      rb.setIgnited(false);
      rb.quietFx = false;
      rb.clearTrail();
      rb.setVisible(false);
    }
    this.smoke?.clear();
    this.elFx?.clear();
    this.fireBall?.clear();
    this.glow?.destroy();
    this.glow = null;
    this.infDash?.clear();
  }
  /**
   * ¿La pelota de poder llegó a la máquina? Cuando su dibujo entra en el de la máquina (en pantalla, con la altura incluida) o, por si acaso, al
   * pasar por su sitio en la cancha. Así la explosión sale justo cuando se ve el choque.
   */
  private hitsMachine(): boolean {
    const b = this.ball;
    if (b.x < NET_X) return false;
    // el ESPECIAL primero bota (en pantalla podía "tocar" la máquina al pasar alto antes del bote); si no botara, al llegar a ella igual
    if (this.special?.kind === 'smash' && this.specialBounces < 1 && b.x < this.machineX - 45) return false;
    if (b.x >= this.machineX - 45) return true;
    const mp = project(this.machineX, LAT_C);
    const ks = mp.s * VIEW.CHAR_K;
    const p = project(b.x, b.y, b.z);
    return Math.abs(p.sx - mp.sx) < 55 * ks && p.sy > mp.sy - 145 * ks && p.sy < mp.sy + 5 * ks;
  }

  /** restos de la máquina destruida por la ULTI (se quitan al reiniciar el ciclo) */
  private wreck: Phaser.GameObjects.GameObject[] = [];

  /**
   * ULTI: la bola ATRAVIESA la máquina y la DESTRUYE. Explosión del impacto de la ULTI (powerImpactFx 'inferno' + infernoImpactFx) en la máquina, la
   * máquina desaparece en un destello, salen volando sus piezas (chasis, ruedas, tolva y pelotas) y queda una mancha quemada con humo. La pelota sigue
   * de largo con su fuego (no vuelve).
   */
  /**
   * (14-12-2026, usuario) METEORO: en la explosión una máquina DESAPARECE y de la otra solo quedan sus PIEZAS desparramadas en el suelo
   * (quemadas, humeando): el meteorito arrasó con todo. La explosión las tapa; en el cráter que queda sí se ven (stepApocalipsis les da la
   * profundidad). El último golpe las hace volar (apocKnockWreck).
   */
  private apocWreck() {
    this.scene.tweens.killTweensOf(this.machine);
    this.machine.setVisible(false);
    const m = this.machine2;
    if (!m) return void this.destroyMachine();
    this.scene.tweens.killTweensOf(m);
    m.setVisible(false);
    const q = project(this.machineX, LAT_C + APOC_M2_DY);
    const ks = q.s * VIEW.CHAR_K;
    const cols = [0x2a3450, 0x1a2036, 0x3a2a26, 0x4a3a30, 0x2f56b8, 0x16224a, 0x0b1224, 0x6a5a3a];
    this.apocPieces = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + rand(-0.3, 0.3);
      const r = rand(10, 70) * ks;
      const x = q.sx + Math.cos(a) * r * 1.4;
      const y = q.sy + Math.sin(a) * r * 0.4;
      const w = rand(14, 40) * ks;
      const o = i % 4 === 0 ? this.st.add.circle(x, y - w * 0.25, w * 0.35, cols[i % cols.length]) : this.st.add.rectangle(x, y - w * 0.15, w, w * rand(0.25, 0.6), cols[i % cols.length]);
      o.setStrokeStyle(2 * ks, 0x0a0606, 1).setAngle(rand(-60, 60)).setDepth(q.sy + i * 0.01);
      this.apocPieces.push(o);
      this.wreck.push(o);
    }
    // humo que sale de los restos (mientras siga la demostración)
    for (let i = 0; i < 10; i++) {
      this.scene.time.delayedCall(300 + i * 420, () => {
        if (this.destroyed || this.apocKnocked || !this.apocPieces.length) return;
        const puff = this.st.add.circle(q.sx + rand(-50, 50) * ks, q.sy - rand(5, 30) * ks, rand(10, 18) * ks, 0x3a2e2a, 0.5).setDepth((this.apocPieces[0]?.depth ?? q.sy) + 0.2);
        this.wreck.push(puff);
        this.scene.tweens.add({ targets: puff, y: puff.y - rand(50, 110) * ks, scale: rand(1.8, 2.6), alpha: 0, duration: rand(1100, 1600), ease: 'Sine.easeOut', onComplete: () => puff.destroy() });
      });
    }
  }

  /**
   * (14-12-2026, usuario) el SUPER SMASH final llega a las piezas: el impacto de la última bola de ENERGÍA, ROJO y más fuerte
   * (apocalypseFinalImpact) y las piezas salen volando hacia los lados
   */
  private apocKnockWreck() {
    if (this.apocKnocked) return;
    this.apocKnocked = true;
    const q = project(this.machineX, LAT_C + APOC_M2_DY);
    const ks = q.s * VIEW.CHAR_K;
    apocalypseFinalImpact(this.st, q.sx, q.sy - 30 * ks, q.sy, q.s);
    // (14-12-2026, usuario) la bola de energía se gasta en el choque y queda la pelota normal, visible: sale rebotada hacia arriba y bota
    this.fireBall?.setApocEnergy(false);
    this.infernoFlight = false;
    this.rb?.setPower(false);
    this.rb?.setKind('lob');
    this.ball.vx *= 0.4;
    this.ball.vy = 0;
    this.ball.vz = 230;
    this.shake(12);
    this.snd('golpe-fuerte', 1);
    for (const o of this.apocPieces) {
      this.scene.tweens.killTweensOf(o);
      const side = o.x >= q.sx ? 1 : -1;
      const dx = side * rand(140, 320) * ks;
      const peak = rand(80, 220) * ks;
      const land = q.sy + rand(-14, 30) * ks;
      const x0 = o.x;
      const y0 = o.y;
      const a0 = o.angle;
      const k = { v: 0 };
      o.setDepth(q.sy + 6);
      this.scene.tweens.add({
        targets: k, v: 1, duration: rand(600, 950), ease: 'Linear',
        onUpdate: () => {
          o.setPosition(x0 + dx * k.v, y0 + (land - y0) * k.v - peak * 4 * k.v * (1 - k.v));
          o.setAngle(a0 + side * 600 * k.v);
        },
      });
    }
  }
  private destroyMachine() {
    const el = this.el as InfernoElement;
    // (17-11-2026, usuario) tras destruir la máquina la bola sigue con su efecto pero sale un poco hacia arriba y DA UN BOTE detrás de
    // ella antes de salir de la pantalla (antes seguía derecho, sin caer ni botar)
    this.ball.vx *= 0.55;
    this.ball.vz = 230;
    const mp = project(this.machineX, LAT_C);
    const hit = project(this.machineX, LAT_C, MACHINE_HIT_Z);
    const ks = mp.s * VIEW.CHAR_K;
    powerImpactFx(this.st, 'inferno', hit.sx, hit.sy, mp.s * 1.2, el as FxElement, mp.sy);
    if (el === 'tulip') this.fireBall?.hideTulipAfterImpact();
    if (el !== 'fire') infernoImpactFx(this.st, hit.sx, hit.sy, mp.s * 1.3, el);
    this.shake(12);
    this.flash(120, INFERNO_LOOK[el].cine.flashTint ?? 0xfff1c8);
    this.snd('golpe-fuerte', 1);
    this.scene.tweens.killTweensOf(this.machine);
    this.machine.setVisible(false);
    // mancha quemada y humo donde estaba. (14-12-2026, usuario: "quedó la sombra de la máquina") en el APOCALIPSIS no: ahí queda el cráter,
    // y al apagarse este la mancha oscura se veía como la sombra de una máquina que ya no está
    if (el !== 'apocalipsis') this.wreck.push(this.st.add.ellipse(mp.sx, mp.sy, 150 * ks, 44 * ks, 0x05060a, 0.7).setDepth(mp.sy - 1));
    // piezas que salen volando, girando, y caen
    const pieces: [number, number, number, number, 'r' | 'c'][] = [
      [0x2f56b8, 88, 60, -1, 'r'], [0x16224a, 100, 26, 1, 'r'], [0x1c2f66, 70, 22, -1, 'r'],
      [0x0b1224, 28, 28, 1, 'c'], [0x0b1224, 28, 28, -1, 'c'], [0x45d9ff, 80, 8, 1, 'r'],
      [0xd7f53a, 16, 16, 1, 'c'], [0xd7f53a, 16, 16, -1, 'c'], [0xd7f53a, 16, 16, 1, 'c'], [0x070d22, 40, 40, -1, 'c'],
    ];
    pieces.forEach(([col, w, h, sd, shape], i) => {
      const x0 = mp.sx + rand(-30, 30) * ks;
      const y0 = mp.sy - rand(30, 120) * ks;
      const o = shape === 'c' ? this.st.add.circle(x0, y0, (w / 2) * ks, col) : this.st.add.rectangle(x0, y0, w * ks, h * ks, col);
      o.setStrokeStyle(3 * ks, 0x0a1638, 1).setDepth(mp.sy + 4 + i * 0.01);
      this.wreck.push(o);
      const dx = (sd * rand(60, 200) + rand(-30, 30)) * ks;
      const peak = rand(80, 200) * ks;
      const land = mp.sy + rand(-10, 30) * ks;
      const dur = rand(650, 950);
      const k = { v: 0 };
      this.scene.tweens.add({
        targets: k,
        v: 1,
        duration: dur,
        ease: 'Linear',
        onUpdate: () => {
          if (!o.scene) return;
          const v = k.v;
          o.setPosition(x0 + dx * v, y0 + (land - y0) * v - Math.sin(v * Math.PI) * peak).setAngle(sd * 540 * v);
        },
        onComplete: () => o.scene && this.scene.tweens.add({ targets: o, alpha: 0, delay: 250, duration: 400 }),
      });
    });
    for (let i = 0; i < 9; i++) {
      const puff = this.st.add.circle(mp.sx + rand(-40, 40) * ks, mp.sy - rand(10, 90) * ks, rand(14, 26) * ks, Phaser.Math.RND.pick([0x1a1a22, 0x2a2a34, 0x3c3c48]), 0.75).setDepth(mp.sy + 3);
      this.wreck.push(puff);
      this.scene.tweens.add({ targets: puff, y: puff.y - rand(60, 140) * ks, x: puff.x + rand(-30, 30) * ks, scale: 2.2, alpha: 0, delay: i * 40, duration: rand(700, 1100) });
    }
  }

  private stun: { tw: Phaser.Tweens.Tween; stars: Phaser.GameObjects.Star[] } | null = null;
  private clearStun() {
    const s = this.stun;
    this.stun = null;
    if (!s) return;
    s.tw.stop();
    s.stars.forEach((o) => o.scene && o.destroy());
  }

  /** Se agacha un instante y se estira al despegar (SUPERSALTO y VOLTERETA). */
  private takeoffSquash() {
    const a = this.pa;
    a.squat = 0.9;
    this.scene.tweens.add({ targets: a, squat: -0.55, duration: 110, ease: 'Quad.easeOut', onComplete: () => this.scene.tweens.add({ targets: a, squat: 0, duration: 220, ease: 'Sine.easeInOut' }) });
  }

  private landSquash() {
    const a = this.pa;
    this.scene.tweens.killTweensOf(a);
    a.squat = 1;
    this.scene.tweens.add({ targets: a, squat: 0, duration: 280, ease: 'Quad.easeOut' });
  }

  /**
   * (17-11-2026) BOLA DE ENERGÍA elegida: la máquina de siempre se esconde y salen las 4 (en su sitio, la secuencia desde el principio). Con otra
   * ULTI: las 4 se esconden y vuelve la de siempre.
   */
  private syncEnergy() {
    if (!this.energyOn) {
      this.energy?.hide();
      return;
    }
    this.energy ??= new EnergyDemo({
      scene: this.scene,
      st: this.st,
      pl: this.pl,
      pa: this.pa,
      rb: this.rb!,
      fire: this.fireBall!,
      cine: this.cine!,
      machineX: this.machineX,
      buildMachine: (x, y) => this.buildMachine(x, y),
      focus: () => this.focus(),
      shake: (a) => this.shake(a),
      flash: (ms, col) => this.flash(ms, col),
      snd: (n, v) => this.snd(n, v),
      playCharge: (v) => this.playCharge(v),
      stopCharge: () => this.stopChargeSnd(),
      helicopterFocus: (k) => { this.helicopterFocus = k; },
      speed: {
        burst: (x, y, k, depth, tint = 0xffd84a) => this.hurDash.burst(x, y, k, depth, tint),
        streak: (ax, ay, bx, by, k, depth, tint = 0xffd84a) => this.hurDash.streak(ax, ay, bx, by, k, depth, tint),
        ghost: (i) => this.hurDash.ghost(this.pl, i, this.pl.depth, this.stage),
      },
      setBall: (on, inf) => {
        this.ballOn = on;
        this.infernoFlight = inf;
        this.keepFlight = inf; // sin esto renderBall apaga la bola del 1.er golpe del HURACÁN (rb.power = false)
      },
      done: () => this.cut(true),
    });
    this.machine.setVisible(false);
    this.energy.setPower(this.el === 'helicopter' || this.el === 'hurricane' ? this.el : 'energy');
    this.energy.reset();
  }

  private cleanupRun() {
    const r = this.run;
    this.run = null;
    r?.cleanup();
  }

  // ------------------------------------------------------------------ dibujo del escenario
  /**
   * (usuario) MASCOTAS · EN ACCIÓN: el perro acompaña al personaje como en el partido (a su derecha, misma línea, con retraso) y lleva un AURA
   * del color de la rareza de su habilidad (la habilidad aún no existe: el aura y los destellos la anuncian). Solo se dibuja: sin preFX/postFX.
   */
  private pet: { spr: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse; aura: Phaser.GameObjects.Ellipse; ring: Phaser.GameObjects.Ellipse; pos: { x: number; y: number }; color: number; sparkT: number; ringT: number } | null = null;

  /** `fx` = aura, aro y destellos de la habilidad bajo la mascota (sin ellos, solo la mascota: la EMBESTIDA ya se ve en acción) */
  private petFx = true;

  /** (09-12-2026) la mascota de la demostración: JAMES o FLACA */
  private petId: MascotaId = 'perro';

  enablePet(color: number, fx = true, id?: MascotaId) {
    this.petFx = fx;
    if (id) this.petId = id;
    if (!this.ballOn) this.side = -1; // (09-12-2026, usuario) el primer tiro de la máquina va a la DERECHA (luego izquierda)
    if (this.pet || this.destroyed) return;
    const a = ensurePetAnims(this.scene, this.petId);
    const run = this.scene.textures.exists(a.corriendo);
    const idle = this.scene.textures.exists(a.quieto);
    if (!run && !idle) return;
    const add = this.st.add;
    // (sin ADD: sobre la cancha azul el morado se volvía casi blanco)
    const aura = add.ellipse(0, 0, 10, 4, color, 0.55);
    const ring = add.ellipse(0, 0, 10, 4).setStrokeStyle(5, color, 1);
    const shadow = add.ellipse(0, 0, 10, 4, 0x000000, 0.3);
    const spr = add.sprite(0, 0, run ? a.corriendo : a.quieto, 0).setOrigin(0.5, 1);
    this.pet = { spr, shadow, aura, ring, pos: { x: this.pa.x, y: this.pa.y + DEMO_PET_SIDE_Y }, color, sparkT: 0, ringT: 0 };
    this.scene.tweens.add({ targets: aura, alpha: { from: 0.3, to: 0.7 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** (09-12-2026) MASCOTAS: al pasar de JAMES a FLACA (o al revés) cambia la mascota y su DEFENSIVO */
  setPetPower(power: DefensivePower) {
    const id = petOfDefensive(power);
    if (!id || this.destroyed || (id === this.petId && power === this.power)) return;
    this.cleanupRun();
    const p = this.pet;
    if (p) {
      this.scene.tweens.killTweensOf(p.aura);
      [p.spr, p.shadow, p.aura, p.ring].forEach((o) => o.destroy());
      this.pet = null;
    }
    this.power = power;
    this.enablePet(p?.color ?? 0xffb347, this.petFx, id);
    if (this.active) this.cut(false);
  }

  private renderPet(dt: number) {
    const p = this.pet;
    if (!p) return;
    // (usuario) durante la EMBESTIDA se ve solo el perro del DEFENSIVO (sin el que acompaña ni su aura)
    const dogOn = this.renderDogRun();
    p.spr.setVisible(!dogOn);
    p.shadow.setVisible(!dogOn);
    p.aura.setVisible(!dogOn && this.petFx);
    p.ring.setVisible(!dogOn && this.petFx);
    if (dogOn) return;
    const goal = { x: clamp(this.pa.x, P_X[0], P_X[1]), y: clamp(this.pa.y + DEMO_PET_SIDE_Y, Y_MIN - 20, Y_MAX + 60) };
    // tras un corte (el personaje vuelve a su sitio) la mascota también: sin cruzar la cancha corriendo
    if (Math.hypot(goal.x - p.pos.x, goal.y - p.pos.y) > 260) Object.assign(p.pos, goal);
    const from = project(p.pos.x, p.pos.y);
    const ease = 1 - Math.exp(-5.5 * dt);
    p.pos.x += (goal.x - p.pos.x) * ease;
    p.pos.y += (goal.y - p.pos.y) * ease;
    const to = project(p.pos.x, p.pos.y);
    const pet = p.spr;
    const moving = Math.hypot(goal.x - p.pos.x, goal.y - p.pos.y) > 5;
    const anims = this.scene.anims;
    const an = petArt(this.petId).anim;
    if (moving && anims.exists(an.run)) {
      if (pet.anims.currentAnim?.key !== an.run || !pet.anims.isPlaying) pet.play(an.run);
      if (Math.abs(to.sx - from.sx) > 0.05) pet.setFlipX(to.sx < from.sx);
    } else if (anims.exists(an.idle)) {
      if (pet.anims.currentAnim?.key !== an.idle || !pet.anims.isPlaying) pet.play(an.idle);
      pet.setFlipX(project(this.pa.x, this.pa.y).sx < to.sx); // quieto mira al personaje
    }
    // mismo tamaño que en el partido (MatchScene.renderPetFollower: 150 × CHAR_K × 1,2 × 0,42 sobre los 185 px visibles del cuadro)
    const bodyH = 150 * to.s * VIEW.CHAR_K * 1.2;
    pet.setScale((bodyH * 0.42) / 185).setPosition(to.sx, to.sy).setDepth(to.sy);
    const shW = bodyH * 0.4;
    p.shadow.setPosition(to.sx, to.sy).setDisplaySize(shW, shW / 3).setDepth(to.sy - 1.01);
    const auW = bodyH * 0.95;
    p.aura.setPosition(to.sx, to.sy - 2).setDisplaySize(auW, auW / 3).setDepth(to.sy - 1.02);
    // aro que se abre bajo la mascota cada 1,1 s y destellos que suben: se nota que la mascota tiene un poder
    p.sparkT += dt;
    p.ringT += dt;
    const u = (p.ringT % 1.1) / 1.1;
    p.ring.setPosition(to.sx, to.sy - 2).setDisplaySize(auW * (0.5 + u * 0.9), (auW * (0.5 + u * 0.9)) / 3).setAlpha(1 - u).setDepth(to.sy - 1.015);
    if (this.petFx && p.sparkT > 0.18) {
      p.sparkT -= 0.18;
      const h = bodyH * 0.42;
      const s = this.st.add.star(to.sx + rand(-0.45, 0.45) * h, to.sy - rand(0.1, 0.8) * h, 4, 2, 7, Phaser.Math.RND.pick([0xffffff, p.color, p.color])).setDepth(to.sy + 1).setScale(to.s * 1.2);
      this.scene.tweens.add({ targets: s, y: s.y - h * 0.5, alpha: 0, angle: 90, scale: 0.2, duration: 650, ease: 'Sine.easeOut', onComplete: () => s.destroy() });
    }
  }

  private P(x: number, y: number, z = 0) {
    const p = project(x, y, z);
    return new Phaser.Math.Vector2(p.sx, p.sy);
  }

  private buildCourt() {
    const add = this.st.add;
    const g = add.graphics().setDepth(-100);
    // fondo de UN solo color, azul de pista de tenis, un poco más oscuro que los dobles del partido (sin muro, cielo ni suelo aparte): solo la pista sobre él
    g.fillStyle(0x1e4a9a, 1).fillRect(-900, -900, 2520, 3300);
    // pista: dobles y individuales con la misma paleta del partido
    const dT = COURT.top - ALLEY;
    const dB = COURT.bottom + ALLEY;
    const quad = (x0: number, y0: number, x1: number, y1: number) => g.fillPoints([this.P(x0, y0), this.P(x0, y1), this.P(x1, y1), this.P(x1, y0)], true);
    g.fillStyle(0x2456a8, 1);
    quad(COURT.left, dT, COURT.right + 1, dB);
    const bands = 10;
    for (let i = 0; i < bands; i++) {
      const x0 = COURT.left + ((COURT.right - COURT.left) * i) / bands;
      const x1 = COURT.left + ((COURT.right - COURT.left) * (i + 1)) / bands;
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0x3f8be8), Phaser.Display.Color.ValueToColor(0x2a63c0), 1, i / (bands - 1));
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
      quad(x0, COURT.top, x1 + 1, COURT.bottom);
    }
    g.lineStyle(4, 0xffffff, 1);
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const a = this.P(x0, y0);
      const b = this.P(x1, y1);
      g.lineBetween(a.x, a.y, b.x, b.y);
    };
    line(COURT.left, dT, COURT.right, dT);
    line(COURT.left, dB, COURT.right, dB);
    line(COURT.left, COURT.top, COURT.right, COURT.top);
    line(COURT.left, COURT.bottom, COURT.right, COURT.bottom);
    line(COURT.left, dT, COURT.left, dB);
    line(COURT.right, dT, COURT.right, dB);
    const sl = (NET_X - COURT.left) * 0.538;
    line(NET_X - sl, COURT.top, NET_X - sl, COURT.bottom);
    line(NET_X + sl, COURT.top, NET_X + sl, COURT.bottom);
    line(NET_X - sl, LAT_C, NET_X + sl, LAT_C);
    // (22-11-2026, usuario) la MISMA red del partido (fx/NetView.ts): malla en rombos, cinta con caída, correa, postes azules y sombra,
    // Comparte altura y ancho con el partido y ondula si la pelota pega en ella.
    this.netView = new NetView(this.st, (x, y, z = 0) => this.P(x, y, z), NET_X, dT - NET_OVERHANG, dB + NET_OVERHANG, NET_HEIGHT, project(NET_X, LAT_C).sy - 0.5);
  }

  /** Máquina de pelotas (de frente, quieta al fondo en medio): chasis con ruedas, cuerpo, tolva con pelotas y boca. Mide unos 140 de alto, como un personaje. */
  private buildMachine(x = MACHINE_X, y = LAT_C) {
    const foot = project(x, y);
    const ks = foot.s * VIEW.CHAR_K;
    const c = this.st.add.container(foot.sx, foot.sy).setScale(ks).setDepth(foot.sy);
    // (03-12-2026, rendimiento: "se pega la demo de la ULTI legendaria") la máquina era un Graphics con ~20 círculos y esquinas redondeadas:
    // Phaser vuelve a teselar cada arco (100 puntos) EN CADA FOTOGRAMA, y las legendarias tienen 4 máquinas. Ahora se dibuja UNA vez en una
    // textura (machineTexture) y cada máquina es una imagen: mismo dibujo, casi sin costo
    const key = machineTexture(this.scene);
    const img = this.st.add.image(0, 0, key).setOrigin(MACHINE_ART.ox / MACHINE_ART.w, MACHINE_ART.oy / MACHINE_ART.h).setScale(1 / MACHINE_ART.res);
    c.add(img);
    const light = this.st.add.circle(30, -100, 5, 0x35c85a, 1);
    c.add(light);
    return { container: c, light };
  }

  private buildBall() {
    const shadow = this.st.add.ellipse(0, 0, 30, 12, 0x000000, 0.5);
    const trail = this.st.add.graphics();
    const ball = this.st.add.container(0, 0);
    ball.add([this.st.add.circle(0, 0, 12, 0x0a1638), this.st.add.circle(0, 0, 9.6, 0xd7f53a), this.st.add.circle(-3.5, -3.5, 3, 0xffffff, 0.7)]);
    ball.setVisible(false);
    shadow.setVisible(false);
    trail.setVisible(false);
    return { ball, shadow, trail };
  }
}

/**
 * Crea la demostración del DEFENSIVO en `parent` (el contenedor de la página 2 de la televisión). `outer` = toda la pantalla (la cortinilla); `inner` = el
 * hueco que queda entre las barras de cine, donde se ajusta la escena.
 */
export function createDefensiveDemo(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, outer: DemoRect, inner: DemoRect, skin: string, initial: DefensivePower): PowerDemo {
  return new DefensiveDemo(scene, parent, outer, inner, skin, initial);
}

/**
 * Demostración de un EFECTO DE PELOTA (Tienda, 16-11-2026): la misma escena (tu personaje contra la máquina), pero llega corriendo y su
 * devolución lleva la estela de `look` (ui/styleLook.ts → TrailLook).
 */
export function createSpecialDemo(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, outer: DemoRect, inner: DemoRect, skin: string, kind: DemoKind, initial: string): PowerDemo {
  return new DefensiveDemo(scene, parent, outer, inner, skin, 'dash', undefined, { kind, el: initial });
}

export function createStyleDemo(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, outer: DemoRect, inner: DemoRect, skin: string, look: TrailLook, lookOf?: (id: string) => TrailLook): PowerDemo {
  const d = new DefensiveDemo(scene, parent, outer, inner, skin, 'dash', look);
  // con `lookOf` (selector de PERSONALIZAR) cambia de efecto al elegir otro de la lista
  (d as unknown as { lookOf: ((id: string) => TrailLook) | null }).lookOf = lookOf ?? null;
  return d;
}

/**
 * (usuario) MASCOTAS · EN ACCIÓN: tu personaje en la cancha contra la máquina y tu mascota a su lado; cuando llega la pelota, la mascota usa su
 * DEFENSIVO (`power`: la EMBESTIDA del perro). Arriba a la derecha, el rótulo de la habilidad.
 */
export function createPetDemo(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, outer: DemoRect, inner: DemoRect, skin: string, power: DefensivePower, ability: { title: string; sub: string; color: number; light: number }): PowerDemo {
  const d = new DefensiveDemo(scene, parent, outer, inner, skin, power);
  d.enablePet(ability.color, false, petOfDefensive(power));
  // rótulo (encima del escenario y de la cortinilla). (09-12-2026, usuario) solo "DEFENSIVO ÉPICO" (sin el nombre del poder)
  const tag = scene.add.container(outer.x + outer.w - 18, outer.y + 22);
  const t1 = scene.add.text(-6, 6, ability.sub, { fontFamily: FONT, fontSize: '17px', color: '#' + ability.light.toString(16).padStart(6, '0'), stroke: '#1a0633', strokeThickness: 4 }).setOrigin(1, 0.5).setLetterSpacing(2);
  const g = scene.add.graphics();
  const w = t1.width + 34;
  g.fillStyle(0x12052a, 0.82).fillRoundedRect(-w + 12, -14, w, 40, 14);
  g.lineStyle(2.5, ability.color, 1).strokeRoundedRect(-w + 12, -14, w, 40, 14);
  tag.add([g, t1]);
  parent.add(tag);
  scene.tweens.add({ targets: g, alpha: { from: 0.75, to: 1 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return {
    setPower: (id) => {
      if (!isDefensivePower(id) || !petOfDefensive(id)) return;
      d.setPetPower(id);
    },
    setActive: (on: boolean) => d.setActive(on),
    destroy: () => {
      d.destroy();
      scene.tweens.killTweensOf(g);
      tag.destroy(true);
    },
  };
}
