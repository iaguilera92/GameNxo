import nxoBack from './nxo-sprites.json';
import nxoFront from './nxo-front-sprites.json';
import maiBack from './mai-sprites.json';
import maiFront from './mai-front-sprites.json';
import matBack from './mat-sprites.json';
import matFront from './mat-front-sprites.json';
import isaBack from './isa-sprites.json';
import isaFront from './isa-front-sprites.json';
import junBack from './jun-sprites.json';
import junFront from './jun-front-sprites.json';
import netBack from './net-sprites.json';
import netFront from './net-front-sprites.json';
import zacBack from './zac-sprites.json';
import zacFront from './zac-front-sprites.json';
import floBack from './flo-sprites.json';
import floFront from './flo-front-sprites.json';
import rinBack from './rin-sprites.json';
import rinFront from './rin-front-sprites.json';
import gusBack from './gus-sprites.json';
import gusFront from './gus-front-sprites.json';

/**
 * Hojas de animación de cada personaje y vista (config de celda, ancla y fotogramas clave; las genera tools/build-moves.mjs <id>).
 * Cada una vive en public/assets/characters/<id>-sprites/ y tiene su JSON de celda, ancla y fotogramas clave.
 * Para añadir una hoja: generarla con la herramienta, importar su JSON aquí y registrarla en SHEETS.
 */
export type SheetId = 'nxo' | 'nxo-front' | 'mai' | 'mai-front' | 'mat' | 'mat-front' | 'isa' | 'isa-front' | 'jun' | 'jun-front' | 'net' | 'net-front' | 'zac' | 'zac-front' | 'flo' | 'flo-front' | 'rin' | 'rin-front' | 'gus' | 'gus-front';
type SheetAnim = { file: string; frames: number; fps: number; loop: boolean; impact?: number; scale?: number; cell?: { w: number; h: number }; origin?: { x: number; y: number } };
/** (14-11-2026) cada animación puede traer su propia celda y ancla (sprites en alta, tools/build-hd.mjs) */
export type SheetCfg = Omit<typeof nxoBack, 'animations'> & { animations: Record<keyof (typeof nxoBack)['animations'], SheetAnim> };

export const SHEETS: Record<SheetId, SheetCfg> = {
  nxo: nxoBack,
  'nxo-front': nxoFront,
  mai: maiBack,
  'mai-front': maiFront,
  mat: matBack,
  'mat-front': matFront,
  isa: isaBack,
  'isa-front': isaFront,
  jun: junBack,
  'jun-front': junFront,
  net: netBack,
  'net-front': netFront,
  zac: zacBack,
  'zac-front': zacFront,
  flo: floBack,
  'flo-front': floFront,
  rin: rinBack,
  'rin-front': rinFront,
  gus: gusBack,
  'gus-front': gusFront,
};

/** Píxeles del primer frame de reposo de movimientos-1, ya cortado en idle.webp.
 * De espaldas se mide el contorno de la cabeza a la altura de los ojos. */
export const IDLE_EYES: Record<SheetId, { left: number; right: number; y: number }> = {
  nxo: { left: 39, right: 104, y: 77 },
  'nxo-front': { left: 56, right: 74, y: 54 },
  mai: { left: 48, right: 116, y: 69 },
  'mai-front': { left: 53, right: 72, y: 51 },
  mat: { left: 28, right: 81, y: 54 },
  'mat-front': { left: 42, right: 62, y: 40 },
  isa: { left: 29, right: 94, y: 51 },
  'isa-front': { left: 45, right: 60, y: 42 },
  jun: { left: 31, right: 91, y: 51 },
  'jun-front': { left: 45, right: 59, y: 38 },
  net: { left: 30, right: 99, y: 51 },
  'net-front': { left: 43, right: 56, y: 36 },
  zac: { left: 29, right: 93, y: 48 },
  'zac-front': { left: 50, right: 62, y: 40 },
  flo: { left: 30, right: 99, y: 55 },
  'flo-front': { left: 50, right: 62, y: 50 },
  rin: { left: 23, right: 88, y: 61 },
  'rin-front': { left: 45, right: 64, y: 50 },
  gus: { left: 28, right: 98, y: 47 },
  'gus-front': { left: 39, right: 57, y: 29 },
};

