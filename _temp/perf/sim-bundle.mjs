// phaser-stub.mjs
var p = new Proxy(function() {
}, { get: (t, k) => k === "prototype" ? {} : p, apply: () => p, construct: () => p });
var phaser_stub_default = p;

// ../../frontend/src/config.ts
var CHARACTER_SKINS = "auto";
var BOT_DIFFICULTY = 0.45;
var GAMES_TO_WIN = 2;
var GOLDEN_POINT = false;
var DASH_COOLDOWN = 8;
var SMASH_COOLDOWN = 20;
var SMASH_SPEED_MULT = 1.75;
var KNOCKBACK_DIST = 110;
var MAX_LEVEL = 20;
var XP_WIN = 190;
var XP_LOSS = XP_WIN / 2;
var XP_SURRENDER = 0;
var COINS_WIN = 50;
var COINS_LOSS = 10;
var COINS_SURRENDER = 0;
var xpToNext = (_lvl) => XP_WIN;
var COURT = {
  left: 170,
  right: 1110,
  top: 230,
  bottom: 590
};
var ALLEY = 72;
var NET_X = (COURT.left + COURT.right) / 2;
var NET_HEIGHT = 34 * 1.55;
var NET_OVERHANG = 30;
var NET_Y_MIN = COURT.top - ALLEY - NET_OVERHANG;
var NET_Y_MAX = COURT.bottom + ALLEY + NET_OVERHANG;
var NET_SAG = 0.12;
var NET_BALL_CLEARANCE = 16;
var RALLY_LIMIT = { warnAfter: 35, countdown: 10, dangerAt: 5, rushK: 2 };
function netTapeHeight(y) {
  const edge = Math.min(1, Math.abs((2 * y - NET_Y_MIN - NET_Y_MAX) / (NET_Y_MAX - NET_Y_MIN)));
  return NET_HEIGHT * (1 + NET_SAG * edge * edge);
}
var GRAVITY = 950;
var BOUNCE_DAMP = 0.62;
var SHOT_SPEED = 640;
var SERVE_SPEED = 580;
var PLAYER_SPEED = 330;
var HIT_RANGE = 78;
var HIT_MAX_Z = 135;
var DEFENSIVE_CONTACT_Z = 68;
var DEFENSIVE_AIR_MAX_Z = 320;
var LUNGE_RANGE = HIT_RANGE * 1.9;
var LUNGE_MAX_Z = HIT_MAX_Z * 1.15;
var LUNGE_RECOVER = 0.45;
var LUNGE_CONTACT_S = 0.2;
var LUNGE_ARM = 90;
var SMASH_REACH = 1.08;
var SIDE_MARGIN = 50;
var SERVE = {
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
  spinMargin: 6,
  // (25-11-2026) antes 10: más plano, como el directo
  /** Saque con EFECTO EXACTO (exactAcc): curva grande (aceleración lateral, px/s²). (08-12-2026, usuario) solo el exacto; el perfecto sin clavar, la normal */
  spinBigAy: 300,
  // (08-12-2026) 260 -> 300: es el premio de la precisión
  // (25-11-2026, usuario) 170 -> 260: que se note. (25-11-2026, usuario) antes 600: se iba demasiado a los lados. Las pasivas de efecto podrán subirlo
  /** Aceleración lateral del saque con efecto (px/s²) y su "patada" al botar (ver stepBall). */
  spinAy: 180,
  // (25-11-2026, usuario) 110 -> 180: que se note. (25-11-2026) antes 260
  /** (25-11-2026) parte de la curva que pasa al bote ("patada" hacia el lado). Antes 0,35. */
  spinKick: 0.18,
  // (25-11-2026, usuario) antes 0,12
  /** Zona de cinta de la red: un saque que roza la red por encima y cae bien es let. */
  letBand: 8,
  /** El jugador se mueve más despacio mientras se coloca para sacar (fracción de PLAYER_SPEED). */
  positionSpeed: 0.8
};
var SERVE_KMH = {
  /** récord de velocidad de saque del tenis profesional (km/h): 263,4 de Sam Groth (2012; el oficial de la ATP, 253 de John Isner). El saque más rápido del juego (DIRECTO perfecto) marca esto */
  proMaxKmh: 263,
  /** km/h por unidad de velocidad: el saque DIRECTO perfecto (SERVE.speed.perfect[0] × SERVE.direct.speedMult × SERVE_SPEED) = proMaxKmh */
  perUnit: 263 / (SERVE.speed.perfect[0] * SERVE.direct.speedMult * SERVE_SPEED),
  /** desde cuántos km/h es BUENO (verde) y FUERTE (rojo: solo por encima de 200 km/h); por debajo del primero, LEVE (amarillo) */
  good: 135,
  strong: 200,
  colors: { light: 16765503, good: 3137642, strong: 16726862 },
  /** espera tras el golpe para no pisar la cuenta atrás del saque, que se está yendo (ms) */
  delayMs: 230,
  /** cuánto dura el aviso (ms) */
  holdMs: 1900
};
var BOT_SERVE = {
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
  faultChance: 0.04
};

// ../../frontend/src/view/projection.ts
var VIEW = {
  W: 720,
  // resolución de diseño (vertical)
  H: 1280,
  NEAR_Y: 1010,
  // y en pantalla de la línea de fondo del jugador (21-11-2026, usuario: antes 900, luego 950; cancha más alta, la línea del rival no se mueve)
  FAR_Y: 312,
  // y en pantalla de la línea de fondo del rival (21-11-2026, usuario: antes 330; cancha más alta también por arriba)
  NEAR_W: 700,
  // ancho en pantalla de la cancha en la línea de fondo cercana (antes 640: cancha más ancha)
  RATIO: 0.48,
  // ancho lejano / ancho cercano (antes 0.42: el fondo de la cancha menos estrecho)
  /**
   * ensanche SOLO lateral de la cancha en pantalla (1 = como antes). No cambia la escala de perspectiva (`s`): personajes,
   * pelota y alturas quedan del mismo tamaño; la cancha, las líneas, la red y los desplazamientos laterales se ven más anchos.
   */
  LAT_K: 1.15,
  // (21-11-2026, usuario: antes 1.08; cancha más ancha)
  Z_K: 0.75,
  // compresión visual de la altura
  CHAR_K: 0.58,
  // escala base de los personajes (solo visual; antes 0.62)
  /** zoom base de la cámara del partido (<1 = más alejada; solo visual, el HUD no se ve afectado) */
  CAM_ZOOM: 0.85,
  /** cuánto sigue la cámara al jugador en lateral (0 = fija, 1 = centrada en él) */
  FOLLOW: 0.35
};
var L0 = COURT.left;
var L1 = COURT.right;
var LAT_C = (COURT.top + COURT.bottom) / 2;
var LAT_W = COURT.bottom - COURT.top;
var CAM_X = (L0 - VIEW.RATIO * L1) / (1 - VIEW.RATIO);
var D1 = L0 - CAM_X;
var D2 = L1 - CAM_X;
var F = VIEW.NEAR_W * D1 / LAT_W;
var K = (VIEW.NEAR_Y - VIEW.FAR_Y) / (1 / D1 - 1 / D2);
var H0 = VIEW.NEAR_Y - K / D1;

