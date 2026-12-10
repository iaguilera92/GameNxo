/**
 * (cambio 815) VERIFICADOR DE GOOGLE: comprueba el ID TOKEN (JWT) que manda el teléfono (Google Identity Services en la web, Credential
 * Manager en la APK) y devuelve el id FIJO del jugador (`sub`: el mismo en cualquier teléfono).
 *
 *   1. Firma RS256 con las llaves públicas de https://www.googleapis.com/oauth2/v3/certs (JWK; en memoria según su Cache-Control).
 *   2. iss = accounts.google.com | https://accounts.google.com; aud = GOOGLE_CLIENT_ID (el ID de cliente WEB); exp vigente.
 *   3. Si el token trae email, email_verified tiene que ser true.
 *
 * Necesita GOOGLE_CLIENT_ID (backend/.env o /etc/nxogames.env; NO es secreto). Sin él no hay verificador y /api/auth responde 501
 * proveedor_no_disponible. Sin librerías: node:crypto. El token del jugador nunca va a un log ni a un error.
 */
import { createPublicKey, verify as cryptoVerify, type KeyObject } from 'node:crypto';
import type { ProviderVerifier } from '../api/authRoutes.js';
import { ProviderUnavailable } from './facebook.js';

export const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const DEFAULT_TTL_S = 3600; // sin Cache-Control
const MIN_TTL_S = 60;
const MAX_TTL_S = 86_400;
const REFETCH_UNKNOWN_KID_MS = 30_000; // una llave (kid) desconocida fuerza releer, pero no más de una vez cada 30 s

type FetchLike = (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; status: number; headers: { get(n: string): string | null }; json(): Promise<unknown> }>;

export interface GoogleConfig {
  clientId: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  now?: () => number;
}

/** ¿la configuración sirve? (ID de cliente de Google: <número>-<texto>.apps.googleusercontent.com); null = sí */
export function googleConfigProblem(clientId: string): string | null {
  if (!/^\d{6,}-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(clientId)) {
    return 'GOOGLE_CLIENT_ID debe ser el ID de cliente WEB de Google (<número>-<texto>.apps.googleusercontent.com)';
  }
  return null;
}

const b64u = (s: string) => Buffer.from(s, 'base64url');
const json = (s: string): Record<string, unknown> => {
  const v = JSON.parse(b64u(s).toString('utf8')) as unknown;
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('JWT mal formado');
  return v as Record<string, unknown>;
};

export function googleVerifier(cfg: GoogleConfig): ProviderVerifier {
  const problem = googleConfigProblem(cfg.clientId);
  if (problem) throw new Error(problem);
  const fetchImpl = cfg.fetchImpl ?? (fetch as unknown as FetchLike);
  const timeoutMs = cfg.timeoutMs ?? 6000;
  const now = cfg.now ?? Date.now;

  let keys = new Map<string, KeyObject>();
  let validUntil = 0;
  let fetchedAt = 0;
  let loading: Promise<void> | null = null;

  const load = async () => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(GOOGLE_CERTS_URL, { signal: ctl.signal });
      if (!res.ok) throw new ProviderUnavailable(`Google ${res.status}`);
      const body = (await res.json().catch(() => null)) as { keys?: unknown } | null;
      const next = new Map<string, KeyObject>();
      for (const jwk of Array.isArray(body?.keys) ? (body.keys as Record<string, unknown>[]) : []) {
        if (jwk?.kty !== 'RSA' || typeof jwk.kid !== 'string') continue;
        try {
          next.set(jwk.kid, createPublicKey({ key: jwk as never, format: 'jwk' }));
        } catch {
          /* llave que no se puede leer: se ignora */
        }
      }
      if (!next.size) throw new ProviderUnavailable('Google sin llaves');
      const maxAge = Number(/max-age=(\d+)/i.exec(res.headers.get('cache-control') ?? '')?.[1] ?? DEFAULT_TTL_S);
      keys = next;
      fetchedAt = now();
      validUntil = fetchedAt + Math.min(MAX_TTL_S, Math.max(MIN_TTL_S, maxAge)) * 1000;
    } catch (e) {
      if (e instanceof ProviderUnavailable) throw e;
      throw new ProviderUnavailable(ctl.signal.aborted ? 'Google no respondió' : 'sin conexión con Google'); // sin el detalle
    } finally {
      clearTimeout(t);
    }
  };
  const refresh = () => (loading ??= load().finally(() => (loading = null)));

  const keyFor = async (kid: string) => {
    if (now() >= validUntil) await refresh();
    let key = keys.get(kid);
    if (!key && now() - fetchedAt >= REFETCH_UNKNOWN_KID_MS) {
      await refresh(); // Google rotó las llaves antes de que venciera la caché
      key = keys.get(kid);
    }
    return key;
  };

  return async (proof: string) => {
    if (!/^[A-Za-z0-9_-]{8,2800}\.[A-Za-z0-9_-]{8,2800}\.[A-Za-z0-9_-]{8,1200}$/.test(proof)) throw new Error('token con formato inválido');
    const [h, p, s] = proof.split('.');
    let header: Record<string, unknown>;
    let claims: Record<string, unknown>;
    try {
      header = json(h);
      claims = json(p);
    } catch {
      throw new Error('token mal formado');
    }
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('algoritmo no aceptado');
    const key = await keyFor(header.kid);
    if (!key) throw new Error('llave desconocida');
    if (!cryptoVerify('RSA-SHA256', Buffer.from(`${h}.${p}`), key, b64u(s))) throw new Error('firma inválida');
    if (typeof claims.iss !== 'string' || !ISSUERS.has(claims.iss)) throw new Error('emisor ajeno');
    if (claims.aud !== cfg.clientId) throw new Error('token de otra app');
    const exp = Number(claims.exp);
    if (!Number.isFinite(exp) || exp * 1000 <= now()) throw new Error('token vencido');
    const uid = typeof claims.sub === 'string' ? claims.sub : '';
    if (!/^[A-Za-z0-9._-]{1,255}$/.test(uid)) throw new Error('sin id de usuario');
    let email: string | null = null;
    if (typeof claims.email === 'string' && claims.email) {
      if (claims.email_verified !== true && claims.email_verified !== 'true') throw new Error('email sin verificar');
      if (claims.email.length <= 254) email = claims.email;
    }
    return { uid, email };
  };
}
