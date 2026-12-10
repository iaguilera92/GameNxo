// Pruebas de AMIGOS entre invitados (src/friends/friendsStore.ts y src/api/friendsRoutes.ts). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { FriendsStore, parseCode } from '../src/friends/friendsStore.js';
import { friendsRouter } from '../src/api/friendsRoutes.js';
import { AuthError } from '../src/auth/authService.js';
import type { DbCard, DbGift, FriendsDb } from '../src/friends/friendsDb.js';

/** (cambio 823) BD de amigos en memoria (las mismas operaciones que friendsDb.ts) */
function memDb() {
  const users = new Map<string, DbCard>();
  const amigos = new Set<string>();
  const sol = new Set<string>();
  const regalos: (DbGift & { to: string; taken?: number })[] = [];
  const met: { a: string; b: string; kind: 'rival' | 'mate'; at: number }[] = [];
  const db: FriendsDb & { addAccount(uid: string, numero: number, name: string): void; amigos: Set<string>; sol: Set<string>; regalos: typeof regalos; met: typeof met } = {
    amigos, sol, regalos, met,
    addAccount(uid, numero, name) { users.set(uid, { uid, numero, name, level: 1, league: 'bronze', skin: 'nxo', lastSeen: Date.now() }); },
    async cards(uids) { return uids.flatMap((u) => (users.has(u) ? [users.get(u)!] : [])); },
    async player(uid) {
      const c = users.get(uid);
      if (!c) return null;
      return {
        ...c,
        friends: [...amigos].filter((k) => k.startsWith(`${uid}>`)).map((k) => k.split('>')[1]),
        requests: [...sol].filter((k) => k.endsWith(`>${uid}`)).map((k) => k.split('>')[0]),
        gifts: regalos.filter((g) => g.to === uid && !g.taken).map(({ id, from, kind, amount, at }) => ({ id, from, kind, amount, at })),
        giftSent: Object.fromEntries(regalos.filter((g) => g.from === uid).map((g) => [g.to, g.at])),
        met: met.filter((m) => m.a === uid).map((m) => ({ uid: m.b, kind: m.kind, at: m.at })),
      };
    },
    async byNumero(n) { return [...users.values()].find((u) => u.numero === n) ?? null; },
    async recent() { return [...users.values()]; },
    async addRequest(a, b) { sol.add(`${a}>${b}`); },
    async removeRequests(a, b) { sol.delete(`${a}>${b}`); sol.delete(`${b}>${a}`); },
    async addFriends(a, b) { amigos.add(`${a}>${b}`); amigos.add(`${b}>${a}`); },
    async removeFriends(a, b) { amigos.delete(`${a}>${b}`); amigos.delete(`${b}>${a}`); },
    async addGift(g) { regalos.push({ ...g }); },
    async takeGift(id, to, at) { const g = regalos.find((x) => x.id === id && x.to === to); if (g) g.taken = at; },
    async met(a, b, kind, at) { met.push({ a, b, kind, at }, { a: b, b: a, kind, at }); },
    async seen() {},
  };
  return db;
}

const A = 'device-aaaa-0001';
const B = 'device-bbbb-0002';
const prof = (name: string) => ({ name, level: 5, league: 'gold', skin: 'mai' });
const mk = (t = { now: Date.UTC(2026, 10, 27, 15) }, file: string | null = null) => new FriendsStore(file, () => t.now);

test('código NOMBRE#111 y búsqueda sin mayúsculas', () => {
  assert.deepEqual(parseCode(' Nacho #112 '), { name: 'Nacho', tag: '112' });
  assert.equal(parseCode('Nacho#12'), null);
  assert.equal(parseCode('Nacho0421'), null);
  assert.equal(parseCode('ab#0001'), null);
  const s = mk();
  const a = s.sync(A, prof('Nacho'));
  assert.equal(a.code, 'Nacho#111'); // el primero es el 111
  s.sync(B, prof('Cata'));
  const r = s.request(B, a.code.toUpperCase());
  assert.equal(r.ok, true);
  assert.equal(s.view(A)!.requests.length, 1);
});

