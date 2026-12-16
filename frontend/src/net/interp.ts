/**
 * INTERPOLACIÓN del rival en red (módulo puro, sin Phaser). El rival manda su estado ~20 veces/s; aquí se guardan
 * esos estados con su hora y se muestra al rival un poco en el pasado (`delayMs`), deslizándolo ENTRE dos posiciones
 * reales (sin tirones ni "patinar" hacia la última que llegó). También da su velocidad real para el ritmo de carrera.
 *
 * Hora de cada estado: se reparte con la separación que dice el emisor (`t`, su reloj) pero SIEMPRE acotada a su
 * llegada local (nunca en el futuro, nunca más de MAX_LAG ms antes de llegar). Así el retraso variable de la red
 * (jitter) no lo hace ir a saltos, y un reloj del emisor raro (cámara lenta, pausa, otra escala) no puede congelarlo:
 * en el peor caso se usa la hora de llegada. El desfase mínimo (recibido − enviado) se guarda aparte (minOffset).
 *
 * (16-12-2026) RETRASO ADAPTATIVO: `delayMs` ya no es fijo (100). Sale de lo medido: separación entre estados en movimiento
 * (la que dice el emisor) + 2,5 × jitter (cuánto varía la llegada frente a esa separación) + un poco del RTT, entre
 * DELAY_MIN y DELAY_MAX. Cambia como mucho DELAY_SLEW ms por segundo (el rival va un 2-3 % más rápido o lento un momento:
 * no se ve), así que nunca salta. Con buena red baja a ~60-70 ms (antes 100); con red mala sube hasta 140.
 */
export interface RemoteSnap {
  x: number;
  y: number;
  moving: boolean;
  dirX: number;
  facing: number;
  charging: boolean;
  stunned: boolean;
}

export interface InterpSample {
  x: number;
  y: number;
  /** velocidad real (unidades de cancha por segundo) entre los dos estados que se están mostrando */
  speed: number;
  /** "hambre": no hay un estado más nuevo que el instante mostrado (se queda en el último; con red lenta, se nota) */
  starved: boolean;
  /** sin estados nuevos desde hace más que la extrapolación: la última info ya no vale (p. ej. "corre" sin moverse) */
  stale?: boolean;
  /** estado (banderas) del instante que se muestra */
  snap: RemoteSnap;
}

type Entry = RemoteSnap & { t: number; st: number };

/** un estado se coloca como mucho esto antes de su llegada (ms) */
const MAX_LAG = 150;
/** arranque desde quieto: el movimiento empieza este tiempo antes del primer estado en movimiento (≈ un envío, 50 ms) */
const START_MS = 50;
/** sin estados nuevos: el rival sigue en su dirección como mucho este tiempo (ms) antes de quedarse quieto */
const EXTRAP_MS = 120;
/**
 * (20-11-2026, log AWS del 2v2) velocidad máxima creíble para seguir "adivinando" (unidades / s; PLAYER_SPEED = 330, el DASH ~3 veces). Más
 * rápido que esto entre dos estados no es una carrera sino un TELETRANSPORTE (DESTELLO de un bot, colocación del saque): no se extrapola
 * (antes, con 237 de salto en 50 ms, el bot salía disparado fuera de la cancha y volvía de golpe).
 */
const EXTRAP_MAX_SPEED = 1400;
/** retraso adaptativo: piso, techo (ms) y cuánto puede cambiar por segundo (ms/s) */
const DELAY_MIN = 60;
const DELAY_MAX = 140;
const DELAY_SLEW = 25;

export class RemoteInterp {
  private buf: Entry[] = [];
  private offset: number | null = null;
  /** retraso que se usa ahora (ms) y al que va (cambia suave, DELAY_SLEW) */
  private delay: number;
  private target: number;
  /** separación media entre estados en movimiento según el emisor (ms) y jitter medio de su llegada (ms) */
  private gap = 50;
  private jitter = 10;
  private rtt = 0;
  private lastRecv = -1;
  private lastSample = -1;

  /** `startMs`: retraso inicial; `adaptive` = false lo deja fijo (como antes) */
  constructor(startMs = 100, private readonly adaptive = true) {
    this.delay = this.target = startMs;
  }

  /** retraso actual con que se muestra al rival (ms) */
  get delayMs(): number {
    return this.delay;
  }

  /** retraso al que se está yendo (diagnóstico) */
  get targetDelayMs(): number {
    return this.target;
  }

  /** jitter medido (ms, diagnóstico) */
  get jitterMs(): number {
    return this.jitter;
  }

  /** ida y vuelta medida por el ping (ms): con más RTT la red suele variar más; sube un poco el retraso */
  setRtt(ms: number) {
    if (Number.isFinite(ms) && ms >= 0) this.rtt = ms;
  }

  /** Recalcula el retraso objetivo con lo medido (solo con estados en movimiento seguidos: los latidos de quieto no cuentan). */
  private measure(senderT: number, recvT: number, last: Entry | undefined, s: RemoteSnap) {
    const lr = this.lastRecv;
    this.lastRecv = recvT;
    if (!this.adaptive || !last || lr < 0 || !s.moving || !last.moving || last.st === -Infinity) return;
    const sg = senderT - last.st;
    const rg = recvT - lr;
    if (!(sg > 0 && sg < 200 && rg < 400)) return;
    this.gap += (sg - this.gap) * 0.1;
    const dev = Math.abs(rg - sg);
    // sube rápido (un tirón de la red se nota ya) y baja despacio (que un rato bueno no lo deje al límite)
    this.jitter += (dev - this.jitter) * (dev > this.jitter ? 0.25 : 0.02);
    const t = this.gap + 2.5 * this.jitter + Math.min(20, this.rtt * 0.05);
    this.target = Math.max(DELAY_MIN, Math.min(DELAY_MAX, t));
  }