/** Anclaje en el primer frame de carrera de movimientos-1, mirando a la derecha. */
export const RUN_EYES: Record<SheetId, { x: number; y: number }> = {
  nxo: { x: 61, y: 49 },
  'nxo-front': { x: 109, y: 52 },
  mai: { x: 52, y: 48 },
  'mai-front': { x: 90, y: 43 },
  mat: { x: 53, y: 46 },
  'mat-front': { x: 85, y: 44 },
  isa: { x: 31, y: 49 },
  'isa-front': { x: 68, y: 44 },
  jun: { x: 46, y: 47 },
  'jun-front': { x: 99, y: 42 },
  net: { x: 35, y: 52 },
  'net-front': { x: 71, y: 38 },
  zac: { x: 42, y: 49 },
  'zac-front': { x: 92, y: 42 },
  flo: { x: 34, y: 49 },
  'flo-front': { x: 78, y: 42 },
  rin: { x: 104, y: 62 },
  'rin-front': { x: 81, y: 46 },
  gus: { x: 110, y: 34 },
  'gus-front': { x: 70, y: 34 },
};

type LateralClip = 'run' | 'walk' | 'runstop' | 'run-nr';

/** Ojo por fotograma en las tiras laterales de Gus, en píxeles de la celda sin voltear.
 * En la vista trasera se usa el contorno a la altura del ojo cubierto por el pelo. */
export const GUS_LATERAL_EYES: Record<'gus' | 'gus-front', Record<LateralClip, readonly (readonly [number, number])[]>> = {
  gus: {
    run: [[110, 34], [110, 36], [110, 35], [110, 31], [110, 35], [110, 37], [110, 35], [110, 30]],
    walk: [[102, 30], [102, 31], [102, 31], [102, 30], [102, 30], [102, 31], [102, 31], [102, 30]],
    runstop: [[101, 38], [100, 40], [93, 46], [94, 45], [102, 37], [100, 38], [101, 37], [101, 36]],
    'run-nr': [[110, 36], [109, 36], [107, 36], [110, 48], [110, 49], [107, 47], [110, 36], [110, 37], [107, 37]],
  },
  'gus-front': {
    run: [[70, 34], [69, 35], [70, 34], [69, 34], [70, 33], [70, 34], [69, 34], [69, 34]],
    walk: [[59, 32], [60, 33], [60, 34], [60, 34], [61, 32], [61, 32], [61, 34], [61, 32]],
    runstop: [[67, 38], [66, 41], [57, 44], [55, 44], [62, 37], [59, 33], [55, 35], [54, 33]],
    'run-nr': [[67, 33], [68, 34], [68, 32], [67, 33], [68, 32], [67, 33], [68, 33], [68, 33], [68, 33]],
  },
};

export const SHEET_IDS = Object.keys(SHEETS) as SheetId[];

/**
 * Correcciones de las tiras para cancha. La escala visible de movimientos-1 (idle) es la referencia
 * de cada vista. Se comparan cabeza y proporciones del cuerpo con los pies anclados: la raqueta,
 * el salto y la altura de una pose agachada no sirven para medir el tamaño.
 */
