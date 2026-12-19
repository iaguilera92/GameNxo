/**
 * (18-12-2026, usuario: "a un jugador no se le graba la partida y tiene que estar reconectando continuamente; dejemos un cache en ese navegador
 * para que reconozca más fácil el inicio de sesión") COPIA de la sesión (net/session.ts) en otros dos sitios del navegador, además de localStorage:
 *  - una COOKIE (se lee sin esperar: el juego puede restaurarla ANTES de arrancar);
 *  - IndexedDB (la restaura si se perdieron las dos anteriores; el juego se reinicia una vez).
 * Algunos navegadores y WebView borran localStorage solos (poco espacio, modo ahorro, "limpiar datos del sitio", 7 días sin abrir en Safari):
 * antes eso dejaba al jugador como nuevo, en INICIAR SESIÓN, cada vez. Además se pide al navegador que NO borre los datos del juego
 * (navigator.storage.persist).
 * Solo se copian el token, el secreto de invitado y "ya elegí cómo entrar"; el progreso vive en el servidor (net/profileSync.ts).
 * Cerrar sesión o borrar la cuenta borra también estas copias (clearSessionBackup). El MODO DESARROLLO no tiene cuenta: no se copia nada.
 */
const KEYS = ['gamenxo.session', 'gamenxo.login.elegido'] as const;
const COOKIE = 'gamenxo_s';
const COOKIE_DAYS = 400;
const DB_NAME = 'gamenxo-cache';
const STORE = 'kv';
const IDB_KEY = 'session';

type Snap = Partial<Record<(typeof KEYS)[number], string>>;

function snapshot(): Snap {
  const out: Snap = {};
  try {
    for (const k of KEYS) {
      const v = localStorage.getItem(k);
      if (v) out[k] = v;
    }
  } catch {
    /* sin almacenamiento */
  }
  return out;
}

function validSnap(x: unknown): x is Snap {
  if (!x || typeof x !== 'object') return false;
  const s = (x as Snap)['gamenxo.session'];
  if (typeof s !== 'string') return false;
  try {
    const j = JSON.parse(s) as { token?: unknown; guestSecret?: unknown };
    return typeof j.token === 'string' || typeof j.guestSecret === 'string';
  } catch {
    return false;
  }
}

function writeCookie(snap: Snap) {
  try {
    const v = encodeURIComponent(JSON.stringify(snap));
    if (v.length > 3500) return; // los navegadores cortan las cookies pasados ~4 KB
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${COOKIE}=${v}; max-age=${COOKIE_DAYS * 86400}; path=/; SameSite=Lax${secure}`;
  } catch {
    /* sin cookies */
  }
}
function readCookie(): Snap | null {
  try {
    const m = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE}=`));
    if (!m) return null;
    const j = JSON.parse(decodeURIComponent(m.slice(COOKIE.length + 1))) as unknown;
    return validSnap(j) ? j : null;
  } catch {
    return null;
  }
}
function dropCookie() {
  try {
    document.cookie = `${COOKIE}=; max-age=0; path=/; SameSite=Lax`;
  } catch {
    /* sin cookies */
  }
}

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const rq = indexedDB.open(DB_NAME, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => resolve(null);
      rq.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
async function idbSet(value: Snap | null) {
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    if (value) tx.objectStore(STORE).put(value, IDB_KEY);
    else tx.objectStore(STORE).delete(IDB_KEY);
    await new Promise<void>((r) => {
      tx.oncomplete = () => r();
      tx.onerror = () => r();
      tx.onabort = () => r();
    });
  } catch {
    /* sin IndexedDB */
  } finally {
    db.close();
  }
}
async function idbGet(): Promise<Snap | null> {
  const db = await openDb();
  if (!db) return null;
  try {
    const rq = db.transaction(STORE, 'readonly').objectStore(STORE).get(IDB_KEY);
    const v = await new Promise<unknown>((r) => {
      rq.onsuccess = () => r(rq.result);
      rq.onerror = () => r(null);
    });
    return validSnap(v) ? v : null;
  } catch {
    return null;
  } finally {
    db.close();
  }
}

/** copia la sesión guardada (llamar cada vez que cambia) */
export function backupSession() {
  const snap = snapshot();
  if (!validSnap(snap)) return;
  writeCookie(snap);
  void idbSet(snap);
}

/** borra las copias (cerrar sesión / borrar la cuenta): si no, se restauraría la sesión que se quiso cerrar */
export function clearSessionBackup() {
  dropCookie();
  void idbSet(null);
}

function apply(snap: Snap) {
  try {
    for (const k of KEYS) if (snap[k]) localStorage.setItem(k, snap[k]!);
  } catch {
    /* sin almacenamiento */
  }
}
const hasSession = () => {
  try {
    return !!localStorage.getItem('gamenxo.session');
  } catch {
    return false;
  }
};

/** al arrancar, ANTES de crear el juego: si localStorage perdió la sesión, la vuelve a poner desde la cookie. true = se restauró */
export function restoreSessionSync(): boolean {
  if (hasSession()) return false;
  const snap = readCookie();
  if (!snap) return false;
  apply(snap);
  return true;
}

/** si tampoco había cookie, intenta con IndexedDB. true = se restauró (hay que reiniciar el juego para que lo lea) */
export async function restoreSessionAsync(): Promise<boolean> {
  if (hasSession()) return false;
  const snap = await idbGet();
  if (!snap) return false;
  apply(snap);
  return true;
}

/** pide al navegador que no borre los datos del juego por falta de espacio (si lo concede, la sesión no se pierde sola) */
export function askPersistentStorage() {
  try {
    void navigator.storage?.persist?.().catch(() => undefined);
  } catch {
    /* navegador sin esta función */
  }
}
