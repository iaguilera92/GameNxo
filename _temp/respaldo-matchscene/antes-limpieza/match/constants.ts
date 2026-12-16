/**
 * TEMA: CONSTANTES del partido (tiempos, tamaños, velocidades, textos de la guía, colores) que antes estaban arriba de
 *       MatchScene.ts. Movidas tal cual en el paso 1 (docs/ANALISIS-PARTIR-MATCHSCENE.md, D.1): mismo valor y mismo nombre.
 * NO HACE: lógica ni estado. Las constantes que dependen de valores que cambian en el partido (HALF_W, Y_MIN, Y_MAX, setLane…)
 *          siguen en MatchScene.ts.
 * ESTADO PROPIO (private): ninguno (todo es const).
 * ESCRIBE COMPARTIDO: nada.
 * LEE: módulos de logic/, view/, domain/, fx/ (solo sus constantes y funciones puras).
 * ETAPA del cuadro: ninguna. CICLO: ninguno.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (las usan los tres).
 * Al partir más el partido, cada tema se llevará sus constantes a su carpeta (paso propio).
 */
import { REMATE } from '../../logic/LobSmash';
import { HIT_MAX_Z, COURT, NET_X } from '../../config';
import { HURRICANE_COL } from '../../fx/hurricaneFx';
import { project } from '../../view/projection';
import Phaser from 'phaser';
import { COMBO } from '../../logic/Combo';

/** (18-11-2026) el REMATE del bot empieza su golpe este tiempo (s de juego) antes del contacto: la raqueta llega justo cuando sale la pelota */
// (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P8) 0,13 -> 0,05: el smash-power llega al impacto en ~48 ms (2 cuadros a 14 fps × 3) y con
// 0,13 la raqueta pasaba ~80 ms ANTES que la pelota. Si aún le falta al golpear, botRemateHit retrasa el impacto visible (msToImpact).
/** (25-11-2026, docs/ANALISIS-PRECISION-GOLPES.md P5) llegada SOLO DIBUJADA tras saltar a la pelota: entre 2 y 5 frames (hasta el impacto de la raqueta) */
export const SNAP_VIS_MIN_MS = 34;
export const SNAP_VIS_MAX_MS = 80;
/** (20-11-2026, usuario) el rival (bot u online) salta más alto en su remate del globo que REMATE.jump */
export const RIVAL_REMATE_JUMP_K = 1.35;
export const BOT_REMATE_JUMP = REMATE.jump * RIVAL_REMATE_JUMP_K * 1.3;
export const BOT_REMATE_HEIGHT_GAIN = BOT_REMATE_JUMP - REMATE.jump * RIVAL_REMATE_JUMP_K;
export const RIVAL_REMATE_AIR_SPEED = 1 / 3;
/** (20-11-2026, usuario) el que lanza el ESPECIAL se queda este tiempo en el frame del golpe (usuario, bot y rival online) */
export const SPECIAL_IMPACT_HOLD_MS = 800;
/** (07-12-2026, usuario) DEFENSIVO que no se activa: motivo breve sobre el personaje, como mucho uno cada DEF_FAIL_CD_MS */
export const DEF_FAIL_CD_MS = 5000;
export const DEF_FAIL_TEXT: Record<string, string> = {
  late: 'NO LLEGA',
  wait: 'ESPERA LA PELOTA',
  racket: 'SIN RAQUETA',
  serve: 'DESPUÉS DEL RESTO',
  missed: 'NO LLEGÓ',
};
/** (21-11-2026, usuario) el ESPECIAL se queda en el ÚLTIMO cuadro del golpe potenciado (cuadro 8 = índice 7), no en el del impacto */
export const SPECIAL_HOLD_FRAME = 7;
/** (18-11-2026, usuario) en ZONA se RESISTE el ESPECIAL: aturdido solo este tiempo (ms) */
export const RESIST_STUN_MS = 1000;
export const ZONE_PUSH_MS = 1000;
/** (cambio 929, usuario) AGILIDAD: el sonido eléctrico de la estirada del COMBO suena al menos esto después del doble toque */
export const COMBO_AGILITY_SFX_MIN_MS = 200;
/** (cambio 920, usuario) arrastre del rival con TU COMBO: figura completa = el doble de la ZONA; incompleta baja con lo alcanzado; menos de esto, nada */
export const COMBO_PUSH_MAX_MS = ZONE_PUSH_MS * 2;
export const COMBO_PUSH_MIN_MS = 150;
/** (18-11-2026, usuario: "el bot con el DASH no alcanza mi ESPECIAL") alcance del rival (× HIT_RANGE) en la pelota para la que usó su DEFENSIVO */
export const BOT_DASH_REACH = 1.35;
/** (15-12-2026, usuario) radio del CÍRCULO DE CONTACTO (atContact) como fracción de HIT_RANGE, para el jugador, el aliado, el bot y el rival online (antes 0,45). Ver docs/ALCANCE-DE-GOLPE.md */
export const CONTACT_NEAR = 0.55;
/** (15-12-2026, usuario) cuánto dura el brillo de estrella del COMBO de AGILIDAD armado antes de que llegue la pelota (se corta al usarlo o al terminar el punto) */
export const COMBO_ARMED_GLOW_MS = 15000;
/** (15-12-2026, usuario) ESPECIAL pegado en la red (jugador y rival online): velocidad ×1,3 (se sentía muy lento). Un solo valor para afinarlo. */
export const NET_SPECIAL_SPEED_K = 1.3;
/** (09-12-2026) tope (ms) de la pelota retenida por el DEFENSIVO: si su golpe no llega, se suelta sola */
export const DEF_HOLD_MAX_MS = 3000;
/** (09-12-2026, usuario) la pelota solo se retiene a una altura que se devuelve de pie (no un globo alto en la red) */
export const DEF_HOLD_MAX_Z = HIT_MAX_Z;
/** (09-12-2026) peloteo de la BOLA DE ENERGÍA: golpes-3 entero desde su cuadro 1 llega a su impacto (cuadro 6 a 15 fps) en ~330 ms */
export const ENERGY_FULL_LEAD_MS = 330;
/** (09-12-2026) la línea de saque está a esta fracción de la distancia red - fondo; la pelota se retiene desde DEF_HOLD_DEPTH de ella (un poco antes de la mitad del cuadro de saque) */
export const SERVICE_LINE_K = 0.538;
// (09-12-2026, usuario, con su marca en la cancha) el ALCANCE del DEFENSIVO empieza cuando la pelota ya pasó la red al lado de quien lo usa, en la franja
// de la red al medio del cuadro de saque: desde el 20 % de esa distancia (antes 0,45: había que esperar demasiado; antes aún 0,4)
// (10-12-2026, usuario: "lo usé demasiado cerca de la red") 0,2 -> 0,3
export const DEF_HOLD_DEPTH = 0.3;
/** (10-12-2026, usuario) METEORO y SAMURAI: capa negra (defDim) sobre todo el mundo; lo que debe verse va por encima (depthBoost 6000 o los efectos de la habilidad) */
export const DEF_DIM_DEPTH = 5580;
export const DEF_DIM_ALPHA = 0.9;
/** (09-12-2026) mascota SORPRENDIDA por un aturdimiento de ESPECIAL / ULTI: se queda en el cuadro 4 y sigue 0,2 s antes de salir */
export const PET_SURPRISE_HOLD_FRAME = 4;
export const PET_SURPRISE_LEAD_MS = 200;
export const BOT_OUTSIDE_CONTACT_METERS = 2;
/**
 * (05-12-2026, usuario) SUPER SMASH contra el rival ATURDIDO y SIN RAQUETA (tras tu ULTI): sale del aturdido un poco antes, con el tiempo
 * JUSTO para ir por la raqueta y usar el DEFENSIVO si clavas el SMASH! (el más rápido); si golpeas más flojo le sobra algo, y si rematas
 * muy cerca de la red solo alcanza a recogerla. En ese momento la recoge al vuelo (sin el clip de agacharse, ~0,6 s).
 *  pickS  lo que tarda en recogerla al vuelo (s)    defS  antelación mínima del DEFENSIVO antes de que llegue la pelota (s)
 *  minLeadS  sin este tiempo antes de que llegue la pelota, al recogerla ya no usa el DEFENSIVO
 */