// ../../frontend/src/domain/infernoPowers.ts
var INFERNO_POWERS = [
  // (24-11-2026, usuario) DEFAULT: la ULTI inicial de todos (rareza Default). Esfera dorada por código, más que la carga máxima y menos que las de la Tienda.
  { id: "default", name: "DEFAULT", ball: "BOLA DEFAULT", desc: "Una esfera dorada que deja una estela.", color: 16763210, css: "#ffe48a" },
  { id: "fire", name: "FUEGO", ball: "BOLA DE FUEGO", desc: "Un golpe de fuego devastador.", color: 16738858, css: "#ffbc55" },
  { id: "ice", name: "HIELO", ball: "BOLA DE HIELO", desc: "Un remolino de hielo cristalino.", color: 4569343, css: "#9fe2ff" },
  { id: "wind", name: "VIENTO", ball: "BOLA DE VIENTO", desc: "Un torbellino de viento y hojas.", color: 4183690, css: "#9cf5c2" },
  { id: "lightning", name: "RAYO", ball: "BOLA DE RAYO", desc: "Una esfera de energ\xEDa el\xE9ctrica.", color: 16765503, css: "#ffe36b" },
  { id: "tulip", name: "TULIP\xC1N", ball: "BOLA DE TULIP\xC1N", desc: "Una r\xE1faga de p\xE9talos que deja su rastro.", color: 16748484, css: "#ffc2dd" },
  // (17-11-2026) SOMBRA: bola de oscuridad (núcleo negro, brillo morado). Solo cambia el aspecto, el golpe es el mismo.
  { id: "shadow", name: "SOMBRA", ball: "BOLA DE SOMBRA", desc: "Una esfera de oscuridad con llamas negras.", color: 10178047, css: "#d1a8ff" },
  // (17-11-2026) LUZ: bola de luz sagrada (núcleo blanco, halo dorado, anillos de oro). Solo cambia el aspecto, el golpe es el mismo.
  { id: "light", name: "LUZ", ball: "BOLA DE LUZ", desc: "Una esfera de luz sagrada con anillos dorados.", color: 16767083, css: "#fff1b8" },
  // (17-11-2026) ULTRA EFECTO: SIN hoja de sprites. La pelota normal envuelta en el aire de ventilador del DROP SHOT 0 en grande
  // (fx/InfernoFx.ts UltraAirFx). Solo cambia el aspecto, el golpe es el mismo.
  { id: "ultra", name: "ULTRA EFECTO", ball: "ULTRA EFECTO", desc: "La pelota con un efecto brutal: un ventilador de aire que arrasa.", color: 10286552, css: "#e0fff0" },
  // (17-11-2026) RÁFAGA: SIN hoja de sprites. La pelota real en el centro y una ráfaga de pelotas fantasma alrededor y detrás
  // (fx/InfernoFx.ts BarrageFx). Solo visual, el golpe es el mismo.
  { id: "barrage", name: "R\xC1FAGA", ball: "R\xC1FAGA DE PELOTAS", desc: "Una r\xE1faga de pelotas que arrasa con todo.", color: 14221114, css: "#eaff8a" },
  // (17-11-2026) BOLA DE ENERGÍA: primera ULTI LEGENDARIA. SIN hoja de sprites (esfera blanca y celeste por código, fx/InfernoFx.ts).
  // Trae una CINEMÁTICA EXTRA (fx/energyBallCine.ts + logic/EnergyRally.ts): carga de 6 s con la Zona encendida, peloteo
  // automático a larga distancia con 3 estiradas del rival y la bola gigante final. El golpe (aturdido + raqueta fuera) es el
  // mismo de toda ULTI. `legendary` = usa esa cinemática.
  { id: "energy", name: "ENERG\xCDA", ball: "BOLA DE ENERG\xCDA", desc: "Legendaria: un peloteo imparable y una bola de energ\xEDa gigante.", color: 6285567, css: "#c8f8ff", legendary: true },
  // (17-11-2026) HURACÁN: segunda ULTI LEGENDARIA (decisión del usuario). Sin hoja de sprites (fx/hurricaneFx.ts). Cinemática: golpe de viento
  // que manda al rival contra el fondo, globito, tornado que sube al que la lanza, esfera amarilla y SMASH final (logic/EnergyRally.ts
  // planHurricane). Mismos tiempos que la BOLA DE ENERGÍA y el mismo golpe de toda ULTI.
  { id: "hurricane", name: "HURAC\xC1N", ball: "HURAC\xC1N", desc: "Legendaria: un golpe de viento que estrella al rival y un smash desde un tornado.", color: 16765503, css: "#fff1a0", legendary: true },
  { id: "helicopter", name: "TORNADO", ball: "TORNADO", desc: "Derriba al rival, gira en el aire y remata su globo con una pelota el\xE9ctrica que atrae un rayo.", color: 5941503, css: "#bfe0ff", legendary: true }
];
var IDS = new Set(INFERNO_POWERS.map((p2) => p2.id));
function isInfernoPower(v) {
  return typeof v === "string" && IDS.has(v);
}
function isLegendaryInferno(id) {
  return !!INFERNO_POWERS.find((p2) => p2.id === id)?.legendary;
}

// ../../frontend/src/domain/charColors.ts
var CHAR_COLOR_LIST = [
  { id: "classic", name: "CL\xC1SICO", desc: "Los colores de siempre de tu personaje.", color: 16731998 },
  { id: "azul", name: "AZUL", desc: "Tu ropa en azul el\xE9ctrico.", color: 3111935 },
  { id: "verde", name: "VERDE", desc: "Tu ropa en verde.", color: 3134570 },
  { id: "morado", name: "MORADO", desc: "Tu ropa en morado.", color: 10110463 },
  { id: "dorado", name: "DORADO", desc: "Tu ropa en dorado brillante.", color: 16761902 },
  { id: "sombra", name: "SOMBRA", desc: "Tu ropa oscura, sin color.", color: 4870758 },
  // (24-11-2026, usuario) GRIS: regalo del tutorial en el nivel 8 (rareza especial), para todos tus personajes
  { id: "gris", name: "GRIS", desc: "Tu ropa en gris claro.", color: 10989501 }
];
var IDS2 = new Set(CHAR_COLOR_LIST.map((c) => c.id));

