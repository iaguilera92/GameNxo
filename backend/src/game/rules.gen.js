// GENERADO por frontend/tools/build-server-rules.mjs (cambio 830): NO editar. Reglas del juego para el servidor.
// huella: a52ff8b2969df459
// archivos: ../backend/src/friends/playerName.ts src/characters/catalog.ts src/config.ts src/domain/account.ts src/domain/battlePass.ts src/domain/battlePassConfig.ts src/domain/battlePassState.ts src/domain/charColors.ts src/domain/characterPassives.ts src/domain/chargeFx.ts src/domain/chest.ts src/domain/coins2v2.ts src/domain/dailyLogin.ts src/domain/dailyWheel.ts src/domain/defensiveEvolution.ts src/domain/defensivePowers.ts src/domain/earnings.ts src/domain/emotes.ts src/domain/friends.ts src/domain/infernoPowers.ts src/domain/league2v2.ts src/domain/league2v2State.ts src/domain/matchMissions.ts src/domain/matchRewards.ts src/domain/matchStats.ts src/domain/migrate.ts src/domain/operations.ts src/domain/pets.ts src/domain/player.ts src/domain/profileFrames.ts src/domain/profileWire.ts src/domain/ranked.ts src/domain/rankedBots.ts src/domain/rankedConfig.ts src/domain/rankedState.ts src/domain/riskMode.ts src/domain/serverBundle.ts src/domain/serverOps.ts src/domain/shopCatalog.ts src/domain/shopGift.ts src/domain/shopRotation.ts src/domain/smashPowers.ts src/domain/timeSource.ts src/domain/tutorial.ts src/domain/tutorialMatch.ts src/domain/tutorialMissions.ts src/domain/unlocks.ts src/domain/wheelConfig.ts src/domain/wheelState.ts src/domain/zoneProgress.ts
// src/config.ts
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
var SERVE_SPEED = 580;
var HIT_RANGE = 78;
var HIT_MAX_Z = 135;
var LUNGE_RANGE = HIT_RANGE * 1.9;
var LUNGE_MAX_Z = HIT_MAX_Z * 1.15;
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

// ../backend/src/friends/playerName.ts
var COUNTRY_CODES = new Set(`
AC AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA
BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW
BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CP CQ CR CU
CV CW CX CY CZ DE DG DJ DK DM DO DZ EA EC EE EG EH ER
ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM
GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU IC ID IE
IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN
KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC
MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW
MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE
PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW
SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV
SX SY SZ TA TC TD TF TG TH TJ TK TL TM TN TO TR TT TV
TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK
YE YT ZA ZM ZW
`.trim().split(/\s+/));
var USERNAME = { min: 3, max: 12, maxInput: 15 };
function validUsername(raw) {
  const name = raw.trim().replace(/\s+/g, " ");
  const flag2 = /[\u{1F1E6}-\u{1F1FF}]{2}/u.exec(name);
  const text = flag2 ? name.slice(0, flag2.index) + name.slice(flag2.index + flag2[0].length) : name;
  const length = text.length + Number(!!flag2);
  if (length < USERNAME.min || length > USERNAME.max || !/^[A-Za-z0-9ÁÉÍÓÚÜÑáéíóúüñ _-]+$/.test(text)) return null;
  if (flag2) {
    const code = String.fromCharCode(...Array.from(flag2[0], (letter) => letter.codePointAt(0) - 127462 + 65));
    if (!COUNTRY_CODES.has(code)) return null;
  }
  return name;
}

// src/domain/wheelState.ts
function newWheelState(cycle = "") {
  return { cycle, wins: 0, matchIds: [], spins: [], bonusSpins: [] };
}
function cloneSpin(s) {
  return { ...s, reward: s.reward ? { ...s.reward } : null, ...s.base ? { base: { ...s.base } } : {} };
}
function cloneWheel(w) {
  return {
    ...w,
    matchIds: [...w.matchIds],
    spins: w.spins.map(cloneSpin),
    bonusSpins: w.bonusSpins.map(cloneSpin)
  };
}

// src/domain/battlePassState.ts
function newBattlePass(season = "") {
  return { season, xp: 0, premium: false, free: [], prem: [], bonusClaimed: false, welcomeFreeClaimed: false, welcomePremClaimed: false };
}
function cloneBattlePass(b) {
  return { ...b, free: [...b.free], prem: [...b.prem] };
}

// src/domain/rankedState.ts
var newStats = () => ({ wins: 0, losses: 0, streak: 0, bestStreak: 0 });
function newRankedState() {
  return {
    unlocked: false,
    league: "bronze",
    week: "",
    month: "",
    weekMatches: 0,
    weekNet: 0,
    weekWins: 0,
    weekLosses: 0,
    weekReachedAt: 0,
    season: newStats(),
    total: newStats(),
    pending: null,
    history: [],
    settled: [],
    rewards: [],
    seenLeague: "bronze",
    bestLeague: "bronze",
    demotion: null
  };
}
function cloneRanked(r) {
  return {
    ...r,
    season: { ...r.season },
    total: { ...r.total },
    pending: r.pending ? { ...r.pending } : null,
    history: r.history.map((entry) => ({ ...entry })),
    settled: [...r.settled],
    rewards: r.rewards.map((w) => ({ ...w })),
    demotion: r.demotion ? { ...r.demotion } : null
  };
}