export const REMATE_RESCUE = { pickS: 0.05, defS: 0.3, minLeadS: 0.25 };
/**
 * (05-12-2026, usuario) SUPER SMASH del RIVAL contigo ATURDIDO (su ESPECIAL: 2 s; tu devolución floja es el globo de su remate): sales del aturdido
 * `leadS` (s de juego) antes de que golpee si clava el SMASH! (en cámara lenta, ~0,5 s reales) y te queda todo el vuelo de su remate para el DEFENSIVO
 * (el botón solo sirve con la pelota ya hacia ti). Antes salías justo cuando llegaba. Sin raqueta (su ULTI) no cambia.
 */
export const STUN_RESCUE = { leadS: 0.05 };
/**
 * (10-12-2026, usuario) SUPER SMASH del RIVAL (bot u online) contigo SIN RAQUETA (su ULTI): sales del aturdido con tiempo para correr a la raqueta,
 * recogerla al vuelo y usar el DEFENSIVO (como el bot con REMATE_RESCUE, más margen porque reacciona una persona).
 *  reactS  reacción al salir del aturdido (s)    defS  antelación del DEFENSIVO antes de que llegue la pelota (s)
 */
export const PLAYER_RACKET_RESCUE = { reactS: 0.3, defS: 0.35 };
/**
 * (03-12-2026, usuario: "el rival golpeó la pelota estando muy lejos de ella") cuánto MÁS ALLÁ de los límites laterales (Y_MIN / Y_MAX) corre el
 * bot del 1v1 a por una pelota abierta (saque a la esquina): antes se quedaba en el borde de la cancha y le pegaba con la pelota ya en el ambiente.
 */
export const BOT_WIDE_RUN = 45;
/**
 * (03-12-2026, usuario) entrada en ZONA del rival: y (pantalla) bajo la que debe quedar su cabeza. El marcador (ui/ScoreBoard.ts, en y 12)
 * termina en ~147; + un margen.
 */
export const ZONE_ENTRY_BOARD_BOTTOM = 165;
/** (03-12-2026, usuario) nivel 9, P2: velocidad de la ULTI (× SHOT_SPEED; el ESPECIAL va a 1,35) y altura (z) a la que llega al pecho del rival */
export const G9_ULTI_SPEED = 2.4;
export const G9_ULTI_CHEST_Z = 60;
/** (23-11-2026) DASH del ALIADO bot del 2v2: los mismos números que el del rival (BotBrain DASH_AI): falta de tiempo, duración, velocidad y frenada */
export const ALLY_DASH = { needS: 0.62, time: 0.34, mult: 2.4, landDist: 30 };
/** colores de la carga del HURACÁN (fx/energyBallCine.ts setPalette): oro, crema y blanco */
/** (21-11-2026) carrera a la T del HURACÁN: color dorado de las sombras / estela y cada cuántos ms sale una sombra */
export const HURRICANE_RUN_TINT = 0xffd84a;
export const HURRICANE_RUN_GHOST_MS = 70;
/** (09-12-2026, usuario) lo que dura la pelota BLANCA del saque máximo, centrada en lo más alto del lanzamiento */
export const SERVE_CUE_S = 0.5;
/** (08-12-2026, usuario) HURACÁN: ms del salto antes de que aparezca el tornado */
export const HURRICANE_TORNADO_DELAY_MS = 220;
/** (14-12-2026, usuario) METEORO: ms tras despegar (cuadro 4) en que pasa al cuadro 3 de golpes-8 para subir; oscuridad del salto y cuánto antes empieza */
export const APOC_RISE_FRAME_MS = 90;
/** (14-12-2026, usuario) METEORO: lo que tarda el aro rojo en cerrarse sobre la pelota hasta el golpe final */
export const APOC_RING_MS = 650;
/** (14-12-2026, usuario) METEORO: al alejarse, el ambiente queda este tanto (del alto de lo que se ve) más abajo que centrado */
// (14-12-2026, usuario, después: "que se vea un 15 % más arriba") 0,1 -> -0,05 (negativo = el ambiente sube)
// (14-12-2026, usuario: "subiste mucho el fondo, bájalo un 10 %") -0,05 -> 0,05
export const APOC_AMB_DOWN = 0.05;
export const APOC_JUMP_DARK = 0.55;
export const APOC_JUMP_DARK_LEAD_MS = 120;
export const HURRICANE_COL_CHARGE = { core: HURRICANE_COL.core, light: HURRICANE_COL.light, cyan: HURRICANE_COL.gold, deep: HURRICANE_COL.deep };
export const LAT_C = (COURT.top + COURT.bottom) / 2;
export const P_X = [COURT.left - 70, NET_X - 45];
/**
 * DEFENSIVO (DASH / DESTELLO): cuánto POR DETRÁS de la zona del jugador (P_X[0]) puede estar la pelota y aún devolverla.
 * Antes 20: si la pelota ya te había pasado, "¡Muy tarde!". Ahora vale hasta el 2º bote (en tu lado no hay pared).
 * Contra el ESPECIAL o la ULTI el golpe forzado te aturde igual (playerHit).
 */
