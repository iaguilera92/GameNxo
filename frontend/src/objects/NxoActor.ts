import Phaser from 'phaser';
import { GUS_LATERAL_EYES, IDLE_EYES, RUN_EYES, SHEETS, SHEET_IDS, matchSpriteCorrection, type SheetCfg, type SheetId } from '../characters/sheets';
import { helicopterArt } from '../characters/helicopter';
import { sheetFor } from '../characters/catalog';
import { CHAR_UNITS_H, skinMode } from '../characters/skins';
import nxoHits from '../characters/nxo-hits.json';
import nxoSpecial from '../characters/nxo-special.json';
import nxoMove from '../characters/nxo-move.json';
import nxoInferno from '../characters/nxo-inferno.json';
import nxoFInferno from '../characters/nxo-front-inferno.json';
import nxoExtra from '../characters/nxo-extra.json';
import nxoFHits from '../characters/nxo-front-hits.json';
import nxoFSpecial from '../characters/nxo-front-special.json';
import nxoFMove from '../characters/nxo-front-move.json';
import nxoFExtra from '../characters/nxo-front-extra.json';
import maiHits from '../characters/mai-hits.json';
import maiSpecial from '../characters/mai-special.json';
import maiMove from '../characters/mai-move.json';
import maiExtra from '../characters/mai-extra.json';
import maiInferno from '../characters/mai-inferno.json';
import maiFInferno from '../characters/mai-front-inferno.json';
import maiFHits from '../characters/mai-front-hits.json';
import maiFSpecial from '../characters/mai-front-special.json';
import maiFMove from '../characters/mai-front-move.json';
import maiFExtra from '../characters/mai-front-extra.json';
import matHits from '../characters/mat-hits.json';
import matSpecial from '../characters/mat-special.json';
import matMove from '../characters/mat-move.json';
import matExtra from '../characters/mat-extra.json';
import matInferno from '../characters/mat-inferno.json';
import matFrontHits from '../characters/mat-front-hits.json';
import matFrontSpecial from '../characters/mat-front-special.json';
import matFrontMove from '../characters/mat-front-move.json';
import matFrontExtra from '../characters/mat-front-extra.json';
import matFrontInferno from '../characters/mat-front-inferno.json';
import isaHits from '../characters/isa-hits.json';
import isaSpecial from '../characters/isa-special.json';
import isaMove from '../characters/isa-move.json';
import isaExtra from '../characters/isa-extra.json';
import isaInferno from '../characters/isa-inferno.json';
import isaFrontHits from '../characters/isa-front-hits.json';
import isaFrontSpecial from '../characters/isa-front-special.json';
import isaFrontMove from '../characters/isa-front-move.json';
import isaFrontExtra from '../characters/isa-front-extra.json';
import isaFrontInferno from '../characters/isa-front-inferno.json';
import junHits from '../characters/jun-hits.json';
import junSpecial from '../characters/jun-special.json';
import junMove from '../characters/jun-move.json';
import junExtra from '../characters/jun-extra.json';
import junInferno from '../characters/jun-inferno.json';
import junFrontHits from '../characters/jun-front-hits.json';
import junFrontSpecial from '../characters/jun-front-special.json';
import junFrontMove from '../characters/jun-front-move.json';
import junFrontExtra from '../characters/jun-front-extra.json';
import junFrontInferno from '../characters/jun-front-inferno.json';
import netHits from '../characters/net-hits.json';
import netSpecial from '../characters/net-special.json';
import netMove from '../characters/net-move.json';
import netExtra from '../characters/net-extra.json';
import netInferno from '../characters/net-inferno.json';
import netFrontHits from '../characters/net-front-hits.json';
import netFrontSpecial from '../characters/net-front-special.json';
import netFrontMove from '../characters/net-front-move.json';
import netFrontExtra from '../characters/net-front-extra.json';
import netFrontInferno from '../characters/net-front-inferno.json';
import zacHits from '../characters/zac-hits.json';
import zacSpecial from '../characters/zac-special.json';
import zacMove from '../characters/zac-move.json';
import zacExtra from '../characters/zac-extra.json';
import zacInferno from '../characters/zac-inferno.json';
import zacFrontHits from '../characters/zac-front-hits.json';
import zacFrontSpecial from '../characters/zac-front-special.json';
import zacFrontMove from '../characters/zac-front-move.json';
import zacFrontExtra from '../characters/zac-front-extra.json';
import zacFrontInferno from '../characters/zac-front-inferno.json';
import floHits from '../characters/flo-hits.json';
import floSpecial from '../characters/flo-special.json';
import floMove from '../characters/flo-move.json';
import floExtra from '../characters/flo-extra.json';
import floInferno from '../characters/flo-inferno.json';
import floFrontHits from '../characters/flo-front-hits.json';
import floFrontSpecial from '../characters/flo-front-special.json';
import floFrontMove from '../characters/flo-front-move.json';
import floFrontExtra from '../characters/flo-front-extra.json';
import floFrontInferno from '../characters/flo-front-inferno.json';
import rinHits from '../characters/rin-hits.json';
import rinSpecial from '../characters/rin-special.json';
import rinMove from '../characters/rin-move.json';
import rinExtra from '../characters/rin-extra.json';
import rinInferno from '../characters/rin-inferno.json';
import rinFrontHits from '../characters/rin-front-hits.json';
import rinFrontSpecial from '../characters/rin-front-special.json';
import rinFrontMove from '../characters/rin-front-move.json';
import rinFrontExtra from '../characters/rin-front-extra.json';
import rinFrontInferno from '../characters/rin-front-inferno.json';
import gusHits from '../characters/gus-hits.json';
import gusSpecial from '../characters/gus-special.json';
import gusMove from '../characters/gus-move.json';
import gusExtra from '../characters/gus-extra.json';
import gusInferno from '../characters/gus-inferno.json';
import gusFrontHits from '../characters/gus-front-hits.json';
import gusFrontSpecial from '../characters/gus-front-special.json';
import gusFrontMove from '../characters/gus-front-move.json';
import gusFrontExtra from '../characters/gus-front-extra.json';
import gusFrontInferno from '../characters/gus-front-inferno.json';
import { runAnimRate } from '../logic/PlayerMotion';

/**
 * Hojas NUEVAS de NXO de espaldas (antes pj-nxo-1..4.png con tools/build-moves.mjs, borradas el 21-11-2026; hoy las imágenes HD de
 * public/personajes/Nxo/jugador/ con tools/build-hd.mjs): todas las tiras viven en assets/characters/nxo-v2/ con la misma celda y ancla.
 * Con ellas NO se voltea nada: correr a la izquierda, frenadas, etc. ya vienen dibujados.
 */
const V2_DIR = 'nxo-v2';
const sheetDir = (id: SheetId) => PACKS[id]?.dir ?? `${id}-sprites`;
type ExtraAnim = keyof typeof nxoExtra.animations | 'combo-passive' | 'combo-block' | 'combo-precision-hold' | 'walk-short';
const EXTRA = nxoExtra as { cell: { w: number; h: number }; origin: { x: number; y: number }; standHeight: number; animations: Record<keyof typeof nxoExtra.animations, AnimInfo> };
/** animaciones extra de un pack: cada personaje trae las que tiene su hoja (MAI no trae el bote ni el lanzamiento del saque) */
type ExtraCfg = Omit<typeof EXTRA, 'animations'> & { animations: Partial<Record<ExtraAnim, AnimInfo>> };
const extrasOf = (p: { extra: ExtraCfg }) => Object.entries(p.extra.animations) as [ExtraAnim, AnimInfo][];
const extraKey = (a: ExtraAnim, pk = 'nxo') => `${pk}-x-${a}`;
/** (18-11-2026) cuadro de la ESTIRADA en que la raqueta llega a la pelota (en el aire, con la estela): 4.º de 8 */
const DIVE_REACH = 3;
/** (20-11-2026, usuario) la estirada se corta al llegar a este cuadro (índice; 5 de 8, tocando el suelo) y sigue la recuperación */
const DIVE_CUT = 5;
const ZONE_SHOVE_GROUND_FRAME = 4;
/** cuadro (índice) de la recuperación desde el que se sigue: de rodillas con la mano en el suelo (sin el de tumbado) */
const RECOVER_FROM = 1;
/** clips de estirada que ya terminan de pie (se ven enteros, sin recover-*): ver NxoActor.diveSelfRecover */
const DIVE_SELF_RECOVER = new Set(['nxo', 'mai', 'maif', 'nxof', 'mat', 'matf', 'isa', 'isaf', 'jun', 'junf', 'net', 'netf', 'zac', 'zacf', 'flo', 'flof', 'rin', 'rinf', 'gus', 'gusf']);

/** Raqueta suelta (sale volando al recibir el INFERNO): imagen generada por cÃ³digo. */
const LOOSE_RACKET_PALETTES = {
  nxo: { neck: 0xc62828, outline: 0x7a0f14, rim: 0xe53935 },
  mat: { neck: 0x4b9915, outline: 0x20541c, rim: 0x83d323 },
  isa: { neck: 0xd80d7c, outline: 0x5b1239, rim: 0xff3ca1 },
  jun: { neck: 0xd35b0e, outline: 0x562309, rim: 0xff841b },
  net: { neck: 0xc91278, outline: 0x551132, rim: 0xff45b5 },
  zac: { neck: 0xe7ad14, outline: 0x65400e, rim: 0xffd438 },
  flo: { neck: 0x11796f, outline: 0x103b3e, rim: 0x46cbb8 },
  rin: { neck: 0x1184b6, outline: 0x06354e, rim: 0x28d4f1 },
  gus: { neck: 0x96213f, outline: 0x390e1e, rim: 0xb72c52 },
};

/**
 * NXO de espaldas con animaciones por sprites (tiras cortadas con tools/build-moves.mjs; ver docs/COMO-TRABAJAR-SPRITES-MOVIMIENTOS.md).
 * Es el "cuerpo" del Character cuando el jugador usa la skin 'nxo' en la vista 'back'.
 *
 * MÃ¡quina de estados:
 *   idle â‡„ run            en bucle; run â†’ runstop (una vez) â†’ idle
 *   hold                  pose de preparaciÃ³n del golpe (cargando o con la pelota cerca)
 *   swing                 forehand / backhand / smash, una vez; vuelve a idle / run / hold
 *   serve                 saque: toque hasta el brazo arriba, espera la pelota y golpea
 *   victory               celebraciÃ³n (una vez; queda en la Ãºltima pose)
 *
 * El golpe fÃ­sico se aplica en el mismo frame en que el juego llama a swing(), asÃ­ que el clip
 * arranca unos fotogramas antes del impacto (desde la pose de preparaciÃ³n) para que la raqueta
 * llegue a la pelota casi a la vez.
 */
export type NxoAnim = 'idle' | 'run' | 'runstop' | 'forehand' | 'backhand' | 'serve' | 'smash' | 'victory';
/**
 * Bote antes del saque (hoja 4, fila 1). Medidas en px del sprite (alto de pie 108), sobre los pies:
 * altura de la mano en cada frame, lado de la mano y tiempos (en frames) de soltar, tocar el suelo y recoger.
 * zPerPx / yPerPx pasan px del sprite a unidades del mundo (medido en la cancha a la distancia del saque).
 */
const BOUNCE = {
  // hoja 4 fila 1 (versiÃ³n del 08-11 20:18): mano libre a la IZQUIERDA de la imagen, raqueta a la derecha
  frames: [55, 51, 37, 34, 30, 35, 50, 55],
  palm: 8, // la pelota va bajo la palma
  handX: -30,
  release: 2.2,
  ground: 4.3,
  catch: 6.5,
  // medido con alto de pie 108; la hoja actual mide 115 â†’ Ã—108/115
  zPerPx: 1.09,
  yPerPx: 0.82,
};

/**
 * Bote del rival (de frente, hoja 4 fila 1 de nxo-front, 178x136): bota con la mano de la raqueta, que queda a la
 * IZQUIERDA de la imagen (altura de la cabeza de la raqueta sobre los pies, medida a ojo en la tira; revisar si cambia la fila).
 */
const BOUNCE_FRONT = {
  frames: [52, 47, 42, 32, 22, 22, 42, 49],
  palm: 6,
  handX: -30,
  release: 2.2,
  ground: 4.3,
  catch: 6.5,
  zPerPx: 1.07,
  yPerPx: 0.82,
};
/** salto por cÃ³digo (frames 3-6 = Ã­ndices 2-5) del saque con efecto */
const JUMP_ARC = [0.45, 0.85, 1, 0.55];
const JUMP_H = CHAR_UNITS_H * 0.22;

/** al empezar a moverse camina este tiempo (ms) y luego corre (hojas nuevas) */
const WALK_MS = 500;
/**
 * (14-12-2026, usuario: "que el arranque con los pies juntos pase a la carrera fluido") el paso de arranque walk-short (5 cuadros: de pie, abre,
 * pies juntos, abre, de pie) se corta en el 4.º (cae ABIERTO, impulsándose) y va un 35 % más rápido: ~250 ms en vez de 417. Antes volvía a quedar de
 * pie justo antes de girar a correr (el salto que se veía) y el cuerpo ya se desplazaba a toda velocidad mientras daba el saltito (patinaba).
 */
const WALK_SHORT = { frames: 4, rate: 1.35 } as const;
/**
 * (17-12-2026, usuario) paso lateral (movimientos-11, 5 cuadros) de TODOS los personajes, jugador y rival: cuadros de la hoja (índices) según el
 * lado. Derecha: 1-2-3-1-2-3 y queda en el 1; izquierda: 1-4-3 y queda en el 1 (el 5 no se usa). En el cuadro 3 (índice 2) se eleva un poco
 * (WALK_SHORT_LIFT). Solo si la hoja trae los 5 cuadros; si no, en orden como antes.
 */
const WALK_SHORT_SEQ = { right: [0, 1, 2, 0, 1, 2, 0], left: [0, 3, 2, 0], frames: 5 } as const;
const WALK_SHORT_LIFT = { frame: 2, k: 0.01 } as const;
/** (17-12-2026, usuario) COMBO de EFECTO (combo-passive): ms que se queda quieto cada cuadro tras el golpe (índice 5 = cuadro 6, 6 = cuadro 7) */
const COMBO_SPIN_HOLD_MS: Partial<Record<number, number>> = { 5: 200, 6: 400 };
/** caminata lenta de la ENTRADA al partido (sprites HD, `<pack>-extras-1`); no todos los packs la traen */
const WALK_INTRO = 'walk-intro' as ExtraAnim;
// (08-12-2026, usuario: "la caminata de GUS de rival al revés") gus-front camina hacia la DERECHA como zac-front y mai-front: fuera de la lista
// (cambio 904, usuario: "FLO al entrar a la cancha llega al revés") su caminata de entrada también mira a la izquierda en la hoja: a la lista
const LEFT_FACING_WALK_INTROS = new Set<SpriteCharId>(['isa', 'jun', 'mai', 'mat', 'nxo', 'zac', 'gus', 'flo', 'rin']); // (usuario: "RIN entra al revés", como FLO)
const RIGHT_HANDED_WALKS = new Set<SpriteCharId>(['net', 'net-front', 'zac', 'zac-front']);
/** (18-11-2026, usuario) reacción TRISTE al perder un punto (`<pack>-extras-5`); se alterna con point-lost (enojado) si el pack la trae */
const POINT_SAD = 'point-sad' as ExtraAnim;
/** (18-11-2026, usuario) 3.ª reacción al perder un punto: incrédulo (`<pack>-reacciones-4`) */
const POINT_DOUBT = 'point-doubt' as ExtraAnim;
/** (18-11-2026, usuario) 2.ª celebración de punto: de rodillas deslizándose, "¡VAMOS!" (`<pack>-reacciones-5`) */
const POINT_CHEER = 'point-cheer' as ExtraAnim;
/** desplazamiento lateral de `point-cheer` por frame (fracción del alto del personaje): se desliza de rodillas en los frames 3-5 */
const CHEER_SLIDE = [0, 0, 0.1, 0.18, 0.22, 0.22, 0.1, 0];

type State = 'idle' | 'run' | 'runstop' | 'hold' | 'swing' | 'serve' | 'victory' | 'turn' | 'sprint' | 'land' | 'inferno' | 'dive' | 'stun' | 'emote' | 'remate' | 'pickup';

export type SpriteCharId = SheetId;
/** Clip (textura = animación) para dibujar fuera del partido: último frame, ancla y alto de pie de su hoja. */
export type EndClip = { key: string; last: number; origin: { x: number; y: number }; standHeight: number };
const CFGS = SHEETS;
const IDS = SHEET_IDS;
export const NXO_ANIMS = Object.keys(SHEETS.nxo.animations) as NxoAnim[];
const spriteKey = (id: SpriteCharId, a: NxoAnim) => `${id}-${a}`;
type AnimInfo = { file: string; frames: number; fps: number; loop: boolean; impact?: number; comboHold?: number; scale?: number; cell?: { w: number; h: number }; origin?: { x: number; y: number } };
/**
 * (14-11-2026) CELDA POR ANIMACIÓN (sprites en alta, tools/build-hd.mjs): cada tira puede traer su propia celda y ancla
 * (`cell` / `origin` en su entrada del JSON) en vez de la del grupo. Ahorra mucha memoria: una tira de reposo no paga el
 * ancho de una estirada. Aquí se guarda el ancla de cada textura cargada con celda propia.
 */
const ORIGIN_OF = new Map<string, { x: number; y: number }>();
/** (18-11-2026) retoque de tamaño por animación (`scale` en su entrada del JSON): p. ej. el aturdido se dibujó más chico que el reposo */
const SCALE_OF = new Map<string, number>();
const MATCH_CORRECTION_OF = new Map<string, number>();
/**
 * (usuario) COMBO de AGILIDAD con su sprite nuevo: secuencia propia de cada pack. `frames` = índices de la hoja que se muestran, en orden (sin él,
 * los 8); `ms` = cuánto dura cada uno. El de `null` se SOSTIENE hasta que sale el golpe (releaseComboAgility); al soltarse sigue desde el
 * siguiente (el del CONTACTO). `shake` = tiembla con fuerza mientras se sostiene. Solo los packs de la lista; los demás, el clip de siempre.
 * - nxo (espaldas): 1, 2 (0,2 s), 3, 4 (0,3 s), 5 y se queda en el 6 con temblor; golpe: 7 y 8 rápidos.
 * - nxof = nxo-front (rival, 16-12-2026, usuario: hoja voltereta-frente-8-v10): salta con el 2, sigue por 3 y 4, se QUEDA QUIETO en el 5 mientras
 *   espera el golpe, el 6 EXACTAMENTE al contactar la pelota, el 7 durante 0,2 s y termina en el 8 (el 1 no se usa).
 */
type AgilitySeq = { frames?: number[]; ms: (number | null)[]; shake?: boolean };
const COMBO_AGILITY_TIMING: Partial<Record<string, AgilitySeq>> = {
  nxo: { ms: [90, 200, 90, 300, 90, null, 60, 80], shake: true },
  // (17-12-2026, usuario: "no veo el frame 6" / "mínimo 0,2 s antes del 7") el 6 (contacto) 210 ms (antes 110); ver releaseComboAgility
  nxof: { frames: [1, 2, 3, 4, 5, 6, 7], ms: [180, 180, 180, null, 210, 200, 180] },
};
/** carga una tira con su celda (la propia de la animación o la del grupo) y recuerda su ancla propia */
function loadStrip(load: Phaser.Loader.LoaderPlugin, id: SheetId, { key, url, info, group }: StripEntry) {
  const c = info.cell ?? group.cell;
  if (info.origin) ORIGIN_OF.set(key, info.origin);
  if (info.scale && info.scale !== 1) SCALE_OF.set(key, info.scale);
  MATCH_CORRECTION_OF.set(key, matchSpriteCorrection(id, info.file));
  load.spritesheet(key, url, { frameWidth: c.w, frameHeight: c.h });
}
const A = (id: SpriteCharId) => CFGS[id].animations as Record<NxoAnim, AnimInfo>;

/**
 * Golpes rehechos de NXO de espaldas (hoja 1b: swing completo, impacto en el frame 4). Tienen su
 * propia celda y ancla, asÃ­ que al reproducirlos se cambia el origen del sprite. Si faltan las
 * texturas se usan los golpes de la hoja original.
 */
type HitAnim = 'forehand' | 'backhand' | 'forehand-power' | 'backhand-power' | 'serve' | 'smash';
/** Centro del cordaje en el frame de impacto del saque: altura sobre los pies (`z`) y lado (`dx`, + = derecha de la pantalla), en unidades del personaje. */
type RacketSpot = { dx: number; z: number };
const ALT_FOREHAND = 'forehand-power-alt';
const ALT_BACKHAND = 'backhand-power-alt';
/**
 * (15-12-2026, usuario) REVÉS CARGADO ALT del RIVAL de FRENTE (nxo-front: backhand-power-alt, 8 cuadros, contacto en el 6 = índice 5): cargando y ESPECIAL con la pelota a
 * la derecha de la pantalla (facing > 0). Cuadros 1-3 normales y el 4 quieto mientras dura la carga (o la pausa del ESPECIAL), luego 5 y 6 (el 6 se queda
 * impactHoldMs) y 7 y 8 normales. holdFrame = índice del cuadro 4.
 */
