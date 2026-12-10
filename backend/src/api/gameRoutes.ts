/**
 * (cambio 830) POST /api/juego: la app pide operaciones (cobrar, girar, abrir…) y el servidor las hace con las reglas del juego
 * (src/game/gameService.ts). Pide la sesión; solo la cuenta del token. Sin BD responde 503.
 */
import express, { Router, type Request, type Response } from 'express';
import { AuthError } from '../auth/authService.js';
import { RateLimiter } from '../auth/rateLimit.js';
import { ProfileError } from '../profile/profile.js';
import type { GameService } from '../game/gameService.js';

const bearer = (req: Request) => /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1];

export function gameRouter(getService: () => GameService | null, perMinute = 120) {
  const r = Router();
  r.use(express.json({ limit: '16kb' }));
  const perIp = new RateLimiter(perMinute, 60_000);
  r.post('/', async (req: Request, res: Response) => {
    const svc = getService();
    if (!svc) return void res.status(503).json({ error: 'sin_bd' });
    if (!perIp.take(req.ip ?? '?')) return void res.status(429).json({ error: 'demasiados_intentos' });
    try {
      res.json(await svc.run(bearer(req), req.body));
    } catch (e) {
      if (e instanceof AuthError) return void res.status(e.code === 'sesion_invalida' ? 401 : 400).json({ error: e.code });
      if (e instanceof ProfileError) return void res.status(400).json({ error: 'pedido_invalido', campo: e.campo, detalle: e.detalle });
      console.error(new Date().toISOString(), 'juego:', e instanceof Error ? e.message : e);
      res.status(500).json({ error: 'error_interno' });
    }
  });
  return r;
}
