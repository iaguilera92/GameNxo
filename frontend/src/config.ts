// ===== Constantes de juego ajustables =====

/**
 * Personajes con imágenes (public/assets/characters):
 *  - 'auto' cada vista usa imágenes si tiene cuerpo + brazo; si no, el personaje vectorial
 *  - 'off'  siempre personajes vectoriales (también con ?skins=off en la URL, para comparar)
 */
export const CHARACTER_SKINS: 'auto' | 'off' = 'auto';

/** Dificultad del bot: 0 = muy fácil, 1 = muy difícil. */
export const BOT_DIFFICULTY = 0.45;

/** Juegos necesarios para ganar el partido (mejor de 3 => 2). */
export const GAMES_TO_WIN = 2;

/**
 * Regla de iguales (40-40):
 *  - false: ventaja simplificada (Ventaja -> Juego, o vuelve a Iguales).
 *  - true: "punto de oro" (el siguiente punto gana el juego).
 */
export const GOLDEN_POINT = false;

// Habilidades
/** Dash: el jugador desaparece y reaparece donde llegará la pelota. */
export const DASH_COOLDOWN = 8; // s
/** Smash de fuego: si el rival llega a la bola, sale despedido y queda aturdido. */
export const SMASH_COOLDOWN = 20; // s
export const SMASH_SPEED_MULT = 1.75;
export const KNOCKBACK_DIST = 110; // en profundidad de cancha

// Progresión
export const MAX_LEVEL = 20;
/** (14-11-2026, usuario) UNA VICTORIA = UN NIVEL; perder, medio nivel (2 derrotas = 1 nivel); abandonar, un tercio de lo de perder. */
export const XP_WIN = 190;
export const XP_LOSS = XP_WIN / 2;
export const XP_SURRENDER = 0; // (19-11-2026, usuario) rendirse NO da EXP (antes un tercio de perder)
/** Monedas por partido: victoria / derrota (pocas). Rendirse no da monedas (evita farmear rindiéndose). */
export const COINS_WIN = 50;
export const COINS_LOSS = 10;
export const COINS_SURRENDER = 0;
/**
 * XP necesaria para pasar del nivel `lvl` al siguiente. (14-11-2026, usuario) Es la de UNA VICTORIA en todos los niveles: así se sube rápido
 * (el tutorial por nivel, domain/tutorial.ts, va abriendo habilidades) y la XP de una derrota es medio nivel. Antes: 100 + 120 por nivel
 * (22.420 XP del 1 al 20). Ver docs/ECONOMIA.md.
 */
export const xpToNext = (_lvl: number) => XP_WIN;

// Cancha en coordenadas lógicas (x = largo: jugador en x pequeños, rival en x grandes;
// y = ancho). La vista vertical en perspectiva se calcula en src/view/projection.ts.
export const COURT = {
  left: 170,
  right: 1110,
  top: 230,
  bottom: 590,
};
/** Pasillos de dobles a cada lado de la cancha de individuales (1.37 m de 8.23 m). */
export const ALLEY = 72; // (21-11-2026, usuario: antes 60; pasillos más anchos. En 2v2 también es zona buena de juego)
export const NET_X = (COURT.left + COURT.right) / 2;
export const NET_HEIGHT = 34 * 1.55; // altura de la cinta en el centro, en z
/** cuánto sobresale la red (y sus postes) por fuera de las líneas de dobles, a cada lado (dibujo y choque) */
export const NET_OVERHANG = 30;
export const NET_Y_MIN = COURT.top - ALLEY - NET_OVERHANG;
export const NET_Y_MAX = COURT.bottom + ALLEY + NET_OVERHANG;
export const NET_SAG = 0.12;
export const NET_BALL_CLEARANCE = 16; // espacio bajo el centro de la pelota para que no se meta en la cinta
/**
 * Peloteo largo: a los `warnAfter` s sale la cuenta de `countdown` s (DESCONCENTRACIÓN) y el que golpee en 0 falla.
 * `rushK` (30-11-2026, usuario): mientras corre la cuenta, los golpes de todos salen a esta velocidad (×2; globo y cortita no) para que
 * el punto se defina antes del 0.
 */
