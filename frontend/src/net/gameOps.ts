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
import { applyPerfil, type Perfil } from '../domain/profileWire';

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
    const body = (await res.json().catch(() => ({}))) as { results?: OpReply[]; perfil?: Perfil; error?: string };
    return { status: res.status, body };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * (11-12-2026, usuario, cambio 864) "si pasamos el tutorial debemos subir de nivel sí o sí": un partido del TUTORIAL ganado (sube un nivel)
 * se anota aparte de la cola, por cuenta. Si el perfil del servidor llega SIN ese pago (el pedido se perdió, se rechazó por 'muy_rapido',
 * la sesión había vencido…), se vuelve a mandar 'partido.fin' con el MISMO id (el servidor no paga dos veces) y no se aplica ese perfil
 * (que bajaría al jugador al nivel anterior y lo dejaba en un bucle de la guía). Se olvida al verlo pagado o tras MAX_TUT_TRIES intentos.
 */
const TUT_KEY = 'gamenxo.tutpago';
const MAX_TUT_TRIES = 12;
interface TutPay {
  id: string;
  report: unknown;
  level: number;
  tries: number;
}
const tutKey = (opsKey = queueKey()) => `${TUT_KEY}.${opsKey.slice(KEY.length + 1)}`;
function loadTutPays(k: string): TutPay[] {
  try {
    const raw = JSON.parse(localStorage.getItem(k) ?? '[]') as unknown;
    return Array.isArray(raw) ? raw.filter((x): x is TutPay => !!x && typeof (x as TutPay).id === 'string' && typeof (x as TutPay).level === 'number') : [];
  } catch {
    return [];
  }
}
function saveTutPays(k: string, list: TutPay[]) {
  try {
    if (list.length) localStorage.setItem(k, JSON.stringify(list));
    else localStorage.removeItem(k);
  } catch {
    /* sin almacenamiento */
  }
}
/** MatchEndScene: el partido del tutorial ganado `id` subió al jugador al nivel `level` (solo con el servidor) */
export function guardTutorialPay(id: string, report: unknown, level: number) {
  if (!serverMode()) return;
  const k = tutKey();
  saveTutPays(k, [...loadTutPays(k).filter((x) => x.id !== id), { id, report, level, tries: 0 }].slice(-5));
}
/** true = faltaba un pago del tutorial en el perfil del servidor: se puso otra vez en la cola (y ese perfil NO se aplica) */
/**
 * (cambio 883, usuario: "giré la ruleta y sigue saliendo pendiente") si el perfil del servidor NO se aplica (le falta el pago de un partido del
 * tutorial, cambio 864), igual se toman sus RULETAS: lo que el servidor giró y cobró se ve en el teléfono (antes la ruleta del tutorial quedaba
 * como 'ganada sin cobrar' en el menú). El nivel, la EXP y lo demás no se tocan hasta que llegue el pago.
 */
function applyWheelsOnly(p: Perfil) {
  try {
    commit((s) => ({ ok: true as const, state: { ...s, wheel: applyPerfil(s, p).wheel } }));
  } catch (e) {
    console.warn('[juego] no se pudieron tomar las ruletas del servidor:', e);
  }
}
function requeueTutorialPays(p: Perfil, opsKey: string): boolean {
  const k = tutKey(opsKey);
  const list = loadTutPays(k);
  if (!list.length) return false;
  const paid = new Set((p.partidas_pagadas ?? []).map((x) => x.partida_id));
  const left = list.filter((x) => !paid.has(x.id) && (p.nivel ?? 0) < x.level && x.tries < MAX_TUT_TRIES);
  const again = left.map((x) => ({ ...x, tries: x.tries + 1 }));
  saveTutPays(k, again);
  if (!again.length) return false;
  saveQueue([...loadQueue(opsKey), ...again.map((x) => ({ op: 'partido.fin', args: [x.id, x.report] }))], opsKey);
  return true;
}

