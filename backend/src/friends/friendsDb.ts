/**
 * (10-12-2026, usuario, cambio 823) AMIGOS en la BD (Supabase): amigos, amigos_solicitudes, amigos_regalos y usuarios_rivales_recientes,
 * POR CUENTA (antes en data/friends.json, atados al teléfono del invitado). FriendsStore (friendsStore.ts) sigue siendo la lógica y la
 * copia en memoria del proceso; este adaptador lee una cuenta la primera vez que hace falta y guarda cada cambio.
 *
 * El id PÚBLICO de un jugador (el que ven sus amigos) es su NÚMERO de cuenta (usuarios.numero, desde 111); el uuid de la cuenta nunca
 * sale del servidor. Código para agregarlo: NOMBRE#numero.
 */
import { randomUUID } from 'node:crypto';
import { eq, inList, type SupabaseDb } from '../db/supabase.js';

/** lo que se ve de un jugador en la lista de otro */
export interface DbCard {
  uid: string;
  numero: number;
  name: string;
  level: number;
  league: string;
  skin: string;
  frame?: string;
  lastSeen: number;
}
export interface DbGift {
  id: string;
  from: string; // uid
  kind: 'coins' | 'coins2v2' | 'xp' | 'cash';
  amount: number;
  at: number;
}
/** un jugador entero (para él mismo): uids de amigos, solicitudes recibidas, regalos sin abrir, envíos de las últimas 24 h, rivales */
export interface DbPlayer extends DbCard {
  friends: string[];
  requests: string[];
  gifts: DbGift[];
  giftSent: Record<string, number>;
  met: { uid: string; kind: 'rival' | 'mate'; at: number }[];
}
export interface FriendsDb {
  player(uid: string): Promise<DbPlayer | null>;
  cards(uids: readonly string[]): Promise<DbCard[]>;
  byNumero(numero: number): Promise<DbCard | null>;
  /** cuentas con el menú abierto hace poco (para SUGERENCIAS) */
  recent(sinceMs: number, limit: number): Promise<DbCard[]>;
  addRequest(from: string, to: string): Promise<void>;
  /** quita las solicitudes entre los dos (en los dos sentidos) */
  removeRequests(a: string, b: string): Promise<void>;
  addFriends(a: string, b: string): Promise<void>;
  removeFriends(a: string, b: string): Promise<void>;
  addGift(g: DbGift & { to: string }): Promise<void>;
  takeGift(id: string, to: string, at: number): Promise<void>;
  met(a: string, b: string, kind: 'rival' | 'mate', at: number, max: number): Promise<void>;
  seen(uid: string, at: number): Promise<void>;
}

/** id de un regalo en la BD (uuid) */
export const newGiftId = () => randomUUID();

const DAY = 86_400_000;
const ms = (iso: unknown) => {
  const t = typeof iso === 'string' ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : 0;
};
type Row = Record<string, unknown>;

