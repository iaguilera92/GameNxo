/**
 * (10-12-2026, usuario) SESIÓN DE LA CUENTA en el servidor (backend/src/api/authRoutes.ts; docs/BASE-DE-DATOS.md, "Inicio de sesión en el
 * servidor"). La app nunca habla con Supabase: solo con el servidor del juego (`serverUrl()`).
 *
 * Al abrir el juego (`startSession`, sin bloquear el arranque):
 *  - sin sesión y sin terminar la pantalla de inicio: NO crea nada; la cuenta nace al CONFIRMAR el personaje (OnboardingScene.finish);
 *  - sin sesión: entra como INVITADO (POST /api/auth/guest) y guarda el token y el guestSecret (que el servidor entrega una sola vez);
 *  - con token: lo comprueba (GET /api/auth/me); si el servidor responde 401 sesion_invalida, vuelve a entrar con el guestSecret;
 *  - si el guestSecret ya no existe en el servidor (404 invitado_desconocido: BD recreada o cuenta borrada), vuelve a INICIAR SESIÓN
 *    (cambio 844, sessionLost / backToLogin; igual si Google / Facebook no se renueva solo);
 *  - sin servidor (MODO ONLINE apagado, sin red, 5xx, límite de intentos): no toca lo guardado y el juego sigue como siempre.
 *
 * Se guarda APARTE del perfil (PlayerRepository), en localStorage. (10-12-2026, usuario) El MODO DESARROLLO no tiene cuenta: ni sesión
 * ni registro en la BD (load/save/startSession no hacen nada).
 * PENDIENTE: pasar el token y el guestSecret al almacenamiento seguro del sistema (Keystore / Keychain): necesita un plugin de Capacitor.
 * El progreso lo sube y baja net/profileSync.ts. (10-12-2026) FACEBOOK: linkAccount (VINCULAR: misma cuenta) y loginWith (ENTRAR: otro teléfono o la`r`n * otra cuenta de un choque); el servidor verifica el token. Una sesión abierta con Facebook se renueva con su token (reenterProvider) y`r`n * nunca cae al invitado de otra cuenta.
 */
import { Capacitor } from '@capacitor/core';
import { serverUrl } from './config';
import { isDevMode, isDevTutorialTest } from '../domain/devMode';
import type { AuthProvider } from '../domain/account';
import { facebookAvailable, facebookProof, facebookSignOut } from './facebookProof';
import { googleAvailable, googleProof, googleSignOut } from './googleProof';
import { getPlayer, signOutLocal } from '../domain/playerStore';
import { needsOnboarding } from '../domain/operations';
import { backupSession, clearSessionBackup } from './sessionBackup';

const KEY = 'gamenxo.session';
const TIMEOUT_MS = 8000;

/** resumen de la cuenta que devuelve el servidor (AccountSummary de backend/src/auth/accountStore.ts) */
export interface SessionAccount {
  id: string;
  numero: number;
  nombre: string;
  nivel: number;
  monedas: number;
  dinero: number;
}

export interface StoredSession {
  token?: string;
  expiresAt?: string;
  /** para volver a entrar a la misma cuenta de invitado si la sesión vence (el servidor lo da una sola vez) */
  guestSecret?: string;
  account?: SessionAccount;
  /** llaves vinculadas (proveedores), según el último GET /api/auth/me */
  keys?: string[];
  /** (10-12-2026) cómo se abrió esta sesión: con la llave de invitado o con una plataforma (Facebook…) */
  via?: SessionVia;
  /** cuenta a la que pertenece guestSecret (con él solo se vuelve a esa) */
  guestOf?: string;
  /** la sesión de plataforma venció y no se pudo renovar sola: hay que volver a entrar con esa plataforma */
  relogin?: boolean;
}
export type SessionVia = 'guest' | AuthProvider;

const localOnly = () => isDevMode() || isDevTutorialTest();
const storageKey = () => (localOnly() ? `${KEY}.dev` : KEY);
const SECRET = /^[A-Za-z0-9_-]{20,128}$/;