export const RALLY_LIMIT = { warnAfter: 30, /* (15-12-2026, usuario) 35 -> 30: la DESCONCENTRACIÓN empieza 5 s antes */ countdown: 10, dangerAt: 5, rushK: 2 };

export function netTapeHeight(y: number) {
  const edge = Math.min(1, Math.abs((2 * y - NET_Y_MIN - NET_Y_MAX) / (NET_Y_MAX - NET_Y_MIN)));
  return NET_HEIGHT * (1 + NET_SAG * edge * edge);
}

// Física
export const GRAVITY = 950; // en eje z
export const BOUNCE_DAMP = 0.62;
export const SHOT_SPEED = 640; // velocidad horizontal base del golpe
export const SERVE_SPEED = 580;

// Jugadores
export const PLAYER_SPEED = 330;
export const HIT_RANGE = 78; // radio de alcance de la raqueta (suelo)
export const HIT_MAX_Z = 135; // altura máxima alcanzable
export const DEFENSIVE_CONTACT_Z = 68; // altura de contacto para una devolución tras el DEFENSIVO
export const DEFENSIVE_AIR_MAX_Z = 320; // alcanza también la salida del Súper Smash (contacto habitual: 290)
/** Estirada (solo cargando): alcance ampliado para llegar 'in extremis' con un globo. */
export const LUNGE_RANGE = HIT_RANGE * 1.9;
export const LUNGE_MAX_Z = HIT_MAX_Z * 1.15;
/** Tiempo (s) que el jugador tarda en recuperarse tras estirarse. */
export const LUNGE_RECOVER = 0.45;
/** Estirada: momento (s) del contacto dentro del clip dive (frame 4-5 a 18 fps) y alcance lateral de la raqueta tendida. */
export const LUNGE_CONTACT_S = 0.2;
export const LUNGE_ARM = 90;
/**
 * ESPECIAL armado: alcance extra de la raqueta para golpear la pelota que viene cerca (×, sobre HIT_RANGE). Vale para el
 * jugador, el BOT y el rival en red (el rival lo aplica en su propio teléfono, que es quien decide su golpe).
 * (21-11-2026, usuario) bajado de 1.25 a 1.08: el golpe sale con la raqueta JUNTO a la pelota (antes salía con la pelota a ~1 m).
 */
export const SMASH_REACH = 1.08;
/** Límites de movimiento lateral (más allá de las líneas laterales). */
export const SIDE_MARGIN = 50;





/**
 * Saque manual (ver src/logic/ServeController.ts). Todos los tiempos en segundos desde el lanzamiento.
 * La pelota usa la física normal (GRAVITY): con tossVz = 680 sube ~0,72 s hasta su punto más alto.
 */
