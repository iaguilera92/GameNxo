/**
 * (08-12-2026, usuario) Mapa LAVA de EVENTOS: baldosas que se encienden y charcos temporales. Lógica pura (sin Phaser): fases, sorteo,
 * simetría entre las dos mitades y el pasillo libre. El dibujo es fx/LavaFx.ts y el efecto sobre los jugadores, EventosRun.
 *
 * Cada peligro pasa por AVISO (marca en el suelo + sonido) → ACTIVO (quema) → fin (las baldosas, luego ENFRIAMIENTO antes de la oleada
 * siguiente; los charcos parpadean el final de su vida). Nada quema sin aviso. Solo afecta al movimiento: la pelota lo atraviesa.
 *
 * Coordenadas de cancha (config.ts): x = largo (tu mitad x < NET_X, la del rival x > NET_X), y = ancho. Lo que sale en tu mitad sale
 * igual en la del rival (espejado por el centro, como net/mirror.ts): las dos mitades tienen la misma dificultad.
 */
import { COURT, NET_X } from '../../config';
import { EVENTOS } from '../../domain/eventosConfig';

const LAT_C = (COURT.top + COURT.bottom) / 2;
const mirrorX = (x: number) => COURT.left + COURT.right - x;
const mirrorY = (y: number) => 2 * LAT_C - y;

export type HazardPhase = 'warn' | 'active' | 'blink';
export interface Hazard {
  id: number;
  kind: 'tile' | 'puddle';
  /** 0 = tu mitad, 1 = la del rival */
  side: 0 | 1;
  /** baldosa: rectángulo; charco: centro y radio */
  x0: number; x1: number; y0: number; y1: number;
  x: number; y: number; r: number;
  phase: HazardPhase;
  /** ms dentro de la fase actual y su duración */
  t: number;
  dur: number;
}

export interface FieldEvents {
  /** salieron avisos nuevos (sonido de aviso) */
  warned: boolean;
  /** algo empezó a quemar */
  ignited: boolean;
}

export class LavaField {
  readonly hazards: Hazard[] = [];
  /** ms de intercambio en vivo de este punto (para el retraso inicial y la progresión) */
  liveMs = 0;
  private nextId = 1;
  private wave: 'idle' | 'warn' | 'active' | 'cool' = 'idle';
  private waveT = 0;
  private puddleIn = 0;
  /** columna libre (pasillo de fondo a red) de la oleada actual, en tu mitad; la del rival es la espejada */
  freeCol = 0;
  private serve = { x: COURT.left, y: LAT_C };

  constructor(private rnd: () => number = Math.random) {}

  /** Punto nuevo: sin lava, la cuenta del retraso inicial vuelve a cero. `serve` = dónde saca quien saca (los charcos no salen cerca). */
  reset(serve?: { x: number; y: number }) {
    this.hazards.length = 0;
    this.liveMs = 0;
    this.wave = 'idle';
    this.waveT = 0;
    this.puddleIn = EVENTOS.lava.puddles.everyMs * 0.5;
    this.freeCol = Math.floor(this.rnd() * EVENTOS.lava.tiles.cols);
    if (serve) this.serve = { ...serve };
  }

  /** factor de espera actual (1 al empezar; baja con lo que dura el intercambio) */
  paceFactor(): number {
    const p = EVENTOS.lava.progression;
    const steps = Math.floor(Math.max(0, this.liveMs - EVENTOS.lava.startDelayMs) / p.everyMs);
    return Math.max(p.minFactor, Math.pow(p.factor, steps));
  }

