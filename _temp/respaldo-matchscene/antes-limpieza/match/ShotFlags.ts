/**
 * TEMA: banderas del golpe en vuelo (paso 10): "este golpe es especial" (INFERNO, SUPER SMASH, DASH) y los datos del golpe propio que
 *       se envían por la red (netHit, netHitPending, netHitA). Juntas en un solo objeto (m.shot) para saber dónde están.
 * NO HACE: decidir cuándo se arman o se limpian (lo hacen golpes, poderes, red y puntos, como antes); el estado del punto (MatchState.ts).
 * ESTADO PROPIO: los campos de abajo (públicos: los leen y escriben varios temas; ver la tabla de dueños en MAPA.md).
 * ESCRIBE COMPARTIDO: nada fuera de sí mismo.
 * LEE: nada.
 * ETAPA del cuadro: ninguna. CICLO: vive todo el partido.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔.
 */
import type { InfernoElement } from '../../fx/InfernoFx';
import type { HitMsg } from '../../net/protocol';

export class ShotFlags {
  /** la pelota en vuelo es un INFERNO DRIVE (fuego en espiral) */
  infernoFlight = false;
  /** el INFERNO en vuelo ya hizo su explosión de suelo (o impactó al rival antes) */
  infernoBounced = true;
  /** elemento de la bola del INFERNO en vuelo (fx/InfernoFx): el poder de quien lo lanzó (fuego, hielo, viento, rayo) */
  infernoEl: InfernoElement = 'fire';
  superFlight = false;
  /** DASH en curso: el jugador espera en el punto y la devolución se fuerza en `t` s si hace falta */
  dashHit: { t: number; elapsed: number; x: number; y: number; sprint?: true; blink?: true; smashHit?: true; flash?: true; dog?: true; slowmo?: { side: number; started: boolean; rate: number } } | null = null;
  /** datos REALES del golpe propio que se enviarán en game:hit (los rellenan playerHit / executeServe / playerLunge / playerImpact) */
  netHit: Partial<Pick<HitMsg, 'charged' | 'overhead' | 'volley' | 'serveSpin' | 'serveExact' | 'lunge' | 'impact' | 'special' | 'shock' | 'chargePerfect' | 'defensive' | 'combo' | 'comboPush'>> = {};
  /** golpe propio pendiente de enviar (se envía con la pelota ya calculada) */
  netHitPending = false;
  /** a quién pertenece el golpe propio pendiente (0 = yo; 1 y 2 = un bot del host) */
  netHitA = 0;
}