export const SERVE = {
  /** Velocidad vertical del lanzamiento. Define la altura máxima y el tiempo hasta ella. */
  tossVz: 680,
  /** Tras lanzar se ignora la 2ª pulsación este tiempo (evita doble toque / saque accidental). */
  tossLock: 0.12,
  /** Ventana de saque perfecto alrededor del punto más alto (dura before + after ≈ 0,8 s; se ilumina el botón). */
  perfectBefore: 0.4,
  perfectAfter: 0.4,
  /** El saque con efecto es más exigente: la ventana se reduce a esta fracción. */
  spinWindowScale: 0.7,
  /** Altura de contacto alcanzable. Con la pelota subiendo hace falta más altura (brazo extendido). */
  reachMinZ: 95,
  reachMinRisingZ: 240,
  reachMaxZ: 340,
  /** Por debajo de esta altura (pelota cayendo) el contacto es débil. */
  weakBelowZ: 170,
  /** Contacto con la pelota ya muy baja (cayendo): la manda a la red y se pierde el punto. */
  lowHitZ: 140,
  /** Si la pelota lanzada baja hasta esta altura sin golpearla, el jugador la atrapa y puede reintentar. */
  catchZ: 75,
  /** Tiempo total (s) para sacar; si se agota es falta. No se reinicia al atrapar la pelota. */
  timeLimit: 5,
  /** Tras sacar, DASH y SMASH quedan bloqueados este tiempo (s) para no pulsarlos por error. */
  abilityLock: 1.5,
  /** Multiplicador de velocidad (sobre SERVE_SPEED) según calidad; [primer saque, segundo saque]. */
  speed: { perfect: [1.3, 1.05], normal: [1.1, 0.88], weak: [0.9, 0.75] },
  /**
   * (04-12-2026, usuario) saque PERFECTO del jugador: la velocidad va de la del saque normal (borde de la ventana) a la máxima (justo en
   * el punto más alto) según precisión^perfectCurve. Con 2,5: a 0,1 s del punto ≈ 49 % del extra, a 0,04 s ≈ 77 %; el máximo pide clavarlo.
   */
  perfectCurve: 2.5,
  /**
   * (08-12-2026, usuario) saque EXACTO: el golpe del saque perfecto dado JUSTO en lo más alto (precisión ServeController.pressAcc desde esto;
   * 1 = el punto exacto). Con 0,9: a menos de 0,04 s del punto más alto (0,028 s en el saque con efecto, de ventana más corta). Solo el
   * EXACTO saca el aviso ROJO de velocidad (SERVE_KMH) y, con efecto, el SUPER EFECTO (spinBigAy)
   */
  exactAcc: 0.9,
  /** (25-11-2026, usuario) el saque con efecto es casi como el DIRECTO (rápido y plano; el directo es 1,4) con una curva suave. Antes 0,9. */
  spinSpeedMult: 1.25,
  /** Error de ejecución (fracción del cuadro de saque, desviación típica): lateral y de profundidad. */
  error: { perfect: [0.03, 0.04], normal: [0.13, 0.13], weak: [0.26, 0.24] },
  /** Probabilidad de golpe defectuoso (sale más bajo: red / let / corto) y cuánta velocidad vertical pierde. */
  flawChance: { perfect: 0, normal: 0.06, weak: 0.3 },
  flawDrop: [150, 290],
  /** Profundidad objetivo dentro del cuadro (0 = red, 1 = línea de saque). */
  depth: { normal: 0.76, spin: 0.7 },
  /**
   * Las 6 zonas del saque del jugador (joystick mientras la pelota está en el aire): 3 columnas (izquierda / centro /
   * derecha) × 2 filas (arriba = junto a la línea de saque; abajo = cerca de la red). El saque apunta al CENTRO de la
   * casilla: `deep` / `short` = profundidad de ese centro (0 = red, 1 = línea de saque).
   */
  zones: { deep: 0.75, short: 0.25 },
  /**
   * Saque DIRECTO: botón verde (no el toque en pantalla) golpeado en el punto máximo (calidad 'perfect').
   * Más rápido, más plano (pasa más justo sobre la red) y más profundo.
   */
  // más rápido y casi recto (margen mínimo sobre la red): difícil de devolver si se golpea en el punto justo
  direct: { speedMult: 1.4, margin: 4, depth: 0.9, onlineOuterInset: 44 },
  /** Botón verde SIN dar en el aro (calidad 'normal'): algo de directo (más rápido y bajo que un saque común). Flojo = común. */
  directPartial: { speedMult: 1.15, margin: 11 },
  /** Saque por TOQUE (sin botón) dado en el aro: fuerte pero sin directo ni efecto; sale un poco alto. */
  tapPerfect: { margin: 34 },
  /** Saque con EFECTO sin aro: buen efecto pero vuelo más bajo (margen sobre la red). */
  spinMargin: 6, // (25-11-2026) antes 10: más plano, como el directo
  /** Saque con EFECTO EXACTO (exactAcc): curva grande (aceleración lateral, px/s²). (08-12-2026, usuario) solo el exacto; el perfecto sin clavar, la normal */
  spinBigAy: 300, // (08-12-2026) 260 -> 300: es el premio de la precisión
  // (25-11-2026, usuario) 170 -> 260: que se note. (25-11-2026, usuario) antes 600: se iba demasiado a los lados. Las pasivas de efecto podrán subirlo
  /** Aceleración lateral del saque con efecto (px/s²) y su "patada" al botar (ver stepBall). */
  spinAy: 180, // (25-11-2026, usuario) 110 -> 180: que se note. (25-11-2026) antes 260
  /** (25-11-2026) parte de la curva que pasa al bote ("patada" hacia el lado). Antes 0,35. */
  spinKick: 0.18, // (25-11-2026, usuario) antes 0,12
  /** Zona de cinta de la red: un saque que roza la red por encima y cae bien es let. */
  letBand: 8,
  /** El jugador se mueve más despacio mientras se coloca para sacar (fracción de PLAYER_SPEED). */
  positionSpeed: 0.8,
};

