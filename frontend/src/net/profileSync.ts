/**
 * (10-12-2026, usuario) EL PROGRESO VIVE EN EL SERVIDOR: baja el perfil de la cuenta (GET /api/perfil) al abrir el juego y sube cada cambio
 * (PUT /api/perfil). localStorage (domain/playerStore.ts) queda como COPIA para jugar sin conexión. Qué viaja: domain/profileWire.ts.
 *
 * Al tener la sesión (net/session.ts), se decide con qué perfil seguir:
 *  - la copia del teléfono es de ESTA cuenta: si tiene cambios sin subir, los sube (ganan los del teléfono); si no, baja la del servidor;
 *  - la copia NO es de esta cuenta (perfil de antes de las cuentas, u otra cuenta): SE PARTE DE CERO (decisión del usuario: los perfiles
 *    viejos no se suben). Se respalda la copia en `gamenxo.player.respaldo` y se usa la del servidor; si la cuenta es nueva, un jugador nuevo;
 *  - excepción: cuenta nueva y un perfil que nació en este teléfono con esta versión (instalación nueva que jugó antes de tener sesión):
 *    se sube ese.
 * Cada cambio (commit) marca la copia "sin subir" y se sube 2 s después. Sin servidor se queda marcada y se reintenta cada minuto y al
 * volver la red. Si el servidor rechaza el perfil (400), no se reintenta hasta el próximo cambio (el detalle va a la consola).
 * Los datos de sincronización van en `gamenxo.sync` (el perfil de pruebas, `gamenxo.sync.dev`).
 */
import { pendingOps, serverMode } from './gameOps';
import { serverUrl } from './config';
import { currentSession, onSessionChange, startSession, type StoredSession } from './session';
import { isDevMode, isDevTutorialTest } from '../domain/devMode';
import { migratePlayer } from '../domain/migrate';
import { freshPlayer, getPlayer, isFreshProfile, localSnapshot, onPlayerChange, replacePlayer } from '../domain/playerStore';
import { applyPerfil, toPerfil, type Perfil } from '../domain/profileWire';
import { needsOnboarding } from '../domain/operations';

interface SyncMeta {
  /** cuenta (usuarios.id) dueña de la copia del teléfono; sin ella = perfil de antes de las cuentas */
  account?: string;
  /** hay cambios que el servidor aún no tiene */
  dirty?: boolean;
  /** el perfil nació en este teléfono con esta versión (no es un perfil viejo) */
  fresh?: boolean;
}

const KEY = 'gamenxo.sync';
const BACKUP = 'gamenxo.player.respaldo';
const PUSH_DELAY_MS = 2000;
const RETRY_MS = 60_000;
const TIMEOUT_MS = 8000;
const metaKey = () => (isDevMode() || isDevTutorialTest() ? `${KEY}.dev` : KEY);

function loadMeta(): SyncMeta | null {
  try {
    const raw = localStorage.getItem(metaKey());
    return raw ? (JSON.parse(raw) as SyncMeta) : null;
  } catch {
    return null;
  }
}
function saveMeta(m: SyncMeta) {
  try {
    localStorage.setItem(metaKey(), JSON.stringify(m));
  } catch {
    /* sin almacenamiento */
  }
}
const patchMeta = (p: Partial<SyncMeta>) => saveMeta({ ...(loadMeta() ?? {}), ...p });

