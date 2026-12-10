/**
 * (09-12-2026, usuario) RUTAS DE INICIO DE SESIÓN: /api/auth/... (lógica en src/auth/authService.ts).
 *   POST /guest   { guestSecret?, device?, region? }  → { token, expiresAt, account, guestSecret? (solo al crear) }
 *   (10-12-2026) device (web | android | ios), timezone ("America/Santiago") y region (país del idioma, "CL") dan la plataforma y el país al
 *   CREAR la cuenta: src/auth/origin.ts
 *   GET  /me      Authorization: Bearer <token> → { account, keys }
 *   POST /logout  Authorization: Bearer <token>
 *   DELETE /cuenta Authorization: Bearer <token> → BORRA la cuenta y todos sus datos (cambio 838; Google Play lo exige)
 *   POST /login   { provider, proof, device? }            (Play Games, Facebook, Google, Apple: cuando tengan su verificador)
 *   POST /link    Authorization + { provider, proof }     (vincular esa llave a MI cuenta; 409 si es de otra)
 * Errores: { error: <código> }. Sin BD responde 503. Con límite de intentos por IP.
 * (10-12-2026) Facebook: verificador en src/auth/facebook.ts (con FACEBOOK_APP_ID y FACEBOOK_APP_SECRET). 401 prueba_invalida = Meta no
 * aceptó el token; 503 proveedor_sin_respuesta = Meta no respondió.
 * (cambio 815) Google: verificador en src/auth/google.ts (con GOOGLE_CLIENT_ID); el comprobante es el ID token (JWT).
 */
import express, { Router, type Request, type Response } from 'express';
import { AuthError, type AuthService } from '../auth/authService.js';
import type { Provider } from '../auth/accountStore.js';
import { RateLimiter } from '../auth/rateLimit.js';
import { ProviderUnavailable } from '../auth/facebook.js';

/** comprueba con el servicio la prueba que manda el teléfono (código de Play Games, token de Google…) y devuelve su id fijo */
export type ProviderVerifier = (proof: string) => Promise<{ uid: string; email: string | null }>;
export type Verifiers = Partial<Record<Exclude<Provider, 'guest'>, ProviderVerifier>>;

const STATUS: Record<string, number> = {
  datos_invalidos: 400,
  sesion_invalida: 401,
  invitado_desconocido: 404,
  llave_de_otra_cuenta: 409,
  llave_ya_vinculada: 409,
};
const PROVIDERS = ['playgames', 'facebook', 'google', 'apple'] as const;

/** pistas del país que manda la app (zona horaria e idioma) */
const hints = (req: Request) => ({ region: req.body?.region, timezone: req.body?.timezone });
const bearer = (req: Request) => /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1];

export function authRouter(getService: () => AuthService | null, verifiers: Verifiers = {}, limits = { perMinute: 30, newGuestsPerHour: 10 }, onDeleted: (accountId: string) => void = () => undefined) {
  const r = Router();
  r.use(express.json({ limit: '8kb' })); // (cambio 815) el ID token de Google pesa ~1,5 KB
  const perIp = new RateLimiter(limits.perMinute, 60_000);
  const newGuests = new RateLimiter(limits.newGuestsPerHour, 3_600_000);

  /** ejecuta la acción con BD, límite de intentos y errores con código (el detalle de un error interno va solo al log) */
  const handle = (fn: (svc: AuthService, req: Request) => Promise<unknown>) => async (req: Request, res: Response) => {
    const svc = getService();
    if (!svc) return void res.status(503).json({ error: 'sin_bd' });
    if (!perIp.take(req.ip ?? '?')) return void res.status(429).json({ error: 'demasiados_intentos' });
    try {
      const out = await fn(svc, req);
      res.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof AuthError) return void res.status(STATUS[e.code] ?? 400).json({ error: e.code, ...e.extra });
      if (e instanceof HttpError) return void res.status(e.status).json({ error: e.code });
      console.error(new Date().toISOString(), 'auth:', e instanceof Error ? e.message : e);
      res.status(500).json({ error: 'error_interno' });
    }
  };

  const verified = async (body: { provider?: unknown; proof?: unknown }) => {
    const provider = PROVIDERS.find((p) => p === body?.provider);
    if (!provider || typeof body.proof !== 'string' || !body.proof || body.proof.length > 4096) throw new HttpError(400, 'datos_invalidos');
    const verify = verifiers[provider];
    if (!verify) throw new HttpError(501, 'proveedor_no_disponible');
    let who: { uid: string; email: string | null };
    try {
      who = await verify(body.proof);
    } catch (e) {
      // (10-12-2026) el servicio no respondió: no es un comprobante malo (el teléfono puede reintentar)
      if (e instanceof ProviderUnavailable) throw new HttpError(503, 'proveedor_sin_respuesta');
      throw new HttpError(401, 'prueba_invalida');
    }
    return { provider, ...who };
  };

  r.post('/guest', handle(async (svc, req) => {
    const secret = req.body?.guestSecret;
    if ((secret === undefined || secret === null) && !newGuests.take(req.ip ?? '?')) throw new HttpError(429, 'demasiados_intentos');
    return svc.guest(secret, req.body?.device, hints(req));
  }));
  r.get('/me', handle((svc, req) => svc.me(bearer(req))));
  r.post('/logout', handle((svc, req) => svc.logout(bearer(req))));
  // (cambio 838) BORRAR CUENTA: lo que queda en la memoria del servidor (amigos) también se olvida
  r.delete('/cuenta', handle(async (svc, req) => {
    const id = await svc.deleteMe(bearer(req));
    onDeleted(id);
    return { ok: true };
  }));
  r.post('/login', handle(async (svc, req) => {
    const v = await verified(req.body);
    return svc.login(v.provider, v.uid, v.email, req.body?.device, hints(req));
  }));
  r.post('/link', handle(async (svc, req) => {
    await svc.authenticate(bearer(req)); // sin sesión válida no se consulta al servicio
    const v = await verified(req.body);
    return svc.link(bearer(req), v.provider, v.uid, v.email);
  }));
  return r;
}

class HttpError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}
