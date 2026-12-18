import Phaser from 'phaser';
import { APOCALIPSIS } from '../logic/EnergyRally';
import { BodyTintFx } from './bodyTintFx';
import { SparkLayer } from './apocSparks';

/**
 * (13-12-2026, usuario) ULTI APOCALIPSIS (rareza APOCALIPSIS, docs/APOCALIPSIS.md): el DIBUJO de su guion (logic/EnergyRally.ts
 * planApocalipsis; lo mueve MatchScene.tickApocalipsis con el tiempo del guion, en los dos teléfonos):
 *
 *   a) golpe al cielo: la pelota roja sale disparada hacia arriba y deja la COLUMNA DE FUEGO (hoja de 4 cuadros en bucle, ADD, del doble del
 *      ancho del personaje, de la raqueta al borde de arriba): se mantiene y se afina;
 *   b) mientras se afina, la pantalla se apaga lenta a NEGRO; solo quedan la víctima (iluminada) y el meteorito. Arriba entra el CIELO
 *      (remolino de nubes negras y rojas, todo el ancho) que deriva lento, con la grieta del centro que late, brasas y RAYOS por código que
 *      se escalan (cada vez más seguidos y varios a la vez) mientras el meteorito se acerca;
 *   c) el METEORITO nace de la grieta y baja creciendo hasta TODO EL ANCHO, gira lento y tiembla, con su fuego en bucle, las grietas de magma
 *      que laten (copia ADD), chispas, brasas y humo de estela, temblor creciente y una sombra roja bajo la víctima;
 *   d) IMPACTO: un último rayo grande, destello blanco, temblor fuerte y la EXPLOSIÓN (8 cuadros, dos hojas); la roca se va en el cuadro 1 y
 *      el CRÁTER aparece en el 2 (lava que late, humo y brasas); el cielo se desvanece. La víctima recibe el golpe de la ULTI (MatchScene);
 *   e) en el máximo de la explosión vuelve la luz (mientras cae el globo, lo dibuja MatchScene). El cráter sigue hasta DESPUÉS del último
 *      golpe (releaseCrater) y se desvanece en ~2 s.
 *
 * Todo en coordenadas del mundo (las de project()), sin preFX ni postFX. Fuentes PNG en frontend/art/fx/apocalipsis/, WebP en
 * public/assets/fx/:
 *   apocalipsis-roca       1024 × 1536, la roca (~990 px de ancho) en la mitad de abajo
 *   apocalipsis-fuego      hoja 2 × 2 de 512 × 768: aro de fuego (con humo hacia arriba) alrededor de la roca, bucle a 10 fps
 *   apocalipsis-columna    hoja 4 × 1 de 384 × 1024: pilar de fuego vertical (base abajo), bucle a ~12 fps
 *   apocalipsis-cielo      3072 × 320: remolino de nubes y grieta central: capa de FONDO (debajo del meteorito)
 *   apocalipsis-cielo-frente  3072 × 320, mismo encuadre: banco opaco de nubes con borde inferior deshilachado: capa ADELANTE
 *   apocalipsis-explosion-1 / -2   1536 × 1024, 2 × 2 de 768 × 512: cuadros 1-4 y 5-8 (impacto abajo al centro, 80 px sobre el borde)
 *   apocalipsis-crater     1536 × 1024, la MEDIA CANCHA destruida con sus líneas (13-12-2026, v2): línea del fondo en y ≈ 230 (x 282-1220) y
 *                          línea de la red en y ≈ 795 (x 105-1407); se escala para que esas líneas caigan sobre las de la mitad de la víctima
 */

export const APOC_TEX = {
  roca: 'apoc-roca',
  fuego: 'apoc-fuego',
  fuegoAnim: 'apoc-fuego-loop',
  columna: 'apoc-columna',
  columnaAnim: 'apoc-columna-loop',
  cielo: 'apoc-cielo',
  /** cieloFrente: banco opaco de nubes; el meteorito aparece bajo su borde inferior */
  cieloFrente: 'apoc-cielo-frente',
  exp1: 'apoc-exp-1',
  exp2: 'apoc-exp-2',
  expAnim: 'apoc-explosion',
  crater: 'apoc-crater',
} as const;

/**
 * (14-12-2026, usuario: "que pesen poco; se pega un poco al verla") las hojas grandes (roca, fuego, columna, explosión y cráter) van en WebP al
 * TEX_K de su tamaño de dibujo (75 %): ~44 % menos memoria de video y menos peso. Las medidas de APOC siguen en px del dibujo ORIGINAL; donde se
 * usan con la textura se multiplican por TEX_K. Las fuentes PNG (art/fx/apocalipsis/) quedan a tamaño completo.
 */
export const TEX_K = 0.75;
const FILES: [key: string, file: string, frame?: { frameWidth: number; frameHeight: number }][] = [
  [APOC_TEX.roca, 'assets/fx/apocalipsis-roca.webp'],
  [APOC_TEX.fuego, 'assets/fx/apocalipsis-fuego.webp', { frameWidth: 512 * TEX_K, frameHeight: 768 * TEX_K }],
  [APOC_TEX.columna, 'assets/fx/apocalipsis-columna.webp', { frameWidth: 384 * TEX_K, frameHeight: 1024 * TEX_K }],
  [APOC_TEX.cielo, 'assets/fx/apocalipsis-cielo.webp'],
  [APOC_TEX.cieloFrente, 'assets/fx/apocalipsis-cielo-frente.webp'],
  [APOC_TEX.exp1, 'assets/fx/apocalipsis-explosion-1.webp', { frameWidth: 768 * TEX_K, frameHeight: 512 * TEX_K }],
  [APOC_TEX.exp2, 'assets/fx/apocalipsis-explosion-2.webp', { frameWidth: 768 * TEX_K, frameHeight: 512 * TEX_K }],
  [APOC_TEX.crater, 'assets/fx/apocalipsis-crater.webp'],
];

/** Pone en la cola de carga las imágenes de APOCALIPSIS (`onlyRock`: solo roca y fuego, para la card de la Tienda). */
export function queueApocalipsisArt(load: Phaser.Loader.LoaderPlugin, onlyRock = false) {
  for (const [key, file, frame] of onlyRock ? FILES.slice(0, 2) : FILES) {
    if (load.textureManager.exists(key)) continue;
    if (frame) load.spritesheet(key, file, frame);
    else load.image(key, file);
  }
}

/** Carga en segundo plano lo que falte (el APOCALIPSIS del rival online: llega su aviso y el meteorito sale segundos después). */
export function ensureApocalipsisArt(scene: Phaser.Scene) {
  if (FILES.every(([k]) => scene.textures.exists(k))) return;
  queueApocalipsisArt(scene.load);
  if (!scene.load.isLoading()) scene.load.start();
}

/**
 * (13-12-2026, usuario) Icono de la ULTI APOCALIPSIS (Tienda y PERSONALIZAR): el meteorito, la roca con su aro de fuego en bucle, que
 * gira lento. `size` = ancho de la roca. null si aún no cargó la roca (quien llama dibuja lo de siempre).
 */
