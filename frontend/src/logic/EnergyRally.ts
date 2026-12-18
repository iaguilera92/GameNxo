import type { CineProfile } from '../fx/SmashCinematic';
import { ALLEY, COURT, NET_X } from '../config';
/**
 * (18-12-2026, log online) Lo más al fondo que puede quedar la VÍCTIMA en los guiones (canónico, campo del rival): el espejo del fondo del
 * jugador (P_X[0] = COURT.left - 70). Antes 1235-1250: en el teléfono de la víctima (espejado) quedaba en x 30-45, fuera de su zona, y al
 * soltarse la ULTI el movimiento la llevaba DE GOLPE a 100 (y el otro teléfono la veía deslizarse 55 px).
 */
export const VIC_BACK_MAX = COURT.right + 70;

/**
 * (17-11-2026) ULTI LEGENDARIA BOLA DE ENERGÍA (`energy`): guion de su CINEMÁTICA EXTRA (lógica pura, sin Phaser).
 *
 *   1) CARGA de 6 s (ENERGY_CINE, el motor de siempre fx/SmashCinematic.ts con la pantalla más oscura y un aura más fuerte)
 *      + la carga propia (fx/energyBallCine.ts), la ZONA del que la lanza encendida y la franja de su mirada. Al final, el
 *      desplazamiento fantasma de la ULTI hasta su sitio de peloteo (al fondo).
 *   2) PELOTEO AUTOMÁTICO desde DONDE ESTÁN los dos (17-11-2026: ya no se van al fondo; el rival se mueve solo en su fila) con la pelota
 *      del golpe cargado al máximo; las devoluciones del rival botan antes de llegar (como en PERSONALIZAR). El rival solo llega
 *      ESTIRÁNDOSE (3 estiradas, lados alternos) y tras la 3.ª se queda TENDIDO en el suelo (con la raqueta).
 *   3) GOLPE FINAL: la BOLA DE ENERGÍA gigante le pega al rival tendido → lo de siempre de la ULTI (aturdido + raqueta fuera).
 *
 * SOLO VISUAL: nada de esto cambia el marcador, las estadísticas ni la física (el partido está congelado mientras dura). Todo
 * sale de la posición del que golpea, la del rival y una SEMILLA: en red los dos teléfonos calculan EXACTAMENTE el mismo
 * guion con los datos de 'inferno-cine' (cada uno lo espeja a su vista).
 * Coordenadas "canónicas": las del teléfono que LANZA la ULTI (él abajo, x pequeñas; el rival arriba, x grandes).
 */

/** Carga de la ULTI LEGENDARIA: 6 s. Mismo motor que la del INFERNO (oscuridad, aura, destello) con su propio ritmo. */
export const ENERGY_CINE: CineProfile = {
  durationMs: 6000,
  hitAtMs: 6000,
  activateMs: 500,
  focusMs: 2600,
  peakMs: 4800,
  // sin las líneas ni los puntos de la carga normal: la carga LEGENDARIA la dibuja fx/energyBallCine.ts
  raysUntilMs: 0,
  releaseFromMs: 6000,
  flashAtMs: 5650,
  flashMs: 350,
  darken: 0.72, // más negro que la ULTI normal (0,45)
  rays: 0,
  particles: 0,
  glow: 1.8, // aura más fuerte
  pulseEveryMs: 100,
  colors: { core: 0xffffff, gold: 0xc8f8ff, hot: 0x1f8cff, cyan: 0x5fe8ff },
  aura: [
    [1.6, 0x1f8cff, 0.26],
    [1.25, 0x5fe8ff, 0.3],
    [0.95, 0xe8fdff, 0.3],
  ],
  flashTint: 0xf0fdff,
};

/**
 * (17-11-2026, usuario: "dura mucho antes del peloteo") La carga DEL PARTIDO: la de ENERGY_CINE (6 s, la línea de tiempo del dibujo de
 * fx/energyBallCine.ts) acortada a 1,8 s, como hace la demostración. El dibujo se llama con el tiempo reescalado: e / ENERGY_MATCH_K.
 */
export const ENERGY_MATCH_K = 1800 / ENERGY_CINE.hitAtMs; // (17-11-2026, usuario) 1,8 s (antes 2,4 s): el peloteo ya dura varios segundos
export const ENERGY_MATCH_CINE: CineProfile = {
  ...ENERGY_CINE,
  durationMs: ENERGY_CINE.durationMs * ENERGY_MATCH_K,
  hitAtMs: ENERGY_CINE.hitAtMs * ENERGY_MATCH_K,
  activateMs: ENERGY_CINE.activateMs * ENERGY_MATCH_K,
  focusMs: ENERGY_CINE.focusMs * ENERGY_MATCH_K,
  peakMs: ENERGY_CINE.peakMs * ENERGY_MATCH_K,
  releaseFromMs: ENERGY_CINE.releaseFromMs * ENERGY_MATCH_K,
  flashAtMs: ENERGY_CINE.flashAtMs * ENERGY_MATCH_K,
  flashMs: ENERGY_CINE.flashMs * ENERGY_MATCH_K,
  ultiCharge: true, // (09-12-2026, usuario) sin aros ni rayos en la carga: el sprite de concentración de las demás ULTIS (en celeste)
};

/** (17-11-2026) carga del HURACÁN: la misma (1,8 s) con su color (oro y viento) */
export const HURRICANE_MATCH_CINE: CineProfile = {
  ...ENERGY_MATCH_CINE,
  ultiCharge: true,
  colors: { core: 0xffffff, gold: 0xffd23f, hot: 0xe0a400, cyan: 0x9cf5c8 },
  aura: [
    [1.6, 0xe0a400, 0.24],
    [1.25, 0xffd23f, 0.28],
    [0.95, 0xfff6c8, 0.3],
  ],
  flashTint: 0xfff6c8,
};