test('número por nombre desde 111; al cambiar de nombre, el siguiente libre del nombre nuevo', () => {
  const s = mk();
  assert.equal(s.sync(A, prof('Nxo')).code, 'Nxo#111');
  assert.equal(s.sync(B, prof('nxo')).code, 'nxo#112'); // mismo nombre: siguiente
  assert.equal(s.sync('device-cccc-0003', prof('Mai')).code, 'Mai#111'); // otro nombre: parte en 111
  assert.equal(s.sync('device-dddd-0004', prof('Mai')).code, 'Mai#112');
  assert.equal(s.sync(A, prof('NXO')).code, 'NXO#111'); // solo mayúsculas: conserva su número
  assert.equal(s.sync(A, prof('Mai')).code, 'Mai#113'); // cambia de nombre
});

test('una bandera de país cuenta como un carácter en el nombre y en el código de amigo', () => {
  const s = mk();
  const name = 'Jugador1234🇨🇱';
  const a = s.sync(A, prof(name));
  assert.equal(a.code, `${name}#111`);
  s.sync(B, prof('Cata'));
  assert.deepEqual(parseCode(` ${name} # 111 `), { name, tag: '111' });
  assert.equal(s.request(B, a.code.toUpperCase()).ok, true);
  assert.deepEqual(parseCode('N🇵🇪x#111'), { name: 'N🇵🇪x', tag: '111' });
  for (const invalid of ['A🇨🇱', 'Jugador12345🇨🇱', 'Nxo🇨🇱🇵🇪', 'Nxo🎾', 'Nxo🏴‍☠️', 'Nxo🇨', 'Nxo🇿🇿', 'Nxo🇺🇳']) {
    assert.equal(parseCode(`${invalid}#112`), null, invalid);
  }
});

test('solicitud, aceptar, regalo una vez al día, abrir, quitar', () => {
  const t = { now: Date.UTC(2026, 10, 27, 15) };
  const s = mk(t);
  const a = s.sync(A, prof('Nacho'));
  s.sync(B, prof('Cata'));
  assert.deepEqual(s.request(A, a.code), { ok: false, error: 'self' });
  assert.deepEqual(s.request(B, 'Nadie#0000'), { ok: false, error: 'not_found' });
  s.request(B, a.code);
  assert.deepEqual(s.request(B, a.code), { ok: false, error: 'already_sent' });
  const bPid = s.view(A)!.requests[0].id;
  const acc = s.answer(A, bPid, true);
  assert.equal(acc.ok, true);
  assert.equal(s.view(A)!.friends.length, 1);
  assert.equal(s.view(B)!.friends.length, 1);
  assert.equal(s.view(B)!.friends[0].status, 'online');
  const aPid = s.view(B)!.friends[0].id;
  assert.equal(s.gift(B, aPid).ok, true);
  assert.deepEqual(s.gift(B, aPid), { ok: false, error: 'gift_sent' });
  t.now += 24 * 3600_000; // día siguiente: se puede otra vez
  assert.equal(s.gift(B, aPid).ok, true);
  const gifts = s.view(A)!.gifts;
  assert.equal(gifts.length, 2);
  assert.equal(gifts[0].fromName, 'Cata');
  const tk = s.take(A, gifts[0].id);
  assert.ok(tk.ok && tk.gift.amount > 0);
  assert.deepEqual(s.take(A, gifts[0].id), { ok: false, error: 'not_found' });
  s.remove(A, bPid);
  assert.equal(s.view(B)!.friends.length, 0);
  assert.deepEqual(s.gift(B, aPid), { ok: false, error: 'not_friend' });
});

test('si los dos se envían solicitud, quedan amigos', () => {
  const s = mk();
  const a = s.sync(A, prof('Nacho'));
  const b = s.sync(B, prof('Cata'));
  s.request(A, b.code);
  const r = s.request(B, a.code);
  assert.equal(r.ok, true);
  assert.equal(s.view(A)!.friends.length, 1);
  assert.equal(s.view(B)!.requests.length, 0);
});

