/**
 * (10-12-2026, usuario) RUTAS DEL PERFIL: /api/perfil (lógica en src/profile/profile.ts). Las dos piden la sesión:
 *   GET /api/perfil   Authorization: Bearer <token>                 → { perfil, nuevo }
 *   PUT /api/perfil   Authorization: Bearer <token> + { perfil }    → { perfil, nuevo: false }   (lo guarda después de validarlo)
 * Solo el perfil del dueño del token: no hay ruta que reciba el id de otra cuenta.
 * Errores: { error: <código> } (400 perfil_invalido con campo y detalle; 401 sesion_invalida). Sin BD responde 503.
 */
import express, { Router, type Request, type Response } from 'express';
import { AuthError } from '../auth/authService.js';
import { RateLimiter } from '../auth/rateLimit.js';
import { ProfileError, type ProfileService } from '../profile/profile.js';

const bearer = (req: Request) => /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1];

export function profileRouter(getService: () => ProfileService | null, perMinute = 60) {
  const r = Router();
  r.use(express.json({ limit: '64kb' }));
  const perIp = new RateLimiter(perMinute, 60_000);

  const handle = (fn: (svc: ProfileService, req: Request) => Promise<unknown>) => async (req: Request, res: Response) => {
    const svc = getService();
    if (!svc) return void res.status(503).json({ error: 'sin_bd' });
    if (!perIp.take(req.ip ?? '?')) return void res.status(429).json({ error: 'demasiados_intentos' });
    try {
      res.json(await fn(svc, req));
    } catch (e) {
      if (e instanceof AuthError) return void res.status(e.code === 'sesion_invalida' ? 401 : 400).json({ error: e.code });
      if (e instanceof ProfileError) return void res.status(400).json({ error: 'perfil_invalido', campo: e.campo, detalle: e.detalle });
      console.error(new Date().toISOString(), 'perfil:', e instanceof Error ? e.message : e);
      res.status(500).json({ error: 'error_interno' });
    }
  };

  r.get('/', handle((svc, req) => svc.get(bearer(req))));
  r.put('/', handle((svc, req) => svc.put(bearer(req), req.body)));
  return r;
}