/** (13-12-2026, usuario) carga del APOCALIPSIS: la de la BOLA DE ENERGÍA (1,8 s) en color FUEGO, SIN el acercamiento a la pelota */
export const APOCALIPSIS_MATCH_CINE: CineProfile = {
  ...ENERGY_MATCH_CINE,
  ultiCharge: true,
  // (15-12-2026, usuario) toda la carga NEGRA con ROJO: sprite de concentración oscuro con borde rojo, aura y brillos rojos
  darkCharge: true,
  colors: { core: 0xff4a3a, gold: 0xff1a0a, hot: 0x8a0000, cyan: 0xff2a12 },
  aura: [
    [1.6, 0x8a0000, 0.3],
    [1.25, 0xd80000, 0.32],
    [0.95, 0xff2a12, 0.26],
  ],
  flashTint: 0xff4a3a,
};

export const ENERGY_RALLY = {
  /**
   * el desplazamiento fantasma de la ULTI (INFERNO.dash 1000-1650, el MISMO acercamiento a la pelota que las demás ULTIS) se corre a este
   * instante de la carga del partido (1800 − 1650: termina justo al empezar el peloteo)
   */
  dashShiftMs: 150,
  /** pausa al empezar el peloteo (la pelota espera en la raqueta: la primera raqueta llega a su frame de golpe) */
  startMs: 160,
  /** vuelo de cada pelota del peloteo (fondo a fondo, rapidísimo) */
  // (17-11-2026, usuario) los 3 peloteos duran 3,5 s: startMs + 6 vuelos = 160 + 6 × 557 ≈ 3500 ms (antes 450 → 2,9 s; antes aún 620)
  // (18-11-2026, usuario) el doble de rápido: 279 ms (antes 557)
  flightMs: 279,
  /** vuelo de la BOLA DE ENERGÍA final (más lenta: se tiene que ver) */
  finalMs: 900,
  /**
   * (17-11-2026) antes del golpe final la BOLA DE ENERGÍA CRECE en la raqueta (fx/energyBallCine.ts drawGrow): la pelota espera
   * en la raqueta este tiempo entre la llegada de la última devolución y la salida de la bola final
   */
  growMs: 700,
  /** estiradas del rival (la última lo deja tendido) */
  returns: 3,
  /** el rival empieza a tirarse este tiempo antes de llegar la pelota */
  diveLeadMs: 180, // (18-11-2026) < flightMs (paleteo x2)
  /** los golpes del que lanza la ULTI empiezan este tiempo antes del contacto (la raqueta llega a su frame) */
  swingLeadMs: 110,
  /**
   * (21-11-2026, usuario) tras el golpe final de la BOLA DE ENERGIA el que la lanza se queda con el ULTIMO frame del clip inferno-swing (frame 9 = indice 8: la
   * raqueta del ultimo golpe) durante `finishHoldMs` y luego siguen sus sprites de siempre.
   */
  finishFrame: 8,
  finishHoldMs: 1000,
  /** la pelota llega a esta distancia lateral del sitio del rival (fuera de su alcance normal: solo llega estirándose) */
  diveReach: 115,
  /** donde queda el cuerpo del rival al final de la estirada (respecto a su sitio) */
  diveBody: 70,
  /** altura (z) de la pelota en la raqueta del que golpea / en la del rival estirado */
  zHit: 34,
  zDive: 14,
  /** devoluciones del rival: botan a esta fracción del camino y en esta fracción del tiempo del tiro (17-11-2026) */
  bounceAt: 0.78,
  bounceTime: 0.78, // = bounceAt: la pelota avanza a velocidad constante en el suelo (la escena dibuja su estela con esa velocidad)
  /** altura máxima extra del arco de cada pelota (pasa sobre la red) */
  arc: 70,
  arcFinal: 55,
};

export interface P3 {
  x: number;
  y: number;
  z: number;
}
export interface P2 {
  x: number;
  y: number;
}

export interface RallyShot {
  /** 'att' = el que lanza la ULTI; 'vic' = el rival */
  by: 'att' | 'vic';
  from: P3;
  to: P3;
  /** contacto (sale la pelota) y llegada, en ms desde el inicio del peloteo */
  t0: number;
  t1: number;
  arc: number;
  /** estirada del rival al recibirla: lado (+1 = hacia y mayor) y si es la última (se queda tendido) */
  side?: 1 | -1;
  lie?: boolean;
  /** la BOLA DE ENERGÍA final */
  final?: boolean;
  /**
   * (17-11-2026) BOTE antes de llegar (las devoluciones del rival, como en la demostración de PERSONALIZAR): punto del bote, fracción del
   * tiempo del tiro en que bota y altura del arco de cada tramo
   */
  bounce?: P3;
  tb?: number;
  arc2?: number;
}

export interface EnergyRallyPlan {
  /** sitio de peloteo del que lanza (fondo de su campo): el desplazamiento de la ULTI lo deja aquí */
  att: P2;
  /** sitio del rival (fondo del suyo) */
  vic: P2;
  shots: RallyShot[];
  /** el rival tendido (centro del cuerpo) y el punto donde le pega la bola final */
  lie: P2;
  hit: P3;
  /** fin del guion (llega la bola final) en ms desde el inicio del peloteo */
  endMs: number;
  /** (17-11-2026) 'hurricane' = guion del HURACÁN (planHurricane); 'apocalipsis' = el del METEORITO (planApocalipsis); sin él, el de la BOLA DE ENERGÍA */
  kind?: 'energy' | 'hurricane' | 'apocalipsis';
  /** (13-12-2026) APOCALIPSIS: impacto del meteorito y máximo de la explosión (sale el globo), en ms del guion */
  apoc?: { impactMs: number; peakMs: number };
  /** HURACÁN: el rival sale despedido de `vic` a `knockTo` entre t0 y t1 (ms) y queda tendido; `side` = hacia dónde cae */
  knock?: { t0: number; t1: number; to: P2; side: 1 | -1 };
  /** El atacante sube entre t0 y t1 y baja desde down0 hasta down1 (o endMs). */
  lift?: { t0: number; t1: number; down0: number; down1?: number; z: number };
  /** (18-11-2026) HURACÁN: el que la lanza corre de `from` a `to` (detrás de la T) entre t0 y t1 */
  move?: { t0: number; t1: number; from: P2; to: P2 };
  /** (30-11-2026) HELICÓPTERO: desde la T salta en diagonal (adelante y a la derecha) hasta quedar bajo el globo, girando, entre t0 y t1 */
  /** (09-12-2026) prepAt: en la T pasa del cuadro 1 al 2 (zoom y pausa HELICOPTER.prepHoldMs) antes de saltar en t0 */
  hop?: { t0: number; t1: number; spinAt: number; prepAt: number; from: P2; to: P2 };
}

