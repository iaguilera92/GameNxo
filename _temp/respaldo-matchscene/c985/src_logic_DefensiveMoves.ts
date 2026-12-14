// Movimientos de los DEFENSIVOS VOLTERETA y PATINAJE (lógica PURA, sin Phaser: la prueba tools/test-defensive-moves.mjs la
// importa tal cual). La escena (MatchScene) y los efectos (fx/iceTrailFx.ts) solo aplican estos números.
//
// Los dos hacen lo mismo que el resto de defensivos (te dejan en el punto de la pelota y la devolución queda asegurada,
// misma recarga que el DASH): solo cambia CÓMO te mueves, como una skin.
//   VOLTERETA  2 volteretas laterales en arco, con un toque de suelo (polvo) entre las dos; cae agachado y devuelve con un revés.
//   PATINAJE   patinas en línea hasta la pelota (sale rápido y se desliza al frenar) dejando un camino de hielo.

export interface Pt {
  x: number;
  y: number;
}

export const FLIP = {
  /** duración del recorrido (s): mínimo y máximo (el plan de la pelota manda dentro de ese rango) */
  airMin: 0.46,
  airMax: 0.8,
  /** altura de cada voltereta en el aire (en z) */
  height: 58,
  /** vueltas completas en todo el recorrido */
  turns: 2,
  /** curvatura lateral máxima del arco (u de cancha) */
  arc: 70,
  /** segundos antes del contacto en que cae (el revés arranca justo después, como el DESTELLO) */
  lead: 0.1,
} as const;

export const SKATE = {
  minT: 0.3,
  maxT: 0.62,
  /** segundos antes del contacto en que llega */
  lead: 0.04,
  /** inclinación del cuerpo al patinar (rad) */
  lean: 0.17,
  /** el camino de hielo: ancho en cancha (u), cuánto se queda entero (ms) y cuánto tarda en derretirse (ms) */
  width: 22,
  holdMs: 900,
  fadeMs: 1100,
} as const;

/** Lado (-1 / +1) hacia el que se mueve en pantalla (y de cancha): el sentido de las volteretas. Sin movimiento lateral, +1. */
export function flipSide(from: Pt, to: Pt): -1 | 1 {
  return to.y - from.y < 0 ? -1 : 1;
}

/**
 * Pose de la VOLTERETA en el instante `k` (0..1): posición en arco, altura (dos saltos que tocan el suelo en 0, 0,5 y 1) y giro
 * en radianes (FLIP.turns vueltas completas, hacia `side`).
 */
export function flipPose(from: Pt, to: Pt, k: number): { x: number; y: number; lift: number; spin: number } {
  const u = Math.max(0, Math.min(1, k));
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const side = flipSide(from, to);
  const arc = Math.min(len * 0.25, FLIP.arc) * Math.sin(Math.PI * u) * side;
  return {
    x: from.x + dx * u - (dy / len) * arc,
    y: from.y + dy * u + (dx / len) * arc,
    lift: FLIP.height * Math.abs(Math.sin(2 * Math.PI * u)),
    spin: Math.PI * 2 * FLIP.turns * u * side,
  };
}

/** Avance del PATINAJE (0..1): sale rápido y se desliza al frenar (desaceleración suave). */
export function skateEase(k: number): number {
  const u = Math.max(0, Math.min(1, k));
  return 1 - Math.pow(1 - u, 2.2);
}

/** Inclinación del cuerpo al patinar (rad): máxima al arrancar y se endereza al frenar, hacia el lado en que se mueve. */
export function skateLean(from: Pt, to: Pt, k: number): number {
  const u = Math.max(0, Math.min(1, k));
  return SKATE.lean * (1 - skateEase(u)) * flipSide(from, to);
}

/**
 * Tiempos y medidas del resto de DEFENSIVOS (antes constantes locales de MatchScene; ahora aquí para que la demostración del selector de
 * PERSONALIZAR, fx/powerDemo.ts, use exactamente los mismos números que el partido).
 *   SOMBRA      un clon de sombra corre hasta el punto (runMin..runMax s) y cambias tu lugar con él
 *   SUPERSALTO  salto en parábola hasta el punto (airMin..airMax s, `height` en z) y aterrizaje con onda de choque
 */
export const SHADOW = { runMin: 0.22, runMax: 0.5, tint: 0x5a32b8, alpha: 0.82 };
export const JUMP = { airMin: 0.42, airMax: 0.72, height: 120 };
/** DASH: tiempos del teletransporte (s). El rápido se usa cuando la pelota llega muy justa. */
export const DASH_WARP = { out: 0.11, delay: 0.04, in: 0.18, fastOut: 0.05, fastIn: 0.07 };
/**
 * DESTELLO (poder del DEFENSIVO, domain/defensivePowers.ts): teletransporte a la pelota con estela de movimiento rápido
 * y revés. Tiempos (s) de desaparecer / aparecer (los "fast" son para cuando la pelota va justa), `side` = cuánto a la
 * derecha de la pelota aparece (así la pelota queda a su izquierda y el revés es natural) y `swingLead` = cuánto antes
 * del contacto arranca el revés para que la raqueta llegue a la pelota justo cuando entra.
 */
export const BLINK = { out: 0.05, in: 0.1, fastOut: 0.03, fastIn: 0.05, side: 36, swingLead: 0.15 };

/**
 * RELÁMPAGO (DEFENSIVO ÉPICO, 18-11-2026): como el DESTELLO pero con un instante de carga: el personaje se vuelve azul neón (`chg`), se
 * convierte en un rayo que cruza la cancha dejando rayos en el suelo (`out`, casi un teletransporte) y aparece junto a la pelota (`in`) para
 * devolver de revés. Los "fast" son para cuando la pelota va justa. `side` y `swingLead`: como el DESTELLO.
 */
export const LIGHTNING = { chg: 0.16, out: 0.04, in: 0.1, fastChg: 0.04, fastOut: 0.03, fastIn: 0.05, side: 36, swingLead: 0.15 };

/**
 * TIEMPO LENTO (DEFENSIVO LEGENDARIO, 18-11-2026): el mundo va a `k` de velocidad mientras corres a la pelota (llegas `lead` s de juego antes
 * del contacto, con un mínimo de `minT` s para poder verlo) y entonces empieza una cinemática de `hitMs` ms con el partido congelado:
 * la cámara se acerca (`zoom`, en `zoomInMs`) y te estiras a por la pelota en cámara lenta (`leadMs` ms de estirada, a `spriteK`).
 */
/**
 * (09-12-2026, usuario) TIEMPO LENTO nuevo: el SPRINT del DASH (mismos sprites y sombras) con el mundo a cámara lenta (`k`) y un zoom suave (`cam`: fracción
 * del acercamiento de SLOWMO, ~1,12x); al llegar golpea como el DASH. La versión anterior (cinemática con estirada) sigue con localStorage 'dev.slowmoCine' = '1'.
 */
// (09-12-2026, usuario) k 0,3: ~1 s más hasta la pelota que con 0,45; `dark`: oscurecido de todo menos la pelota, tu personaje y tu mascota
export const SLOW_DASH = { k: 0.3, cam: 0.32, camRate: 1.4, demoZoom: 1.16, dark: 0.62 };
export const SLOWMO = { k: 0.4, minT: 0.6, lead: 0.1, hitMs: 2000, leadMs: 1000, zoomInMs: 700, zoom: 1.55, zoomEnd: 1.95, demoZoom: 1.7, dark: 0.62, ax: 40, ay: 80, focusLift: 120, spriteK: 0.44, side: 40 };
