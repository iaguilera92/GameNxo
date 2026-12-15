/**
 * PODERES del ESPECIAL (la habilidad SMASH): cómo se ve la pelota prendida y su golpe. Datos puros, sin Phaser.
 *
 * - (24-11-2026, usuario) DEFAULT es el inicial de todos (rareza Default). FUEGO ya no es gratis: se compra como los demás.
 * - HIELO, VIENTO, RAYO, SOMBRA y LUZ se compran en la Tienda (dinero o CLP); COMETA (épica) solo con dinero real.
 * - Se elige en PERSONALIZACIÓN (tarjeta SMASH → PODERES) y se guarda en `PlayerState.equipped.smash`.
 * - Cambia lo que se ve: la pelota, su estela, el aura al armarlo, la cinemática del golpe y el impacto. El golpe es el mismo
 *   (misma potencia, mismo aturdido). Lo ve también el rival en el 1v1 (acciones `smash-armed` / `smash-cine`, `data.element`).
 */
export type SmashPower = 'default' | 'fire' | 'ice' | 'wind' | 'lightning' | 'shadow' | 'light' | 'comet' | 'prism' | 'paint' | 'girasol' | 'dragon' | 'kraken' | 'lava' | 'pixel';

export interface SmashPowerDef {
  id: SmashPower;
  name: string;
  /** nombre de la pelota (tarjeta de la Tienda) */
  ball: string;
  desc: string;
  /** color de la interfaz (borde, texto) */
  color: number;
  css: string;
}

export const SMASH_POWERS: SmashPowerDef[] = [
  // (24-11-2026, usuario) DEFAULT: el inicial de todos. Brillo blanco suave, sin partículas grandes; aturde igual que los otros.
  { id: 'default', name: 'DEFAULT', ball: 'SMASH DEFAULT', desc: 'Pelota con un brillo blanco. Si el rival la toca, sale despedido.', color: 0xdfe8ff, css: '#eef4ff' },
  { id: 'fire', name: 'FUEGO', ball: 'SMASH DE FUEGO', desc: 'Bola de fuego con humo oscuro. Si el rival la toca, sale despedido.', color: 0xff6a2a, css: '#ffbc55' },
  { id: 'ice', name: 'HIELO', ball: 'SMASH DE HIELO', desc: 'Pelota helada con bruma de escarcha y cristales. Si el rival la toca, sale despedido.', color: 0x45b8ff, css: '#9fe2ff' },
  { id: 'wind', name: 'VIENTO', ball: 'SMASH DE VIENTO', desc: 'Pelota envuelta en un torbellino verde que deja ráfagas. Si el rival la toca, sale despedido.', color: 0x3fd68a, css: '#9cf5c2' },
  { id: 'lightning', name: 'RAYO', ball: 'SMASH DE RAYO', desc: 'Pelota cargada de electricidad que suelta chispas. Si el rival la toca, sale despedido.', color: 0xffd23f, css: '#ffe36b' },
  // (14-11-2026) nuevos
  { id: 'shadow', name: 'SOMBRA', ball: 'SMASH DE SOMBRA', desc: 'Esfera oscura envuelta en humo negro y llamas moradas. Si el rival la toca, sale despedido.', color: 0x9b4dff, css: '#c9a3ff' },
  // (12-11-2026) LUZ (antes ESTRELLA): luz pura, sin estrellas. El id guardado cambió de 'star' a 'light' (domain/migrate.ts lo convierte)
  { id: 'light', name: 'LUZ', ball: 'SMASH DE LUZ', desc: 'Esfera de luz pura que deslumbra con rayos y destellos. Si el rival la toca, sale despedido.', color: 0xfff0b0, css: '#fff6cc' },
  // (17-11-2026) COMETA (ÉPICA, decisión del usuario): la pelota cae envuelta en un meteorito con cola de fuego azul y estrellas; al impactar deja un
  // cráter con estrellas y un destello. Solo visual: el golpe es el mismo.
  { id: 'comet', name: 'COMETA', ball: 'SMASH COMETA', desc: 'Un meteorito con cola de fuego azul y estrellas. Al impactar deja un cráter. Si el rival lo toca, sale despedido.', color: 0x4f8dff, css: '#9cc4ff' },
  { id: 'prism', name: 'PRISMA', ball: 'SMASH PRISMA', desc: 'Un cristal giratorio envuelve la pelota. En el primer bote deja una huella luminosa y al alcanzar al rival se abre en dos abanicos de fragmentos.', color: 0xac6cff, css: '#e1bbff' },
  { id: 'paint', name: 'PINTURA', ball: 'SMASH PINTURA', desc: 'La pelota viaja envuelta en pintura fucsia y amarilla. Salpica la cancha al botar y se abre en dos brochazos al alcanzar al rival.', color: 0xff3e9b, css: '#ff9dd2' },
  // (10-12-2026, usuario) PIXEL (ÉPICA): la pelota en pixel art de 8 bits con estela de cuadraditos; bote y golpe al rival en píxeles, con un "K.O."
  // (hojas de Codex: art/especiales/pixel.png, impacto-pixel-suelo.png, impacto-pixel-rival.png). Solo visual: el golpe es el mismo.
  { id: 'pixel', name: 'PIXEL', ball: 'SMASH PIXEL', desc: 'La pelota se vuelve pixel art de 8 bits con una estela de cuadraditos y estalla con un K.O. de videojuego retro. Si el rival la toca, sale despedido.', color: 0xff3bd0, css: '#ffb3ee' },
  { id: 'girasol', name: 'GIRASOL', ball: 'SMASH GIRASOL', desc: 'Una flor dorada acompaña la pelota y deja pétalos al volar. Al impactar florece un girasol más pequeño que el de una ulti.', color: 0xf5bd28, css: '#ffe27a' },
  // (18-11-2026) DRAGÓN (LEGENDARIA, decisión del usuario): al cargarlo un DRAGÓN gigante de fuego se alza detrás del jugador y ruge (cinemática
  // propia); la pelota vuela como la cabeza de un dragón con su cuerpo serpenteando detrás y al impactar ruge una llamarada. Solo visual.
  { id: 'dragon', name: 'DRAGÓN', ball: 'SMASH DRAGÓN', desc: 'Un dragón de fuego se alza detrás de ti y la pelota vuela como su cabeza. Al impactar, ruge una llamarada y quema la cancha. Si el rival lo toca, sale despedido.', color: 0xff3b1e, css: '#ff9a6a' },
  // (09-12-2026, usuario) LAVA (LEGENDARIA): pelota envuelta en lava viva con corteza de roca (hoja de 8 cuadros); impacto y bote propios pendientes
  { id: 'lava', name: 'LAVA', ball: 'SMASH LAVA', desc: 'La pelota vuela envuelta en lava viva y roca ardiente, soltando gotas de magma. Si el rival la toca, sale despedido.', color: 0xff5a1a, css: '#ffb070' },
  { id: 'kraken', name: 'KRAKEN', ball: 'SMASH KRAKEN', desc: 'Tentáculos de agua envuelven la pelota, que deja espuma al volar y un remolino al impactar. Si el rival la toca, sale despedido.', color: 0x16cbea, css: '#9ff8ff' },
];