const BACK_ALT = { holdFrame: 3, impactHoldMs: 500 };
const HITS = nxoHits as { cell: { w: number; h: number }; origin: { x: number; y: number }; standHeight: number; hold: number; serveWait: number; smashStart: number; serveRacket: { normal: RacketSpot; spin: RacketSpot }; animations: Record<HitAnim, AnimInfo> & Partial<Record<typeof ALT_FOREHAND | typeof ALT_BACKHAND, AnimInfo>> };
const HIT_ANIMS = (Object.keys(HITS.animations) as (HitAnim | typeof ALT_FOREHAND | typeof ALT_BACKHAND)[]).filter((a): a is HitAnim => a !== ALT_FOREHAND && a !== ALT_BACKHAND);
const hitKey = (a: HitAnim | typeof ALT_FOREHAND | typeof ALT_BACKHAND, pk = 'nxo') => `${pk}-hit-${a}`;
const hitsReady = (scene: Phaser.Scene, p: Pack) => HIT_ANIMS.every((a) => scene.textures.exists(hitKey(a, p.key)));

/**
 * Remate ESPECIAL de NXO de espaldas (hoja 4, fila 3 "Smash potenciado": salta y remata en el aire).
 * Solo para el ataque especial SMASH. Hoja propia (celda/ancla distintas); si falta la textura se usa
 * el remate normal.
 */
type SpecialAnim = 'smash-power';
const SPECIAL = nxoSpecial as { cell: { w: number; h: number }; origin: { x: number; y: number }; standHeight: number; start: number; racketContact?: RacketSpot; animations: Record<SpecialAnim, AnimInfo> };
const specialKey = (a: SpecialAnim, pk = 'nxo') => `${pk}-special-${a}`;

/**
 * Movimiento de NXO de espaldas (hoja 4, fila 6 "Frenada y cambio de direcciÃ³n"): corre a la derecha,
 * frena con polvo y sale hacia la izquierda (volteado = de izquierda a derecha). Hoja propia (celda/ancla
 * distintas). Si falta la textura, el giro es el volteo instantÃ¡neo de siempre.
 */
type MoveAnim = 'brake-turn';
const MOVE = nxoMove as {
  cell: { w: number; h: number };
  origin: { x: number; y: number };
  standHeight: number;
  turnExit: number;
  turnRate: number;
  /** frenada al terminar el DASH: frames landFrom..landEnd del mismo clip (corre, frena con polvo, guardia) */
  landFrom: number;
  landExit: number;
  landEnd: number;
  landRate: number;
  animations: Record<MoveAnim, AnimInfo>;
};
/** Ritmo de la carrera durante el sprint del DASH (la de siempre, con raqueta, muy acelerada). */
const SPRINT_RATE = 1.9;
const moveKey = (a: MoveAnim, pk = 'nxo') => `${pk}-move-${a}`;


/**
 * INFERNO DRIVE de NXO de espaldas (fila 1 de la hoja de la ULTI, pj-<id>-ulti.png: 9 frames en una textura de 3 columnas).
 * EXCLUSIVO del INFERNO: ningÃºn otro golpe lo usa. `hold` = pose de espera congelada durante la cinemÃ¡tica;
 * `preStrike` = Ãºltimo fotograma de preparaciÃ³n, justo antes del golpe; `strikeFrom` = donde arranca el clip
 * al contacto real; `impact` = frame del contacto. Si falta la textura se usa la guardia de siempre.
 */
type InfCfg = {
  cell: { w: number; h: number };
  origin: { x: number; y: number };
  standHeight: number;
  hold: number;
  preStrike: number;
  strikeFrom: number;
  impact: number;
  /** (hoja de 6 x 9) ulti-hit: frame (0-based) desde el que la mano queda vacía */
  racketFree?: number;
  /** (hoja de 6 x 9) pickup: frame (0-based) en que la mano toma la raqueta del suelo */
  pickupGrab?: number;
  animations: { 'inferno-swing': AnimInfo } & Partial<Record<UltiAnim, AnimInfo>>;
};
/**
 * ULTI completa (hoja de 6 x 9, pj-<id>-ulti.png, cortada con tools/build-ulti.mjs): recibir el pelotazo, aturdido sin raqueta,
 * reposo y carrera sin raqueta y recogerla. Un pack cuyo JSON no los traiga usa inferno-hit / stunned y los de siempre.
 */
/** (cambio 985, usuario) velocidad del clip de recoger la raqueta (1 = la de su hoja) */
const PICKUP_SPEED = 1.35;
type UltiAnim = 'ulti-hit' | 'ulti-stun' | 'idle-nr' | 'run-nr' | 'pickup';
const ULTI_ANIMS: UltiAnim[] = ['ulti-hit', 'ulti-stun', 'idle-nr', 'run-nr', 'pickup'];
const ultiKey = (a: UltiAnim, pk = 'nxo') => `${pk}-u-${a}`;
const INF = nxoInferno as InfCfg;
const infernoKey = (pk = 'nxo') => `${pk}-inferno-swing`;
const infernoReady = (scene: Phaser.Scene, pk = 'nxo') => scene.textures.exists(infernoKey(pk)) && scene.anims.exists(infernoKey(pk));
/** si la cinemÃ¡tica no llega a golpear (cancelada sin aviso), la pose de espera se suelta sola pasado este tiempo real */
const INFERNO_HOLD_MAX_MS = 7500; // (17-11-2026) antes 3500: la carga de la ULTI LEGENDARIA (BOLA DE ENERGÍA) dura 6 s

/**
 * Juego de hojas v2 de un personaje: tiras en assets/characters/<dir>/ y sus JSON. `key` prefija las texturas/animaciones.
 * 'nxo' = NXO de espaldas (jugador); 'nxo-front' = el rival (NXO de frente, tools/build-moves.mjs nxo-front);
 * 'mai' = MAI de espaldas (jugadora, tools/build-moves.mjs mai).
 */
type Pack = {
  dir: string;
  key: string;
  hits: typeof HITS;
  special: typeof SPECIAL;
  move: typeof MOVE;
  extra: ExtraCfg;
  /** el reposo del saque es el bote de la pelota (clip y alturas medidas solo en la hoja de espaldas) */
  bounce: typeof BOUNCE | null;
  /**
   * su hoja 4 fila 2 NO es un lanzamiento de saque (rival NXO, 13-11-2026: viene dibujado un golpe de derecha): el saque
   * usa solo su clip de la hoja 2: empieza en el frame 3 (pelota en el aire), espera ahí y al soltar va del 4 al final
   */
  noToss?: boolean;
  /**
   * (14-11-2026) false = NO usa su clip `serve-toss`: el lanzamiento es el principio del propio saque (frames 1-3 de
   * `serve` / `serve-spin`), que se detiene en el trofeo hasta golpear. Sin salto entre lanzamiento y golpe.
   */
  ownToss?: boolean;
  /** ULTI (hoja de 6 x 9, build-ulti.mjs) y su carpeta */
  inf: InfCfg;
  infDir: string;
};
const PACKS: Record<SheetId, Pack> = {
  // (14-11-2026) sin bote antes de sacar (el usuario lo descartó en los sprites HD): espera en reposo, como Mai
  // (14-11-2026) lanzamiento = principio del saque HD (`golpes-5` / `-6`), no `serve-toss` (`golpes-9`): decisión del usuario
  nxo: { dir: V2_DIR, key: 'nxo', hits: HITS, special: SPECIAL, move: MOVE, extra: EXTRA, bounce: null, ownToss: false, inf: INF, infDir: 'nxo-inferno' },
  'nxo-front': {
    dir: 'nxo-front-v2',
    key: 'nxof',
    hits: nxoFHits as typeof HITS,
    special: nxoFSpecial as typeof SPECIAL,
    move: nxoFMove as typeof MOVE,
    extra: nxoFExtra as ExtraCfg,
    bounce: BOUNCE_FRONT,
    noToss: true, // su hoja 4 fila 2 es un golpe de derecha, no el lanzamiento (ver Pack.noToss)
    inf: nxoFInferno as InfCfg,
    infDir: 'nxo-front-inferno',
  },
  // MAI de espaldas: sin bote ni lanzamiento del saque en su hoja (reposo normal y saque desde su frame 1)
  mai: {
    dir: 'mai-v2',
    key: 'mai',
    hits: maiHits as typeof HITS,
    special: maiSpecial as typeof SPECIAL,
    move: maiMove as typeof MOVE,
    extra: maiExtra as ExtraCfg,
    bounce: null,
    inf: maiInferno as InfCfg,
    infDir: 'mai-inferno',
  },
  // (17-11-2026) MAI de FRENTE (rival) en alta: tools/build-hd.mjs mai-front (+ --ulti). Sin bote ni lanzamiento propio del saque
  // (el lanzamiento es el principio de su saque, como NXO de espaldas). Sin `walk` todavía (usa la carrera).
  'mai-front': {
    dir: 'mai-front-v2',
    key: 'maif',
    hits: maiFHits as typeof HITS,
    special: maiFSpecial as typeof SPECIAL,
    move: maiFMove as typeof MOVE,
    extra: maiFExtra as ExtraCfg,
    bounce: null,
    ownToss: false,
    inf: maiFInferno as unknown as InfCfg,
    infDir: 'mai-front-inferno',
  },
  mat: {
    dir: 'mat-v2', key: 'mat', hits: matHits, special: matSpecial, move: matMove, extra: matExtra,
    bounce: null, ownToss: false, inf: matInferno, infDir: 'mat-inferno',
  },
  'mat-front': {
    dir: 'mat-front-v2', key: 'matf', hits: matFrontHits, special: matFrontSpecial,
    move: matFrontMove, extra: matFrontExtra, bounce: null, ownToss: false,
    inf: matFrontInferno, infDir: 'mat-front-inferno',
  },
  isa: {
    dir: 'isa-v2', key: 'isa', hits: isaHits, special: isaSpecial, move: isaMove, extra: isaExtra,
    bounce: null, ownToss: false, inf: isaInferno, infDir: 'isa-inferno',
  },
  'isa-front': {
    dir: 'isa-front-v2', key: 'isaf', hits: isaFrontHits, special: isaFrontSpecial,
    move: isaFrontMove, extra: isaFrontExtra, bounce: null, ownToss: false,
    inf: isaFrontInferno, infDir: 'isa-front-inferno',
  },
  jun: {
    dir: 'jun-v2', key: 'jun', hits: junHits, special: junSpecial, move: junMove, extra: junExtra,
    bounce: null, ownToss: false, inf: junInferno, infDir: 'jun-inferno',
  },
  'jun-front': {
    dir: 'jun-front-v2', key: 'junf', hits: junFrontHits, special: junFrontSpecial,
    move: junFrontMove, extra: junFrontExtra, bounce: null, ownToss: false,
    inf: junFrontInferno, infDir: 'jun-front-inferno',
  },
  net: {
    dir: 'net-v2', key: 'net', hits: netHits, special: netSpecial,
    move: netMove, extra: netExtra, bounce: null, ownToss: false,
    inf: netInferno, infDir: 'net-inferno',
  },
  'net-front': {
    dir: 'net-front-v2', key: 'netf', hits: netFrontHits, special: netFrontSpecial,
    move: netFrontMove, extra: netFrontExtra, bounce: null, ownToss: false,
    inf: netFrontInferno, infDir: 'net-front-inferno',
  },
  zac: {
    dir: 'zac-v2', key: 'zac', hits: zacHits, special: zacSpecial,
    move: zacMove, extra: zacExtra, bounce: null, ownToss: false,
    inf: zacInferno, infDir: 'zac-inferno',
  },
  'zac-front': {
    dir: 'zac-front-v2', key: 'zacf', hits: zacFrontHits, special: zacFrontSpecial,
    move: zacFrontMove, extra: zacFrontExtra, bounce: null, ownToss: false,
    inf: zacFrontInferno, infDir: 'zac-front-inferno',
  },
  flo: {
    dir: 'flo-v2', key: 'flo', hits: floHits, special: floSpecial,
    move: floMove, extra: floExtra, bounce: null, ownToss: false,
    inf: floInferno, infDir: 'flo-inferno',
  },
  'flo-front': {
    dir: 'flo-front-v2', key: 'flof', hits: floFrontHits, special: floFrontSpecial,
    move: floFrontMove, extra: floFrontExtra, bounce: null, ownToss: false,
    inf: floFrontInferno, infDir: 'flo-front-inferno',
  },
  rin: {
    dir: 'rin-v2', key: 'rin', hits: rinHits, special: rinSpecial,
    move: rinMove, extra: rinExtra, bounce: null, ownToss: false,
    inf: rinInferno, infDir: 'rin-inferno',
  },
  'rin-front': {
    dir: 'rin-front-v2', key: 'rinf', hits: rinFrontHits, special: rinFrontSpecial,
    move: rinFrontMove, extra: rinFrontExtra, bounce: null, ownToss: false,
    inf: rinFrontInferno, infDir: 'rin-front-inferno',
  },
  gus: {
    dir: 'gus-v2', key: 'gus', hits: gusHits, special: gusSpecial,
    move: gusMove, extra: gusExtra, bounce: null, ownToss: false,
    inf: gusInferno, infDir: 'gus-inferno',
  },
  'gus-front': {
    dir: 'gus-front-v2', key: 'gusf', hits: gusFrontHits, special: gusFrontSpecial,
    move: gusFrontMove, extra: gusFrontExtra, bounce: null, ownToss: false,
    inf: gusFrontInferno, infDir: 'gus-front-inferno',
  },
};
const PACK_LIST = Object.values(PACKS) as Pack[];
/** (25-11-2026, usuario) retoque de tamaño de TODO un personaje (por la clave de su pack): ISA de frente (rival) se veía algo más chica */
const PACK_SIZE: Record<string, number> = { isaf: 1.14, flof: 1.12 };
/** Estas hojas frontales traen marcas de grito dibujadas en los cuadros 1 y 2. */
const VICTORY_WITH_SHOUT_MARKS = new Set<SheetId>(['nxo-front', 'jun-front', 'mat-front', 'zac-front']);
/**
 * Derrota de MAI de FRENTE (rival) en el partido: su hoja antigua no trae derrota, pero sí la de las tarjetas del resultado
 * (tools/build-end-poses.mjs, celda 192 x 128). Se carga con los sprites y la usa defeat() al perder el partido; MatchEndScene
 * usa la misma textura y animación (misma clave).
 */
const MAI_DEFEAT = { key: 'mai-front-end-defeat', file: 'assets/characters/mai-front-end/defeat.webp', w: 192, h: 128, fps: 10, stand: 118 };

/**
 * ¡A LAS ESTRELLAS! para personajes cuyo pack aún NO está conectado (Mai rival: hoja antigua): solo su clip del pelotazo
 * de la ULTI completa (fila 2 de su hoja de la ULTI), para que salga volando con el sprite pedido (frames 3→5).
 */
const LAUNCH_ONLY: Partial<Record<SpriteCharId, { key: string; file: string; inf: InfCfg }>> = {
  'mai-front': { key: 'mai-front-launch-hit', file: 'assets/characters/mai-front-inferno/ulti-hit.webp', inf: maiFInferno as unknown as InfCfg },
};

export const SKY_LAUNCH_ART: Partial<Record<SheetId, { key: string; height: number }>> = {
  nxo: { key: 'nxo-sky-launch', height: 444 },
  'nxo-front': { key: 'nxo-front-sky-launch', height: 456 },
  mai: { key: 'mai-sky-launch', height: 452 },
  'mai-front': { key: 'mai-front-sky-launch', height: 452 },
  mat: { key: 'mat-sky-launch', height: 452 },
  'mat-front': { key: 'mat-front-sky-launch', height: 452 },
  isa: { key: 'isa-sky-launch', height: 452 },
  'isa-front': { key: 'isa-front-sky-launch', height: 452 },
  jun: { key: 'jun-sky-launch', height: 452 },
  'jun-front': { key: 'jun-front-sky-launch', height: 452 },
  net: { key: 'net-sky-launch', height: 452 },
  'net-front': { key: 'net-front-sky-launch', height: 452 },
  zac: { key: 'zac-sky-launch', height: 452 },
  'zac-front': { key: 'zac-front-sky-launch', height: 452 },
  rin: { key: 'rin-sky-launch', height: 442 },
  'rin-front': { key: 'rin-front-sky-launch', height: 452 },
  flo: { key: 'flo-sky-launch', height: 452 },
  'flo-front': { key: 'flo-front-sky-launch', height: 452 },
  gus: { key: 'gus-sky-launch', height: 374 },
  'gus-front': { key: 'gus-front-sky-launch', height: 352 },
};
const SKY_LAUNCH_CELL = { w: 512, h: 512 };

/** una tira cargable: clave (textura = animación), archivo, info de la animación y celda del grupo */
type StripEntry = { key: string; url: string; info: AnimInfo; group: { cell: { w: number; h: number } } };
/**
 * (25-11-2026) TODAS las tiras de un juego de hojas (una vista de un personaje): las de siempre (SHEETS), movimiento, extras,
 * golpes, ESPECIAL, ULTI y, para MAI de frente, la derrota y el pelotazo sueltos. Base de cargar y liberar por personaje.
 */
function sheetEntries(id: SheetId): StripEntry[] {
  const out: StripEntry[] = [];
  const sprites = skinMode() !== 'off';
  const c = CFGS[id];
  if (sprites && c) for (const a of NXO_ANIMS) out.push({ key: spriteKey(id, a), url: `assets/characters/${sheetDir(id)}/${A(id)[a].file}`, info: A(id)[a], group: c });
  const p = PACKS[id];
  if (sprites && p) {
    const at = (dir: string, info: AnimInfo) => `assets/characters/${dir}/${info.file}`;
    const launch = SKY_LAUNCH_ART[id];
    if (launch) {
      const info = { file: 'sky-launch.webp', frames: 3, fps: 1, loop: false };
      out.push({ key: launch.key, url: at(p.dir, info), info, group: { cell: SKY_LAUNCH_CELL } });
    }
    for (const a of Object.keys(p.move.animations) as MoveAnim[]) out.push({ key: moveKey(a, p.key), url: at(p.dir, p.move.animations[a]), info: p.move.animations[a], group: p.move });
    for (const [a, info] of extrasOf(p)) out.push({ key: extraKey(a, p.key), url: at(p.dir, info), info, group: p.extra });
    for (const a of HIT_ANIMS) out.push({ key: hitKey(a, p.key), url: at(p.dir, p.hits.animations[a]), info: p.hits.animations[a], group: p.hits });
    for (const a of [ALT_FOREHAND, ALT_BACKHAND] as const) {
      const alt = p.hits.animations[a];
      if (alt) out.push({ key: hitKey(a, p.key), url: at(p.dir, alt), info: alt, group: p.hits });
    }
    for (const a of Object.keys(p.special.animations) as SpecialAnim[]) out.push({ key: specialKey(a, p.key), url: at(p.dir, p.special.animations[a]), info: p.special.animations[a], group: p.special });
    out.push({ key: infernoKey(p.key), url: at(p.infDir, p.inf.animations['inferno-swing']), info: p.inf.animations['inferno-swing'], group: p.inf });
    for (const a of ULTI_ANIMS) {
      const info = p.inf.animations[a];
      if (info) out.push({ key: ultiKey(a, p.key), url: at(p.infDir, info), info, group: p.inf });
    }
  }
  // (18-11-2026) la tira ulti-hit trae su PROPIA celda (130 x 175); con la general de la hoja (132 x 177) salían cero frames
  const l = LAUNCH_ONLY[id];
  if (l) {
    const cell = (l.inf.animations['ulti-hit'] as (AnimInfo & { cell?: { w: number; h: number } }) | undefined)?.cell ?? l.inf.cell;
    out.push({ key: l.key, url: l.file, info: { file: l.file, frames: 9, fps: 14, loop: false } as AnimInfo, group: { cell } });
  }
  if (id === 'mai-front') out.push({ key: MAI_DEFEAT.key, url: MAI_DEFEAT.file, info: { file: MAI_DEFEAT.file, frames: 8, fps: MAI_DEFEAT.fps, loop: false } as AnimInfo, group: { cell: { w: MAI_DEFEAT.w, h: MAI_DEFEAT.h } } });
  return out;
}

/** (25-11-2026) hojas (vista de un personaje) de una lista [personaje, vista]; sin repetir, sin las que no existen */
export function sheetsOf(list: [string | undefined, 'back' | 'front'][]): SheetId[] {
  const out = new Set<SheetId>();
  for (const [skin, view] of list) {
    const id = sheetFor(skin, view);
    if (id) out.add(id);
  }
  return [...out];
}

