/**
 * PASIVAS DE PERSONAJE y MAESTRÍAS (datos puros, sin Phaser). Definición completa y decisiones: docs/MAESTRIAS.md.
 *
 * Cada personaje tiene una pasiva que llega a +10 %. Se sube con puntos de MAESTRÍA: 1 por partido ganado con ese personaje, y solo
 * fuera del tutorial. Cada nivel de maestría vale +1 % (nivel 10 = +10 %). Se empieza en el NIVEL 0 (0 %) y la
 * primera victoria ya sube al nivel 1.
 *
 * Los ids (`agility`, `precision`, los de personaje) no se cambian nunca. Se guardan los PUNTOS (`PlayerState.mastery[skin]`), no el nivel:
 * así cambiar la curva de abajo no rompe lo guardado.
 */
import { COLOR_SKINS, charColorItem } from './charColors';

export type PassiveId = 'agility' | 'precision' | 'strength' | 'spin' | 'resistance';

export interface PassiveDef {
  /** id de personaje (skin del catálogo) */
  skin: string;
  id: PassiveId;
  /** nombre visible */
  name: string;
  /** frase breve (barra de PERSONALIZAR, Pase de Batalla) */
  short: string;
  /** explicación más larga (diálogo de información) */
  detail: string;
  /** color de la interfaz y su versión CSS */
  color: number;
  css: string;
}

/**
 * (25-11-2026, usuario) Las 5 pasivas (varios personajes pueden compartir una). `skin` y el nombre del personaje se ponen al asignarla.
 */
const KINDS: Record<PassiveId, Omit<PassiveDef, 'skin' | 'detail'> & { what: string }> = {
  agility: { id: 'agility', name: 'AGILIDAD', short: 'Corres más rápido y llegas más lejos a la pelota.', what: 'Aumenta tu velocidad de movimiento y el alcance de tu raqueta.', color: 0x3b7bff, css: '#9dbcff' } /* (02-12-2026, usuario) azul */,
  precision: { id: 'precision', name: 'PRECISIÓN', short: 'Tus golpes y tu saque se desvían menos.', what: 'Reduce el desvío de tus golpes (a los lados y en profundidad) y de tu saque.', color: 0xa66bff, css: '#cdb0ff' } /* (02-12-2026, usuario) morado (antes rosa) */,
  strength: { id: 'strength', name: 'FUERZA', short: 'Tus golpes salen más fuertes y rápidos.', what: 'Aumenta la velocidad de tus golpes (no los globos ni las dejadas).', color: 0xff4d5e, css: '#ff9aa3' } /* (02-12-2026, usuario) rojo (antes naranja) */,
  spin: { id: 'spin', name: 'EFECTO', short: 'Tu saque y tu golpe tienen más efecto.', what: 'Aumenta la curva de tu saque con efecto y de tus golpes.', color: 0x5be37a, css: '#9ff0b4' },
  resistance: { id: 'resistance', name: 'RESISTENCIA', short: 'Tu DEFENSIVO se recarga antes y te aturden menos tiempo.', what: 'Tu DEFENSIVO se recarga antes y los aturdimientos te duran menos.', color: 0xff8a4a, css: '#ffb98f' } /* (02-12-2026, usuario) naranja (antes amarillo) */,
};

const def = (skin: string, name: string, id: PassiveId): PassiveDef => {
  const { what, ...k } = KINDS[id];
  return { ...k, skin, detail: `${what} Cada nivel de maestría suma un 1 % (hasta un 10 % en el nivel 10) y se aplica en todos tus partidos con ${name}.` };
};

/** Una pasiva por personaje (25-11-2026, usuario: Jun = Resistencia, Zac y Net = Fuerza, Rin = Agilidad, Isa = Efecto, Flo = Resistencia). */
export const PASSIVES: Record<string, PassiveDef> = {
  nxo: def('nxo', 'Nxo', 'agility'),
  mai: def('mai', 'Mai', 'precision'),
  gus: def('gus', 'Gus', 'precision'),
  jun: def('jun', 'Jun', 'resistance'),
  mat: def('mat', 'Mat', 'spin'),
  zac: def('zac', 'Zac', 'strength'),
  net: def('net', 'Net', 'strength'),
  rin: def('rin', 'Rin', 'agility'),
  isa: def('isa', 'Isa', 'spin'),
  flo: def('flo', 'Flo', 'resistance'),
};

/** Pasiva de un personaje (undefined si aún no tiene). */
export const passiveOf = (skin: string): PassiveDef | undefined => PASSIVES[skin];

export const MASTERY = {
  /** nivel de CUENTA desde el que se suman puntos. (27-11-2026, usuario) desde el principio: la pasiva sube con el personaje, no con la cuenta */
  unlockLevel: 1,
  /** nivel máximo de maestría */
  maxLevel: 10,
  /** lo que vale cada nivel (0,01 = 1 %) */
  pctPerLevel: 0.01,
  /** puntos para subir DESDE el nivel anterior: al 1 → 1, al 2 → 2, al 3 → 4, … al 10 → 40 (1 punto por partido ganado) */
  steps: [1, 2, 4, 8, 12, 16, 20, 25, 30, 40],
} as const;

