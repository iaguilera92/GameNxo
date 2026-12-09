/**
 * TUTORIAL POR NIVEL (14-11-2026, decidido con el usuario). Datos puros, sin Phaser.
 *
 * Solo con el MODO DESARROLLO apagado. Un aviso corto, UNA sola vez por cuenta, la primera vez que el jugador entra al menú tras
 * alcanzar el nivel del paso. La marca de "ya visto" vive en `PlayerState.tutorial` (ids de pasos): va con la cuenta.
 * Los niveles con desbloqueo coinciden con domain/unlocks.ts; los demás enseñan mecánicas que no tienen candado.
 * Tabla completa y explicación: docs/TUTORIAL.md.
 */
import { UNLOCK_LEVEL } from './unlocks';
import { TUTORIAL_BET } from './tutorialMatch';

export interface TutorialStep {
  /** id estable (se guarda en la cuenta: no se cambia nunca) */
  id: string;
  /** nivel con el que aparece */
  level: number;
  title: string;
  /** lo que se desbloquea con este nivel (se ve como una banda "NUEVO"); ausente = sin desbloqueo */
  unlock?: string;
  /** páginas del aviso (texto corto cada una) */
  pages: string[];
  /**
   * (04-12-2026, usuario) aviso con TÍTULO GRANDE (como DESCONCENTRACIÓN): título amarillo, las páginas en blanco debajo, reloj de 2 s y
   * TOCA PARA CONTINUAR (ui/TutorialDialog.titleNotice), en vez del panel con ¡ENTENDIDO!
   */
  card?: boolean;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'l01-bienvenida',
    level: 1,
    title: 'BIENVENIDO',
    pages: [
      'Mueve a tu personaje con el joystick y golpea la pelota con un toque cuando llegue a ti.',
      'Para sacar, lanza la pelota y golpéala en el momento justo. Si aciertas, ¡SAQUE PERFECTO!',
      'Cada partida completada te da una ruleta y EXP. Sube de nivel para desbloquear habilidades.',
    ],
  },
  {
    id: 'l02-defensivo',
    level: UNLOCK_LEVEL.defensive,
    title: 'DEFENSIVO',
    unlock: 'DEFENSIVO (DASH)',
    pages: [
      'Cuando la pelota va lejos, pulsa el botón DEFENSIVO: te lleva hasta ella y devuelves seguro.',
      'Tiene recarga: úsalo en el momento justo. En la Tienda hay otros poderes defensivos.',
    ],
  },
  {
    id: 'l03-direcciones',
    level: 3,
    title: 'DIRECCIÓN DEL GOLPE',
    pages: ['Al golpear, el joystick decide hacia dónde va: abajo = cortita, arriba = globo, izquierda o derecha = a esa esquina.'],
  },
  {
    id: 'l04-especial',
    level: UNLOCK_LEVEL.special,
    title: 'ESPECIAL',
    unlock: 'ESPECIAL (SMASH)',
    pages: [
      'Pulsa ESPECIAL para armar tu golpe: el siguiente sale como una bola de poder.',
      'Si el rival la toca, sale despedido y queda aturdido. Tiene recarga. Más poderes en la Tienda.',
    ],
  },
  {
    id: 'l05-timing',
    level: 5,
    title: 'PERFECT TIMING',
    pages: ['Fíjate en el aro: si tocas justo cuando la pelota llega, el golpe es BIEN o PERFECTO. Los perfectos seguidos hacen una racha.'],
  },
  {
    id: 'l06-ulti',
    level: UNLOCK_LEVEL.ulti,
    title: 'ULTI',
    unlock: 'ULTI',
    pages: [
      'La ULTI se carga ganando puntos. Cuando está lista, el botón ESPECIAL cambia: púlsalo para lanzar tu golpe más espectacular.',
      'Si alcanza al rival, lo aturde y le hace perder la raqueta.',
    ],
  },
  {
    id: 'l07-globo',
    level: 7,
    title: 'GLOBO Y REMATE',
    pages: ['Si el rival te tira un globo, aparece un círculo en el suelo: colócate dentro y remata con un golpe fuerte.'],
  },
  {
    id: 'l08-estilos',
    level: UNLOCK_LEVEL.styles,
    title: 'ESTILOS DE COLOR',
    unlock: 'ESTILOS',
    pages: ['En PERSONAJE puedes cambiar el color de la ropa de tu personaje. Algunos estilos se ganan en el Pase de Temporada.'],
  },
  {
    id: 'l09-estirada-tienda',
    level: 9,
    title: 'ESTIRADA Y TIENDA',
    pages: [
      'Si la pelota está lejos, tu personaje se lanza a por ella: es la estirada.',
      'La TIENDA vende poderes. Los normales y especiales se compran con el dinero que ganas jugando; los demás, con dinero real.',
    ],
  },
  {
    id: 'l10-efecto-pelota',
    level: UNLOCK_LEVEL.trail,
    title: 'EFECTO PELOTA',
    unlock: 'EFECTO PELOTA',
    pages: ['Tu pelota puede dejar una estela de color. Se compra en la Tienda y se equipa en PERSONAJE.'],
  },
  {
    // (03-12-2026, usuario) tras el 2v2 del nivel 11 termina el tutorial: desde el 12 partidos completos; la Liga, en el nivel 20
    id: 'l12-fin-tutorial',
    level: 12,
    title: '¡TUTORIAL TERMINADO!',
    card: true,
    pages: ['Ya puedes jugar partidos completos.', 'Llega al nivel 20 para jugar en las LIGAS.'],
  },
  {
    id: 'l11-duelo',
    level: 11,
    title: 'DUELO EN LA RED',
    pages: ['Cuando tú y el rival llegan a la red empieza un DUELO: toca en el momento justo para ganar la ronda.'],
  },
  {
    id: 'l12-cargando',
    level: UNLOCK_LEVEL.charge,
    title: 'DISEÑOS DE CARGA',
    unlock: 'DISEÑOS DE CARGANDO GOLPE',
    pages: ['En PERSONAJE puedes cambiar el diseño de tu carga. Compra nuevos diseños en la TIENDA.'],
  },
  {
    id: 'l13-poderes',
    level: 13,
    title: 'TUS PODERES',
    pages: ['En PERSONAJE cambias tu ESPECIAL, tu DEFENSIVO y tu ULTI por los que compres en la Tienda. Cada uno tiene su rareza.'],
  },
  {
    id: 'l14-pase',
    level: UNLOCK_LEVEL.pass,
    title: 'PASE DE TEMPORADA',
    pages: ['El PASE da premios por jugar: gratis y premium. Toda la EXP que ganas lo llena.'],
  },
  {
    id: 'l15-zona',
    level: UNLOCK_LEVEL.zone,
    // (25-11-2026, usuario) la ZONA y el saque con efecto ya no van en el mismo nivel: cada uno su aviso (el id de este no cambia)
    title: 'ZONA',
    unlock: 'ZONA',
    pages: ['La ZONA te hace más fuerte durante un rato del partido. Mejora sus atributos con Rayos en PERSONAJE.'],
  },
  // (02-12-2026, usuario) el aviso del SAQUE CON EFECTO (nivel 15) se quitó: se enseña y se desbloquea en el nivel 2 (partido guiado)
  {
    id: 'l16-ranked',
    level: 16,
    title: 'LIGA',
    pages: ['En la LIGA apuestas monedas: ganar paga el doble de la entrada. Tu puesto en la liga es lo que ganas en la semana: llega a la meta y el domingo subes de liga.'],
  },
  {
    id: 'l17-ligas',
    level: 17,
    title: 'LIGAS',
    pages: ['Cada semana que juegues al menos 3 partidas cobras el premio de tu liga. Cuanto más alto, mejor el premio.'],
  },
  {
    id: 'l18-rivales',
    level: 18,
    title: 'RIVALES MÁS FUERTES',
    pages: ['Cuanto más subes de nivel, más fuertes son tus rivales. Usa tus poderes con cabeza.'],
  },
  {
    id: 'l19-combinar',
    level: 19,
    title: 'COMBINA TUS PODERES',
    pages: ['DEFENSIVO, ESPECIAL y ULTI tienen recarga. Elige bien cuándo usar cada uno.'],
  },
  {
    id: 'l20-maximo',
    level: 20,
    title: '¡NIVEL MÁXIMO!',
    pages: ['Lo tienes todo desbloqueado. Ahora sube de liga y consigue todos los poderes de la Tienda.'],
  },
];