/**
 * (25-11-2026, usuario) Carga SOLO los personajes que se usan (antes se cargaban todos al arrancar: ~250 MB de memoria gráfica, más con
 * cada personaje nuevo). Encola las tiras de esas hojas que aún no estén cargadas; después, registerNxoAnims(scene) en el create.
 * Menú, PERSONALIZAR y Tienda: tu personaje de espaldas y de frente. Partido: además el rival de frente (y en el 2v2, tu compañero de
 * espaldas). Ver releaseCharacterSprites.
 */
export function queueNxoSpriteLoads(load: Phaser.Loader.LoaderPlugin, ids: SheetId[]) {
  for (const id of ids) {
    for (const e of sheetEntries(id)) if (!load.textureManager.exists(e.key)) loadStrip(load, id, e);
    const art = helicopterArt(id);
    if (!load.textureManager.exists(art.key)) load.spritesheet(art.key, art.file, { frameWidth: art.cell, frameHeight: art.cell });
  }
}

/**
 * (26-11-2026) Tu personaje DE ESPALDAS, en segundo plano (llamar en el create): lo usan las demos EN ACCIÓN de PERSONALIZAR y la Tienda.
 * Antes se cargaba junto con el de frente antes de mostrar la pantalla y frenaba el cambio de personaje (~2-4 s).
 */
export function loadBackViewLater(scene: Phaser.Scene, skin: string) {
  queueNxoSpriteLoads(scene.load, sheetsOf([[skin, 'back']]));
  if (!scene.load.list.size) return;
  scene.load.once(Phaser.Loader.Events.COMPLETE, () => scene.sys.isActive() && registerNxoAnims(scene));
  scene.load.start();
}

/** (25-11-2026) Libera de la memoria las hojas que NO estén en `keep` (texturas y sus animaciones). Llamar sin ningún partido abierto. */
export function releaseCharacterSprites(scene: Phaser.Scene, keep: SheetId[]) {
  for (const id of IDS) {
    if (keep.includes(id)) continue;
    for (const e of sheetEntries(id)) {
      if (scene.anims.exists(e.key)) scene.anims.remove(e.key);
      if (scene.textures.exists(e.key)) scene.textures.remove(e.key);
    }
    const art = helicopterArt(id);
    if (scene.textures.exists(art.key)) scene.textures.remove(art.key);
  }
}

/** (27-11-2026) color del aro de la raqueta del personaje (texto ¡RECUPERADA! al recogerla) */
export function looseRacketColor(skin?: string): number {
  const id = skin && Object.prototype.hasOwnProperty.call(LOOSE_RACKET_PALETTES, skin) ? (skin as keyof typeof LOOSE_RACKET_PALETTES) : 'nxo';
  return LOOSE_RACKET_PALETTES[id].rim;
}

/** Raqueta suelta con la paleta del personaje, cordaje claro y mango negro. */
export function ensureLooseRacket(scene: Phaser.Scene, skin?: string): string {
  const paletteId = skin && Object.prototype.hasOwnProperty.call(LOOSE_RACKET_PALETTES, skin)
    ? skin as keyof typeof LOOSE_RACKET_PALETTES
    : 'nxo';
  const key = `${paletteId}-loose-racket`;
  if (scene.textures.exists(key)) return key;
  const colors = LOOSE_RACKET_PALETTES[paletteId];
  const g = scene.make.graphics({}, false);
  // dibujada en vertical: cabeza arriba, mango abajo (32x64)
  g.fillStyle(0x1a1016, 1).fillRoundedRect(13, 34, 6, 28, 3); // mango
  g.fillStyle(colors.neck, 1).fillRect(14, 30, 4, 8); // cuello
  g.fillStyle(colors.outline, 1).fillEllipse(16, 17, 30, 34); // aro (borde oscuro)
  g.fillStyle(colors.rim, 1).fillEllipse(16, 17, 26, 30);
  g.fillStyle(0xf3e6d0, 1).fillEllipse(16, 17, 19, 23); // cordaje
  g.lineStyle(1, 0xc9b79a, 0.8);
  for (let i = -2; i <= 2; i++) {
    g.lineBetween(16 + i * 3.5, 7, 16 + i * 3.5, 27);
    g.lineBetween(7, 17 + i * 4, 25, 17 + i * 4);
  }
  g.generateTexture(key, 32, 64);
  g.destroy();
  return key;
}

export function nxoSpritesReady(scene: Phaser.Scene, id: SpriteCharId = 'nxo') {
  return NXO_ANIMS.every((a) => scene.textures.exists(spriteKey(id, a)));
}
/**
 * (cambio 968) ¿Ya están TODAS las tiras de la hoja `id` (movimientos, golpes, extras…)? nxoSpritesReady solo mira las básicas: con la carga a
 * medias el personaje se creaba sin sus GOLPES (NxoActor decide `hits` al crearse) y en EN ACCIÓN el DEFENSIVO devolvía sin el sprite del golpe
 */
export function sheetLoaded(scene: Phaser.Scene, id: SheetId) {
  return sheetEntries(id).every((e) => scene.textures.exists(e.key));
}

/** Crea las animaciones (globales del juego). Llamar una vez tras cargar las texturas. */
export function registerNxoAnims(scene: Phaser.Scene) {
  const mk = (k: string, info: AnimInfo, repeat: number) => {
    if (!scene.textures.exists(k) || scene.anims.exists(k)) return;
    scene.anims.create({ key: k, frames: scene.anims.generateFrameNumbers(k, { start: 0, end: info.frames - 1 }), frameRate: info.fps, repeat });
  };
  mk(MAI_DEFEAT.key, { file: MAI_DEFEAT.file, frames: 8, fps: MAI_DEFEAT.fps, loop: false, scale: 1 } as AnimInfo, 0);
  for (const l of Object.values(LAUNCH_ONLY)) if (l) mk(l.key, { file: l.file, frames: 9, fps: 14, loop: false, scale: 1 } as AnimInfo, 0);
  for (const p of PACK_LIST) {
    for (const a of Object.keys(p.move.animations) as MoveAnim[]) mk(moveKey(a, p.key), p.move.animations[a], 0);
    for (const [a, info] of extrasOf(p)) mk(extraKey(a, p.key), info, info.loop ? -1 : 0);
    for (const a of Object.keys(p.special.animations) as SpecialAnim[]) mk(specialKey(a, p.key), p.special.animations[a], 0);
    mk(infernoKey(p.key), p.inf.animations['inferno-swing'], 0);
    for (const a of ULTI_ANIMS) {
      const info = p.inf.animations[a];
      if (info) mk(ultiKey(a, p.key), info, info.loop ? -1 : 0);
    }
    if (hitsReady(scene, p)) for (const a of HIT_ANIMS) mk(hitKey(a, p.key), p.hits.animations[a], 0);
    for (const a of [ALT_FOREHAND, ALT_BACKHAND] as const) {
      const alt = p.hits.animations[a];
      if (alt) mk(hitKey(a, p.key), alt, 0);
    }
  }
  for (const id of IDS) {
    if (!nxoSpritesReady(scene, id)) continue;
    for (const a of NXO_ANIMS) {
      const k = spriteKey(id, a);
      if (scene.anims.exists(k)) continue;
      const info = A(id)[a];
      // (02-12-2026, log del usuario con JUN en PERSONALIZAR: 'Frame "1" not found in texture "jun-front-backhand"') si la tira no trae sus
      // cuadros no se crea la animación: una animación SIN cuadros rompía al reproducirla (TypeError 'duration' en new NxoActor)
      const range = a === 'victory' && VICTORY_WITH_SHOUT_MARKS.has(id)
        ? { frames: [0, ...Array.from({ length: info.frames - 3 }, (_, i) => i + 3)] }
        : { start: 0, end: info.frames - 1 };
      // (09-12-2026, log: 'Frame "7" not found in texture "mai-smash"') la tira trae menos cuadros que los que dice su JSON (MAI: mai-sprites.json pide
      // celdas de 194 px y smash.webp de mai-v2 es de 186 x 8 = 1488 px: caben 7): solo se piden los que existen
      const have = scene.textures.get(k).frameTotal - 1; // (sin el __BASE)
      if ('end' in range && (range.end ?? 0) > have - 1) range.end = Math.max(0, have - 1);
      const frames = scene.anims.generateFrameNumbers(k, range);
      if (!frames.length) continue;
      scene.anims.create({
        key: k,
        frames,
        frameRate: info.fps,
        repeat: info.loop ? -1 : 0,
      });
    }
  }
}
/**
 * Ritmo del golpe (solo presentaciÃ³n; el golpe fÃ­sico ocurre cuando lo decide la escena):
 *   preparaciÃ³n (pose hold) â†’ aceleraciÃ³n rÃ¡pida hasta el frame de impacto â†’ pausa breve de impacto
 *   (hit-stop) â†’ seguimiento â†’ recuperaciÃ³n algo mÃ¡s lenta â†’ reposo.
 * El tiro cargado / SMASH (`power`) acelera mÃ¡s, se detiene mÃ¡s en el impacto y sigue mÃ¡s largo.
 */
/** velocidad de las reacciones EXPRESS del DUELO RED (× fps del clip) */
const QUICK_REACT_SPEED = 2.4;
const SWING = {
  accel: 2.4, // (20-11-2026) antes 1.8 // velocidad de reproducciÃ³n hasta el impacto (normal; mÃ¡s lento = se ve el armado)
  accelPower: 3, // Ã­dem con potencia
  hitStopMs: 65, // (20-11-2026, usuario) pausa en el frame de contacto un poco más larga: se nota el golpe (antes 45 / 90)
  hitStopPowerMs: 110,
  // velocidad tras el impacto: mÃ¡s lenta para que se vea el seguimiento (frame 7: la raqueta cruza el cuerpo);
  // a 15 fps Ã— 0,55 cada frame dura ~120 ms
  follow: 0.55,
  followPower: 0.5,
  recover: 0.75, // Ãºltimos 2 frames
  maxImpactMs: 80, // (20-11-2026, usuario: "no está preciso el golpe con el sprite") antes 160: la pelota salía y la raqueta llegaba tarde // (impacto en el frame 8: la raqueta tarda algo mÃ¡s en llegar) // el destello nunca se retrasa mÃ¡s que esto respecto al golpe fÃ­sico
  // (09-12-2026, usuario) variante del especial de derecha (forehand-power-alt, hoja golpes-10): los cuadros 5, 6 y 7 pasan rápido (antes cada uno ~130 ms tras el impacto) y
  // se queda en el 8 un rato al terminar
  altHitStopMs: 45,
  altFollow: 1.6,
  altHoldMs: 650,
  followLock: 3, // frames tras el impacto en que el seguimiento no se corta al moverse (se ven el 7 y el 8 completos)
};
/** Estela de la raqueta (arco en el impacto), en unidades del Character (alto = CHAR_UNITS_H). */
const SWOOSH = {
  rx: 0.62, // radio horizontal del arco (Ã— alto del personaje)
  ry: 0.2, // radio vertical
  y: -0.45, // altura del centro (negativo = hacia arriba desde los pies)
  tail: 0.55, // largo de la cola (fracciÃ³n del arco)
  ms: 130,
  msPower: 170,
  fadeMs: 140,
};
/** El saque corre rÃ¡pido hasta el brazo arriba (la pelota ya saliÃ³) y luego a ritmo normal. */
const SERVE_TOSS_SPEED = 2.6;

export class NxoActor {
  readonly sprite: Phaser.GameObjects.Sprite;
  private state: State = 'idle';
  private moving = false;
  private charging = false;
  /** (16-12-2026, usuario) COMBO de AGILIDAD del rival: pose de CARGA fija (sin carrera, temblor ni inclinación) aunque se desplace, hasta su golpe */
  private chargeStill = false;
  private ready = false;
  private facing = 1;
  /** direcciÃ³n del desplazamiento lateral en pantalla (1 derecha, -1 izquierda); independiente del golpe */
  private runDir = 1;
  private serveReleased = false;
  private lastHoldAt = -1e9;
  private shake?: Phaser.Tweens.Tween;
  private lean?: Phaser.Tweens.Tween;
  // golpe en curso
  private swingImpact = 0;
  private swingFrames = 0;
  private swingPower = false;
  private nextSpecialForehandAlt = false;
  private swingHitDone = false;
  /** (15-12-2026) el golpe en curso es el revés ALT del rival de frente (BACK_ALT) */
  private swingBackAlt = false;
  /** tras el impacto + 1 frame ya se puede salir a correr (la recuperaciÃ³n no bloquea el movimiento) */
  private swingInterruptible = false;
  /**
   * (21-11-2026) Congelado del seguimiento del golpe (ULTI HURACAN: el que la lanza queda en el aire con la pose del golpe): frame (indice) en el
   * que el clip se detiene (-1 = no) y si ya esta detenido ahi. Lo suelta releaseFollowThrough.
   */
  private followHold = -1;
  private followHeld = false;
  /** ms que se queda congelado antes de soltarse solo (0 = hasta releaseFollowThrough) y marca del temporizador en curso */
  private followMs = 0;
  private followTok = 0;
  private swingOverhead = false;
  /** el golpe en curso es el INFERNO DRIVE (su hoja ya trae el barrido de fuego: sin estela extra) */
  private swingInferno = false;
  /** instante real (performance.now) en que empezÃ³ la pose de espera del INFERNO */
  private infernoSince = 0;
  /** estela de la raqueta (se dibuja encima del sprite, dentro del mismo Character) */
  private readonly swoosh: Phaser.GameObjects.Graphics;
  private swooshTween?: Phaser.Tweens.Tween;
  // movimiento con inercia (src/logic/PlayerMotion.ts). Sin velocidad (p. ej. el rival) = comportamiento de siempre.
  /** true mientras quien llama no pasa la velocidad real */
  private legacyMove = true;
  /** fracciÃ³n 0..1 de la velocidad mÃ¡xima */
  private speedK = 1;
  /** se soltÃ³ el joystick corriendo rÃ¡pido: la parada lleva animaciÃ³n de frenada */
  private skidArmed = false;
  /** en el giro (brake-turn) ya estÃ¡ orientado al nuevo lado: se puede salir a correr */
  private turnDone = true;
  /** frenada del DASH ya en guardia: se puede volver a correr / golpear */
  private landDone = true;
  /** sacador quieto antes de lanzar: el reposo es el bote de la pelota (hoja 4, fila 1) */
  private serveIdle = false;
  /** saque en curso: tipo (con efecto usa su propio golpe) y si aÃºn va el lanzamiento (hoja 4, fila 2) */
  private serveKind: 'normal' | 'spin' = 'normal';
  private tossing = false;
  /** (cambio 821) token del temporizador que pasa del frame 4 (subida) al de impacto si la escena no avisa el contacto */
  private serveTok = 0;
  /** (cambio 821) el saque en curso ya llegó a su frame de impacto */
  private serveHit = false;
  /** (cambio 846, usuario) pose de carga y golpe de REVÉS aunque se vea de frente (solo lo pide el tutorial nivel 1, P1) */
  forceBackhand = false;
  /** (14-12-2026, usuario) el revés cargado NO alterna con backhand-power-alt (SAMURAI: solo el sprite de siempre) */
  noBackhandAlt = false;
  /** (cambio 828) rival del tutorial: suelta la pelota en el frame 2 del saque y el resto de la subida dura `tossRiseS` */
  private tossRelease?: () => void;
  private tossRiseS = 0;
  private fireTossRelease() {
    const cb = this.tossRelease;
    this.tossRelease = undefined;
    if (!cb) return;
    cb();
    const info = this.serveClip().info;
    const left = Math.max(1, this.geo.serveWait - 1); // frames que faltan hasta el de espera (2 -> 3)
    this.sprite.anims.timeScale = Phaser.Math.Clamp(left / info.fps / Math.max(0.05, this.tossRiseS), 0.1, SERVE_TOSS_SPEED);
  }
  /** estirada: lado y si ya va la recuperaciÃ³n */
  private diveSide = 1;
  private recovering = false;
  /** (17-11-2026) estirada que termina TENDIDO (no se levanta): BOLA DE ENERGÍA */
  private diveHold = false;
  private looseRacket?: Phaser.GameObjects.Image;
  private looseAt = -1;
  /** sin raqueta (ULTI recibida, raqueta en el suelo): reposo y carrera usan idle-nr / run-nr si la hoja los trae */
  private noRacket = false;
  /** ¡A LAS ESTRELLAS!: frame (0-based) del clip ulti-hit en el que se congela mientras sale volando; -1 = nada */
  private launchHold = -1;
  /** ancla y escala de antes del clip del pelotazo de un pack sin conectar (las devuelve resetPose) */
  private launchRestore: { ox: number; oy: number; sx: number; sy: number } | null = null;

  /**
   * ¡A LAS ESTRELLAS! (sale volando por un ESPECIAL sin raqueta): el pelotazo recibido de la ULTI completa (fila 2 de la
   * hoja de la ULTI) desde el frame 3 hasta el 5, y se queda en el 5 mientras vuela girando. false = sin esa hoja.
   */
  launchPose(): boolean {
    const only = LAUNCH_ONLY[this.id];
    if ((!this.v2 || !this.ur('ulti-hit')) && only && this.scene.anims.exists(only.key)) {
      // pack sin conectar (Mai rival): su clip del pelotazo con su ancla y escala; resetPose las devuelve
      this.launchRestore = { ox: this.sprite.originX, oy: this.sprite.originY, sx: this.sprite.scaleX, sy: this.sprite.scaleY };
      this.stopShake();
      this.stopLean();
      this.sprite.setFlipX(false);
      this.state = 'stun';
      this.looseAt = -1;
      this.launchHold = 4;
      this.sprite.anims.timeScale = 1;
      this.sprite.setOrigin(only.inf.origin.x, only.inf.origin.y).setScale(CHAR_UNITS_H / only.inf.standHeight);
      this.sprite.y = 0;
      this.sprite.play({ key: only.key, startFrame: 2 });
      return true;
    }
    if (!this.v2 || !this.ur('ulti-hit')) return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'stun';
    this.looseAt = -1;
    this.launchHold = 4;
    this.sprite.anims.timeScale = 1;
    this.playClip(ultiKey('ulti-hit', this.P.key), 2);
    return true;
  }
  /** Recogiendo la raqueta: aviso cuando el clip empieza a dibujarla (frame pickupGrab). */
  private onGrab?: () => void;
  /** existe el clip de la ULTI completa `a` en este pack */
  private ur(a: UltiAnim) {
    return !!this.pk && !!this.P.inf.animations[a] && this.scene.anims.exists(ultiKey(a, this.P.key));
  }

  /** juego de hojas v2 de este personaje (nxo de espaldas / nxo de frente); undefined = hojas antiguas */
  private readonly pk?: Pack;
  private get P(): Pack {
    return this.pk ?? PACKS.nxo;
  }
  private xk(a: ExtraAnim) {
    return extraKey(a, this.P.key);
  }
  private xr(a: ExtraAnim) {
    return this.scene.anims.exists(extraKey(a, this.P.key));
  }
  private hk(a: HitAnim) {
    return hitKey(a, this.P.key);
  }
  private sk(a: SpecialAnim) {
    return specialKey(a, this.P.key);
  }
  private mk(a: MoveAnim) {
    return moveKey(a, this.P.key);
  }
  private specialOk() {
    return this.scene.textures.exists(this.sk('smash-power'));
  }
  private moveOk() {
    return this.scene.textures.exists(this.mk('brake-turn')) && this.scene.anims.exists(this.mk('brake-turn'));
  }
  private readonly cfg: SheetCfg;
  /** usa los golpes rehechos (hoja 1b) en vez de los de la hoja original */
  private readonly hits: boolean;
  private k(a: NxoAnim) {
    return spriteKey(this.id, a);
  }
  /** clip de golpe: el de la hoja 1b si estÃ¡; si no, el de la hoja original (las versiones potentes caen en la normal) */
  private clip(a: HitAnim): { key: string; info: AnimInfo } {
    if (this.hits) return { key: this.hk(a), info: this.P.hits.animations[a] };
    const base: NxoAnim = a === 'forehand-power' ? 'forehand' : a === 'backhand-power' ? 'backhand' : a;
    return { key: this.k(base), info: A(this.id)[base] };
  }
  /** fotogramas clave (guardia, espera del saque, inicio del remate) de la hoja de golpes en uso */
  private get geo() {
    return this.hits ? this.P.hits : this.cfg;
  }
  /**
   * Frame de la pose de espera: normal (la derecha puede tener el suyo: `holdForehand`) o de CARGA (`holdPower`,
   * filas 3 y 4 = forehand-power / backhand-power). Ver nxo-hits.json.
   */
  private holdOf(side: 'forehand' | 'backhand', power = false): number {
    const h = this.hits ? (this.P.hits as { holdForehand?: number; holdPower?: number; holdPowerForehand?: number }) : undefined;
    if (power && side === 'forehand' && h?.holdPowerForehand !== undefined) return h.holdPowerForehand;
    if (power && h?.holdPower !== undefined) return h.holdPower;
    if (!power && side === 'forehand' && h?.holdForehand !== undefined) return h.holdForehand;
    return this.geo.hold;
  }
  /** ancla y alto de pie de la hoja de un clip (las hojas tienen celdas y escalas distintas) */
  private geoOf(key: string): { origin: { x: number; y: number }; standHeight: number } {
    if (key === infernoKey(this.P.key) || key.startsWith(`${this.P.key}-u-`)) return this.P.inf;
    if (key.startsWith(`${this.P.key}-special-`)) return this.P.special;
    if (key.startsWith(`${this.P.key}-hit-`)) return this.P.hits;
    if (key.startsWith(`${this.P.key}-move-`)) return this.P.move;
    if (key.startsWith(`${this.P.key}-x-`)) return this.P.extra;
    return this.cfg;
  }
  /** ajusta ancla y escala del sprite a la hoja de `key` (los pies quedan siempre en (0,0) y al mismo alto) */
  private fitTo(key: string) {
    const g = this.geoOf(key);
    const o = ORIGIN_OF.get(key) ?? g.origin; // celda propia de la animación (si la trae)
    this.sprite.setOrigin(o.x, o.y);
    this.sprite.setScale((CHAR_UNITS_H / g.standHeight) * this.clipSize(key));
  }