type Reply = { status: number; body: Record<string, unknown> } | null;
async function api(method: 'GET' | 'PUT', token: string, body?: unknown): Promise<Reply> {
  const base = serverUrl();
  if (!base) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/api/perfil`, {
      method,
      signal: ctl.signal,
      headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    let json: Record<string, unknown> = {};
    try {
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      /* sin JSON */
    }
    return { status: res.status, body: json ?? {} };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** cuenta con la que ya se decidió el perfil (null = todavía no: sin sesión o sin servidor) */
let reconciledFor: string | null = null;
/** la decisión en curso (una a la vez; quien llega mientras, espera esta) */
let reconciling: Promise<void> | null = null;
/** el servidor rechazó el último perfil (400): no se reintenta hasta el próximo cambio */
let rejected = false;
/** aplicando el perfil del servidor: ese cambio no se vuelve a subir */
let applying = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let pushing = false;
/** cuenta los cambios: si hubo uno mientras se subía, se vuelve a subir */
let changeSeq = 0;
let onReplaced: (() => void) | undefined;

/**
 * Pone el perfil del servidor (p; null = jugador nuevo) sobre ase: lo que no viaja (pase, ruleta, liga…) se conserva de ase
 * (la copia de esta misma cuenta) o parte de cero (reshPlayer, otra cuenta).
 */
function usePerfil(p: Perfil | null, account: string, dirty: boolean, base: ReturnType<typeof freshPlayer>) {
  const before = JSON.stringify(toPerfil(getPlayer()));
  applying = true;
  try {
    replacePlayer(p ? migratePlayer(applyPerfil(base, p)) : base);
  } finally {
    applying = false;
  }
  saveMeta({ account, dirty });
  if (JSON.stringify(toPerfil(getPlayer())) !== before) onReplaced?.(); // solo si cambió algo que se ve
}

function backupLocal() {
  try {
    const raw = localSnapshot();
    if (raw) localStorage.setItem(isDevMode() ? `${BACKUP}.dev` : BACKUP, JSON.stringify({ at: new Date().toISOString(), perfil: raw }));
  } catch {
    /* sin almacenamiento */
  }
}

/** decide con qué perfil seguir (una vez por cuenta). Sin servidor no hace nada y se reintenta luego */
function reconcile(s: Readonly<StoredSession>): Promise<void> {
  const account = s.account?.id;
  if (reconciling) return reconciling;
  if (!s.token || !account || reconciledFor === account) return Promise.resolve();
  reconciling = doReconcile(s, account).finally(() => {
    reconciling = null;
  });
  return reconciling;
}

async function doReconcile(s: Readonly<StoredSession>, account: string) {
  {
    if (!s.token) return;
    const r = await api('GET', s.token);
    if (!r || r.status !== 200) return; // sin servidor, sesión vencida (la renueva session.ts) o error: se reintenta
    const perfil = (r.body.perfil ?? null) as Perfil | null;
    const nuevo = r.body.nuevo === true || !perfil?.equipamiento;
    const meta = loadMeta() ?? {};
    if (meta.account === account) {
      if (meta.dirty || nuevo) schedulePush(0); // la copia del teléfono tiene lo último
      else usePerfil(perfil, account, false, getPlayer() as ReturnType<typeof freshPlayer>);
    } else if (nuevo && !meta.account && meta.fresh) {
      saveMeta({ account, dirty: true }); // instalación nueva que jugó antes de tener sesión: se sube
      schedulePush(0);
    } else {
      backupLocal(); // perfil viejo u otra cuenta: se parte de cero (queda respaldado)
      usePerfil(nuevo ? null : perfil, account, nuevo, freshPlayer());
      if (nuevo) schedulePush(0);
    }
    reconciledFor = account;
  }
}

/**
 * (10-12-2026) Decide YA el perfil de la sesión actual (p. ej. tras entrar con Facebook en INICIAR SESIÓN) y espera a que termine.
 * true = el perfil del teléfono ya es el de la cuenta de la sesión.
 */
export async function syncNow(): Promise<boolean> {
  if (reconciling) await reconciling;
  await reconcile(currentSession());
  const s = currentSession();
  return !!s.account && reconciledFor === s.account.id;
}

function schedulePush(delay = PUSH_DELAY_MS) {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    pushTimer = null;
    void push();
  }, delay);
}

async function push() {
  const s = currentSession();
  if (!s.token || !s.account || reconciledFor !== s.account.id || pushing) return;
  // (10-12-2026, usuario, cambio 810) sin terminar la pantalla de inicio (nombre + CONFIRMAR personaje) NO se sube nada: al entrar con
  // Facebook se guardaban en la cuenta el nombre y el personaje provisorios (Mai) y su equipamiento. Queda "sin subir" (dirty) y sube
  // solo al confirmar (completeOnboarding hace commit → onPlayerChange → push)
  if (needsOnboarding(getPlayer(), false)) return;
  pushing = true;
  const seq = changeSeq;
  try {
    const r = await api('PUT', s.token, { perfil: toPerfil(getPlayer()) });
    if (!r) return; // sin servidor: queda marcado
    if (r.status === 200) {
      const ign = r.body.ignorados;
      if (Array.isArray(ign) && ign.length) console.info('el servidor no guardó estos ítems (no están en su catálogo):', ign.join(', '));
      if (seq === changeSeq) patchMeta({ dirty: false });
      else schedulePush();
      // (cambio 836) con el servidor a cargo de los premios, su perfil manda (de lo subido solo guardó equipamiento, reacciones y avisos).
      // Si quedan operaciones por mandar, se espera: al vaciarse la cola llega el perfil del servidor (gameOps.flush)
      if (serverMode() && seq === changeSeq && !pendingOps() && r.body.perfil) usePerfil(r.body.perfil as Perfil, s.account.id, false, getPlayer() as ReturnType<typeof freshPlayer>);
      return;
    }
    if (r.status === 400) {
      rejected = true;
      console.warn('perfil rechazado por el servidor:', r.body.campo, r.body.detalle);
      return;
    }
    if (r.status === 401) void startSession(); // la renueva; se reintenta en el próximo intento
  } finally {
    pushing = false;
  }
}

/**
 * (cambio 830) el perfil que devolvió el servidor tras hacer operaciones (net/gameOps.ts): manda él. No se vuelve a subir. Solo si la copia
 * del teléfono ya es de esta cuenta.
 */
export function applyServerPerfil(p: Perfil) {
  const s = currentSession();
  if (!s.account || reconciledFor !== s.account.id) return;
  usePerfil(p, s.account.id, !!loadMeta()?.dirty, getPlayer() as ReturnType<typeof freshPlayer>);
}

let started = false;
/**
 * Arranca la sincronización (main.ts, al abrir). `replaced`: se llama cuando el perfil del teléfono se reemplaza por el del servidor
 * (para redibujar el menú). Nunca bloquea: sin servidor el juego sigue con la copia del teléfono.
 */
export function startProfileSync(replaced?: () => void) {
  if (started) return;
  started = true;
  onReplaced = replaced;
  // primera vez con esta versión: ¿el perfil del teléfono es nuevo o de antes?
  if (!loadMeta()) saveMeta({ fresh: isFreshProfile() });
  onPlayerChange(() => {
    if (applying) return;
    changeSeq++;
    rejected = false;
    patchMeta({ dirty: true });
    schedulePush();
  });
  onSessionChange((s) => void reconcile(s).then(() => {
    // otra cuenta llegó mientras se decidía la anterior (entrar con Facebook justo al abrir): se decide también
    const now = currentSession();
    if (now.account && now.account.id !== reconciledFor) void reconcile(now);
  }));
  void reconcile(currentSession());
  const retry = () => {
    const s = currentSession();
    if (!s.account) return void startSession();
    if (reconciledFor !== s.account.id) return void reconcile(s);
    if (loadMeta()?.dirty && !rejected) schedulePush(0);
  };
  setInterval(retry, RETRY_MS);
  if (typeof window !== 'undefined') window.addEventListener('online', retry);
  // (cambio 837) al volver a la app (p. ej. después de jugar en OTRO teléfono con la misma cuenta) y cada pocos minutos: baja el progreso
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) void refreshFromServer(); });
  setInterval(() => void refreshFromServer(), REFRESH_MS);
}

const REFRESH_MS = 3 * 60_000;
let refreshing = false;
/**
 * (cambio 837) trae el perfil de la cuenta y lo usa (el servidor manda). Solo con todo mandado: sin operaciones en la cola ni cambios
 * sin subir (si no, lo del teléfono que aún no llega se vería revertido un momento).
 */
async function refreshFromServer() {
  const s = currentSession();
  if (refreshing || pushing || !serverMode() || !s.token || !s.account || reconciledFor !== s.account.id) return;
  if (pendingOps() || loadMeta()?.dirty || needsOnboarding(getPlayer(), false)) return;
  refreshing = true;
  try {
    const seq = changeSeq;
    const r = await api('GET', s.token);
    if (!r || r.status !== 200 || !r.body.perfil) return;
    const now = currentSession();
    if (seq !== changeSeq || pendingOps() || now.account?.id !== s.account.id) return; // algo cambió mientras tanto
    usePerfil(r.body.perfil as Perfil, s.account.id, false, getPlayer() as ReturnType<typeof freshPlayer>);
  } finally {
    refreshing = false;
  }
}