/** (cambio 853) quien quiera enterarse de que llegó el perfil del servidor (p. ej. Wheels: girar en segundo plano una ruleta nueva del pase) */
const perfilListeners: (() => void)[] = [];
export function onServerPerfil(cb: () => void) {
  perfilListeners.push(cb);
}
function applied(p: Perfil) {
  applyServerPerfil(p);
  for (const cb of perfilListeners) {
    try {
      cb();
    } catch (e) {
      console.warn('[juego] aviso de perfil:', e);
    }
  }
}
let flushing: Promise<boolean> | null = null;
/** (cambio 849) por qué no quedó vacía la cola en el último envío: red (sin respuesta, 429, 5xx), sesión vencida (401) o el partido del tutorial re-enviado */
let lastFail: 'red' | 'sesion' | 'tutorial' | null = null;
/** manda la cola (de a BATCH). true = quedó vacía */
export function flush(): Promise<boolean> {
  // (cambio 888) ERROR que dejaba la cola SIN MANDAR: con la cola vacía, la función async terminaba en el acto y su `finally` (flushing = null)
  // corría ANTES de que `flushing ??=` guardara la promesa; quedaba guardada una promesa ya resuelta en `true` y todos los envíos siguientes
  // la devolvían sin mandar nada (por eso el servidor nunca recibía 'partido.fin' del tutorial ni subía de nivel). Ahora la promesa en curso
  // se guarda primero y se suelta al terminar.
  if (flushing) return flushing;
  const p = (async () => {
    {
      for (;;) {
        const key = queueKey(); // (cambio 837) la cuenta de este envío, aunque cambie mientras tanto
        const q = loadQueue(key);
        if (!q.length) {
          lastFail = null;
          return true;
        }
        lastFail = 'red';
        if (!serverMode()) return false;
        const batch = q.slice(0, BATCH);
        const r = await post(batch);
        if (!r) return false; // sin conexión: se reintenta
        if (r.status === 401) {
          lastFail = 'sesion';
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
        if (!rest.length && r.body.perfil) {
          // (cambio 864) salvo que le falte un partido del TUTORIAL ganado: se manda otra vez y se espera (el teléfono no baja de nivel)
          if (requeueTutorialPays(r.body.perfil, key)) {
            applyWheelsOnly(r.body.perfil);
            lastFail = 'tutorial';
            return false;
          }
          applied(r.body.perfil);
        }
      }
    }
  })();
  flushing = p;
  void p.finally(() => {
    if (flushing === p) flushing = null;
  }).catch(() => undefined);
  return p;
}

/** lo que se sortea: lo decide el servidor (primero se manda la cola, para que vaya en orden). Sin servidor: aquí */
export async function awaitOp(op: string, args: unknown[]): Promise<OpReply> {
  if (!serverMode()) {
    const r = localOp(op, args);
    return r.ok ? { ok: true, out: r.out } : r;
  }
  // (cambio 849, usuario: la ruleta tardaba y daba error al terminar un partido del tutorial) se manda la cola con un reintento: sesión vencida
  // -> se renueva y se vuelve a mandar en seguida (antes fallaba como 'sin conexión' y esperaba 15 s); el partido del tutorial re-enviado no
  // frena lo que se sortea (la ruleta extra la pide 'ruleta.extra' por su id)
  const sent = await ensureFlushed();
  if (sent === 'red' || sent === 'sesion') return { ok: false, error: sent === 'sesion' ? 'sesion' : 'sin_conexion' };
  const r = await post([{ op, args }]);
  if (!r || r.status !== 200 || !r.body.results?.[0]) return { ok: false, error: r?.status === 401 ? 'sesion' : 'sin_conexion' };
  if (r.body.perfil) {
    if (requeueTutorialPays(r.body.perfil, queueKey())) {
      applyWheelsOnly(r.body.perfil); // (cambio 883) sus ruletas sí
      void flush(); // (cambio 864) primero el partido del tutorial que le falta
    }
    else applied(r.body.perfil);
  }
  return r.body.results[0];
}

/** (cambio 849) manda la cola y, si la sesión venció, la renueva y vuelve a mandar; si no hubo red, reintenta una vez a los 0,6 s */
export async function ensureFlushed(): Promise<'ok' | 'red' | 'sesion' | 'tutorial'> {
  for (let i = 0; i < 3; i++) {
    if (await flush()) return 'ok';
    const why = lastFail ?? 'red';
    if (why === 'tutorial') return 'tutorial';
    if (why === 'sesion') await startSession();
    else if (i === 0) await new Promise((res) => setTimeout(res, 600));
    else break;
  }
  return lastFail === 'sesion' ? 'sesion' : 'red';
}

/** (cambio 849, usuario) al terminar un partido: conectar YA con el servidor (cola y sesión), así la ruleta responde en seguida al tocarla */
export function warmUpServer() {
  if (serverMode()) void ensureFlushed();
}

let started = false;
export function startGameOps() {
  if (started) return;
  started = true;
  setInterval(() => void flush(), RETRY_MS);
  if (typeof window !== 'undefined') window.addEventListener('online', () => void flush());
  void flush();
}