// ../../frontend/src/domain/characterPassives.ts
var KINDS = {
  agility: { id: "agility", name: "AGILIDAD", short: "Corres m\xE1s r\xE1pido y llegas m\xE1s lejos a la pelota.", what: "Aumenta tu velocidad de movimiento y el alcance de tu raqueta.", color: 3898367, css: "#9dbcff" },
  precision: { id: "precision", name: "PRECISI\xD3N", short: "Tus golpes y tu saque se desv\xEDan menos.", what: "Reduce el desv\xEDo de tus golpes (a los lados y en profundidad) y de tu saque.", color: 10906623, css: "#cdb0ff" },
  strength: { id: "strength", name: "FUERZA", short: "Tus golpes salen m\xE1s fuertes y r\xE1pidos.", what: "Aumenta la velocidad de tus golpes (no los globos ni las dejadas).", color: 16731486, css: "#ff9aa3" },
  spin: { id: "spin", name: "EFECTO", short: "Tu saque y tu golpe tienen m\xE1s efecto.", what: "Aumenta la curva de tu saque con efecto y de tus golpes.", color: 6022010, css: "#9ff0b4" },
  resistance: { id: "resistance", name: "RESISTENCIA", short: "Tu DEFENSIVO se recarga antes y te aturden menos tiempo.", what: "Tu DEFENSIVO se recarga antes y los aturdimientos te duran menos.", color: 16747082, css: "#ffb98f" }
};
var def = (skin, name, id) => {
  const { what, ...k } = KINDS[id];
  return { ...k, skin, detail: `${what} Cada nivel de maestr\xEDa suma un 1 % (hasta un 10 % en el nivel 10) y se aplica en todos tus partidos con ${name}.` };
};
var PASSIVES = {
  nxo: def("nxo", "Nxo", "agility"),
  mai: def("mai", "Mai", "precision"),
  gus: def("gus", "Gus", "precision"),
  jun: def("jun", "Jun", "resistance"),
  mat: def("mat", "Mat", "spin"),
  zac: def("zac", "Zac", "strength"),
  net: def("net", "Net", "strength"),
  rin: def("rin", "Rin", "agility"),
  isa: def("isa", "Isa", "spin"),
  flo: def("flo", "Flo", "resistance")
};
var MASTERY = {
  /** nivel de CUENTA desde el que se suman puntos. (27-11-2026, usuario) desde el principio: la pasiva sube con el personaje, no con la cuenta */
  unlockLevel: 1,
  /** nivel máximo de maestría */
  maxLevel: 10,
  /** lo que vale cada nivel (0,01 = 1 %) */
  pctPerLevel: 0.01,
  /** puntos para subir DESDE el nivel anterior: al 1 → 1, al 2 → 2, al 3 → 4, … al 10 → 40 (1 punto por partido ganado) */
  steps: [1, 2, 4, 8, 12, 16, 20, 25, 30, 40]
};
var MASTERY_THRESHOLDS = MASTERY.steps.reduce((acc, s) => [...acc, (acc[acc.length - 1] ?? 0) + s], []);
var MASTERY_MAX_POINTS = MASTERY_THRESHOLDS[MASTERY_THRESHOLDS.length - 1];
var MASTERY_STYLE = { color: "dorado", level: MASTERY.maxLevel };
var MASTERY_CHARACTER_COUNT = Object.keys(PASSIVES).length;

