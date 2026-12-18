import Phaser from 'phaser';
import { ALLEY, COURT, NET_X } from '../config';
import { COURT_SHIFT, VIEW, project } from './projection';
import { freshPick, markSeen } from '../fx/tutorialVariety';
import { getPlayer } from '../domain/playerStore';
import { isDevMode } from '../domain/devMode';
import { startAmbientWaves } from '../fx/ambientWaves';
import { isTutorialMatch } from '../domain/tutorialMatch';

/**
 * Ambiente + cancha del partido (solo visual).
 *
 * - Ambiente: imagen (estadio, focos, vallas). Su suelo hace de "pista exterior". Se escala y desplaza
 *   para que el muro del fondo de la imagen quede justo detrás de la cancha.
 * - Cancha: dibujada por código con `project()` para que líneas y física calcen siempre.
 *   Su estilo depende del ambiente: pista dura, arcilla o césped sobre la textura del fondo.
 * - Al empezar cada partido se elige un ambiente al azar entre los que estén cargados.
 *
 * La red NO se dibuja aquí (va en MatchScene, en su propia capa de profundidad).
 * Devuelve false si no hay ningún ambiente cargado (MatchScene usa entonces su cancha de siempre).
 */

export type Surface = 'hard' | 'clay' | 'grass';

export interface Ambiente {
  key: string;
  file: string;
  w: number;
  h: number;
  /** densidad física del archivo respecto a las medidas lógicas `w`/`h` del escenario */
  pixelScale?: number;
  /** borde inferior del muro del fondo en la imagen (px) */
  wallBottomY: number;
  /** borde superior del muro sólido y de la valla de malla que hay encima (px de imagen; medidos a ojo) */
  wallTopY: number;
  fenceTopY: number;
  /** (21-11-2026) y de la imagen donde se POSA la paloma (borde de arriba del muro); sin él, `wallTopY`. En el ambiente 3 el borde del muro está más arriba que su `wallTopY` y la paloma quedaba a media pared */
  perchTopY?: number;
  /** (21-11-2026, usuario) alto de REFERENCIA para la escala si la imagen es más alta que 1024 (ver 'Estructura de un ambiente' en NOTAS-CLAUDE.txt): así las medidas y el tamaño de las cosas no cambian y el alto de más queda como suelo extra abajo */
  scaleH?: number;
  /** (21-11-2026, usuario) px de pantalla que BAJA toda la cancha (cancha, red, personajes) respecto a la imagen, que no se mueve: más espacio entre la pared y el rival. Ver COURT_SHIFT */
  courtDY?: number;
  /** (22-11-2026, usuario) achica la imagen del ambiente (× sobre su escala; 1 = como siempre) para que lo de los costados (gradas) entre en pantalla. El muro sigue en WALL_AT_Y */
  zoom?: number;
  /**
   * (22-11-2026, usuario) escala FIJA (la de un teléfono de 720x1280), igual en todos los teléfonos: la cancha no cambia con el alto de la
   * pantalla y, sin esto, en un teléfono más alargado la imagen crecía y las gradas quedaban pegadas a la cancha. Para imágenes dibujadas
   * sobre la cancha (boceto _temp/standsketch.mjs). Lo que sobra abajo en un teléfono alargado lo cubre el relleno común (SHARED_FOOTER)
   */
  fixedScale?: boolean;
  /**
   * (22-11-2026, usuario) y de la imagen que se pone en WALL_AT_Y (sin él, `wallBottomY`). Sirve para subir el muro en el dibujo sin mover la
   * imagen: las gradas, alineadas a la cancha, quedan donde estaban y la pared (choque de la pelota, paloma) se mide en su `wallBottomY` real
   */
  anchorY?: number;
  /** (22-11-2026, usuario) color del relleno bajo la imagen y detrás de los controles (por defecto SHARED_FOOTER, azul oscuro) */
  footer?: number;
  /** true cuando el lienzo del ambiente continúa bajo los controles y no necesita una franja superpuesta */
  coversControls?: boolean;
  surface: Surface;
  /** color medio de la fila de arriba de la imagen (cielo que la continúa al alejar la cámara) */
  sky?: number;
  /** colores lejanos para prolongar cielo y piso con degradados al alejar mucho la cámara */
  skyFar?: number;
  floorFar?: number;
  /**
   * (23-11-2026, usuario) color medio de las 12 filas de ARRIBA y de ABAJO de la imagen (medido en la fuente 1254, _temp/edges.mjs):
   * relleno con degradado de la pantalla de resultados (MatchEndScene.fitMap), para que no se vea fuera de lugar
   */
  edges?: { top: number; bottom: number };
  /** Mapa exclusivo: 2v2, EVENTOS o Liga Diamante; 'futuro' permanece reservado. */
  only?: '2v2' | 'evento' | 'diamond' | 'futuro';
  /** (19-11-2026, usuario) colores de la cancha dura: azul (por defecto) o VERDE (a juego con un piso verde, como el del parque) */
  court?: keyof typeof HARD_COLORS;
}

