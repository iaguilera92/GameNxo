/** Zonas de los cuatro recogepelotas del estadio Diamante, medidas a lo largo de la cancha. */
import { COURT, NET_X } from '../config';

/** La línea de saque está a 0,538 de la mitad de la cancha, medida desde la red (igual que fx/meteorFx.ts serviceLineK). */
const SERVICE_LINE_K = 0.538;
export const DIAMOND_RETRIEVER = {
  /** línea de saque de nuestro lado (x de cancha): de ahí a la red es la zona del niño; hacia el fondo, la de la niña de espaldas */
  nearSplit: NET_X - (NET_X - COURT.left) * SERVICE_LINE_K,
  /** línea de saque del rival: de la red a ella, la niña de la red; más allá (fondo y pared), el niño del muro */
  farSplit: NET_X + (COURT.right - NET_X) * SERVICE_LINE_K,
  runMinMs: 300,
  runMaxMs: 850,
  reachMs: 110,
  liftMs: 240,
  returnMaxMs: 600,
} as const;

/**
 * 0: niño de la silla: la red de nuestro lado y los cuadrados donde recibimos el saque. 1: niña de la red: la red del lado rival y
 * los cuadrados donde el rival recibe. 2: niña de espaldas: el fondo de nuestro lado. 3: niño del muro: el fondo rival y lo que
 * queda tras rebotar en la pared.
 */
export function diamondRetrieverForX(x: number): 0 | 1 | 2 | 3 {
  if (x < NET_X) return x >= DIAMOND_RETRIEVER.nearSplit ? 0 : 2;
  return x < DIAMOND_RETRIEVER.farSplit ? 1 : 3;
}