/**
 * (17-11-2026) ULTI LEGENDARIA HURACÁN: los MISMOS tiempos que la BOLA DE ENERGÍA (carga 1,8 s; 3,5 s de "peloteo"; 0,7 s; 0,9 s de vuelo
 * final) con otro guion:
 *   1) golpe cargado al máximo con viento potente al rival (shot 0) → sale despedido contra el fondo y queda en el suelo (knock)
 *   2) la pelota vuelve en un GLOBITO que se queda alto sobre el que la lanza (shot 1, hasta el final de los 3,5 s)
 *   3) un TORNADO lo sube hasta la pelota (lift, durante growMs) y sale envuelto en una esfera amarilla
 *   4) SMASH final desde arriba al rival tendido (shot final, finalMs) → el impacto de siempre de la ULTI
 */
export const HURRICANE = {
  /** vuelo del golpe de viento hasta el rival */
  shotMs: 650,
  /** el rival sale despedido hasta el fondo en este tiempo */
  knockMs: 420,
  /** hasta dónde sale despedido (canónico: x del fondo del rival) */
  backX: COURT.right + 70, // = VIC_BACK_MAX (antes + 125: fuera de la zona del jugador espejado)
  /** altura (z) a la que queda el globito y donde se pega el smash; y cuánto sube el tornado al jugador */
  // (18-11-2026, usuario) salto más alto (120 → 240) y el smash más arriba (240 → 330), como en la demostración
  apexZ: 330,
  liftZ: 240,
  /** el que la lanza baja tras el smash a partir de aquí (ms después de su contacto) */
  downAfterMs: 260,
  /** (09-12-2026, usuario: "bajó muy rápido al suelo") lo que tarda en caer tras el smash, quieto en el frame 7 (antes ~640 ms, hasta el fin del guion) */
  fallMs: 1100,
  /**
   * (09-12-2026, usuario) como el TORNADO: en la T, golpes-8 cuadro 1 y luego el 2, que dura `prepHoldMs` (se agacha y se empieza a poner amarillo)
   * con un zoom chico (`zoom`, entra en `zoomInMs`); salta con el cuadro 4.
   */
  prepHoldMs: 600,
  /** lo que se le ve de pie (cuadro 1) al llegar a la T antes de agacharse */
  prepFrame1Ms: 150,
  zoom: 1.18,
  zoomInMs: 600,
  /**
   * (18-11-2026, usuario) como en la demostración: `toTMs` después de su golpe se va corriendo (`runMs`) a un poco detrás de la T (`tDepth` del
   * campo desde la red) y desde ahí salta; el salto sube en `riseMs`; el TORNADO (hoja de 8 cuadros) dura `tornadoMs` (desde la mitad ya es la
   * esfera amarilla) y luego se le ve `hoverMs` con la pose del smash antes de golpear.
   */
  toTMs: 300,
  runMs: 600,
  tDepth: 0.64,
  riseMs: 750,
  tornadoMs: 960,
  hoverMs: 500,
  /**
   * (21-11-2026, usuario) 1.er golpe tras la carga (el viento potente): su efecto sale al DOBLE de tamano (`k`), con mas sacudida y un destello, y suena
   * inferno.mp3 (clave 'inferno-hit'); el rival recibe un viento algo mayor (`blast`).
   */
  // (21-11-2026, usuario) "sigue muy pequeno": k 2 -> 3,2 y mas viento sobre el rival (2,2). Luego "no veo el primer golpe": con 3,2 el destello cubria
  // toda la pantalla y tapaba la raqueta y la pelota; queda k 2,6 con el destello mas chico y sin el flash de cámara completo.
  // (19-11-2026, usuario) "no se ve el primer golpe": la pelota vuela como BOLA DE ENERGÍA del huracán, algo MÁS GRANDE que la del smash final
  // (`ball` × la esfera de la ULTI; el smash usa 1,25) y al llegar al rival / máquina explota con un impacto (`impactK`, sacudida `impactShake`)
  // (20-11-2026, usuario) bola del 1.er golpe un poco más chica (ball 1,6 -> 1,35) y con los rayos girando AL REVÉS que en el smash final (hurricaneSpin)
  firstHit: { k: 2.6, shakeMs: 340, shake: 0.024, blast: 2.2, sound: 'inferno-hit', volume: 0.5 /* (26-11-2026, usuario) más suave */, ball: 1.35, impactK: 1.8, impactShakeMs: 320, impactShake: 0.03 },
  /**
   * (21-11-2026, usuario) tras el SMASH final el que la lanza se queda en el aire con la pose del golpe (frame 7 del clip smash-power = indice 6: raqueta a
   * la izquierda) hasta que cae al suelo; entonces sigue con sus sprites de siempre.
   */
  finishFrame: 6,
};