export const DASH_BACK_REACH = 150;
/** joystick: con la cortita / el globo, |x| a partir de esto cuenta como DIAGONAL (bote hacia ese lado) */
export const DIAG_X = 0.35;
export const B_X = [NET_X + 45, COURT.right + 130];
/** distancia mínima (en x de cancha) entre los pies del rival y la pared del fondo dibujada */
export const RIVAL_WALL_GAP = 30;
/** 2v2: distancia a la red del jugador que sube a volear (aliado y rival) */
export const DOUBLES_NET_GAP = 120;
export const MAT_ALLY_NET_SCALE = project(NET_X - DOUBLES_NET_GAP * 2, LAT_C).s;
export const rand = Phaser.Math.FloatBetween;
export const clamp = Phaser.Math.Clamp;
/** Solo animación: altura de pelota desde la que el golpe del jugador se muestra como remate. */
export const OVERHEAD_Z = 116;
/** volumen del "cargando" del rival (el tuyo suena a 0,7): más bajo = más lejos */
export const RIVAL_CHARGE_VOL = 0.3;
/** En la red (jugador por delante de esta x) y pelota sin botar: remate si viene al menos a esta altura; si no, volea. */
export const NET_ZONE_X = NET_X - 170;
/** partido en red: espera máxima a la salida del servidor (game:start) antes de cancelar */
export const NET_START_WAIT_MS = 15000;
/** INFERNO: duración total de la franja con la mirada (entrada + visible + salida), en ms */
/** la franja de la mirada arranca con la cinemática y se va este tiempo antes del golpe (para ver la pelota) */
export const GAZE_END_BEFORE_HIT_MS = 500;
export const NET_SMASH_Z = 78;
/** (09-12-2026, usuario) ms que tarda el rival en recuperar su velocidad normal tras su COMBO */
export const BOT_COMBO_RECOVER_MS = 1600;
/**
 * Salto del saque: `max` = salto máximo (unidades del personaje). La altura a la que hay que llevar la raqueta es el
 * CENTRO DEL CORDAJE en el frame de impacto de cada hoja (Character.serveRacket, medido en las tiras), no el borde del
 * sprite: así la pelota toca la raqueta y no queda por encima. 235 llega hasta la pelota del punto más alto del lanzamiento.
 */
/** el saque solo puede alargar su vuelo este factor para pasar la red (antes, sin tope: a veces salía un globo gigante) */
export const SERVE_MAX_STRETCH = 1.35;
/** entrada al partido: fracción del camino (desde su sitio hasta el borde) desde la que entra caminando */
export const ENTRANCE_FROM = 0.6;
/** altura máxima (z) del saque del RIVAL: por encima se ve como un globo */
export const BOT_SERVE_MAX_APEX = 280;
/** centro del marcador de 3 pelotas del Duelo Red (¡ÚLTIMA RONDA! sale justo encima) */
export const DUEL_SCORE_Y = 180;
/** joystick arriba / abajo mantenido más que esto (ms) sin cargar = venía corriendo: el golpe sale normal, no globo / cortita */
export const SHOT_HOLD_MS = 450;
/** (25-11-2026, usuario) nivel 2, P1: duración de la pausa en lo más alto del saque (explica las 6 zonas) */
export const L2_AIM_PAUSE_MS = 1000;
/** (cambio 829, usuario) nivel 1, P3: la pausa del saque (con la pelota blanca, en lo más alto) enseña el DESTELLO */
export const L1_CUE_TEXT = '¡GOLPEA CON ALTURA MÁXIMA!';
 // (cambio 834, usuario)
/** (cambio 831, usuario) nivel 1, P2: la pausa de las 6 zonas, corta */
export const L1_AIM_TEXT = 'APUNTA A UNA DE LAS 6 ZONAS';
/** (cambio 831, usuario) nivel 1, P3: el texto del destello más abajo (alto de pantalla) para no tapar la pelota; su reloj va debajo */
export const L1_CUE_Y = 0.52;
 // (cambio 834) un poco más arriba (antes 0,56)
/** (cambio 834, usuario) nivel 1, P2: el texto de las 6 zonas más arriba (no choca con la pelota) y más grande */
/** (cambio 878, usuario) cuánto sube (px en pantalla, de cerca) el impacto del DEFENSIVO: de la pelota a la raqueta del golpe */
export const DEF_FX_LIFT = 46;
export const L1_AIM_Y = 0.36;
/** (cambio 840, usuario) nivel 1, P1: DERECHA, VE A LA PELOTA, IZQUIERDA y ARRIBA todos a la misma altura, 7 % más arriba (antes 0,46; el VE A LA PELOTA del saque iba a 0,34) */
export const L1_P1_TEXT_Y = 0.39;
export const L1_P1_TEXTS = new Set(['MUEVE EL JOYSTICK A LA DERECHA', 'MUEVE EL JOYSTICK HACIA LA PELOTA', 'MUEVE EL JOYSTICK A LA IZQUIERDA', 'MUEVE EL JOYSTICK HACIA ARRIBA']);
/** (cambio 829, usuario) nivel 1, P2: la pausa llega ANTES del destello (s antes de que empiece la ventana blanca), y el golpe tras la pausa tampoco lo alcanza */
export const L1_P2_PAUSE_LEAD_S = 0.03;
 // (cambio 830, usuario) más alta: justo antes del blanco (tras la pausa el golpe ya no la pone blanca: en SWING no hay destello)
/** tras el reloj, la pelota sigue quieta arriba hasta que pulses; pasado esto, el saque directo sale solo */
export const L2_AIM_AUTO_MS = 15000;
/** (25-11-2026, usuario) textos de los puntos guiados (globo, cortita, remate, ESPECIAL del rival) */
export const SP_TEXT = {
  serve: 'TU TURNO',
  // (25-11-2026, usuario) GLOBO: la pelota bota en la T y se para (pulsando): vas a ella; al llegar, joystick arriba
  lobGo: 'MUEVE EL JOYSTICK HACIA LA PELOTA',
  lob: 'JOYSTICK ARRIBA PARA EL GLOBO',
  drop: 'JOYSTICK ABAJO PARA EL DROP SHOT', // (08-12-2026, usuario) antes CORTITA // (25-11-2026, usuario) nivel 3, P1: mismo flujo que el globo
  // (25-11-2026, usuario) nivel 3, P3: saca el rival y lo respondes (luego su ESPECIAL)
  returnServe: 'RESPONDE EL SAQUE',
  special: '¡ESPECIAL! NO SE PUEDE DEVOLVER',
  defensive: 'USA EL DEFENSIVO', // (26-11-2026, usuario) nivel 3, P4
};
/** (27-11-2026, usuario) nivel 8 guiado */
export const G8_TEXT = {
  zone: 'Aumentaron tus estadísticas por 2 turnos.', // (02-12-2026, usuario) bajo el título ¡ZONA ACTIVA! (grande y amarillo, como DESCONCENTRACIÓN)
  push: 'Tus golpes derriban al rival.',
  desc: 'Al terminar el tiempo fallarás.',
};
/** nivel 8: explicación de la ZONA y de la DESCONCENTRACIÓN; a los cuántos s de peloteo sale la cuenta y cuánto dura */
export const G8_ZONE_MS = 3800;
 // (29-11-2026, usuario) más largo: entra tu personaje y se ve 3 s en ZONA (playZoneEntrance)
