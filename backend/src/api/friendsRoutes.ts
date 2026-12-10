/**
 * API de AMIGOS (src/friends/friendsStore.ts). (10-12-2026, usuario, cambio 823) POR CUENTA: todas piden la sesión
 * (Authorization: Bearer <token>); los amigos quedan en la cuenta (BD), no en el teléfono. Antes iban con el id del teléfono en la ruta.
 *   POST /api/friends/sync     { name, level, league, skin, frame? } → pone al día y devuelve { code, friends, requests, gifts, giftSent }
 *   GET  /api/friends          → lo mismo sin actualizar
 *   POST /api/friends/request  { code: "Nombre#111" } o { friend: pid }   (pid = número de cuenta)
 *   GET  /api/friends/suggest  → { list: [{ id, name, tag, level, league, skin, status, lastSeenMin }] } (hasta 10)
 *   POST /api/friends/answer   { from, accept }
 *   POST /api/friends/remove   { friend }
 *   POST /api/friends/gift     { friend }
 *   POST /api/friends/take     { gift } → { gift: { kind, amount, fromName } }
 *   POST /api/friends/duel     { friend, mode? } → { duelId, ttlMs }  (429 duel_wait con waitS; mode '2v2' = invitar de compañero)
 *   GET  /api/friends/duel     → { incoming: [{ id, fromName, msLeft }], out: { id, toName, state, key? } | null, gifts, requests, friends }
 *        (cada 3 s desde los menús del juego: marca que está ahí para recibir retos; los contadores avisan de regalos y solicitudes nuevos)
 *   POST /api/friends/duel/answer { duel, accept } → { key?, name }
 *   POST /api/friends/duel/cancel
 * Error: 400/404/409 con { ok: false, error }; 401 sesion_invalida; 503 sin BD.
 */
import express, { Router, type Request, type Response } from 'express';
import { FriendsStore, type FriendsError } from '../friends/friendsStore.js';
import type { Authenticator } from '../profile/profile.js';
import { requireAccount } from './riskRoutes.js';

const STATUS: Record<FriendsError, number> = { invalid: 400, not_found: 404, self: 409, already_friends: 409, already_sent: 409, full: 409, not_friend: 409, gift_sent: 409, no_request: 409, duel_wait: 429, offline: 409, away: 409, expired: 409 };

/**
 * (cambio 834) `onGift`: al abrir un regalo, el SERVIDOR lo suma al perfil de la cuenta (GameService.grant) y responde con el perfil;
 * sin él (sin BD de perfiles), la app lo suma como antes.
 */
export type GiftGranter = (account: string, gift: { kind: string; amount: number }) => Promise<unknown>;

export function friendsRouter(store: FriendsStore, getAuth: () => Authenticator | null, onGift: () => GiftGranter | null = () => null) {
  const r = Router();
  r.use(express.json({ limit: '1kb' }));
  r.use(requireAccount(getAuth));
  const body = (req: Request) => (req.body ?? {}) as Record<string, unknown>;
  const send = (res: Response, out: { ok: true } | { ok: false; error: FriendsError }) => res.status(out.ok ? 200 : STATUS[out.error]).json(out);
  /** la cuenta de la sesión ya leída (y, si hace falta, el otro jugador); luego la acción */
  const act = (fn: (dev: string, req: Request, res: Response) => unknown, other?: (req: Request) => unknown) => (req: Request, res: Response) =>
    void (async () => {
      const dev = String(res.locals.account);
      if (!(await store.ensure(dev))) return void res.status(404).json({ ok: false, error: 'not_found' });
      const o = other?.(req);
      if (o !== undefined) await store.ensurePid(o);
      fn(dev, req, res);
    })().catch((e) => {
      console.error(new Date().toISOString(), 'amigos:', e instanceof Error ? e.message : e);
      res.status(500).json({ ok: false, error: 'error_interno' });
    });
  r.post('/sync', act((dev, req, res) => {
    const b = body(req);
    res.json({ ok: true, snap: store.sync(dev, { name: String(b.name ?? ''), level: Number(b.level), league: String(b.league ?? ''), skin: String(b.skin ?? ''), frame: typeof b.frame === 'string' ? b.frame : undefined }) });
  }));
  r.get('/', act((dev, _req, res) => {
    res.json({ ok: true, snap: store.view(dev) });
  }));
  // por código (AÑADIR AMIGO) o por id público (AGREGAR en SUGERENCIAS)
  r.post('/request', (req, res, next) => {
    // el código NOMBRE#numero se busca en la BD antes
    void store.resolveCode(body(req).code).then(() => next(), () => next());
  }, act((dev, req, res) => send(res, typeof body(req).friend === 'string' ? store.requestById(dev, body(req).friend) : store.request(dev, body(req).code)), (req) => body(req).friend));
  r.get('/suggest', (_req, _res, next) => void store.loadRecent().then(() => next(), () => next()), act((dev, _req, res) => {
    const list = store.suggest(dev);
    if (!list) return void res.status(404).json({ ok: false, error: 'not_found' });
    res.json({ ok: true, list });
  }));
  r.post('/answer', act((dev, req, res) => send(res, store.answer(dev, body(req).from, body(req).accept === true)), (req) => body(req).from));
  r.post('/remove', act((dev, req, res) => send(res, store.remove(dev, body(req).friend)), (req) => body(req).friend));
  r.post('/gift', act((dev, req, res) => send(res, store.gift(dev, body(req).friend)), (req) => body(req).friend));
  r.post('/take', act((dev, req, res) => {
    const out = store.take(dev, body(req).gift);
    const grant = onGift();
    if (!out.ok || !grant) return void send(res, out);
    void grant(dev, out.gift).then(
      (perfil) => res.json({ ...out, perfil }),
      (e) => {
        console.error(new Date().toISOString(), 'regalo de amigo sin sumar:', e instanceof Error ? e.message : e);
        res.json(out);
      },
    );
  }));
  // (27-11-2026) DUELO: retar, consultar (cada pocos segundos), responder y retirar
  r.post('/duel', act((dev, req, res) => send(res, store.duel(dev, body(req).friend, body(req).mode)), (req) => body(req).friend)); // (03-12-2026) mode '2v2' = invitar compañero
  r.get('/duel', act((dev, _req, res) => {
    const out = store.duelPoll(dev);
    if (!out) return void res.status(404).json({ ok: false, error: 'not_found' });
    res.json({ ok: true, ...out });
  }));
  r.post('/duel/answer', act((dev, req, res) => send(res, store.duelAnswer(dev, body(req).duel, body(req).accept === true))));
  r.post('/duel/cancel', act((dev, _req, res) => send(res, store.duelCancel(dev))));
  return r;
}