/** Guion del HURACÁN. `a` = sitio del que la lanza (su contacto de la ULTI); `v` = el rival (canónico, como planEnergyRally). `backX` = hasta dónde sale despedido (la demo lo acorta para que se vea el rayo final). */
export function planHurricane(a: P2, v: P2, seed: number, helicopter = false, backX: number = HURRICANE.backX): EnergyRallyPlan {
  const R = ENERGY_RALLY;
  const H = HURRICANE;
  const rnd = seeded(seed);
  const att: P2 = { x: clamp(a.x, COURT.left - 120, NET_X - 60), y: clamp(a.y, COURT.top, COURT.bottom) };
  const vic: P2 = { x: clamp(v.x, NET_X + 60, VIC_BACK_MAX), y: clamp(v.y, COURT.top - ALLEY + R.diveReach * 0.5, COURT.bottom + ALLEY - R.diveReach * 0.5) };
  // cae hacia el centro de la cancha (si está al medio, a un lado al azar)
  const side: 1 | -1 = Math.abs(vic.y - LAT_C) > HALF_W * 0.2 ? (vic.y < LAT_C ? 1 : -1) : rnd() < 0.5 ? 1 : -1;
  const peloteo = 2 * R.returns * R.flightMs; // lo que duran los 3 peloteos de la BOLA DE ENERGÍA
  // golpe, despedida y globito caben en ese tiempo (se reparten en proporción; el globito, como mínimo 0,45 s)
  const fit = Math.min(1, Math.max(0.35, (peloteo - 450) / (H.shotMs + H.knockMs)));
  const rallyEnd = R.startMs + peloteo;
  const t0 = R.startMs;
  const t1 = t0 + H.shotMs * fit;
  const knockTo: P2 = { x: Math.min(Math.max(vic.x, backX), Math.max(backX, VIC_BACK_MAX)), y: vic.y + side * R.diveBody * 0.6 };
  const k1 = t1 + H.knockMs * fit;
  // (18-11-2026) se va a un poco detrás de la T de su campo; el globito cae ahí
  const spot: P2 = { x: NET_X - (NET_X - COURT.left) * H.tDepth, y: LAT_C };
  const move = { t0: t0 + H.toTMs, t1: t0 + H.toTMs + H.runMs, from: { ...att }, to: spot };
  // (30-11-2026, usuario) HELICÓPTERO: el globito se va a la DERECHA (y un poco hacia la red): el que la lanza salta en diagonal hasta él
  const HC = HELICOPTER;
  const apex: P3 = helicopter
    ? { x: spot.x + HC.hopX + 26, y: clamp(spot.y + HALF_W * HC.hopY, COURT.top + 40, COURT.bottom - 40), z: H.apexZ }
    : { x: spot.x + 26, y: spot.y, z: H.apexZ };
  const jump0 = rallyEnd - HC.jumpLeadMs;
  const spinAt = jump0 + HC.spinLeadMs;
  // El salto y el globo completan su recorrido juntos al terminar el giro. En el cuadro 5 ya están quietos.
  // (09-12-2026, usuario: "el salto no lo está haciendo bien") HURACÁN: tras llegar a la T tiene que caber el cuadro 1 (H.prepFrame1Ms) y el cuadro 2 quieto
  // (H.prepHoldMs) ANTES de despegar; si el peloteo es corto, el globito llega más tarde (vuela más lento) y todo lo de después se corre igual
  const hurExtra = helicopter ? 0 : Math.max(0, move.t1 + H.prepFrame1Ms + H.prepHoldMs + H.tornadoMs + H.hoverMs - (rallyEnd + R.growMs));
  const arrival = helicopter ? spinAt + HC.spinMs : rallyEnd + hurExtra;
  const shots: RallyShot[] = [
    { by: 'att', from: { x: att.x + 18, y: att.y, z: R.zHit }, to: { x: vic.x - 12, y: vic.y, z: 52 }, t0, t1, arc: 26 },
    // el globito: rebota en el rival y sube despacio hasta quedar alto sobre el que la lanza
    { by: 'vic', from: { x: knockTo.x - 10, y: knockTo.y, z: 40 }, to: apex, t0: k1, t1: arrival, arc: 150 },
  ];
  const fin0 = arrival + (helicopter ? HC.windupMs : R.growMs);
  const lie: P2 = { ...knockTo };
  const hit: P3 = { x: lie.x - 6, y: lie.y, z: 12 };
  const finish = fin0 + (helicopter ? HELICOPTER.flightMs : R.finalMs);
  shots.push({ by: 'att', from: apex, to: hit, t0: fin0, t1: finish, arc: 20, final: true });
  return {
    kind: 'hurricane',
    att,
    vic,
    shots,
    lie,
    hit,
    endMs: finish,
    knock: { t0: t1, t1: k1, to: knockTo, side },
    // (18-11-2026) salta antes: tornado + pose del smash terminan justo en el golpe final (fin0)
    lift: helicopter
      ? { t0: jump0, t1: arrival, down0: fin0 + HC.swing1Ms, down1: fin0 + HC.swing1Ms + HC.landingHoldMs, z: H.liftZ }
      : { t0: fin0 - H.tornadoMs - H.hoverMs, t1: fin0 - H.tornadoMs - H.hoverMs + H.riseMs, down0: fin0 + H.downAfterMs, down1: fin0 + H.downAfterMs + H.fallMs, z: H.liftZ },
    move,
    ...(helicopter ? { hop: { t0: jump0, t1: arrival, spinAt, prepAt: jump0 - HC.prepHoldMs, from: { ...spot }, to: { x: apex.x - 26, y: apex.y } } } : {}),
  };
}

/**
 * (13-12-2026, usuario) ULTI APOCALIPSIS (docs/APOCALIPSIS.md), sobre el guion del HURACÁN. Tiempos en ms desde que termina la carga:
 *   0          golpe al cielo: la pelota roja sale disparada hacia arriba y deja la COLUMNA DE FUEGO (se mantiene y se afina)
 *   darkAt     empieza la oscuridad lenta (darkMs a negro); el CIELO de nubes y fuego entra mientras oscurece
 *   fallAt     el METEORITO nace de la grieta del cielo y baja allMs creciendo hasta todo el ancho
 *   impactMs   impacto sobre la mitad del rival: explosión (8 cuadros a expFps), el rival queda aturdido y SIN RAQUETA (solo visual)
 *   peakMs     máximo de la explosión: la pelota sale del humo del cráter como un GLOBO alto y lento (lobMs) hacia el que la lanza,
 *              que corre a ponerse debajo; vuelve la luz (lightMs)
 *   fin0       ÚLTIMO GOLPE (smash-power, con slowMs de cámara lenta antes del contacto): el golpe REAL de la ULTI (legendFinalSwing)
 *              y desde ahí la devolución de toda ULTI (legendRelease)
 * El cráter se queda hasta después del último golpe y se desvanece. Los dos teléfonos calculan lo mismo (como las demás legendarias).
 */