export const G8_DESC_MS = 3500;
/** (29-11-2026, usuario) nivel 8, P1: pausa del primer derribo de tu ZONA */
export const G8_PUSH_MS = 3000;
export const G8_PUSH_IMPACT_DEPTH = 6060;
/** Alineación común para los dos avisos del P1. */
export const G8_P1_TEXT_Y = 0.4;
export const G8_P1_CLOCK_OFFSET = 140;
/** (29-11-2026, usuario) P2: la cuenta de la DESCONCENTRACIÓN arranca al empezar el peloteo y dura esto (el que golpee en 0 falla) */
export const G8_COUNT_S = 6;
export const G9_TEXT = {
  // (02-12-2026, usuario) título grande en amarillo (GUIDE_TITLES) y debajo el texto en blanco
  ulti: 'Para quitarle la raqueta',
  special: 'Antes de que recoja su raqueta',
};
/** (02-12-2026, usuario) nivel 9, P1: el COMBO (pasiva del personaje) */
export const G9C_TEXT = {
  intro: 'Todos los puntos podrás usarlo una vez',
  fill: 'Con cada golpe juntas energía',
  ready: 'Tu barra está llena',
  tap: 'Toca 2 veces a la derecha', // (10-12-2026, usuario) el COMBO ahora es con DOBLE TOQUE (hitTap)
};
/** P1: explicación antes de sacar (con reloj), traslado de la barra a su lugar, pausa con la barra llena (los fragmentos van al personaje) */
export const G9C_INTRO_MS = 3500;
/** (cambio 901) gesto del COMBO: fracción de círculos de una figura que hay que borrar con el dedo para que valga al soltar */
export const GESTURE_OK = 0.8;
/** (cambio 904) profundidad de las figuras del gesto: sobre tu personaje y los escudos (el aro de RESISTENCIA quedaba tapado) */
export const GESTURE_DEPTH = 11000;
/**
 * (cambio 949, usuario) TU COMBO con figura: PANTALLA DIVIDIDA durante la pausa del gesto (solo se ve así; lógica y tiempos, los de siempre).
 * Arriba (topFrac del alto visible real) la cámara principal con las figuras (más grandes: figK) sobre un fondo oscuro con degradado del color
 * de la pasiva (en PRECISIÓN, la mini vista de la cancha rival); abajo, una 2.ª cámara con tu personaje de cerca (botZoomK veces el zoom del
 * partido). La línea entre los dos aparece con un destello que la recorre (lineMs) y al salir se recoge al centro.
 */
export const COMBO_SPLIT = {
  topFrac: 0.62,
  lineMs: 250,
  figK: 1.45,
  figKTutorial: 1.2,
  botZoomK: 2,
  /** zoom máximo del panel de arriba (veces el del partido) */
  topZoomMax: 2.6,
  bgDepth: GESTURE_DEPTH - 100,
  /** (14-12-2026, usuario) lo que tardan en irse y volver marcador, botones y emotes */
  uiFadeMs: 280,
  /** (14-12-2026, usuario) el panel de arriba, este tanto más cerca que el encuadre justo de las figuras y el fondo rival */
  topCloser: 1.12,
  /** (14-12-2026, usuario) la línea se recoge en los últimos lineOutMs de la salida */
  lineOutMs: 500,
  /** (14-12-2026, usuario) alto del centro del título del tutorial (APUNTA Y DESLIZA) en la pantalla dividida: 5 % del alto más abajo que antes (92) */
  titleY: (H: number) => 92 + H * 0.05,
};
/** (cambio 901-904) color del brillo de la ESTRELLA (arcoíris que cambia con el tiempo y a lo largo de la línea, como fx/starPowerFx) */
export const starHue = (now: number, i: number, l: number) => Phaser.Display.Color.HSLToColor((((now / 700 + i * 0.015) % 1) + 1) % 1, 1, l).color;
export const G9C_FLY_MS = 1500;
export const G9C_READY_MS = 2600;
/** (02-12-2026, usuario) P1 con AGILIDAD: el SUPER SMASH del rival bota así de lejos de ti (de lado), para que la estirada del COMBO se vea entera */
export const G9C_SMASH_DY = 165;
/** (02-12-2026, usuario) nivel 9, P1, AGILIDAD: el SUPER SMASH bota esto delante de tu T (hacia la red); la pausa queda antes de la T */
/**
 * (02-12-2026, usuario) COMBO de FUERZA: paso al golpear (unidades de cancha y ms), cuadro que se sostiene (índice 6 = el 7.º) y cuánto; el rival que
 * la devuelve es arrastrado como con la ZONA, pushExtraMs más
 */
/** (02-12-2026, usuario) COMBO de EFECTO (Mat, Isa): lateral del bote (0..1 de media cancha), margen sobre la red, velocidad (x SHOT_SPEED, fija: ni
 *  FUERZA ni ZONA la suben), cuadro sostenido (índice 6) y cuánto */
export const SPIN_COMBO = { side: 0.85, margin: 16, speed: 0.9, holdFrame: 6, holdMs: 1000 };
export const STRENGTH_COMBO = { step: 80, stepMs: 250, holdFrame: 6, holdMs: 1000, pushExtraMs: 1000, zoomK: 0.5, speedMult: 1.35, margin: 4 };
/** (09-12-2026, usuario) MASCOTA en el partido: a la derecha del jugador (unidades de cancha en +y) y escala sobre su tamaño de antes */
export const PET_SIDE_Y = 58;
/** (usuario) un solo bote: el 2.º cae esto pasada la línea de fondo, y el bote sube como mucho a ~220 de alto (vz 650) */
export const ONE_BOUNCE_PAST = 30;
export const ONE_BOUNCE_MAX_VZ = 650;
/** (usuario) figura del COMBO completada: lo que dura su animación (la línea se acomoda 260 ms, se une a la mira 200 ms y la mira se enciende) */
export const GESTURE_DONE_MS = 820;
/** (usuario) COMBO de AGILIDAD: deja correr los 5 primeros cuadros hasta pausar en el 6.º (8 fps = 625 ms). */
export const AGILITY_COMBO_HOLD_MS = 625;
/**
 * (cambio 938, usuario) COMBO del RIVAL (bot): su pausa dura lo que tardaría un jugador en hacer la figura (~1,7 s) + la presentación de la
 * figura terminada (GESTURE_DONE_MS: línea perfecta, mira). Por ahora AGILIDAD
 */