  private clipSize(key: string) {
    const correction = this.inMatch ? (MATCH_CORRECTION_OF.get(key) ?? 1) : 1;
    return (SCALE_OF.get(key) ?? 1) * (PACK_SIZE[this.P.key] ?? 1) * correction;
  }

  /** Convierte el ojo medido en la hoja de movimientos a la posición dibujada en cancha. */
  zoneEye(side: number) {
    const key = this.sprite.texture.key;
    const running = key === this.k('run');
    const flip = this.sprite.flipX;
    const matrix = this.sprite.getWorldTransformMatrix();
    if (this.id === 'gus' || this.id === 'gus-front') {
      const eyes = GUS_LATERAL_EYES[this.id];
      const frames = running ? eyes.run
        : key === this.xk('walk') ? eyes.walk
        : key === this.k('runstop') ? eyes.runstop
        : key === ultiKey('run-nr', this.P.key) ? eyes['run-nr']
        : undefined;
      const eye = frames?.[Number(this.sprite.frame.name)];
      if (eye) {
        const x = eye[0] - this.sprite.displayOriginX;
        const y = eye[1] - this.sprite.displayOriginY;
        const point = matrix.transformPoint(flip ? -x : x, y);
        return { x: point.x, y: point.y, side: flip ? -1 : 1 };
      }
    }
    const clip = this.cfg.animations[running ? 'run' : 'idle'];
    const cell = clip.cell ?? this.cfg.cell;
    const origin = clip.origin ?? this.cfg.origin;
    const idle = IDLE_EYES[this.id];
    const back = this.cfg.view === 'back';
    const eye = running ? RUN_EYES[this.id] : { x: (back ? side < 0 : side > 0) ? idle.right : idle.left, y: idle.y };
    const ratio = this.geoOf(key).standHeight / this.cfg.standHeight;
    const x = (eye.x - origin.x * cell.w) * ratio;
    const y = (eye.y - origin.y * cell.h) * ratio;
    const point = matrix.transformPoint(flip ? -x : x, y);
    return { x: point.x, y: point.y, side: running ? (flip ? -1 : 1) : side };
  }
  /** reproduce un clip ajustando el ancla (las hojas tienen celdas distintas) */
  private playClip(key: string, startFrame = 0) {
    this.fitTo(key);
    this.comboAdvanceTween?.remove();
    this.comboAdvanceTween = undefined;
    this.comboAdvance = 0;
    this.sprite.y = 0; // sin salto por cÃ³digo salvo en los clips que lo llevan (jumpAt)
    // sin deslizamiento por código salvo en la celebración de rodillas (slideAt)
    if (this.slide) {
      this.slide.remove();
      this.slide = undefined;
      if (!this.shake) this.sprite.x = 0;
    }
    this.sprite.play({ key, startFrame });
  }

  private slide?: Phaser.Tweens.Tween;
  comboAdvance = 0;
  private comboAdvanceTween?: Phaser.Tweens.Tween;
  /**
   * (18-11-2026, usuario) Celebración de rodillas (`point-cheer`): en los frames 3-5 (índices 2-4) se DESLIZA un poco de rodillas y al
   * levantarse (índices 6-7) vuelve a su sitio. Cada tramo dura un frame (suave, no a saltos).
   */
  private slideAt(key: string | undefined, frame: number) {
    if (key !== this.xk(POINT_CHEER)) return;
    const to = (CHEER_SLIDE[frame] ?? 0) * CHAR_UNITS_H;
    if (Math.abs(this.sprite.x - to) < 0.5) return;
    this.slide?.remove();
    const ms = 1000 / Math.max(1, (this.sprite.anims.currentAnim?.frameRate ?? 10) * this.sprite.anims.timeScale);
    this.slide = this.scene.tweens.add({ targets: this.sprite, x: to, duration: ms, ease: frame <= 4 ? 'Quad.easeOut' : 'Sine.easeInOut' });
  }

  /**
   * Salto por cÃ³digo del saque con efecto (hoja 2, fila 6): el dibujo no despega del suelo, asÃ­ que en los
   * frames 3-6 (Ã­ndices 2-5) se eleva el sprite en arco; pico en el impacto (frame 5, Ã­ndice 4).
   * El smash potenciado (fila 8) ya trae el salto DIBUJADO: no se suma otro.
   */
  private jumpAt(key: string | undefined, frame: number) {
    const jump = key === this.xk('serve-spin');
    const k = jump ? (JUMP_ARC[frame - 2] ?? 0) : 0;
    this.sprite.y = -k * JUMP_H;
  }
  /** hojas nuevas (sin volteos) y con las animaciones extra cargadas */
  private get v2() {
    // (17-11-2026) la marca es la estirada (todos los packs nuevos la traen); antes era `run-left`, que no se reproduce y las hojas
    // HD ya no dibujan (MAI de frente no la tiene)
    return !!this.pk && this.xr('dive-right');
  }
  /** volteo de carrera hacia la izquierda (la fila "run-left" de la hoja nueva corre a la derecha: se usa run volteado) */
  private flip(on: boolean) {
    this.sprite.setFlipX(on);
  }

  private flipMovement(key?: string) {
    // El paso lateral mantiene la guardia y la raqueta en su lado original
    // al salir del reposo hacia cualquiera de los dos lados.
    if (this.isWalkShort(key)) {
      this.flip(false);
      return;
    }
    if (LEFT_FACING_WALK_INTROS.has(this.id) && key === this.xk(WALK_INTRO)) {
      this.flip(this.runDir > 0);
      return;
    }
    // (18-12-2026, usuario: "ZAC en el 2v2 venía de la derecha caminando al revés") la caminata de ENTRADA siempre mira hacia donde va: en el 2v2
    // uno de cada lado entra desde la derecha (en el 1v1 todos entraban hacia la derecha y no se notaba). La raqueta en su mano solo en `walk`
    const keepsRacketHand = RIGHT_HANDED_WALKS.has(this.id) && key === this.xk('walk');
    this.flip(this.runDir < 0 && !keepsRacketHand);
  }