export const APOCALIPSIS = {
  // (13-12-2026, usuario) la columna sale de los pies, sube fuerte y rápido (columnUpMs), se mantiene un instante y se va rápido
  columnUpMs: 140,
  // (14-12-2026, usuario: "un poco más larga la columna") se mantiene más (160 -> 600) y se apaga algo más despacio (260 -> 360)
  columnHoldMs: 600,
  columnThinMs: 360,
  // después se pone oscura la pantalla (y la cámara se aleja, camOut); luego entran las nubes
  darkAt: 520,
  darkMs: 800,
  /** (13-12-2026, usuario: "no tan oscuro: que se vea la cancha y el personaje") opacidad máxima del negro */
  darkMax: 0.6,
  skyAt: 900,
  skyMs: 600,
  /** (13-12-2026, usuario) la cámara se aleja APENAS golpea (se va alejando), casi el doble de lejos, y muestra más arriba que abajo */
  camAt: 0,
  // (14-12-2026, usuario: "en la partida el ambiente se aleja mucho y queda muy abajo") 0,55 -> 0,42 (se aleja menos)
  camOut: 0.42,
  camMs: 1400,
  /** (13-12-2026, usuario) al alejarse enfoca MÁS ARRIBA del ambiente (px del mundo que sube la cámara); lo que falte, degradado oscuro */
  // (14-12-2026, usuario: "40 % más de alto arriba") 420 -> 900: con camOut 0,55 lo que se ve sobre el borde de arriba de antes pasa de
  // ~1200 a ~1680 px del mundo (+40 %); abajo se pierden ~120 px (el borde queda en ~1160, bajo los pies de tu personaje en 1010)
  // (14-12-2026, usuario: "subamos un poco más, 20 %: más del lado del rival, menos del jugador") 900 -> 1156 (+20 % del alto de la pantalla,
  // 1280): el borde de abajo queda en ~906 px del mundo, sobre tus pies (1010): de tu personaje se ve de las rodillas para arriba
  // (14-12-2026, usuario, en partida) 1156 -> 760: sube menos (el ambiente ya no queda tan abajo); el borde de abajo sigue en ~980 px
  // (14-12-2026, usuario: "menos alto arriba, un 20 %") 760 -> 608
  camUp: 608,
  // el meteorito viene desde ARRIBA (fuera de la pantalla), ya GRANDE (meteorFrom × el ancho), y baja lento hasta la T del rival, frenando
  // (meteorTo × el ancho al llegar)
  fallAt: 1400,
  // (14-12-2026, usuario: "que caiga 1 s más rápido y que la explosión se vea ese segundo más") 4000 -> 3000 (holdMs +1000: el resto no se corre)
  // (14-12-2026, usuario: "a la caída dale un segundo más") 3000 -> 4000 otra vez
  // (14-12-2026, usuario: "que caiga un poco más lento, +0,5 s") 4000 -> 4500
  fallMs: 4500,
  /** (14-12-2026, usuario) cuánto antes del impacto empieza a temblar la pantalla (sube hasta el choque) */
  preShakeMs: 900,
  // (13-12-2026, usuario: "no debe agrandarse") viene GRANDE desde arriba (del mismo tamaño todo el camino) y solo BAJA hasta la T
  meteorFrom: 0.57, // (13-12-2026, usuario) un 15 % menos de ancho por cada lado (30 % en total) que antes (0,82): se ve el meteorito entero
  /** deriva de las nubes (px por s): la de atrás hacia un lado y la de adelante más rápido hacia el otro */
  skyDrift: 7,
  skyFrontDrift: -15,
  meteorTo: 0.57,
  /** la explosión, un poco más grande que el meteorito */
  // (14-12-2026, usuario: "la explosión un poco más grande") 1,3 -> 1,6 veces el ancho del meteorito
  // (14-12-2026, usuario: "la explosión más grande") 1,6 -> 2,0
  expK: 2.0,
  /** la T: fracción del medio campo desde la red (la línea de saque) */
  tFrac: 0.538,
  /** (14-12-2026, usuario: "más partículas al cargar") partículas que llegan al cuerpo en la carga (las demás legendarias: 24) */
  chargeOrbs: 52,
  /** (14-12-2026, usuario: "el doble de tiempo, no se aprecia el impacto") 14 -> 7: la explosión dura el doble (8 cuadros, ~1,1 s) */
  expFps: 7,
  /** cuadro (1..8) de la explosión desde el que se cuenta holdMs hasta que sale el globo */
  peakFrame: 5,
  /** (14-12-2026, usuario: "unos 3 s más para ver la explosión y cómo quedó la cancha") espera tras el máximo, aún oscuro y con la cámara
   *  alejada, antes de que vuelva la luz y salga el globo */
  // (14-12-2026, usuario: "quítale 1 o 2 s a la cancha con el cráter; al terminar la explosión debe aparecer el globo") 4000 -> 2000; la
  // explosión se apaga justo hasta este momento (apocalipsisCine: su fundido termina en peakMs), así el globo sale cuando ella termina
  // (14-12-2026, usuario: "el globo un poco antes, justo a la mitad de la explosión") 2000 -> 0: sale en el cuadro peakFrame (5 de 8)
  holdMs: 0,
  lobMs: 1200,
  /** (14-12-2026) el globo llega arriba de la T este tiempo antes del smash final (queda flotando, como en el HURACÁN) */
  // (14-12-2026, usuario: "el aro se ve mal con la pelota en movimiento") 300 -> 700: la pelota llega antes y espera QUIETA mientras sale el aro
  lobWaitMs: 700,
  /** altura de la pelota al llegar al golpe final (alta: smash por arriba) y del arco del globo */
  hitZ: 175,
  lobArc: 300,
  lightMs: 1000,
  /** el que la lanza corre bajo el globo (desde el máximo) */
  moveMs: 700,
  /** cámara lenta antes del contacto: dura slowMs de guion a slowK de velocidad */
  slowMs: 200,
  slowK: 0.3,
  /** vuelo del golpe final hasta el rival (lo lleva el tiro real tras legendRelease) */
  finalMs: 700,
} as const;