/**
 * (21-11-2026, usuario) AVISO DE VELOCIDAD DEL SAQUE: al sacar sale en el aviso lateral ("SAQUE 182 KM/H") para el que saca y para el que recibe.
 * La velocidad es la horizontal de la pelota al salir (px/s de la cancha) × `perUnit` (solo para mostrarla en km/h; no cambia la física). Escala
 * calibrada con el tenis profesional: el saque más rápido del juego (DIRECTO perfecto) = 263 km/h, el récord.
 * (08-12-2026, usuario) el ROJO (FUERTE) solo sale con el saque EXACTO (SERVE.exactAcc: justo en lo más alto); cualquier otro saque llega como mucho
 * a VERDE aunque pase de 200 km/h. (09-12-2026, usuario) y además desde 200 km/h: un exacto más lento (el normal, ~180) queda VERDE. Vale para tu saque, el del bot (exacto con BOT_SERVE.exactChance) y el rival online (lo avisa su golpe: serveExact).
 * Color del número y del borde (sin la regla de arriba): LEVE (amarillo, < 135) · BUENO (verde, 135-199) · FUERTE (rojo, desde 200). Con los valores de SERVE.speed: un saque
 * flojo (~130) y los segundos saques normales salen amarillos; un saque normal, uno perfecto (~188) o uno con efecto, verdes; solo el DIRECTO (~263)
 * y los saques más rápidos del bot salen rojos.
 */
export const SERVE_KMH = {
  /** récord de velocidad de saque del tenis profesional (km/h): 263,4 de Sam Groth (2012; el oficial de la ATP, 253 de John Isner). El saque más rápido del juego (DIRECTO perfecto) marca esto */
  proMaxKmh: 263,
  /** km/h por unidad de velocidad: el saque DIRECTO perfecto (SERVE.speed.perfect[0] × SERVE.direct.speedMult × SERVE_SPEED) = proMaxKmh */
  perUnit: 263 / (SERVE.speed.perfect[0] * SERVE.direct.speedMult * SERVE_SPEED),
  /** desde cuántos km/h es BUENO (verde) y FUERTE (rojo: solo por encima de 200 km/h); por debajo del primero, LEVE (amarillo) */
  good: 135,
  strong: 200,
  colors: { light: 0xffd23f, good: 0x2fe06a, strong: 0xff3b4e },
  /** espera tras el golpe para no pisar la cuenta atrás del saque, que se está yendo (ms) */
  delayMs: 230,
  /** cuánto dura el aviso (ms) */
  holdMs: 1900,
};

/** Saque del rival (IA): probabilidades y tiempos. Las decisiones están en src/logic/ServeAI.ts. */
export const BOT_SERVE = {
  /** Espera antes de lanzar (s). */
  waitMin: 0.9,
  waitMax: 1.5,
  /** Probabilidad de elegir saque con efecto [primer saque, segundo saque]. */
  spinChance: [0.3, 0.55],
  /** Probabilidad de intentar el saque perfecto [primer saque, segundo saque] (se suma 0.2·dificultad). */
  perfectChance: [0.2, 0.1],
  /** (08-12-2026, usuario) de sus saques PERFECTOS, cuántos son EXACTOS (aviso rojo y, con efecto, SUPER EFECTO) */
  exactChance: 0.3,
  /** Probabilidad de fallar el golpe en vacío (muy baja). */
  whiffChance: [0.03, 0.01],
  /**
   * (02-12-2026, usuario) el rival NUNCA hace DOBLE FALTA: sus saques salen siempre buenos (sin golpe al aire, ni bajo / flojo, ni defectuoso,
   * y dentro del cuadro). Como mucho `maxFaultsPerMatch` FALTA por partido, solo en el 1.er servicio y con `faultChance` en cada uno (poco).
   */
  maxFaultsPerMatch: 1,
  faultChance: 0.04,
};
