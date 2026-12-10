/**
 * (10-12-2026, usuario, cambio 830) EL SERVIDOR ENTREGA LOS PREMIOS (lado del teléfono). Las operaciones que cambian lo que vale
 * (domain/serverOps.ts: girar, cobrar, abrir…) se hacen en el servidor (POST /api/juego), que es quien decide.
 *  - playOp: se calcula aquí al instante (para la animación) y se manda al servidor en una COLA guardada en el teléfono (se reintenta
 *    sin conexión; las operaciones no dan dos veces). Cuando la cola queda vacía, el perfil del servidor reemplaza al del teléfono.
 *  - awaitOp: lo que se SORTEA (girar la ruleta): se espera la respuesta del servidor; sin conexión no se puede.
 * Mientras SERVER_AUTHORITY esté apagado (aún faltan operaciones por pasar al servidor) todo se calcula solo en el teléfono, como antes.
 */
import { serverUrl } from './config';
import { authHeader, currentSession, startSession } from './session';
import { applyServerPerfil } from './profileSync';
import { isDevMode } from '../domain/devMode';
import { commit } from '../domain/playerStore';
import { gameClock } from '../domain/timeSource';
import { secureRng } from '../domain/dailyWheel';
import { SERVER_AUTHORITY, runOp, type OpFail, type OpOk } from '../domain/serverOps';
import type { Perfil } from '../domain/profileWire';

/** (cambio 836) vive en domain/serverOps.ts (lo comparten la app y el servidor) */
export { SERVER_AUTHORITY };

const KEY = 'gamenxo.ops';
const BATCH = 20;
const TIMEOUT_MS = 8000;
const RETRY_MS = 15_000;

interface Queued {
  op: string;
  args: unknown[];
}
export type OpReply = { ok: true; out?: unknown } | { ok: false; error: string };

/** ¿las operaciones van al servidor? (con cuenta, con servidor y fuera del modo desarrollo) */
export const serverMode = () => SERVER_AUTHORITY && !isDevMode() && !!serverUrl() && !!currentSession().token;

/**
 * (cambio 837) la cola es de UNA cuenta: al cambiar de cuenta en el mismo teléfono (cerrar sesión y entrar con otra), lo que quedó sin
 * mandar de la anterior no se cobra en la nueva (cada cuenta tiene su cola; la de la otra queda para cuando vuelva).
 */
const queueKey = () => `${KEY}.${currentSession().account?.id ?? 'sin-cuenta'}`;

function loadQueue(key = queueKey()): Queued[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is Queued => !!x && typeof (x as Queued).op === 'string' && Array.isArray((x as Queued).args)) : [];
  } catch {
    return [];
  }
}
function saveQueue(q: Queued[], key = queueKey()) {
  try {
    localStorage.setItem(key, JSON.stringify(q));
  } catch {
    /* sin almacenamiento: la cola dura lo que dure la app abierta */
  }
}

/** la operación aplicada en ESTE teléfono (con su hora y su aleatorio) */
export function localOp(op: string, args: unknown[]): OpOk | OpFail {
  return commit((s) => runOp(s, op, args, { now: gameClock.now(), rng: secureRng }));
}

/** (cambio 836) operaciones en la cola, sin mandar todavía */
export const pendingOps = () => loadQueue().length;

/** al instante en el teléfono y, con el servidor, a la cola */
export function playOp(op: string, args: unknown[]): OpOk | OpFail {
  const r = localOp(op, args);
  if (r.ok && serverMode()) {
    saveQueue([...loadQueue(), { op, args }]);
    void flush();
  }
  return r;
}

async function post(ops: Queued[]): Promise<{ status: number; body: { results?: OpReply[]; perfil?: Perfil; error?: string } } | null> {
  const base = serverUrl();
  if (!base) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/api/juego`, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', ...authHeader() }, body: JSON.stringify({ ops }) });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

let flushing: Promise<boolean> | null = null;
/** manda la cola (de a BATCH). true = quedó vacía */
export function flush(): Promise<boolean> {
  flushing ??= (async () => {
    try {
      for (;;) {
        const key = queueKey(); // (cambio 837) la cuenta de este envío, aunque cambie mientras tanto
        const q = loadQueue(key);
        if (!q.length) return true;
        if (!serverMode()) return false;
        const batch = q.slice(0, BATCH);
        const r = await post(batch);
        if (!r) return false; // sin conexión: se reintenta
        if (r.status === 401) {
          void startSession();
          return false;
        }
        if (r.status === 400) console.warn('[juego] el servidor rechazó el pedido:', r.body); // pedido malo: se descarta para no trabarse
        else if (r.status !== 200) return false; // 429, 5xx: se reintenta
        for (const [i, x] of (r.body.results ?? []).entries()) if (!x.ok) console.info('[juego]', batch[i].op, 'no se hizo:', x.error);
        const rest = loadQueue(key).slice(batch.length);
        saveQueue(rest, key);
        if (key !== queueKey()) return false; // cambió la cuenta: su perfil no se aplica
        // la cola vacía: lo del servidor es lo que vale (corrige cualquier diferencia del teléfono)
        if (!rest.length && r.body.perfil) applyServerPerfil(r.body.perfil);
      }
    } finally {
      flushing = null;
    }
  })();
  return flushing;
}

/** lo que se sortea: lo decide el servidor (primero se manda la cola, para que vaya en orden). Sin servidor: aquí */
export async function awaitOp(op: string, args: unknown[]): Promise<OpReply> {
  if (!serverMode()) {
    const r = localOp(op, args);
    return r.ok ? { ok: true, out: r.out } : r;
  }
  if (!(await flush())) return { ok: false, error: 'sin_conexion' };
  const r = await post([{ op, args }]);
  if (!r || r.status !== 200 || !r.body.results?.[0]) return { ok: false, error: r?.status === 401 ? 'sesion' : 'sin_conexion' };
  if (r.body.perfil) applyServerPerfil(r.body.perfil);
  return r.body.results[0];
}

let started = false;
export function startGameOps() {
  if (started) return;
  started = true;
  setInterval(() => void flush(), RETRY_MS);
  if (typeof window !== 'undefined') window.addEventListener('online', () => void flush());
  void flush();
}