export const RIVAL_COMBO_FIGURE_MS = 1700;
export const RIVAL_COMBO_SHOW_MS = RIVAL_COMBO_FIGURE_MS + GESTURE_DONE_MS;
/** (cambio 938) brillo de estrella del rival desde que activa su COMBO hasta su golpe (se corta al golpear) */
// (10-12-2026, usuario: "no dura lo mismo el aura de estrella que al jugador") lo MISMO que el tuyo al activarlo (COMBO.gesturePauseMs, 3 s; antes 8 s el bot y
// 1,2 s el rival online). Al llenar la barra, los dos 2,5 s (STAR_GLOW_MS). Se corta igual al usar el COMBO
export const RIVAL_COMBO_STAR_MS = COMBO.gesturePauseMs;
/** (cambio 939) PRECISIÓN del rival: cuánto se acerca la cámara como mucho (encuadra al rival y tu cancha) */
export const RIVAL_PRECISION_ZOOM = 1.25;
/** (cambio 940) EFECTO del rival: acercamiento de cámara (menos que PRECISIÓN) */
export const RIVAL_SPIN_ZOOM = 1.15;
/** (cambio 941) RESISTENCIA del rival: acercamiento de cámara sobre él */
export const RIVAL_RESIST_ZOOM = 1.2;
/** (usuario) figura sin completar al soltar: tiempo que se ven los círculos acertados y fallados antes del golpe (ms) */
export const GESTURE_RESULT_MS = 900;
/** (usuario) sin figura elegida, la mano cambia de figura cada tanto (ms) */
export const GESTURE_HAND_TURN_MS = 2000;
/** (usuario) garabato: el trazo vale si al menos GESTURE_NEAR_MIN de sus puntos pasan a GESTURE_NEAR_K veces el alcance de un círculo */
export const GESTURE_NEAR_K = 2.2;
export const GESTURE_NEAR_MIN = 0.7;
/** (usuario) el nombre del COMBO sobre quien golpea no se repite dentro de este tiempo (ms) */
export const COMBO_NAME_GAP_MS = 1500;
/** (10-12-2026, usuario) COMBO de la pasiva: 2 toques a la derecha separados como mucho por esto (ms) */
export const COMBO_DOUBLE_TAP_MS = 1000;
export const PET_VICTORY_SIDE_Y = 24;
/** (09-12-2026, usuario) DEFENSIVO contra el ESPECIAL: cuánto se ve la pose de devolver (contacto con la pelota) antes del aturdido (ms) */
/** (09-12-2026, usuario) DESCONCENTRACIÓN: con la cuenta en 0 tantos s sin definirse, el punto termina para el último que devolvió bien */
export const RALLY_ZERO_END_S = 3;
export const DEF_CONTACT_MS = 140;
 // (09-12-2026, usuario: "tardó un poco") antes 240 con el cuadro 6 quieto; ahora los cuadros 1-4 y el aturdido enseguida
export const PET_MATCH_K = 1.2;
/** alto del perro SENTADO / alto del jugador (sobre PET_MATCH_K) y su alto visible dentro del cuadro de 192 px de las hojas */
export const PET_MATCH_H = 0.42;
export const PET_FRAME_VIS_H = 185;
/** (08-12-2026, usuario) escala extra al CORRER (las gatas corriendo, a la misma escala, se veían más chicas) y altura de los pies en el cuadro de correr */
export const PET_RUN_K = { perro: 1, flaca: 1.27, gorda: 1.19 } as const;
export const PET_RUN_FEET = 166 / 192;
/** (usuario) EMBESTIDA: penumbra, zoom de ida y vuelta hacia la pelota (extra y cuánto se centra) y estela de la devolución (normal ≈ 0,45-0,8) */
export const DOG_DEF_FX = { dark: 0.55, zoom: 0.35, center: 0.6, trail: 1, impact: 1.6 };
/** (09-12-2026, usuario) COMBO de EFECTO del jugador: acercamiento pequeño durante su pausa (fracción del de RESISTENCIA = 1; FUERZA 0,5) */
export const SPIN_COMBO_ZOOM_K = 0.3;
/** (02-12-2026, usuario) P1 del nivel 9: golpe NORMAL del rival en el peloteo automático (antes 0,8 x SHOT_SPEED y 30 de margen: parecía globo) */
export const G9C_FEED_SPEED = 1.3;
 // (cambio 907, usuario: "que vaya un poco más rápido, es cinemática") antes 1,1
/** (cambio 907) tus golpes del peloteo automático del P1 (mientras se carga la barra del COMBO), más rápidos */
export const G9C_AUTO_SPEED = 1.2;
/** (02-12-2026, usuario) PRECISIÓN: la pausa del COMBO, esto por detrás de tu T (unidades de cancha; la pelota avanza un poco más) */
export const G9C_PRECISION_PAST_T = 70;
/** (usuario) nivel 9 con EFECTO: el rival bota sus golpes esto delante de tu T (hacia la red), así llegas a la pelota cerca de la T */
export const G9C_SPIN_FEED_PAST_T = 30;
/** (usuario) golpe del COMBO de EFECTO (tuyo): bota a esta fracción de la cancha rival, un poco más atrás de su T (0,538) */
export const SPIN_COMBO_DEPTH = 0.7;
 // (usuario) más atrás de la T rival (antes 0,62)
/** (usuario: muy poco efecto) curva del COMBO de EFECTO (tuyo): más fuerte y con más desvío permitido por los lados */
export const SPIN_COMBO_BEND_K = 1.7;
/** (usuario) tu mira de PRECISIÓN mientras decides: lo que tarda en pasar de una X a la otra (ms) */
export const PRECISION_SCAN_MS = 900;
/** (usuario) RESISTENCIA: tras devolver, a los cuántos ms suelta la pose de bloqueo y vuelve a moverse */
export const RESIST_RELEASE_MS = 250;
/** (usuario) RESISTENCIA: el aro se juzga al recorrer esto de su vuelta (un intento: no se pueden hacer más aros) */
export const RESIST_LAP_K = 1.05;
/** (usuario) PRECISIÓN: cuánto baja la vista de la pausa (fracción del alto de la pantalla) */
export const PRECISION_CAM_DOWN = 0.15;
/** (usuario) PRECISIÓN: golpe más fuerte (sobre su velocidad) y la pelota al círculo del medio de la X, esto dentro de la cancha */
export const PRECISION_SHOT_K = 1.25;
export const PRECISION_X_INSET = 6;
/** (usuario) nivel 9, ¡COMBO PASIVA!: título, texto, barra y reloj más arriba (fracción del alto) */
export const G9C_INTRO_UP = 0.08;
/** (usuario) AGILIDAD: su devolución del COMBO, más rápida */
export const AGILITY_COMBO_K = 1.15;
/** (usuario) ancho extra del rastro de la pelota al devolver con el COMBO de RESISTENCIA (como la EMBESTIDA: 1) */
export const RESIST_RETURN_TRAIL = 1.2;
export const G9C_FEED_MARGIN = 12;
/** bota esto por delante de ti (unidades de cancha) */
export const G9C_FEED_AHEAD = 190;
export const G9C_SMASH_PAST_T = 0;
/** (27-11-2026, usuario) nivel 7 guiado */
export const G7_TEXT = {
  dive: 'CARGADO, LLEGAS MÁS LEJOS', // (27-11-2026, usuario) más corto
  net: 'SUBE A LA RED\nHASTA LA PELOTA',
  ring: 'TOCA CUANDO\nEL ARO SE CIERRE',
  best3: 'GANA EL MEJOR DE 3 RONDAS',
  explain: 'TOCA LA PANTALLA CUANDO EL ARO SE CIERRE\nEL MÁS PRECISO GANA LA RONDA',
  won: '¡GANASTE EL DUELO EN LA RED!',
  aim: 'ELIGE DÓNDE VA EL GLOBO\nJOYSTICK IZQUIERDA O DERECHA',
};
/** nivel 7, P2: pausa de la explicación del duelo, del ¡GANASTE! con el marcador cerca */
export const G7_EXPLAIN_MS = 4000;
 // (27-11-2026, usuario) 3 -> 4 s