test('el id secreto no aparece en lo que ven los amigos y se guarda en archivo', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'friends-')), 'friends.json');
  const s = mk(undefined, file);
  const a = s.sync(A, prof('Nacho'));
  s.sync(B, prof('Cata'));
  s.request(B, a.code);
  assert.ok(!JSON.stringify(s.view(A)).includes(B));
  const again = mk(undefined, file);
  assert.equal(again.view(A)!.code, a.code);
  assert.equal(again.sync('device-cccc-0003', prof('Nacho')).code, 'Nacho#112'); // sigue contando tras reiniciar
  assert.equal(again.view(A)!.requests.length, 1);
});

test('rutas HTTP (cambio 823: por cuenta, con la sesión)', async () => {
  const app = express();
  const db = memDb();
  db.addAccount('uid-a', 111, 'Nacho');
  db.addAccount('uid-b', 112, 'Cata');
  const auth = { async authenticate(tok: unknown) { const id = tok === 'tok-a' ? 'uid-a' : tok === 'tok-b' ? 'uid-b' : null; if (!id) throw new AuthError('sesion_invalida'); return { account: { id, numero: 0, nombre: '', nivel: 1, monedas: 0, dinero: 0 } }; } };
  app.use('/f', friendsRouter(new FriendsStore(null, Date.now, Math.random, db), () => auth));
  const srv = createServer(app).listen(0);
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/f`;
  const post = (p: string, b: unknown, tok: string) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', authorization: `Bearer ${tok}` }, body: JSON.stringify(b) });
  try {
    assert.equal((await fetch(`${base}/`)).status, 401, 'sin sesión');
    const a = (await (await post(`/sync`, prof('Nacho'), 'tok-a')).json()) as { snap: { code: string } };
    assert.equal(a.snap.code, 'Nacho#111', 'el número es el de la cuenta');
    await post(`/sync`, prof('Cata'), 'tok-b');
    assert.equal((await post(`/request`, { code: a.snap.code }, 'tok-b')).status, 200);
    assert.equal((await post(`/request`, { code: 'Nadie#1111' }, 'tok-b')).status, 404);
  } finally {
    srv.close();
  }
});

test('duelo: reto, rechazo con espera que se dobla, aceptar con clave', () => {
  const t = { now: Date.UTC(2026, 10, 27, 15) };
  const s = mk(t);
  const a = s.sync(A, prof('Nacho'));
  s.sync(B, prof('Cata'));
  s.request(B, a.code);
  s.answer(A, s.view(A)!.requests[0].id, true);
  const aPid = s.view(B)!.friends[0].id;
  // (30-11-2026) A no está en los menús (nunca consultó): no se le puede retar
  assert.deepEqual(s.duel(B, aPid), { ok: false, error: 'away' });
  s.duelPoll(A);
  // B reta a A
  const d1 = s.duel(B, aPid);
  assert.ok(d1.ok);
  const inc = s.duelPoll(A)!.incoming;
  assert.equal(inc.length, 1);
  assert.equal(inc[0].fromName, 'Cata');
  // A rechaza: 30 s de espera
  assert.ok(s.duelAnswer(A, inc[0].id, false).ok);
  assert.equal(s.duelPoll(B)!.out?.state, 'rejected');
  assert.equal(s.duelPoll(B)!.out, null); // se entrega una vez
  const w1 = s.duel(B, aPid);
  assert.ok(!w1.ok && w1.error === 'duel_wait' && 'waitS' in w1 && w1.waitS === 30);
  t.now += 30_000;
  s.duelPoll(A);
  const d2 = s.duel(B, aPid);
  assert.ok(d2.ok);
  s.duelAnswer(A, s.duelPoll(A)!.incoming[0].id, false);
  const w2 = s.duel(B, aPid);
  assert.ok(!w2.ok && 'waitS' in w2 && w2.waitS === 60); // segundo rechazo: 1 min
  t.now += 60_000;
  s.duelPoll(A);
  assert.ok(s.duel(B, aPid).ok);
  const acc = s.duelAnswer(A, s.duelPoll(A)!.incoming[0].id, true);
  assert.ok(acc.ok && 'key' in acc && typeof acc.key === 'string');
  const out = s.duelPoll(B)!.out;
  assert.equal(out?.state, 'accepted');
  assert.equal(out?.key, acc.ok && 'key' in acc ? acc.key : '');
  // aceptar borra la espera
  assert.ok(s.duel(B, aPid).ok);
});

test('duelo: vence a los 30 s y no se puede retar a alguien desconectado', () => {
  const t = { now: Date.UTC(2026, 10, 27, 15) };
  const s = mk(t);
  const a = s.sync(A, prof('Nacho'));
  s.sync(B, prof('Cata'));
  s.request(B, a.code);
  s.answer(A, s.view(A)!.requests[0].id, true);
  const aPid = s.view(B)!.friends[0].id;
  s.duelPoll(A);
  assert.ok(s.duel(B, aPid).ok);
  const id = s.duelPoll(A)!.incoming[0].id;
  t.now += 31_000;
  assert.equal(s.duelPoll(A)!.incoming.length, 0);
  assert.deepEqual(s.duelAnswer(A, id, true), { ok: false, error: 'expired' });
  assert.equal(s.duelPoll(B)!.out?.state, 'expired');
  t.now += 5 * 60_000; // A no aparece en 5 min
  s.sync(B, prof('Cata'));
  assert.deepEqual(s.duel(B, aPid), { ok: false, error: 'offline' });
});

test('consulta rápida: contadores de regalos, solicitudes y amigos (el juego pide la lista al cambiar)', () => {
  const t = { now: Date.UTC(2026, 10, 27, 15) };
  const s = mk(t);
  const a = s.sync(A, prof('Nacho'));
  s.sync(B, prof('Cata'));
  assert.deepEqual({ ...s.duelPoll(A)!, incoming: undefined, out: undefined }, { incoming: undefined, out: undefined, gifts: 0, requests: 0, friends: 0 });
  s.request(B, a.code);
  assert.equal(s.duelPoll(A)!.requests, 1);
  s.answer(A, s.view(A)!.requests[0].id, true);
  assert.equal(s.duelPoll(B)!.friends, 1);
  s.gift(B, s.view(B)!.friends[0].id);
  assert.equal(s.duelPoll(A)!.gifts, 1);
});

test('sugerencias: sin uno mismo, amigos ni solicitudes; en línea primero; agregar por id', () => {
  const t = { now: Date.UTC(2026, 10, 27, 15) };
  const s = mk(t);
  s.sync(A, prof('Nacho'));
  s.sync(B, prof('Cata'));
  t.now += 10 * 60_000; // Cata ya no está en línea
  s.sync('device-cccc-0003', { ...prof('Pau'), level: 40 });
  s.sync(A, prof('Nacho'));
  const sug = s.suggest(A)!;
  assert.deepEqual(sug.map((x) => x.name), ['Pau', 'Cata']); // Pau en línea va primero
  const cata = sug[1];
  assert.equal(s.requestById(A, cata.id).ok, true);
  assert.deepEqual(s.suggest(A)!.map((x) => x.name), ['Pau']); // con solicitud ya no se sugiere
  assert.ok(!s.suggest(B)!.some((x) => x.name === 'Nacho')); // a Cata tampoco: ya tiene la solicitud
  t.now += 8 * 24 * 3600_000; // una semana sin entrar: deja de sugerirse
  s.sync(A, prof('Nacho'));
  assert.deepEqual(s.suggest(A), []);
});

test('sugerencias: siempre primero los rivales y compañeros con los que jugaste', () => {
  const t = { now: Date.UTC(2026, 10, 27, 15) };
  const s = mk(t);
  const C = 'device-cccc-0003';
  s.sync(A, prof('Nacho'));
  s.sync(B, prof('Cata'));
  s.met(A, B, 'rival');
  t.now += 30 * 24 * 3600_000; // un mes después: Cata no entra, pero igual se sugiere
  s.sync(C, prof('Pau'));
  s.sync(A, prof('Nacho'));
  s.met(A, C, 'mate');
  const sug = s.suggest(A)!;
  assert.deepEqual(sug.map((x) => [x.name, x.met]), [['Pau', 'mate'], ['Cata', 'rival']]); // el más reciente primero
  // al hacerse amigos deja de sugerirse
  s.requestById(A, sug[0].id);
  assert.deepEqual(s.suggest(A)!.map((x) => x.name), ['Cata']);
});

test('(cambio 823) amigos POR CUENTA en la BD: se guardan y se leen en otro servidor / teléfono, sin mostrar el uuid', async () => {
  const db = memDb();
  db.addAccount('uid-a', 111, 'Nacho');
  db.addAccount('uid-b', 112, 'Cata');
  const s1 = new FriendsStore(null, Date.now, () => 0, db);
  await s1.ensure('uid-a');
  await s1.ensure('uid-b');
  s1.sync('uid-a', prof('Nacho'));
  s1.sync('uid-b', prof('Cata'));
  await s1.resolveCode('Nacho#111');
  assert.equal(s1.request('uid-b', 'Nacho#111').ok, true);
  assert.equal(s1.answer('uid-a', '112', true).ok, true);
  assert.equal(s1.gift('uid-a', '112').ok, true);
  await s1.metAccounts('uid-a', 'uid-b', 'rival');
  await s1.flush();
  assert.ok(db.amigos.has('uid-a>uid-b') && db.amigos.has('uid-b>uid-a'));
  assert.equal(db.sol.size, 0, 'la solicitud aceptada se borra');
  assert.equal(db.regalos.length, 1);
  // servidor reiniciado o el jugador entra desde otro teléfono: todo sigue en su cuenta
  const s2 = new FriendsStore(null, Date.now, () => 0, db);
  assert.equal(await s2.ensure('uid-b'), true);
  const v = s2.view('uid-b')!;
  assert.equal(v.code, 'Cata#112');
  assert.deepEqual(v.friends.map((f) => f.id), ['111']);
  assert.equal(v.gifts.length, 1);
  assert.ok(!JSON.stringify(v).includes('uid-'), 'el uuid de la cuenta no sale');
  const taken = s2.take('uid-b', v.gifts[0].id);
  assert.equal(taken.ok, true);
  await s2.flush();
  assert.ok(db.regalos[0].taken, 'abierto en la BD: no se vuelve a abrir');
  const s3 = new FriendsStore(null, Date.now, () => 0, db);
  await s3.ensure('uid-b');
  assert.equal(s3.view('uid-b')!.gifts.length, 0);
  await s3.ensure('uid-a');
  assert.equal(s3.gift('uid-a', '112').ok, false, 'un regalo por amigo cada 24 h aunque reinicie');
  assert.equal(s3.suggest('uid-a')!.length, 0, 'el rival reciente ya es amigo');
});

test('(cambio 838) cuenta borrada: sale de la memoria y de las listas de los demás', async () => {
  const { FriendsStore } = await import('../src/friends/friendsStore.js');
  const st = new FriendsStore(null);
  st.sync('aaaaaaaa1', { name: 'Ana', level: 3, league: 'bronze', skin: 'nxo' });
  st.sync('bbbbbbbb2', { name: 'Beto', level: 3, league: 'bronze', skin: 'nxo' });
  st.met('aaaaaaaa1', 'bbbbbbbb2', 'rival');
  assert.ok(st.suggest('bbbbbbbb2')!.some((x) => x.name === 'Ana'));
  st.forget('aaaaaaaa1');
  assert.equal(st.view('aaaaaaaa1'), null);
  assert.ok(!st.suggest('bbbbbbbb2')!.some((x) => x.name === 'Ana'));
});