function load(): StoredSession {
  // (10-12-2026, usuario) MODO DESARROLLO = perfil de pruebas con todo: NO tiene cuenta en el servidor (no se registra en la BD, no sube
  // progreso, no manda token al socket ni vincula Facebook). Juega como siempre, solo en el teléfono / navegador.
  if (localOnly()) return {};
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey()) ?? '{}') as StoredSession;
    if (!raw || typeof raw !== 'object') return {};
    return {
      ...(typeof raw.token === 'string' && SECRET.test(raw.token) ? { token: raw.token } : {}),
      ...(typeof raw.expiresAt === 'string' ? { expiresAt: raw.expiresAt } : {}),
      ...(typeof raw.guestSecret === 'string' && SECRET.test(raw.guestSecret) ? { guestSecret: raw.guestSecret } : {}),
      ...(raw.account && typeof raw.account.id === 'string' && Number.isFinite(raw.account.numero) ? { account: raw.account } : {}),
      ...(Array.isArray(raw.keys) ? { keys: raw.keys.filter((k) => typeof k === 'string') } : {}),
      ...(typeof raw.via === 'string' ? { via: raw.via } : {}),
      ...(typeof raw.guestOf === 'string' ? { guestOf: raw.guestOf } : {}),
      ...(raw.relogin === true ? { relogin: true } : {}),
    };
  } catch {
    return {};
  }
}

function save(s: StoredSession) {
  if (localOnly()) return; // sin cuenta en desarrollo ni tutorial de prueba
  try {
    localStorage.setItem(storageKey(), JSON.stringify(s));
  } catch {
    /* sin almacenamiento: la sesión dura lo que dure la app abierta */
  }
  backupSession(); // (18-12-2026) copia en cookie e IndexedDB: si el navegador borra localStorage, la sesión se recupera (net/sessionBackup.ts)
  for (const fn of listeners) fn(s);
}