// Los dos modos comparten el fondo y la geometría de la valla de madera.
const FARM_AMBIENTE: Omit<Ambiente, 'key' | 'only'> = {
  file: 'ambiente-granja-alto-hd.webp', w: 977, h: 2010, pixelScale: 2, scaleH: 1024,
  courtDY: 12, zoom: 1.1, fixedScale: true, anchorY: 702,
  wallBottomY: 646, wallTopY: 597, fenceTopY: 597,
  surface: 'grass', sky: 0x0046d4, footer: 0x43aa02, edges: { top: 0x0046d4, bottom: 0x43aa02 }, coversControls: true,
};

/** Ambientes panorámicos optimizados en WebP, cargados aleatoriamente al iniciar cada partido. */
export const AMBIENTES: Ambiente[] = [
  // BARRIO nocturno: lienzo extendido con suelo continuo hasta los controles.
  { key: 'ambiente-1', file: 'ambiente-1-v3-alto-hd.webp', w: 977, h: 1930, pixelScale: 2, scaleH: 1024, courtDY: 52, zoom: 0.94, wallBottomY: 571, wallTopY: 523, fenceTopY: 470, surface: 'hard', court: 'night', sky: 0x031d6b, footer: 0x153889, edges: { top: 0x102e81, bottom: 0x153889 }, coversControls: true },
  // (22-11-2026, usuario) ARCILLA nueva (1536 x 1536, estructura est�ndar): muro verde del fondo medido sobre la imagen (borde de arriba en y 318,
  // pie en y 396; postes de la malla hasta y ~251). Gradas a los dos costados: zoom 0.6 (con 0.7 casi no entraban en pantalla y los espectadores no se veian, 22-11-2026)
  // (23-11-2026, usuario) ambiente-2 v2 de ChatGPT: gradas abiertas siguiendo la cancha (pie de la grada izquierda (293,330)->(27,590) de 1254);
  // el muro verde no se movió (pie y 322 de 1254), mismos valores
  { key: 'ambiente-2', file: 'ambiente-2-alto-hd.webp', w: 977, h: 1930, pixelScale: 2, scaleH: 1024, courtDY: 52, zoom: 0.94, wallBottomY: 571, wallTopY: 523, fenceTopY: 470, surface: 'clay', sky: 0x0c2e35, footer: 0xb5532c, edges: { top: 0x7a57a0, bottom: 0xc52f06 }, coversControls: true },
  // (14-12-2026) PLAYA CARIBE: el suelo lo sigue dibujando la app; el mar queda solo como fondo.
  { key: 'ambiente-3', file: 'ambiente-3-ampliado.webp', w: 977, h: 1930, pixelScale: 2, scaleH: 1024, courtDY: 52, zoom: 0.94, wallBottomY: 571, wallTopY: 523, fenceTopY: 470, surface: 'clay', sky: 0x39a9ef, footer: 0xecc58c, edges: { top: 0x39a9ef, bottom: 0xe5b878 }, coversControls: true },
  // (15-12-2026) DIAMANTE: estadio soleado exclusivo de los partidos de esa liga.
  // Diamante: público tipo sprite. Reservas para sprites propios: 2 asientos en la fila frontal,
  // separados (uno en el lado izquierdo y otro en el lado derecho); no se colocan juntos.
  // (16-12-2026) Sin valla sobre el muro: fenceTopY = wallTopY. Antes valía 937 (= wallBottomY), la valla medía 0 de alto
  // (fenceZ = 0) y wallHit dejaba pasar "por encima" toda pelota: nunca rebotaba en la pared del fondo rival.
  { key: 'ambiente-diamante', file: 'assets/ambientes/ambiente-diamante-publico.webp', w: 977, h: 1930, pixelScale: 2, scaleH: 1024, courtDY: 52, wallBottomY: 937, wallTopY: 827, fenceTopY: 827, surface: 'grass', sky: 0x4ca8f5, footer: 0x164a20, edges: { top: 0x4ca8f5, bottom: 0x164a20 }, coversControls: true },
  // (14-12-2026) AMBIENTES DE LIGA BRONCE: se eligen explícitamente desde Matchmaking, no entran al sorteo normal.
  // Las dos imágenes comparten la geometría: el pie de la valla está en y ~700 de sus 977 px lógicos.
  { key: 'ambiente-bronce', file: 'ambiente-bronce-club-alto-hd.webp', w: 977, h: 1930, pixelScale: 2, scaleH: 1024, courtDY: 52, zoom: 0.94, wallBottomY: 700, wallTopY: 650, fenceTopY: 590, surface: 'hard', sky: 0x178de4, footer: 0x0642a7, edges: { top: 0x178de4, bottom: 0x0642a7 }, coversControls: true },
  { key: 'ambiente-bronce-escolar', file: 'ambiente-bronce-escolar-alto-hd.webp', w: 977, h: 1930, pixelScale: 2, scaleH: 1024, courtDY: 52, zoom: 0.94, wallBottomY: 700, wallTopY: 650, fenceTopY: 590, surface: 'clay', sky: 0x258be5, footer: 0xf56b18, edges: { top: 0x258be5, bottom: 0xf56b18 }, coversControls: true },
  // Nieve: lienzo vertical extendido y zoom cercano; el cielo y el piso se prolongan con degradados al alejar mucho la cámara.
  { key: 'ambiente-4', file: 'ambiente-4-alto-hd.webp', w: 962, h: 2035, pixelScale: 2, scaleH: 1024, courtDY: 52, zoom: 0.9, fixedScale: true, wallBottomY: 655, wallTopY: 628, fenceTopY: 580, surface: 'hard', sky: 0x011869, skyFar: 0x000b38, footer: 0x9fc6f5, floorFar: 0x527ba8, coversControls: true },
  // (19-11-2026, usuario) PARQUE con varias canchas: SOLO para el 2v2. Imagen con un PASEO de lado a lado detrás del muro (los paseantes
  // cruzan toda la pantalla). Muro del fondo medido sobre la imagen (borde de arriba en y 313, pie en y 397); no tiene valla encima:
  // fenceTopY = el alto de las vallas verdes del fondo (~236). Piso verde de la imagen y cancha azul (hard)
  // (22-11-2026, usuario) imagen nueva de ChatGPT v9 de ChatGPT ENDEREZADA fila por fila con _temp/enderezar-2v2.mjs: pie de los muros a 140 px de la linea de dobles en todas las filas (23-11: guia _temp/para-chatgpt/2v2-v7-guia-muros-rojo.png, distancia muro-dobles 160/151 arriba -> 139/131 abajo, guia 140; antes v8 172 -> 136; pie muro fondo y 352 de 1254 = 431, borde de arriba y 250 = 306) (antes v6, con escalera a la derecha), redibujada con los muros de los lados paralelos en pantalla a la línea de dobles (guía _temp/para-chatgpt/2v2-guia-muros-rojo.png); muro del fondo al pie y 337 de 1254 = 412
  // (08-12-2026, usuario) EVENTOS, CANCHA EXTREMA: volcán al fondo, ríos de lava y gradas a los lados (1254 -> 1536; original en
  // _temp/respaldo_oficial/ambientes/ambiente-evento-1-1254.png). Muro del fondo medido en la de 1254: valla y 190, borde del muro y 232,
  // pie y 268 (x 1,2249). Cancha de basalto (court 'volcano') con las líneas de halo naranja. Solo sale en EVENTOS (domain/eventosConfig.ts)
  { key: 'ambiente-evento-1', file: 'ambiente-evento-1-alto-hd.webp', w: 977, h: 1610, pixelScale: 2, scaleH: 1024, courtDY: 52, zoom: 1.1, fixedScale: true, wallBottomY: 216, wallTopY: 180, fenceTopY: 151, surface: 'hard', court: 'volcano', sky: 0x2b1352, footer: 0x1d1b2b, edges: { top: 0x3a1a62, bottom: 0x1d1b2b }, coversControls: true, only: 'evento' },
  // (14-12-2026) Parque 1-2v2 actualizado: se conserva la proporción vertical del arte entregado.
  // (18-12-2026) PARQUE 2v2 CLARO aplicado: camino abierto, sin murallas laterales y cancha más abajo del paseo.
  { key: 'ambiente-1-2v2', file: 'ambiente-1-2v2-claro-alto-hd.webp', w: 774, h: 2033, pixelScale: 2, scaleH: 1024, courtDY: 92, zoom: 1.1, fixedScale: true, anchorY: 820, wallBottomY: 820, wallTopY: 820, fenceTopY: 820, surface: 'grass', sky: 0x42aaf2, footer: 0x42b51a, edges: { top: 0x42aaf2, bottom: 0x42b51a }, coversControls: true, only: '2v2' },
  { ...FARM_AMBIENTE, key: 'ambiente-granja-2v2', only: '2v2' },
  { ...FARM_AMBIENTE, key: 'ambiente-granja-1v1' },
];

