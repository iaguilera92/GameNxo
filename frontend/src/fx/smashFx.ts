import type { CineProfile } from './SmashCinematic';
import { SMASH_CINE } from './SmashCinematic';
import type { SmashPower } from '../domain/smashPowers';
import { itemRarity } from '../domain/shopCatalog';
import { INFERNO_LOOK } from './InfernoFx';

/**
 * Aspecto del SMASH (el ESPECIAL) según su poder (domain/smashPowers.ts). El fuego conserva los valores de siempre:
 * las constantes que antes estaban fijas en Ball / SmokeTrail / HyperAura / ImpactFx / MatchScene viven aquí por poder.
 *
 *   ball    pelota prendida: color del núcleo, de la estela y de las llamas; `rise` > 0 sube (fuego), < 0 cae (escarcha);
 *           `shards` = cristales en vez de círculos
 *   smoke   humo / bruma que deja en el aire: colores y opacidad del normal y del potenciado ("strong") y de sus chispas
 *   aura    aura que rodea al jugador al armarlo: cuerpo, destellos y núcleo
 *   blast   explosión al alcanzar al rival
 *   ring    anillo del botón SMASH armado
 */
export interface SmashLook {
  ball: { core: number; trail: number; flames: number[]; rise: number; shards: boolean };
  smoke: { normal: { colors: number[]; alpha: number }; strong: { colors: number[]; alpha: number }; sparks: number[]; additive: boolean };
  aura: { col: number; hot: number; core: number };
  blast: { flash: number; core: number; ring: number; lines: [number, number]; sparks: number[]; shards?: number[] };
  ring: number;
  /** aspecto de la cinemática (los poderes que no existen en la ULTI; si no, se usa INFERNO_LOOK[el].cine) */
  cine?: Pick<CineProfile, 'colors' | 'aura' | 'rayStyle' | 'flashTint' | 'dragon' | 'krakenWater'>;
}

/** (18-11-2026) cinemática con el DRAGÓN gigante (SmashCinematic.drawDragon, por código): apagada hasta reemplazarla por imágenes */
const DRAGON_CINE_ON = false;

