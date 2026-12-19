/**
 * PROTOCOLO Socket.IO de NxoGames (multijugador 1v1). Nombres de eventos y forma de sus datos.
 *
 * ESTE ARCHIVO ESTÁ DUPLICADO en frontend/src/net/protocol.ts (cliente y servidor son proyectos
 * independientes). Si cambias uno, copia el otro: deben ser idénticos. Documentación: docs/MULTIJUGADOR.md
 *
 * Modelo de sincronización: "autoridad por posesión".
 *  - Cada teléfono ejecuta el motor de siempre (MatchScene) con SU jugador abajo y el rival como "bot" sin IA.
 *  - Al golpear (o sacar), el cliente envía la pelota resultante (HIT). El otro la aplica como un golpe del rival.
 *  - La pelota en juego tiene UN juez: el cliente que la RECIBE. Él decide punto / falta / let y lo avisa (POINT).
 *  - El servidor reenvía los mensajes, lleva el marcador OFICIAL con los POINT y declara el final (OVER).
 * Coordenadas: cada cliente envía las suyas (su jugador abajo); el receptor las espeja (ver frontend/src/net/mirror.ts).
 */

export const EV = {
  // ---- cliente -> servidor
  /** buscar rival (pulsar JUGAR = listo para jugar) */
  FIND: 'mm:find',
  /** cancelar la búsqueda */
  CANCEL: 'mm:cancel',
  /** la escena del partido ya cargó (cuando están los dos, el servidor manda START) */
  READY: 'game:ready',
  /** volver a un partido tras un corte (data: ResumeRequest) */
  RESUME: 'game:resume',
  /** LOG de diagnóstico del partido (data: { e: [ {ev, ...} ] }): solo lo guarda el servidor, no se reenvía */
  LOG: 'game:log',
  /** estado del propio jugador (~20 Hz): se reenvía al rival */
  STATE: 'game:state',
  /** golpe / saque propio con la pelota resultante: se reenvía al rival */
  HIT: 'game:hit',
  /** acciones visuales y de habilidades (lanzamiento, DASH, carga…): se reenvía al rival */
  ACTION: 'game:action',
  /** el juez de la pelota avisa un punto / falta / let: marcador oficial en el servidor + rival */
  POINT: 'game:point',
  /** rendición / salir del partido */
  LEAVE: 'game:leave',

  // ---- servidor -> cliente
  SEARCHING: 'mm:searching',
  MATCHED: 'mm:matched',
  TIMEOUT: 'mm:timeout',
  CANCELLED: 'mm:cancelled',
  ERROR: 'mm:error',
  START: 'game:start',
  OPPONENT_LEFT: 'game:opponent-left',
  /** el rival se cortó: el partido queda en pausa mientras reconecta (como mucho RECONNECT_GRACE_MS) */
  OPPONENT_AWAY: 'game:opponent-away',
  /** el rival volvió (data: ScoreMsg oficial): se rejuega el punto en curso */
  OPPONENT_BACK: 'game:opponent-back',
  /** 2v2: el compañero se cortó o se fue (data: { gone: boolean }): un BOT juega por él; gone = ya no vuelve */
  MATE_AWAY: 'game:mate-away',
  /** 2v2: el compañero volvió y recupera su personaje */
  MATE_BACK: 'game:mate-back',
  /** (18-12-2026) 2v2: el otro humano aún no carga el partido (data: MateWaitMsg). A los MATE_WAIT_MS se empieza sin él: su personaje lo mueve el host
   * y, cuando carga, entra en su lugar (START con role y score) */
  MATE_WAIT: 'game:mate-wait',
  /** (19-11-2026) 2v2: se fue el ANFITRIÓN y este teléfono PASA A SER el anfitrión (simula a los bots y juzga los puntos; data: ScoreMsg) */
  PROMOTED: 'game:promoted',
  /** reconexión aceptada (data: ResumedMsg) */
  RESUMED: 'game:resumed',
  SCORE: 'game:score',
  OVER: 'game:over',
} as const;

/** rol en la sala: host = quien la creó (saca el primer juego), guest = quien se unió */
export type Role = 'host' | 'guest';

import type { ZoneStatLevels } from '../domain/zoneProgress';