/** (14-12-2026, usuario) mapas del 1v1 que también salen en el 2v2 */
const DOUBLES_SHARED = ['ambiente-3'];
/** (19-11-2026) Ambientes cargados para este modo: el 2v2 usa los suyos (`only: '2v2'`) si hay alguno cargado; el 1v1 nunca los usa. */
function ambientesFor(_scene: Phaser.Scene, doubles: boolean): Ambiente[] {
  // (25-11-2026) se elige entre TODOS (ya no se cargan al arrancar): el elegido lo carga el partido (queueAmbiente)
  const loaded = AMBIENTES;
  // (14-12-2026, usuario) el 2v2 sortea entre sus 3: PARQUE y GRANJA (los suyos) y la PLAYA CARIBE (la misma del 1v1, con su misma clave: sus olas
  // y su ambiente siguen funcionando)
  const own = loaded.filter((a) => a.only === '2v2' || DOUBLES_SHARED.includes(a.key));
  if (doubles && own.length) return own;
  const all1v1 = loaded.filter((a) => !a.only);
  const only = SORTEO_1V1 ? all1v1.filter((a) => SORTEO_1V1.includes(a.key)) : [];
  return only.length ? only : all1v1;
}
/** (cambio 833, usuario) la GRANJA no sale en los partidos del tutorial de los niveles 1 a 3 */
const NO_FARM_UNTIL_LEVEL = 3;
/**
 * Sorteo de un partido SIN red: en el tutorial (niveles 1-3) se quita la granja. Solo para sortear: el ambiente que llega ya elegido
 * (`preferred`, p. ej. el de la sala online) se respeta tal cual, para que los dos teléfonos vean el mismo.
 */
