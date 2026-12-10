/**
 * (09-12-2026, usuario) CONEXIÓN A LA BASE DE DATOS (Supabase). Solo el servidor habla con Supabase: la app nunca.
 *
 * Usa la API REST de Supabase (PostgREST, https://<proyecto>.supabase.co/rest/v1) con el fetch de Node, sin dependencias.
 * La clave es la SECRETA (sb_secret_… o la service_role antigua): salta el RLS, por eso vive solo en el servidor
 * (backend/.env en el PC, /etc/nxogames.env en la EC2) y no aparece nunca en un log ni en un error.
 * Tablas y reglas: backend/db/RacketsFuryBD.sql y docs/BASE-DE-DATOS.md.
 */

export type DbStatus = { configured: false } | { configured: true; ok: true; ms: number; at: string } | { configured: true; ok: false; error: string; at: string };

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; signal: AbortSignal; body?: string }) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

/** error de la BD con el estado HTTP y el código de PostgreSQL (23505 = clave repetida) */
export class DbError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
  get duplicate() {
    return this.code === '23505';
  }
}

const TABLE = /^[a-z_][a-z0-9_]*$/;
const COLUMN = /^[a-z_][a-z0-9_]*$/;

/** filtro PostgREST "columna = valor" con el valor escapado: eq('id', x) → id=eq.<x> */
export function eq(column: string, value: string | number): string {
  if (!COLUMN.test(column)) throw new Error(`columna inválida: ${column}`);
  return `${column}=eq.${encodeURIComponent(String(value))}`;
}

/**
 * (10-12-2026) filtro PostgREST `columna IN (valores)`: inList('item_id', ['skin:nxo']) → item_id=in.("skin%3Anxo").
 * Cada valor va entre comillas y escapado; no acepta comillas ni barras invertidas, ni una lista vacía.
 */