export interface PlayerProfile {
  name: string;
  level: number;
  skin: string;
  zoneStats?: ZoneStatLevels;
  /** efecto de carga elegido: classic | fire | energy | tulip (sin él, el rival usa el de su personaje) */
  charge?: string;
  /** ESTILO DE COLOR del personaje (azul, verde…; sin él o 'classic' = colores de siempre) */
  color?: string;
  /** victorias totales del jugador (se muestran bajo su nombre en la pantalla VS; sin dato o 0 = no se muestra) */
  wins?: number;
  masteredCharacters?: number;
  /** MARCO del perfil (id de liga: bronze … challenger; se ve en la placa de la pantalla VS). Sin él = sin marco */
  frame?: string;
  /** ESTILO DE ZONA (fire | shadow; sin él = Eléctrica): cómo se ve su ZONA en el partido */
  zone?: string;
  /** (10-12-2026) MASCOTA equipada (perro | flaca | gorda; sin ella = ninguna): el rival online la ve seguirte en el partido, salvo que él tenga AJUSTES > OCULTAR MASCOTAS */
  mascota?: string;
  /** Liga actual para filtrar amistosos tutoriales; no se usa para premios ni ranking. */
  league?: string;
}

/** modo de la partida: 1v1 (de siempre) o 2v2 (21-11-2026; desde el 19-12-2026 hasta 4 humanos en 4 puestos, los vacíos son bots que simula el host) */
export type GameMode = '1v1' | '2v2';

/**
 * (19-12-2026, usuario: "se confunden los que sacan"; el log mostró 3 navegadores con la versión anterior y 1 teléfono con la nueva)
 * VERSIÓN DEL PROTOCOLO DEL PARTIDO: súbela (+1) en todo cambio que haga que dos versiones no puedan jugar juntas (quién saca, puestos,
 * mensajes del partido, reglas que cada teléfono calcula por su cuenta). El servidor solo empareja jugadores con el mismo número.
 */
export const NET_PROTO = 2;

export interface FindRequest {
  profile: PlayerProfile;
  /** Último escenario de 1v1. null indica que el cliente admite el sorteo del servidor y aún no jugó. */
  lastAmbiente?: string | null;
  /** sin él, '1v1' */
  mode?: GameMode;
  /** (27-11-2026) clave de sala privada (duelo entre amigos) */
  key?: string;
  /** (27-11-2026) id del teléfono (el de AMIGOS): el servidor anota rivales y compañeros para SUGERENCIAS */
  device?: string;
  /** Amistoso de progreso: no emparejar contra Oro o superior. */
  friendly?: boolean;
  /** (19-12-2026) versión del protocolo del partido (NET_PROTO): el servidor solo junta a los que mandan la misma */
  proto?: number;
}

export interface SearchingMsg {
  roomId: string;
  /** ms hasta que el servidor cancele la búsqueda */
  timeoutMs: number;
  players: number;
}

export interface MatchedMsg {
  roomId: string;
  /** Escenario de 1v1 elegido por el servidor para ambos jugadores. */
  ambiente?: string;
  role: Role;
  opponent: PlayerProfile;
  /** modo de la sala (sin él, '1v1'). En '2v2' opponent es el COMPAÑERO (no hay rival humano: los rivales son bots que simula el host) */
  mode?: GameMode;
  /** reglas del partido (las mismas que el modo BOT) */
  gamesToWin: number;
  /** clave para reconectar a esta sala si se corta la conexión (game:resume) */
  token?: string;
  /**
   * (19-12-2026) 2v2: tu PUESTO (0 = quien creó la sala, 1 = su compañero, 2 y 3 = los rivales) y el perfil de cada puesto (null = bot que
   * simula el anfitrión). Sin ellos (servidor antiguo) eres el puesto 0 o 1 según `role` y los rivales son bots.
   */
  seat?: number;
  seats?: (PlayerProfile | null)[];
}

/**
 * (19-12-2026) 2v2: en los mensajes del partido reenviados (STATE, HIT, ACTION) el servidor agrega `sf` = el PUESTO de quien lo mandó.
 * El actor `a` lo pone el emisor desde su lado (0 = él, 1 y 2 = sus rivales, 3 = su compañero bot); MatchNet lo traduce al de quien lo recibe.
 */
export interface SeatFrom {
  sf?: number;
}

/** (19-12-2026) 2v2: aviso de un humano que se fue / volvió, con su puesto (sin él, el compañero) */
export interface MateAwayMsg {
  gone?: boolean;
  late?: boolean;
  seat?: number;
}

/** Reconexión: la sala y la clave que dio el emparejamiento. */
export interface ResumeRequest {
  roomId: string;
  token: string;
}

/** Reconexión aceptada: marcador oficial (se rejuega el punto en curso desde él). */
/** (18-12-2026) 2v2: quiénes faltan por cargar y cuánto se espera antes de empezar sin ellos */
export interface MateWaitMsg {
  names: string[];
  ms: number;
}

/** salida del partido. (18-12-2026) 2v2: `role` = el rol que queda (cambia si el host no llegó a cargar); `score` = llegó tarde, entra al punto en curso */
export interface StartMsg {
  roomId: string;
  role?: Role;
  /** (19-12-2026) 2v2: tu puesto (no cambia aunque cambie el rol) */
  seat?: number;
  /** (19-12-2026) 2v2: puesto del anfitrión (0 salvo que se haya heredado, p. ej. si el creador no cargó a tiempo) */
  hs?: number;
  score?: ScoreMsg;
}