function offlinePool(pool: Ambiente[]): Ambiente[] {
  const lv = getPlayer().level;
  if (lv > NO_FARM_UNTIL_LEVEL || !isTutorialMatch(lv, isDevMode(), false)) return pool;
  const rest = pool.filter((a) => a.key !== 'ambiente-granja-1v1' && a.key !== 'ambiente-granja-2v2');
  return rest.length ? rest : pool;
}
/** (cambio 887, usuario) el PRIMER partido del tutorial (nivel 1) siempre en este mapa; después, el sorteo de siempre (sin repetirlo enseguida) */
const FIRST_TUTORIAL_MAP = 'ambiente-diamante';
function firstTutorialMap(pool: Ambiente[]): string | null {
  const lv = getPlayer().level;
  if (lv !== 1 || !isTutorialMatch(lv, isDevMode(), false) || !pool.some((a) => a.key === FIRST_TUTORIAL_MAP)) return null;
  markSeen('map', FIRST_TUTORIAL_MAP);
  return FIRST_TUTORIAL_MAP;
}
/** (22-11-2026, usuario) ambientes que entran al sorteo del 1v1; null = aleatorio entre todos */
// (17-12-2026, usuario) el 1v1 (también el online: el servidor sortea los mismos, backend RoomManager SINGLES_AMBIENTES) = arcilla, diamante y bronce
const SORTEO_1V1: string[] | null = ['ambiente-2', 'ambiente-diamante', 'ambiente-bronce'];
/**
 * (14-12-2026, usuario) los mapas por defecto del 1v1 son Diamante y Bronce.
 * también; para probar uno, dev.ambiente). Antes un ajuste de prueba abría SIEMPRE el club (fuera de desarrollo) o el Caribe (en desarrollo) y
 * el sorteo no corría. Sus datos siguen en AMBIENTES para cuando se habiliten: basta con ponerlos aquí.
 */
const BRONZE_AMBIENTES: string[] = [];
const LAST_SINGLES_AMBIENTE = 'gamenxo.lastSinglesAmbiente';

export function lastSinglesAmbiente(): string | null {
  try {
    return localStorage.getItem(LAST_SINGLES_AMBIENTE);
  } catch {
    return null;
  }
}

export function rememberSinglesAmbiente(scene: Phaser.Scene, key: string) {
  if (!ambientesFor(scene, false).some((a) => a.key === key)) return;
  try {
    localStorage.setItem(LAST_SINGLES_AMBIENTE, key);
  } catch {
    /* sin almacenamiento */
  }
}

function randomSinglesAmbiente(pool: Ambiente[]): string {
  const last = lastSinglesAmbiente();
  // El último tiene un cuarto del peso de cada uno de los demás.
  const weighted = pool.flatMap(({ key }) => key === last ? [key] : [key, key, key, key]);
  return Phaser.Utils.Array.GetRandom(weighted);
}

/** (usuario) 2v2: el PARQUE claro sale la mitad de las veces; la otra mitad se reparte entre los demás. Nunca el mismo mapa dos partidas seguidas. */
const DOUBLES_MAIN = 'ambiente-1-2v2';
const LAST_DOUBLES_AMBIENTE = 'gamenxo.lastDoublesAmbiente';
function randomDoublesAmbiente(pool: Ambiente[]): Ambiente {
  let last: string | null = null;
  try {
    last = localStorage.getItem(LAST_DOUBLES_AMBIENTE);
  } catch {
    /* sin almacenamiento */
  }
  const fresh = pool.filter((a) => a.key !== last);
  const from = fresh.length ? fresh : pool;
  const main = from.find((a) => a.key === DOUBLES_MAIN);
  const others = from.filter((a) => a !== main);
  const pick = main && (!others.length || Math.random() < 0.5) ? main : Phaser.Utils.Array.GetRandom(others.length ? others : from);
  try {
    localStorage.setItem(LAST_DOUBLES_AMBIENTE, pick.key);
  } catch {
    /* sin almacenamiento */
  }
  return pick;
}