/** (14-12-2026) ms del guion en que vuelve la luz y sale el globo: el cuadro peakFrame de la explosión + holdMs (partido y EN ACCIÓN) */
export function apocalipsisPeakMs(): number {
  const AP = APOCALIPSIS;
  return AP.fallAt + AP.fallMs + Math.round(((AP.peakFrame - 1) * 1000) / AP.expFps) + AP.holdMs;
}

/** Guion del APOCALIPSIS.  = sitio del que la lanza (su contacto de la ULTI);  = el rival (canónico). */
export function planApocalipsis(a: P2, v: P2, _seed: number): EnergyRallyPlan {
  const AP = APOCALIPSIS;
  const att: P2 = { x: clamp(a.x, COURT.left - 120, NET_X - 60), y: clamp(a.y, COURT.top, COURT.bottom) };
  const vic: P2 = { x: clamp(v.x, NET_X + 60, VIC_BACK_MAX), y: clamp(v.y, COURT.top, COURT.bottom) };
  const impactMs = AP.fallAt + AP.fallMs;
  const peakMs = apocalipsisPeakMs();
  // (14-12-2026, usuario: "el smash final simula el del HURACÁN, sin el tornado; el círculo rojo fuerte, con rayos") con la luz corre a la T
  // (HURRICANE.runMs), ahí cuadro 1 y 2 de golpes-8, SALTA (lift, como el HURACÁN) y en el aire se vuelve el círculo rojo con rayos (lo que
  // en el HURACÁN dura el tornado), sale de él con la pose del smash (hoverMs) y remata desde arriba. El globo sale del cráter y llega
  // arriba de la T (apexZ) un poco antes del golpe
  const H = HURRICANE;
  const spot: P2 = { x: NET_X - (NET_X - COURT.left) * H.tDepth, y: LAT_C };
  const move = { t0: peakMs, t1: peakMs + H.runMs, from: { ...att }, to: spot };
  const lift0 = move.t1 + H.prepFrame1Ms + H.prepHoldMs;
  const fin0 = lift0 + H.tornadoMs + H.hoverMs;
  const apex: P3 = { x: spot.x + 26, y: spot.y, z: H.apexZ };
  const hit: P3 = { x: vic.x - 6, y: vic.y, z: 30 };
  const shots: RallyShot[] = [
    // el globo sale del humo del cráter (el rival) y sube alto y lento hasta arriba de la T
    { by: 'vic', from: { x: vic.x - 10, y: vic.y, z: 30 }, to: apex, t0: peakMs, t1: fin0 - AP.lobWaitMs, arc: AP.lobArc },
    { by: 'att', from: apex, to: hit, t0: fin0, t1: fin0 + AP.finalMs, arc: 20, final: true },
  ];
  return {
    kind: 'apocalipsis',
    att,
    vic,
    shots,
    lie: { ...vic },
    hit,
    endMs: fin0 + AP.finalMs,
    move,
    lift: { t0: lift0, t1: lift0 + H.riseMs, down0: fin0 + H.downAfterMs, down1: fin0 + H.downAfterMs + H.fallMs, z: H.liftZ },
    apoc: { impactMs, peakMs },
  };
}

/**
 * ULTI LEGENDARIA HELICÓPTERO (sobre el guion del HURACÁN). `hopX` / `hopY`: el globito cae adelante y a la
 * derecha de la T (hopY × medio ancho de la cancha) y el salto va en diagonal hasta él. `zoom`: acercamiento de la cámara mientras gira.
 * (09-12-2026, usuario) NUEVA SECUENCIA: en la T, cuadro 1 y luego 2 de golpes-8 (zoom y pausa `prepHoldMs`); salta con el cuadro 4; el helicóptero
 * (`spinMs`, giro más lento: `turnMs`) arranca en diagonal (`diagTilt`) y se va acomodando todo el giro hasta quedar volteado; el cuadro 5 pasa rápido (`frame5Ms`) y queda en el
 * 6 (`windupMs`: aparece el aro y la pelota se carga); golpea en el 7 y cae en el 8.
 */
export const HELICOPTER = { jumpLeadMs: 450, spinLeadMs: 220, spinMs: 1400, turnMs: 340, /* (15-12-2026, usuario) 260 -> 340: cada vuelta del giro del TORNADO ~30 % más lenta (la duración total del giro no cambia) */ tiltMs: 70, windupMs: 700, swing1Ms: 35, prepHoldMs: 600, diagTilt: Math.PI / 4, frame5Ms: 80, landingHoldMs: 1000, flightMs: 560, hopX: 60, hopY: 0.5, zoom: 1.4, zoomInMs: 700, /* (18-12-2026, usuario: el zoom salía de golpe) 450 -> 520 */ zoomOutMs: 520 } as const;

/**
 * (18-12-2026, usuario: "el zoom de las cinemáticas muy de golpe") curva de la cámara del TORNADO y el HURACÁN al acercarse y al alejarse
 * (smootherstep: arranca y frena sin tirón). La misma en el partido (LegendCtl.legendHeliCam / legendCamBack) y en PERSONALIZAR / Tienda
 * (fx/energyDemo.ts). `u` 0..1.
 */
