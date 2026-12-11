/**
 * (10-12-2026, usuario, cambio 830) EL SERVIDOR ENTREGA LOS PREMIOS. La app pide una operación por su nombre (ruleta.girar, ruleta.cobrar,
 * cofre.abrir…) y el servidor la hace sobre el perfil GUARDADO de la cuenta, con las mismas reglas del juego (rules.gen.js, generado de
 * frontend/src/domain/serverOps.ts), con SU hora y SU aleatorio. Lo que la app crea que tiene no cuenta: manda solo el nombre y los argumentos.
 *
 *   POST /api/juego   Authorization: Bearer <token> + { ops: [{ op, args }] }   → { results: [{ ok, out | error }], perfil }
 *
 * Las operaciones de una cuenta van de a una (cola por cuenta): dos pedidos a la vez no pueden cobrar dos veces. Si una falla, las demás
 * igual se hacen y se guarda lo que salió bien. El perfil resultante se valida igual que el que sube la app antes de guardarse.
 */
import { randomInt } from 'node:crypto';
import { ProfileError, validatePerfil, type Authenticator, type Catalog, type Perfil, type ProfileStore } from '../profile/profile.js';
import { applyPerfil, migratePlayer, newPlayer, runInternalOp, runOp, toPerfil, type OpCtx, type OpResult, type PlayerState } from './rules.gen.js';

export interface OpRequest {
  op: string;
  args: unknown[];
}
export type OpReply = { ok: true; out?: unknown } | { ok: false; error: string };

/** máximo de operaciones por pedido (la cola del teléfono manda de a varias) */
export const MAX_OPS = 20;

/** aleatorio criptográfico del servidor, [0, 1) */
export const serverRng = () => randomInt(0, 2 ** 32) / 2 ** 32;

export class GameService {
  private readonly queues = new Map<string, Promise<unknown>>();
  constructor(
    private readonly store: ProfileStore,
    private readonly auth: Authenticator,
    private readonly catalog: () => Promise<Catalog>,
    private readonly now: () => number = Date.now,
    private readonly rng: () => number = serverRng,
  ) {}

  /** revisa el cuerpo del pedido: { ops: [{ op: string, args: [] }] } */
  static parse(body: unknown): OpRequest[] {
    const ops = (body as { ops?: unknown } | null)?.ops;
    if (!Array.isArray(ops) || ops.length < 1 || ops.length > MAX_OPS) throw new ProfileError('ops', `entre 1 y ${MAX_OPS}`);
    return ops.map((o) => {
      const x = o as { op?: unknown; args?: unknown } | null;
      if (!x || typeof x.op !== 'string' || x.op.length > 40) throw new ProfileError('ops.op', 'falta');
      const args = x.args === undefined ? [] : x.args;
      if (!Array.isArray(args) || args.length > 8) throw new ProfileError('ops.args', 'lista de hasta 8');
      return { op: x.op, args };
    });
  }

  async run(token: unknown, body: unknown): Promise<{ results: OpReply[]; perfil: Perfil }> {
    const { account } = await this.auth.authenticate(token);
    const ops = GameService.parse(body);
    return this.serial(account.id, () => this.apply(account.id, ops));
  }

  /**
   * (cambio 834) una operación del PROPIO servidor sobre el perfil de la cuenta (p. ej. el regalo de un amigo al abrirlo): la app no la
   * puede pedir por /api/juego. Va en la misma cola de la cuenta.
   */
  grant(usuarioId: string, op: string, args: unknown[]): Promise<{ results: OpReply[]; perfil: Perfil }> {
    return this.serial(usuarioId, () => this.apply(usuarioId, [{ op, args }], runInternalOp));
  }

  /**
   * (cambio 836) el PERFIL que sube la app (PUT /api/perfil), con el servidor a cargo de los premios: de la app solo se toman el
   * EQUIPAMIENTO, las REACCIONES equipadas y los AVISOS del tutorial (sumados: nunca se borran, porque algunos premios de la guía se dan
   * una vez). Una cuenta nueva que llega con la pantalla de inicio hecha: la hace el servidor con su nombre y su personaje. Lo demás
   * (monedas, dinero, ítems, nivel, ligas, pase, ruleta…) es lo guardado. Va en la cola de la cuenta.
   */
  mergeAppPerfil(usuarioId: string, app: Perfil): Promise<Perfil> {
    return this.serial(usuarioId, async () => {
      const saved = await this.store.read(usuarioId);
      if (!saved) throw new ProfileError('cuenta', 'no existe');
      let base = saved.perfil;
      if (!base.onboarding_listo && app.onboarding_listo && app.equipamiento) {
        const st = migratePlayer(applyPerfil(newPlayer(), base));
        const r = runInternalOp(st, 'inicio.completar', [app.nombre, app.equipamiento.personaje_id], { now: this.now(), rng: this.rng, server: true });
        if (r.ok) base = toPerfil(r.state);
      }
      const merged: Perfil = { ...base, equipamiento: app.equipamiento ?? base.equipamiento, reacciones: app.reacciones, tutorial: [...new Set([...base.tutorial, ...app.tutorial])] };
      const cat = await this.catalog();
      let perfil: Perfil;
      try {
        perfil = validatePerfil(merged, cat).perfil;
      } catch {
        // lo equipado no cuadra con lo que tiene de verdad: queda lo guardado (con los avisos nuevos)
        perfil = validatePerfil({ ...base, tutorial: merged.tutorial }, cat).perfil;
      }
      await this.store.write(usuarioId, perfil, saved.perfil); // (cambio 851) solo lo que cambió
      return perfil;
    });
  }

  /** una operación a la vez por cuenta */
  private serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.queues.get(key) ?? Promise.resolve();
    const next = prev.catch(() => undefined).then(fn);
    this.queues.set(key, next);
    void next.finally(() => {
      if (this.queues.get(key) === next) this.queues.delete(key);
    }).catch(() => undefined);
    return next;
  }

  private async apply(usuarioId: string, ops: OpRequest[], run: (s: PlayerState, name: string, args: readonly unknown[], ctx: OpCtx) => OpResult = runOp) {
    const saved = await this.store.read(usuarioId);
    if (!saved) throw new ProfileError('cuenta', 'no existe');
    let state: PlayerState = migratePlayer(applyPerfil(newPlayer(), saved.perfil));
    const results: OpReply[] = [];
    let changed = false;
    for (const o of ops) {
      const r = run(state, o.op, o.args, { now: this.now(), rng: this.rng, server: true });
      if (r.ok) {
        state = r.state;
        changed = true;
        results.push(r.out === undefined ? { ok: true } : { ok: true, out: r.out });
      } else results.push({ ok: false, error: r.error });
    }
    if (!changed) return { results, perfil: saved.perfil };
    // lo que sale de las reglas pasa por la misma revisión que el perfil que sube la app
    const { perfil } = validatePerfil(toPerfil(state), await this.catalog());
    await this.store.write(usuarioId, perfil, saved.perfil); // (cambio 851) solo lo que cambió
    return { results, perfil };
  }
}