export function inList(column: string, values: readonly (string | number)[]): string {
  if (!COLUMN.test(column)) throw new Error(`columna inválida: ${column}`);
  if (!values.length) throw new Error('inList sin valores');
  const parts = values.map((v) => {
    const s = String(v);
    if (/["\\]/.test(s)) throw new Error('valor inválido en inList');
    return `"${encodeURIComponent(s)}"`;
  });
  return `${column}=in.(${parts.join(',')})`;
}
/** rol de una clave JWT antigua (anon / service_role); null si no es un JWT */
function jwtRole(key: string): string | null {
  const parts = key.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) as { role?: unknown };
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

/** Qué falla en la URL o la clave (null = válidas). Rechaza las claves PÚBLICAS: con ellas el servidor no vería nada (RLS sin políticas). */
export function configProblem(url: string, key: string): string | null {
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(url)) return 'SUPABASE_URL debe ser https://<proyecto>.supabase.co (sin ruta)';
  if (key.startsWith('sb_publishable_')) return 'SUPABASE_SECRET_KEY es la clave PÚBLICA (publishable): va la SECRETA (sb_secret_…)';
  if (key.startsWith('sb_secret_')) return null;
  const role = jwtRole(key);
  if (role === 'service_role') return null;
  if (role) return `SUPABASE_SECRET_KEY es una clave de rol "${role}": va la secreta (sb_secret_…) o la service_role`;
  return 'SUPABASE_SECRET_KEY no parece una clave de Supabase (sb_secret_… o service_role)';
}

type Method = 'GET' | 'HEAD' | 'POST' | 'PATCH' | 'DELETE';

export class SupabaseDb {
  private readonly rest: string;
  private readonly headers: Record<string, string>;

  constructor(url: string, private readonly key: string, private readonly fetchImpl: FetchLike = fetch as unknown as FetchLike, private readonly timeoutMs = 8000) {
    const problem = configProblem(url, key);
    if (problem) throw new Error(problem);
    this.rest = `${url}/rest/v1`;
    // las claves nuevas (sb_secret_) van solo en "apikey"; la service_role antigua (JWT) también en Authorization
    this.headers = { apikey: key, Accept: 'application/json', ...(key.startsWith('sb_') ? {} : { Authorization: `Bearer ${key}` }) };
  }

  private async request(method: Method, table: string, query: string, opts: { headers?: Record<string, string>; body?: unknown } = {}) {
    if (!TABLE.test(table)) throw new Error(`tabla inválida: ${table}`);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      const headers = { ...this.headers, ...(opts.body === undefined ? {} : { 'Content-Type': 'application/json' }), ...opts.headers };
      const body = opts.body === undefined ? undefined : JSON.stringify(opts.body);
      const res = await this.fetchImpl(`${this.rest}/${table}${query ? `?${query}` : ''}`, { method, headers, signal: ctrl.signal, body });
      if (!res.ok) {
        const text = method === 'HEAD' ? '' : await res.text().catch(() => '');
        let code: string | undefined;
        try {
          code = (JSON.parse(text) as { code?: string }).code;
        } catch {
          /* sin cuerpo JSON */
        }
        throw new DbError(this.clean(`Supabase ${res.status} en ${table}${text ? `: ${text.slice(0, 300)}` : ''}`), res.status, code);
      }
      return res;
    } catch (e) {
      if (e instanceof DbError) throw e;
      if (ctrl.signal.aborted) throw new DbError(`Supabase no respondió en ${this.timeoutMs} ms (${table})`, 0);
      throw new DbError(this.clean(e instanceof Error ? e.message : String(e)), 0);
    } finally {
      clearTimeout(timer);
    }
  }

  /** nunca deja la clave en un mensaje de error */
  private clean(msg: string): string {
    return msg.split(this.key).join('[clave]');
  }

  private async rows<T>(res: { json(): Promise<unknown> }, table: string): Promise<T[]> {
    const rows = await res.json();
    if (!Array.isArray(rows)) throw new DbError(`Supabase: respuesta inesperada en ${table}`, 0);
    return rows as T[];
  }

  /** filas de una tabla. query en formato PostgREST, p. ej. "select=id,precio_clp&activo=eq.true" */
  async select<T = Record<string, unknown>>(table: string, query = 'select=*'): Promise<T[]> {
    return this.rows<T>(await this.request('GET', table, query), table);
  }

  /** agrega filas y devuelve las columnas pedidas de lo agregado. Una clave repetida lanza DbError con duplicate = true */
  async insert<T = Record<string, unknown>>(table: string, rows: object | object[], returning = '*'): Promise<T[]> {
    const res = await this.request('POST', table, `select=${returning}`, { body: rows, headers: { Prefer: 'return=representation' } });
    return this.rows<T>(res, table);
  }

  /**
   * (10-12-2026) agrega filas o, si su clave (`onConflict`: columnas de la clave primaria o única) ya existe, las reemplaza con lo nuevo.
   */
  async upsert<T = Record<string, unknown>>(table: string, rows: object | object[], onConflict: string, returning = '*'): Promise<T[]> {
    if (!/^[a-z_][a-z0-9_]*(,[a-z_][a-z0-9_]*)*$/.test(onConflict)) throw new Error(`onConflict inválido: ${onConflict}`);
    const res = await this.request('POST', table, `on_conflict=${onConflict}&select=${returning}`, { body: rows, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } });
    return this.rows<T>(res, table);
  }
  /** cambia las filas que cumplen el filtro (obligatorio: nunca actualiza la tabla entera) y las devuelve */
  async update<T = Record<string, unknown>>(table: string, filter: string, patch: object, returning = '*'): Promise<T[]> {
    if (!filter) throw new Error('update sin filtro');
    const res = await this.request('PATCH', table, `${filter}&select=${returning}`, { body: patch, headers: { Prefer: 'return=representation' } });
    return this.rows<T>(res, table);
  }

  /** borra las filas que cumplen el filtro (obligatorio: nunca vacía la tabla) */
  async remove(table: string, filter: string): Promise<void> {
    if (!filter) throw new Error('remove sin filtro');
    await this.request('DELETE', table, filter);
  }

  /** cuántas filas tiene una tabla (sin traerlas) */
  async count(table: string): Promise<number> {
    const res = await this.request('HEAD', table, 'select=*', { headers: { Prefer: 'count=exact' } });
    const total = Number(res.headers.get('content-range')?.split('/')[1]);
    if (!Number.isInteger(total)) throw new DbError(`Supabase: sin conteo en ${table}`, 0);
    return total;
  }

  /** prueba la conexión leyendo la configuración (la tabla siempre tiene filas tras correr el script) */
  async ping(): Promise<DbStatus> {
    const t0 = Date.now();
    const at = new Date().toISOString();
    try {
      const rows = await this.select<{ clave: string }>('configuracion', 'select=clave&limit=1');
      if (!rows.length) return { configured: true, ok: false, error: 'configuracion vacía: ¿se corrió backend/db/RacketsFuryBD.sql?', at };
      return { configured: true, ok: true, ms: Date.now() - t0, at };
    } catch (e) {
      return { configured: true, ok: false, error: e instanceof Error ? e.message : String(e), at };
    }
  }
}

/** la BD del servidor según SUPABASE_URL / SUPABASE_SECRET_KEY; null si no están (el servidor sigue funcionando sin BD) */
export function createDb(cfg: { supabaseUrl: string; supabaseSecretKey: string }): SupabaseDb | null {
  if (!cfg.supabaseUrl && !cfg.supabaseSecretKey) return null;
  return new SupabaseDb(cfg.supabaseUrl, cfg.supabaseSecretKey);
}