/** explicación del duelo: bajo el jugador */
export const G7_EXPLAIN_Y = 0.72;
export const G7_WON_MS = 2600;
/** ¡GANASTE!: escala del marcador y su altura (fracción de la pantalla) */
export const G7_SCORE_K = 2.1;
 // (27-11-2026, usuario) un poco más chico (2.3)
export const G7_SCORE_Y = 0.4;
/** nivel 7: reloj de las pausas, aviso de la estirada, a qué distancia de lado va la pelota (más que tu alcance) y cerca de la red */
export const G7_CLOCK_MS = 2000;
export const G7_MSG_MS = 1800;
export const G7_DIVE_DY = 110;
 // (27-11-2026, usuario) más lejos: hay que estirarse (x (1 + AGILIDAD): con más alcance, aún más lejos)
export const G7_NET_GAP = 70;
export const G7_P3_RETURN_X = NET_X - G7_NET_GAP;
export const G7_P3_RETURN_Z = 44;
/** cuánto tarda el rival en subir a su red tras su golpe (P2 / P3) */
export const G7_BOT_NET_MS = 1100;
/** P3: la pausa del DEFENSIVO sale con su globo bajando por debajo de esta altura */
export const G7_DEF_Z = 130;
/** (27-11-2026, usuario) nivel 6 guiado */
export const G6_TEXT = {
  p1: 'GANA 1 PUNTO\nUSA DEFENSIVO O ESPECIAL', // (27-11-2026, usuario)
  info: 'GANA 3 PUNTOS\nY SE CARGA LA ULTI', // (27-11-2026, usuario)
  use: 'USA LA ULTI',
  taken: 'LA ULTI TE ATURDE\nY TE QUITA LA RAQUETA',
  racket: '¡RECOGE TU RAQUETA!',
  stun: 'SI EL RIVAL RECIBE LA ULTI\nQUEDARÁ ATURDIDO Y SIN RAQUETA',
  ring: 'SI EL RIVAL NO HA RECOGIDO\nLA RAQUETA NO PODRÁ RESPONDER',
};
/** (27-11-2026, usuario) nivel 6, P2: pausa con el rival aturdido y sin raqueta */
/** altura (fracción de la pantalla) del texto de la pausa del aturdido; el reloj, debajo */
export const G6_STUN_Y = 0.28;
/** (08-12-2026, usuario) nivel 5, SUPER SMASH: APUNTA ENTRE LOS 4 LADOS más abajo (a 0,45 quedaba sobre el personaje, que salta) */
export const G5_RING_TEXT_Y = 0.7;
export const G6_STUN_MS = 4000;
/** (27-11-2026, usuario) antes del texto: el impacto de la ULTI en el rival se ve 2 s sin oscuro */
export const G6_IMPACT_MS = 2000;
/** (27-11-2026, usuario) P3: reloj de ¡RECOGE TU RAQUETA! */
export const G6_RACKET_MS = 3000;
/** P2: altura de GANA 3 PUNTOS… / USA LA ULTI (su reloj debajo) */
export const G6_INFO_Y = 0.325;
 // (27-11-2026, usuario) un poquito más abajo
/** USA LA ULTI: al medio de la pantalla */
export const G6_USE_Y = 0.4;
 // (08-12-2026, usuario) un poco más arriba (antes 0,45)
/** CORRE AL CÍRCULO (niveles 5 y 6): más arriba, con el reloj debajo */
export const G5_CIRCLE_Y = 0.335;
 // (27-11-2026, usuario) un poco más abajo (el reloj sigue en 0.32 + 110)
/** P2 terminado: tiempo extra antes del punto siguiente para que el rival recoja su raqueta */
export const G6_FETCH_WAIT_MS = 500;
/** (paso 7, C, cambio 980) el marcador se va al empezar el DUELO y vuelve al terminar (antes un acercamiento exponencial: NET_DUEL.hudOut / hudBack) */
export const DUEL_HUD_OUT_MS = 400;
export const DUEL_HUD_BACK_MS = 2000;
 // (27-11-2026, usuario) antes 1.4 s: se quedaba pegado
/** P3: altura del texto ¡RECOGE TU RAQUETA! (su reloj, debajo) */
export const G6_RACKET_Y = 0.38;
 // (27-11-2026, usuario) 0.45 quedaba muy abajo
/** la pelota vuelve a andar este tiempo antes de que termine la pausa */
export const G6_BALL_EARLY_MS = 1000;
 // (27-11-2026, usuario) 3 -> 4 s: que alcance a leer
/** zoom extra al rival aturdido y cuánto sube el encuadre sobre sus pies */
export const G6_ZOOM = 0.95;
 // (27-11-2026, usuario) cerca, con el rival y su raqueta en el suelo a la vista (1.15 la dejaba fuera)
/** altura del impacto de la ULTI en el rival (cuerpo) */
export const G6_IMPACT_Z = 75;
/** cámara lenta mientras el rival queda aturdido y su raqueta sale volando (los 4 s del reloj) */
export const G6_SLOW = 0.3;
/** velocidad extra de la animación del rival aturdido (estrellas) durante el zoom (encima de la cámara lenta) */
export const G6_STARS_K = 0.5;
export const G6_FOCUS_LIFT = 90;
/** (27-11-2026, usuario) nivel 6: reloj de la pausa de la ULTI */
export const G6_CLOCK_MS = 2000;
/** (26-11-2026, usuario) nivel 5 guiado */
export const G5_TEXT = {
  drop: 'JOYSTICK ABAJO: DROP SHOT 0',
  circle: 'CORRE AL CÍRCULO',
  tap: 'TOCA PARA REMATAR',
  ring: 'APUNTA ENTRE LOS 4 LADOS\nY GOLPEA CUANDO EL ARO SE CIERRE', // (26-11-2026, usuario)
  tapRight: 'TOCA EL LADO DERECHO',
  rivalDrop: 'EL RIVAL HIZO\nDROP SHOT 0',
  stunned: 'AL RECIBIR UN ESPECIAL\nTE ATURDES',
  rivalSmash: 'SMASH DEL RIVAL\nNO SE PUEDE DEVOLVER',
};
/** (26-11-2026, usuario) nivel 4 guiado */
export const G4_TEXT = {
  special: 'USA EL ESPECIAL',
  charge: 'TOCA A LA DERECHA PARA CARGAR',
  charging: 'CARGANDO AL MÁXIMO',
  aim: 'JOYSTICK A IZQUIERDA O DERECHA', // (26-11-2026, usuario)
  lob: 'JOYSTICK ARRIBA: GLOBO CARGADO',
};
/**
 * (02-12-2026, usuario) INSTRUCCIONES CON TÍTULO: la palabra clave va sola, grande y en AMARILLO (62) encima, y el resto en blanco debajo (como
 * DESCONCENTRACIÓN): así el jugador lee al menos esa palabra. texto de la guía -> su título. Agregar aquí cada instrucción nueva.
 */