export function addMeteorPreview(scene: Phaser.Scene, x: number, y: number, size: number, animate = true): Phaser.GameObjects.Container | null {
  if (!scene.textures.exists(APOC_TEX.roca)) return null;
  const c = scene.add.container(x, y);
  const k = size / (APOC.rockPx * TEX_K);
  if (scene.textures.exists(APOC_TEX.fuego)) {
    if (!scene.anims.exists(APOC_TEX.fuegoAnim)) scene.anims.create({ key: APOC_TEX.fuegoAnim, frames: scene.anims.generateFrameNumbers(APOC_TEX.fuego, { start: 0, end: 3 }), frameRate: 10, repeat: -1 });
    const fire = scene.add.sprite(0, 0, APOC_TEX.fuego, 0).setOrigin(0.5, APOC.fireCy).setScale((size * 1.05) / (APOC.fireHolePx * TEX_K));
    if (animate) fire.play(APOC_TEX.fuegoAnim);
    c.add(fire);
  }
  const rock = scene.add.image(0, 0, APOC_TEX.roca).setOrigin(0.5, APOC.rockCy).setScale(k);
  const glow = scene.add.image(0, 0, APOC_TEX.roca).setOrigin(0.5, APOC.rockCy).setScale(k).setBlendMode(ADD).setAlpha(0.2);
  c.add([rock, glow]);
  if (animate) {
    scene.tweens.add({ targets: [rock, glow], angle: 360, duration: 24000, repeat: -1 });
    scene.tweens.add({ targets: glow, alpha: { from: 0.12, to: 0.4 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  return c;
}

/** (13-12-2026) colores de la carga del APOCALIPSIS (la energía que llega al personaje, fx/energyBallCine.ts setPalette): FUEGO */
export const APOC_CHARGE_PAL = { core: 0xff4a3a, light: 0xff2a14, cyan: 0xff1208, deep: 0x7a0000 }; // (15-12-2026, usuario) ROJO (el aura es negra con bordes rojos: EnergyCineFx.setPalette(..., true))

/** Medidas del dibujo (los tiempos del guion están en logic/EnergyRally.ts APOCALIPSIS). */
export const APOC = {
  /** la pelota sube hasta salir de la pantalla */
  upMs: 450,
  /** profundidad del negro (por encima de toda la interfaz) */
  depth: 9000,
  /** ancho de la roca en su imagen (px) y su centro (fracción del alto) */
  rockPx: 990,
  rockCy: 0.66,
  /** diámetro del hueco del aro de fuego en su cuadro (px) y su centro (fracción del alto del cuadro) */
  fireHolePx: 420,
  fireCy: 0.62,
  /** columna: ancho del fuego en su cuadro (px) y dónde está su base (fracción del alto) */
  columnPx: 300,
  columnBase: 0.95,
  /** (14-12-2026, usuario: "un poco más ancha") ancho de la columna en anchos del personaje (antes 5) */
  columnChars: 6.5,
  /**
   * (13-12-2026, usuario) cielo en tiras 3072 × 320 (9,6:1), alineadas: el frente es opaco hasta ~59 % y se deshilacha hasta ~81 %;
   * el fondo cuelga hasta casi abajo con la grieta central. `riftY` ubica el rayo grande en la grieta bajo el borde frontal.
   */
  riftY: 0.58,
  skyContent: 0.98,
  /** la franja toca el borde superior: solo se oculta el 1 % para evitar una línea de píxeles */
  skyHide: 0.01,
  /** (14-12-2026, usuario: "que ocupen la mitad") 0,15 -> 0,075 del alto visible */
  skyScreenH: 0.075,
  skyMinW: 1.22,
  /** máximo estiramiento horizontal de la franja frente a su escala vertical */
  skyMaxStretch: 1.15,
  /** punto de impacto en el cuadro de la explosión: 80 px sobre el borde de abajo (de 512) */
  expOriginY: (512 - 80) / 512,
  craterFadeMs: 2000,
  /** (14-12-2026, usuario) temblor del impacto y lo que duran las líneas rojas y las chispas de pantalla */
  impactShakeMs: 2200,
  /** (14-12-2026, usuario) los 2 primeros cuadros de la explosión, rápidos, sobre el meteorito (cuadros por segundo) */
  expFirstFps: 16,
  /** (14-12-2026) el negro empieza a irse este tiempo después del choque y tarda lightFadeMs */
  lightAfterImpactMs: 150,
  lightFadeMs: 450,
  impactFxMs: 1700,
  /** (cambio 984, usuario) temblor en px de pantalla (EN ACCIÓN y partido): el golpe al cielo, la caída (de poco a mucho), el último medio
   *  segundo antes del choque (nearTMs, más fuerte) y el choque (más que eso), que se apaga con sus empujones */
  // (17-12-2026, usuario: "que vibre un poco más antes de explotar y un poco más cuando explote") ~30 % más en la caída, el pretemblor y el choque
  // (antes: fallFrom 1.6, fallTo 9.6, preFrom 3.2, preTo 10, nearT 5, impact 18, kickFrom 16, kickTo 4)
  shakePx: { sky: 8, fallFrom: 2.1, fallTo: 12.5, preFrom: 4.2, preTo: 13, nearT: 6.5, impact: 23.5, kickFrom: 21, kickTo: 5.2 },
  nearTMs: 500,
  /** (14-12-2026, usuario) ms antes del choque desde los que caen los rayos de pantalla fuertes (3-4 cada 60-110 ms) */
  boltNearMs: 900,
  /** cráter v2: sus líneas en la imagen (px): fondo (arriba) y red (abajo), y el centro */
  craterTopY: 230,
  craterBotY: 795,
  craterBotW: 1302,
  craterCx: 756,
} as const;

export interface ApocTarget {
  /** dibujo de la víctima (va iluminada por encima del negro: MatchScene le sube la profundidad mientras `lit`) */
  victim: Phaser.GameObjects.Container;
  /** dónde cae el meteorito: la T de la mitad de la víctima */
  land: { x: number; y: number };
  /** (13-12-2026) el que la lanza (brilla como fuego al golpear) y sus pies: de ahí, un poco más abajo, sale la columna de fuego */
  attacker: Phaser.GameObjects.Container;
  feet: { x: number; y: number };
  /** la raqueta del que la lanza en el golpe (sale de aquí la pelota al cielo) y el ancho de su personaje */
  ball: { x: number; y: number };
  attW: number;
  /** la mitad de la víctima en pantalla: y de su línea de arriba y de abajo, ancho de la de abajo y centro (para el cráter) */
  half: { top: number; bottom: number; bottomW: number; cx: number };
  /** perspectiva en el punto de caída (project().s) */
  persp: number;
  /**
   * (cambio 984) temblor de `px` píxeles de pantalla durante `ms`. El partido lo pasa (cámara de Phaser: intensidad = px / tamaño); sin él, el
   * de la cámara de EN ACCIÓN (px / 400)
   */
  shake?: (ms: number, px: number, force: boolean) => void;
  /** impacto y máximo de la explosión en ms del guion (plan.apoc) */
  impactMs: number;
  peakMs: number;
}

const ADD = Phaser.BlendModes.ADD;
const rnd = Phaser.Math.FloatBetween;
const AP = APOCALIPSIS;

/** Rugido grave sintetizado (WebAudio): retumbo que crece mientras cae el meteorito. */
function rumble(scene: Phaser.Scene, durS: number) {
  const ctx = (scene.sound as Phaser.Sound.WebAudioSoundManager).context as AudioContext | undefined;
  if (!ctx || ctx.state === 'closed') return;
  const t0 = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(0.22, t0 + durS * 0.85);
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + durS + 0.25);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(180, t0);
  lp.frequency.linearRampToValueAtTime(420, t0 + durS);
  lp.connect(out).connect(ctx.destination);
  for (const [f0, f1, type] of [[42, 70, 'sawtooth'], [31, 52, 'square'], [63, 95, 'triangle']] as const) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    o.frequency.exponentialRampToValueAtTime(f1, t0 + durS);
    o.connect(lp);
    o.start(t0);
    o.stop(t0 + durS + 0.3);
  }
}

/** (14-12-2026, rendimiento) las animaciones de la explosión (cuadros 1-2 rápidos y el resto a su ritmo): se crean al empezar la cinemática, no en el cuadro del choque */
function ensureExplosionAnims(s: Phaser.Scene) {
  if (!s.textures.exists(APOC_TEX.exp1) || !s.textures.exists(APOC_TEX.exp2)) return;
  const frames = [APOC_TEX.exp1, APOC_TEX.exp2].flatMap((key): Phaser.Types.Animations.AnimationFrame[] => [0, 1, 2, 3].map((frame) => ({ key, frame })));
  // (14-12-2026, usuario) los cuadros 1 y 2 de la explosión salen YA, rápidos y POR ENCIMA del meteorito (que sigue ahí); con el 2 se va el
  // meteorito y sigue el resto de la explosión a su ritmo
  if (!s.anims.exists(APOC_TEX.expAnim + '-a')) s.anims.create({ key: APOC_TEX.expAnim + '-a', frames: frames.slice(0, 2), frameRate: APOC.expFirstFps, repeat: 0 });
  if (!s.anims.exists(APOC_TEX.expAnim + '-b')) s.anims.create({ key: APOC_TEX.expAnim + '-b', frames: frames.slice(2), frameRate: AP.expFps, repeat: 0 });
}

/** Un rayo vivo: puntos (zigzag + ramas) y cuándo nació. */
interface Bolt {
  paths: { x: number; y: number }[][];
  born: number;
  big: boolean;
}

export class ApocalipsisCine {
  private t = 0;
  private dark: Phaser.GameObjects.Rectangle;
  private redFlash: Phaser.GameObjects.Rectangle;
  private upBall: Phaser.GameObjects.Arc;
  private upGlow: Phaser.GameObjects.Arc;
  private column?: Phaser.GameObjects.Sprite;
  /** (14-12-2026) 2.ª copia más angosta (el centro lleno), el halo de alrededor y el reloj de sus chispas */
  private columnCore?: Phaser.GameObjects.Sprite;
  private columnHalo?: Phaser.GameObjects.Image | Phaser.GameObjects.Ellipse;
  private nextColSpark = 0;
  /** (14-12-2026, rendimiento) chispas, brasas y humo: un emisor por capa (fx/apocSparks.ts) en vez de un objeto + tween por chispa */
  private sparks: Partial<Record<'col' | 'sky' | 'trail' | 'puff' | 'hit' | 'cPuff' | 'cEmb', SparkLayer>> = {};
  private layer(k: 'col' | 'sky' | 'trail' | 'puff' | 'hit' | 'cPuff' | 'cEmb') {
    const D = APOC.depth;
    const mk: Record<typeof k, () => SparkLayer> = {
      col: () => new SparkLayer(this.scene, D + 3.2, true),
      sky: () => new SparkLayer(this.scene, D + 1.2, true),
      trail: () => new SparkLayer(this.scene, D + 4, true),
      puff: () => new SparkLayer(this.scene, D + 3, false),
      hit: () => new SparkLayer(this.scene, D + 11.5, true, true),
      cPuff: () => new SparkLayer(this.scene, D + 1.7, false),
      cEmb: () => new SparkLayer(this.scene, D + 1.8, true),
    };
    return (this.sparks[k] ??= mk[k]());
  }
  /** (14-12-2026) impacto: líneas rojas de los bordes (se redibujan cada ~70 ms), cuándo empezó, próximo redibujo, chispas y empujón */
  private impactG?: Phaser.GameObjects.Graphics;
  private impactAt = 0;
  private nextImpactDraw = 0;
  private nextImpactSpark = 0;
  private nextImpactKick = 0;
  private nextPreShake = 0;
  /** (14-12-2026) rayos ROJOS grandes por toda la pantalla: desde preShakeMs antes del impacto hasta que terminan las chispas */
  private screenBoltG?: Phaser.GameObjects.Graphics;
  private nextScreenBolt = 0;
  /** (14-12-2026) franja oscura sobre el borde de arriba de la nube de adelante (tapa huecos arriba) */
  private skyTop?: Phaser.GameObjects.Rectangle;
  /** (14-12-2026) sonido del meteorito cayendo (se corta al impactar o al cortar la cinemática) */
  private fallSnd?: Phaser.Sound.BaseSound;
  /** (14-12-2026) truenos de las nubes (se cortan si la cinemática se corta) */
  private thunderSnd?: Phaser.Sound.BaseSound;
  /** sin fundido: en el partido los tweens pueden estar congelados durante la cinemática (al impactar suena el golpe encima) */
  private stopFallSnd() {
    const snd = this.fallSnd;
    if (!snd) return;
    this.fallSnd = undefined;
    snd.stop();
    snd.destroy();
  }
  private columnK = 1;
  private burn?: BodyTintFx;
  private sky?: Phaser.GameObjects.Image;
  private skyGlow?: Phaser.GameObjects.Image;
  /** la capa de nubes de ADELANTE (sobre el meteorito), si está su imagen */
  private skyFront?: Phaser.GameObjects.Image;
  /** degradado oscuro detrás de todo: rellena lo que falte de ambiente cuando la cámara se aleja y sube */
  private backdrop: Phaser.GameObjects.Graphics;
  private boltGfx: Phaser.GameObjects.Graphics;
  private bolts: Bolt[] = [];
  private nextBolt = 0;
  private rock?: Phaser.GameObjects.Image;
  private rockGlow?: Phaser.GameObjects.Image;
  private fire?: Phaser.GameObjects.Sprite;
  /** respaldo sin imágenes: la roca dibujada */
  private rockGfx?: Phaser.GameObjects.Graphics;
  private shadow: Phaser.GameObjects.Ellipse;
  private victimGlow: Phaser.GameObjects.Ellipse;
  private nextPuff = 0;
  /** ancho del meteorito en el último cuadro (la explosión sale un poco más grande) */
  private lastRockW = 0;
  private nextShake = 0;
  private nextEmber = 0;
  private rumbled = false;
  private impacted = false;
  private craterOn = false;
  private craterObjs: Phaser.GameObjects.Image[] = [];
  private craterGfx?: Phaser.GameObjects.Graphics;
  private craterEv?: Phaser.Time.TimerEvent;
  private craterLow = false;
  private released = false;
  private dead = false;

  /** ancho y borde de arriba de lo que se ve (se leen en cada cuadro: al empezar, la cámara aún vuelve del acercamiento de la carga) */
  private get W() {
    return this.view.width;
  }
  private get top() {
    return this.view.y;
  }
  private get cx() {
    return this.view.centerX;
  }
  /**
   * (14-12-2026, usuario: "las nubes no están en el top") lo que se ve AHORA. `worldView` de Phaser se recalcula recién al dibujar, y MatchScene
   * mueve la cámara (se aleja y sube) en el mismo cuadro: con worldView el cielo iba un cuadro atrasado y, mientras la cámara subía, quedaba
   * un hueco arriba. Con una cámara de verdad se calcula de su zoom y su scroll (origen al centro); la de EN ACCIÓN (sin ancho) da su worldView.
   */
  private get view(): { x: number; y: number; width: number; height: number; centerX: number; centerY: number } {
    const c = this.scene.cameras.main;
    if (typeof c.width === 'number' && c.width > 0 && typeof c.zoom === 'number' && c.zoom > 0) {
      const w = c.width / c.zoom;
      const h = c.height / c.zoom;
      const x = c.scrollX + (c.width - w) / 2;
      const y = c.scrollY + (c.height - h) / 2;
      return { x, y, width: w, height: h, centerX: x + w / 2, centerY: y + h / 2 };
    }
    return c.worldView;
  }

  constructor(private scene: Phaser.Scene, private tg: ApocTarget, private hooks: { impact: () => void; peak: () => void }) {
    const cam = scene.cameras.main;
    const view = cam.worldView;
    const D = APOC.depth;
    this.dark = scene.add.rectangle(view.centerX, view.centerY, view.width * 3, view.height * 3, 0x000000, 1).setDepth(D).setAlpha(0);
    this.redFlash = scene.add.rectangle(view.centerX, view.centerY, view.width * 3, view.height * 3, 0xff2a12, 1).setDepth(D + 8).setBlendMode(ADD).setAlpha(0);
    this.victimGlow = scene.add.ellipse(tg.land.x, tg.land.y - 40 * tg.persp, 150 * tg.persp, 220 * tg.persp, 0xff5a2a, 0).setBlendMode(ADD).setDepth(D + 1.2);
    this.shadow = scene.add.ellipse(tg.land.x, tg.land.y, 10, 4, 0xff1a0a, 0).setBlendMode(ADD).setDepth(D + 1.2);
    this.boltGfx = scene.add.graphics().setDepth(D + 1.2); // (15-12-2026, usuario) rayos NEGROS con borde rojo: sin ADD (con ADD el negro no se ve) // rayos detrás del meteorito, sobre la capa de fondo y debajo de la frontal
    // detrás de TODO (solo se ve donde no hay ambiente): negro arriba que baja a un rojo muy oscuro
    this.backdrop = scene.add.graphics().setDepth(-100000);
    this.backdrop.fillGradientStyle(0x020004, 0x020004, 0x1a0505, 0x1a0505, 1).fillRect(view.centerX - 3000, view.y - 3000, 6000, 3200);
    this.backdrop.fillStyle(0x1a0505, 1).fillRect(view.centerX - 3000, view.y + 200, 6000, 2400);
    // a) la pelota roja al cielo, con su destello
    this.upGlow = scene.add.circle(tg.ball.x, tg.ball.y, 26, 0xff3a1a, 0.85).setBlendMode(ADD).setDepth(D + 4);
    this.upBall = scene.add.circle(tg.ball.x, tg.ball.y, 10, 0xffe0c0, 1).setDepth(D + 4.1);
    // (14-12-2026, usuario: "que se vea más potente el golpe al cielo") destello más grande, dos aros, onda en el suelo y chispas en estallido
    const flash = scene.add.circle(tg.ball.x, tg.ball.y, 46, 0xffffff, 1).setBlendMode(ADD).setDepth(D + 4);
    scene.tweens.add({ targets: flash, scale: 6, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => flash.destroy() });
    for (const [r0, k, ms, col, w] of [[20, 6, 460, 0xff6a3a, 8], [26, 9, 640, 0xffd27a, 5]] as const) {
      const ring = scene.add.circle(tg.ball.x, tg.ball.y, r0, 0xffffff, 0).setStrokeStyle(w, col, 1).setBlendMode(ADD).setDepth(D + 4);
      scene.tweens.add({ targets: ring, scale: k, alpha: 0, duration: ms, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    }
    // (14-12-2026, usuario: "un círculo en los pies que se expanda") onda de fuego en el suelo, en perspectiva: dos aros que se abren grandes
    // y un disco de brillo debajo
    const fy = tg.feet.y + 10;
    const disc = scene.add.ellipse(tg.feet.x, fy, tg.attW * 1.6, tg.attW * 0.5, 0xff5a1a, 0.55).setBlendMode(ADD).setDepth(D + 2.85);
    scene.tweens.add({ targets: disc, scale: 3.2, alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => disc.destroy() });
    for (const [w, col, k, ms, delay] of [[10, 0xffb04a, 7.5, 760, 0], [6, 0xff3a1a, 9.5, 900, 90]] as const) {
      const wave = scene.add.ellipse(tg.feet.x, fy, tg.attW * 1.4, tg.attW * 0.42, 0xff7a2a, 0).setStrokeStyle(w, col, 1).setBlendMode(ADD).setDepth(D + 2.9);
      scene.tweens.add({ targets: wave, scale: k, alpha: 0, duration: ms, delay, ease: 'Cubic.easeOut', onComplete: () => wave.destroy() });
    }
    for (let i = 0; i < 26; i++) {
      const a = rnd(0, Math.PI * 2);
      const d = rnd(70, 190) * (tg.attW / 60);
      const sp = scene.add.circle(tg.ball.x, tg.ball.y, rnd(2, 4.5), Phaser.Utils.Array.GetRandom([0xffffff, 0xffd27a, 0xff8a2a]), 1).setBlendMode(ADD).setDepth(D + 4.2);
      scene.tweens.add({ targets: sp, x: tg.ball.x + Math.cos(a) * d, y: tg.ball.y + Math.sin(a) * d * 0.8, alpha: 0, scale: 0.4, duration: rnd(320, 620), ease: 'Cubic.easeOut', onComplete: () => sp.destroy() });
    }
    // la COLUMNA DE FUEGO: de los pies al borde de arriba
    if (scene.textures.exists(APOC_TEX.columna)) {
      if (!scene.anims.exists(APOC_TEX.columnaAnim)) scene.anims.create({ key: APOC_TEX.columnaAnim, frames: scene.anims.generateFrameNumbers(APOC_TEX.columna, { start: 0, end: 3 }), frameRate: 12, repeat: -1 });
      this.columnK = (tg.attW * APOC.columnChars) / (APOC.columnPx * TEX_K); // (13-12-2026, usuario) bien ancha; (14-12-2026) más ancha aún
      this.column = scene.add.sprite(tg.feet.x, tg.feet.y + 14, APOC_TEX.columna, 0).setOrigin(0.5, APOC.columnBase).setBlendMode(ADD).setDepth(D + 3).play(APOC_TEX.columnaAnim);
      this.column.setScale(0.01, 0.01);
      // (14-12-2026, usuario: "la siento un poco transparente") una 2.ª copia más angosta encima (ADD): el centro se ve lleno y caliente
      this.columnCore = scene.add.sprite(tg.feet.x, tg.feet.y + 14, APOC_TEX.columna, 2).setOrigin(0.5, APOC.columnBase).setBlendMode(ADD).setDepth(D + 3.1).play({ key: APOC_TEX.columnaAnim, startFrame: 2 });
      this.columnCore.setScale(0.01, 0.01);
    }
    // (14-12-2026, usuario: "más energía alrededor de la columna") halo de fuego alrededor (se estira con la columna)
    // (con la textura suave de las cargas si está: un óvalo liso se veía recortado)
    this.columnHalo = scene.textures.exists('fx-energy-glow')
      ? scene.add.image(tg.feet.x, tg.feet.y, 'fx-energy-glow').setTint(0xff5a1a).setOrigin(0.5, 0.92).setBlendMode(ADD).setDepth(D + 2.9).setAlpha(0)
      : scene.add.ellipse(tg.feet.x, tg.feet.y, 10, 10, 0xff5a1a, 1).setOrigin(0.5, 1).setBlendMode(ADD).setDepth(D + 2.9).setAlpha(0);
    // el personaje brilla como fuego al golpear
    this.burn = new BodyTintFx(scene, 0xff5a1a);
    // (14-12-2026, rendimiento) las capas de chispas, listas desde ya: crearlas a mitad de la caída daba un tirón
    for (const k of ['col', 'sky', 'trail', 'puff', 'hit', 'cPuff', 'cEmb'] as const) this.layer(k);
    ensureExplosionAnims(scene);
    this.shake(380, APOC.shakePx.sky); // (14-12-2026) más fuerte (antes 220 ms, 0,012) // (cambio 984) en px
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
  }

  /** Brillo de fuego sobre el que la lanza (golpe al cielo): entra fuerte y se apaga. Se llama tras colocar a los actores. */
  drawBurn() {
    if (!this.burn || this.dead) return;
    const t = this.t;
    const a = t < 80 ? t / 80 : Math.max(0, 1 - (t - 80) / 620);
    if (a <= 0) {
      this.burn.destroy();
      this.burn = undefined;
      return;
    }
    this.burn.update(this.tg.attacker, 0.9 * a, this.tg.attacker.depth + 0.2);
  }

  /** La víctima va iluminada (por encima del negro) mientras queda oscuridad. */
  get lit() {
    return !this.dead && this.dark.alpha > 0.02;
  }

  /** (cambio 984) temblor en px de pantalla (ver ApocTarget.shake) */
  private shake(ms: number, px: number, force = false) {
    if (this.tg.shake) this.tg.shake(ms, px, force);
    else this.scene.cameras.main.shake(ms, px / 400, force);
  }

  /** Un cuadro. `t` = ms del guion (lo lleva MatchScene: con la cámara lenta avanza menos); `dtMs` = tiempo real del cuadro. */
  update(t: number, dtMs: number) {
    if (this.dead) return;
    this.t = t;
    const cam = this.scene.cameras.main;
    // (14-12-2026, usuario: "al alejar no queda opaco abajo") el negro sigue el tamaño de lo que se ve (la cámara se aleja y se mueve)
    const vw = this.view;
    this.dark.setPosition(vw.centerX, vw.centerY).setSize(vw.width * 3, vw.height * 3).setOrigin(0.5);
    this.redFlash.setPosition(vw.centerX, vw.centerY).setSize(vw.width * 3, vw.height * 3).setOrigin(0.5);
    this.tickUp(t);
    this.tickColumn(t);
    // b) oscuridad lenta y, en el máximo de la explosión, vuelve la luz
    const darkIn = Phaser.Math.Clamp((t - AP.darkAt) / AP.darkMs, 0, 1);
    // (14-12-2026, usuario: "cuando ocurra la explosión quitemos el opaco: volverá con el otro golpe") el negro se va JUSTO tras el choque
    // (APOC.lightAfterImpactMs), no al salir el globo; el cráter baja al suelo cuando ya se fue
    const lightBack = Phaser.Math.Clamp((t - this.tg.impactMs - APOC.lightAfterImpactMs) / APOC.lightFadeMs, 0, 1);
    this.dark.setAlpha(darkIn * (1 - lightBack) * AP.darkMax);
    this.tickSky(t, darkIn);
    // c) caída
    const fallU = Phaser.Math.Clamp((t - AP.fallAt) / AP.fallMs, 0, 1);
    if (t >= AP.fallAt && !this.impacted) this.fall(fallU, cam);
    this.tickBolts(t, fallU);
    // d) impacto
    if (!this.impacted && t >= this.tg.impactMs) this.impact(cam);
    this.tickImpactFx(t);
    this.tickScreenBolts(t);
    if (this.impacted && !this.craterOn && t >= this.tg.impactMs + 1000 / AP.expFps) this.crater();
    // e) el máximo: sale el globo (MatchScene) y el cráter baja al suelo cuando ya hay luz
    if (this.craterOn && !this.craterLow && lightBack >= 1) {
      this.craterLow = true;
      for (const o of this.craterObjs) o.setDepth(0.6);
      this.craterGfx?.setDepth(0.6);
    }
    void dtMs;
  }

  // ------------------------------------------------------------------ a) la pelota y la columna
  private tickUp(t: number) {
    if (t <= APOC.upMs) {
      const u = t / APOC.upMs;
      const y = this.tg.ball.y + (this.top - 120 - this.tg.ball.y) * u * u;
      this.upBall.setPosition(this.tg.ball.x, y);
      this.upGlow.setPosition(this.tg.ball.x, y).setScale(1 + u);
    } else if (this.upBall.visible) {
      this.upBall.setVisible(false);
      this.upGlow.setVisible(false);
    }
  }

  private tickColumn(t: number) {
    const c = this.column;
    if (!c) return;
    const end = AP.columnUpMs + AP.columnHoldMs + AP.columnThinMs;
    if (t >= end) {
      c.destroy();
      this.columnCore?.destroy();
      this.columnHalo?.destroy();
      this.column = this.columnCore = this.columnHalo = undefined;
      return;
    }
    // (13-12-2026, usuario) sale de los pies y se dispara hacia arriba FUERTE y RÁPIDO hasta el borde de arriba; luego se va rápido
    // (se afina y se apaga)
    c.setPosition(this.tg.feet.x, this.tg.feet.y + 14);
    const up = Phaser.Math.Clamp(t / AP.columnUpMs, 0, 1);
    const reach = 1 - (1 - up) * (1 - up) * (1 - up);
    const h = (this.tg.feet.y + 14 - this.top + 260) * reach; // se sale por arriba: golpe al cielo
    const sy = Math.max(0.01, h / (1024 * TEX_K * APOC.columnBase));
    const thin = Phaser.Math.Clamp((t - AP.columnUpMs - AP.columnHoldMs) / AP.columnThinMs, 0, 1);
    const sx = this.columnK * (0.55 + 0.45 * up) * (1 - thin * thin);
    c.setScale(Math.max(0.001, sx), sy).setAlpha(1 - thin * 0.6);
    const fx = this.tg.feet.x;
    const fy = this.tg.feet.y + 14;
    this.columnCore?.setPosition(fx, fy).setScale(Math.max(0.001, sx * 0.62), sy).setAlpha(0.9 * (1 - thin));
    // halo: más ancho que el fuego, late
    const colW = APOC.columnPx * TEX_K * sx;
    const pulse = 0.5 + 0.5 * Math.sin(t / 45);
    const halo = this.columnHalo;
    if (halo instanceof Phaser.GameObjects.Image) halo.setPosition(fx, fy).setDisplaySize(colW * 2.6, Math.max(2, h * 1.25)).setAlpha((0.45 + 0.25 * pulse) * up * (1 - thin));
    else halo?.setPosition(fx, fy).setSize(colW * 1.9, Math.max(2, h * 1.02)).setAlpha((0.16 + 0.1 * pulse) * up * (1 - thin));
    // chispas y lenguas de energía que suben pegadas a la columna, por los dos lados
    if (colW > 8 && thin < 0.9 && t >= this.nextColSpark) {
      this.nextColSpark = t + 26; // (14-12-2026, rendimiento) antes cada 16 ms
      const L = this.layer('col');
      for (let i = 0; i < 3; i++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const x0 = fx + side * colW * rnd(0.32, 0.75);
        const y0 = fy - rnd(0, Math.max(20, h * 0.75));
        const big = Math.random() < 0.3;
        const ew = big ? rnd(5, 8) : rnd(2.5, 4.5);
        const eh = big ? rnd(22, 40) : rnd(8, 16);
        // (antes el tween achicaba solo el ancho a 0,3: aquí el alto también se achica un poco; se ve igual de fino)
        L.spawn(x0, y0, { tx: x0 + side * rnd(4, 26), ty: y0 - rnd(180, 420), r: eh / 2, sx: ew / eh, sy: 1, scaleEnd: 0.65, life: rnd(260, 520), color: Phaser.Utils.Array.GetRandom([0xffffff, 0xffd27a, 0xff8a2a, 0xff5a1a]), ease: 'quadIn' });
      }
    }
  }

  // ------------------------------------------------------------------ b) el cielo y sus rayos
  private tickSky(t: number, darkIn: number) {
    const s = this.scene;
    const D = APOC.depth;
    if (!this.sky && t >= AP.skyAt && s.textures.exists(APOC_TEX.cielo) && !this.impacted) {
      // Fondo detrás del meteorito; la nube frontal opaca oculta su entrada y lo deja aparecer bajo su borde inferior.
      this.sky = s.add.image(this.cx, this.top, APOC_TEX.cielo).setOrigin(0.5, 0).setDepth(D + 1).setAlpha(0);
      // (14-12-2026, usuario) con las nubes suenan los TRUENOS (fx/sfx.ts 'truenos', ~5,7 s: llegan hasta el choque)
      if (s.cache.audio.exists('truenos')) {
        this.thunderSnd = s.sound.add('truenos', { volume: 0.85 });
        this.thunderSnd.play();
      }
      this.skyGlow = s.add.image(this.cx, this.top, APOC_TEX.cielo).setOrigin(0.5, 0).setDepth(D + 1.1).setBlendMode(ADD).setAlpha(0);
      if (s.textures.exists(APOC_TEX.cieloFrente)) this.skyFront = s.add.image(this.cx, this.top, APOC_TEX.cieloFrente).setOrigin(0.5, 0).setDepth(D + 7.5).setAlpha(0);
      // (14-12-2026, usuario: "las nubes no están en el top") franja del color del borde de arriba de la nube de adelante (0x430d11, medido)
      // que sigue HACIA ARRIBA desde su borde: con el temblor, el leve giro de las nubes o la cámara subiendo, ya no asoma un hueco arriba
      this.skyTop = s.add.rectangle(this.cx, this.top, 10, 10, 0x430d11, 1).setOrigin(0.5, 1).setDepth(D + 7.49).setAlpha(0);
    }
    if (!this.sky || this.impacted) return;
    const ph = t / 1000;
    const fade = Phaser.Math.Clamp((t - AP.skyAt) / AP.skyMs, 0, 1) * darkIn;
    // (13-12-2026, usuario) arriba, las dos con TODO el ancho y el mismo encuadre (con margen para la deriva); la grieta de atrás late (copia ADD).
    // Profundidad: la de adelante deriva más rápido y hacia el otro lado
    const age = Math.max(0, t - AP.skyAt) / 1000;
    const x = this.cx + AP.skyDrift * age;
    const rot = Math.sin(ph * 0.22) * 0.008;
    const kx = this.skyKx;
    const ky = this.skyKy;
    for (const o of [this.sky, this.skyGlow!]) o.setPosition(x, this.skyY).setScale(kx, ky).setRotation(rot);
    this.sky.setAlpha(fade);
    this.skyGlow!.setAlpha(fade * (0.12 + 0.2 * (0.5 + 0.5 * Math.sin(ph * 5.5))));
    this.skyFront?.setPosition(this.cx + AP.skyFrontDrift * age, this.skyY).setScale(kx, ky).setRotation(-rot).setAlpha(fade);
    // la franja: su borde de abajo un poco DENTRO de la nube de adelante (opaca ahí), y 2000 px hacia arriba
    const topY = this.skyY + this.skySrc.h * ky * 0.08;
    if (this.skyFront) this.skyTop?.setPosition(this.cx, topY).setSize(this.W * 3, topY - this.top + 2000).setAlpha(fade);
    // brasas que caen de las nubes
    if (darkIn > 0.4 && t >= this.nextEmber) {
      this.nextEmber = t + 90;
      const ex = this.cx + rnd(-0.48, 0.48) * this.W;
      const ey = this.top + rnd(0.35, 0.8) * this.skyH;
      this.layer('sky').spawn(ex, ey, { tx: ex + rnd(-30, 30), ty: ey + rnd(80, 220), r: rnd(1.5, 3.2), scaleEnd: 1, life: rnd(900, 1500), color: Phaser.Utils.Array.GetRandom([0xffb04a, 0xff5a1a, 0xffd27a]), ease: 'sineIn' });
    }
  }

  /** tamaño de la imagen del cielo (px de la textura) */
  private get skySrc() {
    const tex = this.scene.textures.exists(APOC_TEX.cielo) ? this.scene.textures.get(APOC_TEX.cielo).getSourceImage() : undefined;
    return { w: tex?.width || 3072, h: tex?.height || 320 };
  }
  /** (14-12-2026, usuario) la misma escala a lo ancho y a lo alto: las nubes, ~15 % del alto de lo que se ve; y como mínimo todo el ancho con margen */
  /**
   * escala a lo ALTO: las nubes, skyScreenH del alto de lo que se ve. A lo ANCHO, como mínimo todo el ancho con margen (skyMinW);
   * la proporción final de 9,6:1 limita el estiramiento horizontal a skyMaxStretch (1,15).
   */
  private get skyKy() {
    const { w, h } = this.skySrc;
    const H = this.view.height;
    const ky = (H * APOC.skyScreenH) / (h * (APOC.skyContent - APOC.skyHide));
    return Math.max(ky, (this.W * APOC.skyMinW) / w / APOC.skyMaxStretch);
  }
  private get skyKx() {
    return Math.max((this.W * APOC.skyMinW) / this.skySrc.w, this.skyKy);
  }
  /** borde de arriba de la imagen: un poco sobre el borde de lo que se ve (pegada arriba, sin hueco) */
  private get skyY() {
    return this.top - this.skySrc.h * this.skyKy * APOC.skyHide;
  }
  /** alto de las nubes en pantalla, desde el borde de arriba de lo que se ve */
  private get skyH() {
    return this.skySrc.h * this.skyKy * (APOC.skyContent - APOC.skyHide);
  }
  private riftPos() {
    return { x: this.cx, y: this.skyY + this.skySrc.h * this.skyKy * APOC.riftY };
  }

  /** Rayo en zigzag (1 o 2 ramas) que nace dentro de las nubes y baja un poco hacia afuera. */
  private makeBolt(big = false, to?: { x: number; y: number }): Bolt {
    const skyH = this.skyH;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x0 = big ? this.riftPos().x : this.cx + side * rnd(0.05, 0.45) * this.W;
    const y0 = big ? this.riftPos().y : this.top + rnd(0.2, 0.7) * skyH;
    // hacia abajo y un poco hacia afuera (hacia su lado de la pantalla)
    const len = rnd(110, 240);
    const x1 = to ? to.x : x0 + side * len * rnd(0.2, 0.6);
    const y1 = to ? to.y : y0 + len;
    const zig = (ax: number, ay: number, bx: number, by: number, n: number, amp: number) => {
      const pts = [{ x: ax, y: ay }];
      for (let i = 1; i < n; i++) {
        const u = i / n;
        const nx = -(by - ay);
        const ny = bx - ax;
        const L = Math.hypot(nx, ny) || 1;
        const o = rnd(-1, 1) * amp;
        pts.push({ x: ax + (bx - ax) * u + (nx / L) * o, y: ay + (by - ay) * u + (ny / L) * o });
      }
      pts.push({ x: bx, y: by });
      return pts;
    };
    const main = zig(x0, y0, x1, y1, big ? 14 : 7, big ? 34 : 14);
    const paths = [main];
    const branches = big ? 3 : Math.random() < 0.5 ? 1 : 2;
    for (let b = 0; b < branches; b++) {
      const from = main[1 + Math.floor(Math.random() * (main.length - 3))];
      const bl = (big ? 0.35 : 0.45) * Math.hypot(x1 - x0, y1 - y0);
      const a = Math.atan2(y1 - y0, x1 - x0) + (Math.random() < 0.5 ? -1 : 1) * rnd(0.4, 0.9);
      paths.push(zig(from.x, from.y, from.x + Math.cos(a) * bl, from.y + Math.sin(a) * bl, 4, big ? 18 : 8));
    }
    return { paths, born: this.t, big };
  }

  private tickBolts(t: number, fallU: number) {
    const s = this.scene;
    // escalada: 1 rayo cada ~0,8 s al principio; cada vez más seguidos y varios a la vez mientras el meteorito se acerca
    if (this.sky && !this.impacted && this.dark.alpha > 0.3 && t >= this.nextBolt) {
      const g = fallU * fallU;
      this.nextBolt = t + 800 * (1 - 0.82 * g) * rnd(0.8, 1.2);
      const n = 1 + Math.floor(g * 2.6 + Math.random() * g);
      for (let i = 0; i < n; i++) this.bolts.push(this.makeBolt());
      s.tweens.add({ targets: this.redFlash, alpha: { from: 0.1 + 0.08 * g, to: 0 }, duration: 160 });
    }
    const gfx = this.boltGfx.clear();
    this.bolts = this.bolts.filter((b) => {
      const age = t - b.born;
      const life = b.big ? 320 : 150;
      if (age > life || age < 0) return false;
      // aparece, parpadea una vez y se apaga
      const blink = age < life * 0.33 ? 1 : age < life * 0.5 ? 0.15 : age < life * 0.8 ? 1 : 1 - (age - life * 0.8) / (life * 0.2);
      const w = b.big ? 2.4 : 1;
      for (const p of b.paths) {
        const main = p === b.paths[0];
        const ww = main ? w : w * 0.6;
        gfx.lineStyle(10 * ww, 0xff1208, 0.35 * blink).strokePoints(p, false); // halo rojo
        gfx.lineStyle(5.5 * ww, 0xff2a12, 0.95 * blink).strokePoints(p, false); // borde rojo
        gfx.lineStyle(2.4 * ww, 0x070000, blink).strokePoints(p, false); // centro negro
      }
      return true;
    });
  }

  // ------------------------------------------------------------------ c) la caída
  private makeRock() {
    const s = this.scene;
    const D = APOC.depth;
    if (s.textures.exists(APOC_TEX.fuego)) {
      if (!s.anims.exists(APOC_TEX.fuegoAnim)) s.anims.create({ key: APOC_TEX.fuegoAnim, frames: s.anims.generateFrameNumbers(APOC_TEX.fuego, { start: 0, end: 3 }), frameRate: 10, repeat: -1 });
      this.fire = s.add.sprite(0, 0, APOC_TEX.fuego, 0).setOrigin(0.5, APOC.fireCy).setDepth(D + 5).play(APOC_TEX.fuegoAnim);
    }
    if (s.textures.exists(APOC_TEX.roca)) {
      this.rock = s.add.image(0, 0, APOC_TEX.roca).setOrigin(0.5, APOC.rockCy).setDepth(D + 6);
      this.rockGlow = s.add.image(0, 0, APOC_TEX.roca).setOrigin(0.5, APOC.rockCy).setDepth(D + 7).setBlendMode(ADD);
    } else {
      // sin imagen (aún cargando): una roca dibujada para que la cinemática siga
      this.rockGfx = s.add.graphics().setDepth(D + 6);
      this.rockGfx.fillStyle(0xff3a0a, 0.5).fillCircle(0, 0, 560).fillStyle(0x1a0e0a, 1).fillCircle(0, 0, 495).lineStyle(26, 0xff7a1a, 1).strokeCircle(0, 0, 470);
    }
  }

  private fall(u: number, cam: Phaser.Cameras.Scene2D.Camera) {
    // (14-12-2026, usuario: "cuando al meteoro le quede poco para la explosión ya debe empezar a temblar") los últimos preShakeMs: temblor que
    // sube hasta el choque (un empujón cada 80 ms: en el partido no reinicia el que ya corre; en EN ACCIÓN cada uno es un golpe)
    // (14-12-2026, usuario: "cuando empieza a caer no vibra lo suficiente") tiembla TODA la caída y cada vez más (al final, el empujón de antes)
    const left = this.tg.impactMs - this.t;
    if (this.t >= this.nextPreShake) {
      this.nextPreShake = this.t + 80;
      const kAll = Phaser.Math.Clamp(u, 0, 1);
      // (cambio 984, usuario) en EN ACCIÓN tiembla un poco más el último medio segundo antes del choque (nearTMs)
      const kNear = left < APOC.nearTMs ? 1 - left / APOC.nearTMs : 0;
      const P = APOC.shakePx;
      this.shake(110, P.preFrom + (P.preTo - P.preFrom) * kAll + P.nearT * kNear);
    }
    if (!this.rock && !this.rockGfx) this.makeRock();
    if (!this.rumbled) {
      this.rumbled = true;
      rumble(this.scene, AP.fallMs / 1000);
      // (14-12-2026, usuario) el sonido del meteorito cayendo (fx/sfx.ts 'meteoro'): desde que empieza a bajar; se corta al impactar
      if (this.scene.cache.audio.exists('meteoro')) {
        this.fallSnd = this.scene.sound.add('meteoro', { volume: 0.95 });
        this.fallSnd.play();
      }
    }
    const tg = this.tg;
    // (13-12-2026, usuario) nace GRANDE de la grieta del cielo y baja LENTO hasta tocar la T del rival, frenando al final; crece un poco
    const g = u * u * u; // para el temblor y la estela, que crecen a medida que se acerca
    // (14-12-2026, usuario: "tarda en llegar a la T: que apenas toque explote, sin frenar al final") baja PAREJO (apenas acelera) todo el
    // camino y explota al tocar la T (antes frenaba al final: 1 − (1 − u)^1,7)
    const e = Math.pow(u, 1.12);
    const width = this.W * (AP.meteorFrom + (AP.meteorTo - AP.meteorFrom) * e);
    const k = width / (APOC.rockPx * TEX_K);
    const R = width / 2;
    // (13-12-2026, usuario) nace en la GRIETA del cielo, entre las dos capas de nubes; baja y crece, cruza el hueco de la de adelante y queda
    // delante de todo
    // (13-12-2026, usuario) viene GRANDE desde ARRIBA (fuera de la pantalla), entre las dos capas de nubes, y solo baja
    const from = { x: this.riftPos().x, y: this.top - R * 1.1 };
    // (14-12-2026, usuario: "una de las nubes no está encima del meteoro") la capa de ADELANTE queda SIEMPRE sobre el meteorito (D + 7.5 sobre
    // 5-7): sale de entre las nubes y, al bajar, ya está debajo de ellas. Antes pasaba delante de todo al 30 % de la caída (meteorFrontAt) y,
    // con el cielo en tira (bajo), lo hacía aún tapado por las nubes
    const endY = tg.land.y - R * 0.92; // el borde de abajo de la roca toca la T
    const y = from.y + (endY - from.y) * e;
    const ph = this.t / 1000;
    const jx = Math.sin(ph * 37) * 2.5 + Math.sin(ph * 23) * 2;
    const jy = Math.cos(ph * 31) * 2;
    const x = from.x + (tg.land.x - from.x) * e + jx * (0.5 + g);
    const rot = ph * 0.35;
    if (this.rock) {
      const born = 1;
      this.rock.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(born);
      this.rockGlow!.setPosition(x, y + jy).setScale(k).setRotation(rot).setAlpha(born * (0.18 + 0.22 * (0.5 + 0.5 * Math.sin(ph * 7.5))));
    } else this.rockGfx!.setPosition(x, y + jy).setScale(k).setRotation(rot);
    if (this.fire) this.fire.setPosition(x, y + jy).setScale((width * 1.05) / (APOC.fireHolePx * TEX_K));
    this.lastRockW = width;
    // sombra roja en el suelo que crece y halo sobre la víctima
    this.shadow.setSize(this.W * (0.1 + 0.85 * g), this.W * (0.03 + 0.22 * g) * tg.persp).setAlpha(0.15 + 0.55 * u);
    this.victimGlow.setAlpha(0.12 + 0.3 * u);
    // estela: chispas rojas, brasas y humo que quedan atrás
    if (this.t >= this.nextPuff) {
      this.nextPuff = this.t + 45 - 20 * u;
      this.trailBits(x, y, R, u);
    }
    // temblor que crece a medida que se acerca (al ritmo de los rayos y las chispas)
    if (this.t >= this.nextShake) {
      this.nextShake = this.t + 140;
      this.shake(160, APOC.shakePx.fallFrom + (APOC.shakePx.fallTo - APOC.shakePx.fallFrom) * g);
    }
  }

  private trailBits(x: number, y: number, R: number, u: number) {
    const n = 2 + Math.round(u * 3);
    for (let i = 0; i < n; i++) {
      const a = rnd(-Math.PI, 0); // la mitad de arriba (de donde sale la cola)
      const px = x + Math.cos(a) * R * rnd(0.6, 1);
      const py = y + Math.sin(a) * R * rnd(0.4, 0.9);
      this.layer('trail').spawn(px, py, { tx: px + rnd(-40, 40), ty: py - rnd(30, 120) * (0.5 + u), r: rnd(2, 5) * (0.6 + u), scaleEnd: 0.3, life: rnd(450, 900), color: Phaser.Utils.Array.GetRandom([0xffd27a, 0xff5a1a, 0xff2a12]), ease: 'quadOut' });
    }
    if (Math.random() < 0.55) {
      const px = x + rnd(-0.6, 0.6) * R;
      const py = y - R * rnd(0.5, 0.9);
      this.layer('puff').spawn(px, py, { tx: px, ty: py - R * rnd(0.3, 0.7), r: R * rnd(0.12, 0.22), scaleEnd: rnd(1.6, 2.4), life: rnd(700, 1200), color: Phaser.Utils.Array.GetRandom([0x2a1612, 0x3a2018, 0x4a2a1e]), alpha: 0.7, ease: 'sineOut' });
    }
  }

  // ------------------------------------------------------------------ d) el impacto
  private impact(cam: Phaser.Cameras.Scene2D.Camera) {
    this.impacted = true;
    this.stopFallSnd();
    const s = this.scene;
    const tg = this.tg;
    const D = APOC.depth;
    // un último rayo grande, de la grieta al suelo
    this.bolts.push(this.makeBolt(true, { x: tg.land.x, y: tg.land.y - 30 }));
    s.tweens.add({ targets: this.redFlash, alpha: { from: 0.3, to: 0 }, duration: 260 });
    // destello blanco a pantalla completa y temblor fuerte
    const view = cam.worldView;
    const white = s.add.rectangle(view.centerX, view.centerY, view.width * 3, view.height * 3, 0xffffff, 1).setDepth(D + 20);
    s.tweens.add({ targets: white, alpha: 0, duration: 150, delay: 40, onComplete: () => white.destroy() });
    // (14-12-2026, usuario: "que vibre bien fuerte la pantalla y se mueva todo") temblor más fuerte (0,045 -> 0,07) y, en el partido, también la
    // cámara de la interfaz (marcador y botones); tickImpactFx lo vuelve a empujar mientras dura (en EN ACCIÓN cada empujón es un golpe)
    this.shake(APOC.impactShakeMs, APOC.shakePx.impact, true); // (cambio 984) en px: más que el de antes del choque // (14-12-2026, usuario: "más todavía") 0,16 -> 0,22 // (14-12-2026, usuario: "un poco más de vibración") 0,12 -> 0,16 // (14-12-2026, usuario: "mucho más vibración") 0,07 -> 0,12 (force: corta el temblor previo)
    const uiCam = (s.cameras as Partial<Phaser.Cameras.Scene2D.CameraManager>).getCamera?.('ui');
    uiCam?.shake(APOC.impactShakeMs, (APOC.shakePx.impact * 0.4) / Math.max(1, uiCam.width)); // (cambio 984) en px (antes 0,08 del ancho)
    // (14-12-2026, usuario: "chispas rojas en la pantalla como el COMBO de FUERZA, pero más fuerte") líneas de velocidad rojas desde los bordes
    // y chispas por toda la pantalla (tickImpactFx)
    this.impactG = s.add.graphics().setDepth(D + 11);
    this.impactAt = this.t;
    s.tweens.add({ targets: [this.shadow, this.victimGlow], alpha: 0, duration: 300 });
    // el cielo se desvanece
    if (this.sky) s.tweens.add({ targets: [this.sky, this.skyGlow, this.skyFront, this.skyTop].filter(Boolean), alpha: 0, duration: 500, onComplete: () => { this.sky?.destroy(); this.skyGlow?.destroy(); this.skyFront?.destroy(); this.skyTop?.destroy(); this.sky = this.skyGlow = this.skyFront = undefined; this.skyTop = undefined; } });
    this.hooks.impact();
    const killRock = () => {
      for (const o of [this.rock, this.rockGlow, this.fire, this.rockGfx]) o?.destroy();
      this.rock = this.rockGlow = this.fire = undefined;
      this.rockGfx = undefined;
    };
    if (s.textures.exists(APOC_TEX.exp1) && s.textures.exists(APOC_TEX.exp2)) {
      ensureExplosionAnims(s);
      // el punto de impacto (abajo al centro del cuadro) justo donde cae; del ancho de lo que se ve; por encima de la víctima
      // (13-12-2026, usuario) un poco más grande que el meteorito
      const ex = s.add.sprite(tg.land.x, tg.land.y, APOC_TEX.exp1, 0).setOrigin(0.5, APOC.expOriginY).setScale(((this.lastRockW || this.W * AP.meteorTo) * AP.expK) / (768 * TEX_K)).setDepth(D + 10);
      // (14-12-2026, usuario: "la explosión baja, debe mantenerse donde impactó") al terminar se desvanece EN SU SITIO (antes bajaba y se
      // aplastaba: parecía que se hundía al volver la cámara)
      // (14-12-2026, usuario: "el doble de tiempo") 0,85 -> 1,7 s
      ex.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
        killRock();
        ex.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => s.tweens.add({ targets: ex, alpha: 0, duration: Math.max(500, this.tg.peakMs - this.t), /* (14-12-2026, usuario) se apaga justo hasta que sale el globo (peakMs) */ ease: 'Sine.easeOut', onComplete: () => ex.destroy() }));
        ex.play(APOC_TEX.expAnim + '-b');
      });
      ex.play(APOC_TEX.expAnim + '-a');
    } else {
      killRock();
      const boom = s.add.circle(tg.land.x, tg.land.y - 60, 60, 0xff6a1a, 1).setBlendMode(ADD).setDepth(D + 10);
      s.tweens.add({ targets: boom, scale: this.W / 100, alpha: 0, duration: 600, ease: 'Cubic.easeOut', onComplete: () => boom.destroy() });
    }
    s.time.delayedCall(Math.max(0, this.tg.peakMs - this.tg.impactMs), () => !this.dead && this.hooks.peak());
  }

  /**
   * (14-12-2026, usuario) tras el impacto, por APOC.impactFxMs: LÍNEAS DE VELOCIDAD rojas desde los bordes de lo que se ve (como el COMBO de
   * FUERZA, MatchScene.drawSpeedLines, pero rojas y más gruesas; parpadean al redibujarse cada ~70 ms) y CHISPAS rojas por toda la pantalla:
   * desde el impacto hacia afuera y desde los bordes hacia adentro. Van en el mundo, pegadas a lo que se ve: tiemblan con la cámara.
   */
  private tickImpactFx(t: number) {
    const g = this.impactG;
    if (!g) return;
    const e = t - this.impactAt;
    if (e >= APOC.impactFxMs) {
      g.destroy();
      this.impactG = undefined;
      return;
    }
    const v = this.view;
    const fade = e < APOC.impactFxMs * 0.55 ? 1 : 1 - (e - APOC.impactFxMs * 0.55) / (APOC.impactFxMs * 0.45);
    const k = this.W / 720; // escala de lo que se ve (la cámara alejada ve más mundo)
    // empujones del temblor (en EN ACCIÓN el temblor es un golpe por llamada; en el partido no reinicia el que ya corre)
    if (t >= this.nextImpactKick && e < APOC.impactShakeMs) {
      this.nextImpactKick = t + 90;
      this.shake(140, APOC.shakePx.kickTo + (APOC.shakePx.kickFrom - APOC.shakePx.kickTo) * (1 - e / APOC.impactShakeMs));
    }
    if (t >= this.nextImpactDraw) {
      this.nextImpactDraw = t + 70;
      g.clear().setAlpha(fade);
      const cx = v.centerX;
      const cy = v.centerY;
      const rx = v.width * 0.34;
      const ry = v.height * 0.3;
      const far = Math.hypot(v.width, v.height);
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2 + rnd(-0.05, 0.05);
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const tip = rnd(1.0, 1.55);
        const tx = cx + c * rx * tip;
        const ty = cy + sn * ry * tip;
        const w = rnd(4, 20) * k * (i % 5 === 0 ? 2 : 1);
        const bx = cx + c * far;
        const by = cy + sn * far;
        const col = i % 3 === 0 ? 0xff2a14 : i % 3 === 1 ? 0x2a0204 : 0xff7a2a;
        g.fillStyle(col, i % 3 === 1 ? 0.8 : 0.7).fillTriangle(tx, ty, bx - sn * w, by + c * w, bx + sn * w, by - c * w);
      }
    }
    // chispas: muchas, rojas y naranjas, rápidas
    if (t >= this.nextImpactSpark && fade > 0.15) {
      this.nextImpactSpark = t + 40; // (14-12-2026, rendimiento) antes 10 cada 28 ms (~350 tweens/s)
      const n = Math.round(7 * fade);
      for (let i = 0; i < n; i++) {
        const fromEdge = Math.random() < 0.45;
        let x0: number;
        let y0: number;
        let a: number;
        if (fromEdge) {
          const side = Math.floor(Math.random() * 4);
          x0 = side === 0 ? v.x : side === 1 ? v.x + v.width : v.x + Math.random() * v.width;
          y0 = side === 2 ? v.y : side === 3 ? v.y + v.height : v.y + Math.random() * v.height;
          a = Math.atan2(v.centerY - y0, v.centerX - x0) + rnd(-0.5, 0.5);
        } else {
          x0 = this.tg.land.x + rnd(-40, 40) * k;
          y0 = this.tg.land.y - rnd(0, 120) * k;
          a = rnd(-Math.PI, 0) + rnd(-0.3, 0.3); // hacia arriba y a los lados
        }
        const d = rnd(180, 520) * k;
        const len = rnd(10, 26) * k;
        const th = rnd(2, 4.5) * k;
        // rectángulo rotado: largo len y grosor th (antes el tween achicaba solo el largo a 0,3; aquí también el grosor, ya casi invisible)
        this.layer('hit').spawn(x0, y0, { tx: x0 + Math.cos(a) * d, ty: y0 + Math.sin(a) * d, r: len / 2, sx: 1, sy: th / len, rot: a, scaleEnd: 0.3, life: rnd(260, 560), color: Phaser.Utils.Array.GetRandom([0xffffff, 0xffd27a, 0xff8a2a, 0xff2a14, 0xff2a14]), ease: 'cubicOut' });
      }
    }
  }

  /**
   * (14-12-2026, usuario: "faltan rayos rojos por la pantalla") desde AP.preShakeMs antes del choque y durante APOC.impactFxMs después: cada ~90 ms
   * 2 a 4 rayos rojos en zigzag que cruzan buena parte de lo que se ve (de arriba hacia abajo o de un borde al otro), con su brillo
   */
  private tickScreenBolts(t: number) {
    // (14-12-2026, usuario: "los rayos rojos cuando empieza a caer; abajo no salen: toda la pantalla") desde que EMPIEZA a caer
    // (cambio 984, usuario) al empezar a caer, pocos rayos y casi todos en la nube (tickBolts); desde la MITAD de la caída, por toda la pantalla
    // (pocos) y el último medio segundo antes del choque (nearTMs, cuando más tiembla), los de antes
    const from = AP.fallAt + AP.fallMs / 2;
    const to = this.tg.impactMs + APOC.impactFxMs;
    if (t < from || t >= to || this.dead) {
      if (this.screenBoltG && t >= to) {
        this.screenBoltG.destroy();
        this.screenBoltG = undefined;
      }
      return;
    }
    const s = this.scene;
    const g = (this.screenBoltG ??= s.add.graphics().setDepth(APOC.depth + 10.5)); // (15-12-2026, usuario) NEGROS con borde rojo (sin ADD)
    const v = this.view;
    const k = this.W / 720;
    const after = t >= this.tg.impactMs;
    // la caída: de pocos y tenues a muchos y fuertes; tras el choque se apagan
    const fallK = Phaser.Math.Clamp((t - AP.fallAt) / Math.max(1, this.tg.impactMs - AP.fallAt), 0, 1);
    const fade = after ? Math.max(0, 1 - (t - this.tg.impactMs) / APOC.impactFxMs) : 0.45 + 0.55 * fallK;
    if (t >= this.nextScreenBolt) {
      // (14-12-2026, usuario: "cuando está por explotar le faltan rayos") la tanda fuerte empieza antes (boltNearMs, no nearTMs: ese es el del temblor) y es más tupida
      const near = after || this.tg.impactMs - t < APOC.boltNearMs;
      this.nextScreenBolt = t + (near ? rnd(60, 110) : rnd(220, 360));
      const n = near ? 3 + (Math.random() < 0.5 ? 1 : 0) : 1;
      for (let i = 0; i < n; i++) this.spawnScreenBolt(t, v, k, fade);
      this.screenFlash = Math.max(this.screenFlash, 0.1 * fade);
    }
    this.drawScreenBolts(g, t, v);
  }
  /**
   * (14-12-2026, usuario: "mejorar los rayos de la caída") cada rayo VIVE 180-320 ms (antes se borraban todos a los ~90 ms): sale de golpe,
   * parpadea y se apaga. Zigzag fractal (desplazamiento del punto medio: quiebres grandes y chicos), 2-3 ramas que se afinan (a veces con
   * sub-rama), 4 capas (halo rojo oscuro ancho, rojo, rojo vivo, núcleo casi blanco) y un destello rojo de toda la vista al caer.
   */
  private screenBolts: { pts: number[]; br: number[][]; born: number; life: number; w: number; a: number; ph: number }[] = [];
  private screenFlash = 0;
  private boltPath(x0: number, y0: number, x1: number, y1: number, depth: number, rough: number): number[] {
    let pts = [x0, y0, x1, y1];
    let off = Math.hypot(x1 - x0, y1 - y0) * rough;
    for (let d = 0; d < depth; d++) {
      const nx: number[] = [pts[0], pts[1]];
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const ax = pts[i], ay = pts[i + 1], bx = pts[i + 2], by = pts[i + 3];
        const L = Math.hypot(bx - ax, by - ay) || 1;
        const o = rnd(-1, 1) * off;
        nx.push((ax + bx) / 2 - ((by - ay) / L) * o, (ay + by) / 2 + ((bx - ax) / L) * o, bx, by);
      }
      pts = nx;
      off *= 0.52;
    }
    return pts;
  }
  private spawnScreenBolt(t: number, v: { x: number; y: number; width: number; height: number }, k: number, fade: number) {
    // por TODA la pantalla: de arriba hacia abajo (la mayoría, desde el cielo), de abajo hacia arriba o de un costado al otro
    const kind = Math.random();
    const vertical = kind < 0.6;
    const fromBottom = vertical && Math.random() < 0.3;
    const x0 = vertical ? v.x + rnd(0.05, 0.95) * v.width : Math.random() < 0.5 ? v.x : v.x + v.width;
    const y0 = vertical ? (fromBottom ? v.y + rnd(0.85, 1) * v.height : v.y + rnd(0, 0.3) * v.height) : v.y + rnd(0.05, 0.95) * v.height;
    // (cambio 984, usuario: "que no se vean tan largos") ~la mitad de largo que antes
    const x1 = vertical ? x0 + rnd(-0.14, 0.14) * v.width : x0 === v.x ? v.x + rnd(0.22, 0.5) * v.width : v.x + v.width - rnd(0.22, 0.5) * v.width;
    const y1 = vertical ? (fromBottom ? y0 - rnd(0.18, 0.35) * v.height : Math.min(v.y + v.height, y0 + rnd(0.22, 0.45) * v.height)) : y0 + rnd(-0.1, 0.1) * v.height;
    const pts = this.boltPath(x0, y0, x1, y1, 5, 0.16);
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const br: number[][] = [];
    const nb = 2 + (Math.random() < 0.5 ? 1 : 0);
    for (let b = 0; b < nb; b++) {
      const i = 2 * Math.floor(rnd(0.15, 0.7) * (pts.length / 2));
      const a = ang + (Math.random() < 0.5 ? -1 : 1) * rnd(0.35, 0.9);
      const bl = len * rnd(0.14, 0.32);
      const bx = pts[i], by = pts[i + 1];
      const bp = this.boltPath(bx, by, bx + Math.cos(a) * bl, by + Math.sin(a) * bl, 3, 0.2);
      br.push(bp);
      if (Math.random() < 0.5) {
        const j = 2 * Math.floor(rnd(0.3, 0.7) * (bp.length / 2));
        const a2 = a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.3, 0.7);
        const sl = bl * rnd(0.35, 0.6);
        br.push(this.boltPath(bp[j], bp[j + 1], bp[j] + Math.cos(a2) * sl, bp[j + 1] + Math.sin(a2) * sl, 2, 0.22));
      }
    }
    this.screenBolts.push({ pts, br, born: t, life: rnd(180, 320), w: rnd(0.75, 1.3) * k, a: fade, ph: rnd(0, 6.28) });
  }
  private drawScreenBolts(g: Phaser.GameObjects.Graphics, t: number, v: { x: number; y: number; width: number; height: number }) {
    g.clear();
    // destello rojo de toda la vista al caer un rayo (se apaga en ~150 ms)
    if (this.screenFlash > 0.005) {
      g.fillStyle(0xff1a0a, this.screenFlash).fillRect(v.x, v.y, v.width, v.height);
      this.screenFlash *= 0.8;
    }
    const line = (p: number[], w: number, col: number, al: number) => {
      g.lineStyle(w, col, al).beginPath().moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.strokePath();
    };
    const LAYERS = [[22, 0x7a0000, 0.3], [11, 0xff1208, 0.5], [7, 0xff2a12, 0.95], [3, 0x050000, 1]] as const; // halo y borde rojos, centro NEGRO (15-12-2026, usuario)
    this.screenBolts = this.screenBolts.filter((b) => t - b.born < b.life);
    for (const b of this.screenBolts) {
      const p = (t - b.born) / b.life;
      // sale de golpe, parpadea (vuelve a encenderse) y se apaga
      const flick = p < 0.12 ? 1 : 0.6 + 0.4 * Math.abs(Math.sin((t - b.born) * 0.07 + b.ph));
      const al = b.a * Math.pow(1 - p, 1.3) * flick;
      if (al < 0.02) continue;
      for (const [w, col, a] of LAYERS) line(b.pts, w * b.w, col, a * al);
      for (const bp of b.br) for (const [w, col, a] of LAYERS) if (w < 20) line(bp, w * b.w * 0.55, col, a * al * 0.85);
    }
  }
  /** El CRÁTER (desde el cuadro 2): sobre la mitad de la víctima, debajo de ella y de la explosión, con lava que late, humo y brasas. */
  private crater() {
    this.craterOn = true;
    const s = this.scene;
    const h = this.tg.half;
    const D = APOC.depth;
    const cx = h.cx;
    const cy = (h.top + h.bottom) / 2;
    const w = h.bottomW * 1.12;
    const hh = (h.bottom - h.top) * 1.2;
    if (s.textures.exists(APOC_TEX.crater)) {
      // (13-12-2026, usuario) del porte de la MEDIA CANCHA de la víctima: las líneas del dibujo (ya en perspectiva, más angosto arriba) sobre
      // las de la cancha: la de arriba en su fondo (o la red) y la de abajo en la red (o su fondo)
      const sx = h.bottomW / (APOC.craterBotW * TEX_K);
      const sy = (h.bottom - h.top) / ((APOC.craterBotY - APOC.craterTopY) * TEX_K);
      const ox = APOC.craterCx / 1536;
      const oy = APOC.craterTopY / 1024;
      const base = s.add.image(cx, h.top, APOC_TEX.crater).setOrigin(ox, oy).setScale(sx, sy).setDepth(D + 1.5).setAlpha(0);
      const glow = s.add.image(cx, h.top, APOC_TEX.crater).setOrigin(ox, oy).setScale(sx, sy).setDepth(D + 1.6).setBlendMode(ADD).setAlpha(0);
      s.tweens.add({ targets: base, alpha: 1, duration: 120 });
      s.tweens.add({ targets: glow, alpha: { from: 0.12, to: 0.5 }, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.craterObjs.push(base, glow);
    } else {
      const g = s.add.graphics().setDepth(D + 1.5);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        g.lineStyle(5, 0xff5a1a, 1).lineBetween(cx, cy, cx + Math.cos(a) * w * 0.45, cy + Math.sin(a) * hh * 0.4);
      }
      this.craterGfx = g;
    }
    // humo y brasas por código sobre la mitad destruida, mientras siga el cráter
    this.craterEv = s.time.addEvent({
      delay: 120, // (14-12-2026, rendimiento) antes 80
      loop: true,
      callback: () => {
        if (!s.sys.isActive() || this.dead) return;
        const depth = this.craterLow ? 0.7 : D + 1.7;
        const px = cx + rnd(-0.45, 0.45) * w;
        const py = h.top + rnd(0.1, 0.95) * (h.bottom - h.top);
        const cp = this.layer('cPuff');
        const ce = this.layer('cEmb');
        cp.setDepth(depth);
        ce.setDepth(depth + 0.1);
        cp.spawn(px, py, { tx: px, ty: py - rnd(40, 110), r: rnd(14, 30), scaleEnd: rnd(1.8, 2.8), life: rnd(900, 1400), color: Phaser.Utils.Array.GetRandom([0x3a2a26, 0x4a3430, 0x2a1c18]), alpha: 0.5, ease: 'sineOut' });
        ce.spawn(px, py, { tx: px + rnd(-30, 30), ty: py - rnd(60, 160), r: rnd(2, 4), scaleEnd: 1, life: rnd(600, 1000), color: Phaser.Utils.Array.GetRandom([0xffd27a, 0xff8a2a]), ease: 'quadOut' });
      },
    });
  }

  /**
   * Después del ÚLTIMO GOLPE: fuera lo que quede de la cinemática (negro, cielo, rayos) y el cráter se desvanece en ~2 s mientras el
   * partido sigue.
   */
  releaseCrater() {
    if (this.released || this.dead) return;
    this.released = true;
    this.stopFallSnd();
    this.burn?.destroy();
    this.burn = undefined;
    const s = this.scene;
    for (const o of [this.dark, this.redFlash, this.shadow, this.victimGlow, this.upBall, this.upGlow, this.boltGfx, this.impactG, this.screenBoltG, this.column, this.columnCore, this.columnHalo, this.sky, this.skyGlow, this.skyFront, this.skyTop, this.backdrop, this.rock, this.rockGlow, this.fire, this.rockGfx]) if (o?.active) o.destroy();
    this.bolts = [];
    const crater = [...this.craterObjs, ...(this.craterGfx ? [this.craterGfx] : [])];
    for (const im of crater) {
      im.setDepth(0.6);
      s.tweens.killTweensOf(im);
      // (14-12-2026, usuario) se apaga SUAVE (entra y sale despacio); el brillo de la lava, desde su alfa de ese momento
      s.tweens.add({ targets: im, alpha: 0, duration: APOC.craterFadeMs, ease: 'Sine.easeInOut', onComplete: () => im.destroy() });
    }
    s.time.delayedCall(APOC.craterFadeMs * 0.55, () => {
      this.craterEv?.remove(false); // el humo deja de salir antes (el que ya salió se apaga solo)
      this.sparks.cPuff?.retire();
      this.sparks.cEmb?.retire();
    });
    for (const k of ['col', 'sky', 'trail', 'puff', 'hit'] as const) this.sparks[k]?.retire();
    this.craterObjs = [];
    this.craterGfx = undefined;
    this.dead = true;
  }

  /** Corta todo (cambio de escena, punto anulado, cinemática cancelada). */
  destroy() {
    this.dead = true;
    this.stopFallSnd();
    this.thunderSnd?.stop();
    this.thunderSnd?.destroy();
    this.thunderSnd = undefined;
    this.burn?.destroy();
    this.burn = undefined;
    this.craterEv?.remove(false);
    for (const L of Object.values(this.sparks)) L?.retire(); // las chispas en el aire terminan solas
    this.sparks = {};
    for (const o of [this.dark, this.redFlash, this.shadow, this.victimGlow, this.upBall, this.upGlow, this.boltGfx, this.impactG, this.screenBoltG, this.column, this.columnCore, this.columnHalo, this.sky, this.skyGlow, this.skyFront, this.skyTop, this.backdrop, this.rock, this.rockGlow, this.fire, this.rockGfx, this.craterGfx, ...this.craterObjs]) if (o?.active) o.destroy();
    this.craterObjs = [];
    this.bolts = [];
  }
}