/** y en pantalla donde debe quedar el muro del fondo (un poco por detrás de la cancha) */
const WALL_AT_Y = 302;
/** Relleno común al pie de todos los ambientes y detrás de los controles. */
export const SHARED_FOOTER = 0x07152f;
/** (22-11-2026) relleno del pie de un ambiente (el suyo o el común) */
/** (23-11-2026) colores de borde de arriba y abajo de la imagen de un ambiente (relleno de la pantalla de resultados) */
export const ambienteEdges = (key?: string | null) => AMBIENTES.find((a) => a.key === key)?.edges ?? null;
export const footerColor = (key?: string | null) => AMBIENTES.find((a) => a.key === key)?.footer ?? SHARED_FOOTER;
export const ambienteCoversControls = (key?: string | null) => AMBIENTES.find((a) => a.key === key)?.coversControls ?? false;
/** el mismo color oscurecido (franja de detrás de los controles y fondo de la presentación) */
export const footerDark = (col: number, k = 0.5) => { const c = Phaser.Display.Color.IntegerToColor(col); return Phaser.Display.Color.GetColor(Math.round(c.red * k), Math.round(c.green * k), Math.round(c.blue * k)); };
/** ancho mínimo a cubrir (la cámara sigue al jugador en lateral) */
const COVER_W = VIEW.W + 400;

const LAT_C = (COURT.top + COURT.bottom) / 2;

/**
 * (25-11-2026, usuario) Solo el ambiente del partido: antes se cargaban los 5 al arrancar (~9 MB de memoria cada uno). La búsqueda / el
 * partido encolan el elegido y el menú libera los demás al volver (releaseAmbientes).
 */
export function queueAmbiente(load: Phaser.Loader.LoaderPlugin, key: string | null | undefined) {
  const a = AMBIENTES.find((x) => x.key === key);
  if (a && !load.textureManager.exists(a.key)) load.image(a.key, a.file);
}
/** Libera de la memoria las imágenes de ambiente (salvo `keep`). Llamar sin ningún partido abierto. */
export function releaseAmbientes(scene: Phaser.Scene, keep: string[] = []) {
  for (const a of AMBIENTES) if (!keep.includes(a.key) && scene.textures.exists(a.key)) scene.textures.remove(a.key);
}

/** Pared del fondo tal como se dibujó (para que la pelota choque donde se ve): base en pantalla y alturas en px. */
export interface DrawnWall {
  wallAtY: number;
  padPx: number;
  fencePx: number;
  /** alto (px de pantalla, desde la base del muro) del borde de arriba donde se posa la paloma */
  perchPx: number;
  /** ambiente elegido (para elegir la música del partido) */
  key: string;
  /** (19-11-2026) dónde se dibujó la imagen del ambiente: esquina de arriba a la izquierda y escala (para poner cosas sobre ella: paseantes) */
  img: { left: number; top: number; s: number; w: number; h: number };
}

/**
 * Ambiente de un partido online. Si la sala no indica uno, se usa su id para que ambos clientes elijan el mismo.
 */
export function ambienteForRoom(scene: Phaser.Scene, roomId: string, doubles = false, serverAmbiente?: string): string | null {
  const available = ambientesFor(scene, doubles);
  if (serverAmbiente && available.some((a) => a.key === serverAmbiente)) return serverAmbiente;
  if (!available.length) return null;
  let h = 2166136261;
  for (const c of roomId) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return available[(h >>> 0) % available.length].key;
}

/** Sortea el ambiente del partido (respeta 'dev.ambiente'). null = no hay imagen de ambiente cargada. */
export function pickAmbiente(scene: Phaser.Scene, doubles = false): string | null {
  const available = offlinePool(ambientesFor(scene, doubles)); // (cambio 833) sin la granja en el tutorial 1-3
  if (!available.length) return null;
  const forced = selectedDevAmbiente();
  return AMBIENTES.find((a) => a.key === forced && a.only !== 'futuro')?.key
    ?? (!doubles ? firstTutorialMap(available) : null)
    ?? (doubles ? randomDoublesAmbiente(available).key : freshPick('map', available.map((a) => a.key), () => randomSinglesAmbiente(available)));
}

