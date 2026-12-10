/**
 * API del MODO RIESGO x2 (ver src/risk/riskMode.ts). El cliente solo pide; el servidor decide con SU hora.
 * (10-12-2026, usuario, cambio 823) POR CUENTA: todas piden la sesión (Authorization: Bearer <token>); la activación queda en la cuenta
 * (usuarios_modo_riesgo), no en el teléfono. Antes iban con el id del teléfono en la ruta.
 *   GET  /api/risk-mode            → estado (fase, ms restantes, hora del servidor)
 *   POST /api/risk-mode/activate   → activa (409 si ya se usó esta semana o hoy no es lunes)
 *   POST /api/risk-mode/stake      { matchId } → multiplicador fijado para esa partida Ranked
 * Ningún cuerpo trae multiplicador, hora ni duración: si los manda, se ignoran. Sin BD: 503. Sesión inválida: 401.
 */
import express, { Router, type Request, type Response } from 'express';
import { RiskStore } from '../risk/riskMode.js';
import { AuthError } from '../auth/authService.js';
import type { Authenticator } from '../profile/profile.js';

export const bearer = (req: Request) => /^Bearer (\S+)$/.exec(req.get('authorization') ?? '')?.[1];

/** (cambio 823) deja en res.locals.account el id de la cuenta de la sesión (401 sin sesión válida, 503 sin BD) */
export function requireAccount(getAuth: () => Authenticator | null) {
  return async (req: Request, res: Response, next: () => void) => {
    const auth = getAuth();
    if (!auth) return void res.status(503).json({ ok: false, error: 'sin_bd' });
    try {
      res.locals.account = (await auth.authenticate(bearer(req))).account.id;
      next();
    } catch (e) {
      if (e instanceof AuthError) return void res.status(401).json({ ok: false, error: 'sesion_invalida' });
      console.error(new Date().toISOString(), 'sesión:', e instanceof Error ? e.message : e);
      res.status(500).json({ ok: false, error: 'error_interno' });
    }
  };
}

export function riskRouter(store: RiskStore, getAuth: () => Authenticator | null) {
  const r = Router();
  r.use(express.json({ limit: '1kb' }));
  r.use(requireAccount(getAuth));
  const id = (res: Response) => String(res.locals.account);
  const safe = (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response) =>
    void fn(req, res).catch((e) => {
      console.error(new Date().toISOString(), 'modo riesgo:', e instanceof Error ? e.message : e);
      res.status(500).json({ ok: false, error: 'error_interno' });
    });
  r.get('/', safe(async (_req, res) => {
    await store.ensure(id(res));
    res.json({ ok: true, ...store.status(id(res)) });
  }));
  r.post('/activate', safe(async (_req, res) => {
    await store.ensure(id(res));
    const out = store.activate(id(res));
    if (out.ok) await store.persist(id(res));
    res.status(out.ok ? 200 : 409).json(out);
  }));
  r.post('/stake', safe(async (req, res) => {
    const matchId = (req.body as { matchId?: unknown } | undefined)?.matchId;
    if (typeof matchId !== 'string' || !/^[A-Za-z0-9_-]{4,64}$/.test(matchId)) return void res.status(400).json({ ok: false, error: 'invalid_match' });
    await store.ensure(id(res));
    res.json({ ok: true, ...store.stake(id(res), matchId) });
  }));
  return r;
}