// ../../frontend/src/domain/shopCatalog.ts
var CHARACTER_PRICE = { clp: 6990, price: 1e3 };
var BASE_ITEMS = [
  { id: "skin:flo", kind: "skin", name: "Flo", ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: "skin:zac", kind: "skin", name: "Zac", ...CHARACTER_PRICE, minLevel: 1, available: true },
  // personajes (rareza sin clasificar: preguntar al usuario)
  { id: "skin:mai", kind: "skin", name: "Mai", ...CHARACTER_PRICE, minLevel: 1, available: false },
  // retirada de Nuevos personajes; queda como personaje inicial para las cuentas web existentes
  { id: "skin:net", kind: "skin", name: "Net", ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: "skin:mat", kind: "skin", name: "Mat", ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: "skin:isa", kind: "skin", name: "Isa", ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: "skin:rin", kind: "skin", name: "Rin", ...CHARACTER_PRICE, minLevel: 1, available: true },
  { id: "skin:jun", kind: "skin", name: "Jun", ...CHARACTER_PRICE, minLevel: 1, available: true },
  // (03-12-2026) sale del Pase (ahora GUS): se vende como los demás
  // estilos (estela de los golpes)
  { id: "style:blue", kind: "style", name: "Azul", price: 40, clp: 490, minLevel: 1, available: true },
  // (24-11-2026) regalo del tutorial (nivel 10)
  { id: "style:red", kind: "style", name: "Rojo", price: 40, clp: 490, minLevel: 1, available: true },
  { id: "style:green", kind: "style", name: "Verde", price: 40, clp: 490, minLevel: 2, available: true },
  { id: "style:gold", kind: "style", name: "Oro", price: 80, clp: 990, minLevel: 5, available: true },
  // rosado: premio del Pase de Batalla (nivel 5); también se compra
  { id: "style:pink", kind: "style", name: "Rosado", price: 50, clp: 690, minLevel: 1, available: true },
  // (21-11-2026, usuario) EFECTOS DE PELOTA más caros en dinero virtual (\, fx/ballTrailFx.ts). Precios: ESPECIAL como los poderes especiales (40 / $1.490),
  // ÉPICA 60 / $1.990 y LEGENDARIA 100 / $2.490 (referencia: solo se pagan con dinero real).
  { id: "style:rainbow", kind: "style", name: "Arco\xEDris", price: 100, clp: 2490, minLevel: 1, available: true },
  { id: "style:ember", kind: "style", name: "Brasas", price: 120, clp: 1490, minLevel: 1, available: true },
  { id: "style:frost", kind: "style", name: "Hielo", price: 120, clp: 1490, minLevel: 1, available: true },
  { id: "style:neon", kind: "style", name: "Ne\xF3n", price: 120, clp: 1490, minLevel: 1, available: true },
  { id: "style:smoke", kind: "style", name: "Humo", price: 120, clp: 1490, minLevel: 1, available: true },
  { id: "style:tulip", kind: "style", name: "Tulipanes", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "style:hearts", kind: "style", name: "Corazones", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "style:stars", kind: "style", name: "Estrellas", price: 100, clp: 2490, minLevel: 1, available: true },
  // poderes del INFERNO (el FUEGO es de todos; el HIELO viene con Mai)
  { id: "inferno:fire", kind: "inferno", name: "Fuego", price: 40, clp: 1490, minLevel: 1, available: true },
  // (24-11-2026, usuario) FUEGO ya no es gratis
  { id: "inferno:ice", kind: "inferno", name: "Hielo", price: 40, clp: 1490, minLevel: 1, available: true },
  { id: "inferno:wind", kind: "inferno", name: "Viento", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "inferno:lightning", kind: "inferno", name: "Rayo", price: 80, clp: 2490, minLevel: 1, available: true },
  { id: "inferno:tulip", kind: "inferno", name: "Tulip\xE1n", price: 80, clp: 2490, minLevel: 1, available: true },
  { id: "inferno:shadow", kind: "inferno", name: "Sombra", price: 80, clp: 2490, minLevel: 1, available: true },
  // (17-11-2026) ULTI de SOMBRA
  { id: "inferno:light", kind: "inferno", name: "Luz", price: 80, clp: 2490, minLevel: 1, available: true },
  // (17-11-2026) ULTI de LUZ
  // (17-11-2026) ULTI ULTRA EFECTO (sin hoja: pelota normal + ventilador de aire gigante). ÉPICA (decisión del usuario): por encima de las
  // ULTIS especiales (80 / $2.490). $2.790 cumple la regla de precios (100 de dinero = 2 Puñados, $2.980)
  { id: "inferno:ultra", kind: "inferno", name: "Ultra Efecto", price: 100, clp: 2790, minLevel: 1, available: true },
  // (17-11-2026) ULTI RÁFAGA (sin hoja: pelota real + ráfaga visual de pelotas). ÉPICA y mismo precio que ULTRA EFECTO
  { id: "inferno:barrage", kind: "inferno", name: "R\xE1faga", price: 100, clp: 2790, minLevel: 1, available: true },
  // (17-11-2026) ULTI BOLA DE ENERGÍA: la primera ULTI LEGENDARIA (cinemática extra: carga de 6 s, peloteo automático y bola gigante).
  // Por encima de las épicas ($2.790): 130 de dinero = 1 Fajo ($2.990), justo en la regla de precios. Solo dinero real y, como toda
  // legendaria no se veía en la Tienda; ESTA sí se VE (ShopScene LEGEND_VIEWABLE, 17-11-2026: demo con 4 máquinas)
  { id: "inferno:energy", kind: "inferno", name: "Bola de Energ\xEDa", price: 130, clp: 2990, minLevel: 1, available: true },
  // (17-11-2026) ULTI HURACÁN: segunda LEGENDARIA (precio de toda legendaria: LEGENDARY_PRICE, más abajo)
  { id: "inferno:hurricane", kind: "inferno", name: "Hurac\xE1n", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "inferno:helicopter", kind: "inferno", name: "Tornado", price: 130, clp: 2990, minLevel: 1, available: true },
  // poderes del ESPECIAL (SMASH). El fuego es de todos
  { id: "smash:fire", kind: "smash", name: "Fuego", price: 45, clp: 1390, minLevel: 1, available: true },
  // (24-11-2026, usuario) FUEGO ya no es gratis
  { id: "smash:ice", kind: "smash", name: "Hielo", price: 45, clp: 1390, minLevel: 1, available: true },
  { id: "smash:wind", kind: "smash", name: "Viento", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "smash:lightning", kind: "smash", name: "Rayo", price: 55, clp: 1990, minLevel: 1, available: true },
  { id: "smash:shadow", kind: "smash", name: "Sombra", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "smash:light", kind: "smash", name: "Luz", price: 60, clp: 1990, minLevel: 1, available: true },
  // (17-11-2026) COMETA: primer ESPECIAL ÉPICO (más rareza, más precio): solo dinero real; su price en dinero queda de referencia
  { id: "smash:comet", kind: "smash", name: "Cometa", price: 85, clp: 2490, minLevel: 1, available: true },
  { id: "smash:prism", kind: "smash", name: "Prisma", price: 85, clp: 2490, minLevel: 1, available: true },
  { id: "smash:paint", kind: "smash", name: "Pintura", price: 85, clp: 2490, minLevel: 1, available: true },
  // (18-11-2026) DRAGÓN: primer ESPECIAL LEGENDARIO (precio de toda legendaria: LEGENDARY_PRICE)
  { id: "smash:dragon", kind: "smash", name: "Drag\xF3n", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "smash:kraken", kind: "smash", name: "Kraken", price: 130, clp: 2990, minLevel: 1, available: true },
  // efectos de CARGA (el aro bajo el jugador al cargar un golpe). Nxo trae el de fuego y Mai el de tulipán; el clásico es de todos
  { id: "charge:fire", kind: "charge", name: "Fuego", price: 35, clp: 1290, minLevel: 1, available: true },
  { id: "charge:energy", kind: "charge", name: "Energ\xEDa", price: 35, clp: 1290, minLevel: 1, available: true },
  { id: "charge:hielo", kind: "charge", name: "Hielo", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "charge:light", kind: "charge", name: "Rayo", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "charge:wild", kind: "charge", name: "Viento", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "charge:tulip", kind: "charge", name: "Tulip\xE1n", price: 45, clp: 1390, minLevel: 1, available: true },
  { id: "charge:shadow", kind: "charge", name: "Sombra", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "charge:luz", kind: "charge", name: "Luz", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "charge:glitch", kind: "charge", name: "Glitch", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "charge:time", kind: "charge", name: "Tiempo", price: 130, clp: 2990, minLevel: 1, available: true },
  // poderes del DEFENSIVO (el DASH es de todos)
  { id: "defensive:blink", kind: "defensive", name: "Destello", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "defensive:shadow", kind: "defensive", name: "Sombra", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "defensive:jump", kind: "defensive", name: "Supersalto", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "defensive:flip", kind: "defensive", name: "Voltereta", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "defensive:skate", kind: "defensive", name: "Patinaje", price: 50, clp: 1490, minLevel: 1, available: true },
  // (18-11-2026) RELÁMPAGO: primer DEFENSIVO ÉPICO (solo dinero real; el price en dinero queda de referencia)
  { id: "defensive:lightning", kind: "defensive", name: "Rel\xE1mpago", price: 85, clp: 2490, minLevel: 1, available: true },
  // (18-11-2026) TIEMPO LENTO: primer DEFENSIVO LEGENDARIO (precio de toda legendaria: LEGENDARY_PRICE)
  { id: "defensive:slowmo", kind: "defensive", name: "Tiempo Lento", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "defensive:flash", kind: "defensive", name: "Flash", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "defensive:wings", kind: "defensive", name: "Alas de Fuego", price: 130, clp: 2990, minLevel: 1, available: true },
  // (03-12-2026) LEGENDARIO
  // ESTILOS DE ZONA (16-11-2026, domain/zoneSkins.ts; la ELÉCTRICA es de todos): FUEGO épica y SOMBRA legendaria = solo dinero real
  { id: "zone:fire", kind: "zone", name: "Fuego", price: 80, clp: 1990, minLevel: 1, available: true },
  { id: "zone:shadow", kind: "zone", name: "Sombra", price: 100, clp: 2490, minLevel: 1, available: true },
  // (03-12-2026, usuario) HIELO y TÓXICO épicas (como FUEGO), LUZ legendaria (como SOMBRA)
  { id: "zone:ice", kind: "zone", name: "Hielo", price: 80, clp: 1990, minLevel: 1, available: true },
  { id: "zone:toxic", kind: "zone", name: "T\xF3xico", price: 80, clp: 1990, minLevel: 1, available: true },
  { id: "zone:divine", kind: "zone", name: "Luz", price: 100, clp: 2490, minLevel: 1, available: true }
];
var LEGENDARY_PRICE = { clp: 59990, price: 3500 };
var EPIC_PRICE = 600;
var POWER_PRICE = {
  inferno: { especial: 80, epica: EPIC_PRICE, legendaria: LEGENDARY_PRICE.price },
  smash: { especial: 70, epica: EPIC_PRICE - 10, legendaria: 3e3 },
  defensive: { especial: 70, epica: EPIC_PRICE - 10, legendaria: 3e3 }
};
var SHOP_ITEMS = BASE_ITEMS.map(withRarity).map((it) => {
  const { realMoneyOnly: _r, ...free } = it;
  const legend = it.rarity === "legendaria" ? { ...free, ...LEGENDARY_PRICE } : it.rarity === "epica" ? { ...free, price: EPIC_PRICE } : free;
  const fixed = it.kind === "inferno" || it.kind === "smash" || it.kind === "defensive" ? POWER_PRICE[it.kind][it.rarity ?? "especial"] : void 0;
  return fixed === void 0 ? legend : { ...legend, price: fixed };
});
function withRarity(it) {
  const base = { ...it, minLevel: 1 };
  if (it.kind === "inferno") {
    const power = it.id.slice("inferno:".length);
    const rarity = isInfernoPower(power) && isLegendaryInferno(power) ? "legendaria" : power === "ultra" || power === "barrage" ? "epica" : "especial";
    return { ...base, rarity };
  }
  if (it.kind === "zone") return { ...base, rarity: it.id === "zone:shadow" || it.id === "zone:divine" ? "legendaria" : "epica" };
  if (it.id === "defensive:slowmo" || it.id === "defensive:flash" || it.id === "defensive:wings") return { ...base, rarity: "legendaria", realMoneyOnly: true };
  if (it.id === "defensive:lightning") return { ...base, rarity: "epica" };
  if (it.id === "smash:comet" || it.id === "smash:prism" || it.id === "smash:paint") return { ...base, rarity: "epica" };
  if (it.id === "smash:dragon" || it.id === "smash:kraken") return { ...base, rarity: "legendaria", realMoneyOnly: true };
  if (it.kind === "smash" || it.kind === "defensive") return { ...base, rarity: "especial" };
  if (it.kind === "charge") {
    if (it.id === "charge:time") return { ...base, rarity: "legendaria" };
    if (it.id === "charge:glitch") return { ...base, rarity: "epica" };
    const rarity = it.id === "charge:fire" || it.id === "charge:energy" || it.id === "charge:hielo" || it.id === "charge:light" || it.id === "charge:wild" ? "especial" : "epica";
    return { ...base, rarity };
  }
  if (it.kind === "style") {
    const STYLE_RARITY = { "style:ember": "especial", "style:frost": "especial", "style:neon": "especial", "style:smoke": "especial", "style:tulip": "epica", "style:hearts": "epica", "style:stars": "legendaria", "style:rainbow": "legendaria", "style:blue": "especial", "style:red": "especial", "style:green": "especial", "style:gold": "especial", "style:pink": "especial" };
    const rarity = STYLE_RARITY[it.id];
    if (rarity) return { ...base, rarity };
  }
  return base;
}