const listeners = new Set<(s: StoredSession) => void>();
/** avisa cuando cambia la sesión (p. ej. AJUSTES abierto mientras termina de entrar); devuelve cómo dejar de escuchar */
export function onSessionChange(fn: (s: StoredSession) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** la sesión guardada (puede no tener cuenta todavía: sin servidor aún no se entró) */
export const currentSession = (): Readonly<StoredSession> => load();

/**
 * (cambio 844) la sesión guardada YA NO SIRVE y el servidor lo confirmó: la cuenta no existe (BD recreada, borrada en otro teléfono) o
 * Google / Facebook no se renovó solo. Hay que volver a INICIAR SESIÓN (no es falta de conexión: reintentar no lo arregla)
 */
export const sessionLost = (s: Readonly<StoredSession> = load()) => !!s.relogin || (!!s.account && !s.token);

/** (cambio 825) plataforma de la cuenta de esta sesión (con la que entró o la primera vinculada); invitado o sin sesión = null */
export function sessionProvider(s: Readonly<StoredSession> = load()): AuthProvider | null {
  const ok = (k: unknown): k is AuthProvider => k === 'facebook' || k === 'google' || k === 'apple' || k === 'playgames';
  if (!s.account) return null;
  return ok(s.via) ? s.via : (s.keys ?? []).find(ok) ?? null;
}

/**
 * (10-12-2026, usuario, cambio 825) CERRAR SESIÓN de una cuenta con plataforma: este teléfono olvida la sesión (el progreso queda en la cuenta)
 * y las plataformas su login, para poder elegir otra. Al reiniciar se abre INICIAR SESIÓN: con un Facebook / Google sin cuenta nace una
 * cuenta NUEVA; con uno que ya tiene, se entra a esa.
 */
/**
 * (10-12-2026, usuario, cambio 838) BORRAR LA CUENTA (Google Play lo exige): el servidor borra la cuenta y TODO su progreso; este teléfono
 * olvida la sesión, el login de Google / Facebook, lo que quedaba por mandar y la copia del progreso. Quien llama reinicia la app.
 * 'sin_conexion' = no se borró nada (se puede reintentar).
 */
export async function deleteAccount(): Promise<'ok' | 'sin_conexion' | 'sesion'> {
  const s = load();
  if (!s.token || !serverUrl()) return 'sin_conexion';
  const r = await api('/cuenta', 'DELETE', undefined, s.token);
  if (!r) return 'sin_conexion';
  if (r.status === 401) return 'sesion';
  if (r.status !== 200) return 'sin_conexion';
  const id = s.account?.id;
  try {
    if (id) localStorage.removeItem(`gamenxo.ops.${id}`);
    localStorage.removeItem('gamenxo.sync');
    localStorage.removeItem('gamenxo.player.respaldo');
  } catch {
    /* sin almacenamiento */
  }
  await signOutAccount();
  return 'ok';
}

export async function signOutAccount() {
  await Promise.all([googleSignOut(), facebookSignOut()]);
  try {
    localStorage.removeItem(storageKey());
    localStorage.removeItem(CHOSEN_KEY);
  } catch {
    /* sin almacenamiento */
  }
  clearSessionBackup();
  for (const fn of listeners) fn({});
}

/**
 * (cambio 844) la sesión se perdió (sessionLost): este teléfono olvida la sesión y su copia del progreso (el progreso vive en el servidor;
 * lo que quedaba por mandar sigue guardado por cuenta y se manda si vuelve a entrar a ESA cuenta) y reinicia en INICIAR SESIÓN
 */
export async function backToLogin() {
  await signOutAccount();
  signOutLocal();
  window.location.reload();
}

/**
 * (11-12-2026, usuario, cambio 866) "debemos guardar el inicio de sesión para que no pregunte de nuevo": en INICIAR SESIÓN ya se eligió
 * cómo entrar (INVITADO, Google, Facebook). Con eso y la sesión guardada, al abrir el juego NO se vuelve a INICIAR SESIÓN aunque el perfil
 * del teléfono parezca nuevo (nivel 1 sin pantalla de inicio): se baja el progreso de la cuenta y, si de verdad falta, va a ¿CÓMO TE LLAMAS?
 */
const CHOSEN_KEY = 'gamenxo.login.elegido';
export function markLoginChosen() {
  try {
    localStorage.setItem(CHOSEN_KEY, '1');
  } catch {
    /* sin almacenamiento */
  }
  if (!localOnly()) backupSession();
}
/** ¿ya se inició sesión en este teléfono? (cuenta y token guardados, y se eligió cómo entrar o se entró con una plataforma) */
export function loginChosen(s: Readonly<StoredSession> = load()): boolean {
  if (localOnly() || !s.account || !s.token || s.relogin) return false;
  if (s.via && s.via !== 'guest') return true;
  try {
    return localStorage.getItem(CHOSEN_KEY) === '1';
  } catch {
    return false;
  }
}

/** cabecera para las llamadas al servidor que piden la cuenta (vacía sin sesión) */
export function authHeader(): Record<string, string> {
  const t = load().token;
  return t ? { Authorization: `Bearer ${t}` } : {};
}

type Reply = { status: number; body: Record<string, unknown> } | null;

/** llamada a /api/auth/... (null = sin servidor o sin respuesta) */
async function api(path: string, method: 'GET' | 'POST' | 'DELETE', body?: unknown, token?: string): Promise<Reply> {
  const base = serverUrl();
  if (!base) return null;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${base}/api/auth${path}`, {
      method,
      signal: ctl.signal,
      headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    let json: Record<string, unknown> = {};
    try {
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      /* respuesta sin JSON */
    }
    return { status: res.status, body: json && typeof json === 'object' ? json : {} };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const isAccount = (a: unknown): a is SessionAccount =>
  !!a && typeof a === 'object' && typeof (a as SessionAccount).id === 'string' && Number.isFinite((a as SessionAccount).numero);

/** texto corto del dispositivo para la sesión ("android", "ios", "web"); el servidor lo recorta */
const device = () => Capacitor.getPlatform();

/**
 * (10-12-2026, usuario) país del teléfono según su idioma ("es-CL" → "CL"), para usuarios.pais al CREAR la cuenta. Solo si el idioma trae
 * la región (no se adivina: "es" solo no dice el país). El servidor lo valida y pone el nombre ("Chile").
 */
function region(): string | undefined {
  try {
    const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const l of langs) {
      const m = /^[a-z]{2,3}(?:-[a-z]{4})?-([a-z]{2})(?:-|$)/i.exec(l ?? '');
      if (m) return m[1].toUpperCase();
    }
  } catch {
    /* sin navigator */
  }
  return undefined;
}

/** (10-12-2026, usuario) zona horaria del dispositivo ("America/Santiago"): el servidor saca de ella el país (manda sobre el idioma) */
function timezone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/**
 * entra como invitado (con el secreto guardado, o creando la cuenta); devuelve la sesión, null si no se pudo (se reintenta) o 'gone' si la
 * cuenta de ese secreto ya no existe (BD recreada o cuenta borrada)
 */
async function enterGuest(s: StoredSession): Promise<StoredSession | null | 'gone'> {
  if (s.guestSecret) {
    const r = await api('/guest', 'POST', { guestSecret: s.guestSecret, device: device() });
    if (!r) return null;
    if (r.status === 200) return fromLogin(s, r.body, 'guest');
    // (cambio 844) la cuenta de ese secreto ya no existe: NO se crea otra a escondidas con el progreso viejo del teléfono (quedaba una
    // cuenta vacía y el juego trabado): se vuelve a INICIAR SESIÓN (sessionLost). Cualquier otro error: se reintenta
    return r.status === 404 && r.body.error === 'invitado_desconocido' ? 'gone' : null;
  }
  // (10-12-2026, usuario) la cuenta NUEVA se crea solo cuando el jugador ya eligió nombre y personaje (CONFIRMAR en la pantalla de inicio,
  // OnboardingScene.finish): abrir la app sin terminarla no deja registros vacíos en `usuarios`
  if (!canCreateGuest()) return null;
  const r = await api('/guest', 'POST', { device: device(), region: region(), timezone: timezone() });
  return r?.status === 200 ? fromLogin({}, r.body, 'guest') : null;
}

/** ¿ya se puede crear la cuenta de invitado? (terminó la pantalla de inicio; el modo desarrollo nunca tiene cuenta) */
const canCreateGuest = () => !localOnly() && !needsOnboarding(getPlayer(), false);

/** sesión nueva desde la respuesta de /guest o /login. `via`: cómo se entró (la llave de invitado o una plataforma) */
function fromLogin(prev: StoredSession, b: Record<string, unknown>, via: SessionVia): StoredSession | null {
  if (typeof b.token !== 'string' || !SECRET.test(b.token) || !isAccount(b.account)) return null;
  const fresh = typeof b.guestSecret === 'string' && SECRET.test(b.guestSecret) ? b.guestSecret : undefined;
  const secret = fresh ?? prev.guestSecret;
  // (10-12-2026) de qué cuenta es el secreto de invitado: con él solo se vuelve a ESA cuenta (no a la de Facebook de otro teléfono)
  const guestOf = fresh || via === 'guest' ? b.account.id : prev.guestOf;
  return {
    token: b.token,
    ...(typeof b.expiresAt === 'string' ? { expiresAt: b.expiresAt } : {}),
    ...(secret ? { guestSecret: secret } : {}),
    ...(guestOf ? { guestOf } : {}),
    via,
    account: b.account,
    keys: prev.account?.id === b.account.id ? prev.keys ?? [via] : [via],
  };
}

/**
 * La sesión de una cuenta a la que se entró con una PLATAFORMA (Facebook…) venció: se renueva con su comprobante sin preguntar (el SDK
 * ya tiene el token); si no se puede, queda `relogin` (AJUSTES pide volver a entrar) y NO se cae a otra cuenta de invitado.
 */
async function reenterProvider(s: StoredSession): Promise<StoredSession> {
  const via = s.via as AuthProvider;
  const proof = await providerProof(via, true);
  const r = proof ? await api('/login', 'POST', { provider: via, proof, device: device() }) : null;
  const next = r?.status === 200 ? fromLogin(s, r.body, via) : null;
  if (next && next.account?.id === s.account?.id) return { ...next, relogin: undefined };
  const { token: _t, ...rest } = s;
  return { ...rest, relogin: true };
}

/** ¿esta sesión se renueva con su plataforma? (se entró con Facebook… a una cuenta que no es la del invitado de este teléfono) */
const viaProvider = (s: StoredSession) => !!s.via && s.via !== 'guest' && !!s.account && s.guestOf !== s.account.id;

let running: Promise<StoredSession> | null = null;

/**
 * Asegura una sesión con el servidor (una sola a la vez). Nunca lanza: sin servidor devuelve lo guardado.
 * Se llama al abrir el juego (main.ts) y puede volver a llamarse (p. ej. al encender MODO ONLINE).
 */
export function startSession(): Promise<StoredSession> {
  if (localOnly()) return Promise.resolve({}); // desarrollo/tutorial de prueba: sin cuenta
  running ??= (async () => {
    const s = load();
    if (s.token) {
      const r = await api('/me', 'GET', undefined, s.token);
      if (!r) return s;
      if (r.status === 200 && isAccount(r.body.account)) {
        const keys = Array.isArray(r.body.keys) ? (r.body.keys as { proveedor?: unknown }[]).map((k) => String(k?.proveedor ?? '')).filter(Boolean) : s.keys;
        const next = { ...s, account: r.body.account, ...(keys ? { keys } : {}) };
        save(next);
        return next;
      }
      if (!(r.status === 401 && r.body.error === 'sesion_invalida')) return s; // 5xx, 429…: se queda como está
    }
    if (viaProvider(s)) {
      if (!serverUrl()) return s;
      const next = await reenterProvider(s);
      save(next);
      return next;
    }
    const next = await enterGuest(s);
    if (next === 'gone') {
      const { token: _t, guestSecret: _g, ...rest } = s;
      const lost = { ...rest, relogin: true };
      save(lost);
      return lost;
    }
    if (!next) return s;
    save(next);
    return next;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** resultado de VINCULAR CUENTA o ENTRAR con una plataforma, para mostrarlo en AJUSTES / INICIAR SESIÓN */
export type LinkResult =
  | { kind: 'ok' }
  | { kind: 'proximamente' }
  | { kind: 'cancelado' }
  | { kind: 'sin_conexion' }
  | { kind: 'otra_cuenta'; actual: SessionAccount | null; otra: SessionAccount | null }
  | { kind: 'ya_vinculada' }
  | { kind: 'error'; code: string };

/** ¿esta plataforma ya tiene su SDK en este teléfono? (sin él, "próximamente") */
export function providerReady(provider: AuthProvider): boolean {
  return !localOnly() && ((provider === 'facebook' && facebookAvailable()) || (provider === 'google' && googleAvailable()));
}

/**
 * Comprobante de la plataforma, que el SERVIDOR verifica (token de Facebook, ID token de Google; Play Games y Apple: pendientes). null = sin SDK o el
 * jugador canceló. `silent`: sin abrir ventanas.
 */
async function providerProof(provider: AuthProvider, silent = false): Promise<string | null> {
  if (provider === 'facebook') return facebookProof(silent);
  if (provider === 'google') return googleProof(silent);
  return null;
}

function failure(r: NonNullable<Reply>): LinkResult {
  const code = String(r.body.error ?? r.status);
  if (code === 'proveedor_no_disponible') return { kind: 'proximamente' };
  if (code === 'llave_ya_vinculada') return { kind: 'ya_vinculada' };
  if (code === 'llave_de_otra_cuenta') {
    return { kind: 'otra_cuenta', actual: isAccount(r.body.actual) ? r.body.actual : null, otra: isAccount(r.body.otra) ? r.body.otra : null };
  }
  if (code === 'proveedor_sin_respuesta') return { kind: 'sin_conexion' };
  return { kind: 'error', code };
}

/**
 * VINCULAR CUENTA: agrega la llave de `provider` a ESTA cuenta (POST /api/auth/link): la cuenta, su número y su progreso no cambian.
 * El servidor verifica el comprobante antes de vincular. Si la llave ya es de OTRA cuenta responde 409 con las dos (`otra_cuenta`): no se
 * mezclan y se conservan las dos; el jugador puede seguir con esta o entrar a la otra (`loginWith`).
 */
export async function linkAccount(provider: AuthProvider): Promise<LinkResult> {
  if (!providerReady(provider)) return { kind: 'proximamente' };
  const s = load();
  if (!s.token || !serverUrl()) return { kind: 'sin_conexion' };
  const proof = await providerProof(provider);
  if (!proof) return { kind: 'cancelado' };
  const r = await api('/link', 'POST', { provider, proof }, s.token);
  if (!r) return { kind: 'sin_conexion' };
  if (r.status === 200) {
    const keys = Array.isArray(r.body.keys) ? (r.body.keys as { proveedor?: unknown }[]).map((k) => String(k?.proveedor ?? '')).filter(Boolean) : s.keys;
    save({ ...load(), ...(isAccount(r.body.account) ? { account: r.body.account } : {}), ...(keys ? { keys } : {}) });
    return { kind: 'ok' };
  }
  return failure(r);
}

/**
 * ENTRAR con una plataforma (POST /api/auth/login): esta sesión pasa a ser la de la cuenta de esa llave (otro teléfono, o "usar la otra
 * cuenta" en un choque). El secreto de invitado de este teléfono se conserva, pero solo vuelve a SU cuenta. Si nadie tiene esa llave, el
 * servidor crea una cuenta nueva con ella.
 */
export async function loginWith(provider: AuthProvider): Promise<LinkResult & { created?: boolean }> {
  if (!providerReady(provider)) return { kind: 'proximamente' };
  if (!serverUrl()) return { kind: 'sin_conexion' };
  const proof = await providerProof(provider);
  if (!proof) return { kind: 'cancelado' };
  const r = await api('/login', 'POST', { provider, proof, device: device(), region: region(), timezone: timezone() });
  if (!r) return { kind: 'sin_conexion' };
  if (r.status !== 200) return failure(r);
  const next = fromLogin(load(), r.body, provider);
  if (!next) return { kind: 'error', code: 'respuesta' };
  save(next);
  return { kind: 'ok', created: r.body.created === true };
}
