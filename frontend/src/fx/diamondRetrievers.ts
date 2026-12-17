/** Zonas de los cuatro recogepelotas del estadio Diamante, medidas a lo largo de la cancha. */
import { COURT, NET_X } from '../config';

export const DIAMOND_RETRIEVER = {
  nearSplit: (COURT.left + NET_X) / 2,
  farSplit: (NET_X + COURT.right) / 2,
  runMinMs: 300,
  runMaxMs: 850,
  reachMs: 110,
  liftMs: 240,
  returnMaxMs: 600,
} as const;

/**
 * 0: niño de la red (nuestro lado); 1: niña de la red (mitad del rival, cerca de la red); 2: fondo del jugador;
 * 3: niño de pie junto al muro del fondo rival (16-12-2026).
 */
export function diamondRetrieverForX(x: number): 0 | 1 | 2 | 3 {
  if (x < NET_X) return x >= DIAMOND_RETRIEVER.nearSplit ? 0 : 2;
  return x < DIAMOND_RETRIEVER.farSplit ? 1 : 3;
}
