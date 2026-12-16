/**
 * TEMA: banderas del golpe en vuelo: "este golpe es especial" (INFERNO, SUPER SMASH, DASH) y los datos del golpe propio que
 * se envían por la red (netHit, netHitPending, netHitA). Juntas en un solo objeto (m.shot) para saber dónde están.
 * NO HACE: decidir cuándo se arman o se limpian (lo deciden golpes, poderes, red y puntos); el estado del punto (MatchState.ts).
 *          Los campos son privados: se leen libre y se cambian SOLO con los métodos de abajo (un solo dueño).
 * ESTADO PROPIO (private): _infernoFlight, _infernoBounced, _infernoEl, _superFlight, _dashHit, _netHit, _netHitPending, _netHitA.
 * ESCRIBE COMPARTIDO: nada fuera de sí mismo.
 * LEE: nada.
 * ETAPA del cuadro: ninguna. CICLO: vive todo el partido.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔.
 */
import type { InfernoElement } from '../../fx/InfernoFx';
import type { HitMsg } from '../../net/protocol';

export type DashHit = { t: number; elapsed: number; x: number; y: number; sprint?: true; blink?: true; smashHit?: true; flash?: true; dog?: true; slowmo?: { side: number; started: boolean; rate: number } };
export type NetHitData = Partial<Pick<HitMsg, 'charged' | 'overhead' | 'volley' | 'serveSpin' | 'serveExact' | 'lunge' | 'impact' | 'special' | 'shock' | 'chargePerfect' | 'defensive' | 'combo' | 'comboPush'>>;

export class ShotFlags {
  private _infernoFlight = false;
  private _infernoBounced = true;
  private _infernoEl: InfernoElement = 'fire';
  private _superFlight = false;
  private _dashHit: DashHit | null = null;
  private _netHit: NetHitData = {};
  private _netHitPending = false;
  private _netHitA = 0;

  /** la pelota en vuelo es un INFERNO DRIVE / ULTI (bola de fuego) */
  get infernoFlight() { return this._infernoFlight; }
  /** el INFERNO en vuelo ya hizo su explosión de suelo (o impactó al rival antes) */
  get infernoBounced() { return this._infernoBounced; }
  /** elemento de la bola del INFERNO en vuelo (fx/InfernoFx): el poder de quien lo lanzó */
  get infernoEl() { return this._infernoEl; }
  /** el golpe en vuelo es un SUPER SMASH */
  get superFlight() { return this._superFlight; }
  /** DASH en curso: el jugador espera en el punto y la devolución se fuerza en `t` s si hace falta */
  get dashHit() { return this._dashHit; }
  /** datos REALES del golpe propio que se enviarán en game:hit */
  get netHit() { return this._netHit; }
  /** golpe propio pendiente de enviar (se envía con la pelota ya calculada) */
  get netHitPending() { return this._netHitPending; }
  /** a quién pertenece el golpe propio pendiente (0 = yo; 1 y 2 = un bot del host) */
  get netHitA() { return this._netHitA; }

  /** sale una bola de INFERNO / ULTI: en vuelo y aún sin su explosión de suelo (el elemento, si se da) */
  launchInfernoBall(el?: InfernoElement) {
    this._infernoFlight = true;
    this._infernoBounced = false;
    if (el !== undefined) this._infernoEl = el;
  }
  /** la bola de INFERNO terminó (impacto o fin del punto): ya no vuela y no queda explosión de suelo pendiente */
  endInfernoBall() {
    this._infernoFlight = false;
    this._infernoBounced = true;
  }
  setInfernoFlight(v: boolean) { this._infernoFlight = v; }
  setInfernoBounced(v: boolean) { this._infernoBounced = v; }
  setInfernoEl(v: InfernoElement) { this._infernoEl = v; }
  setSuperFlight(v: boolean) { this._superFlight = v; }
  setDashHit(v: DashHit | null) { this._dashHit = v; }
  setNetHit(v: NetHitData) { this._netHit = v; }
  setNetHitPending(v: boolean) { this._netHitPending = v; }
  setNetHitA(v: number) { this._netHitA = v; }
}