// ../../frontend/src/logic/InfernoDrive.ts
var INFERNO = {
  /** puntos ganados para cargar el ULTI (nombre en PERSONALIZACIÓN: "se activa tras 3 golpes ganadores") */
  pointsToCharge: 3,
  /** alcance efectivo sobre el del golpe normal (HIT_RANGE) */
  reachMult: 1.25,
  /** la posición de contacto deja la pelota a esta fracción del alcance normal (golpe cómodo) */
  contactAt: 0.35,
  /** velocidad de salida sobre la del SMASH especial (se aplica una vez) */
  speedMult: 1.15,
  /** desplazamiento fantasma */
  dash: { fromMs: 1e3, toMs: 1650, ghosts: 4, ghostAlpha: [0.28, 0.42, 0.56, 0.72], tint: 16738858, ghostFadeMs: 520 },
  /** vibración de cámara al impactar (nivel 0..1 multiplicable por el jugador: localStorage 'nxo.shake') */
  shake: { ms: 250, intensity: 0.014, level: 1 },
  hapticMs: 70
};
var INFERNO_CINE = {
  durationMs: 2e3,
  hitAtMs: 1650,
  activateMs: 250,
  focusMs: 600,
  peakMs: 1e3,
  raysUntilMs: 1e3,
  releaseFromMs: 1650,
  flashAtMs: 1650,
  flashMs: 220,
  darken: 0.45,
  rays: 26,
  particles: 44,
  glow: 1.3,
  pulseEveryMs: 120,
  // líneas y partículas en naranja, rojo y dorado
  colors: { core: 16765562, gold: 16761402, hot: 16727322, cyan: 16742938 },
  // aura ceñida al ejecutor (escala sobre su silueta): naranja y roja
  aura: [
    [1.3, 16720384, 0.22],
    [1.08, 16734720, 0.24],
    [0.86, 16752672, 0.22]
  ]
};

// ../../frontend/src/fx/smashElementFx.ts
var R = phaser_stub_default.Math.FloatBetween;
var PRISM_BALL = { key: "prisma", file: "assets/prisma.webp", cell: 256, frames: 4, fps: 10, anim: "prisma-fly", size: 54, lead: 0 };
var PAINT_BALL = { key: "pintura", file: "assets/pintura.webp", cell: 256, frames: 4, fps: 12, anim: "pintura-fly", size: 81, lead: 0, rotationOffset: -Math.PI / 5 };
var KRAKEN_IMPACT = { key: "kraken-impact", file: "assets/kraken-impact.webp", w: 384, h: 256, anchorY: 185 / 256, scale: 0.52 };
var KRAKEN_PLAYER_HIT = { key: "kraken-player-hit", file: "assets/kraken-player-hit.webp", w: 384, h: 288, anchorY: 0.5, scale: 0.7 };
var DRAGON_IMPACT = { key: "dragon-impact", file: "assets/dragon-impact.webp", w: 384, h: 256, anchorY: 185 / 256, scale: 0.58 };
var DRAGON_PLAYER_HIT = { key: "dragon-player-hit", file: "assets/dragon-player-hit.webp", w: 384, h: 288, anchorY: 0.5, scale: 0.7 };
var KRAKEN_STRIKE = {
  ...KRAKEN_PLAYER_HIT,
  scale: 0.32,
  animation: { key: "kraken-strike", frames: [0, 1, 3, 5], fps: 20 }
};
var DRAGON_STRIKE = {
  ...DRAGON_PLAYER_HIT,
  scale: 0.32,
  animation: { key: "dragon-strike", frames: [0, 1, 4, 5], fps: 20 }
};
var PRISM_IMPACT = { key: PRISM_BALL.key, file: PRISM_BALL.file, w: PRISM_BALL.cell, h: PRISM_BALL.cell, anchorY: 0.5, scale: 0.65 };
var PAINT_IMPACT = { key: PAINT_BALL.key, file: PAINT_BALL.file, w: PAINT_BALL.cell, h: PAINT_BALL.cell, anchorY: 0.5, scale: 0.7 };
var STRIKE_ART = {
  kraken: KRAKEN_STRIKE,
  dragon: DRAGON_STRIKE,
  paint: { ...PAINT_IMPACT, scale: 0.36, animation: { key: "pintura-strike", frames: [8, 9, 10, 11], fps: 20 } },
  prism: { ...PRISM_IMPACT, scale: 0.36, animation: { key: "prisma-strike", frames: [8, 9, 10, 11], fps: 20 } }
};
var COMET_STRIKE_STAR_POINTS = Array.from({ length: 10 }, (_, i) => {
  const angle = i * Math.PI / 5 - Math.PI / 2;
  const radius = i % 2 ? 0.42 : 1;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
});
var BOUNCE_ART = {
  dragon: DRAGON_IMPACT,
  kraken: KRAKEN_IMPACT,
  prism: { ...PRISM_IMPACT, animation: { key: "prisma-bounce", frames: [4, 5, 6, 7], fps: 11 } },
  paint: { ...PAINT_IMPACT, animation: { key: "pintura-bounce", frames: [4, 5, 6, 7], fps: 11 } }
};
var PLAYER_HIT_ART = {
  dragon: DRAGON_PLAYER_HIT,
  kraken: KRAKEN_PLAYER_HIT,
  prism: { ...PRISM_IMPACT, scale: 1.05, animation: { key: "prisma-player-hit", frames: [8, 9, 10, 11], fps: 13 } },
  paint: { ...PAINT_IMPACT, scale: 1.05, animation: { key: "pintura-player-hit", frames: [8, 9, 10, 11], fps: 13 } }
};

// ../../frontend/src/fx/barrageFx.ts
var GHOST_N = 24;
var GHOSTS = Array.from({ length: GHOST_N }, (_, i) => {
  const u = (i + 1) / GHOST_N;
  const ang = i * 2.39996;
  const rad = 9 + 27 * Math.sqrt(u);
  return { oy: Math.cos(ang) * rad, oz: Math.sin(ang) * rad * 0.8, lag: 0.02 + 0.14 * u, size: 0.9 - 0.3 * u, alpha: 0.85 - 0.5 * u, spin: 10 + i % 4 * 3, ph: i * 1.7 };
});

