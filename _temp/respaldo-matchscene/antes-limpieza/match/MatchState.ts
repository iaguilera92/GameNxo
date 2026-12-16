/**
 * TEMA: estado compartido del punto (paso 10): fase, quién saca, saque en curso, botes y faltas. Es lo que define el punto y lo leen
 *       todos los temas; se escribe SOLO con estos setters con nombre, que dejan anotado quién lo cambió (history, para depurar).
 * NO HACE: el último en golpear (MatchScene.lastHitter / recordHit: ya es su setter con nombre), el marcador (score), la pelota, los
 *          actores, las banderas del golpe en vuelo (ShotFlags.ts).
 * ESTADO PROPIO (private): _phase, _server, _serving, _bounces, _faults; history (últimos cambios con su motivo).
 * ESCRIBE COMPARTIDO: nada fuera de sí mismo.
 * LEE: nada (lo usan todos: m.phase, m.bounces… son getters de la escena hacia aquí).
 * ETAPA del cuadro: ninguna (cambia por eventos del partido). CICLO: vive todo el partido; lo reinician startPoint / create con los setters.
 * CASOS: usuario ✔ · rival bot ✔ · rival online ✔ (cada teléfono tiene el suyo; la red no cambia).
 */
import type { Phase, Who } from './types';

/** un cambio del estado compartido: qué, a qué valor, quién (método) y cuándo (ms de la página) */
export interface StateChange {
  what: 'phase' | 'server' | 'serving' | 'bounces' | 'faults';
  v: unknown;
  why: string;
  at: number;
}
const HISTORY_MAX = 40;

export class MatchState {
  private _phase: Phase = 'intro';
  private _server: Who = 'player';
  private _serving = false;
  private _bounces = 0;
  private _faults = 0;
  /** últimos cambios (para depurar desde la consola: scene.state.history) */
  readonly history: StateChange[] = [];

  get phase() {
    return this._phase;
  }
  get server() {
    return this._server;
  }
  get serving() {
    return this._serving;
  }
  get bounces() {
    return this._bounces;
  }
  get faults() {
    return this._faults;
  }

  setPhase(p: Phase, why: string) {
    if (p !== this._phase) this.note('phase', p, why);
    this._phase = p;
  }
  setServer(w: Who, why: string) {
    if (w !== this._server) this.note('server', w, why);
    this._server = w;
  }
  setServing(v: boolean, why: string) {
    if (v !== this._serving) this.note('serving', v, why);
    this._serving = v;
  }
  /** un bote más de la pelota en este golpe */
  countBounce(why: string) {
    this._bounces++;
    this.note('bounces', this._bounces, why);
  }
  setBounces(n: number, why: string) {
    if (n !== this._bounces) this.note('bounces', n, why);
    this._bounces = n;
  }
  addFault(why: string) {
    this._faults++;
    this.note('faults', this._faults, why);
  }
  setFaults(n: number, why: string) {
    if (n !== this._faults) this.note('faults', n, why);
    this._faults = n;
  }

  private note(what: StateChange['what'], v: unknown, why: string) {
    const h = this.history;
    h.push({ what, v, why, at: performance.now() });
    if (h.length > HISTORY_MAX) h.splice(0, h.length - HISTORY_MAX);
  }
}
