/**
 * (10-12-2026, usuario) SESIÓN DE LA CUENTA en el servidor (backend/src/api/authRoutes.ts; docs/BASE-DE-DATOS.md, "Inicio de sesión en el
 * servidor"). La app nunca habla con Supabase: solo con el servidor del juego (`serverUrl()`).
 *
 * Al abrir el juego (`startSession`, sin bloquear el arranque):
 *  - sin sesión: entra como INVITADO (POST /api/auth/guest) y guarda el token y el guestSecret (que el servidor entrega una sola vez);
 *  - con token: lo comprueba (GET /api/auth/me); si el servidor responde 401 sesion_invalida, vuelve a entrar con el guestSecret;
 *  - si el guestSecret ya no existe en el servidor (404 invitado_desconocido: la BD se recreó desde cero), crea un invitado nuevo;
 *  - sin servidor (MODO ONLINE apagado, sin red, 5xx, límite de intentos): no toca lo guardado y el juego sigue como siempre.
 *
 * Se guarda APARTE del perfil (PlayerRepository), en localStorage; el perfil de pruebas (modo desarrollo) tiene su propia sesión.
 * PENDIENTE: pasar el token y el guestSecret al almacenamiento seguro del sistema (Keystore / Keychain): necesita un plugin de Capacitor.
 * Aún NO se sube ni se baja el progreso: solo la sesión.
 */
import { Capacitor } from '@capacitor/core';
import { serverUrl } from './config';
import { isDevMode } from '../domain/devMode';
import type { AuthProvider } from '../domain/account';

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
}

const storageKey = () => (isDevMode() ? `${KEY}.dev` : KEY);
const SECRET = /^[A-Za-z0-9_-]{20,128}$/;

function load(): StoredSession {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey()) ?? '{}') as StoredSession;
    if (!raw || typeof raw !== 'object') return {};
    return {
      ...(typeof raw.token === 'string' && SECRET.test(raw.token) ? { token: raw.token } : {}),
      ...(typeof raw.expiresAt === 'string' ? { expiresAt: raw.expiresAt } : {}),
      ...(typeof raw.guestSecret === 'string' && SECRET.test(raw.guestSecret) ? { guestSecret: raw.guestSecret } : {}),
      ...(raw.account && typeof raw.account.id === 'string' && Number.isFinite(raw.account.numero) ? { account: raw.account } : {}),
      ...(Array.isArray(raw.keys) ? { keys: raw.keys.filter((k) => typeof k === 'string') } : {}),
    };
  } catch {
    return {};
  }
}

function save(s: StoredSession) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(s));
  } catch {
    /* sin almacenamiento: la sesión dura lo que dure la app abierta */
  }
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

/** cabecera para las llamadas al servidor que piden la cuenta (vacía sin sesión) */
export function authHeader(): Record<string, string> {
  const t = load().token;
  return t ? { Authorization: `Bearer ${t}` } : {};
}

type Reply = { status: number; body: Record<string, unknown> } | null;

/** llamada a /api/auth/... (null = sin servidor o sin respuesta) */
async function api(path: string, method: 'GET' | 'POST', body?: unknown, token?: string): Promise<Reply> {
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

/** entra como invitado (con el secreto guardado, o creando la cuenta); devuelve la sesión o null si no se pudo */
async function enterGuest(s: StoredSession): Promise<StoredSession | null> {
  if (s.guestSecret) {
    const r = await api('/guest', 'POST', { guestSecret: s.guestSecret, device: device() });
    if (!r) return null;
    if (r.status === 200) return fromLogin(s, r.body);
    // la cuenta de ese secreto ya no existe (BD recreada): se crea otra. Cualquier otro error: se reintenta al próximo arranque
    if (!(r.status === 404 && r.body.error === 'invitado_desconocido')) return null;
  }
  const r = await api('/guest', 'POST', { device: device() });
  return r?.status === 200 ? fromLogin({}, r.body) : null;
}

function fromLogin(prev: StoredSession, b: Record<string, unknown>): StoredSession | null {
  if (typeof b.token !== 'string' || !SECRET.test(b.token) || !isAccount(b.account)) return null;
  const secret = typeof b.guestSecret === 'string' && SECRET.test(b.guestSecret) ? b.guestSecret : prev.guestSecret;
  return {
    token: b.token,
    ...(typeof b.expiresAt === 'string' ? { expiresAt: b.expiresAt } : {}),
    ...(secret ? { guestSecret: secret } : {}),
    account: b.account,
    keys: prev.account?.id === b.account.id ? prev.keys ?? ['guest'] : ['guest'],
  };
}

let running: Promise<StoredSession> | null = null;

/**
 * Asegura una sesión con el servidor (una sola a la vez). Nunca lanza: sin servidor devuelve lo guardado.
 * Se llama al abrir el juego (main.ts) y puede volver a llamarse (p. ej. al encender MODO ONLINE).
 */
export function startSession(): Promise<StoredSession> {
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
    const next = await enterGuest(s);
    if (!next) return s;
    save(next);
    return next;
  })().finally(() => {
    running = null;
  });
  return running;
}

/** resultado de VINCULAR CUENTA, para mostrarlo en AJUSTES */
export type LinkResult =
  | { kind: 'ok' }
  | { kind: 'proximamente' }
  | { kind: 'sin_conexion' }
  | { kind: 'otra_cuenta'; actual: unknown; otra: unknown }
  | { kind: 'ya_vinculada' }
  | { kind: 'error'; code: string };

/**
 * Comprobante de la plataforma (código de Play Games, token de Facebook / Google / Apple). PENDIENTE: lo dará el SDK nativo de cada una;
 * hasta entonces no hay (null) y VINCULAR responde "próximamente".
 */
async function providerProof(_provider: AuthProvider): Promise<string | null> {
  return null;
}

/**
 * VINCULAR CUENTA: agrega la llave de `provider` a ESTA cuenta (POST /api/auth/link). Si la llave ya es de otra cuenta, el servidor responde
 * 409 llave_de_otra_cuenta con las dos (la pantalla de "dos cuentas que chocan" está pendiente).
 */
export async function linkAccount(provider: AuthProvider): Promise<LinkResult> {
  const proof = await providerProof(provider);
  if (!proof) return { kind: 'proximamente' };
  const s = load();
  if (!s.token) return { kind: 'sin_conexion' };
  const r = await api('/link', 'POST', { provider, proof }, s.token);
  if (!r) return { kind: 'sin_conexion' };
  if (r.status === 200) {
    void startSession(); // refresca las llaves
    return { kind: 'ok' };
  }
  const code = String(r.body.error ?? r.status);
  if (code === 'proveedor_no_disponible') return { kind: 'proximamente' };
  if (code === 'llave_de_otra_cuenta') return { kind: 'otra_cuenta', actual: r.body.actual, otra: r.body.otra };
  if (code === 'llave_ya_vinculada') return { kind: 'ya_vinculada' };
  return { kind: 'error', code };
}