/**
 * (24-11-2026, usuario) REGALOS del tutorial: al llegar al nivel se le dan (si aún no los tiene). GRIS = color de ropa para todos sus personajes
 * (ítem `color:gris`); AZUL = estela de pelota. Los da `grantTutorialGifts` (domain/operations.ts).
 */
export const TUTORIAL_GIFTS: { level: number; item: string }[] = [
  { level: UNLOCK_LEVEL.charge, item: 'charge:pulso' }, // (09-12-2026, usuario) con CARGANDO GOLPE: el PULSO
  // (09-12-2026, usuario) el GRIS ya no se regala aquí: sale en la sorpresa de color del nivel 17 del Pase (battlePassConfig GRIS)
  { level: UNLOCK_LEVEL.trail, item: 'style:blue' }, // con EFECTO PELOTA
];

export const GUIDE = {
  welcome: 'guide-welcome',
  firstMatch: 'guide-first-match',
  defensive: 'guide-defensive',
  profile: 'guide-profile',
  spin: 'guide-spin',
  l3: 'guide-l3',
  pass: 'guide-pass', // (26-11-2026, usuario) nivel 5: el PASE (cobrar lo juntado)
  shop: 'guide-shop', // (26-11-2026, usuario) nivel 5: la TIENDA (regalo y un defensivo)
  /** (26-11-2026) explicación del PERFIL (nivel 2): faltaba aquí y migrate la borraba al recargar (salía otra vez) */
  profileInfo: 'perfil-info',
  masteryInfo: 'guide-mastery-info',
  shopGift: 'guide-shop-gift', // (26-11-2026, usuario) el regalo de la guía de la tienda (aunque ya se recogiera el del día)
  friends: 'guide-friends',
  l5: 'guide-l5', // (26-11-2026, usuario) partido guiado del nivel 5: DROP SHOT 0 y SMASH con el círculo // (26-11-2026, usuario) nivel 5: ya puedes jugar con tus AMIGOS // (25-11-2026, usuario) partido guiado del nivel 3: cortita, remate, ESPECIAL del rival
  daily: 'guide-daily', // (25-11-2026, usuario) nivel 3, menú: abrir el PREMIO DIARIO y cobrarlo (antes del partido del nivel 3)
  zone: 'guide-zone', // (27-11-2026, usuario) nivel 8: PERSONAJE › ZONA desbloqueada (como la ULTI del nivel 6)
  l8: 'guide-l8', // (27-11-2026, usuario) partido guiado del nivel 8: ZONA y DESCONCENTRACIÓN
  l9: 'guide-l9',
  l7: 'guide-l7', // (27-11-2026, usuario) partido guiado del nivel 7: ESTIRADA y DUELO RED
  l6: 'guide-l6', // (27-11-2026, usuario) partido guiado del nivel 6: 2-2, tu ULTI y la del rival
  ulti: 'guide-ulti', // (27-11-2026, usuario) nivel 6: PERSONAJE › ULTI desbloqueada (como el ESPECIAL del nivel 4)
  special: 'guide-special', // (25-11-2026, usuario) nivel 4, tras los premios: PERSONAJE › ESPECIAL desbloqueado (como el DEFENSIVO del nivel 2)
  // (03-12-2026, usuario) nivel 10, tras los premios: PERSONAJE › CARGANDO GOLPE y JUGAR ahora APUESTA
  // (04-12-2026, usuario) el botón 2v2 queda disponible en el nivel 11 (antes en el 10), justo antes de su partido guiado
  doubles: 'guide-2v2',
  charge: 'guide-charge',
  bet: 'guide-bet',
  /** (03-12-2026, usuario) nivel 11: ¡VAMOS AL 2v2! → botón 2v2 → partido 2v2 con 3 bots (TENDRÁS UN COMPAÑERO) */
  l11: 'guide-l11',
  /** (03-12-2026, usuario) nivel 12: al abrir el 2v2 por primera vez se enseña su APUESTA (desde el 12 se apuesta en 2v2) */
  bet2v2: 'guide-bet-2v2',
  /** (04-12-2026, usuario) nivel 12, al empezar el primer partido completo: A 2 JUEGOS (puntos 15, 30, 40, AD) */
  fullMatch: 'guide-full-match',
  /** (09-12-2026, usuario) MASCOTAS recién desbloqueadas (LIGA PLATA): la card se abre con su animación y la mano (una vez) */
  pets: 'guide-pets',
} as const;
/** nivel desde el que se apuesta en el 2v2 (el diálogo muestra la tarjeta de apuesta) */
export const BET_2V2_LEVEL = 12;
/** nivel con el que se abre el 2v2 (MenuScene, invitaciones de amigos) y su guía. (04-12-2026, usuario) 11 (antes 10) */
export const DOUBLES_LEVEL = 11;
export type GuidedMatch = 'first' | 'spin' | 'l3' | 'l4' | 'l5' | 'l6' | 'l7' | 'l8' | 'l9';
export const GUIDE_FIRST_WHEEL = 'guide-first-wheel';
export function guidedStep(level: number, seen: readonly string[] = []) {
  if (level === 1 && !seen.includes(GUIDE.firstMatch)) return 'play';
  if (!seen.includes(GUIDE.firstMatch)) return null;
  if (!seen.includes(GUIDE.defensive)) return 'defensive';
  if (!seen.includes(GUIDE.profile)) return 'profile';
  if (!seen.includes(GUIDE.spin)) return 'spin';
  if (level >= 3 && !seen.includes(GUIDE.daily)) return 'daily';
  if (level === 3 && !seen.includes(GUIDE.l3)) return 'l3';
  if (level >= UNLOCK_LEVEL.special && !seen.includes(GUIDE.special)) return 'special';
  // (26-11-2026, usuario) nivel 4, ya equipado el ESPECIAL: el menú sigue oscuro y guía a JUGAR (hasta subir de nivel)
  if (level === UNLOCK_LEVEL.special) return 'l4';
  // (26-11-2026, usuario) nivel 5: primero el PASE (cobrar los premios) y luego la TIENDA
  if (level >= UNLOCK_LEVEL.pass && !seen.includes(GUIDE.pass)) return 'pass';
  if (level >= UNLOCK_LEVEL.pass && !seen.includes(GUIDE.shop)) return 'shop';
  if (level >= UNLOCK_LEVEL.pass && !seen.includes(GUIDE.friends)) return 'friends';
  // (27-11-2026, usuario) nivel 6: PERSONAJE › ULTI (deslizar, ver la demostración y EQUIPAR)
  if (level >= UNLOCK_LEVEL.ulti && !seen.includes(GUIDE.ulti)) return 'ulti';
  // (27-11-2026, usuario) nivel 6, ya equipada la ULTI: el menú guía a JUGAR su partido guiado (hasta ganarlo)
  if (level === UNLOCK_LEVEL.ulti && !seen.includes(GUIDE.l6)) return 'l6';
  // (27-11-2026, usuario) nivel 8: PERSONAJE › ZONA (deslizar, ver la demostración y EQUIPAR)
  if (level >= UNLOCK_LEVEL.zone && !seen.includes(GUIDE.zone)) return 'zone';
  // (03-12-2026, usuario) nivel 10: 1) PERSONAJE › CARGANDO GOLPE (ver la demostración y EQUIPAR), 2) APOSTAR hasta superar el nivel.
  // Una búsqueda cancelada o un partido abandonado mantienen la guía.
  // (04-12-2026, usuario) nivel 11: 1) el 2v2 queda disponible (doubles), 2) su partido guiado (l11).
  if (level >= DOUBLES_LEVEL && !seen.includes(GUIDE.doubles)) return 'doubles';
  if (level >= UNLOCK_LEVEL.charge && !seen.includes(GUIDE.charge)) return 'charge';
  if (level === TUTORIAL_BET.fromLevel) return 'bet';
  // La victoria en el 2v2 sube al nivel 12. Las partidas perdidas en versiones anteriores podían dejar la guía marcada en el nivel 11.
  if (level === 11) return 'l11';
  // (27-11-2026, usuario) nivel 7: el menú queda LIBRE (amigos, tienda, pase); al tocar JUGAR sale su partido guiado (MenuScene)
  return null;
}