/** (21-11-2026) Ambiente que se usará en el partido (mismo criterio que drawCourtView): 'dev.ambiente' puede forzar cualquiera, luego el elegido (preferred) y si no, sorteo. null = no hay imágenes cargadas. */
export function resolveAmbiente(scene: Phaser.Scene, preferred?: string | null, doubles = false): Ambiente | null {
  const loaded = AMBIENTES; // (25-11-2026) el elegido se carga aparte (queueAmbiente); drawCourtView no lo dibuja si falta
  const available = ambientesFor(scene, doubles);
  const forced = selectedDevAmbiente();
  // (08-12-2026) los mapas de EVENTOS no entran en ningún sorteo: solo salen cuando su partido los pide
  const hit = loaded.find((a) => a.key === forced && a.only !== 'futuro') ?? available.find((a) => a.key === preferred) ?? loaded.find((a) => (a.only === 'evento' || a.only === 'diamond' || (!doubles && BRONZE_AMBIENTES.includes(a.key))) && a.key === preferred);
  if (hit) return hit;
  const pool = offlinePool(available.length ? available : loaded); // (cambio 833) sin la granja en el tutorial 1-3
  if (doubles) return randomDoublesAmbiente(pool);
  const first = firstTutorialMap(pool); // (cambio 887) nivel 1: siempre el mismo mapa
  if (first) return pool.find((a) => a.key === first) ?? null;
  const k = freshPick('map', pool.map((a) => a.key), () => randomSinglesAmbiente(pool));
  return pool.find((a) => a.key === k) ?? null;
}

/** Ambiente de prueba predeterminado durante desarrollo; un valor manual en `dev.ambiente` sigue teniendo prioridad. */
function selectedDevAmbiente(): string | null {
  try {
    return localStorage.getItem('dev.ambiente');
  } catch {
    return null;
  }
}

/**
 * Dibuja ambiente + cancha. Devuelve la pared dibujada, o null si falta la imagen (la escena dibuja la suya).
 * preferred: ambiente ya elegido (en la búsqueda, para que su música empiece en el VS); si no, se sortea.
 */
export function drawCourtView(scene: Phaser.Scene, preferred?: string | null, doubles = false): DrawnWall | null {
  const amb = resolveAmbiente(scene, preferred, doubles);
  if (!amb || !scene.textures.exists(amb.key)) return null; // sin la imagen: la cancha dibujada de siempre
  COURT_SHIFT.y = amb.courtDY ?? 0; // antes de dibujar nada (la cancha, la red y los personajes usan project)
  const H = Math.max(scene.scale.height, VIEW.H);

  // ---------------------------------------------------------------- ambiente (imagen)
  const s = Math.max((amb.fixedScale ? VIEW.H : H) / (amb.scaleH ?? amb.h), COVER_W / amb.w) * (amb.zoom ?? 1);
  const top = WALL_AT_Y - (amb.anchorY ?? amb.wallBottomY) * s;
  const wallAtY = top + amb.wallBottomY * s; // pie del muro en pantalla (= WALL_AT_Y sin anchorY)
  const imgBottom = top + amb.h * s;
  // El relleno sigue el color del ambiente; los degradados largos evitan cortes planos si la cámara se aleja mucho.
  const FOOT = amb.footer ?? SHARED_FOOTER;
  const floor = scene.add.graphics().setDepth(-21);
  const floorFar = amb.floorFar ?? footerDark(FOOT, 0.72);
  floor.fillGradientStyle(FOOT, FOOT, floorFar, floorFar, 1, 1, 1, 1)
    .fillRect(-1000, imgBottom - 4, VIEW.W + 2000, Math.max(0, H - imgBottom) + FLOOR_EXTENT);
  // '__BASE' explícito: los recortes del cielo (extendTop) se añaden como frames de esta misma textura y Phaser cambia su
  // primer frame al añadir uno: sin esto, desde el 2º partido el estadio se dibujaba con la franja de 3 px (todo negro)
  const background = scene.add.image(VIEW.W / 2, top, amb.key, '__BASE').setOrigin(0.5, 0).setScale(s / (amb.pixelScale ?? 1)).setDepth(-20);
  startAmbientWaves(scene, amb.key, background);
  extendTop(scene, amb, top, s);
  const fade = scene.add.graphics().setDepth(-19);
  fade.fillGradientStyle(FOOT, FOOT, FOOT, FOOT, 0, 0, 1, 1)
    .fillRect(-1000, imgBottom - 220, VIEW.W + 2000, 270);

  // ---------------------------------------------------------------- cancha (código)
  const g = scene.make.graphics({}, false);
  if (amb.surface === 'clay') drawClay(g);
  else if (amb.surface === 'grass') drawGrass(g);
  else drawHard(g, HARD_COLORS[amb.court ?? 'blue']);

  // hornear en una textura (1 sola vez; rápido en el móvil)
  const BX = -1000;
  const BY = 0;
  const rt = scene.add.renderTexture(BX, BY, VIEW.W + 2000, Math.ceil(H) + 40).setOrigin(0).setDepth(-10);
  rt.draw(g, -BX, -BY);
  g.destroy();
  return { wallAtY, padPx: (amb.wallBottomY - amb.wallTopY) * s, fencePx: (amb.wallBottomY - amb.fenceTopY) * s, perchPx: (amb.wallBottomY - (amb.perchTopY ?? amb.wallTopY)) * s, key: amb.key, img: { left: VIEW.W / 2 - (amb.w * s) / 2, top, s, w: amb.w * s, h: amb.h * s } };
}