export function supabaseFriendsDb(db: SupabaseDb): FriendsDb {
  const iso = (t: number) => new Date(t).toISOString();

  async function cards(uids: readonly string[]): Promise<DbCard[]> {
    const ids = [...new Set(uids)];
    if (!ids.length) return [];
    const [us, ranked, equipo] = await Promise.all([
      db.select<Row>('usuarios', `select=id,numero,nombre,nivel,ultimo_acceso&${inList('id', ids)}`),
      db.select<Row>('usuarios_ranked', `select=usuario_id,liga_id&${inList('usuario_id', ids)}`),
      db.select<Row>('usuarios_equipamiento', `select=usuario_id,personaje_id,marco_id,marco_2v2_id&${inList('usuario_id', ids)}`),
    ]);
    const liga = new Map(ranked.map((r) => [String(r.usuario_id), String(r.liga_id ?? 'bronze')]));
    const eqp = new Map(equipo.map((r) => [String(r.usuario_id), r]));
    return us.map((u): DbCard => {
      const id = String(u.id);
      const e = eqp.get(id);
      const frame = typeof e?.marco_2v2_id === 'string' ? `2v2:${e.marco_2v2_id}` : typeof e?.marco_id === 'string' ? e.marco_id : undefined;
      return {
        uid: id,
        numero: Number(u.numero),
        name: String(u.nombre ?? '') || 'Jugador',
        level: Number(u.nivel) || 1,
        league: liga.get(id) ?? 'bronze',
        skin: typeof e?.personaje_id === 'string' ? e.personaje_id : 'nxo',
        ...(frame ? { frame } : {}),
        lastSeen: ms(u.ultimo_acceso),
      };
    });
  }

  async function trimMet(uid: string, max: number) {
    const rows = await db.select<Row>('usuarios_rivales_recientes', `select=rival_id&${eq('usuario_id', uid)}&order=jugado_en.desc&offset=${max}`);
    if (rows.length) await db.remove('usuarios_rivales_recientes', `${eq('usuario_id', uid)}&${inList('rival_id', rows.map((r) => String(r.rival_id)))}`);
  }

  return {
    cards,
    async player(uid) {
      const id = eq('usuario_id', uid);
      const [[card], friends, requests, gifts, sent, met] = await Promise.all([
        cards([uid]),
        db.select<Row>('amigos', `select=amigo_id&${id}`),
        db.select<Row>('amigos_solicitudes', `select=de_id&${eq('para_id', uid)}`),
        db.select<Row>('amigos_regalos', `select=id,de_id,tipo,cantidad,enviado_en&${eq('para_id', uid)}&cobrado_en=is.null&order=enviado_en`),
        db.select<Row>('amigos_regalos', `select=para_id,enviado_en&${eq('de_id', uid)}&enviado_en=gt.${encodeURIComponent(iso(Date.now() - DAY))}`),
        db.select<Row>('usuarios_rivales_recientes', `select=rival_id,relacion,jugado_en&${id}&order=jugado_en.desc`),
      ]);
      if (!card) return null;
      const giftSent: Record<string, number> = {};
      for (const r of sent) giftSent[String(r.para_id)] = Math.max(giftSent[String(r.para_id)] ?? 0, ms(r.enviado_en));
      return {
        ...card,
        friends: friends.map((r) => String(r.amigo_id)),
        requests: requests.map((r) => String(r.de_id)),
        gifts: gifts.map((r) => ({ id: String(r.id), from: String(r.de_id), kind: r.tipo as DbGift['kind'], amount: Number(r.cantidad), at: ms(r.enviado_en) })),
        giftSent,
        met: met.map((r) => ({ uid: String(r.rival_id), kind: r.relacion === 'companero' ? 'mate' : 'rival', at: ms(r.jugado_en) })),
      };
    },
    async byNumero(numero) {
      if (!Number.isInteger(numero) || numero < 1) return null;
      const [u] = await db.select<Row>('usuarios', `select=id&${eq('numero', numero)}`);
      return u ? (await cards([String(u.id)]))[0] ?? null : null;
    },
    async recent(sinceMs, limit) {
      const us = await db.select<Row>('usuarios', `select=id&onboarding_listo=is.true&ultimo_acceso=gt.${encodeURIComponent(iso(sinceMs))}&order=ultimo_acceso.desc&limit=${Math.max(1, Math.floor(limit))}`);
      return cards(us.map((u) => String(u.id)));
    },
    async addRequest(from, to) {
      await db.upsert('amigos_solicitudes', { de_id: from, para_id: to, enviada_en: iso(Date.now()) }, 'de_id,para_id', 'de_id');
    },
    async removeRequests(a, b) {
      await db.remove('amigos_solicitudes', `${eq('de_id', a)}&${eq('para_id', b)}`);
      await db.remove('amigos_solicitudes', `${eq('de_id', b)}&${eq('para_id', a)}`);
    },
    async addFriends(a, b) {
      await db.upsert('amigos', [{ usuario_id: a, amigo_id: b }, { usuario_id: b, amigo_id: a }], 'usuario_id,amigo_id', 'usuario_id');
    },
    async removeFriends(a, b) {
      await db.remove('amigos', `${eq('usuario_id', a)}&${eq('amigo_id', b)}`);
      await db.remove('amigos', `${eq('usuario_id', b)}&${eq('amigo_id', a)}`);
    },
    async addGift(g) {
      await db.insert('amigos_regalos', { id: g.id, de_id: g.from, para_id: g.to, tipo: g.kind, cantidad: g.amount, enviado_en: iso(g.at) }, 'id');
    },
    async takeGift(id, to, at) {
      await db.update('amigos_regalos', `${eq('id', id)}&${eq('para_id', to)}`, { cobrado_en: iso(at) }, 'id');
      // los abiertos hace más de 2 días ya no sirven (el envío de las últimas 24 h es lo único que se mira)
      await db.remove('amigos_regalos', `${eq('para_id', to)}&cobrado_en=lt.${encodeURIComponent(iso(at - 2 * DAY))}`);
    },
    async met(a, b, kind, at, max) {
      const relacion = kind === 'mate' ? 'companero' : 'rival';
      await db.upsert('usuarios_rivales_recientes', [
        { usuario_id: a, rival_id: b, relacion, jugado_en: iso(at) },
        { usuario_id: b, rival_id: a, relacion, jugado_en: iso(at) },
      ], 'usuario_id,rival_id', 'usuario_id');
      await trimMet(a, max);
      await trimMet(b, max);
    },
    async seen(uid, at) {
      await db.update('usuarios', eq('id', uid), { ultimo_acceso: iso(at) }, 'id');
    },
  };
}