// ../../frontend/src/logic/EnergyRally.ts
var ENERGY_CINE = {
  durationMs: 6e3,
  hitAtMs: 6e3,
  activateMs: 500,
  focusMs: 2600,
  peakMs: 4800,
  // sin las líneas ni los puntos de la carga normal: la carga LEGENDARIA la dibuja fx/energyBallCine.ts
  raysUntilMs: 0,
  releaseFromMs: 6e3,
  flashAtMs: 5650,
  flashMs: 350,
  darken: 0.72,
  // más negro que la ULTI normal (0,45)
  rays: 0,
  particles: 0,
  glow: 1.8,
  // aura más fuerte
  pulseEveryMs: 100,
  colors: { core: 16777215, gold: 13170943, hot: 2067711, cyan: 6285567 },
  aura: [
    [1.6, 2067711, 0.26],
    [1.25, 6285567, 0.3],
    [0.95, 15269375, 0.3]
  ],
  flashTint: 15793663
};
var ENERGY_MATCH_K = 1800 / ENERGY_CINE.hitAtMs;
var ENERGY_MATCH_CINE = {
  ...ENERGY_CINE,
  durationMs: ENERGY_CINE.durationMs * ENERGY_MATCH_K,
  hitAtMs: ENERGY_CINE.hitAtMs * ENERGY_MATCH_K,
  activateMs: ENERGY_CINE.activateMs * ENERGY_MATCH_K,
  focusMs: ENERGY_CINE.focusMs * ENERGY_MATCH_K,
  peakMs: ENERGY_CINE.peakMs * ENERGY_MATCH_K,
  releaseFromMs: ENERGY_CINE.releaseFromMs * ENERGY_MATCH_K,
  flashAtMs: ENERGY_CINE.flashAtMs * ENERGY_MATCH_K,
  flashMs: ENERGY_CINE.flashMs * ENERGY_MATCH_K
};
var HURRICANE_MATCH_CINE = {
  ...ENERGY_MATCH_CINE,
  ultiCharge: true,
  colors: { core: 16777215, gold: 16765503, hot: 14722048, cyan: 10286536 },
  aura: [
    [1.6, 14722048, 0.24],
    [1.25, 16765503, 0.28],
    [0.95, 16774856, 0.3]
  ],
  flashTint: 16774856
};
var HURRICANE = {
  /** vuelo del golpe de viento hasta el rival */
  shotMs: 650,
  /** el rival sale despedido hasta el fondo en este tiempo */
  knockMs: 420,
  /** hasta dónde sale despedido (canónico: x del fondo del rival) */
  backX: COURT.right + 125,
  /** altura (z) a la que queda el globito y donde se pega el smash; y cuánto sube el tornado al jugador */
  // (18-11-2026, usuario) salto más alto (120 → 240) y el smash más arriba (240 → 330), como en la demostración
  apexZ: 330,
  liftZ: 240,
  /** el que la lanza baja tras el smash a partir de aquí (ms después de su contacto) */
  downAfterMs: 260,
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
  firstHit: { k: 2.6, shakeMs: 340, shake: 0.024, blast: 2.2, sound: "inferno-hit", volume: 0.5, ball: 1.35, impactK: 1.8, impactShakeMs: 320, impactShake: 0.03 },
  /**
   * (21-11-2026, usuario) tras el SMASH final el que la lanza se queda en el aire con la pose del golpe (frame 7 del clip smash-power = indice 6: raqueta a
   * la izquierda) hasta que cae al suelo; entonces sigue con sus sprites de siempre.
   */
  finishFrame: 6
};
var LAT_C2 = (COURT.top + COURT.bottom) / 2;
var HALF_W = (COURT.bottom - COURT.top) / 2;

// ../../frontend/src/fx/hurricaneFx.ts
var R2 = phaser_stub_default.Math.FloatBetween;
var RING_THICK = "fx-hur-ring";
var RING_THIN = "fx-hur-ring-thin";
var RING_LINE = { [RING_THICK]: 15, [RING_THIN]: 5 };