const MATCH_SCALE: Partial<Record<SheetId, { otherClips?: number; clips?: Record<string, number> }>> = {
  nxo: {
    clips: {
      runstop: 0.96, 'brake-turn': 0.9, forehand: 0.94, backhand: 0.97,
      'forehand-power': 0.96, 'forehand-power-alt': 0.96, 'serve-spin': 0.96, volley: 1.1, // (17-12-2026) volea nueva: medida ~13 % más chica que idle
      'walk-intro': 1.15, // (02-12-2026, usuario) caminata de entrada medida ~12 % más chica que idle (movimientos-1)
    },
  },
  'nxo-front': {
    otherClips: 1.06,
    clips: { run: 1.2, walk: 1, 'walk-intro': 1, 'serve-bounce': 1, 'run-nr': 1.03, volley: 1.2 }, // (17-12-2026) volea nueva: medida ~22 % más chica que idle
  },
  mai: { clips: { run: 1.15, runstop: 1.15, 'walk-intro': 1.16 } }, // (02-12-2026) run/runstop 1.04 -> 1.15: la gorra se veia ~12 % mas chica que en idle; // (02-12-2026) walk-intro medida ~14 % más chica que idle
  'mai-front': { clips: { smash: 1.06, 'walk-intro': 0.85 } }, // (17-12-2026) walk-intro medida más grande que idle
  'mat-front': { clips: { 'walk-short': 1.1, 'walk-intro': 0.86 } }, // (17-12-2026) walk-short ~10 % más chica y walk-intro ~16 % más grande que idle
  mat: { otherClips: 0.9, clips: { 'walk-short': 0.92 } }, // (17-12-2026) walk-short medida ~9 % más grande que idle
  isa: { otherClips: 0.9, clips: { 'walk-short': 0.92 } },
  jun: { otherClips: 0.9, clips: { 'walk-short': 0.91 } },
  net: { otherClips: 0.9, clips: { 'walk-short': 1 } },
  zac: { clips: { walk: 0.9, run: 0.95, 'walk-intro': 0.89 } }, // run: ~5 % mas grande que idle (cabeza/hombros; idle esta agachado, el alto no sirve). // (02-12-2026, usuario) su walk medía ~11 % más grande que idle (movimientos-1)
  flo: { otherClips: 0.9, clips: { 'walk-short': 0.93 } },
  'flo-front': { otherClips: 0.9, clips: { walk: 0.87, 'walk-short': 0.88 } },
  'isa-front': { clips: { 'walk-intro': 0.78 } }, // (17-12-2026) walk-intro medida más grande que idle
  'net-front': { clips: { 'walk-intro': 0.78 } },
  'zac-front': { clips: { 'walk-intro': 0.81, run: 0.78, 'smash-power': 0.85, 'forehand-power-alt': 1.2 } }, // (17-12-2026, usuario: "se agranda de la nada al moverse y en el smash") medidas contra idle: run ~28 % y smash-power ~15 % más grandes, forehand-power-alt ~20 % más chica
  'rin-front': { clips: { 'walk-intro': 0.78 } },
  'gus-front': { clips: { 'walk-intro': 0.78 } },
  gus: { clips: { idle: 1 / 0.9, 'walk-short': 0.92 / 0.9 } }, // La tira de reposo heredó la escala de NXO al generarse.
};

/**
 * (17-12-2026, usuario: "Nxo rival se ve más grande que Mat jugador"; en 2v2 Mai más grande que Mat estando más lejos)
 * Tamaño del cuerpo en cancha de cada hoja, para que TODOS midan lo mismo en el mismo punto de la cancha y solo la
 * perspectiva (y RIVAL_SIZE_K) cambie el tamaño. Medido en el reposo (idle) con su escala final: alto de los ojos y alto de
 * la cabeza sobre los pies; referencia = NXO de espaldas (1). Gus es grande a propósito (×1,16 sobre el resto).
 * Antes: Mat/Isa/Jun/Net/Flo de espaldas ~20 % más chicos que NXO/Mai; de frente NXO y Zac ~12 % más grandes.
 * Si se cambia una hoja (idle), volver a medir.
 */
const BODY_SCALE: Record<SheetId, number> = {
  nxo: 1, 'nxo-front': 0.89,
  mai: 0.98, 'mai-front': 1.02,
  mat: 1.22, 'mat-front': 0.95,
  isa: 1.21, 'isa-front': 0.97,
  jun: 1.21, 'jun-front': 1.04,
  net: 1.23, 'net-front': 1.06,
  zac: 1.18, 'zac-front': 0.93, // (18-12-2026) Zac ~6 % más grande como jugador y rival en el partido.
  flo: 1.22, 'flo-front': 1.11,
  rin: 1.12, 'rin-front': 1.12,
  gus: 1.24, 'gus-front': 1.16,
};

/** Escala del cuerpo en cancha, compartida por las tiras normales y las poses de las cinemáticas. */
export function matchBodyScale(id: SheetId): number {
  return BODY_SCALE[id] ?? 1;
}

export function matchSpriteCorrection(id: SheetId, file: string): number {
  const clip = file.replace(/\.webp$/, '');
  const sizes = MATCH_SCALE[id];
  const clipScale = sizes?.clips?.[clip] ?? (clip === 'idle' ? 1 : sizes?.otherClips ?? 1);
  return matchBodyScale(id) * clipScale;
}