// src/domain/rankedConfig.ts
var RANKED = {
  /** nivel con el que se desbloquea: 1 = todos compiten en Bronce desde el principio (no se deja fuera a nadie) */
  // (24-11-2026, usuario) las LIGAS se abren en el nivel 20 (al terminar el tutorial); antes 1. Se explican en el 17, sin premios
  unlockLevel: 20,
  /** premio de una victoria = entrada × prizeMult */
  prizeMult: 2,
  /** apuestas disponibles (multiplicador individual de entrada y premio) */
  bets: [1, 2],
  /** VICTORIAS Ranked en la semana para cobrar la recompensa semanal (v2: antes eran 3 partidas completadas) */
  minWinsForReward: 3,
  /**
   * Rival que se va (rendición / abandono del rival online, D9): quien gana cobra entrada + entrada × este factor si ya había
   * ganado al menos un juego (apuesta 500 → recibe 750); si no, se le devuelve la entrada (propuesta pendiente de confirmar).
   */
  forfeitBonus: 0.5,
  /** descenso mensual EN PAUSA (D6): nadie baja hasta definir el criterio. Las monedas NUNCA se recortan. */
  monthlyDemotion: false,
  /** participantes visibles por liga (jugadores reales + rivales simulados) */
  tableSize: 100,
  leagues: {
    // semanal de Bronce = 12 entradas (más que una semana de premio diario); Plata paga más que Bronce (docs/ECONOMIA.md)
    // metas v2 (16-11-2026, D1): 30 victorias netas x1 (15 con x2) en todas las ligas = 30 × entrada
    bronze: { entry: 500, target: 15e3, weekly: { coins: 6e3, cash: 0 }, demoteTo: "bronze" },
    silver: { entry: 1e3, target: 3e4, weekly: { coins: 8e3, cash: 10 }, demoteTo: "bronze" },
    gold: { entry: 2e3, target: 6e4, weekly: { coins: 9e3, cash: 20 }, demoteTo: "silver" },
    platinum: { entry: 4e3, target: 12e4, weekly: { coins: 12e3, cash: 30 }, demoteTo: "gold" },
    diamond: { entry: 8e3, target: 24e4, weekly: { coins: 15e3, cash: 50 }, demoteTo: "platinum" },
    challenger: { entry: 16e3, target: null, weekly: { coins: 2e4, cash: 75 }, demoteTo: "diamond" }
  },
  /**
   * Premios extra por posición final de la semana: SE SUMAN a la recompensa de la liga (D10). El primer tramo que incluya la
   * posición. Tramos v2: 1 · 2–3 · 4–10 · 11–50 · resto (solo la base). CANTIDADES PROVISIONALES: pendientes de definir.
   */
  positionPrizes: [
    { upTo: 1, label: "TOP 1", coins: 5e3, cash: 50 },
    { upTo: 3, label: "TOP 2-3", coins: 3500, cash: 35 },
    { upTo: 10, label: "TOP 4-10", coins: 2e3, cash: 20 },
    { upTo: 50, label: "TOP 11-50", coins: 500, cash: 5 }
  ],
  /**
   * Decidido (D7): la POSICIÓN DE PREMIO se calcula solo entre jugadores reales (los bots no quitan premios) y se muestra aparte.
   * Sin backend solo existe UN jugador real (sería siempre Top 1): mientras no haya servidor los bots SÍ ocupan posiciones.
   * Con backend poner false. Los bots NUNCA reciben premios.
   */
  botsCountForPositionPrizes: true,
  /** partidas Ranked recordadas (ids) para no liquidar dos veces la misma */
  maxMatchIds: 32
};
var LEAGUE_ORDER = ["bronze", "silver", "gold", "platinum", "diamond", "challenger"];
var league = (id2) => RANKED.leagues[id2];
var nextLeague = (id2) => LEAGUE_ORDER[LEAGUE_ORDER.indexOf(id2) + 1] ?? null;
function matchStakes(id2, bet) {
  const entry = league(id2).entry * bet;
  return { entry, prize: entry * RANKED.prizeMult };
}
function positionPrize(pos) {
  if (pos == null || pos < 1) return null;
  return RANKED.positionPrizes.find((p) => pos <= p.upTo) ?? null;
}
var WEEKLY_CHEST_CASH = { min: 3, max: 10 };
function weeklyChestCash(w, two) {
  if (!w.eligible) return 0;
  let h = 2166136261;
  for (const ch of `${two ? "2v2" : "1v1"}:${w.week}:${w.league}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return WEEKLY_CHEST_CASH.min + h % (WEEKLY_CHEST_CASH.max - WEEKLY_CHEST_CASH.min + 1);
}

// src/domain/league2v2State.ts
function newLeague2v2State(league2 = "bronze") {
  return {
    league: league2,
    bestLeague: league2,
    seenLeague: league2,
    week: "",
    weekMatches: 0,
    weekNet: 0,
    weekWins: 0,
    weekLosses: 0,
    weekReachedAt: 0,
    season: newStats(),
    total: newStats(),
    rewards: []
  };
}
function cloneLeague2v2(l) {
  return { ...l, season: { ...l.season }, total: { ...l.total }, rewards: l.rewards.map((w) => ({ ...w })) };
}
var LEAGUES = new Set(LEAGUE_ORDER);
var int0 = (v) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
var leagueOr = (v, def2) => typeof v === "string" && LEAGUES.has(v) ? v : def2;
var statsOf = (v) => {
  const o = v && typeof v === "object" ? v : {};
  return { wins: int0(o.wins), losses: int0(o.losses), streak: int0(o.streak), bestStreak: int0(o.bestStreak) };
};
function sanitizeLeague2v2(raw) {
  if (!raw || typeof raw !== "object") return void 0;
  const o = raw;
  const league2 = leagueOr(o.league, "bronze");
  const best = leagueOr(o.bestLeague, league2);
  const rewards = (Array.isArray(o.rewards) ? o.rewards : []).filter((w) => !!w && typeof w === "object" && typeof w.week === "string").slice(-8).map((w) => ({
    week: w.week,
    league: leagueOr(w.league, league2),
    matches: int0(w.matches),
    wins: int0(w.wins),
    net: int0(w.net),
    eligible: !!w.eligible,
    promotedTo: typeof w.promotedTo === "string" && LEAGUES.has(w.promotedTo) ? w.promotedTo : null,
    position: typeof w.position === "number" && w.position > 0 ? Math.floor(w.position) : null,
    coins: int0(w.coins),
    cash: int0(w.cash),
    rays: int0(w.rays),
    positionLabel: typeof w.positionLabel === "string" ? w.positionLabel : null,
    claimed: !!w.claimed
  }));
  return {
    league: league2,
    // la mejor liga nunca es menor que la actual
    bestLeague: LEAGUE_ORDER.indexOf(best) >= LEAGUE_ORDER.indexOf(league2) ? best : league2,
    seenLeague: leagueOr(o.seenLeague, league2),
    week: typeof o.week === "string" ? o.week : "",
    weekMatches: int0(o.weekMatches),
    weekNet: int0(o.weekNet),
    weekWins: int0(o.weekWins),
    weekLosses: int0(o.weekLosses),
    weekReachedAt: int0(o.weekReachedAt),
    season: statsOf(o.season),
    total: statsOf(o.total),
    rewards
  };
}

// src/domain/zoneProgress.ts
var ZONE_STAT_KEYS = ["strength", "speed", "precision", "agility", "resistance"];
var ZONE_STAT_MAX = 20;
var ZONE_KNOCK_MAX = 10;
var zoneStatMax = (stat) => stat === "speed" ? ZONE_KNOCK_MAX : ZONE_STAT_MAX;
var ZONE_LEGACY_SKIN = "nxo";
var emptyZoneStats = () => ({ strength: 0, speed: 0, precision: 0, agility: 0, resistance: 0 });
var newZoneProgress = () => ({ rays: 0, stats: {} });
function zoneStatsOf(z, skin) {
  return { ...emptyZoneStats(), ...z.stats[skin] ?? {} };
}
function cloneZoneProgress(z) {
  const stats = {};
  for (const [k, v] of Object.entries(z.stats)) stats[k] = { ...v };
  return { rays: z.rays, stats };
}
var level = (value, max = ZONE_STAT_MAX) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : 0;
function sanitizeLevels(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  return { strength: level(r.strength), speed: level(r.speed, ZONE_KNOCK_MAX), precision: level(r.precision), agility: level(r.agility), resistance: level(r.resistance) };
}
var SKIN_KEY = /^[a-z0-9_-]{1,24}$/;
function sanitizeZoneProgress(raw) {
  const root = raw && typeof raw === "object" ? raw : {};
  const rays2 = typeof root.rays === "number" && Number.isFinite(root.rays) ? Math.max(0, Math.floor(root.rays)) : 0;
  const src = root.stats && typeof root.stats === "object" ? root.stats : {};
  const stats = {};
  if (ZONE_STAT_KEYS.some((k) => typeof src[k] === "number")) {
    const legacy = sanitizeLevels(src);
    if (ZONE_STAT_KEYS.some((k) => legacy[k] > 0)) stats[ZONE_LEGACY_SKIN] = legacy;
    return { rays: rays2, stats };
  }
  for (const [skin, v] of Object.entries(src).slice(0, 16)) {
    if (!SKIN_KEY.test(skin) || !v || typeof v !== "object") continue;
    const lv = sanitizeLevels(v);
    if (ZONE_STAT_KEYS.some((k) => lv[k] > 0)) stats[skin] = lv;
  }
  return { rays: rays2, stats };
}

// src/domain/player.ts
var PLAYER_SCHEMA_VERSION = 7;
var newLoginState = () => ({ last: "", streak: 0, adBonusDay: "", week: "", days: [] });
var itemId = {
  ability: (id2) => `ability:${id2}`,
  skin: (id2) => `skin:${id2}`,
  style: (id2) => `style:${id2}`,
  inferno: (id2) => `inferno:${id2}`,
  charge: (id2) => `charge:${id2}`,
  smash: (id2) => `smash:${id2}`,
  defensive: (id2) => `defensive:${id2}`,
  emote: (id2, skin) => `emote:${id2}:${skin}`,
  color: (id2) => `color:${id2}`,
  mascota: (id2) => `mascota:${id2}`
};
var STARTER_ITEMS = ["ability:dash", "ability:smash", "style:classic"];
var STARTING_COINS = 0;
function newPlayer(starter = "nxo") {
  return {
    version: PLAYER_SCHEMA_VERSION,
    name: starter === "mai" ? "Mai" : "Nxo",
    level: 1,
    xp: 0,
    coins: STARTING_COINS,
    gems: 0,
    // Nxo es de todos; empezar con Mai la deja además en propiedad (ítem skin:mai)
    owned: [...STARTER_ITEMS, `skin:${starter}`],
    equipped: { skin: starter, style: "classic", abilities: ["dash", "smash"] },
    wheel: newWheelState(),
    bp: newBattlePass(),
    ranked: newRankedState(),
    login: newLoginState(),
    zone: newZoneProgress()
  };
}
function owns(s, id2) {
  return s.owned.includes(id2);
}
function clonePlayer(s) {
  const equipped = { ...s.equipped, abilities: [...s.equipped.abilities] };
  if (equipped.emotes) {
    equipped.emotes = Object.fromEntries(Object.entries(equipped.emotes).map(([skin, emotes]) => [skin, emotes && emotes.map((emote) => typeof emote === "string" ? emote : { ...emote })]));
  }
  const masteryPending = s.masteryPending && Object.fromEntries(
    Object.entries(s.masteryPending).map(([skin, levels]) => [skin, [...levels]])
  );
  return { ...s, owned: [...s.owned], equipped, wheel: cloneWheel(s.wheel), bp: cloneBattlePass(s.bp), ranked: cloneRanked(s.ranked), ...s.league2v2 ? { league2v2: cloneLeague2v2(s.league2v2) } : {}, login: { ...s.login, days: [...s.login.days ?? []] }, zone: cloneZoneProgress(s.zone), ...s.tutorial ? { tutorial: [...s.tutorial] } : {}, ...s.chest ? { chest: { ...s.chest } } : {}, ...s.mastery ? { mastery: { ...s.mastery } } : {}, ...masteryPending ? { masteryPending } : {}, ...s.masteryAdBonus ? { masteryAdBonus: Object.fromEntries(Object.entries(s.masteryAdBonus).map(([k, v]) => [k, [...v]])) } : {}, ...s.defEvo ? { defEvo: Object.fromEntries(Object.entries(s.defEvo).map(([k, v]) => [k, { ...v }])) } : {}, ...s.riskMode ? { riskMode: { ...s.riskMode } } : {}, ...s.shopReroll ? { shopReroll: { week: s.shopReroll.week, kinds: [...s.shopReroll.kinds] } } : {}, ...s.earned ? { earned: Object.fromEntries(Object.entries(s.earned).map(([k, v]) => [k, { ...v }])) } : {}, ...s.stats ? { stats: Object.fromEntries(Object.entries(s.stats).map(([k, v]) => [k, { ...v }])) } : {}, ...s.paidMatches ? { paidMatches: s.paidMatches.map((m) => ({ ...m })) } : {}, ...s.statsOnline ? { statsOnline: { ...s.statsOnline } } : {} };
}

// src/domain/infernoPowers.ts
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
  { id: "acid", name: "\xC1CIDO", ball: "BOLA DE \xC1CIDO", desc: "Una esfera viscosa verde que burbujea y salpica.", color: 8257326, css: "#d6ff9a" },
  // (17-11-2026) BOLA DE ENERGÍA: primera ULTI LEGENDARIA. SIN hoja de sprites (esfera blanca y celeste por código, fx/InfernoFx.ts).
  // Trae una CINEMÁTICA EXTRA (fx/energyBallCine.ts + logic/EnergyRally.ts): carga de 6 s con la Zona encendida, peloteo
  // automático a larga distancia con 3 estiradas del rival y la bola gigante final. El golpe (aturdido + raqueta fuera) es el
  // mismo de toda ULTI. `legendary` = usa esa cinemática.
  { id: "energy", name: "ENERG\xCDA", ball: "BOLA DE ENERG\xCDA", desc: "Legendaria: un peloteo imparable y una bola de energ\xEDa gigante.", color: 6285567, css: "#c8f8ff", legendary: true },
  // (17-11-2026) HURACÁN: segunda ULTI LEGENDARIA (decisión del usuario). Sin hoja de sprites (fx/hurricaneFx.ts). Cinemática: golpe de viento
  // que manda al rival contra el fondo, globito, tornado que sube al que la lanza, esfera amarilla y SMASH final (logic/EnergyRally.ts
  // planHurricane). Mismos tiempos que la BOLA DE ENERGÍA y el mismo golpe de toda ULTI.
  { id: "hurricane", name: "HURAC\xC1N", ball: "HURAC\xC1N", desc: "Legendaria: un golpe de viento que estrella al rival y un smash desde un tornado.", color: 16765503, css: "#fff1a0", legendary: true },
  { id: "helicopter", name: "TORNADO", ball: "TORNADO", desc: "Derriba al rival, gira en el aire y remata su globo con una pelota el\xE9ctrica que atrae un rayo.", color: 5941503, css: "#bfe0ff", legendary: true },
  // (13-12-2026, usuario) APOCALIPSIS: primera ULTI de la rareza APOCALIPSIS (por encima de LEGENDARIA). Cinemática propia: fx/apocalipsisCine.ts
  // (golpe al cielo, pantalla negra, un meteorito gigante cae sobre la mitad del rival y la destruye). legendary = trato de legendaria
  // (botón dorado, cinemática, fuera del 2v2 online); la rareza la pone shopCatalog. Sin hoja de bola: se dibuja como la de FUEGO.
  {
    id: "apocalipsis",
    name: "METEORO",
    ball: "METEORO",
    /* (14-12-2026, usuario) el nombre visible es METEORO: APOCALIPSIS es su rareza (el id no cambia) */
    desc: "Apocalipsis: lanza la pelota al cielo y un meteorito gigante destruye la cancha del rival.",
    color: 16726554,
    css: "#ff9a7a",
    legendary: true
  }
];
var IDS = new Set(INFERNO_POWERS.map((p) => p.id));
var DEFAULT_BY_SKIN = {};
function isInfernoPower(v) {
  return typeof v === "string" && IDS.has(v);
}
function infernoPowerOf(chosen, skin) {
  if (isInfernoPower(chosen)) return chosen;
  return skin && DEFAULT_BY_SKIN[skin] || "default";
}
function infernoOwned(owned, power, skin) {
  return power === "default" || owned.includes(`inferno:${power}`) || infernoPowerOf(void 0, skin) === power;
}
function isLegendaryInferno(id2) {
  return !!INFERNO_POWERS.find((p) => p.id === id2)?.legendary;
}

// src/domain/charColors.ts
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
function isCharColor(v) {
  return typeof v === "string" && IDS2.has(v);
}
var COLOR_SKINS = ["nxo", "mai", "jun", "gus", "mat", "rin", "zac", "isa", "net", "flo"];
function charColorItem(id2, skin) {
  return `color:${id2}:${skin}`;
}
function charColorOwned(owned, id2, skin) {
  return id2 === "classic" || owned.includes(`color:${id2}`) || !!skin && owned.includes(`color:${id2}:${skin}`);
}

// src/domain/characterPassives.ts
var KINDS = {
  agility: { id: "agility", name: "AGILIDAD", short: "Corres m\xE1s r\xE1pido y llegas m\xE1s lejos a la pelota.", what: "Aumenta tu velocidad de movimiento y el alcance de tu raqueta.", color: 3898367, css: "#9dbcff" },
  precision: { id: "precision", name: "PRECISI\xD3N", short: "Tus golpes y tu saque se desv\xEDan menos.", what: "Reduce el desv\xEDo de tus golpes (a los lados y en profundidad) y de tu saque.", color: 10906623, css: "#cdb0ff" },
  strength: { id: "strength", name: "FUERZA", short: "Tus golpes salen m\xE1s fuertes y r\xE1pidos.", what: "Aumenta la velocidad de tus golpes (no los globos ni las dejadas).", color: 16731486, css: "#ff9aa3" },
  spin: { id: "spin", name: "EFECTO", short: "Tu saque y tu golpe tienen m\xE1s efecto.", what: "Aumenta la curva de tu saque con efecto y de tus golpes.", color: 6022010, css: "#9ff0b4" },
  resistance: { id: "resistance", name: "RESISTENCIA", short: "Tu DEFENSIVO se recarga antes y te aturden menos tiempo.", what: "Tu DEFENSIVO se recarga antes y los aturdimientos te duran menos.", color: 16747082, css: "#ffb98f" }
};
var def = (skin, name, id2) => {
  const { what, ...k } = KINDS[id2];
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
var passiveOf = (skin) => PASSIVES[skin];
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
var MASTERY_COINS_2V2 = [1, 2, 3, 5, 8, 12, 16, 22, 30, 45];
var MASTERY_CASH = { 4: 5, 6: 10, 8: 15, 10: 20 };
var MASTERY_STYLE = { color: "dorado", level: MASTERY.maxLevel };
function masteryStyleItem(skin) {
  return COLOR_SKINS.includes(skin) ? charColorItem(MASTERY_STYLE.color, skin) : void 0;
}
var MASTERY_MYSTERY_LEVEL = 5;
var MASTERY_MYSTERY_EMOTES = ["happy", "cool", "wow", "cry", "furious", "laugh2", "nervous", "heartbreak"];
var MASTERY_MYSTERY_DUP_CASH = 3;
function masteryReward(level2) {
  const coins2v22 = MASTERY_COINS_2V2[level2 - 1] ?? 0;
  return {
    coins: Math.round(coins2v22 * 500 / 30),
    coins2v2: coins2v22,
    cash: MASTERY_CASH[level2] ?? 0,
    mystery: level2 === MASTERY_MYSTERY_LEVEL
  };
}
var MASTERY_CHARACTER_COUNT = Object.keys(PASSIVES).length;
var clampPoints = (points) => Math.min(MASTERY_MAX_POINTS, Math.max(0, Math.floor(Number.isFinite(points) ? points : 0)));
function masteryLevel(points) {
  const p = clampPoints(points);
  let level2 = 0;
  for (const t of MASTERY_THRESHOLDS) if (p >= t) level2++;
  return level2;
}
function sanitizeMastery(raw) {
  if (!raw || typeof raw !== "object") return void 0;
  const out = {};
  for (const [skin, v] of Object.entries(raw)) {
    if (!PASSIVES[skin] || typeof v !== "number") continue;
    const p = clampPoints(v);
    if (p > 0) out[skin] = p;
  }
  return Object.keys(out).length ? out : void 0;
}
function sanitizeMasteryPending(raw, mastery) {
  if (!raw || typeof raw !== "object") return void 0;
  const pending = raw;
  const out = {};
  for (const [skin, points] of Object.entries(mastery ?? {})) {
    const value = pending[skin];
    if (!Array.isArray(value)) continue;
    const max = masteryLevel(points);
    const levels = [...new Set(value.filter((level2) => typeof level2 === "number" && Number.isInteger(level2) && level2 > 0 && level2 <= max))];
    if (levels.length > 0) out[skin] = levels;
  }
  return Object.keys(out).length ? out : void 0;
}

// src/domain/shopCatalog.ts
var CHARACTER_PRICE = { clp: 5490, price: 200 };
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
  { id: "inferno:tulip", kind: "inferno", name: "Tulip\xE1n", price: 100, clp: 2790, minLevel: 1, available: true },
  // (12-12-2026, usuario) ÉPICA: precio de las ULTIS épicas
  { id: "inferno:shadow", kind: "inferno", name: "Sombra", price: 80, clp: 2490, minLevel: 1, available: true },
  // (17-11-2026) ULTI de SOMBRA
  { id: "inferno:light", kind: "inferno", name: "Luz", price: 80, clp: 2490, minLevel: 1, available: true },
  // (17-11-2026) ULTI de LUZ
  // (17-11-2026) ULTI ULTRA EFECTO (sin hoja: pelota normal + ventilador de aire gigante). ÉPICA (decisión del usuario): por encima de las
  // ULTIS especiales (80 / $2.490). $2.790 cumple la regla de precios (100 de dinero = 2 Puñados, $2.980)
  { id: "inferno:ultra", kind: "inferno", name: "Ultra Efecto", price: 100, clp: 2790, minLevel: 1, available: true },
  // (17-11-2026) ULTI RÁFAGA (sin hoja: pelota real + ráfaga visual de pelotas). ÉPICA y mismo precio que ULTRA EFECTO
  { id: "inferno:barrage", kind: "inferno", name: "R\xE1faga", price: 100, clp: 2790, minLevel: 1, available: true },
  // (11-12-2026, usuario) ULTI BOLA DE ÁCIDO (sin hoja: esfera verde por código). ÉPICA, mismo precio que ULTRA EFECTO y RÁFAGA
  { id: "inferno:acid", kind: "inferno", name: "Bola de \xC1cido", price: 100, clp: 2790, minLevel: 1, available: true },
  // (12-12-2026, usuario) ULTI METEORITOS (sin hoja: bola ardiente y rocas por código). ÉPICA, mismo precio que las otras épicas
  // (17-11-2026) ULTI BOLA DE ENERGÍA: la primera ULTI LEGENDARIA (cinemática extra: carga de 6 s, peloteo automático y bola gigante).
  // Por encima de las épicas ($2.790): 130 de dinero = 1 Fajo ($2.990), justo en la regla de precios. Solo dinero real y, como toda
  // legendaria no se veía en la Tienda; ESTA sí se VE (ShopScene LEGEND_VIEWABLE, 17-11-2026: demo con 4 máquinas)
  { id: "inferno:energy", kind: "inferno", name: "Bola de Energ\xEDa", price: 130, clp: 2990, minLevel: 1, available: true },
  // (17-11-2026) ULTI HURACÁN: segunda LEGENDARIA (precio de toda legendaria: LEGENDARY_PRICE, más abajo)
  { id: "inferno:hurricane", kind: "inferno", name: "Hurac\xE1n", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "inferno:helicopter", kind: "inferno", name: "Tornado", price: 130, clp: 2990, minLevel: 1, available: true },
  // (13-12-2026, usuario) ULTI APOCALIPSIS: rareza APOCALIPSIS (APOCALIPSIS_PRICE, más abajo). Solo sale en la Tienda UN día por semana (shopRotation.ts)
  {
    id: "inferno:apocalipsis",
    kind: "inferno",
    name: "Meteoro",
    /* (14-12-2026, usuario) antes 'Apocalipsis' (es la rareza) */
    price: 13e3,
    clp: 199990,
    minLevel: 1,
    available: true
  },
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
  { id: "smash:pixel", kind: "smash", name: "Pixel", price: 85, clp: 2490, minLevel: 1, available: true },
  // (10-12-2026, usuario) ÉPICO
  { id: "smash:girasol", kind: "smash", name: "Girasol", price: 85, clp: 2490, minLevel: 1, available: true },
  // (18-11-2026) DRAGÓN: primer ESPECIAL LEGENDARIO (precio de toda legendaria: LEGENDARY_PRICE)
  { id: "smash:dragon", kind: "smash", name: "Drag\xF3n", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "smash:kraken", kind: "smash", name: "Kraken", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "smash:lava", kind: "smash", name: "Lava", price: 130, clp: 2990, minLevel: 1, available: true },
  // (09-12-2026) LEGENDARIO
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
  { id: "charge:arena", kind: "charge", name: "Arena", price: 60, clp: 1990, minLevel: 1, available: true },
  { id: "charge:time", kind: "charge", name: "Tiempo", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "charge:volcan", kind: "charge", name: "Volc\xE1n", price: 130, clp: 2990, minLevel: 1, available: true },
  { id: "charge:galaxia", kind: "charge", name: "Galaxia", price: 130, clp: 2990, minLevel: 1, available: true },
  // poderes del DEFENSIVO (el DASH es de todos)
  { id: "defensive:blink", kind: "defensive", name: "Destello", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "defensive:shadow", kind: "defensive", name: "Sombra", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "defensive:jump", kind: "defensive", name: "Supersalto", price: 50, clp: 1490, minLevel: 1, available: true },
  { id: "defensive:skate", kind: "defensive", name: "Patinaje", price: 50, clp: 1490, minLevel: 1, available: true },
  // (18-11-2026) RELÁMPAGO: primer DEFENSIVO ÉPICO (solo dinero real; el price en dinero queda de referencia)
  { id: "defensive:lightning", kind: "defensive", name: "Rel\xE1mpago", price: 85, clp: 2490, minLevel: 1, available: true },
  { id: "defensive:wings", kind: "defensive", name: "Alas de Fuego", price: 85, clp: 2490, minLevel: 1, available: true },
  // (12-12-2026) ÉPICO, junto a RELÁMPAGO
  // (18-11-2026) TIEMPO LENTO: primer DEFENSIVO LEGENDARIO (precio de toda legendaria: LEGENDARY_PRICE)
  { id: "defensive:slowmo", kind: "defensive", name: "Impacto", price: 130, clp: 2990, minLevel: 1, available: true },
  // (09-12-2026) antes TIEMPO LENTO (mismo id)
  { id: "defensive:flash", kind: "defensive", name: "Samurai", price: 130, clp: 2990, minLevel: 1, available: true },
  // (usuario) EMBESTIDA: DEFENSIVO ÉPICO del PERRO. Solo se vende en MASCOTAS (petOnly: fuera de la rotación de la Tienda y del Pase)
  { id: "defensive:perro", kind: "defensive", name: "Embestida", price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true },
  { id: "defensive:flaca", kind: "defensive", name: "Coletazo", price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true },
  // (09-12-2026) el de FLACA
  { id: "defensive:gorda", kind: "defensive", name: "Coletazo", price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true },
  // (09-12-2026) el de GORDA
  { id: "defensive:oddie", kind: "defensive", name: "Coletazo", price: 85, clp: 2490, minLevel: 1, available: true, petOnly: true },
  // ESTILOS DE ZONA (16-11-2026, domain/zoneSkins.ts; la ELÉCTRICA es de todos): FUEGO épica y SOMBRA legendaria = solo dinero real
  { id: "zone:fire", kind: "zone", name: "Fuego", price: 80, clp: 1990, minLevel: 1, available: true },
  { id: "zone:shadow", kind: "zone", name: "Sombra", price: 100, clp: 2490, minLevel: 1, available: true },
  // (03-12-2026, usuario) HIELO y TÓXICO épicas (como FUEGO), LUZ legendaria (como SOMBRA)
  { id: "zone:ice", kind: "zone", name: "Hielo", price: 80, clp: 1990, minLevel: 1, available: true },
  { id: "zone:toxic", kind: "zone", name: "T\xF3xico", price: 80, clp: 1990, minLevel: 1, available: true },
  { id: "zone:divine", kind: "zone", name: "Luz", price: 100, clp: 2490, minLevel: 1, available: true },
  // (16-12-2026, usuario) MASCOTAS: se compran aparte de su DEFENSIVO (precio por rareza: PET_PRICE). JAMES (perro) no se vende: es el regalo al abrir MASCOTAS
  { id: "mascota:flaca", kind: "mascota", name: "Flaca", price: 0, clp: 0, minLevel: 1, available: true, petOnly: true },
  { id: "mascota:gorda", kind: "mascota", name: "Gorda", price: 0, clp: 0, minLevel: 1, available: true, petOnly: true },
  { id: "mascota:oddie", kind: "mascota", name: "Oddie", price: 0, clp: 0, minLevel: 1, available: true, petOnly: true }
];
var MASCOTA_RARITY = { perro: "epica", flaca: "epica", gorda: "epica", oddie: "epica" };
var LEGENDARY_PRICE = { clp: 59990, price: 3500 };
var APOCALIPSIS_PRICE = { clp: 199990, price: 13e3 };
var EPIC_PRICE = 240;
var POWER_CLP = { especial: 990, epica: 2990, legendaria: 69990 };
var POWER_LEGENDARY_PRICE = { clp: 69990, price: 4500 };
var POWER_KINDS = ["inferno", "smash", "defensive", "zone"];
var PET_PRICE = { especial: { clp: 2990, price: 130 }, epica: { clp: 6990, price: 350 }, legendaria: { clp: 39990, price: 2300 } };
var PET_DEFENSIVE_PRICE = { clp: 3990, price: 150 };
var POWER_PRICE = {
  inferno: { especial: 80, epica: EPIC_PRICE, legendaria: POWER_LEGENDARY_PRICE.price, apocalipsis: APOCALIPSIS_PRICE.price },
  smash: { especial: 70, epica: EPIC_PRICE - 10, legendaria: POWER_LEGENDARY_PRICE.price },
  defensive: { especial: 70, epica: EPIC_PRICE - 10, legendaria: POWER_LEGENDARY_PRICE.price }
};
var SHOP_ITEMS = BASE_ITEMS.map(withRarity).map((it) => {
  const { realMoneyOnly: _r, ...free } = it;
  const legend = it.rarity === "apocalipsis" ? { ...free, ...APOCALIPSIS_PRICE } : it.rarity === "legendaria" ? { ...free, ...LEGENDARY_PRICE } : it.rarity === "epica" ? { ...free, price: EPIC_PRICE } : free;
  if (it.kind === "mascota") return { ...free, ...PET_PRICE[it.rarity ?? "epica"] ?? PET_PRICE.epica };
  if (it.kind === "defensive" && it.petOnly) return { ...free, ...PET_DEFENSIVE_PRICE };
  const fixed = it.kind === "inferno" || it.kind === "smash" || it.kind === "defensive" ? POWER_PRICE[it.kind][it.rarity ?? "especial"] : void 0;
  const priced = fixed === void 0 ? legend : { ...legend, price: fixed };
  if (!POWER_KINDS.includes(it.kind) || it.rarity === "apocalipsis") return priced;
  const clp = POWER_CLP[it.rarity ?? "especial"];
  if (clp === void 0) return priced;
  return it.rarity === "legendaria" ? { ...priced, ...POWER_LEGENDARY_PRICE } : { ...priced, clp };
});
function withRarity(it) {
  const base = { ...it, minLevel: 1 };
  if (it.kind === "inferno") {
    const power = it.id.slice("inferno:".length);
    const rarity = power === "apocalipsis" ? "apocalipsis" : isInfernoPower(power) && isLegendaryInferno(power) ? "legendaria" : power === "tulip" || power === "ultra" || power === "barrage" || power === "acid" ? "epica" : "especial";
    return { ...base, rarity };
  }
  if (it.kind === "mascota") return { ...base, rarity: MASCOTA_RARITY[it.id.slice("mascota:".length)] };
  if (it.kind === "zone") return { ...base, rarity: it.id === "zone:shadow" || it.id === "zone:divine" ? "legendaria" : "epica" };
  if (it.id === "defensive:slowmo" || it.id === "defensive:flash") return { ...base, rarity: "legendaria", realMoneyOnly: true };
  if (it.id === "defensive:lightning") return { ...base, rarity: "epica" };
  if (it.id === "defensive:wings") return { ...base, rarity: "epica" };
  if (it.id === "defensive:perro" || it.id === "defensive:flaca" || it.id === "defensive:gorda" || it.id === "defensive:oddie") return { ...base, rarity: "epica" };
  if (it.id === "smash:comet" || it.id === "smash:prism" || it.id === "smash:paint" || it.id === "smash:pixel" || it.id === "smash:girasol") return { ...base, rarity: "epica" };
  if (it.id === "smash:dragon" || it.id === "smash:kraken" || it.id === "smash:lava") return { ...base, rarity: "legendaria", realMoneyOnly: true };
  if (it.kind === "smash" || it.kind === "defensive") return { ...base, rarity: "especial" };
  if (it.kind === "charge") {
    if (it.id === "charge:time" || it.id === "charge:volcan" || it.id === "charge:galaxia") return { ...base, rarity: "legendaria" };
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
var RENAME_PRICE = { clp: 19990, cash: 1100 };
var TUTORIAL_DEFENSIVES = ["defensive:blink", "defensive:shadow", "defensive:skate"];
var TUTORIAL_PRICE = 20;
var TUTORIAL_SHOP_UNTIL = 5;
function priceFor(item, level2, owned = []) {
  if (item.kind === "skin") return characterPrice(item.id, owned);
  return level2 < 20 && TUTORIAL_DEFENSIVES.includes(item.id) ? Math.min(item.price, TUTORIAL_PRICE) : item.price;
}
var CHARACTER_PRICE_SAME = 170;
var CHARACTER_PRICE_NEW = CHARACTER_PRICE.price;
function characterPrice(id2, owned) {
  const pas = passiveOf(id2.split(":")[1] ?? "")?.id;
  const same = !!pas && owned.some((o) => o !== id2 && o.startsWith("skin:") && passiveOf(o.slice(5))?.id === pas);
  return same ? CHARACTER_PRICE_SAME : CHARACTER_PRICE_NEW;
}
function shopItem(id2) {
  return SHOP_ITEMS.find((i) => i.id === id2);
}

// src/domain/unlocks.ts
var UNLOCK_LEVEL = {
  defensive: 2,
  /** (25-11-2026, usuario) el PASE DE BATALLA: antes no recibe EXP ni la anima el menú */
  pass: 5,
  // (26-11-2026, usuario) se muestra en el nivel 5 (suma EXP desde el primer partido)
  special: 4,
  ulti: 6,
  // (25-11-2026, usuario) CARGANDO GOLPE pasa al 8 (antes 12), ZONA al 10 (antes 15) y ESTILOS al 15 (antes 8)
  styles: 14,
  // (27-11-2026, usuario) antes 15
  trail: 12,
  // (25-11-2026, usuario) antes 10
  charge: 10,
  // (27-11-2026, usuario) la tarjeta CARGANDO GOLPE de PERSONALIZAR (antes 8); cargar en el partido sigue desde el 4
  zone: 8,
  // (27-11-2026, usuario) la ZONA pasa al nivel 8 (antes 10)
  spin: 2,
  // (02-12-2026, usuario) disponible desde que se enseña (nivel 2), antes 15
  /** (cambio 984, usuario) el botón EVOLUCIÓN del diálogo del DEFENSIVO (PERSONALIZAR): bloqueado en el tutorial, se abre en el nivel 20 */
  defensiveEvolve: 20
};
function isUnlocked(key, level2) {
  return level2 >= UNLOCK_LEVEL[key];
}

// src/domain/tutorialMatch.ts
var TUTORIAL_BET = { fromLevel: 10, entry: 100, prize: 200 };
function tutorialStakes(coins2) {
  return coins2 >= TUTORIAL_BET.entry ? { entry: TUTORIAL_BET.entry, prize: TUTORIAL_BET.prize } : { entry: 0, prize: TUTORIAL_BET.prize - TUTORIAL_BET.entry };
}
function tutorialBetLevel(level2, devMode) {
  return !devMode && level2 >= TUTORIAL_BET.fromLevel && level2 < MAX_LEVEL;
}
function xpToLevelUp(level2, xp) {
  return level2 >= MAX_LEVEL ? 0 : Math.max(0, xpToNext(level2) - xp);
}

// src/domain/tutorial.ts
var TUTORIAL_STEPS = [
  {
    id: "l01-bienvenida",
    level: 1,
    title: "BIENVENIDO",
    pages: [
      "Mueve a tu personaje con el joystick y golpea la pelota con un toque cuando llegue a ti.",
      "Para sacar, lanza la pelota y golp\xE9ala en el momento justo. Si aciertas, \xA1SAQUE PERFECTO!",
      "Cada partida completada te da una ruleta y EXP. Sube de nivel para desbloquear habilidades."
    ]
  },
  {
    id: "l02-defensivo",
    level: UNLOCK_LEVEL.defensive,
    title: "DEFENSIVO",
    unlock: "DEFENSIVO (DASH)",
    pages: [
      "Cuando la pelota va lejos, pulsa el bot\xF3n DEFENSIVO: te lleva hasta ella y devuelves seguro.",
      "Tiene recarga: \xFAsalo en el momento justo. En la Tienda hay otros poderes defensivos."
    ]
  },
  {
    id: "l03-direcciones",
    level: 3,
    title: "DIRECCI\xD3N DEL GOLPE",
    pages: ["Al golpear, el joystick decide hacia d\xF3nde va: abajo = cortita, arriba = globo, izquierda o derecha = a esa esquina."]
  },
  {
    id: "l04-especial",
    level: UNLOCK_LEVEL.special,
    title: "ESPECIAL",
    unlock: "ESPECIAL (SMASH)",
    pages: [
      "Pulsa ESPECIAL para armar tu golpe: el siguiente sale como una bola de poder.",
      "Si el rival la toca, sale despedido y queda aturdido. Tiene recarga. M\xE1s poderes en la Tienda."
    ]
  },
  {
    id: "l05-timing",
    level: 5,
    title: "PERFECT TIMING",
    pages: ["F\xEDjate en el aro: si tocas justo cuando la pelota llega, el golpe es BIEN o PERFECTO. Los perfectos seguidos hacen una racha."]
  },
  {
    id: "l06-ulti",
    level: UNLOCK_LEVEL.ulti,
    title: "ULTI",
    unlock: "ULTI",
    pages: [
      "La ULTI se carga ganando puntos. Cuando est\xE1 lista, el bot\xF3n ESPECIAL cambia: p\xFAlsalo para lanzar tu golpe m\xE1s espectacular.",
      "Si alcanza al rival, lo aturde y le hace perder la raqueta."
    ]
  },
  {
    id: "l07-globo",
    level: 7,
    title: "GLOBO Y REMATE",
    pages: ["Si el rival te tira un globo, aparece un c\xEDrculo en el suelo: col\xF3cate dentro y remata con un golpe fuerte."]
  },
  {
    id: "l08-estilos",
    level: UNLOCK_LEVEL.styles,
    title: "ESTILOS DE COLOR",
    unlock: "ESTILOS",
    pages: ["En PERSONAJE puedes cambiar el color de la ropa de tu personaje. Algunos estilos se ganan en el Pase de Temporada."]
  },
  {
    id: "l09-estirada-tienda",
    level: 9,
    title: "ESTIRADA Y TIENDA",
    pages: [
      "Si la pelota est\xE1 lejos, tu personaje se lanza a por ella: es la estirada.",
      "La TIENDA vende poderes. Los normales y especiales se compran con el dinero que ganas jugando; los dem\xE1s, con dinero real."
    ]
  },
  {
    id: "l10-efecto-pelota",
    level: UNLOCK_LEVEL.trail,
    title: "EFECTO PELOTA",
    unlock: "EFECTO PELOTA",
    pages: ["Tu pelota puede dejar una estela de color. Se compra en la Tienda y se equipa en PERSONAJE."]
  },
  {
    // (03-12-2026, usuario) tras el 2v2 del nivel 11 termina el tutorial: desde el 12 partidos completos; la Liga, en el nivel 20
    id: "l12-fin-tutorial",
    level: 12,
    title: "\xA1TUTORIAL TERMINADO!",
    card: true,
    pages: ["Ya puedes jugar partidos completos.", "Llega al nivel 20 para jugar en las LIGAS."]
  },
  {
    id: "l11-duelo",
    level: 11,
    title: "DUELO EN LA RED",
    pages: ["Cuando t\xFA y el rival llegan a la red empieza un DUELO: toca en el momento justo para ganar la ronda."]
  },
  {
    id: "l12-cargando",
    level: UNLOCK_LEVEL.charge,
    title: "DISE\xD1OS DE CARGA",
    unlock: "DISE\xD1OS DE CARGANDO GOLPE",
    pages: ["En PERSONAJE puedes cambiar el dise\xF1o de tu carga. Compra nuevos dise\xF1os en la TIENDA."]
  },
  {
    id: "l13-poderes",
    level: 13,
    title: "TUS PODERES",
    pages: ["En PERSONAJE cambias tu ESPECIAL, tu DEFENSIVO y tu ULTI por los que compres en la Tienda. Cada uno tiene su rareza."]
  },
  {
    id: "l14-pase",
    level: UNLOCK_LEVEL.pass,
    title: "PASE DE TEMPORADA",
    pages: ["El PASE da premios por jugar: gratis y premium. Toda la EXP que ganas lo llena."]
  },
  {
    id: "l15-zona",
    level: UNLOCK_LEVEL.zone,
    // (25-11-2026, usuario) la ZONA y el saque con efecto ya no van en el mismo nivel: cada uno su aviso (el id de este no cambia)
    title: "ZONA",
    unlock: "ZONA",
    pages: ["La ZONA te hace m\xE1s fuerte durante un rato del partido. Mejora sus atributos con Rayos en PERSONAJE."]
  },
  // (02-12-2026, usuario) el aviso del SAQUE CON EFECTO (nivel 15) se quitó: se enseña y se desbloquea en el nivel 2 (partido guiado)
  {
    id: "l16-ranked",
    level: 16,
    title: "LIGA",
    pages: ["En la LIGA apuestas monedas: ganar paga el doble de la entrada. Tu puesto en la liga es lo que ganas en la semana: llega a la meta y el domingo subes de liga."]
  },
  {
    id: "l17-ligas",
    level: 17,
    title: "LIGAS",
    pages: ["Cada semana que juegues al menos 3 partidas cobras el premio de tu liga. Cuanto m\xE1s alto, mejor el premio."]
  },
  {
    id: "l18-rivales",
    level: 18,
    title: "RIVALES M\xC1S FUERTES",
    pages: ["Cuanto m\xE1s subes de nivel, m\xE1s fuertes son tus rivales. Usa tus poderes con cabeza."]
  },
  {
    id: "l19-combinar",
    level: 19,
    title: "COMBINA TUS PODERES",
    pages: ["DEFENSIVO, ESPECIAL y ULTI tienen recarga. Elige bien cu\xE1ndo usar cada uno."]
  },
  {
    id: "l20-maximo",
    level: 20,
    title: "\xA1NIVEL M\xC1XIMO!",
    pages: ["Lo tienes todo desbloqueado. Ahora sube de liga y consigue todos los poderes de la Tienda."]
  }
];
var TUTORIAL_GIFTS = [
  { level: UNLOCK_LEVEL.charge, item: "charge:pulso" },
  // (09-12-2026, usuario) con CARGANDO GOLPE: el PULSO
  // (09-12-2026, usuario) el GRIS ya no se regala aquí: sale en la sorpresa de color del nivel 17 del Pase (battlePassConfig GRIS)
  { level: UNLOCK_LEVEL.trail, item: "style:blue" }
  // con EFECTO PELOTA
];
var GUIDE = {
  welcome: "guide-welcome",
  firstMatch: "guide-first-match",
  defensive: "guide-defensive",
  profile: "guide-profile",
  spin: "guide-spin",
  l3: "guide-l3",
  pass: "guide-pass",
  // (26-11-2026, usuario) nivel 5: el PASE (cobrar lo juntado)
  shop: "guide-shop",
  // (26-11-2026, usuario) nivel 5: la TIENDA (regalo y un defensivo)
  /** (26-11-2026) explicación del PERFIL (nivel 2): faltaba aquí y migrate la borraba al recargar (salía otra vez) */
  profileInfo: "perfil-info",
  masteryInfo: "guide-mastery-info",
  shopGift: "guide-shop-gift",
  // (26-11-2026, usuario) el regalo de la guía de la tienda (aunque ya se recogiera el del día)
  friends: "guide-friends",
  l5: "guide-l5",
  // (26-11-2026, usuario) partido guiado del nivel 5: DROP SHOT 0 y SMASH con el círculo // (26-11-2026, usuario) nivel 5: ya puedes jugar con tus AMIGOS // (25-11-2026, usuario) partido guiado del nivel 3: cortita, remate, ESPECIAL del rival
  daily: "guide-daily",
  // (25-11-2026, usuario) nivel 3, menú: abrir el PREMIO DIARIO y cobrarlo (antes del partido del nivel 3)
  zone: "guide-zone",
  // (27-11-2026, usuario) nivel 8: PERSONAJE › ZONA desbloqueada (como la ULTI del nivel 6)
  l8: "guide-l8",
  // (27-11-2026, usuario) partido guiado del nivel 8: ZONA y DESCONCENTRACIÓN
  l9: "guide-l9",
  l7: "guide-l7",
  // (27-11-2026, usuario) partido guiado del nivel 7: ESTIRADA y DUELO RED
  l6: "guide-l6",
  // (27-11-2026, usuario) partido guiado del nivel 6: 2-2, tu ULTI y la del rival
  ulti: "guide-ulti",
  // (27-11-2026, usuario) nivel 6: PERSONAJE › ULTI desbloqueada (como el ESPECIAL del nivel 4)
  special: "guide-special",
  // (25-11-2026, usuario) nivel 4, tras los premios: PERSONAJE › ESPECIAL desbloqueado (como el DEFENSIVO del nivel 2)
  // (03-12-2026, usuario) nivel 10, tras los premios: PERSONAJE › CARGANDO GOLPE y JUGAR ahora APUESTA
  // (04-12-2026, usuario) el botón 2v2 queda disponible en el nivel 11 (antes en el 10), justo antes de su partido guiado
  doubles: "guide-2v2",
  charge: "guide-charge",
  bet: "guide-bet",
  /** (03-12-2026, usuario) nivel 11: ¡VAMOS AL 2v2! → botón 2v2 → partido 2v2 con 3 bots (TENDRÁS UN COMPAÑERO) */
  l11: "guide-l11",
  /** (03-12-2026, usuario) nivel 12: al abrir el 2v2 por primera vez se enseña su APUESTA (desde el 12 se apuesta en 2v2) */
  bet2v2: "guide-bet-2v2",
  /** (04-12-2026, usuario) nivel 12, al empezar el primer partido completo: A 2 JUEGOS (puntos 15, 30, 40, AD) */
  fullMatch: "guide-full-match",
  /** (09-12-2026, usuario) MASCOTAS recién desbloqueadas (LIGA PLATA): la card se abre con su animación y la mano (una vez) */
  pets: "guide-pets"
};
var DOUBLES_LEVEL = 11;
var GUIDE_FIRST_WHEEL = "guide-first-wheel";
function guidedStep(level2, seen = []) {
  if (level2 === 1 && !seen.includes(GUIDE.firstMatch)) return "play";
  if (!seen.includes(GUIDE.firstMatch)) return null;
  if (!seen.includes(GUIDE.defensive)) return "defensive";
  if (!seen.includes(GUIDE.profile)) return "profile";
  if (!seen.includes(GUIDE.spin)) return "spin";
  if (level2 >= 3 && !seen.includes(GUIDE.daily)) return "daily";
  if (level2 === 3 && !seen.includes(GUIDE.l3)) return "l3";
  if (level2 >= UNLOCK_LEVEL.special && !seen.includes(GUIDE.special)) return "special";
  if (level2 === UNLOCK_LEVEL.special) return "l4";
  if (level2 >= UNLOCK_LEVEL.pass && !seen.includes(GUIDE.pass)) return "pass";
  if (level2 >= UNLOCK_LEVEL.pass && !seen.includes(GUIDE.shop)) return "shop";
  if (level2 >= UNLOCK_LEVEL.pass && !seen.includes(GUIDE.friends)) return "friends";
  if (level2 >= UNLOCK_LEVEL.ulti && !seen.includes(GUIDE.ulti)) return "ulti";
  if (level2 === UNLOCK_LEVEL.ulti && !seen.includes(GUIDE.l6)) return "l6";
  if (level2 >= UNLOCK_LEVEL.zone && !seen.includes(GUIDE.zone)) return "zone";
  if (level2 >= DOUBLES_LEVEL && !seen.includes(GUIDE.doubles)) return "doubles";
  if (level2 >= UNLOCK_LEVEL.charge && !seen.includes(GUIDE.charge)) return "charge";
  if (level2 === TUTORIAL_BET.fromLevel) return "bet";
  if (level2 === 11) return "l11";
  return null;
}
var IDS3 = /* @__PURE__ */ new Set([...TUTORIAL_STEPS.map((s) => s.id), ...Object.values(GUIDE)]);
function isTutorialId(v) {
  return typeof v === "string" && IDS3.has(v);
}

// src/domain/timeSource.ts
var HW_KEY = "gamenxo.clock.hw";
var serverOffset = 0;
var highWater = readHw();
function readHw() {
  try {
    const v = Number(localStorage.getItem(HW_KEY));
    return Number.isFinite(v) ? v : 0;
  } catch {
    return 0;
  }
}
function writeHw(v) {
  try {
    localStorage.setItem(HW_KEY, String(Math.floor(v)));
  } catch {
  }
}
var gameClock = {
  now() {
    const t = Date.now() + serverOffset;
    if (t > highWater) {
      highWater = t;
      writeHw(t);
    }
    return highWater;
  }
};

// src/domain/battlePassConfig.ts
var $ = (amount) => ({ kind: "cash", amount });
var rays = (amount) => ({ kind: "rays", amount });
var coins = (amount) => ({ kind: "coins", amount });
var coins2v2 = (amount) => ({ kind: "coins2v2", amount });
var chest = { kind: "chest" };
var mystery = (cat, legend) => ({ kind: "mystery", cat, ...legend ? { legend } : {} });
var GRIS = { kind: "mystery", cat: "color", first: { item: "color:gris", name: "Gris \xB7 Todos" } };
var ant = { kind: "character", skin: "ant", name: "Ant", soon: true };
var BP_SEASON = {
  id: "S1",
  name: "TEMPORADA 1",
  /**
   * Mes de la temporada ('AAAA-MM'): el Pase TERMINA el último día de ese mes (hora de Chile). Terminado, queda bloqueado
   * (menú, Tienda y pantalla del Pase) hasta que se publique otro con un `id` y un `month` nuevos (se reinicia solo).
   */
  month: "2026-12",
  /**
   * EXP por nivel del pase. Temporada 1: 100. DESDE LA TEMPORADA 2 (al cambiar `id` y `month`): 350 (economía aprobada,
   * docs/ECONOMIA.md: el casual lo completa cerca del día 25 del mes, el regular en ~2 semanas). No cambiarlo en plena
   * temporada: bajaría el nivel del pase de quien ya avanzó (los niveles se calculan como EXP / xpPerTier).
   */
  xpPerTier: 100,
  /**
   * precio del Pase Premium en DINERO. Hoy no se usa (premiumRealMoney: se paga con dinero real); el camino gratis ya NO
   * alcanza para pagarlo (da 40).
   */
  premiumCash: 120,
  /**
   * El Pase Premium se paga SOLO con dinero real (compra dentro de la app). Precio mostrado en CLP.
   * Mientras no exista la integración de pagos (Google Play / App Store), no se puede comprar.
   */
  premiumRealPrice: "$3.990 CLP",
  premiumRealMoney: true,
  /** Compensación al repetir un cosmético fijo del Pase. */
  duplicateCash: 3,
  /** regalo de bienvenida (no cuenta como nivel del pase): el primer emote, para tener uno desde la primera partida */
  // (18-11-2026, usuario) al empezar NO se tiene ningún emote: la bienvenida ya no regala RISA (pasa al nivel 2; aquí queda su dinero)
  welcome: { free: $(1), prem: $(5) },
  /**
   * DINERO DEL PASE (11-11-2026, con el usuario): un pase COMPLETO (gratis + premium) da como mucho para 2 objetos de la
   * Tienda de 50: GRATIS 40 y PREMIUM 60 (con la bienvenida) = 100. El resto del dinero sale de la ruleta, el premio
   * diario y la clasificación semanal. Antes daba 175 + 535.
   * niveles 1..N (índice 0 = nivel 1): el reparto de premios está explicado sobre `tiers` (19-11-2026).
   */
  /*
   * (19-11-2026, usuario) REPARTO NUEVO. Reglas: en un mismo camino nunca van seguidos dos premios del mismo tipo (solo el dinero puede ir seguido) y
   * tampoco en el mismo nivel o en niveles vecinos entre los dos caminos; de cada tipo hay uno en GRATIS y otro en PREMIUM:
   *   efecto pelota  Rosado 5 · Oro 3 (premium)          cargando golpe  Energía 23 · Tulipán 15 (premium)
   *   color (POR PERSONAJE, de NXO)  Azul 17 · Dorado 21 (premium)       cofre normal  11 · 7 (premium)
   *   emotes  Risa 2, Pensando 8, Enojado 14, Llorando 20 · LENTES 11 y TESORO 27 (legendarios, premium)
   *   Rayo 26 (gratis) y Jun 30 (los dos). El resto, dinero (gratis 36 + bienvenida 1; premium 55 + bienvenida 5, como antes).
   * Cargando gratis = ENERGÍA (no FUEGO): el FUEGO ya viene con NXO, que es el personaje de todos.
   * Fuera del Pase: efectos Verde y Rojo (siguen en la Tienda) y los colores Verde, Morado y Sombra.
   */
  tiers: [
    { free: $(1), prem: $(2) },
    // 1 (26-11-2026: el dinero del tutorial sale ahora de las ruletas)
    { free: mystery("emote"), prem: $(2) },
    // 2 (02-12-2026: emotes, colores, cargando y efectos = sorpresa)
    { free: $(1), prem: mystery("style") },
    // 3
    { free: $(1), prem: $(2) },
    // 4
    { free: mystery("style"), prem: $(2) },
    // 5
    { free: coins2v2(50), prem: $(2) },
    // 6
    { free: $(1), prem: chest },
    // 7 (26-11-2026: pase 5 + ruletas 10 + diario 5 + regalo 1 = ~21 de dinero al nivel 5)
    { free: mystery("emote"), prem: $(2) },
    // 8
    { free: coins(500), prem: $(2) },
    // 9
    { free: $(1), prem: $(2) },
    // 10
    { free: chest, prem: mystery("emote", true) },
    // 11
    { free: $(1), prem: $(2) },
    // 12
    { free: $(2), prem: $(2) },
    // 13
    { free: mystery("emote"), prem: $(2) },
    // 14
    { free: $(2), prem: mystery("charge") },
    // 15
    { free: $(2), prem: $(2) },
    // 16
    { free: GRIS, prem: $(2) },
    // 17 (09-12-2026: sorpresa que da el GRIS si aún no lo tienes)
    { free: $(2), prem: $(2) },
    // 18
    { free: coins2v2(100), prem: $(2) },
    // 19
    { free: mystery("emote"), prem: $(3) },
    // 20
    { free: $(2), prem: mystery("color") },
    // 21
    { free: $(2), prem: $(3) },
    // 22
    { free: mystery("charge"), prem: $(3) },
    // 23
    { free: coins(1e3), prem: $(3) },
    // 24
    { free: $(2), prem: $(3) },
    // 25
    { free: rays(1), prem: $(3) },
    // 26
    { free: $(2), prem: mystery("emote", true) },
    // 27
    { free: $(3), prem: $(3) },
    // 28
    { free: $(3), prem: $(4) },
    // 29
    { free: ant, prem: ant }
  ]
};
var bpMaxXp = () => BP_SEASON.tiers.length * BP_SEASON.xpPerTier;
var chileDay = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
function bpSeasonInfo(now = gameClock.now()) {
  const [y, m] = BP_SEASON.month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const last = `${BP_SEASON.month}-${String(lastDay).padStart(2, "0")}`;
  const today = chileDay(now);
  const over = today > last;
  const [ty, tm, td] = today.split("-").map(Number);
  const daysLeft = over ? 0 : Math.round((Date.UTC(y, m - 1, lastDay) - Date.UTC(ty, tm - 1, td)) / 864e5) + 1;
  return { over, lastDay, month: m, year: y, daysLeft };
}
function bpBackfillInPlace(n) {
  if (bpSeasonInfo().over || n.level >= MAX_LEVEL) return;
  if (n.bp.season !== BP_SEASON.id) n.bp = newBattlePass(BP_SEASON.id);
  let earned = n.xp;
  for (let l = 1; l < n.level; l++) earned += xpToNext(l);
  if (n.bp.xp < earned) n.bp.xp = Math.min(bpMaxXp(), earned);
}
function bpAddXpInPlace(n, amount) {
  if (bpSeasonInfo().over) return;
  if (n.bp.season !== BP_SEASON.id) n.bp = newBattlePass(BP_SEASON.id);
  n.bp.xp = Math.min(bpMaxXp(), n.bp.xp + Math.max(0, Math.floor(amount)));
}

// src/domain/chargeFx.ts
var CHARGE_FX = [
  // Normal → especiales → épicos → legendarios. El clásico es gratis, se muestra antes del normal.
  { id: "classic", name: "CL\xC1SICO", desc: "El aro de energ\xEDa de siempre.", color: 7258623, css: "#9fd8ff" },
  // (09-12-2026, usuario) PULSO: un poco mejor que el clásico y más discreto que el fuego; regalo del tutorial al desbloquear CARGANDO GOLPE (nivel 10), no se vende
  { id: "pulso", name: "PULSO", desc: "Un aro celeste con un brillo que gira y chispitas.", color: 7258623, css: "#bfe6ff" },
  { id: "fire", name: "FUEGO", desc: "Un aro de llamas que crece con tu potencia.", color: 16738858, css: "#ffbc55" },
  { id: "energy", name: "ENERG\xCDA", desc: "Un aro de energ\xEDa azul con destellos.", color: 3120127, css: "#8fd0ff" },
  { id: "hielo", name: "HIELO", desc: "Un aro helado con cristales y copos de nieve.", color: 6938623, css: "#b8f2ff" },
  { id: "light", name: "RAYO", desc: "Un aro dorado recorrido por descargas el\xE9ctricas.", color: 16762158, css: "#ffe37a" },
  { id: "wild", name: "VIENTO", desc: "Un torbellino verde de viento y hojas.", color: 6874399, css: "#b6ff63" },
  { id: "tulip", name: "TULIP\xC1N", desc: "Tulipanes y p\xE9talos que giran a tu alrededor.", color: 16748484, css: "#ffc2dd" },
  { id: "shadow", name: "SOMBRA", desc: "Un aro violeta envuelto en energ\xEDa oscura.", color: 10898687, css: "#d19bff" },
  { id: "luz", name: "LUZ", desc: "Un aro dorado de energ\xEDa luminosa.", color: 16766571, css: "#fff0ae" },
  { id: "glitch", name: "GLITCH", desc: "Un aro digital con destellos corruptos.", color: 3204812, css: "#93fff3" },
  // (09-12-2026, usuario) ARENA: ÉPICO
  { id: "arena", name: "ARENA", desc: "Un torbellino de arena dorada con piedritas y polvo.", color: 14723392, css: "#f6dc9a" },
  { id: "time", name: "TIEMPO", desc: "Un reloj de energ\xEDa que se expande y se disipa.", color: 16758834, css: "#ffe19a" },
  // (09-12-2026, usuario) dos LEGENDARIOS más, que sobresalen del resto
  { id: "volcan", name: "VOLC\xC1N", desc: "El suelo se agrieta y brota lava con rocas encendidas.", color: 16734746, css: "#ffb070" },
  { id: "galaxia", name: "GALAXIA", desc: "Un remolino c\xF3smico con un agujero negro bajo tus pies.", color: 10116351, css: "#d7bfff" }
];
var IDS4 = new Set(CHARGE_FX.map((c) => c.id));
var DEFAULT_BY_SKIN2 = {};
function isChargeFx(v) {
  return typeof v === "string" && IDS4.has(v);
}
function chargeFxOf(chosen, skin) {
  if (isChargeFx(chosen)) return chosen;
  return skin && DEFAULT_BY_SKIN2[skin] || "classic";
}
function chargeFxOwned(owned, id2, skin) {
  return id2 === "classic" || owned.includes(`charge:${id2}`) || chargeFxOf(void 0, skin) === id2;
}

// src/domain/smashPowers.ts
var SMASH_POWERS = [
  // (24-11-2026, usuario) DEFAULT: el inicial de todos. Brillo blanco suave, sin partículas grandes; aturde igual que los otros.
  { id: "default", name: "DEFAULT", ball: "SMASH DEFAULT", desc: "Pelota con un brillo blanco. Si el rival la toca, sale despedido.", color: 14674175, css: "#eef4ff" },
  { id: "fire", name: "FUEGO", ball: "SMASH DE FUEGO", desc: "Bola de fuego con humo oscuro. Si el rival la toca, sale despedido.", color: 16738858, css: "#ffbc55" },
  { id: "ice", name: "HIELO", ball: "SMASH DE HIELO", desc: "Pelota helada con bruma de escarcha y cristales. Si el rival la toca, sale despedido.", color: 4569343, css: "#9fe2ff" },
  { id: "wind", name: "VIENTO", ball: "SMASH DE VIENTO", desc: "Pelota envuelta en un torbellino verde que deja r\xE1fagas. Si el rival la toca, sale despedido.", color: 4183690, css: "#9cf5c2" },
  { id: "lightning", name: "RAYO", ball: "SMASH DE RAYO", desc: "Pelota cargada de electricidad que suelta chispas. Si el rival la toca, sale despedido.", color: 16765503, css: "#ffe36b" },
  // (14-11-2026) nuevos
  { id: "shadow", name: "SOMBRA", ball: "SMASH DE SOMBRA", desc: "Esfera oscura envuelta en humo negro y llamas moradas. Si el rival la toca, sale despedido.", color: 10178047, css: "#c9a3ff" },
  // (12-11-2026) LUZ (antes ESTRELLA): luz pura, sin estrellas. El id guardado cambió de 'star' a 'light' (domain/migrate.ts lo convierte)
  { id: "light", name: "LUZ", ball: "SMASH DE LUZ", desc: "Esfera de luz pura que deslumbra con rayos y destellos. Si el rival la toca, sale despedido.", color: 16773296, css: "#fff6cc" },
  // (17-11-2026) COMETA (ÉPICA, decisión del usuario): la pelota cae envuelta en un meteorito con cola de fuego azul y estrellas; al impactar deja un
  // cráter con estrellas y un destello. Solo visual: el golpe es el mismo.
  { id: "comet", name: "COMETA", ball: "SMASH COMETA", desc: "Un meteorito con cola de fuego azul y estrellas. Al impactar deja un cr\xE1ter. Si el rival lo toca, sale despedido.", color: 5213695, css: "#9cc4ff" },
  { id: "prism", name: "PRISMA", ball: "SMASH PRISMA", desc: "Un cristal giratorio envuelve la pelota. En el primer bote deja una huella luminosa y al alcanzar al rival se abre en dos abanicos de fragmentos.", color: 11300095, css: "#e1bbff" },
  { id: "paint", name: "PINTURA", ball: "SMASH PINTURA", desc: "La pelota viaja envuelta en pintura fucsia y amarilla. Salpica la cancha al botar y se abre en dos brochazos al alcanzar al rival.", color: 16727707, css: "#ff9dd2" },
  // (10-12-2026, usuario) PIXEL (ÉPICA): la pelota en pixel art de 8 bits con estela de cuadraditos; bote y golpe al rival en píxeles, con un "K.O."
  // (hojas de Codex: art/especiales/pixel.png, impacto-pixel-suelo.png, impacto-pixel-rival.png). Solo visual: el golpe es el mismo.
  { id: "pixel", name: "PIXEL", ball: "SMASH PIXEL", desc: "La pelota se vuelve pixel art de 8 bits con una estela de cuadraditos y estalla con un K.O. de videojuego retro. Si el rival la toca, sale despedido.", color: 16726992, css: "#ffb3ee" },
  { id: "girasol", name: "GIRASOL", ball: "SMASH GIRASOL", desc: "Una flor dorada acompa\xF1a la pelota y deja p\xE9talos al volar. Al impactar florece un girasol m\xE1s peque\xF1o que el de una ulti.", color: 16104744, css: "#ffe27a" },
  // (18-11-2026) DRAGÓN (LEGENDARIA, decisión del usuario): al cargarlo un DRAGÓN gigante de fuego se alza detrás del jugador y ruge (cinemática
  // propia); la pelota vuela como la cabeza de un dragón con su cuerpo serpenteando detrás y al impactar ruge una llamarada. Solo visual.
  { id: "dragon", name: "DRAG\xD3N", ball: "SMASH DRAG\xD3N", desc: "Un drag\xF3n de fuego se alza detr\xE1s de ti y la pelota vuela como su cabeza. Al impactar, ruge una llamarada y quema la cancha. Si el rival lo toca, sale despedido.", color: 16726814, css: "#ff9a6a" },
  // (09-12-2026, usuario) LAVA (LEGENDARIA): pelota envuelta en lava viva con corteza de roca (hoja de 8 cuadros); impacto y bote propios pendientes
  { id: "lava", name: "LAVA", ball: "SMASH LAVA", desc: "La pelota vuela envuelta en lava viva y roca ardiente, soltando gotas de magma. Si el rival la toca, sale despedido.", color: 16734746, css: "#ffb070" },
  { id: "kraken", name: "KRAKEN", ball: "SMASH KRAKEN", desc: "Tent\xE1culos de agua envuelven la pelota, que deja espuma al volar y un remolino al impactar. Si el rival la toca, sale despedido.", color: 1493994, css: "#9ff8ff" }
];
var IDS5 = new Set(SMASH_POWERS.map((p) => p.id));
function isSmashPower(v) {
  return typeof v === "string" && IDS5.has(v);
}
function smashOwned(owned, id2) {
  return id2 === "default" || owned.includes(`smash:${id2}`);
}

// src/domain/defensivePowers.ts
var DEFENSIVE_POWERS = [
  { id: "dash", name: "DASH", desc: "Sprint explosivo hasta donde llegar\xE1 la pelota.", color: 9403647, css: "#cfc6ff" },
  { id: "blink", name: "DESTELLO", desc: "Te teletransportas hasta la pelota en un destello y devuelves con un rev\xE9s.", color: 4577791, css: "#9fecff" },
  // (Claude, 11-11-2026) los dos nuevos: también te dejan en el punto de la pelota y aseguran la devolución
  { id: "shadow", name: "SOMBRA", desc: "Un clon de sombra corre hasta la pelota y cambias tu lugar con \xE9l para devolverla.", color: 10120191, css: "#d4bfff" },
  { id: "jump", name: "SUPERSALTO", desc: "Un salto enorme hasta la pelota: caes con una onda de choque y la devuelves.", color: 16751165, css: "#ffd0a0" },
  // (12-11-2026) PATINAJE (cambio 985: la VOLTERETA se quitó): lo mismo (te dejan en la pelota y devuelves) con otro movimiento, como una skin
  { id: "skate", name: "PATINAJE", desc: "Patinas hasta la pelota dejando un camino de hielo que se derrite.", color: 10935551, css: "#e6f7ff" },
  // (18-11-2026) RELÁMPAGO: DEFENSIVO ÉPICO (solo dinero real)
  { id: "lightning", name: "REL\xC1MPAGO", desc: "Te vuelves azul ne\xF3n y te conviertes en un rayo que llega a la pelota dejando una estela de rayos en el suelo; devuelves con un rev\xE9s.", color: 3120127, css: "#bfe3ff" },
  // (12-12-2026) ALAS DE FUEGO: junto a RELÁMPAGO en el selector.
  { id: "wings", name: "ALAS DE FUEGO", desc: "Te salen alas de fuego y vuelas en arco hasta la pelota soltando plumas encendidas; caes con una explosi\xF3n de fuego y la devuelves.", color: 16742938, css: "#ffd0a0" },
  // (18-11-2026) DEFENSIVO LEGENDARIO (precio de toda legendaria). (09-12-2026, usuario) METEORO reemplaza a TIEMPO LENTO: mismo id ('slowmo', no se
  // cambia nunca: lo comprado se conserva), otro nombre y otro movimiento (fx/meteorFx.ts)
  {
    id: "slowmo",
    name: "IMPACTO",
    /* (14-12-2026, usuario) antes METEORO (id y movimiento no cambian) */
    desc: "Saltas alt\xEDsimo y caes sobre la pelota envuelto en fuego: el impacto sacude la cancha y la devuelves.",
    color: 16738842,
    css: "#ffc59a"
  },
  { id: "flash", name: "SAMURAI", desc: "Congela la jugada, envuelve la pelota con un c\xEDrculo de luz y reaparece para devolverla de rev\xE9s.", color: 15322367, css: "#f6eaff" },
  // (usuario) EMBESTIDA: DEFENSIVO ÉPICO del PERRO (id fijo 'perro'; hojas perro-dash y perro-embestida). Solo en MASCOTAS
  { id: "perro", name: "EMBESTIDA", desc: "Se congela la jugada: James corre hasta la pelota y la devuelve de un coletazo.", color: 16757575, css: "#ffd9a0", pet: "perro" },
  // (09-12-2026, usuario) COLETAZO: DEFENSIVO ÉPICO de FLACA (id fijo 'flaca'; hojas flaca-dash y flaca-coletazo). Solo en MASCOTAS
  { id: "flaca", name: "COLETAZO", desc: "Se congela la jugada: Flaca corre hasta la pelota y la devuelve de un coletazo.", color: 16757575, css: "#ffd9a0", pet: "flaca" },
  // (09-12-2026, usuario) COLETAZO de GORDA (id fijo 'gorda'; hojas gorda-dash y gorda-coletazo). Solo en MASCOTAS
  { id: "gorda", name: "COLETAZO", desc: "Se congela la jugada: Gorda corre hasta la pelota y la devuelve de un coletazo.", color: 16757575, css: "#ffd9a0", pet: "gorda" },
  { id: "oddie", name: "COLETAZO", desc: "Se congela la jugada: Oddie corre hasta la pelota y la devuelve de un coletazo.", color: 16757575, css: "#ffd9a0", pet: "oddie" }
];
var PET_DEFENSIVE = { perro: "perro", flaca: "flaca", gorda: "gorda", oddie: "oddie" };
var IDS6 = new Set(DEFENSIVE_POWERS.map((p) => p.id));
function isDefensivePower(v) {
  return typeof v === "string" && IDS6.has(v);
}
function defensiveOwned(owned, id2) {
  return id2 === "dash" || owned.includes(`defensive:${id2}`);
}

// src/characters/catalog.ts
var GUS = { id: "gus", name: "Gus" };
var CATALOG = [
  { id: "nxo", name: "Nxo", sex: "m", sheets: { back: "nxo", front: "nxo-front" } },
  { id: "mai", name: "Mai", sex: "f", sheets: { back: "mai", front: "mai-front" } },
  { id: "mat", name: "Mat", sex: "m", sheets: { back: "mat", front: "mat-front" } },
  { id: "isa", name: "Isa", sex: "f", sheets: { back: "isa", front: "isa-front" } },
  { id: "jun", name: "Jun", sex: "m", sheets: { back: "jun", front: "jun-front" } },
  { id: "net", name: "Net", sex: "f", sheets: { back: "net", front: "net-front" } },
  { id: "zac", name: "Zac", sex: "m", sheets: { back: "zac", front: "zac-front" } },
  { id: "flo", name: "Flo", sex: "f", sheets: { back: "flo", front: "flo-front" } },
  { id: "rin", name: "Rin", sex: "f", sheets: { back: "rin", front: "rin-front" } },
  { ...GUS, sex: "m", sheets: { back: "gus", front: "gus-front" } }
];
var RIVALS = CATALOG.filter((skin) => skin.sheets.front);
function skinById(id2) {
  return CATALOG.find((s) => s.id === id2) ?? CATALOG[0];
}

// src/domain/rankedBots.ts
var BOTS = {
  /** nivel de los bots: entre el de desbloqueo y este */
  maxLevel: 20,
  // = MAX_LEVEL (config.ts)
  /** tope del neto: fracción de la meta (120 %) */
  maxFrac: 1.2,
  /** cuántos bots alcanzan la meta cada semana (mín, máx; se sortea por liga y semana) */
  reach: [0, 6],
  /** perfiles: reparto (suma 1), neto final como fracción de la meta y días activos */
  profiles: {
    pro: { share: 0.08, frac: [0.85, 1.2], days: [6, 7] },
    competitive: { share: 0.2, frac: [0.55, 0.95], days: [5, 7] },
    casual: { share: 0.35, frac: [0.2, 0.6], days: [3, 5] },
    low: { share: 0.25, frac: [0, 0.25], days: [1, 3] },
    irregular: { share: 0.12, frac: [-0.1, 0.8], days: [2, 5] }
  },
  /** de los que no alcanzan la meta: tope (fracción) para que el número de los que llegan sea exacto */
  belowFrac: 0.97
};
var AVATAR_COLORS = [3832831, 16731998, 6478133, 16761902, 11561983, 3662079, 16747069, 16740296];
var PRE = ["Volea", "Saque", "Drop", "Lob", "Smash", "Topspin", "Slice", "Ace", "Net", "Rally", "Break", "Deuce", "Set", "Spin", "Match", "Grip"];
var SUF = ["Rex", "Zor", "Kai", "Nova", "Vex", "Lux", "Max", "Rio", "Pix", "Ozo", "Fox", "Yuk", "Taz", "Jet", "Bly", "Kip"];
var DAY = 864e5;
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var lerp = (a, b, t) => a + (b - a) * t;
var between = (r, lo, hi) => Math.floor(lerp(lo, hi + 1, r()));
function shuffle(arr, r) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function botGoal(id2) {
  const l = league(id2);
  return l.target ?? l.entry * 30;
}
function weekStartMs(week) {
  const [y, m, d] = week.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
function simulateWeek(r, profile, finalFrac, goal, entry) {
  const cfg = BOTS.profiles[profile];
  const finalNet = Math.round(finalFrac * goal / entry);
  const active = between(r, cfg.days[0], cfg.days[1]);
  const days = shuffle([0, 1, 2, 3, 4, 5, 6], r).slice(0, active).sort((a, b) => a - b);
  const w = days.map(() => Math.pow(r(), 1.4) + 0.05);
  if (days.length > 1 && r() < 0.6) w[Math.floor(r() * w.length)] *= 2.2;
  const sum = w.reduce((a, b) => a + b, 0);
  const steps = new Array(7).fill(0);
  let acc = 0;
  days.forEach((d, i) => {
    const share = i === days.length - 1 ? finalNet - acc : Math.round(finalNet * w[i] / sum);
    steps[d] = share;
    acc += share;
  });
  if (days.length > 1) {
    for (let k = 0; k < days.length; k++) {
      if (r() < (profile === "irregular" ? 0.45 : 0.2)) {
        const dip = between(r, 1, Math.max(1, Math.round(Math.abs(finalNet) * 0.12) + 1));
        const other = days[(k + 1 + Math.floor(r() * (days.length - 1))) % days.length];
        steps[days[k]] -= dip;
        steps[other] += dip;
      }
    }
  }
  const cap2 = Math.floor(BOTS.maxFrac * goal / entry);
  const net = [];
  const wins = [];
  const losses = [];
  let n = 0;
  let wv = 0;
  let lv = 0;
  for (let d = 0; d < 7; d++) {
    const before = n;
    n = Math.min(cap2, n + steps[d]);
    const dn = n - before;
    if (steps[d] !== 0 || days.includes(d)) {
      const extra = between(r, 0, 4);
      const m = Math.abs(dn) + 2 * extra;
      wv += (m + dn) / 2;
      lv += (m - dn) / 2;
    }
    net.push(Math.max(0, n) * entry);
    wins.push(wv);
    losses.push(lv);
  }
  return { net, wins, losses };
}
function botsFor(id2, clock, realPlayers = 1, econ) {
  const count = Math.max(0, RANKED.tableSize - Math.max(0, realPlayers));
  if (!count || !clock.week) return [];
  const goal = econ ? econ.goal : botGoal(id2);
  const entry = econ ? econ.entry : league(id2).entry;
  const tag = econ ? `${econ.tag}:` : "";
  const day = Math.min(6, Math.max(0, Math.floor(clock.day)));
  const week = rng(hash(`cohort:${tag}${id2}:${clock.week}`));
  const reach = Math.min(count, between(week, BOTS.reach[0], BOTS.reach[1]));
  const order = shuffle(Array.from({ length: count }, (_, i) => i), week);
  const reachers = new Set(order.slice(0, reach));
  const profiles = Object.keys(BOTS.profiles);
  const t0 = weekStartMs(clock.week);
  const out = [];
  for (let i = 0; i < count; i++) {
    const r = rng(hash(`bot:${tag}${id2}:${clock.week}:${i}`));
    const name = `${PRE[Math.floor(r() * PRE.length)]}${SUF[Math.floor(r() * SUF.length)]}${Math.floor(r() * 90 + 10)}`;
    const skin = r() < 0.5 ? "nxo" : "mai";
    const color = AVATAR_COLORS[Math.floor(r() * AVATAR_COLORS.length)];
    const level2 = Math.floor(lerp(RANKED.unlockLevel, BOTS.maxLevel + 1, r()));
    let profile = "irregular";
    if (reachers.has(i)) profile = "pro";
    else {
      let x = r();
      for (const p of profiles) {
        x -= BOTS.profiles[p].share;
        if (x < 0) {
          profile = p;
          break;
        }
      }
    }
    const pf = BOTS.profiles[profile];
    const frac = reachers.has(i) ? lerp(1, BOTS.maxFrac, r()) : Math.min(BOTS.belowFrac, lerp(pf.frac[0], pf.frac[1], r()));
    const wk = simulateWeek(r, profile, frac, goal, entry);
    if (reachers.has(i) && wk.net[6] < goal) wk.net[6] = Math.ceil(goal / entry) * entry;
    out.push({
      id: `bot:${tag}${id2}:${clock.week}:${i}`,
      name,
      bot: true,
      level: level2,
      coins: wk.net[day],
      wins: wk.wins[day],
      losses: wk.losses[day],
      // "hora" en que llegó a esa puntuación: dentro del día visible (estable)
      // (sin partidas aún: 0, así un real con el mismo neto queda delante)
      reachedAt: wk.wins[day] + wk.losses[day] > 0 ? t0 + day * DAY + Math.floor(r() * DAY) : 0,
      avatar: { skin, color }
    });
  }
  return out;
}
function compareEntries(a, b) {
  return b.coins - a.coins || b.wins - a.wins || a.losses - b.losses || (a.reachedAt || Number.MAX_SAFE_INTEGER) - (b.reachedAt || Number.MAX_SAFE_INTEGER) || Number(a.bot) - Number(b.bot) || a.id.localeCompare(b.id);
}
function buildBoard(id2, clock, real, econ) {
  const target = econ ? econ.target : league(id2).target;
  const entry = econ ? econ.entry : league(id2).entry;
  const over = target != null ? real.filter((e) => e.coins >= target) : [];
  const bestReal = over.length ? Math.max(...over.map((e) => e.coins)) : null;
  const bots = botsFor(id2, clock, real.length, econ).map((b) => bestReal != null && b.coins >= bestReal ? { ...b, coins: bestReal - entry } : b);
  const rows = [...bots, ...real];
  rows.sort(compareEntries);
  return rows.slice(0, Math.max(RANKED.tableSize, real.length)).map((e, i) => ({ ...e, position: i + 1 }));
}
var GLOBAL_BOTS = {
  /** saldo del más rico y del más pobre el día de inicio (reparto exponencial entre ambos) */
  top: 38e4,
  bottom: 1800,
  /** inicio de la simulación: desde aquí crecen sus saldos día a día */
  epoch: Date.UTC(2026, 10, 1),
  /** crecimiento medio por día (0,4 %) y variación diaria (±3 %) */
  growth: 4e-3,
  wobble: 0.03
};
function prizePosition(board, playerId) {
  const rows = RANKED.botsCountForPositionPrizes ? board : board.filter((e) => !e.bot);
  const i = rows.findIndex((e) => e.id === playerId);
  return i < 0 ? null : i + 1;
}

// src/domain/riskMode.ts
var RISK_MODE = {
  /** 10 minutos exactos */
  durationMs: 10 * 6e4,
  multiplier: 2
};
var DAY2 = 864e5;
var utcOfDay = (id2) => {
  const [y, m, d] = id2.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
var dayIdOf = (t) => new Date(t).toISOString().slice(0, 10);
function riskWeekAt(ms) {
  const t = utcOfDay(cycleIdAt(ms));
  return dayIdOf(t - (new Date(t).getUTCDay() + 6) % 7 * DAY2);
}
var isRiskDay = (ms) => new Date(utcOfDay(cycleIdAt(ms))).getUTCDay() === 1;
function riskStatus(st, now) {
  if (st && st.activatedAt > 0 && isRiskDay(st.activatedAt) && st.week === riskWeekAt(st.activatedAt)) {
    const endsAt = st.activatedAt + RISK_MODE.durationMs;
    if (now >= st.activatedAt && now < endsAt) return { phase: "active", multiplier: RISK_MODE.multiplier, msLeft: endsAt - now, endsAt };
    if (st.week === riskWeekAt(now)) return { phase: isRiskDay(now) ? "used" : "closed", multiplier: 1, msLeft: 0, endsAt };
  }
  return { phase: isRiskDay(now) ? "available" : "closed", multiplier: 1, msLeft: 0, endsAt: null };
}
function sanitizeRisk(raw) {
  if (!raw || typeof raw !== "object") return null;
  const o = raw;
  if (typeof o.week !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.week)) return null;
  if (typeof o.activatedAt !== "number" || !Number.isFinite(o.activatedAt) || o.activatedAt <= 0) return null;
  return { week: o.week, activatedAt: Math.floor(o.activatedAt) };
}

// src/domain/earnings.ts
var EARN_ORIGINS = ["pase", "ruleta", "cofre", "premio_diario", "tienda", "liga_1v1", "liga_2v2", "maestria", "amigos"];
var newEarned = () => ({ coins: 0, coins2v2: 0, cash: 0, rays: 0, items: 0, times: 0 });
var up = (a, b) => Number.isFinite(a) && Number.isFinite(b) && a > b ? Math.floor(a - b) : 0;
function tally(before, r, origin) {
  const res = r;
  if (!res || res.ok === false || !res.state || res.state === before) return r;
  const s = res.state;
  const had = new Set(before.owned);
  const d = {
    coins: up(s.coins, before.coins),
    coins2v2: up(s.coins2v2 ?? 0, before.coins2v2 ?? 0),
    cash: up(s.gems, before.gems),
    rays: up(s.zone.rays, before.zone.rays),
    items: s.owned.filter((i) => !had.has(i)).length,
    times: 1
  };
  if (!d.coins && !d.coins2v2 && !d.cash && !d.rays && !d.items) return r;
  const e = s.earned?.[origin] ?? newEarned();
  const sum = { coins: e.coins + d.coins, coins2v2: e.coins2v2 + d.coins2v2, cash: e.cash + d.cash, rays: e.rays + d.rays, items: e.items + d.items, times: e.times + 1 };
  return { ...r, state: { ...s, earned: { ...s.earned, [origin]: sum } } };
}
function sanitizeEarned(raw) {
  if (!raw || typeof raw !== "object") return void 0;
  const out = {};
  const n = (v) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
  for (const o of EARN_ORIGINS) {
    const x = raw[o];
    if (!x || typeof x !== "object") continue;
    out[o] = { coins: n(x.coins), coins2v2: n(x.coins2v2), cash: n(x.cash), rays: n(x.rays), items: n(x.items), times: n(x.times) };
  }
  return Object.keys(out).length ? out : void 0;
}
function mergeEarned(a, b) {
  const out = {};
  for (const o of EARN_ORIGINS) {
    const x = a?.[o];
    const y = b?.[o];
    if (!x && !y) continue;
    const p = x ?? newEarned();
    const q = y ?? newEarned();
    out[o] = { coins: Math.max(p.coins, q.coins), coins2v2: Math.max(p.coins2v2, q.coins2v2), cash: Math.max(p.cash, q.cash), rays: Math.max(p.rays, q.rays), items: Math.max(p.items, q.items), times: Math.max(p.times, q.times) };
  }
  return Object.keys(out).length ? out : void 0;
}

// src/domain/ranked.ts
var ME = "me";
var DAY3 = 864e5;
var parseDay = (id2) => {
  const [y, m, d] = id2.split("-").map(Number);
  return { y, m, d };
};
var dayId = (t) => {
  const x = new Date(t);
  return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, "0")}-${String(x.getUTCDate()).padStart(2, "0")}`;
};
function weekOfDay(day) {
  const { y, m, d } = parseDay(day);
  const t = Date.UTC(y, m - 1, d);
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  return dayId(t - dow * DAY3);
}
var weekIdAt = (ms) => weekOfDay(cycleIdAt(ms));
var monthIdAt = (ms) => cycleIdAt(ms).slice(0, 7);
function botClockWeekEnd(week) {
  return { week, day: 6 };
}
function playerEntry(s) {
  return {
    id: ME,
    name: s.name,
    bot: false,
    level: s.level,
    // Ranking Liga: el NETO de la semana (no el saldo)
    coins: s.ranked.weekNet,
    wins: s.ranked.weekWins,
    losses: s.ranked.weekLosses,
    reachedAt: s.ranked.weekReachedAt,
    avatar: { skin: skinById(s.equipped.skin).id, color: 16761902 }
  };
}
function boardFor(s, id2, clock) {
  const real = s.ranked.unlocked && s.ranked.league === id2 ? [playerEntry(s)] : [];
  return buildBoard(id2, clock, real);
}
var fail = (error) => ({ ok: false, error });
function weeklyReward(s, week) {
  const r = s.ranked;
  const eligible = r.weekWins >= RANKED.minWinsForReward;
  const board = boardFor(s, r.league, botClockWeekEnd(week));
  const position = board.find((e) => e.id === ME)?.position ?? null;
  const pp = positionPrize(prizePosition(board, ME));
  const base = league(r.league).weekly;
  return {
    week,
    league: r.league,
    matches: r.weekMatches,
    wins: r.weekWins,
    net: r.weekNet,
    eligible,
    promotedTo: null,
    position,
    coins: eligible ? base.coins + (pp?.coins ?? 0) : 0,
    cash: eligible ? base.cash + (pp?.cash ?? 0) : 0,
    rays: eligible ? 1 : 0,
    positionLabel: pp?.label ?? null,
    claimed: false
  };
}
function syncRanked(s, now) {
  const week = weekIdAt(now);
  const month = monthIdAt(now);
  const r0 = s.ranked;
  if (!r0.unlocked && s.level < RANKED.unlockLevel) return s;
  if (r0.unlocked && r0.week && week <= r0.week && month <= r0.month) return s;
  const n = clonePlayer(s);
  const r = n.ranked;
  if (!r.unlocked) {
    r.unlocked = true;
    r.league = "bronze";
    r.seenLeague = "bronze";
    r.week = week;
    r.month = month;
    return n;
  }
  if (r.week && week > r.week) {
    const reward = r.weekMatches > 0 ? weeklyReward(n, r.week) : null;
    const target = league(r.league).target;
    const nx = nextLeague(r.league);
    if (nx && target != null && r.weekNet >= target) {
      r.league = nx;
      if (LEAGUE_ORDER.indexOf(nx) > LEAGUE_ORDER.indexOf(r.bestLeague ?? "bronze")) r.bestLeague = nx;
      if (reward) reward.promotedTo = nx;
    }
    if (reward) r.rewards.push(reward);
    if (r.rewards.length > 8) r.rewards.splice(0, r.rewards.length - 8);
    r.weekMatches = 0;
    r.weekNet = 0;
    r.weekWins = 0;
    r.weekLosses = 0;
    r.weekReachedAt = 0;
    r.season = newStats();
  }
  if (r.month && month > r.month) {
    r.closedSeason = dayId(Date.parse(`${month}-01T00:00:00Z`) - DAY3).slice(0, 7);
  }
  r.week = week;
  if (month > r.month) r.month = month;
  return n;
}
function enterRanked(s, matchId, bet, now) {
  if (!matchId) return fail("invalid");
  const n03 = syncRanked(s, now);
  const r = n03.ranked;
  if (!r.unlocked) return fail("locked");
  if (!RANKED.bets.includes(bet)) return fail("invalid_bet");
  if (r.pending || r.settled.includes(matchId)) return fail("pending");
  const risk = riskStatus(n03.riskMode, now).multiplier;
  const base = matchStakes(r.league, bet);
  const entry = base.entry * risk;
  const prize = base.prize * risk;
  if (n03.coins < entry) return fail("not_enough_coins");
  const n = clonePlayer(n03);
  n.coins -= entry;
  n.ranked.pending = { matchId, league: r.league, bet, entry, prize, startedAt: now, risk };
  return { ok: true, state: n, entry, prize, risk };
}
function settleRankedRaw(s, matchId, outcome, now, opts = {}) {
  const n03 = syncRanked(s, now);
  const r0 = n03.ranked;
  if (r0.settled.includes(matchId))
    return { ok: true, state: n03, settlement: { outcome, entry: 0, prize: 0, delta: 0, counted: false, league: r0.league, promotedTo: null, duplicate: true, risk: 1 } };
  const p = r0.pending;
  if (!p || p.matchId !== matchId) return fail("not_found");
  const n = clonePlayer(n03);
  const r = n.ranked;
  r.pending = null;
  r.settled.push(matchId);
  if (r.settled.length > RANKED.maxMatchIds) r.settled.shift();
  const forfeit = outcome === "opponent_left";
  const forfeitWin = forfeit && (opts.gamesWon ?? 0) >= 1;
  const win = outcome === "win" || forfeitWin;
  const counted = !forfeit || forfeitWin;
  const prize = outcome === "win" ? p.prize : forfeitWin ? p.entry + Math.floor(p.entry * RANKED.forfeitBonus) : forfeit ? p.entry : 0;
  n.coins += prize;
  r.weekNet = Math.max(0, r.weekNet + prize - p.entry);
  if (counted) {
    r.weekMatches++;
    if (win) r.weekWins++;
    else r.weekLosses++;
    r.weekReachedAt = now;
    for (const st of [r.season, r.total]) {
      if (win) st.wins++;
      else st.losses++;
      st.streak = win ? st.streak + 1 : 0;
      st.bestStreak = Math.max(st.bestStreak, st.streak);
    }
    r.history.unshift({ outcome: win ? "win" : "loss", delta: prize - p.entry, league: p.league, playedAt: now });
    r.history = r.history.slice(0, 20);
  }
  return { ok: true, state: n, settlement: { outcome, entry: p.entry, prize, delta: prize - p.entry, counted, league: r.league, promotedTo: null, duplicate: false, risk: p.risk ?? 1 } };
}
function abandonPending(s, now) {
  const p = s.ranked.pending;
  if (!p) return syncRanked(s, now);
  const res = settleRanked(s, p.matchId, "abandon", now);
  return res.ok ? res.state : s;
}
function claimWeeklyRaw(s, week) {
  const i = s.ranked.rewards.findIndex((w2) => w2.week === week);
  if (i < 0) return fail("not_found");
  const w = s.ranked.rewards[i];
  if (w.claimed) return { ok: true, state: s, reward: w, given: false };
  const n = clonePlayer(s);
  const nw = n.ranked.rewards[i];
  nw.claimed = true;
  if (nw.eligible) {
    n.coins += nw.coins;
    n.gems += nw.cash + weeklyChestCash(nw, false);
    n.zone.rays += nw.rays;
  }
  n.ranked.rewards = n.ranked.rewards.filter((x) => !x.claimed || x.week === week).slice(-8);
  return { ok: true, state: n, reward: nw, given: nw.eligible };
}
function markRankedSeen(s) {
  if (s.ranked.seenLeague === s.ranked.league && !s.ranked.demotion) return s;
  const n = clonePlayer(s);
  n.ranked.seenLeague = n.ranked.league;
  n.ranked.demotion = null;
  return n;
}
var LEAGUES2 = new Set(Object.keys(RANKED.leagues));
var int02 = (v) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
var intAny = (v) => typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : 0;
var leagueOr2 = (v, def2) => typeof v === "string" && LEAGUES2.has(v) ? v : def2;
var statsOf2 = (v) => {
  const o = v && typeof v === "object" ? v : {};
  return { wins: int02(o.wins), losses: int02(o.losses), streak: int02(o.streak), bestStreak: int02(o.bestStreak) };
};
function sanitizeRanked(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  const leagueId = leagueOr2(o.league, "bronze");
  const p = o.pending;
  const pending = p && typeof p === "object" && typeof p.matchId === "string" && p.matchId ? { matchId: p.matchId, league: leagueOr2(p.league, leagueId), bet: int02(p.bet) || 1, entry: int02(p.entry), prize: int02(p.prize), startedAt: int02(p.startedAt), risk: p.risk === 2 ? 2 : 1 } : null;
  const rewards = (Array.isArray(o.rewards) ? o.rewards : []).filter((w) => !!w && typeof w === "object" && typeof w.week === "string").slice(-8).map((w) => ({
    week: w.week,
    league: leagueOr2(w.league, leagueId),
    matches: int02(w.matches),
    wins: int02(w.wins),
    net: intAny(w.net),
    eligible: !!w.eligible,
    promotedTo: typeof w.promotedTo === "string" && LEAGUES2.has(w.promotedTo) ? w.promotedTo : null,
    position: typeof w.position === "number" && w.position > 0 ? Math.floor(w.position) : null,
    coins: int02(w.coins),
    cash: int02(w.cash),
    rays: int02(w.rays),
    positionLabel: typeof w.positionLabel === "string" ? w.positionLabel : null,
    claimed: !!w.claimed
  }));
  const d = o.demotion;
  const history = (Array.isArray(o.history) ? o.history : []).filter((entry) => !!entry && typeof entry === "object").filter((entry) => entry.outcome === "win" || entry.outcome === "loss").map((entry) => ({
    outcome: entry.outcome,
    delta: typeof entry.delta === "number" && Number.isFinite(entry.delta) ? Math.trunc(entry.delta) : 0,
    league: leagueOr2(entry.league, leagueId),
    playedAt: int02(entry.playedAt)
  })).slice(0, 20);
  return {
    unlocked: !!o.unlocked,
    league: leagueId,
    week: typeof o.week === "string" ? o.week : "",
    month: typeof o.month === "string" ? o.month : "",
    ...typeof o.closedSeason === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(o.closedSeason) ? { closedSeason: o.closedSeason } : {},
    weekMatches: int02(o.weekMatches),
    weekNet: Math.max(0, intAny(o.weekNet)),
    // el neto de la liga nunca es negativo
    weekWins: int02(o.weekWins),
    weekLosses: int02(o.weekLosses),
    weekReachedAt: int02(o.weekReachedAt),
    season: statsOf2(o.season),
    total: statsOf2(o.total),
    pending,
    history,
    settled: Array.isArray(o.settled) ? o.settled.filter((x) => typeof x === "string").slice(-RANKED.maxMatchIds) : [],
    rewards,
    seenLeague: leagueOr2(o.seenLeague, leagueId),
    // la mejor liga nunca es menor que la actual
    bestLeague: ((b) => LEAGUE_ORDER.indexOf(b) >= LEAGUE_ORDER.indexOf(leagueId) ? b : leagueId)(leagueOr2(o.bestLeague, leagueId)),
    demotion: d && typeof d === "object" ? { from: leagueOr2(d.from, leagueId), to: leagueOr2(d.to, leagueId), coinsCut: int02(d.coinsCut) } : null
  };
}
function settleRanked(...a) {
  return tally(a[0], settleRankedRaw(...a), "liga_1v1");
}
function claimWeekly(...a) {
  return tally(a[0], claimWeeklyRaw(...a), "liga_1v1");
}

// src/domain/coins2v2.ts
var COINS_2V2 = {
  win: 30,
  loss: 15,
  surrender: 30
};
var delta2v2 = (r, bet = 1) => bet * (r === "win" ? COINS_2V2.win : r === "loss" ? -COINS_2V2.loss : -COINS_2V2.surrender);
var BETS_2V2 = [1, 2];
function stakes2v2(coins2) {
  return BETS_2V2.map((bet) => ({ bet, risk: COINS_2V2.loss * bet, prize: COINS_2V2.win * bet, affordable: bet === 1 || coins2 >= COINS_2V2.loss * bet }));
}
var effectiveBet2v2 = (coins2, wanted) => stakes2v2(coins2).find((s) => s.bet === wanted && s.affordable)?.bet ?? 1;
function apply2v2ResultRaw(s, r, wantedBet = 1) {
  const before = Math.max(0, Math.floor(s.coins2v2 ?? 0));
  const bet = effectiveBet2v2(before, wantedBet);
  const after = Math.max(0, before + delta2v2(r, bet));
  const n = clonePlayer(s);
  if (after > 0) n.coins2v2 = after;
  else delete n.coins2v2;
  return { state: n, before, after, delta: after - before, bet };
}
function addCoins2v2(s, amount) {
  const n = clonePlayer(s);
  n.coins2v2 = Math.max(0, Math.floor(n.coins2v2 ?? 0)) + Math.max(0, Math.floor(amount));
  return n;
}
function sanitizeCoins2v2(raw) {
  return typeof raw === "number" && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : void 0;
}
function apply2v2Result(...a) {
  return tally(a[0], apply2v2ResultRaw(...a), "liga_2v2");
}

// src/domain/league2v2.ts
var RANK_2V2 = [
  { id: "bronze", from: 0 },
  { id: "silver", from: 150 },
  { id: "gold", from: 400 },
  { id: "platinum", from: 800 },
  { id: "diamond", from: 1400 },
  { id: "challenger", from: 2200 }
];
var LEAGUE_2V2 = {
  minWinsForReward: 3,
  step: 30,
  rays: 1,
  leagues: {
    bronze: { target: 300, goal: 300, weekly: { coins: 60, cash: 0 } },
    silver: { target: 450, goal: 450, weekly: { coins: 90, cash: 5 } },
    gold: { target: 650, goal: 650, weekly: { coins: 120, cash: 10 } },
    platinum: { target: 900, goal: 900, weekly: { coins: 160, cash: 15 } },
    diamond: { target: 1200, goal: 1200, weekly: { coins: 220, cash: 25 } },
    challenger: { target: null, goal: 1500, weekly: { coins: 300, cash: 40 } }
  }
};
var league2v2Economy = (id2) => LEAGUE_2V2.leagues[id2];
var boardEcon = (id2) => ({ goal: LEAGUE_2V2.leagues[id2].goal, entry: LEAGUE_2V2.step, target: LEAGUE_2V2.leagues[id2].target, tag: "2v2" });
function rank2v2(total) {
  let i = 0;
  for (let k = 0; k < RANK_2V2.length; k++) if (total >= RANK_2V2[k].from) i = k;
  return { ...RANK_2V2[i], next: RANK_2V2[i + 1] ?? null };
}
var coinsOf = (s) => Math.max(0, Math.floor(s.coins2v2 ?? 0));
var league2v2Of = (s) => s.league2v2?.league ?? rank2v2(coinsOf(s)).id;
function bestLeague2v2(s) {
  const l = s.league2v2;
  if (!l) return league2v2Of(s);
  return LEAGUE_ORDER.indexOf(l.league) > LEAGUE_ORDER.indexOf(l.bestLeague) ? l.league : l.bestLeague;
}
function playerEntry2(s, l) {
  return {
    id: ME,
    name: s.name,
    bot: false,
    level: s.level,
    coins: l.weekNet,
    wins: l.weekWins,
    losses: l.weekLosses,
    reachedAt: l.weekReachedAt,
    avatar: { skin: skinById(s.equipped.skin).id, color: 16761902 }
  };
}
function board2v2(s, l, clock) {
  return buildBoard(l.league, clock, [playerEntry2(s, l)], boardEcon(l.league));
}
function weeklyReward2(s, l, week) {
  const eligible = l.weekWins >= LEAGUE_2V2.minWinsForReward;
  const position = board2v2(s, l, botClockWeekEnd(week)).find((e) => e.id === ME)?.position ?? null;
  const base = league2v2Economy(l.league).weekly;
  return {
    week,
    league: l.league,
    matches: l.weekMatches,
    wins: l.weekWins,
    net: l.weekNet,
    eligible,
    promotedTo: null,
    position,
    coins: eligible ? base.coins : 0,
    cash: eligible ? base.cash : 0,
    rays: eligible ? LEAGUE_2V2.rays : 0,
    positionLabel: null,
    claimed: false
  };
}
function syncLeague2v2(s, now) {
  const week = weekIdAt(now);
  if (s.league2v2 && week <= s.league2v2.week) return s;
  const n = clonePlayer(s);
  if (!n.league2v2) {
    n.league2v2 = newLeague2v2State(rank2v2(coinsOf(n)).id);
    n.league2v2.week = week;
    return n;
  }
  const l = n.league2v2;
  if (l.week && week > l.week) {
    const reward = l.weekMatches > 0 ? weeklyReward2(n, l, l.week) : null;
    const target = league2v2Economy(l.league).target;
    const nx = nextLeague(l.league);
    if (nx && target != null && l.weekNet >= target) {
      l.league = nx;
      if (LEAGUE_ORDER.indexOf(nx) > LEAGUE_ORDER.indexOf(l.bestLeague)) l.bestLeague = nx;
      if (reward) reward.promotedTo = nx;
    }
    if (reward) l.rewards.push(reward);
    if (l.rewards.length > 8) l.rewards.splice(0, l.rewards.length - 8);
    l.weekMatches = 0;
    l.weekNet = 0;
    l.weekWins = 0;
    l.weekLosses = 0;
    l.weekReachedAt = 0;
    l.season = newStats();
  }
  l.week = week;
  return n;
}
function recordMatch2v2(s, now, win, delta) {
  if (s.level < RANKED.unlockLevel) return s;
  const synced = syncLeague2v2(s, now);
  const n = synced === s ? clonePlayer(s) : synced;
  const l = n.league2v2;
  l.weekMatches += 1;
  l.weekNet = Math.max(0, l.weekNet + Math.trunc(delta));
  l.weekReachedAt = now;
  for (const st of [l.season, l.total]) {
    if (win) {
      st.wins += 1;
      st.streak += 1;
      st.bestStreak = Math.max(st.bestStreak, st.streak);
    } else {
      st.losses += 1;
      st.streak = 0;
    }
  }
  if (win) l.weekWins += 1;
  else l.weekLosses += 1;
  return n;
}
function claimWeekly2v2Raw(s, week) {
  const i = s.league2v2?.rewards.findIndex((w2) => w2.week === week) ?? -1;
  if (!s.league2v2 || i < 0) return { ok: false, error: "not_found" };
  const w = s.league2v2.rewards[i];
  if (w.claimed) return { ok: true, state: s, reward: w, given: false };
  let n = clonePlayer(s);
  const nw = n.league2v2.rewards[i];
  nw.claimed = true;
  if (nw.eligible) {
    n = addCoins2v2(n, nw.coins);
    n.gems += nw.cash + weeklyChestCash(nw, true);
    n.zone.rays += nw.rays;
  }
  n.league2v2.rewards = n.league2v2.rewards.filter((x) => !x.claimed || x.week === week).slice(-8);
  return { ok: true, state: n, reward: nw, given: nw.eligible };
}
function markLeague2v2Seen(s) {
  const l = s.league2v2;
  if (!l || l.seenLeague === l.league) return s;
  const n = clonePlayer(s);
  n.league2v2.seenLeague = n.league2v2.league;
  return n;
}
function claimWeekly2v2(...a) {
  return tally(a[0], claimWeekly2v2Raw(...a), "liga_2v2");
}

// src/domain/profileFrames.ts
var FRAME_IDS = [...LEAGUE_ORDER];
function bestLeague(s) {
  const r = s.ranked;
  const best = r.bestLeague ?? r.league;
  return LEAGUE_ORDER.indexOf(r.league) > LEAGUE_ORDER.indexOf(best) ? r.league : best;
}
var isFrameId = (v) => typeof v === "string" && LEAGUE_ORDER.includes(v);

// src/domain/pets.ts
var FREE_PET = "perro";
function petOwned(s, id2) {
  return id2 === FREE_PET || s.owned.includes(`mascota:${id2}`);
}
var PETS_UNLOCK_LEAGUE = "silver";
var reached = (l) => LEAGUE_ORDER.indexOf(l) >= LEAGUE_ORDER.indexOf(PETS_UNLOCK_LEAGUE);
function petsLeagueReached(s) {
  return reached(bestLeague(s)) || reached(bestLeague2v2(s));
}
function petsUnlocked(s) {
  return s.petsUnlocked === true || petsLeagueReached(s);
}
function syncPetsUnlock(s) {
  if (s.petsUnlocked === true || !petsLeagueReached(s)) return s;
  const n = clonePlayer(s);
  n.petsUnlocked = true;
  return n;
}

// src/domain/emotes.ts
var EMOTES = ["happy", "cool", "wow", "cry", "furious", "laugh2", "nervous", "heartbreak", "shades", "treasure"];
var MAX_EQUIPPED_EMOTES = 6;
var LEGENDARY_EMOTES = ["shades", "treasure"];
var COMMON_EMOTES = ["happy", "cool", "wow", "cry", "furious", "laugh2", "nervous", "heartbreak"];
var EMOTE_ONLY_SKINS = { furious: ["nxo"], laugh2: ["nxo"], nervous: ["nxo"], heartbreak: ["nxo"] };
var hasArt = (kind, skin) => EMOTE_ONLY_SKINS[kind]?.includes(skin) ?? true;
var EMOTE_ART_SKINS = ["nxo", "mai", "mat", "isa", "jun", "net", "zac", "rin", "flo"];
var isEmoteSkin = (skin) => typeof skin === "string" && EMOTE_ART_SKINS.includes(skin);
var emoteItem = (kind, skin) => `emote:${kind}:${skin}`;
var legendaryEmoteItem = (kind, skin) => `emote:${kind}:${skin}`;
var EMOTE_VARIANTS = EMOTE_ART_SKINS.flatMap((skin) => EMOTES.filter((kind) => hasArt(kind, skin)).map((kind) => ({ skin, kind, item: emoteItem(kind, skin) })));
var COMMON_EMOTE_VARIANTS = EMOTE_VARIANTS.filter(({ kind }) => !isLegendaryEmote(kind));
var LEGENDARY_EMOTE_VARIANTS = EMOTE_ART_SKINS.flatMap((skin) => LEGENDARY_EMOTES.map((kind) => ({ skin, kind, item: legendaryEmoteItem(kind, skin) })));
var LEGACY_LEGENDARY_EMOTE_ITEMS = {
  "emote:shades": legendaryEmoteItem("shades", "nxo"),
  "emote:treasure": legendaryEmoteItem("treasure", "mai")
};
function legacyCommonEmoteItem(raw, skin) {
  if (typeof raw !== "string" || !raw.startsWith("emote:")) return void 0;
  const kind = raw.slice(6);
  return COMMON_EMOTES.includes(kind) ? emoteItem(kind, isEmoteSkin(skin) ? skin : "nxo") : void 0;
}
function isLegendaryEmote(kind) {
  return kind === "shades" || kind === "treasure";
}
var hasEmoteVariant = (kind, skin) => EMOTE_VARIANTS.some((variant) => variant.skin === skin && variant.kind === kind);
function ownedEmoteVariants(owned) {
  return EMOTE_VARIANTS.filter(({ item }) => owned.includes(item)).map(({ kind, skin }) => ({ kind, skin }));
}
var keyOf = ({ kind, skin }) => `${kind}:${skin}`;
function validSelection(list, owned, fallbackSkin) {
  const available = ownedEmoteVariants(owned);
  const valid = list.flatMap((raw) => {
    if (typeof raw === "string" && EMOTES.includes(raw)) {
      const kind2 = raw;
      const match2 = available.find((emote) => emote.kind === kind2 && emote.skin === fallbackSkin) ?? available.find((emote) => emote.kind === kind2);
      return match2 ? [match2] : [];
    }
    if (!raw || typeof raw !== "object") return [];
    const { kind, skin } = raw;
    if (!EMOTES.includes(kind) || typeof skin !== "string") return [];
    const match = available.find((emote) => emote.kind === kind && emote.skin === skin);
    return match ? [match] : [];
  });
  return [...new Map(valid.map((item) => [keyOf(item), item])).values()].slice(0, MAX_EQUIPPED_EMOTES);
}
function sanitizeEmoteLoadouts(raw, owned) {
  if (!raw || typeof raw !== "object") return void 0;
  const entries = raw;
  const loadouts = {};
  const shared = entries["*"];
  const previousSelections = Array.isArray(shared) ? shared : CATALOG.filter(({ id: id2 }) => owned.includes(`skin:${id2}`)).flatMap(({ id: id2 }) => Array.isArray(entries[id2]) ? entries[id2].map((item) => typeof item === "string" ? { kind: item, skin: id2 } : item) : []);
  loadouts["*"] = validSelection(previousSelections, owned, "nxo");
  for (const { id: id2 } of CATALOG) {
    const saved = entries[id2];
    if (owned.includes(`skin:${id2}`) && Array.isArray(saved)) loadouts[id2] = validSelection(saved, owned, id2);
  }
  return Object.keys(loadouts).length ? loadouts : void 0;
}

// src/domain/operations.ts
var fail2 = (error) => ({ ok: false, error });
function addXp(s, amount) {
  if (!Number.isFinite(amount) || amount < 0) return fail2("invalid_amount");
  const n = clonePlayer(s);
  const before = { level: n.level, xp: n.xp };
  let levelsUp = 0;
  n.xp += Math.floor(amount);
  bpAddXpInPlace(n, amount);
  while (n.level < MAX_LEVEL && n.xp >= xpToNext(n.level)) {
    n.xp -= xpToNext(n.level);
    n.level++;
    levelsUp++;
  }
  if (n.level >= MAX_LEVEL) {
    n.level = MAX_LEVEL;
    n.xp = 0;
  }
  return { ok: true, state: n, xp: { gained: Math.floor(amount), levelsUp, before, after: { level: n.level, xp: n.xp } } };
}
function markTutorialSeen(s, id2) {
  if (s.tutorial?.includes(id2)) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.tutorial = [...n.tutorial ?? [], id2];
  return { ok: true, state: n };
}
function renamePlayer(s, raw) {
  const name = validUsername(raw);
  if (!name) return fail2("invalid_name");
  if (name === s.name) return fail2("nothing_to_change");
  if (s.gems < RENAME_PRICE.cash) return fail2("not_enough_cash");
  return { ok: true, state: { ...s, name, gems: s.gems - RENAME_PRICE.cash } };
}
function completeOnboarding(s, name, skin, playable) {
  if (s.onboarded) return fail2("already_done");
  const n = validUsername(name);
  if (!n) return fail2("invalid_name");
  if (!playable.includes(skin)) return fail2("invalid_skin");
  const c = clonePlayer(s);
  c.name = n;
  c.owned = [...c.owned.filter((i) => !i.startsWith("skin:")), `skin:${skin}`];
  c.equipped = { ...c.equipped, skin };
  c.onboarded = true;
  return { ok: true, state: c };
}
function grantTutorialGifts(s) {
  const add = TUTORIAL_GIFTS.filter((g) => g.level <= s.level && !s.owned.includes(g.item)).map((g) => g.item);
  if (!add.length) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.owned = [...n.owned, ...add];
  return { ok: true, state: n };
}
function topUpTutorialShopCash(s) {
  if (guidedStep(s.level, s.tutorial) !== "shop") return { ok: true, state: s };
  if (TUTORIAL_DEFENSIVES.some((id2) => s.owned.includes(id2))) return { ok: true, state: s };
  if (s.gems >= TUTORIAL_PRICE) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.gems = TUTORIAL_PRICE;
  return { ok: true, state: n };
}
function addCash(s, amount) {
  if (!Number.isInteger(amount) || amount < 0) return fail2("invalid_amount");
  const n = clonePlayer(s);
  n.gems += amount;
  return { ok: true, state: n };
}
function addCoins(s, amount) {
  if (!Number.isInteger(amount) || amount < 0) return fail2("invalid_amount");
  const n = clonePlayer(s);
  n.coins += amount;
  return { ok: true, state: n };
}
function spendCoins(s, amount) {
  if (!Number.isInteger(amount) || amount < 0) return fail2("invalid_amount");
  if (s.coins < amount) return fail2("not_enough_coins");
  const n = clonePlayer(s);
  n.coins -= amount;
  return { ok: true, state: n };
}
function upgradeZoneStat(s, stat, skin = s.equipped.skin) {
  if (s.zone.rays < 1) return fail2("not_enough_rays");
  if (zoneStatsOf(s.zone, skin)[stat] >= zoneStatMax(stat)) return fail2("stat_maxed");
  const n = clonePlayer(s);
  n.zone.rays -= 1;
  const cur = zoneStatsOf(n.zone, skin);
  cur[stat] += 1;
  n.zone.stats[skin] = cur;
  return { ok: true, state: n };
}
function awardMastery(s, skin) {
  const before = s.mastery?.[skin] ?? 0;
  if (!passiveOf(skin) || s.level < MASTERY.unlockLevel || before >= MASTERY_MAX_POINTS) return { ok: true, state: s, gained: 0, before, after: before };
  const after = before + 1;
  const level2 = masteryLevel(after);
  const n = clonePlayer(s);
  n.mastery = { ...n.mastery, [skin]: after };
  if (level2 > masteryLevel(before)) {
    n.masteryPending = { ...n.masteryPending, [skin]: [...n.masteryPending?.[skin] ?? [], level2] };
  }
  return { ok: true, state: n, gained: 1, before, after };
}
function claimMasteryRewardRaw(s, skin, level2, rng2 = Math.random) {
  const pending = s.masteryPending?.[skin];
  if (!passiveOf(skin) || !pending?.includes(level2) || level2 < 1 || level2 > masteryLevel(s.mastery?.[skin] ?? 0)) {
    return { ok: true, state: s, given: false };
  }
  const n = clonePlayer(s);
  const remaining = pending.filter((entry) => entry !== level2);
  if (remaining.length) n.masteryPending[skin] = remaining;
  else {
    delete n.masteryPending[skin];
    if (Object.keys(n.masteryPending).length === 0) delete n.masteryPending;
  }
  const { coins: coins2, coins2v2: coins2v22, cash, mystery: mystery2 } = masteryReward(level2);
  n.coins += coins2;
  n.coins2v2 = (n.coins2v2 ?? 0) + coins2v22;
  n.gems += cash;
  let emote;
  let dupCash;
  if (mystery2) {
    const pool2 = isEmoteSkin(skin) ? MASTERY_MYSTERY_EMOTES.filter((k) => hasEmoteVariant(k, skin) && !n.owned.includes(emoteItem(k, skin))) : [];
    if (pool2.length && isEmoteSkin(skin)) {
      emote = pool2[Math.floor(rng2() * pool2.length)];
      n.owned.push(emoteItem(emote, skin));
    } else {
      dupCash = MASTERY_MYSTERY_DUP_CASH;
      n.gems += dupCash;
    }
  }
  const styleItem = level2 === MASTERY_STYLE.level ? masteryStyleItem(skin) : void 0;
  const styleGranted = !!styleItem && !charColorOwned(n.owned, MASTERY_STYLE.color, skin);
  if (styleItem && styleGranted) n.owned.push(styleItem);
  return { ok: true, state: n, given: true, styleGranted, emote, dupCash };
}
function claimMasteryAdBonusRaw(s, skin, level2) {
  const done = s.masteryAdBonus?.[skin] ?? [];
  if (!passiveOf(skin) || !Number.isInteger(level2) || level2 < 1 || level2 > masteryLevel(s.mastery?.[skin] ?? 0) || s.masteryPending?.[skin]?.includes(level2) || done.includes(level2)) {
    return { ok: true, state: s, given: false };
  }
  const { coins: coins2, coins2v2: coins2v22, cash } = masteryReward(level2);
  if (coins2 + coins2v22 + cash <= 0) return { ok: true, state: s, given: false };
  const n = clonePlayer(s);
  n.coins += coins2;
  n.coins2v2 = (n.coins2v2 ?? 0) + coins2v22;
  n.gems += cash;
  n.masteryAdBonus = { ...n.masteryAdBonus, [skin]: [...done, level2] };
  return { ok: true, state: n, given: true };
}
function purchase(s, id2, offerPrice) {
  if (owns(s, id2)) return fail2("already_owned");
  const item = shopItem(id2);
  if (!item) return fail2("not_found");
  if (!item.available) return fail2("not_available");
  if (item.realMoneyOnly) return fail2("real_money_only");
  if (s.level < item.minLevel) return fail2("level_too_low");
  const price = offerPrice ?? priceFor(item, s.level, s.owned);
  if (!Number.isInteger(price) || price < 0) return fail2("invalid_amount");
  if (s.gems < price) return fail2("not_enough_cash");
  const n = clonePlayer(s);
  n.gems -= price;
  n.owned.push(id2);
  return { ok: true, state: n };
}
function grantItem(s, id2) {
  if (owns(s, id2)) return { ok: true, state: s };
  const n = clonePlayer(s);
  n.owned.push(id2);
  return { ok: true, state: n };
}
function claimMasteryReward(...a) {
  return tally(a[0], claimMasteryRewardRaw(...a), "maestria");
}
function claimMasteryAdBonus(...a) {
  return tally(a[0], claimMasteryAdBonusRaw(...a), "maestria");
}

// src/domain/chest.ts
var CHEST = {
  /** tiempo hasta poder abrirlo */
  unlockMs: 2 * 24 * 60 * 60 * 1e3,
  names: ["COFRE NORMAL", "COFRE ESPECIAL", "COFRE \xC9PICO"],
  /** color de cada nivel (marco y brillo) */
  colors: [4892927, 11815935, 16756768],
  rewards: [
    { coins: 200, xp: 60, cash: 3 },
    { coins: 450, xp: 140, cash: 8 },
    { coins: 900, xp: 300, cash: 20 }
  ],
  /** el ÉPICO trae además uno de estos cosméticos (el primero que no tengas) */
  epicItems: [
    { id: "style:gold", name: "Estilo Oro" },
    { id: "style:red", name: "Estilo Rojo" },
    { id: "style:green", name: "Estilo Verde" }
  ],
  /** el cofre ya era ÉPICO y vuelve a salir: monedas */
  maxedCoins: 150
};
function gainChest(s, now) {
  const c = s.chest;
  if (!c) {
    const chest3 = { level: 0, readyAt: now + CHEST.unlockMs };
    return { state: { ...s, chest: chest3 }, gain: { kind: "chest", level: 0, upgraded: false, readyAt: chest3.readyAt } };
  }
  if (c.level >= 2) {
    const r = addCoins(s, CHEST.maxedCoins);
    return { state: r.ok ? r.state : s, gain: { kind: "coins", amount: CHEST.maxedCoins } };
  }
  const chest2 = { level: c.level + 1, readyAt: c.readyAt };
  return { state: { ...s, chest: chest2 }, gain: { kind: "chest", level: chest2.level, upgraded: true, readyAt: chest2.readyAt } };
}
function chestStatus(s, now) {
  const c = s.chest;
  if (!c) return { kind: "none" };
  return now >= c.readyAt ? { kind: "ready", level: c.level } : { kind: "locked", level: c.level, msLeft: c.readyAt - now };
}
function chestReward(s, level2) {
  const r = { ...CHEST.rewards[level2] };
  if (level2 === 2) {
    const it = CHEST.epicItems.find((i) => !owns(s, i.id));
    if (it) r.item = it;
  }
  return r;
}
function openChestRaw(s, now, skipWait = false) {
  const st = chestStatus(s, now);
  if (st.kind === "none" || st.kind === "locked" && !skipWait) return null;
  const reward = chestReward(s, st.level);
  let n = s;
  const step = (r) => {
    if (r.ok && r.state) n = r.state;
  };
  step(addCoins(n, reward.coins));
  step(addXp(n, reward.xp));
  step(addCash(n, reward.cash));
  if (reward.item) step(grantItem(n, reward.item.id));
  n = { ...n };
  delete n.chest;
  return { state: n, reward, level: st.level };
}
function sanitizeChest(v) {
  if (!v || typeof v !== "object") return void 0;
  const r = v;
  const level2 = r.level === 0 || r.level === 1 || r.level === 2 ? r.level : null;
  const readyAt = typeof r.readyAt === "number" && Number.isFinite(r.readyAt) && r.readyAt > 0 ? r.readyAt : null;
  if (level2 === null || readyAt === null) return void 0;
  return { level: level2, readyAt };
}
function openChest(...a) {
  return tally(a[0], openChestRaw(...a), "cofre");
}

// src/domain/wheelConfig.ts
var COSMETIC_CATALOG = [
  { id: "style:gold", category: "style", name: "Estilo Oro" },
  { id: "style:red", category: "style", name: "Estilo Rojo" },
  { id: "style:green", category: "style", name: "Estilo Verde" }
];
var WHEEL = {
  /** ruletas por día (1 por partida completada) */
  perDay: 5,
  /** reinicio diario: 23:59 hora de Chile (con horario de verano, vía Intl) */
  timeZone: "America/Santiago",
  resetHour: 23,
  resetMinute: 59,
  /** cosmético que ya se tiene (o catálogo agotado): compensación en monedas */
  duplicatePolicy: "coins",
  duplicateCoins: 300,
  /**
   * (16-12-2026, usuario) AYUDA AL QUE GANA POCO (docs/ECONOMIA.md §8.1): todo jugador gratis debe juntar para un ESPECIAL en 1 semana.
   * Desde el día `fromDay` de la semana (0 = lunes; 5 = sábado: "luego de 5 días"), si el DINERO ganado esa semana va bajo `target`,
   * cada ruleta diaria sale ÉPICA con DINERO: lo que le falta (entre `min` y `max`, antes del +20 % de la épica). Con el
   * anuncio x2 llega antes. Nunca da más de lo que falta x2, así que no alcanza para un ÉPICO (240) esa semana.
   */
  // lo que falta se mide contra lo que juntará SOLO al ritmo de la semana: al REGULAR (va a ~75) casi no le da (si no, su épica bajaba a 2 semanas)
  help: { fromDay: 5, target: 80, min: 6, max: 25 },
  /**
   * (16-12-2026, usuario) RULETA LEGENDARIA: al que VA MUY MAL. Desde el día `fromDay` (3 = jueves), si jugó al menos `minMatches` partidas
   * esta semana y al ritmo de la semana juntaría menos de `slowPace`, la ruleta diaria sale LEGENDARIA (+50 %) con el DINERO que le falta
   * para el especial (base entre `min` y `max`). `richPace`: al que va a juntar esto o más en la semana NO le salen ruletas épicas ni
   * legendarias (los toques llegan como mucho a DORADA): no queremos que junten tanto.
   */
  legendary: { fromDay: 3, minMatches: 6, slowPace: 40, min: 15, max: 40 },
  richPace: 150,
  // min 6: distinto del sector de 5 (así se reconoce la ruleta de ayuda: isCashHelpSpin)
  /** victorias recordadas por ciclo (ids de partida) para no contar dos veces la misma */
  maxMatchIds: 32,
  /**
   * NIVELES de la ruleta (15-11-2026, decisión del usuario): cada toque (hasta `maxTaps`) tira una vez para que la ruleta
   * suba a DORADA o a ÉPICA, y cada nivel sube los premios en monedas, EXP y dinero (los cosméticos no cambian).
   * `upgrade[nivel actual][nivel nuevo]` = probabilidad POR TOQUE en puntos básicos (10000 = 100 %).
   * Con 4 toques sale ~55 % normal · ~33 % dorada · ~13 % épica (puede que ninguno suba); con 1 toque, ~86 % normal.
   */
  tiers: {
    maxTaps: 4,
    upgrade: { normal: { gold: 1200, epic: 200 }, gold: { epic: 1e3 } },
    /** % que suben los premios */
    bonusPct: { normal: 0, gold: 15, epic: 20, legendary: 50 }
  },
  /**
   * 10 sectores, en el orden en que se dibujan (sentido horario desde arriba).
   * Premios PEQUEÑOS (decisión del usuario, 12-11-2026: la ruleta daba demasiado y el anuncio x2 lo duplica):
   * monedas 50 / 100 / 150, XP 25 / 50, DINERO virtual 1 / 5, ÉPICO 500 monedas o 250 XP, cosmético (repetido = 300 monedas).
   * Media por giro ≈ 45 monedas + 5 XP + 0,4 de dinero (antes 300 + 102); con el x2, el doble.
   * (14-11-2026) DINERO en la ruleta (decisión del usuario): el dinero virtual compra los ítems normales y especiales de la Tienda,
   * y la ruleta es una de sus fuentes (con el pase gratis). Los sectores '1' y '5' reemplazan a '10 monedas' y '10 XP'; las monedas y la XP
   * esperadas por giro quedan igual (su peso pasó a '50 monedas' y '25 XP').
   */
  slots: [
    { id: "d1", label: "1", prize: { kind: "cash", amount: 1 }, weight: 2700, rarity: "common" },
    { id: "d5", label: "5", prize: { kind: "cash", amount: 5 }, weight: 300, rarity: "rare" },
    { id: "c50", label: "50", prize: { kind: "coins", amount: 50 }, weight: 2e3, rarity: "common" },
    { id: "cos1", label: "ESPECIAL", prize: { kind: "cosmetic" }, weight: 200, rarity: "special" },
    { id: "x25", label: "25", prize: { kind: "xp", amount: 25 }, weight: 1e3, rarity: "uncommon" },
    { id: "c100", label: "100", prize: { kind: "coins", amount: 100 }, weight: 1500, rarity: "uncommon" },
    {
      id: "epic",
      label: "\xC9PICO",
      prize: { kind: "epic", options: [{ kind: "coins", amount: 500, weight: 1 }, { kind: "xp", amount: 250, weight: 1 }] },
      weight: 100,
      rarity: "epic"
    },
    { id: "c150", label: "150", prize: { kind: "coins", amount: 150 }, weight: 800, rarity: "rare" },
    // (15-11-2026) COFRE EVOLUTIVO en el lugar del 2.º ESPECIAL (el ESPECIAL que queda tiene su peso: misma probabilidad de cosmético).
    // 5 %: sale ~1 de cada 20 giros. Peso tomado de '50 monedas'.
    { id: "chest", label: "COFRE", prize: { kind: "chest" }, weight: 500, rarity: "epic" },
    // (21-11-2026, usuario) la ruleta da MONEDAS 2V2: este sector reemplaza a '50 EXP' (id 'x50'); su peso y 600 de '50 monedas' (3 % + 6 %)
    { id: "v30", label: "30", prize: { kind: "coins2v2", amount: 30 }, weight: 900, rarity: "uncommon" }
  ]
};
var WEIGHT_TOTAL = 1e4;

// src/domain/dailyWheel.ts
var fmt = null;
function chileParts(ms) {
  fmt ??= new Intl.DateTimeFormat("en-CA", {
    timeZone: WHEEL.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  const p = {};
  for (const x of fmt.formatToParts(new Date(ms))) if (x.type !== "literal") p[x.type] = Number(x.value);
  return { y: p.year, m: p.month, d: p.day, h: p.hour % 24, min: p.minute };
}
function cycleIdAt(ms) {
  const c = chileParts(ms);
  const p = chileParts(ms - 36e5);
  const wall = (x) => Date.UTC(x.y, x.m - 1, x.d, x.h, x.min) / 6e4;
  const repeated = wall(c) - wall(p) < 59;
  let { y, m, d } = c;
  if (c.h > WHEEL.resetHour || c.h === WHEEL.resetHour && (c.min >= WHEEL.resetMinute || repeated)) {
    const next = new Date(Date.UTC(y, m - 1, d + 1));
    y = next.getUTCFullYear();
    m = next.getUTCMonth() + 1;
    d = next.getUTCDate();
  }
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
function msToNextReset(ms) {
  const id2 = cycleIdAt(ms);
  let lo = ms;
  let hi = ms + 26 * 36e5;
  if (cycleIdAt(hi) === id2) return hi - ms;
  while (hi - lo > 1e3) {
    const mid = Math.floor((lo + hi) / 2);
    if (cycleIdAt(mid) === id2) lo = mid;
    else hi = mid;
  }
  return hi - ms;
}
var secureRng = () => {
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    const a = new Uint32Array(1);
    c.getRandomValues(a);
    return a[0] / 4294967296;
  }
  return Math.random();
};
function seededRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var tapRng = (seed, tap) => seededRng((seed ^ Math.imul(tap + 1, 2654435761)) >>> 0);
function pickWeighted(items, rng2) {
  const total = items.reduce((a, i) => a + i.weight, 0);
  let r = Math.floor(rng2() * total);
  for (const it of items) {
    if (r < it.weight) return it;
    r -= it.weight;
  }
  return items[items.length - 1];
}
function slotById(id2) {
  return WHEEL.slots.find((s) => s.id === id2);
}
var fail3 = (error) => ({ ok: false, error });
function syncCycle(s, now) {
  const cycle = cycleIdAt(now);
  const previews = new Set(s.wheel.matchIds.filter((id2) => id2.startsWith("dev-preview:")));
  for (const spin2 of s.wheel.spins) if (spin2.matchId.startsWith("dev-preview:")) previews.add(spin2.matchId);
  let n = s;
  if (previews.size) {
    n = clonePlayer(s);
    n.wheel.matchIds = n.wheel.matchIds.filter((id2) => !previews.has(id2));
    n.wheel.spins = n.wheel.spins.filter((sp) => !previews.has(sp.matchId));
    n.wheel.spins.forEach((sp, index) => {
      sp.index = index;
    });
    n.wheel.wins = Math.max(0, n.wheel.wins - previews.size);
  }
  if (n.wheel.cycle && cycle <= n.wheel.cycle) return n;
  if (n === s) n = clonePlayer(s);
  for (const sp of n.wheel.spins) if (sp.reward && !sp.claimed) n = applyReward(n, sp.reward, now).state;
  const { bonusSpins, week, weekCash0 } = n.wheel;
  n.wheel = newWheelState(cycle);
  n.wheel.bonusSpins = bonusSpins;
  const wk = weekOfCycle(cycle);
  if (week === wk) {
    n.wheel.week = week;
    n.wheel.weekCash0 = weekCash0 ?? earnedCash(n);
  } else {
    n.wheel.week = wk;
    n.wheel.weekCash0 = earnedCash(n);
  }
  return n;
}
function weekParts(cycle) {
  const t = Date.parse(`${cycle}T00:00:00Z`);
  if (!Number.isFinite(t)) return { week: "", day: 0 };
  const day = (new Date(t).getUTCDay() + 6) % 7;
  return { week: new Date(t - day * 864e5).toISOString().slice(0, 10), day };
}
var weekOfCycle = (cycle) => weekParts(cycle).week;
function earnedCash(s) {
  return EARN_ORIGINS.reduce((a, o) => a + (s.earned?.[o]?.cash ?? 0), 0);
}
function isCashHelpSpin(sp) {
  return !!sp && sp.slot === "d5" && sp.base?.kind === "cash" && sp.base.amount !== 5;
}
function weekCash(s) {
  return Math.max(0, earnedCash(s) - (s.wheel.weekCash0 ?? earnedCash(s)));
}
function weekPace(s) {
  if (!s.wheel.cycle || s.wheel.weekCash0 === void 0 || s.wheel.week !== weekOfCycle(s.wheel.cycle)) return null;
  const day = weekParts(s.wheel.cycle).day;
  const got = weekCash(s);
  const helpToday = s.wheel.spins.reduce((a, sp) => a + (sp.claimed && sp.reward?.kind === "cash" && isCashHelpSpin(sp) ? sp.reward.amount * (sp.adBonusClaimed ? 2 : 1) : 0), 0);
  const pace = day > 0 ? Math.max(0, got - helpToday) * 7 / day : got;
  return { day, got, pace };
}
function cashHelp(s) {
  const h = WHEEL.help;
  const lg = WHEEL.legendary;
  const w = weekPace(s);
  if (!w) return null;
  const missing = h.target - Math.max(w.got, w.pace);
  if (missing <= 0) return null;
  const amount = (tier, min, max) => Math.max(min, Math.min(max, Math.ceil(missing / (1 + WHEEL.tiers.bonusPct[tier] / 100))));
  if (w.day >= lg.fromDay && (s.ranked?.weekMatches ?? 0) >= lg.minMatches && w.pace < lg.slowPace) return { tier: "legendary", amount: amount("legendary", lg.min, lg.max) };
  if (w.day >= h.fromDay) return { tier: "epic", amount: amount("epic", h.min, h.max) };
  return null;
}
function richThisWeek(s) {
  const w = weekPace(s);
  return !!w && Math.max(w.got, w.pace) >= WHEEL.richPace;
}
var capTier = (s, t) => t === "epic" && richThisWeek(s) ? "gold" : t;
function recordWin(s, matchId, now) {
  if (!matchId || matchId.startsWith("dev-preview:")) return fail3("invalid");
  const n = clonePlayer(syncCycle(s, now));
  const w = n.wheel;
  if (w.matchIds.includes(matchId)) return { ok: true, state: n, unlocked: null, duplicate: true };
  w.matchIds.push(matchId);
  if (w.matchIds.length > WHEEL.maxMatchIds) w.matchIds.shift();
  w.wins++;
  if (w.spins.length >= WHEEL.perDay) return { ok: true, state: n, unlocked: null, duplicate: false };
  const index = w.spins.length;
  w.spins.push({ index, matchId, slot: null, reward: null, claimed: false, presented: false });
  return { ok: true, state: n, unlocked: index, duplicate: false };
}
function grantBonusSpin(s, id2) {
  const n = clonePlayer(s);
  const existing = n.wheel.bonusSpins.findIndex((sp) => sp.matchId === id2);
  if (existing >= 0) return { state: n, index: existing };
  const index = n.wheel.bonusSpins.length;
  n.wheel.bonusSpins.push({ index, matchId: id2, slot: null, reward: null, claimed: false, presented: false });
  return { state: n, index };
}
var GOLD_TUTORIAL_WHEEL = "tutorial-level:3";
function markBonusPresented(s, index) {
  const n = clonePlayer(s);
  const sp = n.wheel.bonusSpins[index];
  if (!sp) return fail3("no_spin");
  sp.presented = true;
  return { ok: true, state: n };
}
function markPresented(s, index, now) {
  const n = clonePlayer(syncCycle(s, now));
  const sp = n.wheel.spins[index];
  if (!sp) return fail3("no_spin");
  sp.presented = true;
  return { ok: true, state: n };
}
function resolvePrize(slot, s, rng2) {
  const p = slot.prize;
  if (p.kind === "coins" || p.kind === "coins2v2" || p.kind === "xp" || p.kind === "cash") return { kind: p.kind, amount: p.amount };
  if (p.kind === "chest") return { kind: "chest" };
  if (p.kind === "epic") {
    const o = pickWeighted(p.options, rng2);
    return { kind: o.kind, amount: o.amount };
  }
  const pool2 = giftPool(s).filter((c2) => !owns(s, c2.id));
  if (!pool2.length) return { kind: "coins", amount: WHEEL.duplicateCoins, duplicateOf: null };
  const c = pool2[Math.floor(rng2() * pool2.length)];
  return { kind: "item", item: c.id, name: c.name };
}
var GIFT_COLORS = ["azul", "verde", "morado"];
function giftPool(s) {
  const open = (kind) => isUnlocked(kind === "style" ? "trail" : "charge", s.level);
  const shop = SHOP_ITEMS.filter((i) => i.available && i.rarity === "especial" && (i.kind === "style" || i.kind === "charge") && open(i.kind)).map((i) => ({ id: i.id, name: i.name }));
  const skin = s.equipped.skin;
  const colors = isUnlocked("styles", s.level) && COLOR_SKINS.includes(skin) ? GIFT_COLORS.filter((c) => !charColorOwned(s.owned, c, skin)).map((c) => ({ id: charColorItem(c, skin), name: c[0].toUpperCase() + c.slice(1) })) : [];
  return [...shop, ...colors];
}
function isGiftItem(id2) {
  return COSMETIC_CATALOG.some((c) => c.id === id2) || /^(style|charge|color):/.test(id2);
}
function scaleReward(r, tier) {
  const pct = WHEEL.tiers.bonusPct[tier];
  if (!pct || r.kind === "item" || r.kind === "chest") return r;
  if (r.kind === "coins" && r.duplicateOf !== void 0) return r;
  return { ...r, amount: Math.max(r.amount + 1, Math.round(r.amount * (100 + pct) / 100)) };
}
function rollTier(tier, rng2) {
  const up2 = WHEEL.tiers.upgrade;
  const r = Math.floor(rng2() * WEIGHT_TOTAL);
  if (tier === "normal") return r < up2.normal.epic ? "epic" : r < up2.normal.epic + up2.normal.gold ? "gold" : "normal";
  if (tier === "gold") return r < up2.gold.epic ? "epic" : "gold";
  return tier;
}
function spin(s, index, now, rng2 = secureRng, bonus = false, forceSlot) {
  const n = clonePlayer(syncCycle(s, now));
  const sp = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  if (!sp) return fail3("no_spin");
  if (sp.slot && sp.reward) {
    const slot2 = slotById(sp.slot);
    if (!slot2) return fail3("invalid");
    return { ok: true, state: n, slot: slot2, reward: sp.reward, tier: sp.tier ?? "normal", repeated: true };
  }
  const TUT_SLOT = { [GUIDE_FIRST_WHEEL]: "c100", "tutorial-level:2": "d5", "tutorial-level:3": "c150", "tutorial-level:4": "d5", "tutorial-level:7": "chest" };
  const fixedId = sp.matchId ? TUT_SLOT[sp.matchId] : void 0;
  const helpR = !bonus && !fixedId && !forceSlot ? cashHelp(n) : null;
  const help = helpR?.amount ?? 0;
  const slot = (help ? slotById("d5") : fixedId ? slotById(fixedId) : forceSlot && slotById(forceSlot)) || pickWeighted(WHEEL.slots, rng2);
  const base = help ? { kind: "cash", amount: help } : resolvePrize(slot, n, rng2);
  const tier = helpR ? helpR.tier : fixedId ? "normal" : capTier(n, rollTier("normal", rng2));
  const reward = scaleReward(base, tier);
  sp.slot = slot.id;
  sp.base = base;
  sp.reward = reward;
  sp.tier = tier;
  sp.taps = help ? WHEEL.tiers.maxTaps : 1;
  sp.presented = true;
  sp.seed = Math.floor(rng2() * 4294967296) >>> 0;
  return { ok: true, state: n, slot, reward, tier, repeated: false };
}
function boost(s, index, now, rng2 = secureRng, bonus = false) {
  const n = clonePlayer(syncCycle(s, now));
  const sp = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  if (!sp || !sp.slot || !sp.reward) return fail3("not_spun");
  const tier = sp.tier ?? "normal";
  const taps = sp.taps ?? WHEEL.tiers.maxTaps;
  if (sp.claimed || !sp.base || taps >= WHEEL.tiers.maxTaps) return { ok: true, state: n, reward: sp.reward, tier, upgraded: false };
  sp.taps = taps + 1;
  const goldTut = sp.matchId === GOLD_TUTORIAL_WHEEL;
  const next = goldTut ? "gold" : capTier(n, rollTier(tier, sp.seed !== void 0 ? tapRng(sp.seed, taps) : rng2));
  if (next === tier) return { ok: true, state: n, reward: sp.reward, tier, upgraded: false };
  sp.tier = next;
  sp.reward = scaleReward(sp.base, next);
  return { ok: true, state: n, reward: sp.reward, tier: next, upgraded: true };
}
function applyReward(s, r, now = Date.now()) {
  let res;
  let given = r;
  if (r.kind === "chest") {
    const g = gainChest(s, now);
    return { state: g.state, given: g.gain.kind === "coins" ? { kind: "coins", amount: g.gain.amount } : r };
  }
  if (r.kind === "item") {
    if (owns(s, r.item)) {
      given = { kind: "coins", amount: WHEEL.duplicateCoins, duplicateOf: r.item };
      res = addCoins(s, WHEEL.duplicateCoins);
    } else res = grantItem(s, r.item);
  } else if (r.kind === "xp") res = addXp(s, r.amount);
  else if (r.kind === "cash") res = addCash(s, r.amount);
  else if (r.kind === "coins2v2") res = { ok: true, state: addCoins2v2(s, r.amount) };
  else res = addCoins(s, r.amount);
  return { state: res.ok ? res.state : s, given };
}
function claimRaw(s, index, now, bonus = false) {
  const synced = syncCycle(s, now);
  const sp0 = (bonus ? synced.wheel.bonusSpins : synced.wheel.spins)[index];
  if (!sp0) return fail3("no_spin");
  if (!sp0.reward) return fail3("not_spun");
  if (sp0.claimed) return { ok: true, state: synced, given: null, already: true };
  const { state, given } = applyReward(synced, sp0.reward, now);
  const n = clonePlayer(state);
  const sp = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  sp.claimed = true;
  sp.reward = given;
  return { ok: true, state: n, given, already: false };
}
function claimAdBonusRaw(s, index, now, bonus = false) {
  const synced = syncCycle(s, now);
  const sp0 = (bonus ? synced.wheel.bonusSpins : synced.wheel.spins)[index];
  if (!sp0) return fail3("no_spin");
  if (!sp0.claimed || !sp0.reward) return fail3("not_spun");
  if (sp0.adBonusClaimed) return fail3("already_bonus");
  const extra = sp0.reward.kind === "item" || sp0.reward.kind === "chest" ? { kind: "coins", amount: WHEEL.duplicateCoins, duplicateOf: sp0.reward.kind === "item" ? sp0.reward.item : null } : sp0.reward;
  const applied = applyReward(synced, extra);
  const n = clonePlayer(applied.state);
  const spin2 = (bonus ? n.wheel.bonusSpins : n.wheel.spins)[index];
  spin2.adBonusClaimed = true;
  return { ok: true, state: n, given: applied.given };
}
function sanitizeWheel(raw) {
  if (!raw || typeof raw !== "object") return newWheelState();
  const r = raw;
  const w = newWheelState(typeof r.cycle === "string" ? r.cycle : "");
  w.wins = typeof r.wins === "number" && Number.isFinite(r.wins) ? Math.max(0, Math.floor(r.wins)) : 0;
  w.matchIds = Array.isArray(r.matchIds) ? r.matchIds.filter((x) => typeof x === "string").slice(-WHEEL.maxMatchIds) : [];
  const spins = Array.isArray(r.spins) ? r.spins : [];
  const parseSpins = (values, limit, into) => {
    for (const x of values.slice(0, limit)) {
      if (!x || typeof x !== "object") break;
      const o = x;
      const slot = typeof o.slot === "string" && slotById(o.slot) ? o.slot : null;
      const reward = slot ? validReward(o.reward) : null;
      const base = reward ? validReward(o.base) : null;
      const tier = o.tier === "gold" || o.tier === "epic" || o.tier === "legendary" ? o.tier : "normal";
      const taps = typeof o.taps === "number" && Number.isInteger(o.taps) ? Math.min(WHEEL.tiers.maxTaps, Math.max(0, o.taps)) : void 0;
      into.push({
        index: into.length,
        matchId: typeof o.matchId === "string" ? o.matchId : "",
        slot: reward ? slot : null,
        reward,
        ...base ? { base } : {},
        ...reward && tier !== "normal" ? { tier } : {},
        ...reward && taps !== void 0 ? { taps } : {},
        claimed: !!o.claimed && !!reward,
        presented: !!o.presented,
        ...typeof o.seed === "number" && Number.isInteger(o.seed) && o.seed >= 0 && o.seed < 4294967296 ? { seed: o.seed } : {},
        adBonusClaimed: !!o.adBonusClaimed
      });
    }
  };
  parseSpins(spins, WHEEL.perDay, w.spins);
  parseSpins(Array.isArray(r.bonusSpins) ? r.bonusSpins : [], 100, w.bonusSpins);
  if (typeof r.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.week)) w.week = r.week;
  if (typeof r.weekCash0 === "number" && Number.isFinite(r.weekCash0)) w.weekCash0 = Math.max(0, Math.floor(r.weekCash0));
  return w;
}
function validReward(v) {
  if (!v || typeof v !== "object") return null;
  const r = v;
  const amt = typeof r.amount === "number" && Number.isInteger(r.amount) && r.amount > 0 ? r.amount : 0;
  if (r.kind === "coins" && amt) {
    if (!("duplicateOf" in r)) return { kind: "coins", amount: amt };
    return { kind: "coins", amount: amt, duplicateOf: typeof r.duplicateOf === "string" ? r.duplicateOf : null };
  }
  if (r.kind === "xp" && amt) return { kind: "xp", amount: amt };
  if (r.kind === "cash" && amt) return { kind: "cash", amount: amt };
  if (r.kind === "coins2v2" && amt) return { kind: "coins2v2", amount: amt };
  if (r.kind === "item" && typeof r.item === "string" && isGiftItem(r.item))
    return { kind: "item", item: r.item, name: typeof r.name === "string" ? r.name : "" };
  return null;
}
function claim(...a) {
  return tally(a[0], claimRaw(...a), "ruleta");
}
function claimAdBonus(...a) {
  return tally(a[0], claimAdBonusRaw(...a), "ruleta");
}

// src/domain/dailyLogin.ts
var LOGIN = {
  /** premio de cada día de la semana (lunes … domingo) */
  rewards: [
    // (26-11-2026, usuario) DINERO 2 días (jueves y domingo: es el premio principal); MONEDAS 2V2 3 días (martes y viernes como
    // principal; el sábado como secundario, junto a las monedas)
    { coins: 250, cash: 0 },
    { coins: 0, cash: 0, coins2v2: 30 },
    { coins: 400, cash: 0 },
    { coins: 500, cash: 5 },
    { coins: 0, cash: 0, coins2v2: 60 },
    { coins: 800, cash: 0, coins2v2: 30 },
    // domingo: vale más que los otros 6 días juntos (2.850), para volver el último día de la semana (docs/ECONOMIA.md)
    { coins: 3500, cash: 10 }
  ]
};
var addDays = (day, n) => {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
};
function loginWeek(now) {
  const today = cycleIdAt(now);
  const [y, m, d] = today.split("-").map(Number);
  const index = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  const week = addDays(today, -index);
  const days = Array.from({ length: 7 }, (_, i) => {
    const id2 = addDays(week, i);
    return { id: id2, date: Number(id2.slice(8)) };
  });
  return { week, today, index, days };
}
function loginStatus(s, now) {
  const wk = loginWeek(now);
  const L = s.login;
  const claimedDays = L.week === wk.week ? [...L.days ?? []] : [];
  const claimed = claimedDays.includes(wk.index);
  return { day: wk.index + 1, claimed, reward: LOGIN.rewards[wk.index], week: wk, claimedDays };
}
var TUTORIAL_LOGIN_REWARD = { coins: 500, cash: 5 };
function claimLoginRaw(s, now, override) {
  const st0 = loginStatus(s, now);
  const st = override ? { ...st0, reward: override } : st0;
  if (st.claimed) return { ok: true, state: s, given: null, day: st.day };
  const n = clonePlayer(s);
  n.coins += st.reward.coins;
  n.gems += st.reward.cash;
  if (st.reward.coins2v2) n.coins2v2 = (n.coins2v2 ?? 0) + st.reward.coins2v2;
  const days = [...st.claimedDays, st.week.index];
  n.login = { ...n.login, last: st.week.today, week: st.week.week, days, streak: days.length };
  return { ok: true, state: n, given: st.reward, day: st.day };
}
function claimLoginAdBonusRaw(s, now, override) {
  const today = cycleIdAt(now);
  const st0 = loginStatus(s, now);
  const st = override ? { ...st0, reward: override } : st0;
  if (!st.claimed || s.login.adBonusDay === today) return { state: s, given: null };
  const n = clonePlayer(s);
  n.coins += st.reward.coins;
  n.gems += st.reward.cash;
  if (st.reward.coins2v2) n.coins2v2 = (n.coins2v2 ?? 0) + st.reward.coins2v2;
  n.login.adBonusDay = today;
  return { state: n, given: st.reward };
}
function sanitizeLogin(raw) {
  const o = raw && typeof raw === "object" ? raw : {};
  const streak = typeof o.streak === "number" && Number.isFinite(o.streak) ? Math.min(LOGIN.rewards.length, Math.max(0, Math.floor(o.streak))) : 0;
  const days = Array.isArray(o.days) ? [...new Set(o.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [];
  return {
    last: typeof o.last === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.last) ? o.last : "",
    streak,
    adBonusDay: typeof o.adBonusDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.adBonusDay) ? o.adBonusDay : "",
    week: typeof o.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.week) ? o.week : "",
    days
  };
}
function claimLogin(...a) {
  return tally(a[0], claimLoginRaw(...a), "premio_diario");
}
function claimLoginAdBonus(...a) {
  return tally(a[0], claimLoginAdBonusRaw(...a), "premio_diario");
}

// src/domain/shopGift.ts
var SHOP_GIFT = {
  /**
   * (21-11-2026, usuario) sorpresa: puede salir MONEDAS (1v1) o MONEDAS 2V2. Cantidad y peso (probabilidad relativa);
   * mitad y mitad entre las dos monedas, con las cantidades de siempre (5, a veces 10 y menos veces 15).
   */
  options: [
    // (26-11-2026, usuario) poco: como mucho 25 monedas (1v1) o 10 monedas 2V2
    { kind: "coins", amount: 10, weight: 30 },
    { kind: "coins", amount: 15, weight: 15 },
    { kind: "coins", amount: 25, weight: 5 },
    { kind: "coins2v2", amount: 5, weight: 30 },
    { kind: "coins2v2", amount: 8, weight: 15 },
    { kind: "coins2v2", amount: 10, weight: 5 }
  ]
};
function giftStatus(s, now) {
  const available = s.giftDay !== cycleIdAt(now);
  return { available, nextMs: available ? 0 : msToNextReset(now) };
}
function claimGiftRaw(s, now, rng2 = Math.random, cash = 0, force = false) {
  if (cash > 0) return { ok: true, state: { ...s, gems: s.gems + cash, giftDay: cycleIdAt(now) }, amount: cash, kind: "cash" };
  if (!force && !giftStatus(s, now).available) return { ok: false, error: "already" };
  const pick = pickWeighted(SHOP_GIFT.options, rng2);
  let base = s;
  if (pick.kind === "coins2v2") base = addCoins2v2(s, pick.amount);
  else {
    const res = addCoins(s, pick.amount);
    if (!res.ok) return { ok: false, error: "already" };
    base = res.state;
  }
  return { ok: true, state: { ...base, giftDay: cycleIdAt(now) }, amount: pick.amount, kind: pick.kind };
}
function claimGift(...a) {
  return tally(a[0], claimGiftRaw(...a), "tienda");
}

// src/domain/shopRotation.ts
var ROTATION_SHOW = 3;
var OFFER_DISCOUNT = 30;
var STYLE_OFFERS = 2;
function discountable(item) {
  if (item.rarity === "legendaria" || item.rarity === "apocalipsis") return false;
  if (item.kind === "inferno") return true;
  return (item.kind === "zone" || item.kind === "style") && item.rarity === "epica";
}
function offerClp(clp) {
  const exact = Math.round(clp * ((100 - OFFER_DISCOUNT) / 100));
  return Math.max(90, Math.floor((exact + 10) / 100) * 100 - 10);
}
var ROTATION = {
  // PERSONAJES: dos espacios cambian juntos cada 24 h, sin repetir los de la ventana anterior.
  skin: { hours: 24, show: 2, alwaysTimer: true },
  charge: { hours: 12, alwaysTimer: true },
  // (21-11-2026, usuario) con contador en el titulo como la ULTI (hoy solo hay 3, se ven todas)
  // Kraken ocupa un espacio fijo y los otros dos poderes siguen rotando.
  smash: { hours: 12, fixed: "smash:kraken" },
  defensive: { hours: 12 },
  inferno: { hours: 24 },
  zone: { hours: 24, show: 2, alwaysTimer: true }
};
var HOUR = 36e5;
function rotationWindow(now, hours) {
  const next = msToNextReset(now);
  const [y, m, d] = cycleIdAt(now).split("-").map(Number);
  const day = Math.round(Date.UTC(y, m - 1, d) / 864e5);
  if (hours === 24) return { id: day, nextMs: next };
  const second = next <= 12 * HOUR;
  return { id: day * 2 + (second ? 1 : 0), nextMs: second ? next : next - 12 * HOUR };
}
function hash2(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function seeded(seed) {
  let a = seed | 0;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function pool(kind) {
  return SHOP_ITEMS.filter((i) => i.kind === kind && i.available && !i.petOnly && i.rarity !== "apocalipsis");
}
function rotationOrder(kind, items) {
  const list = [...items].sort((a, b) => a.id < b.id ? -1 : 1);
  const rnd = seeded(hash2(`shop:${kind}`));
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
var RARITY_ORDER = ["default", "especial", "epica", "legendaria", "apocalipsis"];
function apocalipsisDayOfWeek(week) {
  return Math.floor(seeded(hash2(`apocalipsis:${week}`))() * 7);
}
function isApocalipsisDay(now) {
  const week = weekIdAt(now);
  const [y, m, d] = cycleIdAt(now).split("-").map(Number);
  const day = Math.round(Date.UTC(y, m - 1, d) / 864e5);
  const monday = Math.round(Date.parse(`${week}T00:00:00Z`) / 864e5);
  return ((day - monday) % 7 + 7) % 7 === apocalipsisDayOfWeek(week);
}
function apocalipsisOffer(now, s) {
  if (!isApocalipsisDay(now)) return void 0;
  const it = SHOP_ITEMS.find((i) => i.kind === "inferno" && i.available && i.rarity === "apocalipsis");
  if (!it || s?.owned?.includes(it.id) && !s.keep?.includes(it.id)) return void 0;
  return it;
}
function shopOffers(kind, now, s) {
  const lv = s?.level;
  const priced = (list) => lv === void 0 ? list : list.map((it) => ({ ...it, price: priceFor(it, lv, s?.owned) }));
  if (kind === "defensive" && lv !== void 0 && lv <= TUTORIAL_SHOP_UNTIL) {
    return priced(TUTORIAL_DEFENSIVES.map((id2) => shopItem(id2)).filter((it) => !!it));
  }
  const offers = priced(shopOffersRaw(kind, now, s));
  if (kind === "style") {
    const epics = new Set(offers.filter(discountable).slice(0, STYLE_OFFERS));
    return offers.map((item) => epics.has(item) ? discounted(item) : item);
  }
  if (kind !== "inferno" && kind !== "zone") return offers;
  const eligible = (item) => discountable(item) && (!s?.owned?.includes(item.id) || s.keep?.includes(item.id));
  let index = offers.findIndex(eligible);
  let offer = offers[index];
  if (!offer) {
    const replacement = pool(kind).find(eligible);
    if (!replacement || !offers.length) return offers;
    index = offers.length - 1;
    offer = replacement;
  }
  return offers.map((item, i) => i === index ? discounted(offer) : item);
}
function discounted(offer) {
  const multiplier = (100 - OFFER_DISCOUNT) / 100;
  return {
    ...offer,
    price: Math.round(offer.price * multiplier),
    clp: offerClp(offer.clp),
    discount: { percent: OFFER_DISCOUNT, originalPrice: offer.price, originalClp: offer.clp }
  };
}
function shopOffersRaw(kind, now, s) {
  const show = ROTATION[kind]?.show ?? ROTATION_SHOW;
  if (kind === "inferno") {
    const apoc = apocalipsisOffer(now, s);
    if (apoc) return [...rotatingOffers(kind, now, s, show), apoc];
  }
  return rotatingOffers(kind, now, s, show);
}
function rotatingOffers(kind, now, s, show) {
  const rot = ROTATION[kind];
  const items = pool(kind);
  const byRarity = (list) => kind === "charge" ? list.sort((a, b) => RARITY_ORDER.indexOf(a.rarity ?? "default") - RARITY_ORDER.indexOf(b.rarity ?? "default") || a.name.localeCompare(b.name, "es")) : list;
  if (!rot || items.length <= show) return byRarity(items);
  const fixed = items.find((item) => item.id === rot.fixed);
  const slots = fixed ? show - 1 : show;
  const order = rotationOrder(kind, fixed ? items.filter((item) => item !== fixed) : items);
  const w = rotationWindow(now, rot.hours);
  const start = (w.id + rerollShift(s, kind, now)) * slots % order.length;
  const offers = Array.from({ length: slots }, (_, i) => order[(start + i) % order.length]);
  const owned = s?.owned;
  if (owned?.length) {
    const used = new Set(offers.map((o) => o.id));
    let j = start + slots;
    offers.forEach((o, k) => {
      if (!owned.includes(o.id) || s?.keep?.includes(o.id)) return;
      for (let t = 0; t < order.length; t++) {
        const c = order[(j + t) % order.length];
        if (used.has(c.id) || owned.includes(c.id)) continue;
        offers[k] = c;
        used.add(c.id);
        j += t + 1;
        return;
      }
    });
  }
  return byRarity(fixed ? [fixed, ...offers] : offers);
}
function purchaseOffered(s, id2, now = Date.now(), quote) {
  const item = shopItem(id2);
  if (!item) return { ok: false, error: "not_in_shop" };
  const offer = shopOffers(item.kind, now, { ...s, keep: quote?.keep }).find((o) => o.id === id2);
  if (ROTATION[item.kind] && !offer) return { ok: false, error: "not_in_shop" };
  const price = priceFor(offer ?? item, s.level, s.owned);
  if (quote && price !== quote.price) return { ok: false, error: "price_changed" };
  return purchase(s, id2, price);
}
var REROLL_PRICE = 100;
function rerolledThisWeek(s, kind, now) {
  return !!s?.shopReroll && s.shopReroll.week === weekIdAt(now) && s.shopReroll.kinds.includes(kind);
}
function rerollShift(s, kind, now) {
  return rerolledThisWeek(s, kind, now) ? 1 : 0;
}
function canReroll(kind) {
  const rot = ROTATION[kind];
  return !!rot && pool(kind).length > (rot.show ?? ROTATION_SHOW);
}
function rerollShop(s, kind, now = Date.now()) {
  if (!canReroll(kind)) return { ok: false, error: "nothing_to_change" };
  if (rerolledThisWeek(s, kind, now)) return { ok: false, error: "already_rerolled" };
  if (s.gems < REROLL_PRICE) return { ok: false, error: "not_enough_cash" };
  const week = weekIdAt(now);
  const n = clonePlayer(s);
  n.gems -= REROLL_PRICE;
  const same = n.shopReroll && n.shopReroll.week === week ? n.shopReroll.kinds : [];
  n.shopReroll = { week, kinds: [...same, kind] };
  return { ok: true, state: n };
}

// src/domain/defensiveEvolution.ts
var DEF_EVO = {
  levels: 5,
  /** usos que pide CADA nivel (el 1.º 10, el 2.º 20 … el 5.º 50) */
  usesPerLevel: [10, 20, 30, 40, 50],
  /** EXP de cuenta que da cobrar cada nivel (1 a 5) */
  xp: [100, 200, 300, 400, 500],
  /** DINERO (billetes) por nivel cobrado */
  cash: { 3: 2, 5: 5 },
  /** defensivos usados en un partido para que el botón brille y el siguiente salga evolucionado */
  matchCharge: 4,
  /** tope de usos que cuenta UN partido por defensivo (el informe lo manda la app) */
  matchUseCap: 40
};
var DEF_EVO_TOTALS = DEF_EVO.usesPerLevel.reduce((a, n) => [...a, (a[a.length - 1] ?? 0) + n], []);
var DEF_EVO_MAX_USES = DEF_EVO_TOTALS[DEF_EVO_TOTALS.length - 1];
function defEvoLevel(uses) {
  let lv = 0;
  for (const t of DEF_EVO_TOTALS) if (uses >= t) lv++;
  return lv;
}
var defEvoOf = (s, id2) => s.defEvo?.[id2] ?? { uses: 0, claimed: 0 };
function addDefensiveUses(s, uses) {
  const ids = Object.keys(uses).filter((k) => Number.isFinite(uses[k]) && uses[k] > 0);
  if (!ids.length) return s;
  const n = clonePlayer(s);
  const map = { ...n.defEvo };
  let changed = false;
  for (const id2 of ids) {
    const e = map[id2] ?? { uses: 0, claimed: 0 };
    const total = Math.min(DEF_EVO_MAX_USES, e.uses + Math.min(DEF_EVO.matchUseCap, Math.floor(uses[id2])));
    if (total === e.uses) continue;
    map[id2] = { ...e, uses: total };
    changed = true;
  }
  if (!changed) return s;
  n.defEvo = map;
  return n;
}
function claimDefEvoRaw(s, id2, level2) {
  const e = defEvoOf(s, id2);
  if (!Number.isInteger(level2) || level2 !== e.claimed + 1 || level2 > defEvoLevel(e.uses)) return { ok: true, state: s, given: false };
  let n = clonePlayer(s);
  n.defEvo = { ...n.defEvo, [id2]: { ...e, claimed: level2 } };
  const xp = addXp(n, DEF_EVO.xp[level2 - 1]);
  if (xp.ok) n = xp.state;
  n.gems += DEF_EVO.cash[level2] ?? 0;
  return { ok: true, state: n, given: true };
}
function claimDefEvo(s, id2, level2) {
  return tally(s, claimDefEvoRaw(s, id2, level2), "maestria");
}
function setDefEvoActive(s, id2, on) {
  const e = defEvoOf(s, id2);
  if (e.claimed < DEF_EVO.levels) return { ok: false, error: "evolucion_bloqueada" };
  if (e.active === true === on) return { ok: true, state: s, given: false };
  const n = clonePlayer(s);
  n.defEvo = { ...n.defEvo, [id2]: { uses: e.uses, claimed: e.claimed, ...on ? { active: true } : {} } };
  return { ok: true, state: n, given: true };
}
function sanitizeDefEvo(raw, validId) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return void 0;
  const out = {};
  for (const [id2, v] of Object.entries(raw)) {
    if (!validId(id2) || !v || typeof v !== "object") continue;
    const x = v;
    const uses = typeof x.uses === "number" && Number.isFinite(x.uses) ? Math.max(0, Math.min(DEF_EVO_MAX_USES, Math.floor(x.uses))) : 0;
    const claimedRaw = typeof x.claimed === "number" && Number.isFinite(x.claimed) ? Math.floor(x.claimed) : 0;
    const claimed = Math.max(0, Math.min(DEF_EVO.levels, defEvoLevel(uses), claimedRaw));
    if (!uses && !claimed) continue;
    out[id2] = { uses, claimed, ...x.active === true && claimed >= DEF_EVO.levels ? { active: true } : {} };
  }
  return Object.keys(out).length ? out : void 0;
}

// src/domain/battlePass.ts
var BP_TIERS = BP_SEASON.tiers.length;
function bpLevel(xp) {
  const level2 = Math.min(BP_TIERS, Math.floor(xp / BP_SEASON.xpPerTier));
  const into = level2 >= BP_TIERS ? BP_SEASON.xpPerTier : xp - level2 * BP_SEASON.xpPerTier;
  return { level: level2, into, progress: into / BP_SEASON.xpPerTier };
}
function syncSeason(s) {
  if (s.bp.season === BP_SEASON.id) return s;
  const n = clonePlayer(s);
  n.bp = newBattlePass(BP_SEASON.id);
  return n;
}
function bpCanClaim(s, track, tier) {
  if (!Number.isInteger(tier) || tier < 1 || tier > BP_TIERS) return "invalid";
  if (!isUnlocked("pass", s.level)) return "locked";
  const b = s.bp.season === BP_SEASON.id ? s.bp : newBattlePass(BP_SEASON.id);
  if (bpLevel(b.xp).level < tier) return "locked";
  if (track === "prem" && !b.premium) return "not_premium";
  if ((track === "free" ? b.free : b.prem).includes(tier)) return "already_claimed";
  return null;
}
function bpClaimRaw(s, track, tier, rng2 = Math.random) {
  const synced = syncSeason(s);
  const err = bpCanClaim(synced, track, tier);
  if (err) return { ok: false, error: err };
  const reward = BP_SEASON.tiers[tier - 1][track];
  let n = clonePlayer(synced);
  const granted = grantBpReward(n, reward, rng2);
  n = granted.state;
  const given = granted.given;
  const dupCash = granted.dupCash;
  n = clonePlayer(n);
  (track === "free" ? n.bp.free : n.bp.prem).push(tier);
  return { ok: true, state: n, given, ...dupCash ? { dupCash } : {} };
}
function bpClaimWelcomeRaw(s, track, rng2 = Math.random) {
  if (!isUnlocked("pass", s.level)) return { ok: false, error: "locked" };
  const synced = syncSeason(s);
  const claimed = track === "free" ? synced.bp.welcomeFreeClaimed : synced.bp.welcomePremClaimed;
  if (claimed) return { ok: false, error: "already_claimed" };
  if (track === "prem" && !synced.bp.premium) return { ok: false, error: "not_premium" };
  const reward = BP_SEASON.welcome[track];
  const { state: n, given, dupCash } = grantBpReward(clonePlayer(synced), reward, rng2);
  if (track === "free") n.bp.welcomeFreeClaimed = true;
  else n.bp.welcomePremClaimed = true;
  return { ok: true, state: n, given, ...dupCash ? { dupCash } : {} };
}
function grantBpReward(player, reward, rng2 = Math.random) {
  const n = clonePlayer(player);
  if (reward.kind === "cash") {
    n.gems += reward.amount;
    return { state: n, given: reward };
  }
  if (reward.kind === "rays") {
    n.zone.rays += reward.amount;
    return { state: n, given: reward };
  }
  if (reward.kind === "coins") {
    n.coins += reward.amount;
    return { state: n, given: reward };
  }
  if (reward.kind === "coins2v2") return { state: addCoins2v2(n, reward.amount), given: reward };
  if (reward.kind === "chest") {
    const r = gainChest(n, gameClock.now());
    const given = r.gain.kind === "chest" ? { kind: "chest", level: r.gain.level, upgraded: r.gain.upgraded } : { kind: "chest", coins: r.gain.amount };
    return { state: r.state, given };
  }
  if (reward.kind === "mystery") {
    const unowned = ({ item }) => !owns(n, item);
    if (reward.first && unowned(reward.first)) {
      const result2 = grantItem(n, reward.first.item);
      return { state: result2.ok ? result2.state : n, given: { kind: "item", item: reward.first.item, name: reward.first.name } };
    }
    if (reward.cat === "emote" && !reward.legend && !COMMON_EMOTE_VARIANTS.some(({ item }) => owns(n, item))) {
      const item = emoteItem("happy", isEmoteSkin(n.equipped.skin) ? n.equipped.skin : "nxo");
      const result2 = grantItem(n, item);
      return { state: result2.ok ? result2.state : n, given: { kind: "item", item, name: mysteryPool("emote", false).find((p) => p.item === item)?.name ?? "Risa" } };
    }
    const mine = ({ item }) => reward.cat !== "emote" || n.owned.includes(`skin:${item.split(":")[2]}`);
    const all = mysteryPool(reward.cat, !!reward.legend).filter(unowned);
    const preferred = all.some(mine) ? all.filter(mine) : all;
    const pool2 = preferred.length ? preferred : MYSTERY_CATEGORIES.flatMap((cat) => mysteryPool(cat, false)).filter(unowned);
    if (!pool2.length) return { state: n, given: reward };
    const pick = pool2[Math.floor(rng2() * pool2.length)];
    const result = grantItem(n, pick.item);
    return { state: result.ok ? result.state : n, given: { kind: "item", item: pick.item, name: pick.name } };
  }
  if (reward.kind === "character" && reward.soon) {
    for (const id2 of reward.style ? [itemId.style(reward.style)] : []) {
      if (owns(n, id2)) continue;
      const result = grantItem(n, id2);
      if (result.ok) Object.assign(n, result.state);
    }
    return { state: n, given: reward };
  }
  const ids = reward.kind === "character" ? [itemId.skin(reward.skin), ...reward.style ? [itemId.style(reward.style)] : [], ...reward.color ? [charColorItem(reward.color, reward.skin)] : []] : [reward.item];
  const newItems = ids.filter((id2) => !owns(n, id2));
  if (!newItems.length) {
    n.gems += BP_SEASON.duplicateCash;
    return { state: n, given: reward, dupCash: BP_SEASON.duplicateCash };
  }
  for (const id2 of newItems) {
    const result = grantItem(n, id2);
    if (result.ok) Object.assign(n, result.state);
  }
  return { state: n, given: reward };
}
var MYSTERY_CATEGORIES = ["charge", "color", "emote", "style"];
var EMOTE_NAME = { happy: "Risa", cool: "Pensando", wow: "Enojado", cry: "Llorando", furious: "Furioso", laugh2: "Risa 2", nervous: "Nervioso", heartbreak: "Coraz\xF3n roto", shades: "Lentes", treasure: "Tesoro" };
var cap = (t) => t.charAt(0) + t.slice(1).toLowerCase();
function mysteryPool(cat, legend) {
  if (cat === "emote") {
    if (legend) return LEGENDARY_EMOTE_VARIANTS.map((v) => ({ item: v.item, name: `${EMOTE_NAME[v.kind]} \xB7 ${v.skin.toUpperCase()}` }));
    return COMMON_EMOTE_VARIANTS.map((v) => ({ item: v.item, name: `${EMOTE_NAME[v.kind]} \xB7 ${v.skin.toUpperCase()}` }));
  }
  if (cat === "color") {
    return CHAR_COLOR_LIST.filter((c) => c.id !== "classic").flatMap((c) => COLOR_SKINS.map((sk) => ({ item: charColorItem(c.id, sk), name: `${cap(c.name)} \xB7 ${sk.toUpperCase()}` })));
  }
  return SHOP_ITEMS.filter((i) => i.kind === cat && i.rarity !== "legendaria" && i.rarity !== "apocalipsis" && !i.petOnly).map((i) => ({ item: i.id, name: i.name }));
}
function bpClaimBonus(s) {
  if (!isUnlocked("pass", s.level)) return { ok: false, error: "locked" };
  const synced = syncSeason(s);
  if (bpLevel(synced.bp.xp).level < BP_TIERS) return { ok: false, error: "locked" };
  if (synced.bp.bonusClaimed) return { ok: false, error: "already_claimed" };
  const granted = grantBonusSpin(synced, `battle-pass:${BP_SEASON.id}`);
  const n = clonePlayer(granted.state);
  n.bp.bonusClaimed = true;
  return { ok: true, state: n, bonusIndex: granted.index };
}
function bpBuyPremium(s) {
  if (!isUnlocked("pass", s.level)) return { ok: false, error: "locked" };
  const n = clonePlayer(syncSeason(s));
  if (n.bp.premium) return { ok: false, error: "already_premium" };
  if (BP_SEASON.premiumRealMoney) return { ok: false, error: "real_money" };
  if (n.gems < BP_SEASON.premiumCash) return { ok: false, error: "not_enough_cash" };
  n.gems -= BP_SEASON.premiumCash;
  n.bp.premium = true;
  return { ok: true, state: n };
}
function bpGrantClaimedItemsInPlace(s) {
  if (s.bp.season !== BP_SEASON.id) return;
  const rewards = [];
  if (s.bp.welcomeFreeClaimed) rewards.push(BP_SEASON.welcome.free);
  if (s.bp.welcomePremClaimed) rewards.push(BP_SEASON.welcome.prem);
  for (const t of s.bp.free) if (BP_SEASON.tiers[t - 1]) rewards.push(BP_SEASON.tiers[t - 1].free);
  for (const t of s.bp.prem) if (BP_SEASON.tiers[t - 1]) rewards.push(BP_SEASON.tiers[t - 1].prem);
  for (const r of rewards) {
    if (r.kind === "item" && !s.owned.includes(r.item)) s.owned.push(r.item);
    if (r.kind === "character" && !r.soon) {
      for (const id2 of [itemId.skin(r.skin), ...r.style ? [itemId.style(r.style)] : [], ...r.color ? [charColorItem(r.color, r.skin)] : []]) if (!s.owned.includes(id2)) s.owned.push(id2);
    }
  }
}
function sanitizeBattlePass(raw) {
  const b = newBattlePass(BP_SEASON.id);
  if (!raw || typeof raw !== "object") return b;
  const r = raw;
  if (r.season !== BP_SEASON.id) return b;
  const ints = (v) => Array.isArray(v) ? [...new Set(v.filter((x) => Number.isInteger(x) && x >= 1 && x <= BP_TIERS))] : [];
  b.xp = typeof r.xp === "number" && Number.isFinite(r.xp) ? Math.max(0, Math.min(BP_TIERS * BP_SEASON.xpPerTier, Math.floor(r.xp))) : 0;
  b.premium = r.premium === true;
  b.free = ints(r.free);
  b.prem = ints(r.prem);
  b.bonusClaimed = r.bonusClaimed === true;
  b.welcomeFreeClaimed = r.welcomeFreeClaimed === true;
  b.welcomePremClaimed = r.welcomePremClaimed === true;
  return b;
}
function bpClaim(...a) {
  return tally(a[0], bpClaimRaw(...a), "pase");
}
function bpClaimWelcome(...a) {
  return tally(a[0], bpClaimWelcomeRaw(...a), "pase");
}

// src/domain/friends.ts
var FRIEND_GIFT_COOLDOWN_MS = 24 * 60 * 6e4;
function applyFriendGiftRaw(s, g) {
  const amt = Math.max(0, Math.min(1e3, Math.floor(g.amount) || 0));
  if (g.kind === "coins2v2") return { ok: true, state: addCoins2v2(s, amt) };
  if (g.kind === "cash") return { ok: true, state: { ...s, gems: s.gems + amt } };
  if (g.kind === "xp") {
    const r2 = addXp(s, amt);
    return r2.ok ? { ok: true, state: r2.state } : { ok: false, error: "xp" };
  }
  const r = addCoins(s, g.amount);
  return r.ok ? { ok: true, state: r.state } : { ok: false, error: "coins" };
}
function applyFriendGift(...a) {
  return tally(a[0], applyFriendGiftRaw(...a), "amigos");
}

// src/domain/matchStats.ts
var LOCAL_STAT_MODES = ["1v1_bot", "ranked_bot", "2v2", "evento"];
var newStat = () => ({ played: 0, won: 0, lost: 0, abandons: 0, gamesWon: 0, gamesLost: 0, last: 0 });
var n0 = (v) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
function recordMatch(s, mode, r) {
  const e = s.stats?.[mode] ?? newStat();
  const won = r.won && !r.abandoned;
  const next = {
    played: e.played + 1,
    won: e.won + (won ? 1 : 0),
    lost: e.lost + (won ? 0 : 1),
    abandons: e.abandons + (r.abandoned ? 1 : 0),
    gamesWon: e.gamesWon + n0(r.gamesWon),
    gamesLost: e.gamesLost + n0(r.gamesLost),
    last: Math.max(e.last, n0(r.at))
  };
  return { ok: true, state: { ...s, stats: { ...s.stats, [mode]: next } } };
}
function sanitizeStatsOnline(raw) {
  const x = raw;
  const n = (v) => typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  if (!x || typeof x !== "object") return void 0;
  const played = n(x.played);
  const won = Math.min(played, n(x.won));
  return played > 0 ? { played, won } : void 0;
}
function sanitizeStats(raw) {
  if (!raw || typeof raw !== "object") return void 0;
  const out = {};
  for (const m of LOCAL_STAT_MODES) {
    const x = raw[m];
    if (!x || typeof x !== "object") continue;
    out[m] = { played: n0(x.played), won: n0(x.won), lost: n0(x.lost), abandons: n0(x.abandons), gamesWon: n0(x.gamesWon), gamesLost: n0(x.gamesLost), last: n0(x.last) };
  }
  return Object.keys(out).length ? out : void 0;
}
function mergeStats(a, b) {
  const out = {};
  for (const m of LOCAL_STAT_MODES) {
    const x = a?.[m];
    const y = b?.[m];
    if (!x && !y) continue;
    const p = x ?? newStat();
    const q = y ?? newStat();
    out[m] = { played: Math.max(p.played, q.played), won: Math.max(p.won, q.won), lost: Math.max(p.lost, q.lost), abandons: Math.max(p.abandons, q.abandons), gamesWon: Math.max(p.gamesWon, q.gamesWon), gamesLost: Math.max(p.gamesLost, q.gamesLost), last: Math.max(p.last, q.last) };
  }
  return Object.keys(out).length ? out : void 0;
}

// src/domain/tutorialMissions.ts
var TUTORIAL_MISSION_DEFS = {
  tWin: { title: "Gana el partido", coins: 10 },
  t02Def: { title: "Defensivo", coins: 10 },
  // (25-11-2026, usuario) antes 'Usa el DEFENSIVO'
  t02DefReturn: { title: "Devu\xE9lvela", coins: 10 },
  t02Lob: { title: "Haz un globo", coins: 10 },
  t03Left: { title: "A la izquierda", coins: 10 },
  t03Right: { title: "A la derecha", coins: 10 },
  t03Drop: { title: "Drop shot", coins: 10 },
  // (25-11-2026, usuario) antes 'Cortita'
  t04Arm: { title: "Arma el ESPECIAL", coins: 10 },
  t04Stun: { title: "Aturde al rival", coins: 15 },
  tGood: { title: "Golpe BIEN", coins: 10 },
  tPerfect: { title: "Saque PERFECTO", coins: 10 },
  // (04-12-2026, usuario) el PERFECTO del peloteo se quitó: queda el del saque (mismo id)
  tStreak2: { title: "2 PERFECTOS seguidos", coins: 15 },
  tUlti: { title: "Usar Ulti", coins: 10 },
  // (27-11-2026, usuario)
  tRacket: { title: "Rival sin raqueta", coins: 15 },
  tSky: { title: "Manda al rival a las estrellas", coins: 15 },
  tRemate: { title: "SMASH normal", coins: 15 },
  // (10-12-2026) nivel 3, P2: ya no describe el globo; la misión cuenta el smash normal
  tSpecial: { title: "Usar especial", coins: 10 },
  // (26-11-2026, usuario)
  tDef: { title: "Usa el DEFENSIVO", coins: 10 },
  tDive: { title: "Haz una estirada", coins: 15 },
  tTeamPoint: { title: "Punto de tu compa\xF1ero", coins: 10 },
  tPoints3: { title: "Gana 3 puntos", coins: 10 },
  tDuel: { title: "Ganar Duelo red", coins: 15 },
  tCharge: { title: "Golpe cargado", coins: 10 },
  tChargedLob: { title: "Globo disparado", coins: 15 },
  tDrop0: { title: "DROP SHOT 0", coins: 15 },
  tSpinServe: { title: "Saca con efecto", coins: 10 },
  tZone: { title: "Entra en ZONA", coins: 15 },
  t05Smash: { title: "SMASH cargado", coins: 15 },
  tPickRacket: { title: "Recoge tu raqueta", coins: 10 },
  tLobBack: { title: "Devuelve globo", coins: 10 },
  tDescon: { title: "Gana por desconcentraci\xF3n", coins: 10 }
  // (27-11-2026, usuario) nivel 8, P2 // (27-11-2026, usuario) nivel 7, P3: devolver su SUPER GLOBO con el DEFENSIVO // (27-11-2026, usuario) nivel 6, P3 // (26-11-2026, usuario) nivel 5: smash en el círculo
};
function isTutorialMissionId(v) {
  return v in TUTORIAL_MISSION_DEFS;
}

// src/domain/matchMissions.ts
var MISSIONS = [
  // (20-11-2026, usuario) nombres: Drop Shot 0, Hasta la vista!, Duelo RED (antes Dejada Mortal, ¡A las Estrellas!, Rey de la Red)
  { id: "dropZero", title: "Drop Shot 0", coins: 20 },
  { id: "skyLaunch", title: "\xA1Hasta la vista!", coins: 40 },
  { id: "netDuel", title: "Duelo RED", coins: 20 },
  { id: "comboTwice", title: "Combo x2", coins: 20 }
  // (09-12-2026, usuario) antes 'Combo Globo'
];
var MISSIONS_MAX = MISSIONS.reduce((a, m) => a + m.coins, 0);
function missionDef(id2) {
  if (id2 === "guideJoystick") return { id: id2, title: "Usar joystick", coins: 20 };
  if (id2 === "guideJoystickUpDown") return { id: id2, title: "Joystick a los lados", coins: 15 };
  if (id2 === "guideDirectServe") return { id: id2, title: "Saque directo", coins: 20 };
  if (isTutorialMissionId(id2)) return { id: id2, ...TUTORIAL_MISSION_DEFS[id2] };
  return MISSIONS.find((m) => m.id === id2);
}
function missionReward(m, doubles = false) {
  return doubles ? Math.max(1, Math.round(m.coins * COINS_2V2.win / COINS_WIN)) : m.coins;
}
function missionCoins(done, doubles = false) {
  return [...new Set(done)].reduce((a, id2) => {
    const m = missionDef(id2);
    return m ? a + missionReward(m, doubles) : a;
  }, 0);
}

// src/domain/matchRewards.ts
var PAID_MATCHES_MAX = 30;
var MATCH_MIN_GAP_MS = 15e3;
var STREAK_LEVEL = 10;
var GUIDE_OF = { first: GUIDE.firstMatch, spin: GUIDE.spin, l3: GUIDE.l3, l4: GUIDE.spin, l5: GUIDE.l5, l6: GUIDE.l6, l7: GUIDE.l7, l8: GUIDE.l8, l9: GUIDE.l9 };
var noXp = (s) => ({ gained: 0, levelsUp: 0, before: { level: s.level, xp: s.xp }, after: { level: s.level, xp: s.xp } });
function finishMatch(s0, matchId, r, now) {
  const empty = { duplicate: true, xp: noXp(s0), coins: { before: s0.coins, gained: 0, after: s0.coins }, c2: null, mvp: 0, missionCoins: 0, mastery: null, tutBet: null };
  const paid = s0.paidMatches ?? [];
  if (paid.some((m) => m.id === matchId)) return { ok: true, state: s0, out: empty };
  if (paid.some((m) => !m.id.endsWith(":misiones") && m.at > now - MATCH_MIN_GAP_MS && m.at <= now)) return { ok: false, error: "muy_rapido" };
  if (r.tutorial && s0.level >= MAX_LEVEL) return { ok: false, error: "no_es_tutorial" };
  let s = clonePlayer(s0);
  s.paidMatches = [...paid, { id: matchId, at: now }].slice(-PAID_MATCHES_MAX);
  const outcome = r.surrendered ? "surrender" : r.win ? "win" : "loss";
  const step = (res) => {
    if (res.ok) s = res.state;
  };
  const noBet = r.noBet || r.l11;
  if (r.l11 && r.win) step(markTutorialSeen(s, GUIDE.l11));
  let tutBet = null;
  if (r.tutBet && !r.doubles && tutorialBetLevel(s.level, false)) {
    const st = tutorialStakes(s.coins);
    const payout = outcome === "win" ? st.prize : outcome === "loss" ? st.entry : 0;
    const delta = payout - st.entry;
    if (delta > 0) step(addCoins(s, delta));
    else if (delta < 0) step(spendCoins(s, Math.min(-delta, s.coins)));
    tutBet = { entry: st.entry, pot: st.prize, delta };
  }
  if (!r.lan) {
    const mode = r.eventos ? "evento" : r.doubles ? "2v2" : r.ranked ? "ranked_bot" : "1v1_bot";
    step(recordMatch(s, mode, { won: r.win, abandoned: r.surrendered, gamesWon: r.playerGames, gamesLost: r.rivalGames, at: now }));
  }
  const out = { ...empty, duplicate: false, tutBet };
  if (r.eventos) return { ok: true, state: s, out };
  if (!r.ranked && s.level >= STREAK_LEVEL) {
    const t = { ...s.ranked.total };
    t.streak = r.win && !r.surrendered ? t.streak + 1 : 0;
    t.bestStreak = Math.max(t.bestStreak, t.streak);
    s = { ...s, ranked: { ...s.ranked, total: t } };
  }
  const allMissions = !r.missionsRequired || !r.missionList || r.missionList.every((m) => r.missions.includes(m));
  const tutLoss = r.tutorial && !r.win;
  const base = r.surrendered ? XP_SURRENDER : r.rivalLeft ? r.playerGames >= 1 ? XP_LOSS : 0 : r.win ? XP_WIN : r.guide === "first" ? 0 : XP_LOSS;
  const gained = tutLoss || r.tutorial && !allMissions ? 0 : r.tutorial ? xpToLevelUp(s.level, s.xp) : base;
  const xp = addXp(s, gained);
  if (xp.ok) {
    s = xp.state;
    out.xp = xp.xp;
  }
  if (!r.surrendered && r.guide && r.win) step(markTutorialSeen(s, GUIDE_OF[r.guide]));
  if (!r.doubles) {
    const before = s.coins;
    step(addCoins(s, tutLoss ? 0 : r.surrendered ? COINS_SURRENDER : r.win ? COINS_WIN : COINS_LOSS));
    out.coins = { before, gained: s.coins - before, after: s.coins };
  } else out.coins = { before: s.coins, gained: 0, after: s.coins };
  if (r.doubles && !tutLoss && !noBet) {
    const a = apply2v2Result(s, outcome, r.bet2v2);
    s = recordMatch2v2(a.state, now, outcome === "win", a.delta);
    out.c2 = { before: a.before, after: a.after, delta: a.delta, bet: a.bet };
    if (r.mvp) {
      s = addCoins2v2(s, 1);
      out.mvp = 1;
    }
  }
  const mc = tutLoss || noBet ? 0 : missionCoins(r.missions, r.doubles);
  if (mc > 0) {
    if (r.doubles) {
      s = addCoins2v2(s, mc);
      out.missionCoins = mc;
    } else {
      const before = s.coins;
      step(addCoins(s, mc));
      out.missionCoins = s.coins - before;
    }
  }
  if (r.win && !r.surrendered && !r.tutorial && (s.owned.includes(itemId.skin(r.skin)) || s.equipped.skin === r.skin)) {
    const m = awardMastery(s, r.skin);
    if (m.ok) {
      s = m.state;
      if (m.gained > 0) out.mastery = { skin: r.skin, before: m.before, after: m.after };
    }
  }
  return { ok: true, state: s, out };
}
function payMissionsOnly(s0, matchId, r, now) {
  const out = { duplicate: true, xp: noXp(s0), coins: { before: s0.coins, gained: 0, after: s0.coins }, c2: null, mvp: 0, missionCoins: 0, mastery: null, tutBet: null };
  const key = `${matchId.slice(0, 50)}:misiones`;
  const paid = s0.paidMatches ?? [];
  if (paid.some((m) => m.id === key)) return { ok: true, state: s0, out };
  const mc = r.noBet ? 0 : missionCoins(r.missions, r.doubles);
  if (mc <= 0) return { ok: true, state: s0, out };
  let s = clonePlayer(s0);
  s.paidMatches = [...paid, { id: key, at: now }].slice(-PAID_MATCHES_MAX);
  if (r.doubles) s = addCoins2v2(s, mc);
  else {
    const a = addCoins(s, mc);
    if (a.ok) s = a.state;
  }
  return { ok: true, state: s, out: { ...out, duplicate: false, missionCoins: mc } };
}
function applyDefensiveUses(s, matchId, uses, now) {
  if (!uses || !Object.keys(uses).length) return s;
  const key = `${matchId.slice(0, 54)}:def`;
  const paid = s.paidMatches ?? [];
  if (paid.some((m) => m.id === key)) return s;
  const n = clonePlayer(addDefensiveUses(s, uses));
  n.paidMatches = [...paid, { id: key, at: now }].slice(-PAID_MATCHES_MAX);
  return n;
}
var MATCH_ID = /^[A-Za-z0-9:._-]{1,60}$/;
function sanitizePaidMatches(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((m) => !!m && typeof m.id === "string" && MATCH_ID.test(m.id) && typeof m.at === "number" && Number.isFinite(m.at) && m.at > 0).map((m) => ({ id: m.id, at: m.at })).slice(-PAID_MATCHES_MAX);
}
function mergePaidMatches(a, b) {
  const byId = /* @__PURE__ */ new Map();
  for (const m of [...a ?? [], ...b]) if (MATCH_ID.test(m.id) && m.at > 0) byId.set(m.id, Math.max(byId.get(m.id) ?? 0, m.at));
  return [...byId].map(([id2, at]) => ({ id: id2, at })).sort((x, y) => x.at - y.at).slice(-PAID_MATCHES_MAX);
}

// src/domain/serverOps.ts
var SERVER_AUTHORITY = true;
var isTutorialSeen = (s, guide) => (s.tutorial ?? []).includes(guide);
var bad = (error = "argumentos") => ({ ok: false, error });
var idx = (v, max) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v < max ? v : null;
var flag = (v) => v === true;
var id = (v, max = 80) => typeof v === "string" && v.length > 0 && v.length <= max && /^[\w:.\-]+$/.test(v) ? v : null;
var spinIdx = (v, bonus) => idx(v, bonus ? 100 : 5);
function spinOf(s, i, bonus, matchId) {
  if (i === null) return null;
  const m = id(matchId);
  if (!m) return i;
  const list = bonus ? s.wheel.bonusSpins : s.wheel.spins;
  if (list[i]?.matchId === m) return i;
  const j = list.findIndex((sp) => sp.matchId === m);
  return j >= 0 ? j : i;
}
var BONUS_ID = /^(battle-pass:[\w.\-]{1,40}|tutorial-level:([1-9]|1\d|20))$/;
var OPS = {
  // ---------------------------------------------------------------- ruleta (domain/dailyWheel.ts)
  /** victoria de un partido: desbloquea la siguiente ruleta del día (5 como máximo; la misma partida no cuenta dos veces) */
  "ruleta.victoria": (s, [matchId], c) => {
    const m = id(matchId);
    if (!m) return bad();
    if (c.server && !(s.paidMatches ?? []).some((p) => p.id === m)) return bad("partido_sin_pagar");
    const r = recordWin(s, m, c.now);
    return r.ok ? { ok: true, state: r.state, out: { unlocked: r.unlocked } } : bad(r.error);
  },
  "ruleta.presentada": (s, [index], c) => {
    const i = spinIdx(index, false);
    if (i === null) return bad();
    const r = markPresented(s, i, c.now);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  "ruleta.extra_presentada": (s, [index]) => {
    const i = spinIdx(index, true);
    if (i === null) return bad();
    const r = markBonusPresented(s, i);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** ruleta extra (pase o tutorial): una por id */
  "ruleta.extra": (s, [bonusId], c) => {
    const b = typeof bonusId === "string" && (BONUS_ID.test(bonusId) || bonusId === GUIDE_FIRST_WHEEL) ? bonusId : null;
    if (!b) return bad();
    const g = grantBonusSpin(syncCycle(s, c.now), b);
    return { ok: true, state: g.state, out: { index: g.index } };
  },
  /** GIRAR: sortea el premio y la semilla de los toques (lo decide el servidor) */
  "ruleta.girar": (s, [index, bonus, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    if (i === null) return bad();
    const r = spin(s, i, c.now, c.rng, x);
    return r.ok ? { ok: true, state: r.state, out: { slot: r.slot.id, reward: r.reward, tier: r.tier, repeated: r.repeated } } : bad(r.error);
  },
  /** un toque más (2.º a 4.º): `tap` = el número de toque; si ya se jugó, no hace nada (la cola puede reintentar) */
  "ruleta.toque": (s, [index, bonus, tap, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    const t = idx(tap, 10);
    if (i === null || t === null) return bad();
    const sp = (x ? s.wheel.bonusSpins : s.wheel.spins)[i];
    if (!sp || (sp.taps ?? 0) >= t) return { ok: true, state: s };
    if ((sp.taps ?? 0) !== t - 1) return bad("toque_fuera_de_orden");
    const r = boost(s, i, c.now, c.rng, x);
    return r.ok ? { ok: true, state: r.state, out: { reward: r.reward, tier: r.tier, upgraded: r.upgraded } } : bad(r.error);
  },
  "ruleta.cobrar": (s, [index, bonus, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    if (i === null) return bad();
    const r = claim(s, i, c.now, x);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, already: r.already } } : bad(r.error);
  },
  /** x2 con anuncio (PENDIENTE: comprobar el anuncio en el servidor) */
  "ruleta.anuncio": (s, [index, bonus, matchId], c) => {
    const x = flag(bonus);
    const i = spinOf(s, spinIdx(index, x), x, matchId);
    if (i === null) return bad();
    const r = claimAdBonus(s, i, c.now, x);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },
  // ---------------------------------------------------------------- cofre (domain/chest.ts)
  /** abrir el cofre; `anuncio` = se vio un anuncio para abrirlo ya (PENDIENTE: comprobar el anuncio) */
  "cofre.abrir": (s, [anuncio], c) => {
    const o = openChest(s, c.now, flag(anuncio));
    return o ? { ok: true, state: o.state, out: { reward: o.reward, level: o.level } } : bad("no_listo");
  },
  // ---------------------------------------------------------------- premio diario (domain/dailyLogin.ts)
  /** `guia` = el premio fijo de la guía del nivel 3: solo el PRIMER cobro de la cuenta y con esa guía sin hacer */
  "diario.cobrar": (s, [guia], c) => {
    const g = flag(guia) && !isTutorialSeen(s, GUIDE.daily) && !s.login.last;
    const r = claimLogin(s, c.now, g ? TUTORIAL_LOGIN_REWARD : void 0);
    return { ok: true, state: r.state, out: { given: r.given, day: r.day } };
  },
  /** x2 con anuncio (PENDIENTE: comprobar el anuncio); el de la guía, solo con un único día cobrado y la guía sin hacer */
  "diario.anuncio": (s, [guia], c) => {
    const g = flag(guia) && !isTutorialSeen(s, GUIDE.daily) && (s.login.days ?? []).length <= 1;
    const r = claimLoginAdBonus(s, c.now, g ? TUTORIAL_LOGIN_REWARD : void 0);
    return { ok: true, state: r.state, out: { given: r.given } };
  },
  // ---------------------------------------------------------------- regalo gratis de la Tienda (domain/shopGift.ts)
  /** `guia` = el regalo de la guía de la tienda (nivel 5): una sola vez aunque ya se cobrara el del día */
  "tienda.regalo": (s, [guia], c) => {
    const g = flag(guia) && !isTutorialSeen(s, GUIDE.shopGift);
    const r = claimGift(s, c.now, c.rng, 0, g);
    if (!r.ok) return bad(r.error);
    const state = g ? { ...r.state, tutorial: [.../* @__PURE__ */ new Set([...r.state.tutorial ?? [], GUIDE.shopGift])] } : r.state;
    return { ok: true, state, out: { amount: r.amount, kind: r.kind } };
  },
  // ---------------------------------------------------------------- Tienda (domain/shopRotation.ts, operations.ts)
  /**
   * (cambio 832) COMPRAR en la Tienda: el precio lo calcula el servidor con la oferta de ESA hora (la app manda el que vio: si cambió,
   * 'price_changed'). `keep` = lo comprado en esta ventana (sigue saliendo como COMPRADO): solo cuenta lo que de verdad tiene.
   */
  "tienda.comprar": (s, [item, price, keep], c) => {
    const i = id(item, 60);
    const p = idx(price, 1e6);
    if (!i || p === null || keep !== void 0 && !Array.isArray(keep)) return bad();
    const k = (keep ?? []).filter((x) => typeof x === "string" && s.owned.includes(x)).slice(0, 20);
    const r = purchaseOffered(s, i, c.now, { price: p, keep: k });
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** CAMBIO de ofertas de una categoría (una vez por semana, cobra dinero) */
  "tienda.cambiar": (s, [kind], c) => {
    if (typeof kind !== "string" || kind.length > 20) return bad();
    const r = rerollShop(s, kind, c.now);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** ULTI sorpresa de la Tienda: dar vuelta cada espacio da 1 de EXP, una vez por cuenta */
  "tienda.revelar": (s, [slot]) => {
    const i = idx(slot, ROTATION_SHOW);
    if (i === null) return bad();
    const mark = `shop-ulti-reveal-${i}`;
    if ((s.tutorial ?? []).includes(mark)) return { ok: true, state: s, out: { gained: 0 } };
    const xp = addXp(s, 1);
    if (!xp.ok) return bad(xp.error);
    const m = markTutorialSeen(xp.state, mark);
    return m.ok ? { ok: true, state: m.state, out: { gained: xp.xp.gained } } : bad(m.error);
  },
  /** DEFENSIVO de una mascota (MASCOTAS): solo con las mascotas abiertas */
  "mascota.comprar": (s, [pet]) => {
    if (typeof pet !== "string" || !Object.prototype.hasOwnProperty.call(PET_DEFENSIVE, pet)) return bad();
    if (!petsUnlocked(s)) return bad("locked");
    if (!petOwned(s, pet)) return bad("not_owned");
    const r = purchase(s, itemId.defensive(PET_DEFENSIVE[pet]));
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** (16-12-2026, usuario) la MASCOTA misma (aparte de su DEFENSIVO): solo con las mascotas abiertas; el precio lo pone el catálogo */
  "mascota.adoptar": (s, [pet]) => {
    if (typeof pet !== "string" || !Object.prototype.hasOwnProperty.call(PET_DEFENSIVE, pet)) return bad();
    if (!petsUnlocked(s)) return bad("locked");
    if (petOwned(s, pet)) return bad("already_owned");
    const r = purchase(s, itemId.mascota(pet));
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  // ---------------------------------------------------------------- Pase (domain/battlePass.ts)
  /** cobrar un nivel del pase (`track` free / prem); el SORPRESA lo sortea el servidor */
  "pase.cobrar": (s, [track, tier], c) => {
    const t = track === "free" || track === "prem" ? track : null;
    const n = idx(tier, 1e3);
    if (!t || n === null) return bad();
    const r = bpClaim(s, t, n, c.rng);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, dupCash: r.dupCash } } : bad(r.error);
  },
  "pase.bienvenida": (s, [track], c) => {
    const t = track === "free" || track === "prem" ? track : null;
    if (!t) return bad();
    const r = bpClaimWelcome(s, t, c.rng);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, dupCash: r.dupCash } } : bad(r.error);
  },
  /** bonus de la temporada completa: una ruleta extra */
  "pase.bonus": (s) => {
    const r = bpClaimBonus(s);
    return r.ok ? { ok: true, state: r.state, out: { bonusIndex: r.bonusIndex } } : bad(r.error);
  },
  /** Pase Premium con dinero virtual (con dinero real: 'real_money', pendiente de la tienda de la app) */
  "pase.premium": (s) => {
    const r = bpBuyPremium(s);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  // ---------------------------------------------------------------- Maestría (operations.ts)
  /** (cambio 834) cobrar un nivel de maestría de un personaje; el PREMIO OCULTO lo sortea el servidor */
  "maestria.cobrar": (s, [skin, level2], c) => {
    const k = id(skin, 40);
    const n = idx(level2, 1e3);
    if (!k || n === null) return bad();
    const r = claimMasteryReward(s, k, n, c.rng);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given, styleGranted: r.styleGranted, emote: r.emote, dupCash: r.dupCash } } : bad(r.error);
  },
  /** x2 con anuncio de un nivel ya cobrado (una vez por nivel) */
  "maestria.anuncio": (s, [skin, level2]) => {
    const k = id(skin, 40);
    const n = idx(level2, 1e3);
    if (!k || n === null) return bad();
    const r = claimMasteryAdBonus(s, k, n);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },
  // ---------------------------------------------------------------- Evolución del DEFENSIVO (defensiveEvolution.ts)
  /** (15-12-2026) cobrar el siguiente nivel de la evolución de un defensivo (EXP, dinero del nivel; el 5 deja la evolución lista) */
  "defensivo.cobrar": (s, [defensive, level2]) => {
    const d = typeof defensive === "string" && isDefensivePower(defensive) ? defensive : null;
    const n = idx(level2, DEF_EVO.levels + 1);
    if (!d || n === null) return bad();
    const r = claimDefEvo(s, d, n);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },
  /** (15-12-2026) activar o desactivar la evolución de un defensivo (solo con el nivel 5 cobrado) */
  "defensivo.evolucion": (s, [defensive, on]) => {
    const d = typeof defensive === "string" && isDefensivePower(defensive) ? defensive : null;
    if (!d || typeof on !== "boolean") return bad();
    const r = setDefEvoActive(s, d, on);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  // ---------------------------------------------------------------- Ligas (ranked.ts, league2v2.ts)
  /** entrar a una partida de LIGA: el servidor cobra la entrada según la liga, la apuesta (de la lista) y el MODO RIESGO */
  "liga.entrar": (s, [match, bet], c) => {
    const m = id(match, 60);
    if (!m || typeof bet !== "number") return bad();
    const r = enterRanked(s, m, bet, c.now);
    return r.ok ? { ok: true, state: r.state, out: { entry: r.entry, prize: r.prize, risk: r.risk } } : bad(r.error);
  },
  /**
   * liquidar la partida de liga pendiente (idempotente). OJO: contra bots el resultado lo dice la app (hasta que se revisen los partidos);
   * 'opponent_left' no se acepta de la app (eso lo decide el servidor en los partidos online).
   */
  "liga.liquidar": (s, [match, outcome], c) => {
    const m = id(match, 60);
    if (!m || outcome !== "win" && outcome !== "loss" && outcome !== "surrender") return bad();
    const r = settleRanked(s, m, outcome, c.now);
    return r.ok ? { ok: true, state: r.state, out: { settlement: r.settlement } } : bad(r.error);
  },
  /** al abrir el juego: la partida de liga que quedó a medias cuenta como abandono */
  "liga.abandono": (s, _a, c) => ({ ok: true, state: abandonPending(s, c.now) }),
  /** premio semanal de la liga 1v1 (lo calcula el cierre de semana; cada semana una vez) */
  "liga.semana": (s, [week]) => {
    const w = id(week, 20);
    if (!w) return bad();
    const r = claimWeekly(s, w);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },
  "liga2v2.semana": (s, [week]) => {
    const w = id(week, 20);
    if (!w) return bad();
    const r = claimWeekly2v2(s, w);
    return r.ok ? { ok: true, state: r.state, out: { given: r.given } } : bad(r.error);
  },
  // ---------------------------------------------------------------- Partido (matchRewards.ts)
  /**
   * (cambio 835) PREMIOS DEL PARTIDO (una vez por partido): la app dice cómo terminó; los montos los calcula el servidor. Va DESPUÉS de
   * liga.liquidar (la liga ya pagó su apuesta) y antes de ruleta.victoria.
   */
  "partido.fin": (s, [match, report], c) => {
    const m = id(match, 60);
    const r = matchReport(report);
    if (!m || !r) return bad();
    const paid = r.lan && c.server ? payMissionsOnly(s, m, r, c.now) : finishMatch(s, m, r, c.now);
    return paid.ok ? { ...paid, state: applyDefensiveUses(paid.state, m, r.defUses, c.now) } : paid;
  },
  // ---------------------------------------------------------------- Cuenta, tutorial, zona y avisos de liga (cambio 836)
  /** cambiar el NOMBRE (cuesta dinero) */
  "nombre.cambiar": (s, [name]) => {
    if (typeof name !== "string" || name.length > 40) return bad();
    const r = renamePlayer(s, name);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** REGALOS del tutorial de los niveles ya alcanzados (idempotente) */
  "tutorial.regalos": (s) => {
    const r = grantTutorialGifts(s);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** (cambio 966) TIENDA del tutorial (nivel 5): completa el dinero hasta el precio del defensivo si no alcanza (sin argumentos: decide el estado) */
  "tutorial.dinero": (s) => {
    const r = topUpTutorialShopCash(s);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** ZONA: subir un atributo de un personaje con 1 Rayo */
  "zona.mejorar": (s, [stat, skin]) => {
    const k = ZONE_STAT_KEYS.includes(stat) ? stat : null;
    const sk = id(skin, 40);
    if (!k || !sk) return bad();
    const r = upgradeZoneStat(s, k, sk);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  /** la animación de ascenso / el aviso de descenso de la liga ya se vio */
  "liga.visto": (s) => ({ ok: true, state: markRankedSeen(s) }),
  "liga2v2.visto": (s) => ({ ok: true, state: markLeague2v2Seen(s) }),
  /** el aviso de fin de temporada de la liga ya se vio */
  "liga.temporada_vista": (s) => s.ranked.closedSeason ? { ok: true, state: { ...s, ranked: { ...s.ranked, closedSeason: void 0 } } } : { ok: true, state: s },
  /** (cambio 835) APUESTA DEL TUTORIAL de un partido sin terminar: se pierde la entrada (como rendirse) */
  "tutorial.abandono": (s) => {
    if (!tutorialBetLevel(s.level, false)) return { ok: true, state: s };
    const entry = Math.min(tutorialStakes(s.coins).entry, s.coins);
    if (entry <= 0) return { ok: true, state: s };
    const r = spendCoins(s, entry);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  }
};
var GUIDED = ["first", "spin", "l3", "l4", "l5", "l6", "l7", "l8", "l9"];
var missionIds = (v) => Array.isArray(v) && v.length <= 12 && v.every((x) => id(x, 40)) ? [...new Set(v)] : null;
var int03 = (v, max) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null;
function matchReport(v) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const x = v;
  const bools = ["win", "surrendered", "rivalLeft", "lan", "doubles", "eventos", "ranked", "tutorial", "l11", "noBet", "missionsRequired", "mvp", "tutBet"];
  if (bools.some((k) => typeof x[k] !== "boolean")) return null;
  const guide = x.guide === null ? null : GUIDED.includes(x.guide) ? x.guide : void 0;
  const missions = missionIds(x.missions);
  const missionList = x.missionList === null ? null : missionIds(x.missionList);
  const pg = int03(x.playerGames, 20);
  const rg = int03(x.rivalGames, 20);
  const skin = id(x.skin, 40);
  if (guide === void 0 || !missions || missionList === void 0 || x.missionList !== null && !missionList || pg === null || rg === null || !skin) return null;
  if (x.bet2v2 !== 1 && x.bet2v2 !== 2) return null;
  if (x.win === true && x.surrendered === true) return null;
  let defUses;
  if (x.defUses !== void 0) {
    const e = x.defUses && typeof x.defUses === "object" && !Array.isArray(x.defUses) ? Object.entries(x.defUses) : null;
    if (!e || e.length > 20) return null;
    defUses = {};
    for (const [k, v2] of e) {
      if (!isDefensivePower(k) || int03(v2, DEF_EVO.matchUseCap) === null) return null;
      defUses[k] = v2;
    }
  }
  const b = x;
  return { win: b.win, surrendered: b.surrendered, rivalLeft: b.rivalLeft, lan: b.lan, doubles: b.doubles, eventos: b.eventos, ranked: b.ranked, tutorial: b.tutorial, guide, l11: b.l11, noBet: b.noBet, missions, missionList, missionsRequired: b.missionsRequired, playerGames: pg, rivalGames: rg, bet2v2: x.bet2v2, mvp: b.mvp, skin, tutBet: b.tutBet, ...defUses ? { defUses } : {} };
}
var INTERNAL_OPS = {
  /**
   * (cambio 839) PARTIDO ONLINE terminado: lo paga el servidor con SU resultado (quién ganó, juegos, si alguien se rindió o se fue), una vez
   * por sala. Las estadísticas online ya las anota él aparte (stats/matchStats.ts), por eso va como `lan`.
   */
  "partido.online": (s, [match, x], c) => {
    const m = id(match, 60);
    const o = x;
    if (!m || !o || typeof o !== "object") return bad();
    const g = (v) => int03(v, 20) ?? 0;
    const skin = id(o.skin, 40) ?? s.equipped.skin;
    const win = o.win === true && o.surrendered !== true;
    const r = finishMatch(s, m, {
      win,
      surrendered: o.surrendered === true,
      rivalLeft: o.rivalLeft === true,
      lan: true,
      doubles: o.doubles === true,
      eventos: false,
      ranked: false,
      tutorial: false,
      guide: null,
      l11: false,
      noBet: false,
      missions: [],
      missionList: null,
      missionsRequired: false,
      playerGames: g(o.playerGames),
      rivalGames: g(o.rivalGames),
      bet2v2: o.bet2v2 === 2 ? 2 : 1,
      mvp: false,
      skin,
      tutBet: false
    }, c.now);
    if (!r.ok || r.out.duplicate || !win || o.rivalLeft === true) return r;
    const w = recordWin(r.state, m, c.now);
    return w.ok ? { ok: true, state: w.state, out: { ...r.out, wheel: w.unlocked } } : r;
  },
  /**
   * (cambio 836) PANTALLA DE INICIO: nombre y el único personaje que se regala. La hace el servidor cuando la cuenta nueva sube su perfil
   * (PUT /api/perfil) con onboarding_listo: del perfil de la app solo toma el nombre y el personaje elegido.
   */
  "inicio.completar": (s, [name, skin]) => {
    if (typeof name !== "string" || typeof skin !== "string") return bad();
    const r = completeOnboarding(s, name, skin, ONBOARDING_SKINS);
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  },
  "amigos.regalo": (s, [kind, amount]) => {
    const k = kind === "coins" || kind === "coins2v2" || kind === "xp" || kind === "cash" ? kind : null;
    if (!k || typeof amount !== "number" || !Number.isInteger(amount) || amount < 1 || amount > 1e3) return bad();
    const r = applyFriendGift(s, { id: "x", fromName: "", kind: k, amount });
    return r.ok ? { ok: true, state: r.state } : bad(r.error);
  }
};
function runInternalOp(s, name, args, ctx) {
  const fn = Object.prototype.hasOwnProperty.call(INTERNAL_OPS, name) ? INTERNAL_OPS[name] : void 0;
  return fn ? fn(syncTime(s, ctx.now), args, ctx) : bad("operacion_desconocida");
}
var RANDOM_OPS = /* @__PURE__ */ new Set(["ruleta.girar", "tienda.regalo", "pase.cobrar", "pase.bienvenida", "maestria.cobrar"]);
function runOp(s, name, args, ctx) {
  const fn = Object.prototype.hasOwnProperty.call(OPS, name) ? OPS[name] : void 0;
  if (!fn) return bad("operacion_desconocida");
  if (!Array.isArray(args) || args.length > 8) return bad();
  return fn(syncTime(s, ctx.now), args, ctx);
}
function syncTime(s, now) {
  let n = syncRanked(s, now);
  n = syncLeague2v2(n, now);
  n = syncSeason(n);
  n = syncCycle(n, now);
  return syncPetsUnlock(n);
}
var PASS_HERO = ((t) => t.kind === "character" ? t.skin : "mai")(BP_SEASON.tiers[BP_SEASON.tiers.length - 1].free);
var ONBOARDING_SKINS = CATALOG.filter((c) => c.id !== PASS_HERO || c.id === "jun").map((c) => c.id);

// src/domain/account.ts
var AUTH_PROVIDERS = ["facebook", "google", "apple", "playgames"];
function parseAccount(raw) {
  if (!raw || typeof raw !== "object") return null;
  const r = raw;
  if (!AUTH_PROVIDERS.includes(r.provider) || typeof r.uid !== "string" || !r.uid) return null;
  return { provider: r.provider, uid: r.uid.slice(0, 128), ...typeof r.email === "string" && r.email ? { email: r.email.slice(0, 120) } : {} };
}

// src/domain/migrate.ts
var KNOWN_ITEMS = /* @__PURE__ */ new Set([
  ...STARTER_ITEMS,
  ...CATALOG.map(({ id: id2 }) => itemId.skin(id2)),
  ...SHOP_ITEMS.map((i) => i.id),
  "charge:pulso",
  // (09-12-2026) regalo del tutorial, no está en la Tienda
  ...EMOTE_VARIANTS.map(({ item }) => item),
  // (09-12-2026) todas por personaje: `emote:<id>:<skin>`
  // estilos de color del personaje (premios del Pase; domain/charColors.ts)
  ...CHAR_COLOR_LIST.filter((c) => c.id !== "classic").map((c) => itemId.color(c.id)),
  // (19-11-2026) y los de cada personaje: `color:<id>:<skin>`
  ...CHAR_COLOR_LIST.filter((c) => c.id !== "classic").flatMap((c) => COLOR_SKINS.map((sk) => charColorItem(c.id, sk)))
]);
var V1_STYLE = { Cl\u00E1sico: "classic" };
var num = (v, def2) => typeof v === "number" && Number.isFinite(v) ? v : def2;
var str = (v, def2) => typeof v === "string" && v.trim() ? v.trim().slice(0, 16) : def2;
function migratePlayer(raw, starter = "nxo") {
  if (!raw || typeof raw !== "object") return newPlayer(starter);
  const s = newPlayer();
  const r = raw;
  const version = typeof r.version === "number" ? r.version : 0;
  const isV2 = version >= 2 && version <= 7;
  if (version >= 3 && version <= 7) s.wheel = sanitizeWheel(r.wheel);
  s.bp = sanitizeBattlePass(version >= 4 && version <= 7 ? r.bp : void 0);
  if (version >= 5 && version <= 7) {
    s.ranked = sanitizeRanked(r.ranked);
    s.login = sanitizeLogin(r.login);
  }
  if (version >= 7) s.zone = sanitizeZoneProgress(r.zone);
  const mastery = sanitizeMastery(r.mastery);
  if (mastery) s.mastery = mastery;
  const masteryPending = sanitizeMasteryPending(r.masteryPending, mastery);
  if (masteryPending) s.masteryPending = masteryPending;
  const masteryAdBonus = sanitizeMasteryPending(r.masteryAdBonus, mastery);
  if (masteryAdBonus) s.masteryAdBonus = masteryAdBonus;
  const defEvo = sanitizeDefEvo(r.defEvo, isDefensivePower);
  if (defEvo) s.defEvo = defEvo;
  if (Array.isArray(r.tutorial)) s.tutorial = [...new Set(r.tutorial.filter(isTutorialId))];
  if (r.onboarded === true) s.onboarded = true;
  {
    const acc = parseAccount(r.account);
    if (acc) s.account = acc;
  }
  const risk = sanitizeRisk(r.riskMode);
  if (risk) s.riskMode = risk;
  const c2 = sanitizeCoins2v2(r.coins2v2);
  if (c2) s.coins2v2 = c2;
  const l2 = sanitizeLeague2v2(r.league2v2);
  if (l2) s.league2v2 = l2;
  if (r.petsUnlocked === true || petsLeagueReached(s)) s.petsUnlocked = true;
  const chest2 = sanitizeChest(r.chest);
  if (chest2) s.chest = chest2;
  const earned = sanitizeEarned(r.earned);
  if (earned) s.earned = earned;
  const stats = sanitizeStats(r.stats);
  if (stats) s.stats = stats;
  const paid = sanitizePaidMatches(r.paidMatches);
  if (paid.length) s.paidMatches = paid;
  const online = sanitizeStatsOnline(r.statsOnline);
  if (online) s.statsOnline = online;
  if (typeof r.giftDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.giftDay)) s.giftDay = r.giftDay;
  const sr = r.shopReroll;
  if (sr && typeof sr.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sr.week) && Array.isArray(sr.kinds)) {
    const okKinds = ["skin", "charge", "inferno", "smash", "defensive", "zone"];
    s.shopReroll = { week: sr.week, kinds: sr.kinds.filter((k) => typeof k === "string" && okKinds.includes(k)) };
  }
  s.name = str(r.name, s.name);
  s.level = Math.min(MAX_LEVEL, Math.max(1, Math.floor(num(r.level, 1))));
  s.xp = Math.max(0, Math.floor(num(r.xp, 0)));
  bpBackfillInPlace(s);
  if (isV2) {
    s.coins = Math.max(0, Math.floor(num(r.coins, s.coins)));
    s.gems = Math.max(0, Math.floor(num(r.gems, 0)));
    const legacySkin = r.equipped && typeof r.equipped === "object" ? r.equipped.skin : void 0;
    const renamed = Array.isArray(r.owned) ? r.owned.map((x) => {
      if (x === "emote:shades" || x === "emote:treasure") return LEGACY_LEGENDARY_EMOTE_ITEMS[x];
      const common = legacyCommonEmoteItem(x, legacySkin);
      if (common) return common;
      return x === "smash:star" ? "smash:light" : x;
    }) : [];
    const owned = renamed.filter((x) => typeof x === "string" && KNOWN_ITEMS.has(x));
    s.owned = [.../* @__PURE__ */ new Set([...STARTER_ITEMS, ...owned])];
  }
  bpGrantClaimedItemsInPlace(s);
  for (const [skin, points] of Object.entries(mastery ?? {})) {
    const item = masteryStyleItem(skin);
    if (item && points === MASTERY_MAX_POINTS && !masteryPending?.[skin]?.includes(MASTERY_STYLE.level) && !charColorOwned(s.owned, MASTERY_STYLE.color, skin)) s.owned.push(item);
  }
  const eq = isV2 ? r.equipped : r;
  if (eq && typeof eq === "object") {
    const skin = eq.skin;
    if (typeof skin === "string" && s.owned.includes(`skin:${skin}`)) s.equipped.skin = skin;
    if (!s.owned.includes(`skin:${s.equipped.skin}`)) s.owned.push(`skin:${s.equipped.skin}`);
    const emotes = sanitizeEmoteLoadouts(eq.emotes, s.owned);
    if (emotes) {
      s.equipped.emotes = emotes;
      const defaults = CATALOG.find(({ id: id2 }) => id2 === eq.emoteDefaultsFrom && emotes[id2]) ?? CATALOG.find(({ id: id2 }) => id2 === s.equipped.skin && emotes[id2]) ?? CATALOG.find(({ id: id2 }) => emotes[id2]);
      if (defaults) s.equipped.emoteDefaultsFrom = defaults.id;
    }
    const style = typeof eq.style === "string" ? V1_STYLE[eq.style] ?? eq.style : void 0;
    if (style && s.owned.includes(`style:${style}`)) s.equipped.style = style;
    const ab = eq.abilities;
    if (Array.isArray(ab) && ab.length === 2 && ab[0] !== ab[1] && ab.every((a) => typeof a === "string" && s.owned.includes(itemId.ability(a))))
      s.equipped.abilities = [ab[0], ab[1]];
    if (isChargeFx(eq.charge) && chargeFxOwned(s.owned, eq.charge, s.equipped.skin)) s.equipped.charge = eq.charge;
    const smashId = eq.smash === "star" ? "light" : eq.smash;
    if (isSmashPower(smashId) && smashOwned(s.owned, smashId)) s.equipped.smash = smashId;
    if (isCharColor(eq.color) && COLOR_SKINS.some((sk) => charColorOwned(s.owned, eq.color, sk))) s.equipped.color = eq.color;
    if (isDefensivePower(eq.defensive) && defensiveOwned(s.owned, eq.defensive)) s.equipped.defensive = eq.defensive;
    if (typeof eq.zone === "string" && ["fire", "shadow", "ice", "toxic", "divine"].includes(eq.zone) && s.owned.includes(`zone:${eq.zone}`)) s.equipped.zone = eq.zone;
    if (eq.mascota === "perro" || eq.mascota === "flaca" || eq.mascota === "gorda" || eq.mascota === "oddie") s.equipped.mascota = eq.mascota;
    if (isFrameId(eq.frame)) s.equipped.frame = eq.frame;
    if (isFrameId(eq.frame2v2)) s.equipped.frame2v2 = eq.frame2v2;
    if (isInfernoPower(eq.inferno) && infernoOwned(s.owned, eq.inferno, s.equipped.skin)) s.equipped.inferno = eq.inferno;
  }
  return s;
}

// src/domain/profileWire.ts
var DIA = /^\d{4}-\d{2}-\d{2}$/;
var n02 = (v) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
var orNull = (v) => v === void 0 ? null : v;
var int = (v) => typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : 0;
var isoOf = (ms) => ms > 0 && Number.isFinite(ms) ? new Date(ms).toISOString() : null;
var msOf = (iso) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : 0;
};
var dayOr = (v) => v && DIA.test(v) ? v : null;
var monthDay = (v) => v && /^\d{4}-\d{2}$/.test(v) ? `${v}-01` : null;
function ligaOut(l) {
  return {
    liga_id: l.league,
    mejor_liga_id: l.bestLeague ?? l.league,
    liga_vista_id: l.seenLeague,
    semana: dayOr(l.week),
    semana_partidas: n02(l.weekMatches),
    semana_neto: int(l.weekNet),
    semana_victorias: n02(l.weekWins),
    semana_derrotas: n02(l.weekLosses),
    semana_neto_en: isoOf(l.weekReachedAt),
    total_victorias: n02(l.total.wins),
    total_derrotas: n02(l.total.losses),
    racha: n02(l.total.streak),
    mejor_racha: n02(l.total.bestStreak),
    semana_racha: n02(l.season.streak),
    semana_mejor_racha: n02(l.season.bestStreak)
  };
}
function ligaIn(q) {
  return {
    league: q.liga_id,
    bestLeague: q.mejor_liga_id,
    seenLeague: q.liga_vista_id,
    week: q.semana ?? "",
    weekMatches: q.semana_partidas,
    weekNet: Math.max(0, q.semana_neto),
    weekWins: q.semana_victorias,
    weekLosses: q.semana_derrotas,
    weekReachedAt: msOf(q.semana_neto_en),
    // la "temporada" de la app es la semana en curso: sus victorias y derrotas son las de la semana
    season: { wins: q.semana_victorias, losses: q.semana_derrotas, streak: q.semana_racha, bestStreak: q.semana_mejor_racha },
    total: { wins: q.total_victorias, losses: q.total_derrotas, streak: q.racha, bestStreak: q.mejor_racha }
  };
}
var semanaOut = (modo, w) => ({
  modo,
  semana: w.week,
  liga_id: w.league,
  partidas: n02(w.matches),
  victorias: n02(w.wins),
  neto: int(w.net),
  posicion: w.position && w.position > 0 ? Math.floor(w.position) : null,
  sube_a: w.promotedTo,
  elegible: !!w.eligible,
  premio_monedas: n02(w.coins),
  premio_dinero: n02(w.cash),
  premio_rayos: n02(w.rays),
  premio_etiqueta: w.positionLabel,
  cobrado: !!w.claimed
});
var semanaIn = (w) => ({
  week: w.semana,
  league: w.liga_id,
  matches: w.partidas,
  wins: w.victorias,
  net: w.neto,
  eligible: w.elegible,
  promotedTo: w.sube_a ?? null,
  position: w.posicion,
  coins: w.premio_monedas,
  cash: w.premio_dinero,
  rays: w.premio_rayos,
  positionLabel: w.premio_etiqueta,
  claimed: w.cobrado
});
function toPerfil(s) {
  const e = s.equipped;
  const owned = new Set(s.owned);
  const reacciones = [];
  for (const [pj, list] of Object.entries(e.emotes ?? {})) {
    (list ?? []).slice(0, 6).forEach((em, posicion) => {
      const x = em;
      const item = typeof x === "string" ? `emote:${x}:${pj}` : `emote:${x.kind}:${x.skin}`;
      if (owned.has(item)) reacciones.push({ personaje_id: pj, posicion, reaccion_id: item });
    });
  }
  const skins = /* @__PURE__ */ new Set([...Object.keys(s.mastery ?? {}), ...Object.keys(s.zone.stats ?? {})]);
  const personajes = [...skins].map((pj) => {
    const z = s.zone.stats?.[pj];
    return {
      personaje_id: pj,
      puntos_maestria: n02(s.mastery?.[pj]),
      zona_fuerza: n02(z?.strength),
      zona_velocidad: n02(z?.speed),
      zona_precision: n02(z?.precision),
      zona_agilidad: n02(z?.agility),
      zona_resistencia: n02(z?.resistance)
    };
  });
  return {
    // (10-12-2026, usuario, cambio 809) sin terminar la pantalla de inicio el nombre va VACÍO: el 'Mai' / 'Nxo' del perfil nuevo es solo
    // provisorio (newPlayer) y no debe quedar en la cuenta (usuarios.nombre) hasta que el jugador lo escriba
    nombre: s.onboarded || s.level > 1 || s.tutorial?.length ? s.name.slice(0, 32) : "",
    // = !needsOnboarding (operations.ts)
    nivel: Math.max(1, n02(s.level)),
    xp: n02(s.xp),
    monedas: n02(s.coins),
    monedas_2v2: n02(s.coins2v2),
    dinero: n02(s.gems),
    regalo_tienda_dia: s.giftDay && DIA.test(s.giftDay) ? s.giftDay : null,
    onboarding_listo: !!s.onboarded,
    mascotas_desbloqueadas: !!s.petsUnlocked,
    items: [...owned],
    equipamiento: {
      personaje_id: e.skin,
      estilo_pelota_id: e.style === "classic" ? null : e.style,
      habilidad_1: orNull(e.abilities[0]),
      habilidad_2: orNull(e.abilities[1]),
      ulti_id: orNull(e.inferno),
      efecto_carga_id: orNull(e.charge),
      especial_id: orNull(e.smash),
      defensivo_id: orNull(e.defensive),
      color_id: orNull(e.color),
      estilo_zona_id: orNull(e.zone),
      marco_id: orNull(e.frame),
      marco_2v2_id: orNull(e.frame2v2),
      mascota_id: orNull(e.mascota),
      reacciones_base_de: orNull(e.emoteDefaultsFrom)
    },
    reacciones,
    personajes,
    rayos: n02(s.zone.rays),
    tutorial: [...new Set(s.tutorial ?? [])],
    // (10-12-2026, usuario, cambio 814) la LIGA 1v1 y 2v2 entera
    ranked: {
      ...ligaOut(s.ranked),
      desbloqueado: !!s.ranked.unlocked,
      mes: monthDay(s.ranked.month),
      temporada_cerrada: monthDay(s.ranked.closedSeason)
    },
    ...s.league2v2 ? { liga_2v2: ligaOut(s.league2v2) } : {},
    ranking_semanal: [
      ...weekly("1v1", s.ranked.rewards),
      ...weekly("2v2", s.league2v2?.rewards ?? [])
    ],
    partidas_pendientes: s.ranked.pending ? [pendingOut(s.ranked.pending)] : [],
    // (10-12-2026, usuario, cambio 821) el PASE y LO GANADO por origen
    pase: s.bp.season ? paseOut(s) : null,
    ganancias: gananciasOut(s.earned),
    // (10-12-2026, usuario, cambio 822) ruleta, cofre, premio diario y premios de maestría
    ruleta: s.wheel.cycle ? ruletaOut(s.wheel) : null,
    cofre: s.chest && isoOf(s.chest.readyAt) ? { cofre_nivel: s.chest.level, listo_en: isoOf(s.chest.readyAt) } : null,
    login_diario: loginOut(s),
    maestria_premios: maestriaOut(s),
    defensivo_evolucion: Object.entries(s.defEvo ?? {}).map(([defensivo_id, e2]) => ({ defensivo_id, usos: e2.uses, nivel_cobrado: e2.claimed, activa: e2.active === true })),
    // (cambio 823) CAMBIO de ofertas de la Tienda
    // (cambio 824) estadísticas contra bots
    estadisticas: LOCAL_STAT_MODES.flatMap((modo) => {
      const x = s.stats?.[modo];
      return x ? [{ modo, jugadas: n02(x.played), ganadas: n02(x.won), perdidas: n02(x.lost), abandonos: n02(x.abandons), games_ganados: n02(x.gamesWon), games_perdidos: n02(x.gamesLost), ultima_partida: isoOf(x.last) }] : [];
    }),
    partidas_pagadas: (s.paidMatches ?? []).flatMap((m) => isoOf(m.at) ? [{ partida_id: m.id, pagada_en: isoOf(m.at) }] : []),
    tienda_cambios: s.shopReroll && dayOr(s.shopReroll.week) ? { semana: s.shopReroll.week, tipos: [...new Set(s.shopReroll.kinds)] } : null
  };
}
function giroOut(g, extra, indice) {
  const r = g.reward;
  const amount = r && "amount" in r ? n02(r.amount) : 0;
  const base = g.base && "amount" in g.base ? n02(g.base.amount) : null;
  return {
    indice,
    extra,
    partida_id: g.matchId ? g.matchId.slice(0, 80) : null,
    sector_id: r ? g.slot : null,
    nivel_ruleta: g.tier === "gold" || g.tier === "epic" || g.tier === "legendary" ? g.tier : "normal",
    toques: n02(g.taps),
    premio_tipo: r ? r.kind : null,
    premio_cantidad: amount,
    premio_item_id: r?.kind === "item" ? r.item : r?.kind === "coins" && r.duplicateOf ? r.duplicateOf : null,
    premio_base_cantidad: base,
    premio_nombre: r?.kind === "item" ? r.name.slice(0, 64) : null,
    cobrado: !!g.claimed && !!r,
    duplicado_anuncio: !!g.adBonusClaimed,
    presentado: !!g.presented,
    semilla: g.reward && g.seed !== void 0 ? g.seed : null
  };
}
var ruletaOut = (w) => ({
  ciclo: dayOr(w.cycle),
  victorias: n02(w.wins),
  giros: [...w.spins.map((g, i) => giroOut(g, false, i)), ...w.bonusSpins.map((g, i) => giroOut(g, true, i))],
  semana: w.week && w.weekCash0 !== void 0 ? w.week : null,
  semana_dinero: w.week && w.weekCash0 !== void 0 ? n02(w.weekCash0) : null
});
function loginOut(s) {
  const l = s.login;
  if (!l.last && !l.week && !(l.days ?? []).length) return null;
  return {
    semana: dayOr(l.week),
    dias_cobrados: [...new Set(l.days ?? [])].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b),
    ultimo_cobro: dayOr(l.last),
    anuncio_dia: dayOr(l.adBonusDay)
  };
}
function maestriaOut(s) {
  const out = [];
  const pjs = /* @__PURE__ */ new Set([...Object.keys(s.mastery ?? {}), ...Object.keys(s.masteryPending ?? {})]);
  for (const pj of pjs) {
    const pending = new Set(s.masteryPending?.[pj] ?? []);
    const ad = new Set(s.masteryAdBonus?.[pj] ?? []);
    const top = Math.max(masteryLevel(s.mastery?.[pj] ?? 0), ...pending);
    for (let nivel = 1; nivel <= Math.min(MASTERY.maxLevel, top); nivel++) {
      out.push({ personaje_id: pj, nivel, cobrado: !pending.has(nivel), duplicado_anuncio: ad.has(nivel) });
    }
  }
  return out;
}
function rewardIn(g, amount) {
  const a = amount ?? 0;
  switch (g.premio_tipo) {
    case "coins":
      return a > 0 ? { kind: "coins", amount: a, ...g.premio_item_id ? { duplicateOf: g.premio_item_id } : {} } : null;
    case "coins2v2":
    case "xp":
    case "cash":
      return a > 0 ? { kind: g.premio_tipo, amount: a } : null;
    case "item":
      return g.premio_item_id ? { kind: "item", item: g.premio_item_id, name: g.premio_nombre ?? "" } : null;
    case "chest":
      return { kind: "chest" };
    default:
      return null;
  }
}
function giroIn(g, index) {
  const reward = g.sector_id ? rewardIn(g, g.premio_cantidad) : null;
  const base = reward && g.premio_base_cantidad !== null ? rewardIn(g, g.premio_base_cantidad) : null;
  return {
    index,
    matchId: g.partida_id ?? "",
    slot: reward ? g.sector_id : null,
    reward,
    ...base ? { base } : {},
    ...reward && g.nivel_ruleta !== "normal" ? { tier: g.nivel_ruleta } : {},
    ...reward && g.toques ? { taps: g.toques } : {},
    claimed: g.cobrado && !!reward,
    presented: g.presentado,
    adBonusClaimed: g.duplicado_anuncio,
    ...reward && typeof g.semilla === "number" ? { seed: g.semilla } : {}
  };
}
function paseOut(s) {
  const b = s.bp;
  const lv = (list, linea) => [...new Set(list)].filter((t) => Number.isInteger(t) && t >= 1).map((nivel) => ({ nivel, linea }));
  return {
    temporada_id: b.season,
    xp: n02(b.xp),
    premium: !!b.premium,
    bonus_cobrado: !!b.bonusClaimed,
    recompensas: [
      ...b.welcomeFreeClaimed ? [{ nivel: 0, linea: "gratis" }] : [],
      ...b.welcomePremClaimed ? [{ nivel: 0, linea: "premium" }] : [],
      ...lv(b.free, "gratis"),
      ...lv(b.prem, "premium")
    ]
  };
}
var gananciasOut = (e) => EARN_ORIGINS.flatMap((origen) => {
  const x = e?.[origen];
  return x ? [{ origen, monedas: n02(x.coins), monedas_2v2: n02(x.coins2v2), dinero: n02(x.cash), rayos: n02(x.rays), items: n02(x.items), cobros: n02(x.times) }] : [];
});
function weekly(modo, list) {
  const seen = /* @__PURE__ */ new Set();
  return list.filter((w) => DIA.test(w.week) && !seen.has(w.week) && seen.add(w.week)).map((w) => semanaOut(modo, w));
}
var pendingOut = (p) => ({
  partida_id: p.matchId,
  modo: "1v1",
  liga_id: p.league,
  apuesta: Math.max(1, n02(p.bet)),
  entrada: n02(p.entry),
  premio: n02(p.prize),
  riesgo: Math.max(1, n02(p.risk ?? 1)),
  empezada_en: isoOf(p.startedAt) ?? (/* @__PURE__ */ new Date(0)).toISOString()
});
function applyPerfil(base, p) {
  const n = { ...base, zone: { ...base.zone, stats: { ...base.zone.stats } } };
  n.name = p.nombre || base.name;
  n.level = p.nivel;
  n.xp = p.xp;
  n.coins = p.monedas;
  n.gems = p.dinero;
  if (p.monedas_2v2 > 0) n.coins2v2 = p.monedas_2v2;
  else delete n.coins2v2;
  if (p.regalo_tienda_dia) n.giftDay = p.regalo_tienda_dia;
  else delete n.giftDay;
  if (p.onboarding_listo) n.onboarded = true;
  else delete n.onboarded;
  if (p.mascotas_desbloqueadas) n.petsUnlocked = true;
  else delete n.petsUnlocked;
  n.owned = [...p.items];
  if (p.equipamiento) {
    const q = p.equipamiento;
    const e = { skin: q.personaje_id, style: q.estilo_pelota_id ?? "classic", abilities: [q.habilidad_1 ?? base.equipped.abilities[0], q.habilidad_2 ?? base.equipped.abilities[1]] };
    const set = (k, v) => {
      if (v !== null) e[k] = v;
    };
    set("inferno", q.ulti_id);
    set("charge", q.efecto_carga_id);
    set("smash", q.especial_id);
    set("defensive", q.defensivo_id);
    set("color", q.color_id);
    set("zone", q.estilo_zona_id);
    set("frame", q.marco_id);
    set("frame2v2", q.marco_2v2_id);
    set("mascota", q.mascota_id);
    set("emoteDefaultsFrom", q.reacciones_base_de);
    const emotes = {};
    for (const r of [...p.reacciones].sort((a, b) => a.posicion - b.posicion)) {
      const [, kind, skin] = r.reaccion_id.split(":");
      if (kind && skin) (emotes[r.personaje_id] ??= []).push({ kind, skin });
    }
    if (Object.keys(emotes).length) e.emotes = emotes;
    n.equipped = e;
  }
  const mastery = {};
  for (const r of p.personajes) {
    if (r.puntos_maestria > 0) mastery[r.personaje_id] = r.puntos_maestria;
    n.zone.stats[r.personaje_id] = { strength: r.zona_fuerza, speed: r.zona_velocidad, precision: r.zona_precision, agility: r.zona_agilidad, resistance: r.zona_resistencia };
  }
  if (Object.keys(mastery).length) n.mastery = mastery;
  else delete n.mastery;
  n.zone.rays = p.rayos;
  if (p.tutorial.length) n.tutorial = [...p.tutorial];
  else delete n.tutorial;
  const semanas = p.ranking_semanal ?? [];
  if (p.ranked) {
    const q = p.ranked;
    const r = cloneRanked(base.ranked);
    Object.assign(r, ligaIn(q));
    r.unlocked = q.desbloqueado;
    r.month = q.mes ? q.mes.slice(0, 7) : "";
    if (q.temporada_cerrada) r.closedSeason = q.temporada_cerrada.slice(0, 7);
    else delete r.closedSeason;
    r.rewards = semanas.filter((w) => w.modo === "1v1").map(semanaIn);
    const pend = (p.partidas_pendientes ?? []).find((x) => x.modo === "1v1");
    r.pending = pend ? { matchId: pend.partida_id, league: pend.liga_id ?? r.league, bet: pend.apuesta, entry: pend.entrada, prize: pend.premio, startedAt: msOf(pend.empezada_en), risk: pend.riesgo } : null;
    n.ranked = r;
  }
  if (p.liga_2v2) {
    const l = base.league2v2 ? cloneLeague2v2(base.league2v2) : newLeague2v2State();
    Object.assign(l, ligaIn(p.liga_2v2));
    l.bestLeague = l.bestLeague ?? l.league;
    l.rewards = semanas.filter((w) => w.modo === "2v2").map(semanaIn);
    n.league2v2 = l;
  }
  if (p.pase && (!base.bp.season || p.pase.temporada_id === base.bp.season)) {
    const q = p.pase;
    const b = cloneBattlePass(base.bp);
    const lv = (linea) => q.recompensas.filter((r) => r.linea === linea && r.nivel >= 1).map((r) => r.nivel).sort((x, y) => x - y);
    b.season = q.temporada_id;
    b.xp = q.xp;
    b.premium = q.premium;
    b.bonusClaimed = q.bonus_cobrado;
    b.free = lv("gratis");
    b.prem = lv("premium");
    b.welcomeFreeClaimed = q.recompensas.some((r) => r.nivel === 0 && r.linea === "gratis");
    b.welcomePremClaimed = q.recompensas.some((r) => r.nivel === 0 && r.linea === "premium");
    n.bp = b;
  }
  if (p.ruleta !== void 0) {
    const q = p.ruleta;
    const byIndex = (extra) => (q?.giros ?? []).filter((g) => g.extra === extra).sort((a, b) => a.indice - b.indice).map(giroIn);
    const spins = byIndex(false);
    n.wheel = {
      cycle: q?.ciclo ?? "",
      wins: q?.victorias ?? 0,
      matchIds: [.../* @__PURE__ */ new Set([...base.wheel.cycle === q?.ciclo ? base.wheel.matchIds : [], ...spins.map((g) => g.matchId).filter(Boolean)])],
      spins,
      bonusSpins: byIndex(true),
      ...q?.semana && typeof q.semana_dinero === "number" ? { week: q.semana, weekCash0: Math.max(0, Math.floor(q.semana_dinero)) } : {}
    };
  }
  if (p.cofre !== void 0) {
    if (p.cofre && msOf(p.cofre.listo_en)) n.chest = { level: Math.min(2, Math.max(0, p.cofre.cofre_nivel)), readyAt: msOf(p.cofre.listo_en) };
    else delete n.chest;
  }
  if (p.login_diario !== void 0) {
    const q = p.login_diario;
    const days = q ? [...q.dias_cobrados] : [];
    n.login = { last: q?.ultimo_cobro ?? "", streak: days.length, adBonusDay: q?.anuncio_dia ?? "", week: q?.semana ?? "", days };
  }
  if (p.defensivo_evolucion) {
    const d = sanitizeDefEvo(Object.fromEntries(p.defensivo_evolucion.map((r) => [r.defensivo_id, { uses: r.usos, claimed: r.nivel_cobrado, active: r.activa }])), isDefensivePower);
    if (d) n.defEvo = d;
    else delete n.defEvo;
  }
  if (p.maestria_premios) {
    const pending = {};
    const ad = {};
    for (const r of [...p.maestria_premios].sort((a, b) => a.nivel - b.nivel)) {
      if (!r.cobrado) (pending[r.personaje_id] ??= []).push(r.nivel);
      if (r.duplicado_anuncio) (ad[r.personaje_id] ??= []).push(r.nivel);
    }
    if (Object.keys(pending).length) n.masteryPending = pending;
    else delete n.masteryPending;
    if (Object.keys(ad).length) n.masteryAdBonus = ad;
    else delete n.masteryAdBonus;
  }
  if (p.tienda_cambios !== void 0) {
    if (p.tienda_cambios) n.shopReroll = { week: p.tienda_cambios.semana, kinds: [...p.tienda_cambios.tipos] };
    else delete n.shopReroll;
  }
  if (p.estadisticas) {
    const fromServer = {};
    for (const e of p.estadisticas) {
      if (!LOCAL_STAT_MODES.includes(e.modo)) continue;
      fromServer[e.modo] = { played: e.jugadas, won: e.ganadas, lost: e.perdidas, abandons: e.abandonos, gamesWon: e.games_ganados, gamesLost: e.games_perdidos, last: msOf(e.ultima_partida) };
    }
    const m = mergeStats(base.stats, fromServer);
    if (m) n.stats = m;
    else delete n.stats;
    const on = p.estadisticas.filter((e) => !LOCAL_STAT_MODES.includes(e.modo));
    const played = on.reduce((a, e) => a + (e.jugadas || 0), 0);
    if (played > 0) n.statsOnline = { played, won: Math.min(played, on.reduce((a, e) => a + (e.ganadas || 0), 0)) };
    else delete n.statsOnline;
  }
  if (p.partidas_pagadas) {
    const paid = mergePaidMatches(base.paidMatches, p.partidas_pagadas.map((x) => ({ id: x.partida_id, at: msOf(x.pagada_en) ?? 0 })));
    if (paid.length) n.paidMatches = paid;
    else delete n.paidMatches;
  }
  if (p.ganancias) {
    const fromServer = {};
    for (const g of p.ganancias) fromServer[g.origen] = { coins: g.monedas, coins2v2: g.monedas_2v2, cash: g.dinero, rays: g.rayos, items: g.items, times: g.cobros };
    const m = mergeEarned(base.earned, fromServer);
    if (m) n.earned = m;
    else delete n.earned;
  }
  return n;
}
export {
  RANDOM_OPS,
  SERVER_AUTHORITY,
  applyPerfil,
  migratePlayer,
  newPlayer,
  runInternalOp,
  runOp,
  toPerfil
};
