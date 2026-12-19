// Prueba de extremo a extremo con clientes Socket.IO reales (servidor en un puerto libre). npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import type { MatchedMsg } from '../src/socket/events/protocol.js';

process.env.SEARCH_TIMEOUT_MS = '600'; // búsqueda corta para la prueba
process.env.SEARCH_TIMEOUT_2V2_MS = '700'; // (19-12-2026) 2v2: espera corta de humanos para la prueba
const { registerSocketHandlers } = await import('../src/socket/handlers/index.js');
const { EV } = await import('../src/socket/events/protocol.js');

let http: HttpServer;
let url = '';
const sockets: Socket[] = [];
before(async () => {
  http = createServer();
  registerSocketHandlers(new Server(http, { cors: { origin: true }, maxHttpBufferSize: 8192 }));
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});
after(() => {
  sockets.forEach((s) => s.close());
  http.close();
});

const client = async () => {
  const s = connect(url, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  await new Promise<void>((r) => s.once('connect', () => r()));
  return s;
};
const once = <T>(s: Socket, ev: string, ms = 2000) =>
  new Promise<T>((res, rej) => {
    const t = setTimeout(() => rej(new Error(`sin ${ev}`)), ms);
    s.once(ev, (d: T) => {
      clearTimeout(t);
      res(d);
    });
  });
const validHit = { seq: 0, kind: 'hit', ball: { x: 1, y: 2, z: 3, vx: 4, vy: 5, vz: 6 }, x: 10, y: 20, shotKind: 'normal', power: false, inferno: false, charged: false, overhead: false, volley: false };
const profile = (name: string) => ({ profile: { name, level: 3, skin: 'nxo' } });

test('dos clientes: buscando → emparejados → START → reenvío → marcador oficial → fin', async () => {
  const a = await client();
  const b = await client();
  a.emit(EV.FIND, { ...profile('Ana'), lastAmbiente: 'ambiente-2' });
  const searching = await once<{ players: number }>(a, EV.SEARCHING);
  assert.equal(searching.players, 1);
  const ma = once<MatchedMsg>(a, EV.MATCHED);
  const mb = once<MatchedMsg>(b, EV.MATCHED);
  b.emit(EV.FIND, { ...profile('Beto'), lastAmbiente: null });
  const [ra, rb] = await Promise.all([ma, mb]);
  assert.equal(ra.role, 'host');
  assert.equal(rb.role, 'guest');
  assert.equal(ra.opponent.name, 'Beto');
  assert.match(ra.ambiente ?? '', /^ambiente-(?:2|diamante|bronce)$/);
  assert.equal(rb.ambiente, ra.ambiente);
  const sa = once(a, EV.START);
  const sb = once(b, EV.START);
  a.emit(EV.READY);
  b.emit(EV.READY);
  await Promise.all([sa, sb]);
  // reenvío de golpe
  const hit = once<{ seq: number }>(b, EV.HIT);
  a.emit(EV.HIT, { ...validHit, seq: 7, basura: 'x'.repeat(100) });
  const got = await hit;
  assert.equal(got.seq, 7);
  assert.equal('basura' in got, false, 'los campos desconocidos no se reenvían');
  // 8 puntos para el host (avisa el juez B: "para el rival") → 2 juegos → fin oficial
  const overA = once<{ winner: string; reason: string }>(a, EV.OVER);
  for (let i = 0; i < 8; i++) b.emit(EV.POINT, { seq: i, kind: 'point', to: 'opponent', reason: '', color: '' });
  const over = await overA;
  assert.equal(over.winner, 'host');
  assert.equal(over.reason, 'score');
  // sala liberada: pueden volver a buscar
  a.emit(EV.FIND, profile('Ana'));
  await once(a, EV.SEARCHING);
  a.emit(EV.CANCEL);
  await once(a, EV.CANCELLED);
});

test('sin rival: el servidor avisa TIMEOUT', async () => {
  const c = await client();
  c.emit(EV.FIND, profile('Solo'));
  await once(c, EV.SEARCHING);
  await once(c, EV.TIMEOUT, 2000);
});

test('desconexión en partido: el rival recibe OPPONENT_LEFT y gana', async () => {
  const a = await client();
  const b = await client();
  a.emit(EV.FIND, profile('A'));
  await once(a, EV.SEARCHING);
  const ma = once(a, EV.MATCHED);
  b.emit(EV.FIND, profile('B'));
  await ma;
  const left = once<{ reason: string }>(a, EV.OPPONENT_LEFT);
  const over = once<{ winner: string; reason: string }>(a, EV.OVER);
  b.disconnect();
  assert.equal((await left).reason, 'disconnect');
  const o = await over;
  assert.equal(o.winner, 'host');
  assert.equal(o.reason, 'disconnect');
});

/** Dos clientes ya emparejados y con el partido empezado. */
const playing = async () => {
  const a = await client();
  const b = await client();
  a.emit(EV.FIND, profile('A'));
  await once(a, EV.SEARCHING);
  const ma = once(a, EV.MATCHED);
  const mb = once(b, EV.MATCHED);
  b.emit(EV.FIND, profile('B'));
  await Promise.all([ma, mb]);
  const sa = once(a, EV.START);
  const sb = once(b, EV.START);
  a.emit(EV.READY);
  b.emit(EV.READY);
  await Promise.all([sa, sb]);
  return { a, b };
};

test('mensajes inválidos no se reenvían; los válidos siguen pasando', async () => {
  const { a, b } = await playing();
  const got: unknown[] = [];
  b.on(EV.STATE, (d: unknown) => got.push(d));
  a.emit(EV.STATE, { x: 'hola', y: 1 }); // x no es número
  a.emit(EV.STATE, null);
  a.emit(EV.STATE, { t: 1, x: 5, y: 6, moving: true, dirX: 1, facing: 1, charging: false, stunned: false, extra: 1 });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(got.length, 1);
  assert.deepEqual(got[0], { t: 1, x: 5, y: 6, moving: true, dirX: 1, facing: 1, charging: false, stunned: false });
  a.close();
  b.close();
});

test('un mensaje mayor que el tope corta esa conexión (y el rival gana)', async () => {
  const { a, b } = await playing();
  const left = once<{ reason: string }>(b, EV.OPPONENT_LEFT);
  a.emit(EV.ACTION, { kind: 'emote', data: { kind: 'x'.repeat(20000) } });
  assert.equal((await left).reason, 'disconnect');
  b.close();
});

test('exceso de mensajes por segundo: se descartan los sobrantes', async () => {
  const { a, b } = await playing();
  let n = 0;
  b.on(EV.ACTION, () => n++);
  for (let i = 0; i < 100; i++) a.emit(EV.ACTION, { kind: 'emote', data: { kind: 'happy' } });
  await new Promise((r) => setTimeout(r, 400));
  assert.ok(n > 0 && n < 100, `pasaron ${n} de 100`);
  a.close();
  b.close();
});

test('marco, estilo de zona y maestrías completadas se comparten con el rival', async () => {
  const a = await client();
  const b = await client();
  a.emit(EV.FIND, { profile: { name: 'Ana', level: 3, skin: 'nxo', frame: 'gold', zone: 'shadow', masteredCharacters: 0 } });
  await once(a, EV.SEARCHING);
  const ma = once<{ opponent: { frame?: string; zone?: string; masteredCharacters?: number } }>(a, EV.MATCHED);
  const mb = once<{ opponent: { frame?: string; zone?: string; masteredCharacters?: number } }>(b, EV.MATCHED);
  b.emit(EV.FIND, { profile: { name: 'Beto', level: 3, skin: 'nxo', frame: '<script>', zone: 'lava' } });
  const [ra, rb] = await Promise.all([ma, mb]);
  assert.equal(rb.opponent.frame, 'gold');
  assert.equal(ra.opponent.frame, undefined);
  // estilo de ZONA: el conocido llega; uno inventado se omite
  assert.equal(rb.opponent.zone, 'shadow');
  assert.equal(ra.opponent.zone, undefined);
  assert.equal(rb.opponent.masteredCharacters, 0);
  assert.equal(ra.opponent.masteredCharacters, undefined);
  a.close();
  b.close();
});

test('2v2: dos humanos en la misma sala, sin espejo de modo; si el compañero se corta, el host sigue y recibe MATE_AWAY', async () => {
  const a = await client();
  const b = await client();
  a.emit(EV.FIND, { ...profile('Ana'), mode: '2v2' });
  await once(a, EV.SEARCHING);
  const ma = once<{ role: string; mode?: string; opponent: { name: string; masteredCharacters?: number } }>(a, EV.MATCHED);
  const mb = once<{ role: string; mode?: string; token?: string }>(b, EV.MATCHED);
  b.emit(EV.FIND, { profile: { ...profile('Beto').profile, masteredCharacters: 3 }, mode: '2v2' });
  const [ra, rb] = await Promise.all([ma, mb]);
  assert.equal(ra.mode, '2v2');
  assert.equal(rb.mode, '2v2');
  assert.equal(ra.opponent.name, 'Beto'); // en 2v2 "opponent" es el compañero
  assert.equal(ra.opponent.masteredCharacters, 3);
  const sa = once(a, EV.START);
  const sb = once(b, EV.START);
  a.emit(EV.READY);
  b.emit(EV.READY);
  await Promise.all([sa, sb]);
  // un estado de un bot (a = 1) del host llega al compañero con su id de actor
  const st = once<{ a?: number; sf?: number }>(b, EV.STATE);
  a.emit(EV.STATE, { t: 1, x: 5, y: 6, moving: false, dirX: 0, facing: 1, charging: false, stunned: false, a: 2 });
  const got = await st;
  assert.equal(got.a, 2);
  assert.equal(got.sf, 0); // (19-12-2026) con el puesto de quien lo manda
  // el punto del compañero (no host) se ignora
  b.emit(EV.POINT, { seq: 0, kind: 'point', to: 'me', reason: '', color: '' });
  // el compañero se rinde: el host recibe MATE_AWAY (gone) y la sala sigue
  const away = once<{ gone?: boolean }>(a, EV.MATE_AWAY);
  b.emit(EV.LEAVE);
  assert.equal((await away).gone, true);
  const sc = once<{ points: { host: number } }>(a, EV.SCORE);
  a.emit(EV.POINT, { seq: 0, kind: 'point', to: 'me', reason: '', color: '' });
  assert.equal((await sc).points.host, 1); // el host sigue juzgando y el marcador va
  a.emit(EV.LEAVE);
});

test('2v2 (19-12-2026): 4 humanos en la misma sala, cada uno en su puesto; lo que manda uno llega a los otros 3', async () => {
  const cs = [await client(), await client(), await client(), await client()];
  const names = ['Uno', 'Dos', 'Tres', 'Cuatro'];
  const matched = cs.map((c) => once<MatchedMsg>(c, EV.MATCHED, 3000));
  for (let i = 0; i < 4; i++) {
    const searching = i < 3 ? once(cs[i], EV.SEARCHING) : null; // el 4.º completa la sala: recibe MATCHED directo
    cs[i].emit(EV.FIND, { ...profile(names[i]), mode: '2v2' });
    await searching;
  }
  const ms = await Promise.all(matched);
  assert.deepEqual(ms.map((m) => m.seat), [0, 1, 2, 3]);
  assert.deepEqual(ms.map((m) => m.role), ['host', 'guest', 'guest', 'guest']);
  assert.deepEqual(ms[0].seats?.map((p) => p?.name), names);
  assert.equal(ms[0].opponent.name, 'Dos'); // compañero del puesto 0 = puesto 1
  assert.equal(ms[2].opponent.name, 'Cuatro'); // compañero del puesto 2 = puesto 3
  const starts = cs.map((c) => once<{ seat?: number; hs?: number }>(c, EV.START, 3000));
  cs.forEach((c) => c.emit(EV.READY));
  const st = await Promise.all(starts);
  assert.deepEqual(st.map((m) => m.seat), [0, 1, 2, 3]);
  assert.deepEqual(st.map((m) => m.hs), [0, 0, 0, 0]); // todos saben quién es el anfitrión (para el saque del equipo A)
  const got = [0, 1, 3].map((i) => once<{ sf?: number }>(cs[i], EV.STATE));
  cs[2].emit(EV.STATE, { t: 1, x: 5, y: 6, moving: false, dirX: 0, facing: 1, charging: false, stunned: false });
  assert.deepEqual((await Promise.all(got)).map((m) => m.sf), [2, 2, 2]);
  // (19-12-2026, usuario) tras el fin, el ME GUSTA de uno llega a los otros 3 (antes solo al "otro" de una sala de 2)
  const over = once(cs[3], EV.OVER);
  for (let i = 0; i < 8; i++) cs[0].emit(EV.POINT, { seq: i, kind: 'point', to: 'me', reason: '', color: '' });
  await over;
  const likes = [0, 1, 3].map((i) => once<{ kind?: string; data?: { to?: string } }>(cs[i], EV.ACTION));
  cs[2].emit(EV.ACTION, { kind: 'like', data: { from: 's2', to: 's0' } });
  assert.deepEqual((await Promise.all(likes)).map((m) => m.data?.to), ['s0', 's0', 's0']);
  cs.forEach((c) => c.emit(EV.LEAVE));
});

test('2v2 (19-12-2026): si un rival humano se rinde, los otros 3 reciben MATE_AWAY con su puesto (y el partido sigue)', async () => {
  const cs = [await client(), await client(), await client(), await client()];
  const matched = cs.map((c) => once<MatchedMsg>(c, EV.MATCHED, 3000));
  for (let i = 0; i < 4; i++) {
    const searching = i < 3 ? once(cs[i], EV.SEARCHING) : null;
    cs[i].emit(EV.FIND, { ...profile(`J${i}`), mode: '2v2' });
    await searching;
  }
  await Promise.all(matched);
  const starts = cs.map((c) => once(c, EV.START, 3000));
  cs.forEach((c) => c.emit(EV.READY));
  await Promise.all(starts);
  const away = [0, 1, 2].map((i) => once<{ seat?: number; gone?: boolean }>(cs[i], EV.MATE_AWAY));
  cs[3].emit(EV.LEAVE);
  const got = await Promise.all(away);
  assert.deepEqual(got.map((m) => m.seat), [3, 3, 3]);
  assert.deepEqual(got.map((m) => m.gone), [true, true, true]);
  cs.forEach((c) => c.emit(EV.LEAVE));
});

test('2v2 (19-12-2026): a los 12 s (aquí 0,7 s) con 3 humanos empieza; el puesto que falta es un bot', async () => {
  const cs = [await client(), await client(), await client()];
  const matched = cs.map((c) => once<MatchedMsg>(c, EV.MATCHED, 3000));
  for (let i = 0; i < 3; i++) cs[i].emit(EV.FIND, { ...profile(`J${i}`), mode: '2v2' });
  const ms = await Promise.all(matched);
  assert.deepEqual(ms.map((m) => m.seat), [0, 1, 2]);
  assert.equal(ms[0].seats?.[3], null);
  cs.forEach((c) => c.emit(EV.LEAVE));
});
