/**
 * (10-12-2026, usuario) VERIFICADOR DE FACEBOOK: comprueba con Meta el token de acceso que manda el teléfono (SDK de Facebook Login) y
 * devuelve el id FIJO del jugador para esta app (el "app-scoped user id": el mismo en cualquier teléfono, distinto en otras apps).
 *
 *   1. GET graph.facebook.com/<v>/debug_token?input_token=<token>&access_token=<APP_ID>|<APP_SECRET>
 *      Válido solo si is_valid, es de NUESTRA app (app_id), es de usuario (type USER) y no venció.
 *   2. (opcional) GET /me?fields=id,email con appsecret_proof: el email si el jugador lo dio; si falla, sin email (el id manda).
 *
 * Necesita FACEBOOK_APP_ID y FACEBOOK_APP_SECRET (backend/.env o /etc/nxogames.env). Sin ellas no hay verificador y /api/auth responde
 * 501 proveedor_no_disponible. El token del jugador y el secreto de la app nunca van a un log ni a un error.
 */
import { createHmac } from 'node:crypto';
import type { ProviderVerifier } from '../api/authRoutes.js';

export const GRAPH_VERSION = 'v21.0';

/** Meta no respondió (red, 5xx): no es culpa del comprobante; la ruta responde 503 y el teléfono puede reintentar */
export class ProviderUnavailable extends Error {}

type FetchLike = (url: string, init: { signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface FacebookConfig {
  appId: string;
  appSecret: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  now?: () => number;
}

/** ¿la configuración sirve? (id numérico y secreto de 32 hex); null = sí */
export function facebookConfigProblem(appId: string, appSecret: string): string | null {
  if (!/^\d{5,20}$/.test(appId)) return 'FACEBOOK_APP_ID debe ser el número de la app (Meta > Configuración > Básica)';
  if (!/^[a-f0-9]{32}$/i.test(appSecret)) return 'FACEBOOK_APP_SECRET no parece la clave secreta de la app (32 caracteres hex)';
  return null;
}

export function facebookVerifier(cfg: FacebookConfig): ProviderVerifier {
  const problem = facebookConfigProblem(cfg.appId, cfg.appSecret);
  if (problem) throw new Error(problem);
  const fetchImpl = cfg.fetchImpl ?? (fetch as unknown as FetchLike);
  const timeoutMs = cfg.timeoutMs ?? 6000;
  const now = cfg.now ?? Date.now;
  const base = `https://graph.facebook.com/${GRAPH_VERSION}`;

  const get = async (url: string) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, { signal: ctl.signal });
      if (res.status >= 500) throw new ProviderUnavailable(`Facebook ${res.status}`);
      return { ok: res.ok, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
    } catch (e) {
      if (e instanceof ProviderUnavailable) throw e;
      throw new ProviderUnavailable(ctl.signal.aborted ? 'Facebook no respondió' : 'sin conexión con Facebook'); // sin el detalle (lleva la URL)
    } finally {
      clearTimeout(t);
    }
  };

  return async (proof: string) => {
    if (!/^[A-Za-z0-9_-]{20,1024}$/.test(proof)) throw new Error('token con formato inválido');
    const q = new URLSearchParams({ input_token: proof, access_token: `${cfg.appId}|${cfg.appSecret}` });
    const dbg = await get(`${base}/debug_token?${q}`);
    const d = (dbg.body.data ?? {}) as Record<string, unknown>;
    if (!dbg.ok || d.is_valid !== true) throw new Error('token no válido');
    if (String(d.app_id) !== cfg.appId) throw new Error('token de otra app');
    if (d.type !== undefined && d.type !== 'USER') throw new Error('no es un token de usuario');
    const exp = Number(d.expires_at ?? 0);
    if (exp > 0 && exp * 1000 <= now()) throw new Error('token vencido');
    const uid = String(d.user_id ?? '');
    if (!/^\d{1,30}$/.test(uid)) throw new Error('sin id de usuario');
    // email: solo si el jugador dio el permiso; nunca bloquea la verificación
    let email: string | null = null;
    try {
      const proofHash = createHmac('sha256', cfg.appSecret).update(proof).digest('hex');
      const me = await get(`${base}/me?${new URLSearchParams({ fields: 'id,email', access_token: proof, appsecret_proof: proofHash })}`);
      if (me.ok && String(me.body.id) === uid && typeof me.body.email === 'string' && me.body.email.length <= 254) email = me.body.email;
    } catch {
      email = null;
    }
    return { uid, email };
  };
}