// ../../frontend/src/fx/InfernoFx.ts
var TULIPBALL_ART = {
  key: "inferno-ball-tulip",
  file: "assets/inferno-ball-tulip.webp",
  cell: 384,
  cellH: 174,
  frames: 10,
  fps: 12,
  anim: "inferno-ball-tulip-spin",
  fill: 0.45,
  seq: [3, 4, 5, 6, 5, 4],
  rot: Math.PI / 2,
  origin: [0.852, 0.557],
  trail: { key: "inferno-ball-tulip-trail", file: "assets/inferno-ball-tulip-trail.webp" },
  ghosts: false
};
var INFERNO_LOOK_BASE = {
  // (24-11-2026, usuario) ULTI DEFAULT (rareza Default, la inicial de todos): dorada y blanca, más tenue que las de la Tienda
  default: {
    ghostTint: 16770186,
    ghostRamp: [8016384, 16773560],
    cine: {
      colors: { core: 16777215, gold: 16767083, hot: 16756768, cyan: 16773560 },
      aura: [
        [1.25, 16756768, 0.18],
        [1.04, 16767083, 0.2],
        [0.86, 16776170, 0.2]
      ],
      flashTint: 16776170
    },
    hit: { ring: 16763210, star: 16777215, flash: [255, 240, 190] }
  },
  fire: {
    ghostTint: INFERNO.dash.tint,
    cine: { colors: INFERNO_CINE.colors, aura: INFERNO_CINE.aura },
    hit: { ring: 16747038, star: 16765503, flash: [255, 200, 120] }
  },
  ice: {
    ghostTint: 8377599,
    ghostRamp: [669864, 10939647],
    cine: {
      colors: { core: 15137791, gold: 10478335, hot: 3116287, cyan: 4892927 },
      aura: [
        [1.3, 2059263, 0.22],
        [1.08, 3841023, 0.24],
        [0.86, 10479359, 0.22]
      ],
      flashTint: 15400191
    },
    hit: { ring: 9428223, star: 15400191, flash: [170, 225, 255] }
  },
  wind: {
    ghostTint: 7332e3,
    ghostRamp: [686660, 11861970],
    cine: {
      colors: { core: 15400928, gold: 10285232, hot: 3129194, cyan: 6280842 },
      aura: [
        [1.3, 2072410, 0.22],
        [1.08, 4183690, 0.24],
        [0.86, 12124108, 0.22]
      ],
      flashTint: 15794160
    },
    hit: { ring: 6280842, star: 13696992, flash: [180, 255, 200] }
  },
  lightning: {
    ghostTint: 16769899,
    ghostRamp: [10122240, 16774554],
    cine: {
      colors: { core: 16776160, gold: 16773995, hot: 3107839, cyan: 5941503 },
      aura: [
        [1.3, 3107839, 0.22],
        [1.08, 5941503, 0.24],
        [0.86, 16773995, 0.22]
      ],
      flashTint: 16776160
    },
    hit: { ring: 16773995, star: 16776160, flash: [255, 245, 170] }
  },
  tulip: {
    ghostTint: 16752591,
    ghostRamp: [9051989, 16765158],
    cine: {
      colors: { core: 16773367, gold: 16757718, hot: 14697855, cyan: 16748484 },
      aura: [
        [1.3, 14697855, 0.22],
        [1.08, 16748484, 0.24],
        [0.86, 16765158, 0.22]
      ],
      flashTint: 16773367
    },
    hit: { ring: 16748484, star: 16773367, flash: [255, 190, 220] }
  },
  // (17-11-2026) SOMBRA: oscuridad con brillo morado (sombras del desplazamiento de negro-morado a lila)
  shadow: {
    ghostTint: 10178047,
    ghostRamp: [1310766, 13081599],
    cine: {
      colors: { core: 15786751, gold: 13081599, hot: 5906360, cyan: 10178047 },
      aura: [
        [1.3, 2755166, 0.26],
        [1.08, 6959056, 0.24],
        [0.86, 11697663, 0.22]
      ],
      flashTint: 14862591
    },
    hit: { ring: 10178047, star: 14862591, flash: [150, 80, 255] }
  },
  // (17-11-2026) LUZ: luz sagrada blanca y dorada pálida (menos naranja que el fuego)
  light: {
    ghostTint: 16771488,
    ghostRamp: [11569694, 16775388],
    cine: {
      colors: { core: 16777215, gold: 16770186, hot: 16763210, cyan: 16773560 },
      aura: [
        [1.3, 16763210, 0.2],
        [1.08, 16770186, 0.24],
        [0.86, 16775388, 0.24]
      ],
      flashTint: 16776170
    },
    hit: { ring: 16767083, star: 16777215, flash: [255, 240, 190] }
  },
  // (17-11-2026) ULTRA EFECTO: aire blanco y menta (el del DROP SHOT 0)
  ultra: {
    ghostTint: 13172712,
    ghostRamp: [2058840, 16056314],
    cine: {
      colors: { core: 16777215, gold: 14745584, hot: 6283448, cyan: 10286552 },
      aura: [
        [1.3, 6283448, 0.2],
        [1.08, 10286552, 0.24],
        [0.86, 14745584, 0.26]
      ],
      flashTint: 16056314
    },
    hit: { ring: 14745584, star: 16777215, flash: [220, 255, 240] }
  },
  // (17-11-2026) RÁFAGA: amarillo lima de pelota de tenis y destellos dorados
  barrage: {
    ghostTint: 15400842,
    ghostRamp: [6978064, 16318416],
    cine: {
      colors: { core: 16777215, gold: 15400842, hot: 14221114, cyan: 16056256 },
      aura: [
        [1.3, 12116e3, 0.2],
        [1.08, 14221114, 0.24],
        [0.86, 16056256, 0.26]
      ],
      flashTint: 16318424
    },
    hit: { ring: 14221114, star: 16777215, flash: [240, 255, 170] }
  },
  // (17-11-2026) BOLA DE ENERGÍA (LEGENDARIA): energía blanca y celeste
  energy: {
    ghostTint: 10481663,
    ghostRamp: [670346, 15269375],
    cine: {
      colors: { core: 16777215, gold: 13170943, hot: 2067711, cyan: 6285567 },
      aura: [
        [1.45, 2067711, 0.26],
        [1.18, 6285567, 0.3],
        [0.92, 15269375, 0.3]
      ],
      flashTint: 15793663
    },
    hit: { ring: 6285567, star: 16777215, flash: [200, 245, 255] }
  },
  // (17-11-2026) HURACÁN (LEGENDARIA): viento blanco y menta con la esfera amarilla
  hurricane: {
    ghostTint: 16773536,
    ghostRamp: [6965760, 16774856],
    cine: {
      colors: { core: 16777215, gold: 16765503, hot: 14722048, cyan: 10286536 },
      aura: [
        [1.45, 14722048, 0.24],
        [1.18, 16765503, 0.28],
        [0.92, 15269872, 0.3]
      ],
      flashTint: 16774856
    },
    hit: { ring: 16765503, star: 16777215, flash: [255, 240, 170] }
  }
};
var INFERNO_LOOK = { ...INFERNO_LOOK_BASE, helicopter: INFERNO_LOOK_BASE.lightning };
var CINES = {
  fire: INFERNO_CINE,
  // (24-11-2026) ULTI DEFAULT: los mismos tiempos (el partido y el otro teléfono esperan INFERNO_CINE.hitAtMs) pero más tenue: menos oscuro, sin partículas
  default: { ...INFERNO_CINE, ...INFERNO_LOOK.default.cine, darken: INFERNO_CINE.darken * 0.55, glow: INFERNO_CINE.glow * 0.75, particles: 0 }
};
var BALL_FX_BASE = {
  // (24-11-2026) ULTI DEFAULT: esfera dorada con núcleo blanco y estela dorada
  default: { halo: 16756768, core: 16777215, trail: [16773560, 16763210], bits: [16777215, 16770186], rise: 0, glow: [16776170, 16763210], sparks: [16777215, 16773560, 16763210] },
  fire: { halo: 16730640, core: 16773568, trail: [16757575, 16734746], bits: [16765498, 16738834], rise: 0.8, glow: [16773576, 16742938], sparks: [16773792, 16753434, 16727322] },
  ice: { halo: 3116287, core: 15137791, trail: [12579071, 4892927], bits: [15137791, 9428223], rise: -0.15, glow: [15400191, 3841023], sparks: [16777215, 12579071, 4892927] },
  // viento: hojas verdes que flotan un poco
  wind: { halo: 3135114, core: 15400928, trail: [13696992, 4183690], bits: [10285162, 6279535], rise: 0.35, glow: [15794160, 4183690], sparks: [16777215, 12124058, 6279535] },
  // rayo: chispas eléctricas amarillas y azules que saltan sin subir
  lightning: { halo: 3107839, core: 16776160, trail: [12574975, 3832831], bits: [16773995, 8374527], rise: 0, glow: [16776160, 3832831], sparks: [16777215, 16773995, 5941503] },
  // tulipán: pétalos rosados que caen despacio detrás de la estela
  tulip: { halo: 16736168, core: 16773367, trail: [16765158, 16748484], bits: [16752591, 16765158], rise: -0.1, glow: [16773367, 16748484], sparks: [16777215, 16757718, 16740270] },
  // (17-11-2026) sombra: brillo morado y jirones oscuros que suben un poco como humo
  shadow: { halo: 8007638, core: 14862591, trail: [11697663, 4856478], bits: [10178047, 2755166], rise: 0.3, glow: [14862591, 10178047], sparks: [16777215, 13740287, 8007638] },
  // (17-11-2026) luz: chispas doradas y blancas que suben despacio
  light: { halo: 16763210, core: 16777215, trail: [16773560, 16767083], bits: [16777215, 16770186], rise: 0.25, glow: [16776170, 16767083], sparks: [16777215, 16773560, 16767083] },
  // (17-11-2026) ULTRA EFECTO: aire blanco y menta
  ultra: { halo: 10286552, core: 16777215, trail: [16777215, 13172696], bits: [16777215, 13172696], rise: 0, glow: [16777215, 10286552], sparks: [16777215, 14745584, 10286552] },
  // (17-11-2026) RÁFAGA: amarillo lima y dorado
  barrage: { halo: 14221114, core: 16777215, trail: [16056256, 14221114], bits: [16777215, 15400842], rise: 0, glow: [16515040, 14221114], sparks: [16777215, 15400842, 14221114] },
  // (17-11-2026) BOLA DE ENERGÍA: blanco y celeste
  energy: { halo: 6285567, core: 16777215, trail: [13170943, 6285567], bits: [16777215, 13170943], rise: 0, glow: [15793663, 6285567], sparks: [16777215, 13170943, 6285567] },
  hurricane: { halo: 16765503, core: 16777215, trail: [16774832, 16765503], bits: [16777215, 15269872], rise: 0, glow: [16774856, 16765503], sparks: [16777215, 16773536, 10286536] }
};
var BALL_FX = { ...BALL_FX_BASE, helicopter: BALL_FX_BASE.lightning };

