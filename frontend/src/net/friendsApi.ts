/**
 * (27-11-2026, usuario) AMIGOS contra el servidor (backend/src/api/friendsRoutes.ts). (10-12-2026, usuario, cambio 823) por CUENTA: cada
 * llamada lleva la sesión (Authorization) y los amigos quedan en la cuenta (BD); el código es NOMBRE#<número de cuenta>.
 * Mismo contrato `FriendsRepository` que usa la pantalla (domain/friends.ts). Sin conexión: la última lista conocida, marcada `offline`.
 */
import { serverUrl } from './config';
import { authHeader, currentSession, startSession } from './session';
import { type DuelPoll, type FriendGift, type FriendSuggestion, type FriendsReply, type FriendsRepository, type FriendsSnapshot, rollFriendGift } from '../domain/friends';
import { serverMode } from './gameOps';
import { applyServerPerfil } from './profileSync';
import type { Perfil } from '../domain/profileWire';

export interface FriendsProfile {
  name: string;
  level: number;
  league: string;
  skin: string;
  /** (03-12-2026) marco del perfil puesto: 'gold' o '2v2:gold' (sin él = sin marco) */
  frame?: string;
}

type ServerSnap = Omit<FriendsSnapshot, 'available' | 'offline'>;

const CODE_KEY = 'gamenxo.friendCode';
/** (27-11-2026, usuario) tu número de jugador ("#111"), guardado para mostrarlo al instante en la card del perfil; null si aún no lo hay */
export function myFriendTag(): string | null {
  try {
    const c = localStorage.getItem(codeKey());
    const i = c ? c.lastIndexOf('#') : -1;
    return c && i >= 0 ? c.slice(i) : null;
  } catch {
    return null;
  }
}

/** el código guardado va por cuenta */
const codeKey = () => `${CODE_KEY}.${currentSession().account?.id ?? 'sin-cuenta'}`;

