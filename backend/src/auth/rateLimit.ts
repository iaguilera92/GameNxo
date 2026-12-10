/**
 * (09-12-2026) LÍMITE DE INTENTOS por clave (p. ej. la IP) en una ventana fija: frena a quien pruebe tokens o cree cuentas de invitado
 * en masa. En memoria (el servidor es UN proceso); se limpia solo.
 */
export class RateLimiter {
  private readonly hits = new Map<string, { n: number; reset: number }>();

  constructor(private readonly max: number, private readonly windowMs: number, private readonly now: () => number = Date.now) {}

  /** true = permitido (y lo cuenta); false = pasó el límite en esta ventana */
  take(key: string): boolean {
    const t = this.now();
    if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (v.reset <= t) this.hits.delete(k);
    const h = this.hits.get(key);
    if (!h || h.reset <= t) {
      this.hits.set(key, { n: 1, reset: t + this.windowMs });
      return true;
    }
    if (h.n >= this.max) return false;
    h.n++;
    return true;
  }
}