/** Puntos acumulados necesarios para llegar al nivel 1, 2, … 10 (1, 3, 7, 15, 27, 43, 63, 88, 118, 158). */
export const MASTERY_THRESHOLDS: number[] = MASTERY.steps.reduce<number[]>((acc, s) => [...acc, (acc[acc.length - 1] ?? 0) + s], []);
/** Puntos del nivel máximo (más no se acumula). */
export const MASTERY_MAX_POINTS = MASTERY_THRESHOLDS[MASTERY_THRESHOLDS.length - 1];

const MASTERY_COINS_2V2 = [1, 2, 3, 5, 8, 12, 16, 22, 30, 45] as const;
const MASTERY_CASH: Readonly<Partial<Record<number, number>>> = { 4: 5, 6: 10, 8: 15, 10: 20 };
/** (05-12-2026, usuario) el nivel 10 de CADA personaje da su estilo DORADO (antes solo NXO). */
export const MASTERY_STYLE = { color: 'dorado', level: MASTERY.maxLevel } as const;
/** Ítem del estilo dorado del nivel 10 de `skin` (undefined si ese personaje aún no tiene estilos de color). */
export function masteryStyleItem(skin: string) {
  return (COLOR_SKINS as readonly string[]).includes(skin) ? charColorItem(MASTERY_STYLE.color, skin) : undefined;
}
/**
 * (05-12-2026, usuario) el nivel 5 es un PREMIO OCULTO, como el del Pase: una reacción común que aún no tengas
 * (antes era siempre RISA, que ya tenías desde el segundo personaje). Si ya las tienes todas, se compensa en dinero.
 */
export const MASTERY_MYSTERY_LEVEL = 5;
export const MASTERY_MYSTERY_EMOTES = ['happy', 'cool', 'wow', 'cry', 'furious', 'laugh2', 'nervous', 'heartbreak'] as const; // (09-12-2026) + FURIOSO, RISA 2, NERVIOSO y CORAZÓN ROTO (solo los personajes con su arte)
export const MASTERY_MYSTERY_DUP_CASH = 3;

/** Premios por nivel. Las monedas se ajustan a las apuestas de Bronce de 1v1 (500) y 2v2 (30). */
export function masteryReward(level: number) {
  const coins2v2 = MASTERY_COINS_2V2[level - 1] ?? 0;
  return {
    coins: Math.round(coins2v2 * 500 / 30),
    coins2v2,
    cash: MASTERY_CASH[level] ?? 0,
    mystery: level === MASTERY_MYSTERY_LEVEL,
  };
}

export const MASTERY_CHARACTER_COUNT = Object.keys(PASSIVES).length;

export function completedMasteries(mastery: Readonly<Record<string, number>> | undefined): number {
  return Object.keys(PASSIVES).filter((skin) => masteryLevel(mastery?.[skin] ?? 0) === MASTERY.maxLevel).length;
}

const clampPoints = (points: number) => Math.min(MASTERY_MAX_POINTS, Math.max(0, Math.floor(Number.isFinite(points) ? points : 0)));

/** Nivel de maestría (0..10) con `points` puntos. */
export function masteryLevel(points: number): number {
  const p = clampPoints(points);
  let level = 0;
  for (const t of MASTERY_THRESHOLDS) if (p >= t) level++;
  return level;
}

export interface MasteryProgress {
  level: number;
  /** puntos dentro del nivel actual y los que pide el siguiente (0 en el máximo) */
  into: number;
  need: number;
  /** 0..1 hacia el siguiente nivel (1 en el máximo) */
  frac: number;
  max: boolean;
}

export function masteryProgress(points: number): MasteryProgress {
  const p = clampPoints(points);
  const level = masteryLevel(p);
  if (level >= MASTERY.maxLevel) return { level, into: 0, need: 0, frac: 1, max: true };
  const base = level === 0 ? 0 : MASTERY_THRESHOLDS[level - 1];
  const need = MASTERY.steps[level];
  const into = p - base;
  return { level, into, need, frac: need > 0 ? into / need : 1, max: false };
}

/** Valor de la pasiva con `points` puntos: 0 (nivel 0) … 0,10 (nivel 10). */
export function passiveValue(points: number): number {
  return Math.round(masteryLevel(points) * MASTERY.pctPerLevel * 1000) / 1000;
}

/** Lee lo guardado: solo personajes con pasiva, enteros entre 0 y el tope. */
export function sanitizeMastery(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, number> = {};
  for (const [skin, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!PASSIVES[skin] || typeof v !== 'number') continue;
    const p = clampPoints(v);
    if (p > 0) out[skin] = p;
  }
  return Object.keys(out).length ? out : undefined;
}

export function sanitizeMasteryPending(raw: unknown, mastery: Readonly<Record<string, number>> | undefined): Record<string, number[]> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const pending = raw as Record<string, unknown>;
  const out: Record<string, number[]> = {};
  for (const [skin, points] of Object.entries(mastery ?? {})) {
    const value = pending[skin];
    if (!Array.isArray(value)) continue;
    const max = masteryLevel(points);
    const levels = [...new Set(value.filter((level): level is number =>
      typeof level === 'number' && Number.isInteger(level) && level > 0 && level <= max))];
    if (levels.length > 0) out[skin] = levels;
  }
  return Object.keys(out).length ? out : undefined;
}