/**
 * (24-11-2026, usuario) PROBAR TUTORIAL LVL (AJUSTES, solo modo desarrollo): lo que ya habría visto un jugador que llega al nivel `level`
 * jugando el tutorial entero (avisos de los niveles anteriores y los pasos guiados ya hechos). Al añadir pasos nuevos, que entren aquí.
 */
export function tutorialSeenBefore(level: number): string[] {
  const seen = TUTORIAL_STEPS.filter((s) => s.level < level).map((s) => s.id);
  if (level >= 2) seen.push(GUIDE.welcome, GUIDE.firstMatch);
  if (level >= 3) seen.push(GUIDE.defensive, GUIDE.profile, GUIDE.spin);
  if (level >= 4) seen.push(GUIDE.daily, GUIDE.l3);
  if (level >= 5) seen.push(GUIDE.special);
  if (level >= 6) seen.push(GUIDE.pass, GUIDE.shop, GUIDE.friends);
  if (level >= 7) seen.push(GUIDE.ulti, GUIDE.l6);
  if (level >= 8) seen.push(GUIDE.l7);
  if (level >= 9) seen.push(GUIDE.zone, GUIDE.l8);
  if (level >= 10) seen.push(GUIDE.l9);
  if (level >= 11) seen.push(GUIDE.charge, GUIDE.bet);
  if (level >= 12) seen.push(GUIDE.doubles, GUIDE.l11);
  if (level >= 13) seen.push(GUIDE.bet2v2, GUIDE.fullMatch);
  return seen;
}