  /** `live` = el punto está en juego (intercambio, tras el saque). Fuera de juego todo se queda quieto. */
  tick(dtMs: number, live: boolean): FieldEvents {
    const ev: FieldEvents = { warned: false, ignited: false };
    if (!live) return ev;
    this.liveMs += dtMs;
    // peligros existentes: avanzan de fase
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.t += dtMs;
      if (h.t < h.dur) continue;
      if (h.phase === 'warn') {
        h.phase = 'active';
        h.t = 0;
        h.dur = h.kind === 'tile' ? EVENTOS.lava.tiles.activeMs : EVENTOS.lava.puddles.lifeMs - EVENTOS.lava.puddles.blinkMs;
        ev.ignited = true;
      } else if (h.phase === 'active' && h.kind === 'puddle') {
        h.phase = 'blink';
        h.t = 0;
        h.dur = EVENTOS.lava.puddles.blinkMs;
      } else this.hazards.splice(i, 1);
    }
    if (this.liveMs < EVENTOS.lava.startDelayMs) return ev;
    const f = this.paceFactor();
    if (EVENTOS.lava.tiles.enabled) this.tickTiles(dtMs, f, ev);
    if (EVENTOS.lava.puddles.enabled) this.tickPuddles(dtMs, f, ev);
    return ev;
  }

  private tickTiles(dtMs: number, f: number, ev: FieldEvents) {
    const T = EVENTOS.lava.tiles;
    this.waveT += dtMs;
    if (this.wave === 'idle') {
      this.spawnWave();
      ev.warned = true;
      return;
    }
    if (this.wave === 'warn' && this.waveT >= T.warnMs) this.setWave('active');
    else if (this.wave === 'active' && this.waveT >= T.activeMs) this.setWave('cool');
    else if (this.wave === 'cool' && this.waveT >= T.cooldownMs * f) {
      this.spawnWave();
      ev.warned = true;
    }
  }

  private setWave(w: LavaField['wave']) {
    this.wave = w;
    this.waveT = 0;
  }

  /** Celdas de la rejilla de tu mitad (fila 0 = tu línea de fondo). */
  cell(col: number, row: number) {
    const T = EVENTOS.lava.tiles;
    const len = (NET_X - COURT.left) / T.rows;
    const wid = (COURT.bottom - COURT.top) / T.cols;
    return { x0: COURT.left + row * len, x1: COURT.left + (row + 1) * len, y0: COURT.top + col * wid, y1: COURT.top + (col + 1) * wid };
  }

  private spawnWave() {
    const T = EVENTOS.lava.tiles;
    this.setWave('warn');
    this.freeCol = Math.floor(this.rnd() * T.cols);
    // tope de cobertura (las baldosas de una oleada nunca pasan de maxCoverage de la mitad, descontando los charcos)
    const cells = T.cols * T.rows;
    const halfArea = (NET_X - COURT.left) * (COURT.bottom - COURT.top);
    const puddleArea = this.hazards.filter((h) => h.kind === 'puddle' && h.side === 0).reduce((a, h) => a + Math.PI * h.r * h.r, 0);
    const room = Math.max(0, EVENTOS.lava.maxCoverage * halfArea - puddleArea);
    const max = Math.min(T.perWave, Math.floor(room / (halfArea / cells)));
    const free: { c: number; r: number }[] = [];
    for (let c = 0; c < T.cols; c++) for (let r = 0; r < T.rows; r++) if (c !== this.freeCol) free.push({ c, r });
    for (let k = 0; k < max && free.length; k++) {
      const { c, r } = free.splice(Math.floor(this.rnd() * free.length), 1)[0];
      const a = this.cell(c, r);
      this.add('tile', 0, a.x0, a.x1, a.y0, a.y1, T.warnMs);
      // la misma baldosa en la mitad del rival (espejada por el centro de la cancha)
      this.add('tile', 1, mirrorX(a.x1), mirrorX(a.x0), mirrorY(a.y1), mirrorY(a.y0), T.warnMs);
    }
  }

  private tickPuddles(dtMs: number, f: number, ev: FieldEvents) {
    const P = EVENTOS.lava.puddles;
    this.puddleIn -= dtMs;
    if (this.puddleIn > 0) return;
    this.puddleIn = P.everyMs * f;
    if (this.hazards.filter((h) => h.kind === 'puddle' && h.side === 0).length >= P.maxPerSide) return;
    const spot = this.pickPuddleSpot();
    if (!spot) return;
    this.add('puddle', 0, spot.x - P.radius, spot.x + P.radius, spot.y - P.radius, spot.y + P.radius, P.warnMs, spot.x, spot.y, P.radius);
    const mx = mirrorX(spot.x);
    const my = mirrorY(spot.y);
    this.add('puddle', 1, mx - P.radius, mx + P.radius, my - P.radius, my + P.radius, P.warnMs, mx, my, P.radius);
    ev.warned = true;
  }

  /** Sitio para un charco en tu mitad: dentro de la cancha, fuera del pasillo libre, lejos del saque y sin pasar el tope de cobertura. */
  private pickPuddleSpot(): { x: number; y: number } | null {
    const P = EVENTOS.lava.puddles;
    const lane = this.cell(this.freeCol, 0);
    const halfArea = (NET_X - COURT.left) * (COURT.bottom - COURT.top);
    const used = this.hazards.filter((h) => h.side === 0).reduce((a, h) => a + (h.kind === 'tile' ? (h.x1 - h.x0) * (h.y1 - h.y0) : Math.PI * h.r * h.r), 0);
    if (used + Math.PI * P.radius * P.radius > EVENTOS.lava.maxCoverage * halfArea) return null;
    // el sacador de este punto, llevado a tu mitad (si sacó el rival, su posición espejada)
    const sv = this.serve.x > NET_X ? { x: mirrorX(this.serve.x), y: mirrorY(this.serve.y) } : this.serve;
    for (let i = 0; i < 16; i++) {
      const x = COURT.left + P.radius + this.rnd() * (NET_X - COURT.left - P.radius * 2 - 40);
      const y = COURT.top + P.radius + this.rnd() * (COURT.bottom - COURT.top - P.radius * 2);
      if (y + P.radius > lane.y0 && y - P.radius < lane.y1) continue; // el pasillo libre queda libre
      if (Math.hypot(x - sv.x, y - sv.y) < P.serveClear) continue;
      if (this.hazards.some((h) => h.side === 0 && h.kind === 'puddle' && Math.hypot(h.x - x, h.y - y) < h.r + P.radius)) continue;
      return { x, y };
    }
    return null;
  }

  private add(kind: Hazard['kind'], side: 0 | 1, x0: number, x1: number, y0: number, y1: number, warnMs: number, cx?: number, cy?: number, r = 0) {
    this.hazards.push({ id: this.nextId++, kind, side, x0, x1, y0, y1, x: cx ?? (x0 + x1) / 2, y: cy ?? (y0 + y1) / 2, r, phase: 'warn', t: 0, dur: warnMs });
  }

  /** El peligro que quema en (x, y), si hay (solo los encendidos: el aviso no quema). */
  burningAt(x: number, y: number): Hazard | null {
    for (const h of this.hazards) {
      if (h.phase === 'warn') continue;
      if (h.kind === 'tile' ? x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1 : Math.hypot(x - h.x, y - h.y) <= h.r) return h;
    }
    return null;
  }
}