export const SMASH_LOOK: Record<SmashPower, SmashLook> = {
  // (24-11-2026, usuario) DEFAULT (rareza Default, el inicial de todos): pelota con brillo blanco suave, casi sin humo ni partículas grandes.
  // Aturde igual que los otros (el golpe es el mismo).
  default: {
    ball: { core: 0xffffff, trail: 0xdfe8ff, flames: [0xffffff, 0xeef4ff, 0xcfdcf5, 0xaebfe0], rise: 0.1, shards: false },
    smoke: {
      normal: { colors: [0xeef4ff, 0xd6e2f8, 0xbfcdea], alpha: 0.12 },
      strong: { colors: [0xf6f9ff, 0xe0e9fa, 0xc8d6ef, 0xaebfe0], alpha: 0.16 },
      sparks: [0xffffff, 0xeef4ff, 0xcfdcf5],
      additive: false,
    },
    aura: { col: 0x8fa6d6, hot: 0xdfe8ff, core: 0xffffff },
    blast: { flash: 0xffffff, core: 0xeef4ff, ring: 0xcfdcf5, lines: [0xffffff, 0xaebfe0], sparks: [0xffffff, 0xeef4ff, 0xcfdcf5] },
    ring: 0xdfe8ff,
    cine: {
      colors: { core: 0xffffff, gold: 0xdfe8ff, hot: 0x8fa6d6, cyan: 0xeef4ff },
      aura: [
        [1.2, 0x8fa6d6, 0.16],
        [1.0, 0xcfdcf5, 0.18],
        [0.84, 0xffffff, 0.18],
      ],
      flashTint: 0xffffff,
    },
  },
  fire: {
    ball: { core: 0xff8a1e, trail: 0xff7a1e, flames: [0xfff36b, 0xffb020, 0xff6a1e, 0xff3b1e], rise: 1, shards: false },
    smoke: {
      normal: { colors: [0x3c3742, 0x55505c, 0x6d6874], alpha: 0.75 },
      strong: { colors: [0x1d1922, 0x2b2730, 0x3c3742, 0x4a4450], alpha: 0.82 },
      sparks: [0xffd23f, 0xffb020, 0xfff1b8],
      additive: false,
    },
    aura: { col: 0xb44bff, hot: 0xff6ae6, core: 0xffffff },
    // (12-11-2026) impacto de FUEGO: naranja y amarillo (antes blanco y dorado) + las llamas de infernoBlast en ImpactFx
    blast: { flash: 0xfff6c8, core: 0xffb44a, ring: 0xff7a1a, lines: [0xffd23f, 0xff7a1a], sparks: [0xfff1b8, 0xffb020, 0xff5a12] },
    ring: 0xff9a2e,
  },
  ice: {
    ball: { core: 0xcff1ff, trail: 0x6fc4ff, flames: [0xffffff, 0xbff0ff, 0x6fc4ff, 0x2f8cff], rise: -0.35, shards: true },
    // bruma de escarcha: clara y azulada (la del fuego es humo oscuro); chispas de hielo en el potenciado
    smoke: {
      normal: { colors: [0xd8f4ff, 0xa6dcff, 0x7cc4ff], alpha: 0.6 },
      strong: { colors: [0xeafcff, 0xbff0ff, 0x8fdcff, 0x4aa8ff], alpha: 0.7 },
      sparks: [0xffffff, 0xbff0ff, 0x8fdcff],
      additive: false,
    },
    aura: { col: 0x2f8cff, hot: 0x8fdcff, core: 0xeafcff },
    blast: {
      flash: 0xeafcff,
      core: 0xbff0ff,
      ring: 0x8fdcff,
      lines: [0xffffff, 0x8fdcff],
      sparks: [0xffffff, 0xbff0ff, 0x4aa8ff],
      shards: [0xffffff, 0xd8f6ff, 0x8fdcff, 0x4aa8ff],
    },
    ring: 0x6fc4ff,
  },
  wind: {
    // torbellino: ráfagas verdes claras que flotan un poco (no suben como el fuego ni caen como la escarcha)
    ball: { core: 0xd8ffe6, trail: 0x5fd68a, flames: [0xffffff, 0xc8ffd8, 0x7ff0a8, 0x2fbf6a], rise: 0.35, shards: false },
    smoke: {
      // (14-11-2026) poco humo: el viento se reconoce por su torbellino y ráfagas (fx/smashElementFx.ts)
      normal: { colors: [0xe0ffe9, 0xb4f5c8, 0x86e3a6], alpha: 0.18 },
      strong: { colors: [0xf0fff4, 0xc8ffd8, 0x8ff0b0, 0x3fd68a], alpha: 0.24 },
      sparks: [0xffffff, 0xb8ff9a, 0x5fd16f],
      additive: false,
    },
    aura: { col: 0x1f9f5a, hot: 0x8ff0b0, core: 0xf0fff0 },
    blast: { flash: 0xf0fff0, core: 0xd0ffe0, ring: 0x8ff0b0, lines: [0xffffff, 0x5fd68a], sparks: [0xffffff, 0xb8ff9a, 0x3fd68a] },
    ring: 0x5fd68a,
  },
  lightning: {
    // electricidad: chispas en estrella (shards) amarillas y azules que saltan sin subir; bruma azul pálida
    ball: { core: 0xfffbe0, trail: 0xffe14a, flames: [0xffffff, 0xfff36b, 0x7fc8ff, 0x2f6bff], rise: 0, shards: true },
    smoke: {
      // (14-11-2026) casi sin bruma: el rayo se reconoce por sus descargas (fx/smashElementFx.ts)
      normal: { colors: [0xdfe9ff, 0xaec8ff, 0x7fa6ff], alpha: 0.15 },
      strong: { colors: [0xf4f8ff, 0xc8dcff, 0x8fb4ff, 0x3a7bff], alpha: 0.2 },
      sparks: [0xffffff, 0xfff36b, 0x5aa8ff],
      additive: false,
    },
    aura: { col: 0x2f6bff, hot: 0xfff36b, core: 0xfffbe0 },
    blast: {
      flash: 0xfffbe0,
      core: 0xfff8c2,
      ring: 0xfff36b,
      lines: [0xffffff, 0x7fc8ff],
      sparks: [0xffffff, 0xfff36b, 0x5aa8ff],
      shards: [0xffffff, 0xfff36b, 0x9fd0ff, 0x3a7bff],
    },
    ring: 0xffe14a,
  },
  // (14-11-2026) SOMBRA: esfera oscura con llamas moradas que suben y humo negro denso
  shadow: {
    ball: { core: 0x2a0a4a, trail: 0x7a2fd6, flames: [0x1a0630, 0x4a1a8a, 0x9b4dff, 0xd0a8ff], rise: 0.7, shards: false },
    smoke: {
      normal: { colors: [0x120818, 0x1e0f2a, 0x2c1640], alpha: 0.82 },
      strong: { colors: [0x08040c, 0x140a1e, 0x22123a, 0x3a1a5e], alpha: 0.88 },
      sparks: [0xd0a8ff, 0x9b4dff, 0xffffff],
      additive: false,
    },
    aura: { col: 0x4a1a8a, hot: 0x9b4dff, core: 0xe8d8ff },
    blast: { flash: 0xe8d8ff, core: 0x9b4dff, ring: 0x7a2fd6, lines: [0xd0a8ff, 0x4a1a8a], sparks: [0xffffff, 0xd0a8ff, 0x9b4dff] },
    ring: 0x9b4dff,
    cine: {
      colors: { core: 0xe8d8ff, gold: 0x9b4dff, hot: 0x2a0a4a, cyan: 0x7a2fd6 },
      aura: [
        [1.3, 0x1a0630, 0.3],
        [1.08, 0x4a1a8a, 0.28],
        [0.86, 0x9b4dff, 0.22],
      ],
      flashTint: 0xd0a8ff,
    },
  },
  // (12-11-2026) LUZ (antes ESTRELLA): esfera de luz blanca con halo dorado; deja motas de luz y casi no echa humo
  light: {
    ball: { core: 0xffffff, trail: 0xfff0b0, flames: [0xffffff, 0xfffbe0, 0xfff1a0, 0xcfe9ff], rise: 0.1, shards: false },
    smoke: {
      normal: { colors: [0xfff6d8, 0xffe6a0, 0xffd27a], alpha: 0.15 },
      strong: { colors: [0xfffbe8, 0xfff0b8, 0xffdc8a, 0xffc0e0], alpha: 0.2 },
      sparks: [0xffffff, 0xfff1a0, 0xffd23f],
      additive: false,
    },
    aura: { col: 0xffb020, hot: 0xfff1a0, core: 0xffffff },
    blast: { flash: 0xffffff, core: 0xfff6c8, ring: 0xffd23f, lines: [0xffffff, 0xffd23f], sparks: [0xffffff, 0xfff1a0, 0xffd23f], shards: [0xffffff, 0xfff1a0, 0xffd23f, 0xff9ad8] },
    ring: 0xffc83a,
    cine: {
      colors: { core: 0xffffff, gold: 0xffd23f, hot: 0xffb020, cyan: 0xfff1a0 },
      aura: [
        [1.3, 0xffb020, 0.22],
        [1.08, 0xffd23f, 0.24],
        [0.86, 0xfff6c8, 0.24],
      ],
      flashTint: 0xfffbe0,
    },
  },
  // (17-11-2026) COMETA (ÉPICA): meteorito con cola de fuego azul y estrellas (la forma la dibuja fx/smashElementFx.ts drawMeteor)
  comet: {
    ball: { core: 0xeaf4ff, trail: 0x4f8dff, flames: [0xffffff, 0x9cc4ff, 0x4f8dff, 0x1f3fd6], rise: 0.25, shards: false },
    smoke: {
      // estela de polvo estelar azul oscuro, más densa que la del rayo (se ve la cola)
      normal: { colors: [0x1a2a66, 0x2f4fb0, 0x5f86e8], alpha: 0.45 },
      strong: { colors: [0x101a4a, 0x22388f, 0x3f66d6, 0x8fb4ff], alpha: 0.55 },
      sparks: [0xffffff, 0xcfe2ff, 0x6fa4ff],
      additive: false,
    },
    aura: { col: 0x1f3fd6, hot: 0x6fa4ff, core: 0xeaf4ff },
    blast: { flash: 0xeaf4ff, core: 0x9cc4ff, ring: 0x4f8dff, lines: [0xffffff, 0x4f8dff], sparks: [0xffffff, 0xcfe2ff, 0x4f8dff] },
    ring: 0x4f8dff,
    cine: {
      colors: { core: 0xffffff, gold: 0x6fa4ff, hot: 0x1f3fd6, cyan: 0xcfe2ff },
      aura: [
        [1.3, 0x101a4a, 0.3],
        [1.08, 0x2f4fb0, 0.28],
        [0.86, 0x9cc4ff, 0.24],
      ],
      flashTint: 0xcfe2ff,
    },
  },
  girasol: {
    ball: { core: 0x9b5d20, trail: 0xffd23f, flames: [0xffef88, 0xffd23f, 0xf5a924, 0x79b947], rise: -0.2, shards: false },
    smoke: {
      normal: { colors: [0xffe58a, 0xf5c84c, 0x9fcb61], alpha: 0.15 },
      strong: { colors: [0xfff0a0, 0xffd34f, 0xb5d774], alpha: 0.22 },
      sparks: [0xfff3b8, 0xffd638, 0x9fcb61],
      additive: false,
    },
    aura: { col: 0xb58024, hot: 0xffd23f, core: 0xfff3b8 },
    blast: { flash: 0xfff4c2, core: 0xffd247, ring: 0xe9a827, lines: [0xffe270, 0x9fcb61], sparks: [0xfff3b8, 0xffd638, 0xa6d46d] },
    ring: 0xffcf40,
    cine: {
      colors: { core: 0xfff5d5, gold: 0xffd23f, hot: 0xd99b27, cyan: 0xb3d868 },
      aura: [[1.16, 0x9f7220, 0.20], [1.0, 0xffd23f, 0.20], [0.82, 0xfff3b8, 0.18]],
      flashTint: 0xffedb0,
    },
  },
  prism: {
    ball: { core: 0xf9edff, trail: 0xac6cff, flames: [0xe9bdff, 0x75dbff, 0xffd283, 0xac6cff], rise: 0, shards: true },
    smoke: {
      normal: { colors: [0x5643af, 0x63cadb], alpha: 0.2 },
      strong: { colors: [0x6a4cbe, 0xaf63db, 0x70c8f4], alpha: 0.32 },
      sparks: [0xeabaff, 0x8cf1ff, 0xffdc96],
      additive: true,
    },
    aura: { col: 0x6925ac, hot: 0x75dbff, core: 0xf9edff },
    blast: { flash: 0xf9edff, core: 0x9cdfff, ring: 0xac6cff, lines: [0xac6cff, 0x75dbff], sparks: [0xeabaff, 0x8cf1ff, 0xffdc96] },
    ring: 0xac6cff,
    cine: {
      colors: { core: 0xf9edff, gold: 0xffdc96, hot: 0xac6cff, cyan: 0x75dbff },
      aura: [[1.25, 0x6925ac, 0.32], [1.05, 0xac6cff, 0.26], [0.86, 0x75dbff, 0.22]],
      flashTint: 0xf0deff,
    },
  },
  paint: {
    ball: { core: 0xffe76c, trail: 0xff3e9b, flames: [0xffe76c, 0xff488d, 0xed0b79, 0xb81563], rise: -0.2, shards: false },
    smoke: {
      normal: { colors: [0x781547, 0xe83491], alpha: 0.18 },
      strong: { colors: [0x781547, 0xe83491, 0xffcf41], alpha: 0.28 },
      sparks: [0xff60aa, 0xffdc52],
      additive: false,
    },
    aura: { col: 0x8a1851, hot: 0xff3e9b, core: 0xffe76c },
    blast: { flash: 0xfff1bd, core: 0xffcf41, ring: 0xff3e9b, lines: [0xff3e9b, 0xffcf41], sparks: [0xff8cc2, 0xffe76c] },
    ring: 0xff3e9b,
    cine: {
      colors: { core: 0xfff1bd, gold: 0xffcf41, hot: 0xe83491, cyan: 0xff75ba },
      aura: [[1.25, 0x8a1851, 0.32], [1.05, 0xff3e9b, 0.28], [0.86, 0xffcf41, 0.24]],
      flashTint: 0xffc6e5,
    },
  },
  // (10-12-2026, usuario) PIXEL (ÉPICA): paleta retro de 8 bits (magenta, amarillo, cian y morado); la pelota y su estela de cuadraditos son la hoja
  // fx/smashElementFx.ts PIXEL_BALL. Sin humo realista: casi transparente y en colores de la paleta
  pixel: {
    ball: { core: 0xffe14a, trail: 0xff3bd0, flames: [0xffe14a, 0xff8a1f, 0xff3b3b, 0xff3bd0], rise: 0, shards: true },
    smoke: {
      normal: { colors: [0x2a0f4a, 0x4a1f7a, 0xff3bd0], alpha: 0.18 },
      strong: { colors: [0x2a0f4a, 0x4a1f7a, 0xff3bd0, 0x3be8ff], alpha: 0.24 },
      sparks: [0xffe14a, 0xff3bd0, 0x3be8ff],
      additive: true,
    },
    aura: { col: 0x4a1f7a, hot: 0xff3bd0, core: 0xffe14a },
    blast: { flash: 0xffffff, core: 0xffe14a, ring: 0xff3bd0, lines: [0x3be8ff, 0xffe14a], sparks: [0xffe14a, 0xff3bd0, 0x3be8ff, 0xff3b3b] },
    ring: 0xff3bd0,
    cine: {
      colors: { core: 0xffffff, gold: 0xffe14a, hot: 0xff3bd0, cyan: 0x3be8ff },
      aura: [[1.3, 0x2a0f4a, 0.34], [1.08, 0xff3bd0, 0.3], [0.86, 0x3be8ff, 0.26]],
      flashTint: 0xffc8f0,
    },
  },
  // (09-12-2026, usuario) LAVA (LEGENDARIA): magma naranja y rojo con humo oscuro (la pelota: fx/smashElementFx.ts LAVA_BALL)
  lava: {
    ball: { core: 0xfff06a, trail: 0xff5a1a, flames: [0xfff06a, 0xffb03a, 0xff5a1a, 0xa8160e], rise: -0.1, shards: false },
    smoke: {
      normal: { colors: [0x2a0c06, 0x4a1a0c, 0x6a2a12], alpha: 0.45 },
      strong: { colors: [0x1a0804, 0x3a120a, 0x5a2010, 0x9a3412], alpha: 0.55 },
      sparks: [0xfff06a, 0xff7a1e, 0xffd23f],
      additive: false,
    },
    aura: { col: 0x8a160e, hot: 0xff5a1a, core: 0xfff06a },
    blast: { flash: 0xfff1c8, core: 0xffb03a, ring: 0xff5a1a, lines: [0xff7a1e, 0xfff06a], sparks: [0xfff06a, 0xff7a1e, 0xd9261c] },
    ring: 0xff5a1a,
    cine: {
      colors: { core: 0xfff1c8, gold: 0xffb03a, hot: 0xd9261c, cyan: 0xff7a1e },
      aura: [[1.3, 0x5a0a06, 0.34], [1.08, 0xd9261c, 0.3], [0.86, 0xffb03a, 0.26]],
      flashTint: 0xffd0a0,
    },
  },
  // (18-11-2026) DRAGÓN (LEGENDARIA): fuego rojo y dorado; la pelota es la cabeza de un dragón (fx/smashElementFx.ts drawDragon) y en la
  // cinemática un dragón gigante se alza detrás del que golpea (SmashCinematic, `dragon`)
  dragon: {
    ball: { core: 0xffe08a, trail: 0xff3b1e, flames: [0xfff36b, 0xffb020, 0xff3b1e, 0xa80e12], rise: 0.6, shards: false },
    smoke: {
      normal: { colors: [0x2a0a08, 0x4a140e, 0x6a2216], alpha: 0.55 },
      strong: { colors: [0x1a0604, 0x380e0a, 0x5a1a12, 0x8a2a14], alpha: 0.65 },
      sparks: [0xffd23f, 0xff7a1a, 0xfff1b8],
      additive: false,
    },
    aura: { col: 0xa80e12, hot: 0xff5a1e, core: 0xffe08a },
    blast: { flash: 0xfff1c8, core: 0xffb020, ring: 0xff3b1e, lines: [0xffd23f, 0xff3b1e], sparks: [0xfff1b8, 0xffb020, 0xff3b1e] },
    ring: 0xff3b1e,
    cine: {
      colors: { core: 0xfff1c8, gold: 0xffb020, hot: 0xd6201e, cyan: 0xff7a1a },
      aura: [
        [1.35, 0x5a0606, 0.32],
        [1.1, 0xd6201e, 0.3],
        [0.88, 0xffb020, 0.26],
      ],
      flashTint: 0xffd8a0,
      // (18-11-2026, usuario: "el dragón no me gustó") el dragón dibujado con código queda APAGADO hasta tener su animación en imágenes
      dragon: DRAGON_CINE_ON,
    },
  },
  kraken: {
    ball: { core: 0xd4ffff, trail: 0x16cbea, flames: [0xeaffff, 0x7ff2ff, 0x17bfeb, 0x07649b], rise: -0.4, shards: false },
    smoke: {
      normal: { colors: [0x0d6393, 0x23a6ce, 0xa5f7ff], alpha: 0.33 },
      strong: { colors: [0x114b86, 0x2498cf, 0x47d8f5, 0xd1ffff], alpha: 0.46 },
      sparks: [0x47d8f5, 0xd1ffff, 0xffffff],
      additive: true,
    },
    aura: { col: 0x075381, hot: 0x16cbea, core: 0xc4ffff },
    blast: { flash: 0xd4ffff, core: 0x7ff2ff, ring: 0x16cbea, lines: [0x16cbea, 0xeaffff], sparks: [0x1687bc, 0x66e5fa, 0xffffff] },
    ring: 0x16cbea,
    cine: {
      colors: { core: 0xd4ffff, gold: 0x7ff2ff, hot: 0x1178ad, cyan: 0x16cbea },
      aura: [[1.3, 0x075381, 0.35], [1.05, 0x16cbea, 0.26], [0.85, 0xc4ffff, 0.22]],
      flashTint: 0xb8fbff,
      krakenWater: true,
    },
  },
};