export function ultiCamEase(u: number): number {
  const x = clamp(u, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}
export const HELICOPTER_GUARD_LEAD_MS = 120;
/** último cuadro de la hoja del TORNADO (0-7: el 8.º), con el que baja tras el golpe final */
export const HELICOPTER_LAST_FRAME = 7;

function helicopterHopProgress(t: number, hop: NonNullable<EnergyRallyPlan['hop']>) {
  const u = clamp((t - hop.t0) / (hop.t1 - hop.t0), 0, 1);
  return easeOut(u);
}

/** La hoja del jugador gira con los cuadros 1–4, carga invertida en 5–6 y golpea en 7. */
export function helicopterSpinFrame(elapsedMs: number): number {
  return Math.floor((Math.max(0, elapsedMs) % HELICOPTER.turnMs) * 4 / HELICOPTER.turnMs);
}

/** Pose y orientación del personaje durante el Tornado. */
export function helicopterPose(spinElapsedMs: number, uprightSheet = false): { frame: number; tilt: number; align?: number } {
  const H = HELICOPTER;
  if (uprightSheet) {
    const impact = H.spinMs + H.windupMs;
    if (spinElapsedMs < H.spinMs) {
      const t = Math.max(0, spinElapsedMs);
      // (09-12-2026, usuario) arranca en diagonal (diagTilt) y se va acomodando durante TODO el giro hasta quedar volteado (cabeza abajo, PI)
      const remaining = H.spinMs - t;
      const u = clamp(t / H.spinMs, 0, 1);
      const tilt = H.diagTilt + (Math.PI - H.diagTilt) * u * u * (3 - 2 * u);
      return { frame: helicopterSpinFrame(t), tilt, align: clamp(1 - remaining / 180, 0, 1) };
    }
    if (spinElapsedMs < impact) {
      // el cuadro 5 pasa rápido (frame5Ms); se queda en el 6 mientras aparece el aro
      return { frame: spinElapsedMs < H.spinMs + H.frame5Ms ? 4 : 5, tilt: Math.PI, align: 1 };
    }
    if (spinElapsedMs < impact + H.swing1Ms) return { frame: 6, tilt: Math.PI, align: 1 };
    const roll = clamp((spinElapsedMs - impact - H.swing1Ms) / 260, 0, 1);
    return { frame: 7, tilt: -Math.PI * (1 + Math.cos(roll * Math.PI)) / 2, align: 1 - roll };
  }
  if (spinElapsedMs < H.spinMs) {
    const t = Math.max(0, spinElapsedMs);
    const lean = Math.min(1, t / H.tiltMs);
    return { frame: Math.floor((t % H.turnMs) * 6 / H.turnMs), tilt: Math.sin(lean * Math.PI / 2) * Math.PI / 2 };
  }
  const windup = (spinElapsedMs - H.spinMs) / H.windupMs;
  if (windup < 1) return { frame: 5, tilt: Math.cos(windup * Math.PI / 2) * Math.PI / 2 };
  const swing = spinElapsedMs - H.spinMs - H.windupMs;
  return { frame: swing < H.swing1Ms ? 6 : 7, tilt: 0 };
}

/** HURACÁN: altura extra (z) del que la lanza en `t` (el tornado lo sube; baja tras el smash). 0 en la BOLA DE ENERGÍA. */
export function attackerLiftAt(plan: EnergyRallyPlan, t: number): number {
  const L = plan.lift;
  if (!L || t < L.t0) return 0;
  if (t < L.t1) return L.z * (plan.hop ? helicopterHopProgress(t, plan.hop) : easeOut((t - L.t0) / Math.max(1, L.t1 - L.t0)));
  if (t < L.down0) return L.z;
  const u = clamp((t - L.down0) / Math.max(1, (L.down1 ?? plan.endMs) - L.down0), 0, 1);
  return L.z * (1 - u * u);
}

/** PRNG pequeño y determinista (mulberry32): mismo `seed` → misma secuencia en los dos teléfonos. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const LAT_C = (COURT.top + COURT.bottom) / 2;
const HALF_W = (COURT.bottom - COURT.top) / 2;

/**
 * Guion del peloteo. `a` = donde golpearía la ULTI el que la lanza; `v` = el rival; coordenadas canónicas (las del que lanza).
 * Los dos quedan en el FONDO de su campo (larga distancia) y cerca del centro (las estiradas no se salen de la cancha).
 */
export function planEnergyRally(a: P2, v: P2, seed: number): EnergyRallyPlan {
  const R = ENERGY_RALLY;
  const rnd = seeded(seed);
  // (17-11-2026, usuario) los dos se quedan DONDE ESTÁN (ya no se van al fondo): el que lanza, en su sitio; el rival, en su FILA (su x),
  // y solo se mueve de lado al estirarse. La y se acota lo justo para que las estiradas no se salgan de la cancha.
  const att: P2 = { x: clamp(a.x, COURT.left - 120, NET_X - 60), y: clamp(a.y, COURT.top, COURT.bottom) };
  const vic: P2 = { x: clamp(v.x, NET_X + 60, VIC_BACK_MAX), y: clamp(v.y, COURT.top - ALLEY + R.diveReach * 0.5, COURT.bottom + ALLEY - R.diveReach * 0.5) };
  // raqueta del que lanza: delante de su cuerpo, hacia la red; se mueve un poco de lado entre golpes
  const attHit = (k: number): P3 => {
    const off = k === 0 ? 0 : (rnd() < 0.5 ? -1 : 1) * (18 + rnd() * 16);
    return { x: att.x + 18, y: clamp(att.y + off, COURT.top + 30, COURT.bottom - 30), z: R.zHit };
  };
  // la 1.ª estirada, hacia el centro si el rival está cerca de una banda (así no se tira fuera de la cancha); luego alternan
  const r0 = rnd();
  let side: 1 | -1 = Math.abs(vic.y - LAT_C) > HALF_W * 0.35 ? (vic.y < LAT_C ? 1 : -1) : r0 < 0.5 ? 1 : -1;
  const shots: RallyShot[] = [];
  let t = R.startMs;
  let from = attHit(0);
  let lie: P2 = { ...vic };
  for (let i = 0; i < R.returns; i++) {
    const last = i === R.returns - 1;
    const c: P3 = { x: vic.x - 12, y: vic.y + side * R.diveReach, z: R.zDive };
    shots.push({ by: 'att', from, to: c, t0: t, t1: t + R.flightMs, arc: R.arc, side, lie: last });
    t += R.flightMs;
    const back = attHit(i + 1);
    // la devolución del rival BOTA en el campo del que lanza antes de llegarle (como en PERSONALIZAR)
    const bounce: P3 = { x: c.x + (back.x - c.x) * R.bounceAt, y: c.y + (back.y - c.y) * R.bounceAt, z: 0 };
    shots.push({ by: 'vic', from: c, to: back, t0: t, t1: t + R.flightMs, arc: R.arc + 40, bounce, tb: R.bounceTime, arc2: 26 });
    t += R.flightMs;
    from = back;
    if (last) lie = { x: vic.x, y: vic.y + side * R.diveBody };
    side = side === 1 ? -1 : 1;
  }
  const hit: P3 = { x: lie.x - 6, y: lie.y, z: 12 };
  t += R.growMs; // la bola crece en la raqueta (la pelota espera ahí: shotAt sigue en la devolución anterior, ya llegada)
  shots.push({ by: 'att', from, to: hit, t0: t, t1: t + R.finalMs, arc: R.arcFinal, final: true });
  return { att, vic, shots, lie, hit, endMs: t + R.finalMs };
}

/** Posición de la pelota en `t` dentro del tiro `sh` (escribe en `out`, sin crear objetos). Antes del contacto, en la raqueta. */
export function shotBallAt(sh: RallyShot, t: number, out: P3): P3 {
  const u = clamp((t - sh.t0) / (sh.t1 - sh.t0), 0, 1);
  if (sh.bounce && sh.tb) {
    // dos tramos: hasta el bote y del bote a la raqueta
    const b = sh.bounce;
    const first = u < sh.tb;
    const a = first ? sh.from : b;
    const z = first ? b : sh.to;
    const k = first ? u / sh.tb : (u - sh.tb) / (1 - sh.tb);
    const h = first ? sh.arc : (sh.arc2 ?? 20);
    out.x = a.x + (z.x - a.x) * k;
    out.y = a.y + (z.y - a.y) * k;
    out.z = a.z + (z.z - a.z) * k + 4 * h * k * (1 - k);
    return out;
  }
  out.x = sh.from.x + (sh.to.x - sh.from.x) * u;
  out.y = sh.from.y + (sh.to.y - sh.from.y) * u;
  out.z = sh.from.z + (sh.to.z - sh.from.z) * u + 4 * sh.arc * u * (1 - u);
  return out;
}

/** Tiro en curso en `t` (el último que ya salió o, antes del primero, el primero). */
export function shotAt(plan: EnergyRallyPlan, t: number): RallyShot {
  let cur = plan.shots[0];
  for (const sh of plan.shots) if (t >= sh.t0) cur = sh;
  return cur;
}

const easeOut = (u: number) => 1 - (1 - u) * (1 - u);

/**
 * Dónde está el RIVAL en `t`: en su sitio; en cada estirada se lanza de lado (llega con el cuerpo a `diveBody` justo al tocar
 * la pelota) y en la recuperación vuelve a su sitio; tras la última se queda tendido. Escribe en `out`.
 */
export function victimAt(plan: EnergyRallyPlan, t: number, out: P2): P2 {
  const R = ENERGY_RALLY;
  out.x = plan.vic.x;
  out.y = plan.vic.y;
  if (plan.knock) {
    // HURACÁN: en su sitio hasta el golpe; sale despedido hacia el fondo (frenando) y se queda tendido allí
    const K = plan.knock;
    if (t <= K.t0) return out;
    const u = easeOut(clamp((t - K.t0) / Math.max(1, K.t1 - K.t0), 0, 1));
    out.x = plan.vic.x + (K.to.x - plan.vic.x) * u;
    out.y = plan.vic.y + (K.to.y - plan.vic.y) * u;
    return out;
  }
  for (const sh of plan.shots) {
    if (sh.by !== 'att' || sh.final || !sh.side) continue;
    const d0 = sh.t1 - R.diveLeadMs;
    if (t < d0) break;
    const body = plan.vic.y + sh.side * R.diveBody;
    if (t <= sh.t1) {
      out.y = plan.vic.y + (body - plan.vic.y) * easeOut((t - d0) / R.diveLeadMs);
      return out;
    }
    if (sh.lie) {
      out.y = body;
      return out;
    }
    // recuperación: vuelve a su sitio antes de la siguiente estirada
    const back = R.flightMs * 2 - R.diveLeadMs - 40;
    const u = clamp((t - sh.t1 - 80) / Math.max(1, back - 80), 0, 1);
    out.y = body + (plan.vic.y - body) * u;
  }
  return out;
}

/** Dónde está el que lanza en `t`: va de lado a la raqueta de cada golpe suyo (cuerpo = raqueta − 18 en x). */
export function attackerAt(plan: EnergyRallyPlan, t: number, out: P2): P2 {
  // (18-11-2026) HURACÁN: en su sitio, corre a detrás de la T y se queda ahí (salta desde ahí)
  // (30-11-2026) HELICÓPTERO: el salto en diagonal desde la T hasta quedar bajo el globo
  const J = plan.hop;
  if (J && t >= J.t0) {
    const e = helicopterHopProgress(t, J);
    out.x = J.from.x + (J.to.x - J.from.x) * e;
    out.y = J.from.y + (J.to.y - J.from.y) * e;
    return out;
  }
  const M = plan.move;
  if (M) {
    const u = clamp((t - M.t0) / Math.max(1, M.t1 - M.t0), 0, 1);
    const e = u * u * (3 - 2 * u);
    out.x = M.from.x + (M.to.x - M.from.x) * e;
    out.y = M.from.y + (M.to.y - M.from.y) * e;
    return out;
  }
  out.x = plan.att.x;
  out.y = plan.att.y;
  let prevY = plan.att.y;
  for (const sh of plan.shots) {
    if (sh.by !== 'att') continue;
    const y = sh.from.y;
    // llega a su raqueta durante el vuelo de la pelota anterior (los 400 ms antes del contacto)
    const m0 = sh.t0 - 250; // (18-11-2026) paleteo x2 (antes 400)
    if (t < m0) break;
    out.y = t >= sh.t0 ? y : prevY + (y - prevY) * easeOut((t - m0) / 250);
    prevY = y;
    if (t < sh.t0) break;
  }
  return out;
}

/** Espejo de un punto canónico a la vista del otro teléfono (mismo espejo que net/mirror.ts). */
export function mirrorP<T extends P2>(p: T, out: T): T {
  out.x = COURT.left + COURT.right - p.x;
  out.y = 2 * LAT_C - p.y;
  return out;
}