/**
 * (14-11-2026) CIELO sobre la imagen del ambiente: al alejar la cámara (globo) se veía una franja negra arriba. Se estira la
 * fila de arriba de la imagen hacia arriba (continúa sus colores) y se funde con el color medio de esa fila, que cubre el resto.
 */
function extendTop(scene: Phaser.Scene, amb: Ambiente, top: number, s: number) {
  // El color del cielo entra en el borde de la imagen y se degrada hacia el color lejano del ambiente.
  const avg = amb.sky ?? 0x0b1530;
  const far = amb.skyFar ?? footerDark(avg, 0.68);
  const W0 = -1500;
  const WW = VIEW.W + 3000;
  const sky = scene.add.graphics().setDepth(-22);
  sky.fillGradientStyle(far, far, avg, avg, 1, 1, 1, 1).fillRect(W0, top - SKY_EXTENT, WW, SKY_EXTENT);
  const fade = scene.add.graphics().setDepth(-19);
  fade.fillGradientStyle(avg, avg, avg, avg, 1, 1, 0, 0).fillRect(W0, top - 2, WW, SKY_BLEND);
  // COSTADOS (23-11-2026, usuario): antes, fondo oscuro liso y un degradado negro en el borde; al ir a un lado se veía un borde
  // negro. Ahora, la misma imagen espejada a cada lado: el borde empalma sin corte y al mover la cámara sigue el ambiente.
  const iw = amb.w * s;
  for (const side of [-1, 1] as const) {
    scene.add.image(VIEW.W / 2 + side * iw, top, amb.key, '__BASE').setOrigin(0.5, 0).setScale(s / (amb.pixelScale ?? 1)).setFlipX(true).setDepth(-20);
  }
}
/** cuánto entra el degradado del cielo en el borde de arriba de la imagen (px de mundo) */
const SKY_BLEND = 90;
const SKY_EXTENT = 6400;
const FLOOR_EXTENT = 6400;


// ================================================================ utilidades de dibujo

const P = (x: number, y: number) => {
  const p = project(x, y);
  return new Phaser.Math.Vector2(p.sx, p.sy);
};
const quad = (g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number) =>
  g.fillPoints([P(x0, y0), P(x0, y1), P(x1, y1), P(x1, y0)], true);

const dT = COURT.top - ALLEY;
const dB = COURT.bottom + ALLEY;
const SL = (NET_X - COURT.left) * 0.538; // línea de saque (6.40 m de 11.885 m)

/** Líneas reglamentarias (dobles, individuales, saque, marcas centrales). */
const LINES: [number, number, number, number][] = [
  [COURT.left, dT, COURT.right, dT],
  [COURT.left, dB, COURT.right, dB],
  [COURT.left, COURT.top, COURT.right, COURT.top],
  [COURT.left, COURT.bottom, COURT.right, COURT.bottom],
  [COURT.left, dT, COURT.left, dB],
  [COURT.right, dT, COURT.right, dB],
  [NET_X - SL, COURT.top, NET_X - SL, COURT.bottom],
  [NET_X + SL, COURT.top, NET_X + SL, COURT.bottom],
  [NET_X - SL, LAT_C, NET_X + SL, LAT_C],
  [COURT.left, LAT_C, COURT.left + 14, LAT_C],
  [COURT.right - 14, LAT_C, COURT.right, LAT_C],
];

function strokeLines(g: Phaser.GameObjects.Graphics, w: number, col: number, a: number) {
  g.lineStyle(w, col, a);
  for (const [x0, y0, x1, y1] of LINES) {
    const a0 = P(x0, y0);
    const a1 = P(x1, y1);
    g.lineBetween(a0.x, a0.y, a1.x, a1.y);
  }
}

function drawGrass(g: Phaser.GameObjects.Graphics) {
  // Tinte de pasto cortado sobre la textura del prado.
  g.fillStyle(0x166522, 0.24);
  quad(g, COURT.left, dT, COURT.right, dB);
  strokeLines(g, 5, 0xfffdf2, 0.96);
}

/** Mancha de luz suave (varias elipses superpuestas). */
function glow(g: Phaser.GameObjects.Graphics, x: number, y: number, rx: number, ry: number, a: number, col: number) {
  const c = P(x, y);
  for (let k = 4; k >= 1; k--) {
    g.fillStyle(col, (a * (5 - k)) / 10);
    g.fillEllipse(c.x, c.y, (rx * k) / 4, (ry * k) / 4);
  }
}

// ================================================================ pista dura (azul)

/**
 * Colores de la cancha dura: pasillos (alley), degradado de la de individuales (near → far) y luz de los focos.
 * (19-11-2026, usuario) VERDE para el PARQUE del 2v2: tonos de cancha dura verde, algo más claros que el piso de la imagen (0x289646).
 */