export function serverFriends(base: string, profile: () => FriendsProfile): FriendsRepository {
  let snap: FriendsSnapshot = { available: false, friends: [], requests: [], gifts: [], giftSent: {} };
  /** regalos del botón TEST (solo en este teléfono) */
  let testGifts: FriendGift[] = [];
  let testN = 0;
  const withTest = (s: FriendsSnapshot): FriendsSnapshot => (testGifts.length ? { ...s, gifts: [...s.gifts, ...testGifts] } : s);
  const url = (path: string) => `${base}/api/friends${path}`;

  /**
   * (02-12-2026, usuario: la consola se llenaba de "GET …/duel net::ERR_CERT_AUTHORITY_INVALID" cada 3 s en el menú) si el servidor NO se
   * puede alcanzar (sin red, certificado inválido, caído) se espera antes de volver a intentar: 15 s, luego 30, 60… hasta 2 min. Con la
   * primera respuesta buena vuelve a lo normal. Las consultas automáticas (GET) respetan la espera; las acciones del jugador (POST) siempre
   * se intentan.
   */
  let downUntil = 0;
  let downMs = 0;
  /**
   * (09-12-2026, usuario: la consola se llenaba de "GET …/friends/duel 401" en el menú) sin sesión válida las consultas automáticas (GET) no se hacen:
   * sin token, ninguna; con un 401, se espera 30 s, luego 60… hasta 5 min (y se pide renovar la sesión una sola vez por espera). Las acciones (POST) siguen.
   */
  let authUntil = 0;
  let authMs = 0;
  async function call(path: string, body?: unknown): Promise<{ status: number; data: Record<string, unknown> } | null> {
    if (body === undefined && (Date.now() < downUntil || Date.now() < authUntil || !currentSession().token)) return null;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 6000);
    try {
      const res = await fetch(url(path), body === undefined ? { headers: authHeader(), signal: ctl.signal } : { method: 'POST', headers: { 'Content-Type': 'application/json', ...authHeader() }, body: JSON.stringify(body), signal: ctl.signal });
      if (res.status === 401) {
        // sesión vencida o sin cuenta: se renueva UNA vez y las consultas automáticas esperan (antes se repetían cada pocos segundos)
        authMs = Math.min(300_000, authMs ? authMs * 2 : 30_000);
        authUntil = Date.now() + authMs;
        void startSession();
      } else {
        authMs = 0;
        authUntil = 0;
      }
      const data = (await res.json()) as Record<string, unknown>;
      downMs = 0;
      downUntil = 0;
      return { status: res.status, data };
    } catch {
      downMs = Math.min(120_000, downMs ? downMs * 2 : 15_000);
      downUntil = Date.now() + downMs;
      return null;
    } finally {
      clearTimeout(t);
    }
  }
  const take = (raw: unknown): FriendsSnapshot => {
    const s = raw as ServerSnap;
    if (s.code)
      try {
        localStorage.setItem(codeKey(), s.code);
      } catch {
        /* sin almacenamiento */
      }
    snap = { available: true, code: s.code, friends: s.friends ?? [], requests: s.requests ?? [], gifts: s.gifts ?? [], giftSent: s.giftSent ?? {} };
    return withTest(snap);
  };
  const lost = (): FriendsSnapshot => (snap = { ...snap, offline: true, available: snap.available && !!snap.code });
  /** acción: el servidor devuelve la lista nueva o un error */
  async function act(path: string, body: unknown): Promise<FriendsReply> {
    const r = await call(path, body);
    if (!r) return { ok: false, error: 'net', snap: withTest(lost()) };
    if (r.data.ok !== true) {
      // la lista puede haber cambiado (p. ej. ya no es tu amigo): se pide de nuevo sin esperar
      if (r.data.error !== 'invalid') void repo.refresh();
      return { ok: false, error: String(r.data.error ?? 'error'), snap: withTest(snap) };
    }
    return { ok: true, snap: take(r.data.snap), name: typeof r.data.name === 'string' ? r.data.name : undefined };
  }

  const repo: FriendsRepository = {
    load: () => withTest(snap),
    refresh: async () => {
      // (09-12-2026, usuario) /sync es automático (menú, pantalla de amigos): sin sesión válida o esperando tras un 401 no se pide (antes salía 401 una y otra vez)
      if (!currentSession().token || Date.now() < authUntil || Date.now() < downUntil) return withTest(lost());
      const r = await call('/sync', profile());
      if (!r || r.data.ok !== true) return withTest(lost());
      return take(r.data.snap);
    },
    add: (code) => act('/request', { code }),
    addById: (id) => act('/request', { friend: id }),
    suggestions: async () => {
      const r = await call('/suggest');
      if (!r || r.data.ok !== true) return null;
      return (r.data.list as FriendSuggestion[]) ?? [];
    },
    answer: (id, accept) => act('/answer', { from: id, accept }),
    remove: (id) => act('/remove', { friend: id }),
    sendGift: (id) => act('/gift', { friend: id }),
    takeGift: async (id) => {
      const local = testGifts.find((g) => g.id === id);
      if (local) {
        testGifts = testGifts.filter((g) => g !== local);
        return local;
      }
      const r = await call('/take', { gift: id });
      if (!r || r.data.ok !== true) return null;
      take(r.data.snap);
      // (cambio 834) con el servidor a cargo de los premios, él ya lo sumó: se usa su perfil
      if (r.data.perfil && serverMode()) {
        applyServerPerfil(r.data.perfil as Perfil);
        return { ...(r.data.gift as FriendGift), applied: true };
      }
      return r.data.gift as FriendGift;
    },
    devReceiveGift: () => {
      testGifts = [...testGifts, { id: `test-${++testN}`, fromName: 'Amigo_Test', ...rollFriendGift() }];
      return withTest(snap);
    },
    duel: async (id, mode) => {
      const r = await call('/duel', { friend: id, ...(mode ? { mode } : {}) });
      if (!r) return { ok: false, error: 'net' };
      const d = r.data;
      if (d.ok === true) return { ok: true, duelId: String(d.duelId), ttlMs: Number(d.ttlMs) || 30_000 };
      return { ok: false, error: String(d.error ?? 'error'), ...(typeof d.waitS === 'number' ? { waitS: d.waitS } : {}) };
    },
    duelPoll: async () => {
      const r = await call('/duel');
      if (!r || r.data.ok !== true) return null;
      const n = (k: string) => (typeof r.data[k] === 'number' ? { [k]: r.data[k] as number } : {});
      return { incoming: (r.data.incoming as DuelPoll['incoming']) ?? [], out: (r.data.out as DuelPoll['out']) ?? null, ...n('gifts'), ...n('requests'), ...n('friends') };
    },
    duelAnswer: async (id, accept) => {
      const r = await call('/duel/answer', { duel: id, accept });
      if (!r) return { ok: false, error: 'net' };
      if (r.data.ok !== true) return { ok: false, error: String(r.data.error ?? 'error') };
      return { ok: true, name: String(r.data.name ?? ''), ...(typeof r.data.key === 'string' ? { key: r.data.key } : {}), ...(r.data.mode === '2v2' ? { mode: '2v2' as const } : {}) };
    },
    duelCancel: async () => {
      await call('/duel/cancel', {});
    },
  };
  return repo;
}

let cached: { base: string; repo: FriendsRepository } | null = null;
/** Repositorio del servidor configurado (uno por dirección); null sin servidor. */
export function serverFriendsRepo(profile: () => FriendsProfile): FriendsRepository | null {
  const base = serverUrl();
  if (!base) return null;
  if (cached?.base !== base) cached = { base, repo: serverFriends(base, profile) };
  return cached.repo;
}