  /** desfase mínimo visto (recibido − enviado, ms); null = aún sin estados */
  get minOffset(): number | null {
    return this.offset;
  }

  /** Estado recibido: `senderT` = su hora (ms), `recvT` = hora local de llegada (ms). */
  push(senderT: number, recvT: number, s: RemoteSnap) {
    if (!Number.isFinite(senderT)) senderT = recvT;
    const off = recvT - senderT;
    if (this.offset === null || off < this.offset) this.offset = off;
    else this.offset += (off - this.offset) * 0.002;
    const last = this.buf[this.buf.length - 1];
    this.measure(senderT, recvT, last, s);
    // separación del emisor desde el anterior (acotada), pegada a la hora de llegada. Una hora del emisor que no crece
    // (servidor antiguo que la recortaba, reloj raro) NO descarta el estado: se coloca a su hora de llegada.
    const sane = !!last && last.st !== -Infinity && senderT > last.st && senderT - last.st < 1000;
    const ideal = !last ? recvT : sane ? last.t + (senderT - last.st) : recvT;
    const t = Math.min(recvT, Math.max(recvT - MAX_LAG, ideal, last ? last.t + 1 : -Infinity));
    // ARRANQUE: quieto se manda un latido cada 250 ms; si el primer estado en movimiento llega tras un latido viejo, el
    // rival se deslizaría desde ahí todo ese rato (parece que arranca tarde y luego "se alcanza"). Se repite la posición
    // quieta justo antes (START_MS) para que el movimiento empiece cuando de verdad empezó.
    if (last && !last.moving && s.moving && t - last.t > START_MS * 2) {
      this.buf.push({ ...last, t: t - START_MS, st: senderT - START_MS });
    }
    // (...s primero: el estado recibido trae su propio `t` = reloj del EMISOR, que no debe pisar la hora local)
    this.buf.push({ ...s, t, st: senderT });
    if (this.buf.length > 60) this.buf.shift();
  }

  /**
   * Ancla: el rival está AHORA en `s` (golpe, teletransporte, cinemática…). Se muestra ahí desde ya y los estados
   * siguientes continúan desde este punto.
   */
  reset(now: number, s: RemoteSnap) {
    this.buf = [{ ...s, t: now - this.delay, st: -Infinity }];
  }

  /** estados guardados (diagnóstico) */
  get size() {
    return this.buf.length;
  }

  clear() {
    this.buf = [];
    this.offset = null;
    this.lastRecv = -1;
  }

  /** Posición a mostrar en `now` (ms, reloj local). null = aún no hay estados. */
  sample(now: number): InterpSample | null {
    const b = this.buf;
    if (!b.length) return null;
    // el retraso va hacia el objetivo como mucho DELAY_SLEW ms por segundo (sin saltos del rival)
    if (this.lastSample >= 0 && this.delay !== this.target) {
      const step = (Math.min(100, Math.max(0, now - this.lastSample)) / 1000) * DELAY_SLEW;
      this.delay = this.target > this.delay ? Math.min(this.target, this.delay + step) : Math.max(this.target, this.delay - step);
    }
    this.lastSample = now;
    const rt = now - this.delay;
    // quitar lo que ya quedó atrás (se conserva uno anterior al instante mostrado)
    while (b.length > 2 && b[1].t <= rt) b.shift();
    const a = b[0];
    if (rt <= a.t || b.length === 1) return { x: a.x, y: a.y, speed: 0, snap: a, starved: b.length === 1 && rt > a.t, stale: rt - a.t > EXTRAP_MS };
    const c = b[1];
    if (rt >= c.t) {
      // sin estados nuevos: si venía corriendo, sigue un poco en su dirección (EXTRAP_MS) en vez de frenar en seco y
      // saltar cuando llegue el siguiente; luego se queda en el último
      const dt = (c.t - a.t) / 1000;
      const stale = rt - c.t > EXTRAP_MS;
      const vx = dt > 0 ? (c.x - a.x) / dt : 0;
      const vy = dt > 0 ? (c.y - a.y) / dt : 0;
      if (c.moving && a.moving && dt >= 0.02 && Math.hypot(vx, vy) <= EXTRAP_MAX_SPEED) {
        const ex = Math.min(rt - c.t, EXTRAP_MS) / 1000;
        return { x: c.x + vx * ex, y: c.y + vy * ex, speed: stale ? 0 : Math.hypot(vx, vy), snap: c, starved: true, stale };
      }
      return { x: c.x, y: c.y, speed: 0, snap: c, starved: true, stale };
    }
    const k = (rt - a.t) / (c.t - a.t);
    const dt = (c.t - a.t) / 1000;
    const speed = dt > 0 ? Math.hypot(c.x - a.x, c.y - a.y) / dt : 0;
    return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k, speed, snap: a, starved: false };
  }
}