const HARD_COLORS = {
  blue: { alley: 0x1d4aa0, near: 0x4a97f0, far: 0x2459b8, light: 0xbfe0ff },
  green: { alley: 0x1f7a3c, near: 0x4cbf6a, far: 0x2f9452, light: 0xe0ffd8 },
  // (23-11-2026, usuario) ambiente-1 v7, piso azul pizarra (#303a62): azul más apagado que `blue` (no choca con el piso y va con el mural) y la
  // luz de los focos cálida, como los faroles. Vista previa: _temp/preview-cancha.mjs
  night: { alley: 0x2a3c7a, near: 0x4f74c8, far: 0x33529e, light: 0xffd9a0 },
  // (08-12-2026, usuario) EVENTOS, CANCHA EXTREMA: basalto morado oscuro (el piso de la imagen es #2b2840), luz de lava y halo naranja en las
  // líneas; la lava de las baldosas (fx/LavaFx.ts) resalta encima
  volcano: { alley: 0x231d33, near: 0x4a3c66, far: 0x30264a, light: 0xff9a4a, halo: 0xff7a2a },
};

function drawHard(g: Phaser.GameObjects.Graphics, C: { alley: number; near: number; far: number; light: number; halo?: number } = HARD_COLORS.blue) {
  // sin sombra ni borde oscuro alrededor (hacían que la cancha pareciera flotar): el borde es la línea blanca
  // pasillos de dobles: el tono profundo; individuales: degradado (más claro cerca)
  g.fillStyle(C.alley, 1);
  quad(g, COURT.left, dT, COURT.right, dB);
  const bands = 14;
  const near = Phaser.Display.Color.ValueToColor(C.near);
  const far = Phaser.Display.Color.ValueToColor(C.far);
  for (let b = 0; b < bands; b++) {
    const x0 = COURT.left + ((COURT.right - COURT.left) * b) / bands;
    const x1 = COURT.left + ((COURT.right - COURT.left) * (b + 1)) / bands;
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(near, far, bands - 1, b);
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1);
    quad(g, x0, COURT.top, x1 + 1, COURT.bottom);
  }

  // cuadros de saque un tono más claros
  g.fillStyle(0xffffff, 0.05);
  quad(g, NET_X - SL, COURT.top, NET_X + SL, COURT.bottom);

  // luz de focos
  glow(g, COURT.left + 240, LAT_C, 520, 150, 0.12, C.light);
  glow(g, COURT.right - 220, LAT_C, 300, 70, 0.1, C.light);

  // sombra del muro del fondo
  for (let i = 0; i < 6; i++) {
    g.fillStyle(0x061033, 0.16 * (1 - i / 6));
    quad(g, COURT.right - 40 - i * 14, dT, COURT.right, dB);
  }

  // líneas: halo neón + blanco
  strokeLines(g, 11, C.halo ?? 0x6fd0ff, C.halo ? 0.3 : 0.18);
  strokeLines(g, 5, 0xffffff, 1);
}

// ================================================================ arcilla

function drawClay(g: Phaser.GameObjects.Graphics) {
  // la textura de arcilla la pone la imagen: aquí solo se matiza y se pintan las líneas
  // sin contorno oscuro alrededor: el límite de la cancha lo marcan las líneas blancas
  // superficie: tinte cálido algo más saturado que el exterior
  g.fillStyle(0xd2561f, 0.3);
  quad(g, COURT.left, dT, COURT.right, dB);
  g.fillStyle(0xe2672a, 0.12);
  quad(g, COURT.left, COURT.top, COURT.right, COURT.bottom);

  // desgaste: zonas más pisadas detrás de cada línea de fondo y junto a la red
  const wear = (x: number, rx: number, ry: number, a: number) => {
    const c = P(x, LAT_C);
    for (let k = 3; k >= 1; k--) {
      g.fillStyle(0x7a2a0c, (a * (4 - k)) / 6);
      g.fillEllipse(c.x, c.y, (rx * k) / 3, (ry * k) / 3);
    }
  };
  wear(COURT.left + 10, 420, 70, 0.22);
  wear(COURT.right - 8, 210, 26, 0.2);

  // luz cálida de los focos
  glow(g, COURT.left + 260, LAT_C, 520, 150, 0.1, 0xffe2b0);
  glow(g, COURT.right - 220, LAT_C, 300, 70, 0.08, 0xffe2b0);

  // sombra del muro del fondo
  for (let i = 0; i < 6; i++) {
    g.fillStyle(0x3a1206, 0.13 * (1 - i / 6));
    quad(g, COURT.right - 40 - i * 14, dT, COURT.right, dB);
  }

  // líneas: blanco hueso (cinta de arcilla), sin sombra oscura
  strokeLines(g, 5, 0xfbf3e6, 1);
}
