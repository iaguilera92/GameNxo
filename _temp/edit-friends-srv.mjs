import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/backend/src/friends/friendsStore.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const edits = [
  [
    'export const DUEL = { ttlMs: 30_000, baseWaitMs: 30_000, maxWaitMs: 30 * 60_000, forgetMs: 60 * 60_000 } as const;\n',
    '/**\n * `liveMs` (30-11-2026): solo se puede retar a quien está AHORA en los menús del juego (su consulta rápida llegó hace menos de esto; el\n * juego la hace cada 3 s). Antes bastaba "en línea" (3 min): se retaba a alguien con la app cerrada y el reto esperaba 30 s para nada.\n */\nexport const DUEL = { ttlMs: 30_000, baseWaitMs: 30_000, maxWaitMs: 30 * 60_000, forgetMs: 60 * 60_000, liveMs: 12_000 } as const;\n',
  ],
  [
    '  /** (27-11-2026, usuario) jugadores con los que jugaste en línea: rival (1v1) o compañero (2v2); el más reciente primero, hasta 20 */\n  met?:',
    '  /** (30-11-2026) última consulta rápida (duelPoll): está en los menús del juego ahora mismo */\n  liveAt?: number;\n  /** (27-11-2026, usuario) jugadores con los que jugaste en línea: rival (1v1) o compañero (2v2); el más reciente primero, hasta 20 */\n  met?:',
  ],
  [
    "export type FriendsError = 'invalid' | 'not_found' | 'self' | 'already_friends' | 'already_sent' | 'full' | 'not_friend' | 'gift_sent' | 'no_request' | 'duel_wait' | 'offline' | 'expired';",
    "export type FriendsError = 'invalid' | 'not_found' | 'self' | 'already_friends' | 'already_sent' | 'full' | 'not_friend' | 'gift_sent' | 'no_request' | 'duel_wait' | 'offline' | 'away' | 'expired';",
  ],
  [
    "    if (now - q.lastSeen >= FRIENDS.onlineMs) return this.fail('offline');\n",
    "    if (now - q.lastSeen >= FRIENDS.onlineMs) return this.fail('offline');\n    // (30-11-2026) en línea pero no en los menús ahora (app en segundo plano, en un partido): no puede responder\n    if (now - (q.liveAt ?? 0) >= DUEL.liveMs) return this.fail('away');\n",
  ],
  [
    '    const now = this.clock();\n    p.lastSeen = now;\n    if (p.duels) p.duels = p.duels.filter(',
    '    const now = this.clock();\n    p.lastSeen = now;\n    p.liveAt = now;\n    if (p.duels) p.duels = p.duels.filter(',
  ],
  [
    '    return { incoming, out };\n  }\n',
    '    // (30-11-2026) cuántos regalos, solicitudes y amigos tiene: si cambió, el juego pide la lista al momento (regalo al instante)\n    return { incoming, out, gifts: p.gifts.length, requests: p.requests.length, friends: p.friends.length };\n  }\n',
  ],
];
for (const [a, b] of edits) {
  const n = src.split(a).length - 1;
  if (n !== 1) throw new Error(`match ${n}: ${a.slice(0, 80)}`);
  src = src.replace(a, b);
}
if (crlf) src = src.replace(/\n/g, '\r\n');
fs.writeFileSync(F, src);
// rutas: el nuevo error y la respuesta
const R = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/backend/src/api/friendsRoutes.ts';
let r = fs.readFileSync(R, 'utf8');
const a = "duel_wait: 429, offline: 409, expired: 409 };";
if (r.split(a).length !== 2) throw new Error('routes');
r = r.replace(a, "duel_wait: 429, offline: 409, away: 409, expired: 409 };");
r = r.replace(" *   GET  /api/friends/:deviceId/duel     → { incoming: [{ id, fromName, msLeft }], out: { id, toName, state, key? } | null }", " *   GET  /api/friends/:deviceId/duel     → { incoming: [{ id, fromName, msLeft }], out: { id, toName, state, key? } | null, gifts, requests, friends }\n *        (cada 3 s desde los menús del juego: marca que está ahí para recibir retos; los contadores avisan de regalos y solicitudes nuevos)");
fs.writeFileSync(R, r);
console.log('ok');