export const GUIDE_TITLES = new Map<string, [string, string]>([
  // nivel 8 y 9 (sus textos ya son solo la línea blanca)
  [G8_TEXT.desc, ['DESCONCENTRACIÓN', G8_TEXT.desc]],
  [G8_TEXT.zone, ['¡ZONA ACTIVA!', G8_TEXT.zone]],
  [G8_TEXT.push, ['¡DERRIBO!', G8_TEXT.push]],
  [G9_TEXT.ulti, ['USA LA ULTI', G9_TEXT.ulti]],
  [G9_TEXT.special, ['¡RIVAL SIN RAQUETA!', 'Si lo golpeas con el ESPECIAL saldrá volando']], // (02-12-2026, usuario)
  [G9C_TEXT.intro, ['¡COMBO PASIVA!', G9C_TEXT.intro]],
  [G9C_TEXT.fill, ['JUNTA ENERGÍA', G9C_TEXT.fill]], // (03-12-2026, usuario) antes 'ENERGÍA DEL COMBO' y 'COMPLETAR BARRA'
  [G9C_TEXT.ready, ['¡COMBO LISTO!', G9C_TEXT.ready]],
  [G9C_TEXT.tap, ['USA EL COMBO', G9C_TEXT.tap]], // (03-12-2026, usuario) antes 'USA COMBO'
  // niveles 1 y 2
  ['MUEVE EL JOYSTICK A LA DERECHA', ['DERECHA', 'Mueve el joystick']],
  ['MUEVE EL JOYSTICK A LA IZQUIERDA', ['IZQUIERDA', 'Mueve el joystick']],
  ['MUEVE EL JOYSTICK HACIA ARRIBA', ['ARRIBA', 'Mueve el joystick']],
  ['MUEVE EL JOYSTICK HACIA LA PELOTA', ['VE A LA PELOTA', 'Mueve el joystick']],
  [L1_AIM_TEXT, ['APUNTA', 'A una de las 6 zonas']], // (cambio 841, usuario) título amarillo y descriptor, como ARRIBA
  [L1_CUE_TEXT, ['GOLPEA', 'Con altura máxima']], // (cambio 843, usuario) P3: título amarillo y descriptor // (cambio 840, usuario) como DERECHA / IZQUIERDA / ARRIBA: título y descriptor
  ['TOCA EL LADO DERECHO PARA SACAR', ['SACA', 'Toca el lado derecho']],
  ['USA SAQUE DIRECTO', ['SAQUE DIRECTO', '']],
  ['USA SAQUE CON EFECTO', ['SAQUE CON EFECTO', '']],
  ['PULSA DEFENSIVO PARA LLEGAR A LA PELOTA', ['USA EL DEFENSIVO', 'Para llegar a la pelota']],
  ['TOCA A LA DERECHA OTRA VEZ PARA GOLPEAR', ['GOLPEA', 'Toca a la derecha otra vez']],
  ['JOYSTICK ARRIBA PARA EL GLOBO MÁXIMO', ['GLOBO MÁXIMO', 'Joystick arriba']],
  ['JOYSTICK A UN LADO PARA EL TIRO MÁXIMO', ['TIRO MÁXIMO', 'Joystick a un lado']],
  ['USA DEFENSIVO O ESPECIAL', ['DEFENSIVO O ESPECIAL', '']],
  // puntos guiados (globo, cortita, ESPECIAL…)
  [SP_TEXT.serve, ['TU TURNO', '']],
  [SP_TEXT.lobGo, ['VE A LA PELOTA', 'Mueve el joystick hacia ella']],
  [SP_TEXT.lob, ['GLOBO', 'Joystick arriba']],
  [SP_TEXT.drop, ['DROP SHOT', 'Joystick abajo']],
  [SP_TEXT.returnServe, ['RESPONDE', 'El saque del rival']],
  [SP_TEXT.special, ['¡ESPECIAL!', 'No se puede devolver']],
  [SP_TEXT.defensive, ['USA EL DEFENSIVO', '']],
  // nivel 4
  [G4_TEXT.special, ['USA EL ESPECIAL', '']],
  [G4_TEXT.charge, ['CARGA', 'Toca a la derecha']],
  [G4_TEXT.charging, ['CARGANDO', 'Al máximo']],
  [G4_TEXT.aim, ['APUNTA', 'Joystick a izquierda o derecha']],
  [G4_TEXT.lob, ['GLOBO CARGADO', 'Joystick arriba']],
  // nivel 5
  [G5_TEXT.drop, ['DROP SHOT 0', 'Joystick abajo']],
  [G5_TEXT.circle, ['CORRE AL CÍRCULO', '']],
  [G5_TEXT.tap, ['REMATA', 'Toca la pantalla']],
  [G5_TEXT.ring, ['APUNTA', 'Entre los 4 lados y golpea cuando el aro se cierre']],
  [G5_TEXT.tapRight, ['TOCA', 'El lado derecho']],
  // nivel 6
  [G6_TEXT.p1, ['GANA 1 PUNTO', 'Usa defensivo o especial']],
  [G6_TEXT.info, ['GANA 3 PUNTOS', 'Y se carga la ULTI']],
  [G6_TEXT.use, ['USA LA ULTI', '']],
  [G6_TEXT.taken, ['¡ULTI RECIBIDA!', 'Te aturde y te quita la raqueta']],
  [G6_TEXT.racket, ['¡RECOGE TU RAQUETA!', '']],
  [G6_TEXT.stun, ['ULTI', 'Si el rival la recibe, queda\naturdido y sin raqueta']], // (08-12-2026, usuario) dos filas parejas
  [G6_TEXT.ring, ['SIN RAQUETA', 'Si no la recoge,\nno podrá responder']], // (08-12-2026, usuario) dos filas parejas
  // nivel 7
  [G7_TEXT.dive, ['ESTIRADA', 'Cargado, llegas más lejos']],
  [G7_TEXT.net, ['SUBE A LA RED', 'Hasta la pelota']],
  [G7_TEXT.ring, ['TOCA', 'Cuando el aro se cierre']],
  [G7_TEXT.aim, ['ELIGE', 'Dónde va el globo: joystick izquierda o derecha']],
]);
/** (25-11-2026, usuario) nivel 3, P2 REMATE: la pelota del rival se para en el aire cerca de tu red al bajar a esta altura */
export const SP_REMATE_Z = 220;
/** (25-11-2026, usuario) globo: al llegar a la pelota, reloj de 1,5 s (el joystick muestra ARRIBA); luego la espera del joystick (y sale solo) */
export const SP_LOB_CLOCK_MS = 1500;
export const SP_LOB_AUTO_MS = 10000;
/** (25-11-2026, usuario) nivel 2: pelota congelada esperando el DEFENSIVO; pasado esto, lo usa solo */
export const L2_DEF_AUTO_MS = 15000;
/** (25-11-2026, usuario) nivel del tutorial en que se enseña el DUELO EN LA RED (docs/TUTORIAL-PLAN.md); antes no sale */
export const TUTORIAL_DUEL_LEVEL = 11;
/** (26-11-2026, usuario) pasiva RESISTENCIA: el DEFENSIVO se recarga antes (s) y los aturdimientos duran menos */
export const RESIST_PASSIVE = { dashFaster: 0.5, stunK: 0.75 };
/** (26-11-2026, usuario) nivel 5: en qué parte del aro del REMATE empieza la pausa (luego se cierra despacio, 2 s) */
/** (04-12-2026, usuario) SUPER SMASH: parte del tiempo hasta el golpe en el círculo (cuadros 1 y 2) antes de despegar (cuadro 3) */
export const REMATE_PREP = 0.30;
/** (04-12-2026) SUPER SMASH: cuadro del smash-power (índice) en el que cae; al tocar el suelo sigue con el siguiente (cuadro 8) */
export const REMATE_FALL_FRAME = 6;
/** Duración de la caída lenta. */
export const REMATE_FALL_S = 0.55;
/** (09-12-2026, usuario) SUPER SMASH desde el fondo: el salto pierde esta fracción en la línea de fondo (proporcional hasta 0 en la red) */
export const REMATE_BACK_JUMP_CUT = 0.2;
/** (04-12-2026) SUPER SMASH: velocidad al caer con el joystick (fracción de PLAYER_SPEED) */
export const REMATE_FALL_DRIFT = 1 / 3;
/** (26-11-2026, usuario) nivel 5: reloj de CORRE AL CÍRCULO (2 s -> 1,5 s) */
export const G5_CIRCLE_MS = 1500;
export const G5_RING_FROM = 0.6;
/** (26-11-2026, usuario) CARGANDO GOLPE (derecha, izquierda y globo al máximo) usable en el partido desde este nivel */
export const CHARGE_PLAY_LEVEL = 4;
/** (26-11-2026, usuario) el DROP SHOT 0 se enseña en el nivel 5: el rival bot del tutorial lo usa recién desde el siguiente */
export const BOT_DROP0_LEVEL = 6;
/** (26-11-2026, usuario) el REMATE del globo (con círculo) se enseña en el nivel 7: el rival bot lo usa desde el siguiente */
export const BOT_REMATE_LEVEL = 8;
/** (27-11-2026, usuario) tutorial: tu SMASH del círculo (remate con salto) se enseña en el nivel 5; antes no sale */
export const PLAYER_REMATE_LEVEL = 5;
/** (27-11-2026, usuario) SMASH del rival: se queda en el aire en el cuadro del impacto (índice 5 = cuadro 6) este tiempo antes de caer */
/** (25-11-2026, usuario) nivel 1: la pelota se queda pegada al subir esto tras el bote (sigue dentro del cuadro) */
export const GUIDE_HOLD_Z = 34;
 // (25-11-2026, usuario) 16 se pegaba justo en el bote: que avance un poco más