export interface ResumedMsg {
  score: ScoreMsg;
  /** (14-12-2026) el partido ya tuvo la salida (START). false = volvió durante la pantalla VS o la carga: aún no empieza */
  started?: boolean;
}

export interface ErrorMsg {
  code: 'already_searching' | 'already_in_room' | 'invalid' | 'not_in_room' | 'maintenance';
  message: string;
}

/** Pelota (estado físico completo) en coordenadas del emisor. */
export interface BallWire {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** amortiguación / fricción especiales (dejada muerta); 0 = normales. damp > 1 (09-12-2026) = 1 + restitución del PRIMER bote, sin el reescalado por la gravedad propia (ESPECIAL en la red; Ball.stepBall) */
  damp?: number;
  fric?: number;
  /** aceleración lateral del saque con efecto (curva en el aire); el receptor la espeja */
  ay?: number;
  /** gravedad propia de este vuelo (globo disparado del duelo / cargado al máximo); el receptor la usa tal cual */
  g?: number;
  /** DROP SHOT 0: efecto hacia atrás (al botar vuelve sobre la red); el receptor lo usa tal cual */
  back?: number;
}

/** Estado del propio jugador (coordenadas del emisor). */
export interface StateMsg {
  t: number;
  x: number;
  y: number;
  moving: boolean;
  dirX: number;
  facing: number;
  charging: boolean;
  stunned: boolean;
  /**
   * Punto al que pertenece el estado: 2·puntos jugados + 1 si el emisor ya se colocó para el saque de ese punto.
   * El receptor descarta los estados de un punto anterior (el rival "volvía corriendo" al empezar cada punto).
   */
  pt?: number;
  /** 2v2: de quién es el estado (0 = el emisor; 1 y 2 = los bots que simula el host). Sin él, 0 */
  a?: number;
  /**
   * (16-12-2026) número de secuencia del estado (entero 0..65535, por actor `a`, da la vuelta): el receptor descarta los
   * más viejos que el último aplicado. Los clientes antiguos no lo mandan.
   */
  n?: number;
}

export type HitKind = 'hit' | 'serve';

export interface HitMsg {
  seq: number;
  /** hora del golpe en el reloj del emisor (el de StateMsg.t): el receptor compensa lo que tardó en llegar */
  t?: number;
  kind: HitKind;
  ball: BallWire;
  /** posición del que golpea en el momento del golpe */
  x: number;
  y: number;
  /** tipo visual de golpe (normal, side, lob, drop) */
  shotKind: string;
  /** bola de fuego (SMASH / INFERNO): al recibirla se aplica el impacto de siempre */
  power: boolean;
  inferno: boolean;
  charged: boolean;
  /** animación: remate por arriba / volea (valores REALES del golpe del emisor) */
  overhead: boolean;
  volley: boolean;
  /** remate con salto (SMASH o remate del globo en el círculo) y choque eléctrico de la carga al 100 %: el receptor los repite */
  special?: boolean;
  shock?: boolean;
  /** impacto visual especial de la carga completa en el contacto (incluye DROP SHOT 0) */
  chargePerfect?: boolean;
  /** La devolución usa el combo de la pasiva del actor. */
  combo?: boolean;
  /** (cambio 932) COMBO: ms que el rival queda arrastrado al devolverlo (según la figura; 0..2000) */
  comboPush?: number;
  spinCombo?: boolean;
  defensive?: boolean;
  rallyFault?: 'net' | 'out';
  /** saque con efecto (violeta); en saques normales no viene */
  serveSpin?: boolean;
  /** (08-12-2026, usuario) saque EXACTO (golpe justo en lo más alto): el aviso de velocidad sale ROJO; sin el campo, el color por km/h */
  serveExact?: boolean;
  /** estirada: lado hacia el que se tira, en las coordenadas del EMISOR (+1 / -1); el receptor lo espeja */
  lunge?: number;
  /** devolución del impacto de una bola de fuego: el emisor está aturdido, el receptor NO anima un golpe */
  impact?: boolean;
  /** 2v2: quién golpea (0 = el emisor; 1 y 2 = los bots que simula el host). Sin él, 0 */
  a?: number;
  /** 2v2: poder de la bola de un ESPECIAL / ULTI (fire, ice, wind, lightning…): cada teléfono la dibuja con el mismo aspecto */
  el?: string;
}

