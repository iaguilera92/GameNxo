/**
 * MODO RIESGO x2: llamadas al servidor (autoridad; backend/src/api/riskRoutes.ts). Sin servidor no se puede activar.
 * (10-12-2026, usuario, cambio 823) por CUENTA: se manda la sesión (Authorization) y la activación queda en la cuenta, no en el teléfono.
 * `riskPlayerId` (id aleatorio de este dispositivo) queda solo para lo local (p. ej. la clave del código de amigo guardado).
 */
import { serverUrl } from './config';
import { isDevMode } from '../domain/devMode';
import { authHeader, currentSession, startSession } from './session';

const KEY = 'gamenxo.deviceId';

export function riskPlayerId(): string {
  const key = isDevMode() ? `${KEY}.dev` : KEY;
  try {
    const old = localStorage.getItem(key);
    if (old && /^[A-Za-z0-9_-]{8,64}$/.test(old)) return old;
    const c = globalThis.crypto;
    const id = c?.randomUUID ? c.randomUUID().replace(/-/g, '') : `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(key, id);
    return id;
  } catch {
    return 'sin-almacenamiento';
  }
}

export interface RiskServerReply {
  ok: boolean;
  error?: string;
  /** hora del servidor (ms) */
  now: number;
  /** activación registrada (null = nunca) */
  risk: unknown;
}

/**
 * (09-12-2026, usuario: 401 de /api/risk-mode en la consola) sin sesión la consulta automática (GET) no se hace, y tras un 401 espera 30 s, 60 s… hasta
 * 5 min (pide renovar la sesión una vez por espera). Activar (POST) se intenta siempre.
 */
let authUntil = 0;
let authMs = 0;
async function call(path: string, method: 'GET' | 'POST'): Promise<RiskServerReply | null> {
  const base = serverUrl();
  if (!base) return null;
  if (method === 'GET' && (!currentSession().token || Date.now() < authUntil)) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetch(`${base}/api/risk-mode${path}`, { method, headers: authHeader(), signal: ctl.signal });
    if (res.status === 401) {
      authMs = Math.min(300_000, authMs ? authMs * 2 : 30_000);
      authUntil = Date.now() + authMs;
      void startSession(); // sesión vencida: se renueva y el próximo intento ya va con ella
    } else {
      authMs = 0;
      authUntil = 0;
    }
    const body = (await res.json()) as RiskServerReply;
    return typeof body?.now === 'number' ? body : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Estado según el servidor (null = sin conexión). */
export const fetchRisk = () => call('', 'GET');
/** Pide activar (null = sin conexión). */
export const postRiskActivate = () => call('/activate', 'POST');
