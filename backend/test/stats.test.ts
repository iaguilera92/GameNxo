// (cambio 824) ESTADÍSTICAS de partidos online (src/stats/matchStats.ts). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statEntries, recordStats } from '../src/stats/matchStats.js';
import { SupabaseDb } from '../src/db/supabase.js';
import type { Room } from '../src/socket/rooms/RoomManager.js';

const seat = (id: string, accountId?: string, gone = false) => ({ id, profile: { name: id, level: 1, skin: 'nxo' }, ready: true, token: id, ...(accountId ? { accountId } : {}), ...(gone ? { gone } : {}) }) as Room['players'][number];
const room = (over: Partial<Room>): Room => ({ id: 'r', mode: '1v1', status: 'FINISHED', players: [seat('h', 'A'), seat('g', 'B')], createdAt: 0, score: { points: [0, 0], games: [0, 0] } as Room['score'], result: { winner: 'host', reason: 'score', games: { host: 2, guest: 1 } }, pointSeq: {}, ...over });

test('1v1 sin clave ni amistoso = LIGA; ganador, perdedor y games de cada uno', () => {
  const e = statEntries(room({}));
  assert.deepEqual(e.map(({ accountId, modo, won, abandoned, gamesWon, gamesLost }) => ({ accountId, modo, won, abandoned, gamesWon, gamesLost })), [
    { accountId: 'A', modo: 'ranked', won: true, abandoned: false, gamesWon: 2, gamesLost: 1 },
    { accountId: 'B', modo: 'ranked', won: false, abandoned: false, gamesWon: 1, gamesLost: 2 },
  ]);
  // (cambio 839) lo que hace falta para pagar el partido
  assert.equal(e[0].matchId, 'r');
  assert.equal(e[0].rivalLeft, false);
  assert.equal(e[1].surrendered, false);
});

test('duelo o amistoso = 1v1_online; el que se va cuenta abandono', () => {
  const e = statEntries(room({ key: 'abcd1234', result: { winner: 'guest', reason: 'abandon', games: { host: 0, guest: 1 } } }));
  assert.equal(e[0].modo, '1v1_online');
  assert.equal(e[0].abandoned, true);
  assert.equal(e[1].abandoned, false);
  assert.equal(e[0].surrendered, true, '(cambio 839) el que se fue se rindió');
  assert.equal(e[1].rivalLeft, true, 'y el otro gana porque el rival se fue');
  assert.equal(statEntries(room({ friendly: true }))[0].modo, '1v1_online');
});

test('2v2: los dos humanos son el mismo equipo; el que se fue no gana y cuenta abandono; sin cuenta no se anota', () => {
  const e = statEntries(room({ mode: '2v2', players: [seat('h', 'A'), seat('g', 'B', true)], result: { winner: 'host', reason: 'score', games: { host: 2, guest: 0 } } }));
  assert.deepEqual(e.map((x) => [x.accountId, x.modo, x.won, x.abandoned, x.gamesWon]), [['A', '2v2_online', true, false, 2], ['B', '2v2_online', false, true, 2]]);
  assert.equal(statEntries(room({ players: [seat('h'), seat('g', 'B')] })).length, 1);
  assert.equal(statEntries(room({ result: null })).length, 0);
});

test('se suma a la fila de la cuenta (solo esa cuenta y ese modo)', async () => {
  const calls: { method: string; url: string; body?: string }[] = [];
  const fakeFetch = async (url: string, init: { method: string; body?: string }) => {
    calls.push({ method: init.method, url, body: init.body });
    const rows = init.method === 'GET' ? [{ jugadas: 4, ganadas: 3, perdidas: 1, abandonos: 0, games_ganados: 8, games_perdidos: 3 }] : [{}];
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => rows, text: async () => '' };
  };
  const db = new SupabaseDb('https://x.supabase.co', 'sb_secret_prueba', fakeFetch);
  await recordStats(db, [{ accountId: 'A', modo: 'ranked', won: false, abandoned: true, gamesWon: 1, gamesLost: 2 }], Date.UTC(2026, 11, 10));
  assert.match(decodeURIComponent(calls[0].url), /usuario_id=eq\.A&modo=eq\.ranked/);
  const row = JSON.parse(calls[1].body!);
  assert.deepEqual([row.jugadas, row.ganadas, row.perdidas, row.abandonos, row.games_ganados, row.games_perdidos], [5, 3, 2, 1, 9, 5]);
  assert.equal(row.ultima_partida, '2026-12-10T00:00:00.000Z');
});