/** GLOBO DISPARADO (globo cargado al máximo): velocidad (× SHOT_SPEED), margen sobre la red (bajo = tenso) y cuánto se aleja la cámara */
/** tope de alargue del globo del bot para pasar la red (aimShot maxStretch) */
export const BOT_LOB_MAX_STRETCH = 1.3;
/** (03-12-2026, auditoría) altura (z) a la que tu raqueta toca la pelota en el dibujo de espaldas (medido en capturas del golpe) */
export const PLAYER_CONTACT_Z = 38;
/** (03-12-2026) vuelo máximo de cualquier golpe (s): el globo más alto normal tarda ~2 s */
export const FLIGHT_MAX_S = 2.8;
/** golpes del bot que no son globo: altura máxima (z) y cuánto puede subir su velocidad para no pasarla */
export const BOT_FLAT = { apex: 150, maxSpeed: 1.3 };
export const MAX_LOB = { speed: 1.35, margin: 100, zoomOut: 0.3 };
/**
 * Golpe SIN pedir globo (joystick neutro, de lado o cargado normal) con el rival SUBIDO a la red (a menos de `botNear` de ella): la
 * pelota no puede salir en arco alto (pasaría por encima de su alcance y no la alcanzaría). Si el arco supera `apex`, se sube la
 * velocidad (`step` cada vez) hasta aplanarlo. Solo el globo pedido con el joystick arriba (o la cargada al máximo) va alto.
 */
export const DIRECT = { botNear: 230, apex: 100, step: 1.12, tries: 7 };
/** (red) el rival se desliza hasta el punto de su golpe en este tiempo (ms) en vez de saltar */
export const NET_SNAP_MS = 110;
/** (21-11-2026) al empezar cada punto, el rival se desliza hasta su sitio de saque en este tiempo (antes saltaba de golpe) */
export const NET_POINT_SLIDE_MS = 320;
/** (21-11-2026) salto de la interpolación del rival en UN cuadro (px) a partir del cual se desliza (el DASH a 30 fps da ~50-68) */
export const NET_JUMP_MIN = 75;
/** (21-11-2026) tiempo de ese deslizamiento (ms) */
export const NET_JUMP_SLIDE_MS = 160;
/** (02-12-2026, usuario) DESCONCENTRACIÓN: margen tras el 0 en que un golpe todavía cuenta como hecho a tiempo (el swing empieza antes del contacto) */
export const RALLY_ZERO_GRACE_MS = 300;
/**
 * (02-12-2026, log online: 22 saltos del rival de 130-380 px al llegar sus golpes) tope del deslizamiento del dibujo del rival: antes 220 px
 * en su golpe y 300 en los saltos de la interpolación (más que eso, teletransporte). Ahora hasta 600 px, y el tiempo crece con la distancia.
 */
export const NET_SLIDE_MAX = 600;
export const NET_SLIDE_MAX_MS = 340;
/** (21-11-2026) máximo que la pelota de un golpe rival se adelanta DE GOLPE al llegar (s); el resto se recupera acelerándola */
export const NET_BALL_JUMP = 0.07;
/** (21-11-2026, usuario) opacidad de los controles del jugador (joystick, botones) mientras dura la ULTI; 1 = normal */
export const ULTI_HUD_DIM = 0.35;
export const SERVE_JUMP = { max: 235, hangMs: 70, fallMs: 300, maxShift: 45 };
/** Solo animación: distancia (suelo) a la que el jugador se pone en guardia esperando la pelota. */
export const READY_DIST = 200;
/** INFERNO DRIVE: el fotograma de preparación 9 aparece justo antes del golpe (no mueve la cinemática). */
export const INFERNO_PRE_MS = 45;
/** (21-11-2026) cuerpo de un personaje para la regla del saque al cuerpo (checkServeBodyTouch): radio en el suelo y alto (unidades de cancha) */
export const SERVE_BODY = { r: 24, z: 95 };
/** (14-12-2026, usuario) el rival (el personaje de atrás) se dibuja un 3 % más grande que su tamaño base */
export const RIVAL_SIZE_K = 1.03;
/** (14-12-2026, usuario) COMBO de AGILIDAD del rival: el aura de estrella dura HASTA su golpe (se corta al golpear o al terminar el punto); este es solo el tope */
export const RIVAL_AGILITY_STAR_MS = 12000;
/** Bandera de desarrollo apagada a propósito (localStorage = '0'); sin definir cuenta como encendida. */
export function devFlagOff(key: string) {
  try {
    return localStorage.getItem(key) === '0';
  } catch {
    return false;
  }
}

/** Bandera de desarrollo en localStorage ('1' = activa), como dev.botDebug. */
export function devFlagOn(key: string) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}