  constructor(private scene: Phaser.Scene, parent: Phaser.GameObjects.Container, private id: SpriteCharId = 'nxo', private inMatch = false) {
    this.cfg = CFGS[id];
    this.pk = PACKS[id];
    this.hits = !!this.pk && this.pk.hits.standHeight === this.cfg.standHeight && hitsReady(scene, this.pk);
    this.sprite = scene.add.sprite(0, 0, this.k('idle'), 0);
    // el ancla de la celda es (centro del cuerpo, suelo): los pies quedan en (0,0) del Character
    this.fitTo(this.k('idle'));
    parent.add(this.sprite);
    this.swoosh = scene.add.graphics().setVisible(false);
    parent.add(this.swoosh);
    this.sprite.on(Phaser.Animations.Events.ANIMATION_COMPLETE, (anim: Phaser.Animations.Animation) => this.onComplete(anim.key));
    this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, (_a: Phaser.Animations.Animation, f: Phaser.Animations.AnimationFrame) => this.onFrame(f));
    // (02-12-2026) solo si su animación de reposo existe y tiene cuadros (si no, la hoja nueva del personaje se encarga al refrescar)
    const idleAnim = scene.anims.get(this.k('idle'));
    if (idleAnim && idleAnim.frames.length) this.sprite.play(this.k('idle'));
  }

  // ------------------------------------------------------------ entradas (las llama Character)
  /**
   * `dirX`: componente lateral del movimiento en pantalla (>0 derecha, <0 izquierda, 0 = solo vertical).
   * Los sprites de carrera corren hacia la derecha: hacia la izquierda se voltean (flipX) SOLO al correr.
   */
  setMoving(m: boolean, dirX = 0, speedK?: number) {
    if (Math.abs(dirX) > 0.15) this.runDir = dirX > 0 ? 1 : -1;
    this.legacyMove = speedK === undefined;
    if (speedK !== undefined) this.speedK = speedK;
    this.moving = m && !this.chargeStill;
    this.refresh();
    // hojas nuevas: cambiar de lado corriendo cambia de clip (derecha â‡„ izquierda), sin volteo
    if (this.v2 && this.state === 'run' && this.sprite.anims.currentAnim?.key !== this.runKey()) this.enter('run');
    else if (this.state === 'run' || this.state === 'runstop') this.flipMovement(this.sprite.anims.currentAnim?.key);
    // carrera al ritmo de la velocidad real (sin patinar al ir despacio)
    if (this.state === 'run' && !this.legacyMove) {
      this.sprite.anims.timeScale = this.startupWalk === 'walk-short' && this.isWalkShort(this.sprite.anims.currentAnim?.key) ? WALK_SHORT.rate : runAnimRate(this.speedK);
    }
  }

  /**
   * Sprint del DASH. on: carrera de siempre (con raqueta) muy acelerada hacia `dirX` (0 = conserva el lado).
   * off con `land`: frenada de la hoja 4 que termina en guardia; sin `land` (cancelado): vuelve al reposo.
   * Si mientras tanto empezÃ³ un golpe (contacto normal, SMASH, INFERNO), el golpe manda y aquÃ­ no se toca nada.
   */
  setSprint(on: boolean, dirX = 0, land = false) {
    if (Math.abs(dirX) > 0.15) this.runDir = dirX > 0 ? 1 : -1;
    if (on) {
      if (this.state === 'victory' || this.state === 'serve') return;
      this.stopShake();
      this.stopLean();
      this.moving = false; // el sprint manda en la animaciÃ³n; al acabar, setMoving vuelve a decidir
      this.state = 'sprint';
      if (this.v2) {
        // El defensivo que corre usa la hoja normal de movimientos-2, tanto en jugador como en rival.
        this.playClip(this.k('run'));
        this.sprite.anims.timeScale = 1;
        this.flip(this.runDir < 0);
        return;
      }
      this.playClip(this.k('run'));
      this.sprite.anims.timeScale = SPRINT_RATE;
      this.flip(this.runDir < 0);
      return;
    }
    if (this.state !== 'sprint') return;
    // tras el sprint ya va lanzado: si sigue moviéndose, corre (sin los WALK_MS caminando de un arranque desde quieto)
    this.skipWalk = true;
    // la frenada de la hoja estÃ¡ dibujada corriendo hacia la derecha: con las hojas nuevas (sin volteo) solo se usa en ese sentido
    if (land && !!this.pk && this.moveOk()) {
      this.state = 'land';
      this.landDone = false;
      // el clip frena corriendo hacia la derecha: hacia la izquierda se voltea (solo hojas antiguas)
      this.flip(this.runDir < 0);
      this.playClip(this.mk('brake-turn'), this.P.move.landFrom);
      this.sprite.anims.timeScale = this.P.move.landRate;
      return;
    }
    this.state = 'idle';
    this.refresh();
    if (this.state === 'idle') this.enter('idle');
  }

  /**
   * INFERNO DRIVE, concentraciÃ³n: pose de espera congelada (frame `hold` de su hoja, raqueta atrÃ¡s en la mano derecha,
   * mano izquierda seÃ±alando). Sin volteo. false = sin hoja (el llamador usa la guardia de siempre).
   */
  infernoHold(): boolean {
    if (!this.pk || !infernoReady(this.scene, this.P.key) || this.state === 'victory') return false;
    this.stopShake();
    this.stopLean();
    this.state = 'inferno';
    this.infernoSince = performance.now();
    this.swingInferno = false;
    this.sprite.anims.stop();
    this.sprite.anims.timeScale = 1;
    this.sprite.setFlipX(false);
    this.fitTo(infernoKey(this.P.key)); // su hoja tiene otra celda y otra escala
    this.sprite.setTexture(infernoKey(this.P.key), this.P.inf.hold);
    return true;
  }
  /**
   * (21-11-2026, usuario) Muestra UN fotograma fijo de la hoja de la ULTI (inferno-swing), sin animar: la demo de ZONA de la Tienda usa el 4 (índice 3).
   * false = sin hoja (el llamador deja la pose de siempre).
   */
  showInfernoFrame(frame: number): boolean {
    if (!this.pk || !infernoReady(this.scene, this.P.key)) return false;
    this.stopShake();
    this.stopLean();
    // estado 'inferno': sin esto, cada refresh (p. ej. al fijar acing) vuelve a poner el reposo y el frame fijo se pierde
    this.state = 'inferno';
    this.infernoSince = performance.now();
    this.swingInferno = false;
    this.sprite.anims.stop();
    this.sprite.anims.timeScale = 1;
    this.sprite.setFlipX(false);
    this.fitTo(infernoKey(this.P.key));
    this.sprite.setTexture(infernoKey(this.P.key), frame);
    return true;
  }

  /** INFERNO DRIVE: Ãºltimo fotograma de preparaciÃ³n, unos ms antes del contacto (la pose sigue congelada, solo cambia el frame). */
  infernoPre() {
    if (this.state === 'inferno') this.sprite.setFrame(this.P.inf.preStrike);
  }

  /** INFERNO DRIVE sin golpe (cancelado o descartado): sale de la pose de espera. */
  infernoRelease() {
    if (this.state !== 'inferno') return;
    this.state = 'idle';
    this.sprite.setAngle(0);
    this.sprite.anims.timeScale = 1;
    this.refresh();
    if (this.state === 'idle') this.enter('idle');
  }

  /** Se soltÃ³ el joystick corriendo rÃ¡pido: la prÃ³xima parada muestra la frenada (runstop). */
  skid() {
    this.skidArmed = true;
  }

  /**
   * Cambio de sentido lateral corriendo: frenada con polvo y giro (hoja 4). `newDir`: lado al que va
   * ahora (1 derecha, -1 izquierda). Solo NXO de espaldas con la hoja cargada; si no, volteo de siempre.
   */
  brakeTurn(newDir: number) {
    if (this.legacyMove || !this.pk || !this.moveOk()) return;
    if (this.state !== 'run' && this.state !== 'runstop') return;
    this.runDir = newDir >= 0 ? 1 : -1;
    // hojas nuevas (sin volteo): el giro dibujado va de derecha a izquierda; al revÃ©s, cambio de carrera directo
    this.state = 'turn';
    this.turnDone = false;
    this.skidArmed = false;
    // el clip va de derecha a izquierda: hacia la derecha se voltea (solo hojas antiguas)
    this.flip(this.runDir > 0);
    this.sprite.anims.timeScale = this.P.move.turnRate;
    this.playClip(this.mk('brake-turn'));
  }

  /** (09-12-2026) ¿cargando con la pose de la DERECHA (forehand-power, golpes-3)? (el aro de la carga se corre a la izquierda) */
  chargingForehand(): boolean {
    return this.charging && this.facing > 0;
  }

  setCharging(on: boolean) {
    const changed = this.charging !== on;
    this.charging = on;
    if (on && this.state === 'turn') this.turnDone = true; // cargar corta el giro: guardia al momento
    // durante el sprint del DASH el jugador no puede cargar: solo INFERNO DRIVE pide la guardia aquÃ­ â†’ manda INFERNO
    if (on && (this.state === 'sprint' || this.state === 'land')) {
      this.landDone = true;
      this.state = 'idle';
    }
    this.refresh();
    if (changed && this.state === 'hold') this.enterHold(); // ya estaba en guardia: pasa de la pose de espera a la de carga (o al reves)
  }

  /** pose de CARGA quieta (ver chargeStill): la pide RivalAgilityCtl al activar su COMBO y la suelta al golpear */
  setChargeStill(on: boolean) {
    if (this.chargeStill === on) return;
    this.chargeStill = on;
    if (on) this.moving = false;
    this.setCharging(on);
    if (on && this.state === 'hold') this.enterHold();
  }

  /**
   * (16-12-2026, usuario) DEFENSIVO SAMURAI: mientras crece el aro, el REVÉS FUERTE (golpes-4) QUIETO en su cuadro 4 (índice 3), aunque
   * viniera corriendo. Si ya está ahí no hace nada; al soltarse la cinemática la animación sigue desde ese cuadro.
   */
  pinSamuraiFrame() {
    const { key } = this.clip('backhand-power');
    const FRAME = 3;
    if (this.sprite.anims.currentAnim?.key !== key || (this.sprite.anims.currentFrame?.index ?? 0) - 1 !== FRAME) {
      this.stopShake();
      this.stopLean();
      this.sprite.setFlipX(false);
      this.playClip(key, FRAME);
    }
    if (!this.sprite.anims.isPaused) this.sprite.anims.pause();
  }

  /** (25-11-2026, usuario) tutorial: congela la pose actual (sin el temblor de la carga ni avanzar la animación) */
  freezePose() {
    this.stopShake();
    if (this.sprite.anims.isPlaying) this.sprite.anims.pause();
  }

  /** (16-12-2026) suelta freezePose: la animación sigue desde el cuadro en que quedó */
  resumePose() {
    if (this.sprite.anims.isPaused) this.sprite.anims.resume();
  }

  /** La pelota viene hacia el jugador y estÃ¡ cerca: ponerse en guardia con la raqueta atrÃ¡s. */
  setReady(on: boolean) {
    if (on === this.ready) return;
    this.ready = on;
    this.refresh();
  }

  holdComboCharge(kind: 'precision' | 'strength' | 'spin'): boolean {
    const anim = kind === 'precision' ? 'combo-precision-hold' : 'combo-passive';
    const frame = kind === 'precision' ? 0 : this.P.extra.animations['combo-passive']?.comboHold;
    if (frame === undefined || !this.v2 || !this.xr(anim) || this.state === 'victory') return false;
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'remate';
    this.sprite.anims.timeScale = 1;
    this.playClip(this.xk(anim), frame);
    this.freezePose();
    this.comboHoldKind = kind;
    return true;
  }
  /** (17-12-2026) pasiva del COMBO que dejó la pose quieta (holdComboCharge): el golpe de EFECTO sostiene sus cuadros 6 y 7 (COMBO_SPIN_HOLD_MS) */
  private comboHoldKind?: 'precision' | 'strength' | 'spin';
  private comboSpinSwing = false;
  private comboFrameHold?: Phaser.Time.TimerEvent;

  /**
   * (17-12-2026, usuario: "si le devuelven la pelota antes (p. ej. con el DEFENSIVO) debe cancelar el sprite del COMBO y volver para responder; es
   * prioridad devolver") el rival ya devolvió: el golpe del COMBO (combo-passive de EFECTO o FUERZA, ya golpeado) suelta su pose y sus cuadros
   * sostenidos y vuelve al reposo o a correr. Antes no se podía cortar hasta el final del clip (advancingCombo) y respondía congelado.
   */
  cancelComboPose() {
    if (this.state !== 'swing' || !this.swingHitDone || this.sprite.anims.currentAnim?.key !== this.xk('combo-passive')) return;
    this.comboFrameHold?.remove();
    this.comboFrameHold = undefined;
    this.comboSpinSwing = false;
    this.swingInterruptible = true;
    this.enter('idle');
    this.refresh();
  }

  releaseComboCharge() {
    const key = this.sprite.anims.currentAnim?.key;
    if (key === this.xk('combo-precision-hold') || key === this.xk('combo-passive')) this.releaseRemate();
  }

  setFacing(f: number) {
    this.facing = f >= 0 ? 1 : -1;
    if (this.state === 'hold') this.enterHold(); // cambia de forehand a backhand sin soltar la pose
  }

  /**
   * Golpe: derecha / revÃ©s segÃºn el lado de la pelota; remate (smash) si es alto o es el SMASH.
   * `power`: tiro cargado o SMASH (golpe mÃ¡s marcado). Devuelve los ms hasta el frame visual de
   * impacto, para que la escena sincronice el destello (la fÃ­sica NO se retrasa).
   */
  /** `chargePose`: el golpe arranca SIEMPRE en su pose de carga (frame 4 de las filas 3-4), venga de correr o de la guardia */
  /** (09-12-2026) el próximo swing arranca en el cuadro 1 (swingFull) */
  private swingFromStart = false;
  /** Derecha fuerte (forehand-power, golpes-3) entera desde el cuadro 1, aunque otro golpe siga en curso (peloteo de la BOLA DE ENERGÍA). */
  swingFull(): number {
    if (this.state === 'swing') this.swingInterruptible = true; // el golpe anterior cede: cada pelota tiene su golpe
    if (this.state === 'inferno' || this.state === 'remate') this.state = 'idle';
    const was = this.facing;
    this.facing = 1;
    this.swingFromStart = true;
    try {
      return this.swing(false, true);
    } finally {
      this.swingFromStart = false;
      this.facing = was;
    }
  }

  swing(overhead: boolean, power = false, special = false, volley = false, chargePose = false, comboStroke = false, rivalRemateFall?: () => void, forehandSpecial = false, forcedAlternate?: boolean): number {
    if (this.state === 'victory') return 0;
    if (this.state === 'serve') {
      // el saque ya está en marcha: asegurar que termina el golpe. serveRelease (no releaseServe): si aún está en el
      // LANZAMIENTO pasa al clip del golpe; antes se quedaba en el clip del lanzamiento, ocupado para siempre (rival en
      // red: su saque llega por game:hit sin pasar por serveRelease). (Claude, 12-11-2026)
      this.serveRelease();
      this.serveContact(); // (cambio 821) el golpe ya ocurrió (rival en red): al frame de impacto
      return 0;
    }
    if (this.state === 'swing' && !this.swingInterruptible) return 0;
    const wasHold = this.state === 'hold' || this.scene.time.now - this.lastHoldAt < 150;
    // (03-12-2026, usuario; docs/ANALISIS-PRECISION-GOLPES.md C1/P3) DE FRENTE el revés dibujado toca la pelota a la IZQUIERDA de la pantalla,
    // igual que la derecha: con la pelota a la DERECHA (facing > 0) no podía verse el contacto. Ahí va la DERECHA EN ESPEJO (raqueta a la
    // derecha de la pantalla); con la pelota a la izquierda, la derecha normal. De espaldas, como siempre.
    const front = this.cfg.view === 'front';
    // (cambio 846) forceBackhand: el revés aunque sea de frente (tutorial nivel 1, P1: su pose de carga de revés y el golpe con el mismo)
    const side = this.forceBackhand ? 'backhand' : front ? 'forehand' : this.facing > 0 ? 'forehand' : 'backhand';
    const mirror = !this.forceBackhand && front && this.facing > 0;
    // normal: derecha = hoja 2 fila 1 (forehand), reves = fila 2 (backhand). Cargado: fila 3 (forehand-power) / fila 4 (backhand-power),
    // cada una con su propia pose de carga (holdPower)
    const anim: HitAnim = overhead ? 'smash' : power ? (side === 'forehand' ? 'forehand-power' : 'backhand-power') : side;
    const holdFrame = this.holdOf(side, power && !overhead);
    // ataque especial SMASH: remate con salto (hoja propia) si existe para este personaje
    // INFERNO DRIVE: viene de su pose de espera (infernoHold) â†’ clip propio, solo para este golpe
    const inferno = this.state === 'inferno' && infernoReady(this.scene, this.P.key);
    this.swingInferno = inferno;
    const useSpecial = !inferno && special && overhead && !!this.pk && this.specialOk();
    // volea en la red: clip 'volley' de las hojas nuevas (hoja 4, fila 5) si estÃ¡ cargado
    const volleyInfo = this.P.extra.animations.volley;
    const useVolley = !inferno && !useSpecial && volley && !overhead && this.v2 && this.xr('volley') && !!volleyInfo;
    // Precisión sustituye la carga visual y continúa con la derecha cargada original.
    const precisionRelease = comboStroke && !inferno && !useSpecial && this.state === 'remate' && this.sprite.anims.currentAnim?.key === this.xk('combo-precision-hold');
    const comboInfo = comboStroke && !inferno && !useSpecial && !precisionRelease && this.v2 && this.xr('combo-passive') && !this.xr('combo-block')
      ? this.P.extra.animations['combo-passive']
      : undefined;
    // (15-12-2026, usuario) REVÉS ALT del rival de frente: cargando fuerte / ESPECIAL con la pelota a la derecha de la pantalla (ni remate, ni volea, ni INFERNO, ni combo)
    const backAlt = power && !overhead && !inferno && !useVolley && !comboInfo && !precisionRelease && !useSpecial && !this.swingFromStart ? this.frontBackAlt(true) : null; // (swingFromStart = peloteo de la BOLA DE ENERGÍA: no se toca)
    const altInfo = this.P.hits.animations[ALT_FOREHAND];
    const altKey = hitKey(ALT_FOREHAND, this.P.key);
    const alternateForehand = !backAlt && this.hits && (anim === 'forehand-power' || (forcedAlternate && anim === 'backhand-power')) && forehandSpecial && !inferno && !useVolley
      && !!altInfo && this.scene.anims.exists(altKey);
    const useAlt = alternateForehand && (forcedAlternate ?? this.nextSpecialForehandAlt) && altInfo;
    if (alternateForehand && forcedAlternate === undefined) this.nextSpecialForehandAlt = !this.nextSpecialForehandAlt;
    const altBackhandInfo = this.P.hits.animations[ALT_BACKHAND];
    const altBackhandKey = hitKey(ALT_BACKHAND, this.P.key);
    const useBackhandAlt = this.hits && !this.noBackhandAlt && anim === 'backhand-power' && !inferno && !useVolley && !!altBackhandInfo
      && this.scene.anims.exists(altBackhandKey) && Math.random() < 0.5;
    const { key, info } = backAlt ?? (useBackhandAlt ? { key: altBackhandKey, info: altBackhandInfo } : useAlt ? { key: altKey, info: useAlt } : inferno
      ? { key: infernoKey(this.P.key), info: this.P.inf.animations['inferno-swing'] }
      : useSpecial
        ? { key: this.sk('smash-power'), info: this.P.special.animations['smash-power'] }
        : precisionRelease
          ? this.clip('forehand-power')
          : comboInfo
            ? { key: this.xk('combo-passive'), info: comboInfo }
            : useVolley && volleyInfo
              ? { key: this.xk('volley'), info: volleyInfo }
              : this.clip(anim));
    const geo = this.geo;
    // desde la preparaciÃ³n se continÃºa justo despuÃ©s; sin ella se arranca EN la preparaciÃ³n (se ve la raqueta atrÃ¡s)
    // ESPECIAL (cinemática): se congela en la pose de carga (frame 4) aunque viniera corriendo o de la guardia
    const comboStart = comboInfo?.comboHold === undefined ? 0 : comboInfo.comboHold + 1;
    const start = backAlt ? (chargePose ? 0 : wasHold ? BACK_ALT.holdFrame + 1 : BACK_ALT.holdFrame) : useAlt || this.swingFromStart ? 0 : rivalRemateFall ? 4 : precisionRelease ? this.holdOf('forehand', true) + 1
      : inferno ? this.P.inf.strikeFrom : useSpecial ? this.P.special.start : comboInfo ? comboStart : useVolley ? 1 : overhead ? geo.smashStart : chargePose ? holdFrame : wasHold ? holdFrame + 1 : holdFrame;
    const impact = inferno ? this.P.inf.impact : Math.max(start, info.impact ?? start + 2);
    this.stopShake();
    this.stopLean();
    const plain = !inferno && !useSpecial && !precisionRelease && !comboInfo && !useVolley && !overhead && !backAlt; // el revés ALT del rival ya viene dibujado hacia la derecha: sin espejo
    this.swingMirror = mirror && plain;
    this.sprite.setFlipX(this.swingMirror); // de espaldas nunca volteados; de frente, la derecha en espejo para la pelota a la derecha
    this.state = 'swing';
    this.comboSpinSwing = !!comboInfo && this.comboHoldKind === 'spin';
    this.comboHoldKind = undefined;
    this.comboFrameHold?.remove();
    this.comboFrameHold = undefined;
    this.swingImpact = impact;
    this.swingFrames = info.frames;
    this.swingPower = power;
    this.swingOverhead = overhead;
    this.swingBackAlt = !!backAlt;
    this.swingHitDone = false;
    this.swingInterruptible = false;
    this.impactHoldMs = backAlt ? BACK_ALT.impactHoldMs : 0; // revés ALT: el cuadro 6 (contacto) se queda 0,5 s
    this.rivalRemateFall = rivalRemateFall;
    this.followHold = useAlt ? 7 : rivalRemateFall ? 6 : -1;
    this.followHeld = false;
    this.followMs = useAlt ? SWING.altHoldMs : 0;
    // la velocidad sube lo justo para que el contacto llegue dentro de maxImpactMs aunque el golpe arranque lejos del impacto
    const maxImpactMs = (useAlt || backAlt) && chargePose ? 150 : SWING.maxImpactMs;
    const need = (impact - start) / (info.fps * (maxImpactMs / 1000));
    const accel = Math.max(power ? SWING.accelPower : SWING.accel, need);
    this.sprite.anims.timeScale = accel;
    const playing = this.sprite.anims.currentAnim;
    if (rivalRemateFall && playing?.key === key && this.sprite.anims.isPaused) {
      this.sprite.anims.resume(playing.frames[start]);
    } else {
      this.playClip(key, start);
    }
    const firstFrame = this.sprite.anims.currentFrame;
    if ((rivalRemateFall || comboInfo?.comboHold !== undefined) && start === impact && firstFrame && !this.swingHitDone) this.onFrame(firstFrame);
    return Math.min(maxImpactMs, ((impact - start) / (info.fps * accel)) * 1000);
  }

  /** El cuadro 4 se mantiene durante toda la pausa y pasa al 6 al golpear. */
  specialCineWindup() {
    const anims = this.sprite.anims;
    const clip = anims.currentAnim;
    const backAltKey = hitKey(ALT_BACKHAND, this.P.key);
    if (this.state !== 'swing' || (clip?.key !== hitKey(ALT_FOREHAND, this.P.key) && clip?.key !== backAltKey)) return undefined;
    const frameMs = 1000 / clip.frameRate;
    const durationMs = 3 * frameMs;
    return {
      durationMs,
      pose: (elapsedMs: number) => {
        const index = elapsedMs < 0 ? Math.floor((elapsedMs + durationMs) / frameMs) : 3;
        const pose = clip.frames[index];
        if (pose && anims.currentFrame !== pose) anims.pause(pose);
      },
      // revés ALT: sigue por el cuadro 5 y llega al 6 (los demás saltan directo al contacto)
      impact: () => anims.resume(clip.frames[clip.key === backAltKey ? this.swingImpact - 1 : this.swingImpact]),
    };
  }

  /**
   * REMATE del globo (cámara lenta): pose de preparación del remate con salto (clip smash-power en su frame de arranque,
   * raqueta arriba) congelada hasta el golpe; swing(…, special) sigue desde ese mismo frame. false = sin hoja.
   */
  remateHold(): boolean {
    if (this.state === 'victory') return false;
    const useSpecial = !!this.pk && this.specialOk();
    if (!useSpecial && !this.v2) return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'remate';
    this.sprite.anims.timeScale = 1;
    this.playClip(useSpecial ? this.sk('smash-power') : this.clip('smash').key, useSpecial ? this.P.special.start : this.geo.smashStart);
    this.sprite.anims.pause();
    return true;
  }

  /**
   * (04-12-2026, usuario) SUPER SMASH del jugador: pose quieta del clip smash-power en el cuadro `frame` (índice: 0 = de pie, 1 = se
   * agacha). La usa la preparación en el círculo antes de saltar; el salto sigue con remateHold (cuadro de arranque). false = sin hoja.
   */
  rematePose(frame: number): boolean {
    if (this.state === 'victory' || !this.pk || !this.specialOk()) return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'remate';
    this.sprite.anims.timeScale = 1;
    this.playClip(this.sk('smash-power'), frame);
    this.sprite.anims.pause();
    return true;
  }

  /**
   * (04-12-2026, usuario) alto de la cabeza de la raqueta sobre los pies en el cuadro de impacto del smash-power (cuadro 5), en
   * unidades del personaje (CHAR_UNITS_H = alto de pie). Medido en nxo-v2/smash-power: 237 px sobre el origen con alto de pie 190
   * (1,25); los demás siguen su misma secuencia. Sin hoja especial: el remate normal, alto de pie.
   */
  smashRacketContact(): RacketSpot {
    if (!this.pk || !this.specialOk()) return { dx: 0, z: CHAR_UNITS_H };
    const { standHeight, racketContact = { dx: 0, z: standHeight * 1.25 } } = this.P.special;
    const scale = CHAR_UNITS_H / standHeight * this.clipSize(this.sk('smash-power'));
    return { dx: racketContact.dx * scale, z: racketContact.z * scale };
  }

  /**
   * (18-11-2026, usuario) SALTO del remate: el clip del smash (smash-power) desde su PRIMER frame (se agacha y salta) y se CONGELA al llegar al
   * frame de arranque del golpe. El rival con hoja propia hace la preparación rápida y despega al llegar al cuadro 4.
   */
  remateJump(onTakeoff?: () => void, prepSpeed = 5): boolean {
    if (this.state === 'victory') return false;
    const useSpecial = !!this.pk && this.specialOk();
    if (!useSpecial && !this.v2) return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'remate';
    const quick = !!onTakeoff && useSpecial;
    this.sprite.anims.timeScale = quick ? prepSpeed : 1;
    const key = useSpecial ? this.sk('smash-power') : this.clip('smash').key;
    const hold = quick ? 3 : useSpecial ? this.P.special.start : this.geo.smashStart;
    this.playClip(key, 0);
    const onUpdate = (a: Phaser.Animations.Animation, f: Phaser.Animations.AnimationFrame) => {
      if (this.state !== 'remate' || a.key !== key) return void this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
      if (Number(f.textureFrame) >= hold) {
        this.sprite.anims.pause();
        this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
        onTakeoff?.();
      }
    };
    this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
    return true;
  }

  /** Diagnóstico (log de partidas en red): estado, clip y frame actuales del sprite. (Claude, 12-11-2026) */
  debugInfo(): { state: string; anim: string; frame: number; paused: boolean } {
    const a = this.sprite.anims;
    return { state: this.state, anim: a.currentAnim?.key ?? '', frame: Number(a.currentFrame?.textureFrame ?? -1), paused: a.isPaused };
  }

  /**
   * (21-11-2026, usuario) Congela el golpe EN CURSO en el frame `frame` (indice) de su seguimiento, despues del impacto: el personaje se queda
   * en esa pose (en el smash potenciado, el frame 7: raqueta a la izquierda) hasta releaseFollowThrough. Hay que llamarlo DESPUES de swing().
   */
  /** (20-11-2026, usuario) El golpe EN CURSO se queda `ms` en su frame de impacto (el ESPECIAL: 0,8 s). Llamar DESPUÉS de swing(). */
  holdImpact(ms: number) {
    if (this.state !== 'swing' || this.swingHitDone) return;
    this.impactHoldMs = ms;
  }
  private impactHoldMs = 0;
  private rivalRemateFall?: () => void;

  /** El remate frontal continúa en el cuadro 5 al contacto y baja en el 7. */
  remateStrike(fall: () => void): number | undefined {
    if (this.state !== 'remate' || !this.pk || !this.specialOk()) return undefined;
    return this.swing(true, true, true, false, false, false, fall);
  }
  /** (03-12-2026) el golpe en curso es la derecha EN ESPEJO (rival de frente, pelota a la derecha de la pantalla) */
  swingMirror = false;
  /** (25-11-2026) diagnóstico de precisión de golpes (fx/hitDebug.ts, solo con dev.hitDebug): se llama al llegar al frame de impacto */
  onSwingImpact?: () => void;
  /** (25-11-2026) diagnóstico (fx/hitDebug.ts): punto del dibujo a `dx` (+ = derecha de la pantalla) y `z` (sobre los pies), en
   *  fracciones del alto de pie de la hoja del clip actual, en coordenadas de mundo (con la escala y el salto del sprite). */
  debugPoint(dx: number, z: number) {
    const st = this.geoOf(this.sprite.anims.currentAnim?.key ?? '').standHeight;
    const p = this.sprite.getWorldTransformMatrix().transformPoint(dx * st, -z * st);
    return { x: p.x, y: p.y };
  }

  /**
   * (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P8) ms que le faltan al golpe EN CURSO para llegar a su frame de impacto, con la
   * velocidad actual (la del clip y la global: cámara lenta). 0 = ya llegó o no hay golpe. Lo usa quien empezó el golpe ANTES del contacto.
   */
  msToImpact(): number {
    if (this.state !== 'swing' || this.swingHitDone) return 0;
    const a = this.sprite.anims;
    const frames = this.swingImpact - Number(a.currentFrame?.textureFrame ?? this.swingImpact);
    const rate = (a.currentAnim?.frameRate ?? 0) * a.timeScale * this.scene.anims.globalTimeScale;
    if (frames <= 0 || rate <= 0) return 0;
    return Math.min(SWING.maxImpactMs * 2.5, (frames / rate) * 1000);
  }

  holdFollowThrough(frame: number, ms = 0) {
    if (this.state !== 'swing' || this.sprite.anims.currentAnim?.key === hitKey(ALT_FOREHAND, this.P.key)) return;
    this.followHold = frame;
    this.followHeld = false;
    this.followMs = ms; // > 0: se suelta solo a los `ms` de quedar congelado
  }

  /** Suelta el congelado de holdFollowThrough: el clip sigue hasta el final y vuelve al reposo (o a lo que el personaje este haciendo). */
  releaseFollowThrough() {
    const held = this.followHeld;
    this.followHold = -1;
    this.followHeld = false;
    this.followTok++; // un temporizador pendiente ya no vale
    if (held && this.state === 'swing' && this.sprite.anims.isPaused) this.sprite.anims.resume();
  }

  /**
   * Suelta la pose del REMATE sin golpear (punto terminado, golpe al aire o remate del rival en red que no llegó a su
   * golpe). Sin esto el estado 'remate' queda ocupado y el personaje ya no anima la carrera. (Claude, 12-11-2026)
   */
  releaseRemate() {
    if (this.state !== 'remate') return;
    if (this.sprite.anims.isPaused) this.sprite.anims.resume();
    this.enter('idle');
    this.refresh();
  }

  /** Inicio del toque del saque (la pelota acaba de salir). El golpe llega con serveRelease(). */
  serve(kind: 'normal' | 'spin' = 'normal', tutorialRival = false, riseS?: number, onRelease?: () => void) {
    // (cambio 828) un lanzamiento anterior que no llegó a soltar: la pelota sale igual (nunca queda en la mano)
    const pending = this.tossRelease;
    this.tossRelease = undefined;
    pending?.();
    this.followHold = -1;
    this.followHeld = false;
    if (this.state === 'victory') return;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'serve';
    this.serveReleased = false;
    this.serveTok++; // un saque nuevo: el temporizador del anterior ya no vale
    this.serveHit = false;
    this.serveKind = kind;
    this.serveIdle = false;
    // la pelota ya va hacia arriba: el brazo llega rÃ¡pido a la pose de lanzamiento (frame serveWait)
    this.sprite.anims.timeScale = SERVE_TOSS_SPEED;
    // P1 tutorial: el rival usa exclusivamente nxo-rival-golpes-5 (`serve.webp`): frame 3 quieto,
    // después frame 4 hasta el contacto y frames 5-8 al golpear/caer. Nunca mezclarlo con `serve-toss`.
    // (18-12-2026) ya no hay clip `serve-toss` (el usuario borró sus hojas: 404 en la web): ningún personaje tiene lanzamiento propio
    this.tossing = false;
    if (tutorialRival && riseS && riseS > 0) {
      // (cambio 827-828, usuario) rival del tutorial: saque NORMAL desde el frame 1 a su ritmo; en el frame 2 suelta la pelota (onRelease) y el
      // paso al 3 dura la subida, así llega al 3 (espera) justo con la pelota arriba. onFrame lo deja ahí hasta serveRelease
      this.tossRiseS = riseS;
      this.tossRelease = onRelease;
      this.playClip(this.serveClip().key, 0);
      this.sprite.anims.timeScale = 1;
      if (this.geo.serveWait < 1) this.fireTossRelease(); // clip sin frame de soltar: sale en seguida
      return;
    }
    onRelease?.();
    if (this.P.noToss) {
      // sin clip de lanzamiento propio (rival NXO): arranca YA en el frame de la pelota en el aire (hoja 2, frame 3 =
      // serveWait) y espera ahí; al soltar sigue del 4 al final, con el impacto en el 5
      this.sprite.anims.timeScale = 1;
      this.playClip(this.serveClip().key, this.geo.serveWait);
      this.sprite.anims.pause();
      return;
    }
    this.playClip(this.serveClip().key);
  }

  /** golpe del saque: con efecto usa su propio clip (hojas nuevas) */
  private serveClip(): { key: string; info: AnimInfo } {
    const spin = this.P.extra.animations['serve-spin'];
    if (this.serveKind === 'spin' && this.v2 && this.xr('serve-spin') && spin) return { key: this.xk('serve-spin'), info: spin };
    return this.clip('serve');
  }

  /** La pelota estÃ¡ a punto de bajar a la altura de golpeo: soltar el clip para que impacte justo. */
  serveRelease() {
    if (this.state !== 'serve' || this.serveReleased) return;
    // (cambio 821, usuario) del frame de espera (3) al de la SUBIDA (4): se queda en el 4 mientras salta hasta arriba y pasa al de impacto (5)
    // justo en el contacto (serveContact, que llama la escena al golpear; si no llega, a los serveContactDelay s). Antes el clip seguía solo
    // a 12 fps desde el 3 y el contacto no caía en el frame del golpe.
    this.tossing = false;
    this.serveReleased = true;
    const { key, info } = this.serveClip();
    const rise = Math.min(this.geo.serveWait + 1, Math.max(0, (info.impact ?? this.geo.serveWait + 1) - 1));
    this.sprite.anims.timeScale = 1;
    this.playClip(key, rise);
    this.sprite.anims.pause();
    const tok = ++this.serveTok;
    this.scene.time.delayedCall(this.serveContactDelay() * 1000, () => {
      if (tok === this.serveTok) this.serveContact();
    });
  }

  /** (cambio 821) contacto del saque: el clip salta al frame de impacto (5) y sigue (6-7 cayendo, 8 al caer). Una vez por saque. */
  serveContact() {
    if (this.state !== 'serve' || !this.serveReleased || this.serveHit) return;
    this.serveHit = true;
    this.serveTok++;
    const { key, info } = this.serveClip();
    this.sprite.anims.timeScale = 1;
    this.playClip(key, Math.min(info.frames - 1, info.impact ?? this.geo.serveWait + 2));
  }

  /**
   * (cambio 820) true = el saque está PARADO a propósito (frame 3 esperando el golpe, o frame 4 subiendo hasta el contacto). Quien pause o
   * reanude los sprites desde fuera (p. ej. el tutorial del nivel 1) no debe soltarlo: lo avanzan serveRelease y serveContact.
   */
  serveHeld(): boolean {
    return this.state === 'serve' && !this.serveHit && !this.tossing;
  }

  /** Segundos que tarda la raqueta en llegar al contacto desde la pose de espera del saque. */
  serveContactDelay() {
    const a = this.serveClip().info, wait = this.geo.serveWait;
    return Math.max(0.04, ((a.impact ?? wait) - wait) / a.fps);
  }

  /**
   * Dónde está el centro del cordaje en el frame de impacto del saque en curso (medido sobre las tiras, ver
   * tools/build-moves.mjs): `z` = altura sobre los pies y `dx` = lado (+ = derecha de la pantalla), en unidades del
   * personaje. El saque con efecto suma el salto de `jumpAt` en el cuadro de impacto de su hoja.
   */
  serveRacket(): RacketSpot {
    const { key, info } = this.serveClip();
    const spin = key === this.xk('serve-spin');
    const r = this.P.hits.serveRacket[spin ? 'spin' : 'normal'];
    const jump = spin ? JUMP_H * (JUMP_ARC[(info.impact ?? 4) - 2] ?? 0) : 0;
    const size = this.inMatch ? this.clipSize(key) : 1;
    return { dx: r.dx * size, z: r.z * size + jump };
  }

  /**
   * Sacador quieto antes de lanzar: el reposo pasa a ser el bote de la pelota (hoja 4, fila 1). MoviÃ©ndose
   * no se bota (corre); al lanzar se va directo al lanzamiento.
   */
  setServeIdle(on: boolean) {
    if (on === this.serveIdle) return;
    this.serveIdle = on;
    if (this.state === 'idle') this.enter('idle');
  }

  /**
   * Pelota del bote sincronizada con la mano del clip (hoja 4, fila 1: de espaldas, la mano libre bota al lado
   * derecho de la imagen, junto a la raqueta). Devuelve su altura `z` y su desplazamiento lateral `dy` en
   * unidades del mundo, o null si no se estÃ¡ botando. La pelota la dibuja y mueve el juego; el sprite no la lleva.
   *   frames 1-2  en la mano (cintura) Â· 3 suelta Â· ~4,5 toca el suelo Â· 7 vuelve a la mano Â· 8 en la mano
   */
  serveBounceBall(): { z: number; dy: number } | null {
    const B = this.P.bounce;
    if (!B || this.state !== 'idle' || this.sprite.anims.currentAnim?.key !== this.xk('serve-bounce')) return null;
    const t = this.sprite.anims.getProgress() * B.frames.length; // 0..8 en "frames"
    const hand = (u: number) => {
      const i = Math.max(0, Math.min(B.frames.length - 1, Math.floor(u)));
      const j = Math.min(B.frames.length - 1, i + 1);
      const f = Math.max(0, Math.min(1, u - i));
      return B.frames[i] + (B.frames[j] - B.frames[i]) * f; // px sobre los pies
    };
    let px: number;
    if (t < B.release) px = hand(t) - B.palm;
    else if (t < B.ground) {
      const h0 = hand(B.release) - B.palm;
      const k = (t - B.release) / (B.ground - B.release);
      px = h0 * (1 - k * k); // cae acelerando
    } else if (t < B.catch) {
      const h1 = hand(B.catch) - B.palm;
      const k = (B.catch - t) / (B.catch - B.ground);
      px = h1 * (1 - k * k); // sube frenando hasta la mano
    } else px = hand(t) - B.palm;
    return { z: Math.max(2, px * B.zPerPx), dy: B.handX * B.yPerPx };
  }

  // ------------------------------------------------------------ hojas nuevas: estiradas, aturdido, emotes
  /** Estirada hacia `side` (1 derecha, -1 izquierda) y recuperaciÃ³n. false = sin hoja (el llamador inclina el cuerpo). */
  /** `hold` (17-11-2026, BOLA DE ENERGÍA): se queda TENDIDO en el último frame de la estirada (con la raqueta), sin levantarse. */
  /**
   * (18-11-2026, usuario) DUELO EN LA RED: si está en una ESTIRADA, la deja CONGELADA en el cuadro del contacto (en el aire, con la raqueta
   * estirada hacia la pelota: DIVE_REACH) en vez del de tirado en el suelo. true = se congeló así; false = no estaba estirándose.
   */
  /** (14-12-2026) suelta la estirada congelada en su contacto (holdDiveReach) y sigue con su recuperación; true = estaba en una estirada */
  releaseDiveReach(): boolean {
    if (this.state !== 'dive') return false;
    if (this.sprite.anims.isPaused) this.sprite.anims.resume();
    return true;
  }
  holdDiveReach(): boolean {
    if (this.state !== 'dive' || this.recovering) return false;
    const key = this.xk(this.diveSide > 0 ? 'dive-right' : 'dive-left');
    if (!this.scene.anims.exists(key)) return false;
    this.playClip(key, DIVE_REACH);
    this.sprite.anims.pause();
    return true;
  }

  /**
   * (20-11-2026, usuario) ¿La hoja de esta estirada ya trae su propia levantada (cuadros 6-8 terminan en guardia)? Entonces se ve entera y
   * vuelve al reposo sin pasar por recover-*. Hoy: NXO de espaldas, estirada a la izquierda (nxo-movimientos-10 nueva).
   */
  /** clip de levantarse del lado de la estirada (NXO de espaldas ya no lo trae; Mai y los rivales sí): por eso el tipo se fuerza */
  private recoverKey(): string {
    return extraKey((this.diveSide > 0 ? 'recover-right' : 'recover-left') as ExtraAnim, this.P.key);
  }

  private diveSelfRecover(): boolean {
    return DIVE_SELF_RECOVER.has(this.P.key);
  }

  lunge(side: number, hold = false): boolean {
    if (!this.v2 || this.state === 'victory') return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'dive';
    this.diveSide = side >= 0 ? 1 : -1;
    this.recovering = false;
    this.diveHold = hold;
    this.sprite.anims.timeScale = 1;
    this.playClip(this.xk(this.diveSide > 0 ? 'dive-right' : 'dive-left'));
    return true;
  }

  /** Reproduce el clip acrobático de AGILIDAD; se pausa en el cuadro 6 para completar la figura. */
  comboAgility(toRight: boolean, speed = 1): boolean {
    if (!this.v2 || this.state === 'victory' || !this.xr('combo-agility')) return false;
    this.stopShake();
    this.stopLean();
    // La hoja original recorre pantalla de derecha a izquierda; hacia la derecha se refleja completa.
    this.sprite.setFlipX(toRight);
    // `emote` reproduce los ocho cuadros sin activar la recuperación automática de las estiradas normales.
    this.state = 'emote';
    const timed = this.comboAgilityTimedKey();
    const seq = COMBO_AGILITY_TIMING[this.P.key];
    if (timed && seq) {
      // (usuario) su secuencia (COMBO_AGILITY_TIMING): fluye hasta el cuadro sostenido y se queda ahí hasta golpear (releaseComboAgility)
      this.sprite.anims.timeScale = 1;
      this.playClip(timed);
      this.offAgilityHold();
      const holdIndex = seq.ms.indexOf(null) + 1; // índice de Phaser (desde 1) del cuadro sostenido; 0 = no sostiene
      const onFrame = (_a: Phaser.Animations.Animation, fr: Phaser.Animations.AnimationFrame) => {
        if (this.sprite.anims.currentAnim?.key !== timed) return this.offAgilityHold();
        if (fr.index !== holdIndex) return;
        this.offAgilityHold();
        this.sprite.anims.pause();
        if (seq.shake && !this.shake) this.shake = this.scene.tweens.add({ targets: this.sprite, x: { from: -2.2, to: 2.2 }, duration: 45, yoyo: true, repeat: -1 });
      };
      if (holdIndex > 0) {
        this.agilityHoldListener = onFrame;
        this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, onFrame);
      }
      return true;
    }
    this.sprite.anims.timeScale = speed;
    this.playClip(this.xk('combo-agility'));
    return true;
  }
  /** quita el aviso de "llegó al cuadro sostenido" de AGILIDAD (se pone en comboAgility) */
  private agilityHoldListener?: (a: Phaser.Animations.Animation, fr: Phaser.Animations.AnimationFrame) => void;
  private offAgilityHold() {
    if (this.agilityHoldListener) this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, this.agilityHoldListener);
    this.agilityHoldListener = undefined;
  }
  /** (usuario) ms desde que empieza el COMBO de AGILIDAD hasta su cuadro sostenido; null = este pack no tiene secuencia propia */
  comboAgilityReachMs(): number | null {
    const seq = COMBO_AGILITY_TIMING[this.P.key];
    if (!seq) return null;
    const hold = seq.ms.indexOf(null);
    return seq.ms.slice(0, hold < 0 ? seq.ms.length : hold).reduce<number>((a, b) => a + (b ?? 0), 0);
  }
  /** (usuario) ms desde que sale el golpe (releaseComboAgility: cuadro del contacto) hasta que termina la secuencia; null = sin secuencia propia */
  comboAgilityReleaseMs(): number | null {
    const seq = COMBO_AGILITY_TIMING[this.P.key];
    if (!seq) return null;
    return seq.ms.slice(seq.ms.indexOf(null) + 1).reduce<number>((a, b) => a + (b ?? 0), 0);
  }
  /** (usuario) el clip con la secuencia propia (COMBO_AGILITY_TIMING: cuadros y tiempos), creado una vez; null = este pack no la tiene */
  private comboAgilityTimedKey(): string | null {
    const seq = COMBO_AGILITY_TIMING[this.P.key];
    const base = this.xk('combo-agility');
    const src = seq && this.scene.anims.get(base);
    if (!seq || !src) return null;
    const key = `${base}-timed`;
    if (!this.scene.anims.exists(key)) {
      const order = seq.frames ?? src.frames.map((_f, i) => i);
      const frames = order.filter((i) => src.frames[i]).map((i, k) => ({ key: src.frames[i].textureKey, frame: src.frames[i].textureFrame, duration: seq.ms[k] ?? 0 }));
      this.scene.anims.create({ key, frames, frameRate: 1000, repeat: 0 });
      for (const m of [ORIGIN_OF, SCALE_OF, MATCH_CORRECTION_OF] as Map<string, unknown>[]) if (m.has(base)) m.set(key, m.get(base));
    }
    return key;
  }

  /** Congela AGILIDAD en el frame 6 mientras se completa la figura. */
  holdComboAgility() {
    const anims = this.sprite.anims;
    if (anims.currentAnim?.key === `${this.xk('combo-agility')}-timed`) return true; // (usuario) se sostiene solo, a su tiempo
    if (anims.currentAnim?.key !== this.xk('combo-agility')) return false;
    const frame = anims.currentAnim.frames[5];
    if (frame) anims.setCurrentFrame(frame);
    anims.pause();
    return true;
  }

  releaseComboAgility(): boolean {
    const anims = this.sprite.anims;
    const anim = anims.currentAnim;
    if (anim?.key === `${this.xk('combo-agility')}-timed`) {
      // (usuario) golpe: fuera el temblor y sigue desde el cuadro del CONTACTO (el siguiente al sostenido), justo ahora
      this.offAgilityHold();
      this.stopShake();
      const contact = anim.frames[(COMBO_AGILITY_TIMING[this.P.key]?.ms.indexOf(null) ?? 5) + 1];
      if (contact) anims.setCurrentFrame(contact);
      // (17-12-2026, usuario: "no se queda en el frame 6") setCurrentFrame NO reinicia el reloj del cuadro: quedaba el del sostenido (0 ms)
      // y el del contacto pasaba al siguiente en un cuadro. Se reinicia para que dure su tiempo (COMBO_AGILITY_TIMING)
      if (contact) {
        anims.accumulator = 0;
        anims.nextTick = contact.duration || anims.msPerFrame; // como Phaser (Animation.updateAndGetNextTick)
      }
      anims.timeScale = 1;
      anims.resume();
      return true;
    }
    if (anim?.key !== this.xk('combo-agility')) return false;
    if (anim.frames[6]) anims.setCurrentFrame(anim.frames[6]);
    anims.timeScale = 1;
    anims.resume();
    return true;
  }

  /**
   * (27-11-2026, usuario) La estirada en curso llega a su cuadro de CONTACTO (DIVE_REACH) justo en `sec` segundos: ajusta la velocidad del clip
   * (así el desplazamiento del cuerpo termina con el impacto del sprite).
   */
  lungeSync(sec: number) {
    if (this.state !== 'dive' || !(sec > 0)) return;
    const a = this.P.extra.animations[this.diveSide > 0 ? 'dive-right' : 'dive-left'];
    const fps = a?.fps ?? 18;
    this.sprite.anims.timeScale = Phaser.Math.Clamp(DIVE_REACH / fps / sec, 0.5, 3);
  }

  /**
   * Golpe de un ataque especial recibido: aturdido (`stunned`) o, con el INFERNO, recibir el impacto con la
   * raqueta saliendo volando (vuelve a la mano al acabar). Dura `ms`. false = sin hoja.
   */
  /** `throwRacket` = false: la mano queda vacía pero la raqueta suelta la dibuja MatchScene (cae en la cancha). */
  /**
   * (29-11-2026, usuario) EMPUJÓN DE LA ZONA: los cuadros 5 a 8 de su ESTIRADA A LA IZQUIERDA (hoja <pj>-movimientos-10 / -rival-movimientos-10:
   * se está LEVANTANDO, con la raqueta y sin las estrellas del aturdido), estirados a `ms`; luego sigue normal. Sin esa hoja: la frenada.
   */
  zoneShove(ms: number | null): boolean {
    if (!this.v2 || this.state === 'victory' || this.noRacketClips) return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'stun';
    if (this.xr('dive-left')) {
      const fps = this.P.extra.animations['dive-left']?.fps ?? 18;
      this.sprite.anims.timeScale = ms === null ? 1 : Phaser.Math.Clamp(4 / fps / (ms / 1000), 0.2, 2);
      this.playClip(this.xk('dive-left'), ZONE_SHOVE_GROUND_FRAME);
    } else {
      this.sprite.anims.timeScale = 0.6;
      this.playClip(this.k('runstop'));
    }
    if (ms === null) this.freezePose();
    else this.scene.time.delayedCall(ms, () => this.endBusy('stun'));
    return true;
  }

  /**
   * (09-12-2026, usuario) DEFENSIVO contra el ESPECIAL rival: antes del aturdido se ve que DEVUELVE. Pose de contacto con la pelota:
   * cuadros 1 a 4 de la derecha (golpes-1, forehand) o del revés (golpes-2, backhand), rápido y sin quedarse quieta. MatchScene encadena impactStun
   * tras `ms`; si nadie lo hace, vuelve sola a reposo.
   */
  impactContact(ms: number): boolean {
    if (!this.v2 || this.state === 'victory' || this.noRacket) return false;
    const front = this.cfg.view === 'front';
    const side: HitAnim = front ? 'forehand' : this.facing > 0 ? 'forehand' : 'backhand';
    const { key, info } = this.clip(side);
    if (!this.scene.anims.exists(key) || !info) return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(front && this.facing > 0); // de frente, la derecha en espejo para la pelota a la derecha (como swing)
    this.state = 'stun';
    this.looseAt = -1;
    // (09-12-2026, usuario: "tardó un poco; que haga los sprite hasta el frame 4 e inmediatamente el aturdido") recorre los cuadros 1 a 4
    // (índices 0-3) en `ms` y no pasa del 4: MatchScene arranca el aturdido justo al llegar
    const last = Math.min(3, info.frames - 1);
    this.sprite.anims.timeScale = Math.max(1, last / ((info.fps || 15) * Math.max(0.05, ms / 1000)));
    this.playClip(key, 0);
    const stopAt = (_a: Phaser.Animations.Animation, f: Phaser.Animations.AnimationFrame) => {
      if (f.index - 1 < last) return;
      this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, stopAt);
      if (this.sprite.anims.currentAnim?.key === key) this.sprite.anims.stop();
    };
    this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, stopAt);
    this.scene.time.delayedCall(ms + 50, () => this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, stopAt));
    this.scene.time.delayedCall(ms + 400, () => {
      if (this.state === 'stun' && this.sprite.anims.currentAnim?.key === key && !this.sprite.anims.isPlaying) this.endBusy('stun');
    });
    return true;
  }

  impactStun(kind: 'smash' | 'inferno', ms: number, throwRacket = true): boolean {
    if (!this.v2 || this.state === 'victory') return false;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'stun';
    this.sprite.anims.timeScale = 1;
    if (kind === 'inferno' && this.ur('ulti-hit')) {
      // hoja de la ULTI completa: recibe el pelotazo (ulti-hit) y encadena el aturdido sin raqueta (ulti-stun, en bucle)
      this.looseAt = throwRacket ? (this.P.inf.racketFree ?? 2) : -1;
      this.playClip(ultiKey('ulti-hit', this.P.key));
    } else if (kind === 'inferno' && this.xr('inferno-hit')) {
      this.looseAt = throwRacket ? 2 : -1; // desde el frame 3 la mano queda vacÃ­a: la raqueta sale volando
      this.playClip(this.xk('inferno-hit'));
    } else {
      this.looseAt = -1;
      this.playClip(this.xk('stunned'));
    }
    // (13-12-2026) un aturdido nuevo reemplaza al anterior: el fin del viejo no corta el nuevo (APOCALIPSIS: el del meteorito y luego el real)
    const tok = ++this.stunTok;
    this.scene.time.delayedCall(ms, () => tok === this.stunTok && this.endBusy('stun'));
    return true;
  }
  private stunTok = 0;

  /** (13-12-2026) quita la raqueta que tiró el propio dibujo (throwLooseRacket): la de la escena (MatchScene.loseRacket) toma su lugar */
  dropThrownRacket() {
    this.dropLooseRacket();
  }

  /** Resistencia del COMBO: sostiene la raqueta frente al golpe durante la recuperación. */
  comboBlock(ms: number): boolean {
    const info = this.P.extra.animations['combo-block'];
    if (!this.v2 || !info || !this.xr('combo-block') || this.noRacket || this.state === 'victory') return false;
    const key = this.xk('combo-block');
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'stun';
    this.looseAt = -1;
    this.sprite.anims.timeScale = 1;
    this.playClip(key);
    this.scene.time.delayedCall(Math.max(ms, 1000 * info.frames / info.fps), () => {
      if (this.sprite.anims.currentAnim?.key === key) this.endBusy('stun');
    });
    return true;
  }

  /** (usuario) termina YA el bloqueo de RESISTENCIA (tras devolver): vuelve a su movimiento normal */
  endComboBlock() {
    if (this.sprite.anims.currentAnim?.key === this.xk('combo-block')) this.endBusy('stun');
  }
  /** Tiempo hasta el primer cuadro de la ULTI recibida en el que ya no se dibuja la raqueta. */
  get racketReleaseMs() {
    const hit = this.P.inf.animations['ulti-hit'];
    if (!hit || !this.ur('ulti-hit')) return undefined;
    return Math.round(1000 * (this.P.inf.racketFree ?? 2) / hit.fps);
  }

  /**
   * Sin raqueta (ULTI recibida): mientras dure, el reposo es idle-nr y la carrera run-nr (volteada hacia la izquierda).
   * Golpes, saque y habilidades los bloquea MatchScene. Sin esos clips en la hoja (rival, Mai) no cambia nada.
   * `off` sin animación (fin del punto / colocarse para sacar).
   */
  setNoRacket(on: boolean) {
    if (on === this.noRacket) return;
    this.noRacket = on;
    if (!on && this.state === 'pickup') {
      this.onGrab = undefined;
      this.state = 'idle';
      this.sprite.anims.timeScale = 1; // (cambio 985)
    }
    if (this.state === 'idle' || this.state === 'run' || this.state === 'runstop') this.enter(this.state === 'run' ? 'run' : 'idle');
  }

  /**
   * Recoge la raqueta del suelo (clip pickup, una vez): en el frame `pickupGrab` el sprite sustituye a la del suelo (`onGrab`), al terminar
   * vuelve a tener raqueta y pasa al reposo normal. Devuelve la duración en ms, o 0 sin clip (quita el modo sin raqueta).
   */
  pickupRacket(onGrab?: () => void): number {
    if (!this.v2 || !this.ur('pickup') || this.state === 'victory') {
      this.setNoRacket(false);
      onGrab?.();
      return 0;
    }
    const info = this.P.inf.animations.pickup!;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'pickup';
    this.onGrab = onGrab;
    // (cambio 985, usuario) un poco más rápida (PICKUP_SPEED): la recogida se ve SIEMPRE, también con el DEFENSIVO pendiente
    this.playClip(ultiKey('pickup', this.P.key));
    this.sprite.anims.timeScale = PICKUP_SPEED;
    return Math.round((info.frames / info.fps / PICKUP_SPEED) * 1000);
  }

  /** El aturdido en curso ya trae las estrellas dibujadas (clips de la ULTI completa): la escena no pone las suyas. */
  get stunStarsDrawn() {
    const k = this.sprite.anims.currentAnim?.key;
    return this.state === 'stun' && (k === ultiKey('ulti-hit', this.P.key) || k === ultiKey('ulti-stun', this.P.key));
  }

  /** Recogiendo la raqueta (clip pickup en curso). */
  get pickingUp() {
    return this.state === 'pickup';
  }

  /** ReacciÃ³n al acabar un punto (ganado / perdido). Se corta sola al empezar el siguiente. */
  pointEnd(won: boolean, epic = false, force = false) {
    if (!this.v2 || this.state === 'victory') return;
    // (27-11-2026, usuario) tutorial nivel 6: el rival sin raqueta igual hace su reacción de punto perdido
    if (force) {
      if (this.state === 'stun') this.endBusy('stun');
      this.emote(this.pointAnim(won, epic));
      return;
    }
    // (18-11-2026, usuario: "tras el smash el rival no hizo el punto perdido") ATURDIDO por el golpe: la reacción queda pendiente y sale al
    // terminar el aturdimiento (endBusy); antes se perdía
    if (this.state === 'stun') {
      this.pendingPoint = won;
      return;
    }
    // sin raqueta (ULTI recibida, aún en el suelo): sus reacciones llevan raqueta; se queda en el reposo sin raqueta
    if (this.noRacketClips) return;
    this.emote(this.pointAnim(won, epic));
  }

  /** Clip de la reacción al punto: perdido = enojado (point-lost), triste (point-sad) o incrédulo (point-doubt), al azar entre los que trae el pack. */
  private pointAnim(won: boolean, epic = false): ExtraAnim {
    // ganado: la de siempre; PUNTO ÉPICO (devolvió ULTI / ESPECIAL o usó el DASH): de rodillas, "¡VAMOS!"
    if (won) return epic && this.xr(POINT_CHEER) ? POINT_CHEER : 'point-won';
    const opts: ExtraAnim[] = ['point-lost', ...[POINT_SAD, POINT_DOUBT].filter((a) => this.xr(a))];
    return opts[Math.floor(Math.random() * opts.length)];
  }

  /** (18-11-2026) reacción al punto que llegó mientras estaba aturdido (null = ninguna) */
  private pendingPoint: boolean | null = null;

  /** Texturas + último frame de las poses de victoria / derrota (para dibujarlas fuera del partido). */
  endPoses(): { victory: { key: string; frame: number }; defeat: { key: string; frame: number } } | null {
    // En las tarjetas del resultado todos miran a cámara, incluso el personaje que jugó de espaldas.
    const frontId = (this.id.endsWith('-front') ? this.id : `${this.id}-front`) as SpriteCharId; // el rival de <id> es <id>-front
    const frontPack = PACKS[frontId];
    const last = (k: string) => {
      const a = this.scene.anims.get(k);
      const frame = a?.getLastFrame();
      return frame && this.scene.textures.exists(k) ? { key: k, frame: Number(frame.textureFrame) } : null;
    };
    const idleKey = spriteKey(frontId, 'idle');
    const fallback = this.scene.textures.exists(idleKey) ? { key: idleKey, frame: 0 } : null;
    const victory = last(spriteKey(frontId, 'victory')) ?? fallback;
    const defeatClip = frontPack ? last(extraKey('defeat', frontPack.key)) : null;
    const defeat = defeatClip ?? fallback;
    if (frontId === 'zac-front' && defeatClip) return { victory: defeatClip, defeat: defeatClip };
    return victory && defeat ? { victory, defeat } : null;
  }

  /**
   * (Claude) Clips DE FRENTE para la pantalla de resultados (MatchEndScene): reposo en bucle, victoria y derrota, con el
   * ancla y el alto de pie de SU hoja, para dibujar a los dos personajes al mismo tamaño. Sin clip de derrota (p. ej. Mai
   * de frente, hoja antigua) se usa el reposo. Si solo existe la hoja de jugador, usa esos clips.
   */
  endClips(): { idle: EndClip; victory: EndClip; defeat: EndClip } | null {
    const endId = sheetFor(this.id, 'front') ?? this.id;
    const endPack = PACKS[endId];
    const cfg = CFGS[endId];
    const mk = (k: string, g: { origin: { x: number; y: number }; standHeight: number }): EndClip | null => {
      const a = this.scene.anims.get(k);
      const last = a?.getLastFrame();
      return last && this.scene.textures.exists(k) ? { key: k, last: Number(last.textureFrame), origin: ORIGIN_OF.get(k) ?? g.origin, standHeight: g.standHeight } : null;
    };
    const idle = mk(spriteKey(endId, 'idle'), cfg);
    if (!idle) return null;
    const victory = mk(spriteKey(endId, 'victory'), cfg) ?? idle;
    const defeat = (endPack ? mk(extraKey('defeat', endPack.key), endPack.extra) : null) ?? idle;
    return { idle, victory, defeat };
  }

  /** Derrota (partido perdido): queda en la Ãºltima pose. */
  defeat() {
    // MAI de FRENTE (hoja antigua, sin derrota propia): usa la de las tarjetas del resultado, a la misma altura de pie
    if (!this.v2 && !this.pk && this.id.startsWith('mai') && this.scene.anims.exists(MAI_DEFEAT.key)) {
      this.stopShake();
      this.stopLean();
      this.sprite.setFlipX(false);
      this.state = 'victory'; // misma regla: se queda en la última pose
      this.sprite.anims.timeScale = 1;
      this.sprite.setOrigin(0.5, 1).setScale(CHAR_UNITS_H / MAI_DEFEAT.stand);
      this.sprite.y = 0;
      this.sprite.play(MAI_DEFEAT.key);
      return;
    }
    if (!this.v2) return;
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'victory'; // misma regla: se queda en la Ãºltima pose
    this.sprite.anims.timeScale = 1;
    // perdió sin raqueta (la tiene en el suelo): reposo sin raqueta (ULTI completa, fila 4) en vez de la derrota con raqueta
    if (this.noRacketClips) {
      this.playClip(ultiKey('idle-nr', this.P.key));
      return;
    }
    this.playClip(this.xk('defeat'));
  }

  /** Clips sueltos de la hoja nueva (intro, saludo, espera activa, caminarâ€¦): una vez y vuelve al reposo. */
  /**
   * Reacción EXPRESS (DUELO RED): celebra o se lamenta (point-won / point-lost) acelerado, para que entre en el peloteo
   * en vivo sin frenar el juego. El siguiente golpe la corta.
   */
  quickReact(won: boolean) {
    if (!this.v2 || this.state === 'victory' || this.state === 'stun' || this.noRacketClips) return;
    this.emote(won ? 'point-won' : 'point-lost');
    if (this.state === 'emote') this.sprite.anims.timeScale = QUICK_REACT_SPEED;
  }

  emote(a: ExtraAnim) {
    if (!this.xr(a) || this.state === 'victory') return;
    if (this.noRacketClips) return; // las reacciones llevan raqueta: sin ella, se queda sin raqueta
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'emote';
    this.sprite.anims.timeScale = 1;
    this.playClip(this.xk(a));
  }

  /** (27-11-2026) termina ya el aturdido (tutorial nivel 6: sale a correr tras la pelota) */
  endStun() {
    this.endBusy('stun');
  }

  private endBusy(s: State) {
    if (this.state !== s) return;
    this.state = 'idle';
    this.dropLooseRacket();
    // (18-11-2026) el punto terminó mientras estaba aturdido: ahora su reacción (ganado / perdido)
    const pending = s === 'stun' ? this.pendingPoint : null;
    this.pendingPoint = null;
    if (pending !== null && !this.noRacketClips) {
      this.emote(this.pointAnim(pending));
      if ((this.state as State) === 'emote') return;
    }
    this.refresh();
    if (this.state === 'idle') this.enter('idle');
  }

  /** La raqueta sale despedida girando (imagen suelta, dentro del Character) y espera a volver a la mano. */
  private throwLooseRacket() {
    const racket = ensureLooseRacket(this.scene, this.id.replace(/-front$/, ''));
    this.dropLooseRacket();
    const parent = this.sprite.parentContainer;
    if (!parent) return;
    const k = CHAR_UNITS_H / 140;
    const r = this.scene.add.image(28 * k, -70 * k, racket).setScale(k * 1.1).setAngle(-30);
    parent.add(r);
    this.looseRacket = r;
    this.scene.tweens.add({ targets: r, x: 120 * k, duration: 520, ease: 'Quad.easeOut' });
    this.scene.tweens.add({ targets: r, y: -190 * k, duration: 260, ease: 'Quad.easeOut', yoyo: true, hold: 0 });
    this.scene.tweens.add({ targets: r, angle: 720 + 60, duration: 520, ease: 'Quad.easeOut' });
    // queda en el suelo, tumbada, hasta que se recupera
    this.scene.time.delayedCall(540, () => r.active && r.setAngle(80));
  }

  private dropLooseRacket() {
    if (!this.looseRacket) return;
    const r = this.looseRacket;
    this.looseRacket = undefined;
    this.scene.tweens.killTweensOf(r);
    this.scene.tweens.add({ targets: r, alpha: 0, scale: r.scale * 0.6, duration: 140, onComplete: () => r.destroy() });
  }

  /** Celebra de pie y conserva la pose final durante el resultado. */
  victory() {
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.state = 'victory';
    this.sprite.anims.timeScale = 1;
    this.playClip(this.k('victory'));
  }
  /** Vuelve a la pose neutra (nuevo punto: el jugador se recoloca). */
  resetPose() {
    this.rivalRemateFall = undefined;
    this.followHold = -1; // nuevo punto: sin golpe congelado
    this.followHeld = false;
    this.pendingPoint = null; // (18-11-2026) nuevo punto: la reacción pendiente ya no vale
    if (this.launchRestore) {
      const r = this.launchRestore;
      this.launchRestore = null;
      this.sprite.anims.resume();
      this.sprite.setOrigin(r.ox, r.oy).setScale(r.sx, r.sy);
    }
    this.stopShake();
    this.stopLean();
    this.sprite.setFlipX(false);
    this.moving = false;
    this.charging = false;
    this.ready = false;
    this.skidArmed = false;
    this.turnDone = true;
    this.landDone = true;
    this.tossing = false;
    this.recovering = false;
    this.dropLooseRacket();
    this.noRacket = false; // nuevo punto: la raqueta vuelve a la mano
    this.launchHold = -1;
    this.onGrab = undefined;
    this.state = 'idle';
    this.sprite.anims.timeScale = 1;
    this.enter('idle');
  }

  // ------------------------------------------------------------ interno
  private busy() {
    // la recuperaciÃ³n del golpe no bloquea: se puede salir a correr o volver a la guardia
    if (this.state === 'swing') return !this.swingInterruptible;
    if (this.state === 'turn') return !this.turnDone; // el giro se ve hasta quedar orientado
    if (this.state === 'sprint') return true; // lo controla el DASH (setSprint)
    if (this.state === 'land') return !this.landDone;
    if (this.state === 'stun') return true; // lo suelta endBusy al acabar el aturdimiento
    if (this.state === 'pickup') return true; // recogiendo la raqueta: lo suelta el final del clip
    if (this.state === 'remate') return true; // pose del REMATE: la suelta el golpe (swing)
    if (this.state === 'dive') return !this.recovering || !(this.moving || this.charging); // la recuperaciÃ³n se puede cortar
    if (this.state === 'emote') return !(this.moving || this.charging); // moverse corta la reacciÃ³n
    if (this.state === 'inferno') {
      if (performance.now() - this.infernoSince < INFERNO_HOLD_MAX_MS) return true; // lo controla INFERNO (infernoRelease)
      this.state = 'idle'; // red de seguridad: la cinemÃ¡tica no llegÃ³ a golpear
      return false;
    }
    return this.state === 'serve' || this.state === 'victory';
  }

  /** Elige el estado "de reposo" que corresponde a las banderas actuales. */
  private refresh() {
    if (this.busy()) return;
    // sin raqueta no hay pose de golpe (las de la hoja la llevan en la mano)
    const wantHold = (this.charging || this.ready) && !this.moving && !this.noRacketClips;
    if (this.moving && !this.charging) {
      if (this.state !== 'run') {
        // arranca caminando (WALK_MS) y luego corre; viniendo del DASH, corre directamente
        this.startupWalk = this.xr('walk-short') ? 'walk-short' : 'walk';
        this.runStartAt = this.skipWalk ? this.scene.time.now - this.walkMs() : this.scene.time.now;
        this.skipWalk = false;
        this.enter('run');
        // pasar a la carrera al cumplirse el tiempo (setMoving no se llama en cada fotograma)
        this.walkTimer?.remove();
        this.walkTimer = this.scene.time.delayedCall(this.walkMs() + 10, () => {
          if (this.state === 'run' && this.sprite.anims.currentAnim?.key === this.startupKey()) this.enter('run');
        });
      }
    } else if (wantHold) {
      if (this.state !== 'hold') this.enterHold();
    } else if (this.state === 'run') {
      // con inercia, la frenada animada solo tras soltar corriendo rÃ¡pido; un paso corto para en reposo
      // (hojas nuevas: la frenada estÃ¡ dibujada corriendo a la derecha; hacia la izquierda se para en reposo)
      const stop = this.legacyMove || this.skidArmed;
      this.enter(stop ? 'runstop' : 'idle');
    } else if (this.state === 'hold' || this.state === 'dive' || this.state === 'emote') {
      this.enter('idle');
    }
    // en la recuperaciÃ³n del golpe: si no hay nada que hacer, se deja terminar el clip
  }

  /** sin raqueta y con los clips de la ULTI completa (reposo y carrera sin raqueta) */
  private get noRacketClips() {
    return this.noRacket && this.ur('idle-nr') && this.ur('run-nr');
  }

  private enter(s: 'idle' | 'run' | 'runstop') {
    if (this.noRacketClips && s === 'runstop') s = 'idle'; // la frenada de la hoja lleva raqueta: sin ella, al reposo
    if (this.state === 'hold') this.lastHoldAt = this.scene.time.now;
    this.stopShake();
    this.stopLean();
    this.state = s;
    if (s === 'idle') this.skipWalk = false; // ya paró: el próximo arranque vuelve a caminar
    this.sprite.anims.timeScale = 1;
    if (s === 'runstop' && !this.legacyMove) this.sprite.anims.timeScale = 1.3; // la parada real dura ~50 ms: frenada mÃ¡s viva
    this.skidArmed = false;
    // solo la carrera (y su frenada) se voltea segÃºn la direcciÃ³n; el reposo mira siempre igual (hojas nuevas: nunca)
    const runKey = s === 'run' ? this.runKey() : undefined;
    if (s === 'run' && !this.legacyMove) this.sprite.anims.timeScale = this.isWalkShort(runKey) ? WALK_SHORT.rate : runAnimRate(this.speedK);
    if (s === 'run' || s === 'runstop') this.flipMovement(runKey);
    else this.flip(false);
    if (runKey) this.playClip(runKey);
    else if (s === 'idle' && this.noRacketClips) this.playClip(ultiKey('idle-nr', this.P.key));
    else if (s === 'idle' && this.serveIdle && this.v2 && this.P.bounce && this.xr('serve-bounce')) this.playClip(this.xk('serve-bounce'));
    else this.playClip(this.k(s));
  }

  /** instante en que empezÃ³ a moverse (para caminar al principio) */
  private runStartAt = 0;
  private walkTimer?: Phaser.Time.TimerEvent;
  /** Clip elegido al azar para el primer paso de NXO rival en cada arranque. */
  private startupWalk: 'walk' | 'walk-short' = 'walk';
  /** acaba de terminar un sprint del DASH: la próxima carrera no empieza caminando */
  private skipWalk = false;

  /** Sprint del DASH o su frenada todavía en curso (la escena no le pone la pose de carga encima). */
  get dashing() {
    return this.state === 'sprint' || (this.state === 'land' && !this.landDone);
  }

  /**
   * Clip de carrera. Hojas nuevas: los primeros WALK_MS de cada desplazamiento CAMINA (hoja 4, fila 3) y luego
   * corre; setMoving cambia de clip solo al pasar el tiempo (compara con runKey en cada fotograma).
   */
  /** Hasta cuándo (scene time) se camina en vez de correr: entrada al empezar el partido (walkFor). (Claude, 12-11-2026) */
  private walkUntil = 0;

  /** Camina (clip `walk`) en vez de correr durante `ms`, aunque se mueva más de WALK_MS: entrada a la cancha. */
  walkFor(ms: number) {
    this.walkUntil = this.scene.time.now + ms;
  }

  /**
   * (14-11-2026) Cuánto dura el ARRANQUE antes de correr: lo que dura su clip `walk` (NXO HD: saltitos de ajuste de
   * tenista, 8 frames a 40 fps = 0,2 s, una sola vez), como mucho WALK_MS.
   */
  private walkMs() {
    const w = this.P.extra.animations[this.startupWalk];
    const seq = this.walkShortSeq();
    if (w && this.startupWalk === 'walk-short' && seq) return Math.min(WALK_MS, (seq.length / (w.fps * WALK_SHORT.rate)) * 1000);
    if (w && this.startupWalk === 'walk-short' && !w.loop) return Math.min(WALK_MS, (Math.min(WALK_SHORT.frames, w.frames) / (w.fps * WALK_SHORT.rate)) * 1000);
    return w && !w.loop ? Math.min(WALK_MS, (w.frames / w.fps) * 1000) : WALK_MS;
  }

  /** (17-12-2026) cuadros del paso lateral hacia el lado de la carrera (WALK_SHORT_SEQ), o null si el pack no tiene secuencia propia */
  private walkShortSeq() {
    if (this.scene.anims.get(this.xk('walk-short'))?.frames.length !== WALK_SHORT_SEQ.frames) return null;
    return this.runDir < 0 ? WALK_SHORT_SEQ.left : WALK_SHORT_SEQ.right;
  }
  /** ¿es el paso lateral (el de la hoja o el de un lado)? */
  private isWalkShort(key?: string) {
    const base = this.xk('walk-short');
    return !!key && (key === base || key === `${base}-r` || key === `${base}-l`);
  }
  /**
   * clip del ARRANQUE: con secuencia propia (WALK_SHORT_SEQ), el paso lateral de ese lado (se crea la 1.ª vez con los cuadros de la hoja
   * y su misma ancla y escala); si no, el clip tal cual
   */
  private startupKey() {
    const base = this.xk(this.startupWalk);
    const seq = this.startupWalk === 'walk-short' ? this.walkShortSeq() : null;
    const src = seq && this.scene.anims.get(base);
    if (!seq || !src) return base;
    const key = `${base}-${this.runDir < 0 ? 'l' : 'r'}`;
    if (!this.scene.anims.exists(key)) {
      const fr = src.frames;
      this.scene.anims.create({ key, frames: [...seq].filter((i) => fr[i]).map((i) => ({ key: fr[i].textureKey, frame: fr[i].textureFrame })), frameRate: src.frameRate, repeat: 0 });
      const o = ORIGIN_OF.get(base);
      if (o) ORIGIN_OF.set(key, o);
      const sc = SCALE_OF.get(base);
      if (sc) SCALE_OF.set(key, sc);
      const mc = MATCH_CORRECTION_OF.get(base);
      if (mc) MATCH_CORRECTION_OF.set(key, mc);
    }
    return key;
  }

  private runKey() {
    // sin raqueta: carrera sin raqueta (dibujada hacia la derecha; enter / setMoving la voltean hacia la izquierda)
    if (this.noRacketClips) return ultiKey('run-nr', this.P.key);
    const now = this.scene.time.now;
    // (14-11-2026) ENTRADA a la cancha: caminata lenta y tranquila propia (`walk-intro`, sprites HD) si el pack la trae
    if (this.v2 && now < this.walkUntil && this.xr(WALK_INTRO)) return this.xk(WALK_INTRO);
    if (this.v2 && this.xr(this.startupWalk) && (now - this.runStartAt < this.walkMs() || now < this.walkUntil)) return this.startupKey();
    return this.k('run');
  }

  /**
   * (15-12-2026, usuario) el clip backhand-power-alt del rival de FRENTE, si toca: golpe cargado / ESPECIAL (power), pelota a la derecha de la pantalla (facing > 0),
   * sin SAMURAI (noBackhandAlt) y con la hoja cargada. De espaldas (jugador) sigue la alternancia de siempre.
   */
  private frontBackAlt(power: boolean): { key: string; info: AnimInfo } | null {
    if (this.cfg.view !== 'front' || !this.hits || !power || this.forceBackhand || this.noBackhandAlt || this.facing <= 0) return null;
    const info = this.P.hits.animations[ALT_BACKHAND];
    const key = hitKey(ALT_BACKHAND, this.P.key);
    return info && this.scene.anims.exists(key) ? { key, info } : null;
  }
  private enterHold() {
    const wasHold = this.state === 'hold';
    this.state = 'hold';
    // (15-12-2026, usuario) REVÉS CARGADO ALT del rival de frente: cuadros 1-3 y se queda en el 4 mientras dura la carga (si ya está así, no se reinicia)
    const backAlt = this.charging ? this.frontBackAlt(true) : null;
    if (backAlt) {
      this.sprite.setFlipX(false);
      if (!(wasHold && this.sprite.anims.currentAnim?.key === backAlt.key)) this.playBackAltCharge(backAlt.key);
      this.chargeFeel();
      return;
    }
    this.sprite.anims.stop();
    // (cambio 845, usuario) DE FRENTE la pose de carga es la de la DERECHA (en espejo con la pelota a la derecha), igual que el golpe de
    // swing(): antes cargaba de REVÉS (golpes-4) y golpeaba de derecha. De espaldas, como siempre (derecha o revés según el lado)
    const front = this.cfg.view === 'front';
    const side = this.forceBackhand ? 'backhand' : front || this.facing > 0 ? 'forehand' : 'backhand';
    this.sprite.setFlipX(!this.forceBackhand && front && this.facing > 0);
    // cargando: pose de carga de la fila de golpe cargado; con la pelota cerca (sin cargar): pose de espera del golpe normal
    const holdKey = this.clip(this.charging ? (side === 'forehand' ? 'forehand-power' : 'backhand-power') : side).key;
    this.fitTo(holdKey);
    this.sprite.setTexture(holdKey, this.holdOf(side, this.charging));
    this.chargeFeel();
  }
  /** carga: anticipación marcada (cuerpo echado hacia atrás y algo agachado) + temblor; sin cargar, quieto */
  private chargeFeel() {
    if (this.charging && this.chargeStill) {
      this.stopShake();
      this.stopLean();
      return;
    }
    if (this.charging) {
      if (!this.lean) {
        this.lean = this.scene.tweens.add({
          targets: this.sprite,
          angle: -5 * this.facing,
          ...(this.inMatch ? {} : { scaleY: this.sprite.scaleX * 0.96 }),
          duration: 180,
          ease: 'Quad.easeOut',
        });
      }
      if (!this.shake) this.shake = this.scene.tweens.add({ targets: this.sprite, x: { from: -1.5, to: 1.5 }, duration: 55, yoyo: true, repeat: -1 });
    } else {
      this.stopShake();
      this.stopLean();
    }
  }
  /** (15-12-2026) pose de carga del REVÉS ALT: cuadros 1, 2 y 3 normales y se queda en el 4 (hasta soltar el golpe o la pausa del ESPECIAL) */
  private playBackAltCharge(key: string) {
    this.sprite.anims.timeScale = 1;
    this.playClip(key, 0);
    const onUpdate = (a: Phaser.Animations.Animation, f: Phaser.Animations.AnimationFrame) => {
      if (this.state !== 'hold' || a.key !== key) return void this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
      if (Number(f.textureFrame) >= BACK_ALT.holdFrame) {
        this.sprite.anims.pause();
        this.sprite.off(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
      }
    };
    this.sprite.on(Phaser.Animations.Events.ANIMATION_UPDATE, onUpdate);
  }

  /**
   * Estela en arco de la raqueta en el impacto: la cabeza recorre el arco desde el lado de la pelota
   * hacia el otro lado con una cola que se afina y se desvanece. El tiro potente es mÃ¡s grueso y dorado.
   */
  private playSwoosh(power: boolean) {
    const H = CHAR_UNITS_H;
    const g = this.swoosh;
    const over = this.swingOverhead;
    // remate: arco vertical por encima de la cabeza; golpe normal: arco horizontal a la altura del pecho
    const rx = (over ? 0.38 : SWOOSH.rx) * H, ry = (over ? 0.48 : SWOOSH.ry) * H;
    const cy = (over ? -0.72 : SWOOSH.y) * H;
    const dir = this.facing;
    // Ã¡ngulos (rad): 0 = lado derecho, Ï€/2 = arriba. El normal va de un lado al otro por delante.
    const a0 = over ? Math.PI * 0.55 : dir > 0 ? -0.15 : Math.PI + 0.15;
    const a1 = over ? (dir > 0 ? -0.35 : Math.PI + 0.35) : dir > 0 ? Math.PI + 0.15 : -0.15;
    const color = power ? 0xffe27a : 0xffffff;
    const width = (power ? 0.075 : 0.055) * H;
    const pt = (a: number) => ({ x: Math.cos(a) * rx, y: cy - Math.sin(a) * ry });
    const draw = (p: number, alpha: number) => {
      g.clear();
      // la cabeza se para al final del arco y la cola la alcanza (la estela se recoge)
      const head = Math.min(1, p), tail = Math.min(head, Math.max(0, p - SWOOSH.tail));
      const N = 14;
      for (let i = 0; i < N; i++) {
        const t0 = tail + ((head - tail) * i) / N, t1 = tail + ((head - tail) * (i + 1)) / N;
        const k = (i + 1) / N; // 0 en la cola â†’ 1 en la cabeza
        const p0 = pt(a0 + (a1 - a0) * t0), p1 = pt(a0 + (a1 - a0) * t1);
        g.lineStyle(Math.max(1, width * k), color, alpha * k * 0.85);
        g.lineBetween(p0.x, p0.y, p1.x, p1.y);
      }
    };
    this.swooshTween?.remove();
    g.setVisible(true).setAlpha(1);
    const st = { p: 0 };
    this.swooshTween = this.scene.tweens.add({
      targets: st,
      p: 1 + SWOOSH.tail * 0.5,
      duration: power ? SWOOSH.msPower : SWOOSH.ms,
      ease: 'Cubic.easeOut',
      onUpdate: () => draw(st.p, 1),
      onComplete: () => {
        this.swooshTween = this.scene.tweens.add({
          targets: g,
          alpha: 0,
          duration: SWOOSH.fadeMs,
          onComplete: () => g.clear().setVisible(false),
        });
      },
    });
  }

  private stopShake() {
    if (this.state === 'hold') this.lastHoldAt = this.scene.time.now;
    if (!this.shake) return;
    this.shake.remove();
    this.shake = undefined;
    this.sprite.x = 0;
  }

  /** Quita la inclinaciÃ³n de la carga (vuelve a la escala uniforme del sprite). */
  private stopLean() {
    if (!this.lean) return;
    this.lean.remove();
    this.lean = undefined;
    this.sprite.setAngle(0);
    this.sprite.scaleY = this.sprite.scaleX;
  }

  private onFrame(f: Phaser.Animations.AnimationFrame) {
    const frame = Number(f.textureFrame);
    this.jumpAt(this.sprite.anims.currentAnim?.key, frame);
    // (17-12-2026, usuario) paso lateral (todos): un pequeño elevo (1 % de su alto) en el cuadro 3
    if (frame === WALK_SHORT_LIFT.frame && this.walkShortSeq() && this.isWalkShort(this.sprite.anims.currentAnim?.key)) this.sprite.y = -this.sprite.displayHeight * WALK_SHORT_LIFT.k;
    this.slideAt(this.sprite.anims.currentAnim?.key, frame);
    // (20-11-2026, usuario) ESTIRADA: sin los cuadros de tirado en el suelo (6-8): al tocar el suelo (cuadro 5) pasa a LEVANTARSE desde su
    // cuadro 2 (de rodillas, mano en el suelo). Con `diveHold` (BOLA DE ENERGÍA) sigue la estirada entera y se queda tendido
    // con su propia levantada (diveSelfRecover) los cuadros 6-8 SON la recuperación: se pueden cortar moviéndose, como recover-*
    // BOLA DE ENERGÍA (diveHold) con una hoja que ya se levanta: queda congelado en el cuadro 5 (caído, mano en el suelo), no de pie
    if (this.state === 'dive' && !this.recovering && this.diveHold && this.diveSelfRecover() && frame >= DIVE_CUT - 1) {
      this.sprite.anims.pause();
      return;
    }
    if (this.state === 'dive' && !this.recovering && !this.diveHold && this.diveSelfRecover() && frame >= DIVE_CUT) this.recovering = true;
    else if (this.state === 'dive' && !this.recovering && !this.diveHold && !this.diveSelfRecover() && frame >= DIVE_CUT) {
      const rk = this.recoverKey();
      if (this.scene.anims.exists(rk)) {
        this.recovering = true;
        this.playClip(rk, RECOVER_FROM);
        this.sprite.anims.timeScale = 1.4;
        return;
      }
    }
    // frenada del DASH: en guardia ya se puede mover; el Ãºltimo frame Ãºtil termina la frenada (el siguiente
    // del clip ya sale corriendo al otro lado y no se muestra)
    if (this.state === 'land') {
      // si el cuerpo aún desliza (el rival: su velocidad baja durante la frenada), la frenada se ve entera hasta landEnd
      const exit = this.moving && !this.charging ? this.P.move.landEnd : this.P.move.landExit;
      if (!this.landDone && frame >= exit) {
        this.landDone = true;
        this.refresh();
      }
      if (this.state === 'land' && frame >= this.P.move.landEnd) this.enter('idle');
      return;
    }
    // giro: al quedar orientado al nuevo lado, si sigue corriendo sale a la carrera (no espera al final)
    if (this.state === 'turn') {
      if (!this.turnDone && frame >= this.P.move.turnExit) {
        this.turnDone = true;
        this.refresh();
      }
      return;
    }
    // INFERNO recibido: desde el frame de la mano vacÃ­a, la raqueta sale volando
    if (this.state === 'stun') {
      // ¡A LAS ESTRELLAS!: el golpe recibido se congela en su frame (launchPose) mientras sale volando
      if (this.launchHold >= 0 && frame >= this.launchHold) {
        this.launchHold = -1;
        this.sprite.anims.pause();
        return;
      }
      if (this.looseAt >= 0 && frame >= this.looseAt) {
        this.looseAt = -1;
        this.throwLooseRacket();
      }
      return;
    }
    // Quita la raqueta del suelo cuando empieza a dibujarla el clip de recogida.
    if (this.state === 'pickup') {
      if (this.onGrab && frame >= (this.P.inf.pickupGrab ?? 3)) {
        const cb = this.onGrab;
        this.onGrab = undefined;
        cb();
      }
      return;
    }
    // saque: parar con el brazo arriba hasta que la pelota estÃ© a punto de caer al golpeo
    if (this.state === 'serve') {
      if (this.tossing) return; // el lanzamiento (hoja nueva) termina solo en su Ãºltima pose
      if (this.tossRelease && frame >= 1) this.fireTossRelease(); // (cambio 828) frame 2: la pelota sale de la mano
      if (!this.serveReleased && frame >= this.geo.serveWait) {
        // (cambio 821) espera en el frame 3 hasta el golpe; si alguien de fuera reanudó el clip, vuelve a él (no corre entero antes del golpe)
        if (frame > this.geo.serveWait) this.playClip(this.serveClip().key, this.geo.serveWait);
        this.sprite.anims.pause();
        this.sprite.anims.timeScale = 1;
      } else if (this.serveReleased && !this.serveHit && frame > this.geo.serveWait + 1) {
        this.playClip(this.serveClip().key, this.geo.serveWait + 1); // subida: en el frame 4 hasta el contacto (aunque lo reanuden)
        this.sprite.anims.pause();
      }
      return;
    }
    if (this.state !== 'swing') return;
    const anim = this.sprite.anims.currentAnim;
    const advancingCombo = anim?.key === this.xk('combo-passive')
      && this.P.extra.animations['combo-passive']?.comboHold !== undefined;
    if (anim && advancingCombo && frame >= 5) {
      const distance = frame === 5 ? 14 : frame === 6 ? 24 : 0;
      const duration = 1000 / (anim.frameRate * this.sprite.anims.timeScale);
      this.comboAdvanceTween?.remove();
      this.comboAdvanceTween = this.scene.tweens.add({ targets: this, comboAdvance: distance, duration, ease: 'Sine.easeOut' });
    }
    // (17-12-2026, usuario) COMBO de EFECTO: tras el golpe (cuadro 5), el 6 se queda 0,2 s y el 7 0,4 s quieto; luego sigue
    const spinHold = this.comboSpinSwing && advancingCombo && this.swingHitDone ? COMBO_SPIN_HOLD_MS[frame] : undefined;
    if (spinHold) {
      this.sprite.anims.pause();
      this.comboFrameHold?.remove();
      this.comboFrameHold = this.scene.time.delayedCall(spinHold, () => {
        this.comboFrameHold = undefined;
        if (this.state === 'swing' && this.sprite.anims.currentAnim?.key === anim?.key && this.sprite.anims.isPaused) this.sprite.anims.resume();
      });
      return;
    }
    if (!this.swingHitDone && frame >= this.swingImpact) {
      // Impacto: pausa breve y latigazo. Las demos mantienen su deformación de escala.
      this.swingHitDone = true;
      this.onSwingImpact?.(); // (25-11-2026) solo el diagnóstico dev.hitDebug (fx/hitDebug.ts); sin él es undefined
      const power = this.swingPower;
      this.sprite.anims.pause();
      if (!this.inMatch) {
        const base = this.sprite.scaleX;
        this.scene.tweens.add({ targets: this.sprite, scaleX: base * (power ? 1.07 : 1.05), scaleY: base * (power ? 0.95 : 0.965), duration: 50, yoyo: true });
      }
      // latigazo: el cuerpo gira un poco hacia donde va la raqueta y vuelve
      this.scene.tweens.add({ targets: this.sprite, angle: (power ? -6 : -4) * this.facing, duration: 70, yoyo: true, ease: 'Quad.easeOut' });
      if (power) {
        // vibración breve de la raqueta en los golpes fuertes, integrada en el sprite
        this.scene.tweens.add({ targets: this.sprite, x: { from: -1.8, to: 1.8 }, duration: 28, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
      }
      if (!this.swingInferno) this.playSwoosh(power);
      // (20-11-2026, usuario) ESPECIAL: se queda en el frame del golpe `impactHoldMs` (holdImpact) y luego sigue
      const isAlt = anim?.key === hitKey(ALT_FOREHAND, this.P.key);
      const isBackAlt = anim?.key === hitKey(ALT_BACKHAND, this.P.key) && this.swingBackAlt;
      const stopMs = Math.max(isAlt ? SWING.altHitStopMs : power ? SWING.hitStopPowerMs : SWING.hitStopMs, this.impactHoldMs);
      this.impactHoldMs = 0;
      this.scene.time.delayedCall(stopMs, () => {
        if (this.state !== 'swing') return;
        this.sprite.anims.timeScale = isAlt ? SWING.altFollow : isBackAlt ? 1 : power ? SWING.followPower : SWING.follow; // revés ALT: 7 y 8 a ritmo normal
        this.sprite.anims.resume();
      });
      return;
    }
    // ULTI HURACAN: tras el golpe se queda quieto en la pose del seguimiento (raqueta a la izquierda) hasta releaseFollowThrough
    if (this.swingHitDone && this.followHold >= 0 && !this.followHeld && frame >= this.followHold) {
      this.followHeld = true;
      this.sprite.anims.pause();
      this.rivalRemateFall?.();
      if (this.followMs > 0) {
        // se suelta solo pasado ese tiempo (si nadie lo soltó antes: la marca cambia al soltar)
        const tok = ++this.followTok;
        this.scene.time.delayedCall(this.followMs, () => {
          if (this.followTok === tok && this.followHeld) this.releaseFollowThrough();
        });
      }
      return;
    }
    if (!this.rivalRemateFall && !advancingCombo && anim?.key !== hitKey(ALT_FOREHAND, this.P.key) && !this.swingBackAlt &&
      this.swingHitDone && frame >= Math.min(this.swingFrames - 1, this.swingImpact + SWING.followLock)) this.swingInterruptible = true;
    // recuperaciÃ³n: los dos Ãºltimos frames algo mÃ¡s lentos (no salta de golpe al reposo)
    if (frame >= this.swingFrames - 2 && anim?.key !== hitKey(ALT_FOREHAND, this.P.key) && !this.swingBackAlt) this.sprite.anims.timeScale = SWING.recover; // (la variante alt no se frena al final)
    // si el jugador ya se mueve o carga, sale de la recuperaciÃ³n sin esperar al final
    const wantsRun = this.moving && !this.charging;
    const wantsHold = this.charging && !this.moving;
    if (this.swingInterruptible && this.followHold < 0 && (wantsRun || wantsHold)) { // (con un congelado pedido, el golpe llega a su frame antes de soltarse)
      this.state = 'idle';
      this.refresh();
    }
  }

  private onComplete(animKey: string) {
    if (this.state === 'victory') return; // se queda en la Ãºltima pose
    if (this.state === 'serve' && this.tossing) return; // lanzamiento: espera en la Ãºltima pose a serveRelease
    if (this.state === 'serve' && !this.serveReleased) return; // (cambio 821) el saque no termina antes de su golpe
    if (this.state === 'stun') {
      // ULTI completa: tras recibir el pelotazo, aturdido sin raqueta en bucle hasta endBusy
      if (animKey === ultiKey('ulti-hit', this.P.key) && this.ur('ulti-stun')) this.playClip(ultiKey('ulti-stun', this.P.key));
      return; // aturdido: lo suelta endBusy
    }
    if (this.state === 'pickup') {
      // ya con la raqueta en la mano: reposo normal (o carrera, si se mueve)
      this.sprite.anims.timeScale = 1; // (cambio 985) fuera la velocidad de la recogida
      const cb = this.onGrab;
      this.onGrab = undefined;
      cb?.();
      this.noRacket = false;
      this.state = 'idle';
      this.refresh();
      if (this.state === 'idle') this.enter('idle');
      return;
    }
    if (this.state === 'dive') {
      if (!this.recovering && this.diveHold) return; // (17-11-2026) tendido en el suelo hasta que otra animación lo saque
      // (20-11-2026) sin su clip de levantarse (NXO de espaldas ya no lo trae) vuelve directo al reposo
      if (!this.recovering && !this.diveSelfRecover() && this.scene.anims.exists(this.recoverKey())) {
        // tras la estirada, se levanta (recuperaciÃ³n del mismo lado)
        this.recovering = true;
        this.playClip(this.recoverKey());
        this.sprite.anims.timeScale = 1.4;
        return;
      }
      this.state = 'idle';
      this.sprite.anims.timeScale = 1;
      this.refresh();
      if (this.state === 'idle') this.enter('idle');
      return;
    }
    if (this.state === 'emote') {
      this.state = 'idle';
      this.refresh();
      if (this.state === 'idle') this.enter('idle');
      return;
    }
    if (this.state === 'turn') this.turnDone = true;
    if (this.state === 'land') this.landDone = true;
    if (this.state === 'swing' || this.state === 'serve' || this.state === 'runstop' || this.state === 'turn' || this.state === 'land') {
      if (animKey === this.k('idle') || animKey === this.k('run')) return;
      this.state = 'idle'; // parte del reposo y deja que refresh decida
      this.sprite.anims.timeScale = 1;
      if (this.moving && !this.charging) this.enter('run');
      else if (this.charging || this.ready) this.enterHold();
      else this.enter('idle');
    }
  }
}