/**
 * (18-11-2026) Tiempos de la cinemática del ESPECIAL LEGENDARIO DRAGÓN: más larga (1,6 s) y más oscura que la de siempre (1 s), para que se vea
 * al dragón alzarse y rugir. Mismo motor (SmashCinematic); los dos teléfonos usan este mismo perfil.
 */
const DRAGON_TIMES: Partial<CineProfile> = {
  durationMs: 1900,
  hitAtMs: 1600,
  activateMs: 260,
  focusMs: 800,
  peakMs: 1300,
  raysUntilMs: 1400,
  releaseFromMs: 1450,
  flashAtMs: 1450,
  flashMs: 220,
  darken: 0.62,
  glow: 1.3,
};

/** (24-11-2026) ESPECIAL DEFAULT: la misma cinemática (mismos tiempos: los dos teléfonos la esperan igual) pero más tenue: menos oscuro y menos rayos */
const DEFAULT_LOOK: Partial<CineProfile> = { darken: 0.22, glow: 0.7, particles: 0 };

const CINES: Partial<Record<SmashPower, CineProfile>> = {};
/** Perfil de la cinemática del SMASH para un poder: el del fuego de siempre, o los tiempos de siempre con el aspecto del poder. */
export function smashCine(el: SmashPower): CineProfile {
  let p = CINES[el];
  if (!p) {
    // los poderes que no existen en la ULTI (sombra, luz, cometa) traen su propio cine en SMASH_LOOK
    const own = el === 'fire' ? undefined : (SMASH_LOOK[el].cine ?? INFERNO_LOOK[el as keyof typeof INFERNO_LOOK]?.cine);
    // (17-11-2026, usuario) las PARTÍCULAS que caen hacia el punto de concentración solo en lo ÉPICO y LEGENDARIO; el resto (fuego gratis y los de
    // rareza especial) conserva solo las tiras de energía (rayos)
    const r = itemRarity(`smash:${el}`);
    const particles = r === 'epica' || r === 'legendaria' ? SMASH_CINE.particles : 0;
    p = { ...SMASH_CINE, ...own, particles, ...(el === 'dragon' && DRAGON_CINE_ON ? DRAGON_TIMES : {}), ...(el === 'default' ? DEFAULT_LOOK : {}) };
    CINES[el] = p;
  }
  return p;
}