// ../../frontend/src/objects/Ball.ts
var DROP_ZERO = { backSpeed: 240, netClear: 22, maxVz: 520 };
function stepBall(s, dt, crossing) {
  if (crossing) crossing.clearance = void 0;
  const prevX = s.x;
  const prevY = s.y;
  const prevZ = s.z;
  const vy0 = s.vy;
  const vz0 = s.vz;
  const ay = s.ay ?? 0;
  const G = s.g ?? GRAVITY;
  s.x += s.vx * dt;
  s.y += vy0 * dt + 0.5 * ay * dt * dt;
  s.z += vz0 * dt - 0.5 * G * dt * dt;
  s.vz -= G * dt;
  if (ay) s.vy += ay * dt;
  const crossed = prevX <= NET_X && s.x > NET_X || prevX >= NET_X && s.x < NET_X;
  if (crossed) {
    const t = (NET_X - prevX) / s.vx;
    const y = prevY + vy0 * t + 0.5 * ay * t * t;
    const z = prevZ + vz0 * t - 0.5 * G * t * t;
    const rolling = prevZ <= 0 && vz0 <= 0;
    if (y >= NET_Y_MIN && y <= NET_Y_MAX && (z >= 0 || rolling)) {
      const clearance = Math.max(0, z) - netTapeHeight(y) - NET_BALL_CLEARANCE;
      if (clearance < 0) {
        s.x = NET_X - Math.sign(s.vx) * 6;
        s.y = y;
        s.z = Math.max(0, z);
        s.vx *= -0.15;
        s.vy = (vy0 + ay * t) * 0.3;
        s.vz = vz0 - G * t;
        return "net";
      }
      if (crossing) {
        crossing.y = y;
        crossing.clearance = clearance;
      }
    }
  }
  if (s.z <= 0 && s.vz < 0) {
    if (prevZ > 0 || vz0 > 0) {
      const t = Math.min(dt, (vz0 + Math.sqrt(vz0 * vz0 + 2 * G * prevZ)) / G);
      s.x = prevX + s.vx * t;
      s.y = prevY + vy0 * t + 0.5 * ay * t * t;
      s.vz = vz0 - G * t;
      s.vy = vy0 + ay * t;
    }
    s.z = 0;
    if (s.back) {
      const dir = s.vx > 0 ? -1 : 1;
      const v = DROP_ZERO.backSpeed * s.back;
      const t = Math.max(0.06, Math.abs(s.x - NET_X) / v);
      s.vx = dir * v;
      s.vy *= 0.3;
      const netY = s.y + s.vy * t;
      s.vz = Math.min(DROP_ZERO.maxVz, (netTapeHeight(netY) + NET_BALL_CLEARANCE + DROP_ZERO.netClear + 0.5 * GRAVITY * t * t) / t);
      s.g = void 0;
      s.ay = void 0;
      s.back = void 0;
      s.backBounced = true;
      return "bounce";
    }
    const nat = s.damp !== void 0 && s.damp > 1;
    s.vz = -s.vz * (nat ? s.damp - 1 : (s.damp ?? BOUNCE_DAMP) * (s.g ? GRAVITY / s.g : 1));
    if (nat) s.damp = void 0;
    s.g = void 0;
    if (s.ay) {
      s.vy += s.ay * SERVE.spinKick;
      s.ay = void 0;
    }
    const f = s.fric ?? 0.88;
    s.vx *= f;
    s.vy *= f;
    if (s.vz < 40) s.vz = 0;
    return "bounce";
  }
  return null;
}
function aimDipShot(from, tx, ty, T, netMargin = 6) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  aimShot(from, tx, ty, Math.hypot(dx, dy) / T, netMargin, 1);
  const tn = (NET_X - from.x) / (dx / T);
  if (!(tn > 0 && tn < T)) return;
  const netY = Math.max(NET_Y_MIN, Math.min(NET_Y_MAX, from.y + dy * (tn / T)));
  const need = netTapeHeight(netY) + NET_BALL_CLEARANCE + netMargin;
  const g = Math.max(GRAVITY, 2 * (need - from.z * (1 - tn / T)) / (tn * (T - tn)));
  from.vz = (0.5 * g * T * T - from.z) / T;
  if (g > GRAVITY) from.g = g;
}
function aimShot(from, tx, ty, speed, netMargin = 18, maxStretch = Infinity) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const dist = Math.hypot(dx, dy);
  let T = Math.max(0.35, dist / speed);
  const tMax = T * maxStretch;
  for (let i = 0; i < 25 && T * 1.08 <= tMax; i++) {
    const vx = dx / T;
    const vz = (0.5 * GRAVITY * T * T - from.z) / T;
    const tn = (NET_X - from.x) / vx;
    const zn = from.z + vz * tn - 0.5 * GRAVITY * tn * tn;
    const netY = from.y + dy * (tn / T);
    if (tn <= 0 || tn >= T || netY < NET_Y_MIN || netY > NET_Y_MAX || zn > netTapeHeight(netY) + NET_BALL_CLEARANCE + netMargin) break;
    T *= 1.08;
  }
  from.damp = void 0;
  from.fric = void 0;
  from.ay = void 0;
  from.g = void 0;
  from.back = void 0;
  from.backBounced = void 0;
  from.vx = dx / T;
  from.vy = dy / T;
  from.vz = (0.5 * GRAVITY * T * T - from.z) / T;
}
export {
  ALLEY,
  BOT_DIFFICULTY,
  BOT_SERVE,
  BOUNCE_DAMP,
  CHARACTER_SKINS,
  COINS_LOSS,
  COINS_SURRENDER,
  COINS_WIN,
  COURT,
  DASH_COOLDOWN,
  DEFENSIVE_AIR_MAX_Z,
  DEFENSIVE_CONTACT_Z,
  GAMES_TO_WIN,
  GOLDEN_POINT,
  GRAVITY,
  HIT_MAX_Z,
  HIT_RANGE,
  KNOCKBACK_DIST,
  LUNGE_ARM,
  LUNGE_CONTACT_S,
  LUNGE_MAX_Z,
  LUNGE_RANGE,
  LUNGE_RECOVER,
  MAX_LEVEL,
  NET_BALL_CLEARANCE,
  NET_HEIGHT,
  NET_OVERHANG,
  NET_SAG,
  NET_X,
  NET_Y_MAX,
  NET_Y_MIN,
  PLAYER_SPEED,
  RALLY_LIMIT,
  SERVE,
  SERVE_KMH,
  SERVE_SPEED,
  SHOT_SPEED,
  SIDE_MARGIN,
  SMASH_COOLDOWN,
  SMASH_REACH,
  SMASH_SPEED_MULT,
  XP_LOSS,
  XP_SURRENDER,
  XP_WIN,
  aimDipShot,
  aimShot,
  netTapeHeight,
  stepBall,
  xpToNext
};