/**
 * Acciones visuales y de habilidades (no cambian la pelota ni el marcador):
 *  toss / catch                 lanzamiento del saque / lo atrapa sin golpear
 *  sprint-start / sprint-end    DASH del emisor (data: dirX, element = su ESPECIAL equipado: con RAYO el rival oye el DASH eléctrico)
 *  stunned                      el emisor quedó aturdido por una bola de fuego (data: ms, kind = smash | inferno)
 *  duel-start / duel-tap / duel-round / duel-result / duel-aim   DUELO RED: el juez (el que recibe la pelota) lo empieza (data: x, y, a, b, c = golpes del peloteo de cada ronda) · error en ms de cada toque contra el cierre de SU aro (r, ms) · resultado de cada ronda (r, w: 1 = ganó el jugador del emisor, 2 = su rival, 0 = empate; p, b = errores en ms, 9999 = sin toque) · ganador del duelo (w = 1: el emisor) · lado del globo (side = -1 | 1)
 *  bump                         el actor recibió un golpe cargado al máximo (data: ms, shove = usa la pose de empuje de ZONA, a = bot del host en 2v2)
 *  emote                        carita del chat (data: kind = happy | cool | wow)
 *  smash-armed / smash-disarmed el emisor arma / consume su SMASH (aura en el rival; data de smash-armed: element = su poder)
 *  serve-timeout                2v2: el invitado se quedó sin tiempo para sacar (le tocaba): el host aplica la falta
 *  smash-cine                   empieza la cinemática del SMASH del emisor (data: x, y, overhead, ms, element = su poder)
 *  inferno-cine                 empieza la cinemática del INFERNO del emisor (data: x, y, tx, ty, ms, power; con la ULTI LEGENDARIA power = energy además bx, by = el rival visto por el emisor y seed = semilla del peloteo automático, 17-11-2026)
 *  defensive                    Defensivo del emisor (data: kind = shadow | jump | flip | skate | blink | warp | lightning | slowmo | flash | wings | meteor | perro, x, y, tx, ty, ms | out, in, delay | chg para lightning | side para slowmo; meteor = METEORO, el poder 'slowmo' desde el 09-12-2026)
 *  racket                       raqueta del emisor tras recibir la ULTI (data: lost = true + x, y donde cae · lost = false: la recogió)
 *  timing                       nota del golpe del emisor (data: grade = perfect | good | early | late, streak, ms)
 *  lunge                        el emisor empieza su ESTIRADA (data: side, x, y, tx, ty, ms)
 *  serve-swing                  el emisor golpea su saque (del lanzamiento al golpe, con su salto)
 *  remate-start / remate-end    el emisor empieza a rematar un globo (data: slow = cámara lenta, t = s de juego hasta el contacto) / golpea
 */
export type ActionKind =
  | 'racket'
  | 'sky-launch'
  | 'remate-start'
  | 'remate-end'
  | 'precision-aim'
  | 'combo-pause'
  | 'ball-hold' // (09-12-2026) su DEFENSIVO retiene la pelota (data.ms; 0 = soltar)
  | 'serve-swing'
  | 'lunge'
  | 'timing'
  | 'ping'
  | 'pong'
  | 'defensive'
  | 'toss'
  | 'catch'
  | 'sprint-start'
  | 'sprint-end'
  | 'stunned'
  | 'bump'
  | 'duel-start'
  | 'duel-tap'
  | 'duel-round'
  | 'duel-result'
  | 'duel-aim'
  | 'emote'
  | 'smash-armed'
  | 'smash-disarmed'
  | 'smash-cine'
  | 'inferno-cine'
  | 'serve-timeout'
  | 'rally-clock'
  | 'def-fail'
  | 'combo-ready'
  | 'like'; // (07-12-2026) el COMBO de quien lo envía está listo: brillo de estrella sobre él // (07-12-2026) el DEFENSIVO no se activó: c = motivo (late, wait, cool, racket, serve)

export interface ActionMsg {
  kind: ActionKind;
  /** datos según la acción (coordenadas en las del EMISOR; el receptor las espeja) */
  data?: Record<string, number | string | boolean>;
}

export type PointKind = 'point' | 'fault' | 'let';

export interface PointMsg {
  seq: number;
  kind: PointKind;
  /** a quién va el punto, desde el punto de vista del EMISOR */
  to: 'me' | 'opponent';
  reason: string;
  color: string;
  /** marcador del emisor tras aplicar el punto (para validar) */
  games?: [number, number];
}

export interface ScoreMsg {
  /** marcador oficial (por rol) */
  points: { host: number; guest: number };
  games: { host: number; guest: number };
  /** (19-12-2026) 2v2: puesto del anfitrión ahora (todos los teléfonos lo necesitan para saber quién saca del equipo A) */
  hs?: number;
}

export interface OverMsg {
  winner: Role;
  reason: 'score' | 'abandon' | 'disconnect' | 'timeout';
  games: { host: number; guest: number };
}

export interface OpponentLeftMsg {
  reason: 'abandon' | 'disconnect';
}