const IDS = new Set<string>(SMASH_POWERS.map((p) => p.id));

/** (09-12-2026, usuario) ÉPICOS y LEGENDARIOS: sin el halo de color alrededor del personaje mientras el ESPECIAL espera el golpe */
const NO_ARMED_GLOW = new Set<SmashPower>(['comet', 'prism', 'paint', 'pixel', 'girasol', 'dragon', 'kraken', 'lava']);
export function smashArmedGlow(el: SmashPower): boolean {
  // (15-12-2026, usuario) sin el círculo (halo) alrededor del personaje antes de golpear el ESPECIAL, en todos (partido, Tienda y PERSONALIZAR)
  void NO_ARMED_GLOW;
  void el;
  return false;
}

export function isSmashPower(v: unknown): v is SmashPower {
  return typeof v === 'string' && IDS.has(v);
}

/** Poder que se usa: el elegido (si es válido) o el DEFAULT. */
export function smashPowerOf(chosen: unknown): SmashPower {
  return isSmashPower(chosen) ? chosen : 'default';
}

export function smashPowerDef(id: SmashPower): SmashPowerDef {
  return SMASH_POWERS.find((p) => p.id === id) ?? SMASH_POWERS[0];
}

/** ¿Lo tiene el jugador? DEFAULT es de todos; el resto (también FUEGO, 24-11-2026) se compra en la Tienda (ítem `smash:<poder>`). */
export function smashOwned(owned: readonly string[], id: SmashPower): boolean {
  return id === 'default' || owned.includes(`smash:${id}`);
}