const IDS = new Set([...TUTORIAL_STEPS.map((s) => s.id), ...Object.values(GUIDE)]);

/** ¿Es el id de un paso que existe? (para validar lo guardado). */
export function isTutorialId(v: unknown): v is string {
  return typeof v === 'string' && IDS.has(v);
}

/**
 * (25-11-2026, usuario) avisos del menú que todavía salen: el resto los reemplaza el tutorial guiado.
 * (04-12-2026, usuario) también ¡TUTORIAL TERMINADO! del nivel 12 (antes no salía: solo la bienvenida).
 */
export const MENU_NOTICES: ReadonlySet<string> = new Set(['l01-bienvenida', 'l12-fin-tutorial']);

/** Primer paso con nivel <= `level` que aún no se vio (en orden de nivel); null = nada pendiente. `only`: solo esos ids. */
export function pendingTutorial(level: number, seen: readonly string[] | undefined, only?: ReadonlySet<string>): TutorialStep | null {
  const done = new Set(seen ?? []);
  // ordenados por nivel: los pasos con desbloqueo siguen a unlocks.ts y pueden quedar fuera del orden de la lista
  return [...TUTORIAL_STEPS].sort((a, b) => a.level - b.level).find((s) => s.level <= level && !done.has(s.id) && (!only || only.has(s.id))) ?? null;
}
