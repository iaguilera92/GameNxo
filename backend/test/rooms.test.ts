// Pruebas de salas y matchmaking (lógica pura). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../src/socket/rooms/RoomManager.js';

/** temporizadores manuales: avanzar() dispara los vencidos */
function fakeTimers() {
  let now = 0;
  const list: { at: number; fn: () => void; id: number }[] = [];
  let seq = 0;
  return {
    timers: {
      set: (fn: () => void, ms: number) => {
        const id = ++seq;
        list.push({ at: now + ms, fn, id });
        return id;
      },
      clear: (h: unknown) => {
        const i = list.findIndex((t) => t.id === h);
        if (i >= 0) list.splice(i, 1);
      },
    },
    now: () => now,
    advance(ms: number) {
      now += ms;
      for (const t of [...list].sort((a, b) => a.at - b.at)) if (t.at <= now) {
        list.splice(list.indexOf(t), 1);
        t.fn();
      }
    },
  };
}

const P = (name: string) => ({ name, level: 5, skin: 'nxo' });
const setup = () => {
  const ft = fakeTimers();
  const timeouts: string[] = [];
  const rm = new RoomManager({ searchTimeoutMs: 5000, gamesToWin: 2, goldenPoint: false }, { onTimeout: (p) => timeouts.push(p) }, ft.timers, ft.now);
  return { rm, ft, timeouts };
};

test('A busca (1/2) y B entra a los 4 s: emparejados al instante, PLAYING', () => {
  const { rm, ft, timeouts } = setup();
  const a = rm.find('A', P('A'));
  assert.equal(a.type, 'waiting');
  ft.advance(4000);
  const b = rm.find('B', P('B'));
  assert.equal(b.type, 'matched');
  if (b.type !== 'matched') return;
  assert.equal(b.room.status, 'PLAYING');
  assert.deepEqual(b.room.players.map((p) => p.id), ['A', 'B']);
  ft.advance(5000);
  assert.deepEqual(timeouts, []); // el temporizador se canceló al emparejar
});

test('sin rival en 5 s: timeout y no queda sala fantasma', () => {
  const { rm, ft, timeouts } = setup();
  rm.find('A', P('A'));
  ft.advance(4999);
  assert.deepEqual(timeouts, []);
  ft.advance(1);
  assert.deepEqual(timeouts, ['A']);
  assert.equal(rm.stats.rooms, 0);
  assert.equal(rm.roomOf('A'), undefined);
  // puede volver a buscar
  assert.equal(rm.find('A', P('A')).type, 'waiting');
});

test('máximo dos: un tercero crea otra sala, no entra a la completa', () => {
  const { rm } = setup();
  rm.find('A', P('A'));
  const b = rm.find('B', P('B'));
  const c = rm.find('C', P('C'));
  assert.equal(c.type, 'waiting');
  if (b.type === 'matched' && c.type === 'waiting') assert.notEqual(b.room.id, c.room.id);
  assert.equal(rm.stats.PLAYING, 1);
  assert.equal(rm.stats.WAITING, 1);
});

test('un jugador no puede estar en dos salas', () => {
  const { rm } = setup();
  rm.find('A', P('A'));
  assert.deepEqual(rm.find('A', P('A')), { type: 'error', code: 'already_searching' });
  rm.find('B', P('B'));
  assert.deepEqual(rm.find('A', P('A')), { type: 'error', code: 'already_in_room' });
});

test('dos JUGAR seguidos (casi simultáneos): uno crea y el otro se une', () => {
  const { rm } = setup();
  const r1 = rm.find('A', P('A'));
  const r2 = rm.find('B', P('B'));
  assert.equal(r1.type, 'waiting');
  assert.equal(r2.type, 'matched');
  assert.equal(rm.stats.rooms, 1);
});

test('cancelar la búsqueda libera la sala; desconectarse buscando también', () => {
  const { rm, ft, timeouts } = setup();
  rm.find('A', P('A'));
  assert.equal(rm.cancel('A'), true);
  assert.equal(rm.stats.rooms, 0);
  rm.find('B', P('B'));
  const l = rm.leave('B', 'disconnect');
  assert.equal(l?.wasPlaying, false);
  assert.equal(rm.stats.rooms, 0);
  ft.advance(6000);
  assert.deepEqual(timeouts, []);
});

test('marcador oficial: gana quien llega a 2 juegos; luego se libera', () => {
  const { rm } = setup();
  rm.find('A', P('A'));
  rm.find('B', P('B'));
  let seq = 0;
  let over = false;
  // A (host) gana 8 puntos seguidos = 2 juegos
  for (let i = 0; i < 8; i++) over = rm.point('A', seq++, true)!.matchOver;
  assert.equal(over, true);
  const room = rm.roomOf('A')!;
  assert.equal(room.status, 'FINISHED');
  assert.deepEqual(room.result, { winner: 'host', reason: 'score', games: { host: 2, guest: 0 } });
  rm.finish(room.id);
  assert.equal(rm.stats.rooms, 0);
  assert.equal(rm.find('A', P('A')).type, 'waiting');
});

test('POINT repetido (mismo seq) no suma dos veces; el juez puede ser cualquiera', () => {
  const { rm } = setup();
  rm.find('A', P('A'));
  rm.find('B', P('B'));
  rm.point('B', 0, false); // B avisa: punto para A
  rm.point('B', 0, false); // repetido
  assert.deepEqual(rm.roomOf('A')!.score.points, [1, 0]);
});

test('abandono en partido: gana el rival; la sala no acepta a nadie más', () => {
  const { rm } = setup();
  rm.find('A', P('A'));
  rm.find('B', P('B'));
  const l = rm.leave('B', 'abandon')!;
  assert.equal(l.wasPlaying, true);
  assert.equal(l.opponent?.id, 'A');
  assert.equal(l.room.result?.winner, 'host');
  // mientras no se libera, un tercero no entra a esa sala
  const c = rm.find('C', P('C'));
  assert.equal(c.type, 'waiting');
  rm.finish(l.room.id);
  assert.equal(rm.roomOf('A'), undefined);
});

test('sin límite de tiempo de partido: la sala sigue PLAYING tras mucho tiempo', () => {
  const { rm, ft } = setup();
  rm.find('A', P('A'));
  rm.find('B', P('B'));
  ft.advance(60 * 60 * 1000);
  assert.equal(rm.roomOf('A')?.status, 'PLAYING');
});

test('RECONEXIÓN: ausente conserva su sitio y vuelve con su clave (otra conexión)', () => {
  const { rm } = setup();
  rm.find('a', P('A'));
  const m = rm.find('b', P('B'));
  assert.equal(m.type, 'matched');
  const room = (m as { room: ReturnType<RoomManager['get']> & object }).room;
  const tokenA = room.players[0].token;
  assert.ok(tokenA && tokenA !== room.players[1].token);
  const a = rm.markAway('a')!;
  assert.equal(a.player.away, true);
  assert.equal(a.opponent?.id, 'b');
  assert.equal(room.status, 'PLAYING');
  // clave equivocada o jugador no ausente: no
  assert.equal(rm.rejoin(room.id, 'mala', 'a2'), null);
  assert.equal(rm.rejoin(room.id, room.players[1].token, 'b2'), null);
  // vuelve: nueva conexión, mismo sitio
  const r = rm.rejoin(room.id, tokenA, 'a2')!;
  assert.equal(r.player.id, 'a2');
  assert.equal(r.player.away, false);
  assert.equal(rm.roomOf('a2')?.id, room.id);
  assert.equal(rm.roomOf('a'), undefined);
  assert.equal(rm.roleOf(room, 'a2'), 'host');
  // ya no está ausente: la misma clave no sirve otra vez
  assert.equal(rm.rejoin(room.id, tokenA, 'a3'), null);
});

test('RECONEXIÓN: si no vuelve, su salida da la victoria al rival', () => {
  const { rm } = setup();
  rm.find('a', P('A'));
  rm.find('b', P('B'));
  rm.markAway('a');
  const r = rm.leave('a', 'disconnect')!;
  assert.equal(r.room.status, 'FINISHED');
  assert.equal(r.room.result?.winner, 'guest');
  assert.equal(rm.rejoin(r.room.id, r.room.players[0].token, 'a2'), null);
});

// ---- 2v2 (21-11-2026): dos humanos del mismo equipo contra 2 bots que simula el host
test('2v2: solo empareja con otro 2v2 (no mezcla con 1v1)', () => {
  const { rm } = setup();
  assert.equal(rm.find('A', P('A'), '2v2').type, 'waiting');
  assert.equal(rm.find('B', P('B'), '1v1').type, 'waiting'); // otra sala distinta
  const c = rm.find('C', P('C'), '2v2');
  assert.equal(c.type, 'matched');
  if (c.type !== 'matched') return;
  assert.equal(c.room.mode, '2v2');
  assert.deepEqual(c.room.players.map((p) => p.id), ['A', 'C']);
});

test('2v2: el host es el juez único (el punto del compañero se ignora)', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  rm.find('B', P('B'), '2v2');
  assert.equal(rm.point('B', 0, true), null); // el guest no juzga
  const r = rm.point('A', 0, true);
  assert.ok(r);
  assert.deepEqual(r!.room.score.points, [1, 0]);
});

test('2v2: si el compañero se va o se corta, el partido sigue (un bot juega por él) y puede volver', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  const m = rm.find('B', P('B'), '2v2');
  if (m.type !== 'matched') return assert.fail('no emparejó');
  const token = m.room.players[1].token;
  const out = rm.leave('B', 'disconnect');
  assert.equal(out?.continues, true);
  assert.equal(m.room.status, 'PLAYING');
  const back = rm.rejoin(m.room.id, token, 'B2');
  assert.ok(back);
  assert.equal(back!.player.id, 'B2');
});

test('2v2: si el compañero se RINDE ya no vuelve; si se va el host, termina', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  const m = rm.find('B', P('B'), '2v2');
  if (m.type !== 'matched') return assert.fail('no emparejó');
  const token = m.room.players[1].token;
  assert.equal(rm.leave('B', 'abandon')?.continues, true);
  assert.equal(rm.rejoin(m.room.id, token, 'B2'), null);
  const end = rm.leave('A', 'disconnect');
  assert.equal(end?.continues, undefined);
  assert.equal(m.room.status, 'FINISHED');
});

test('2v2 (19-11-2026): si se va el HOST con el compañero conectado, el compañero pasa a host y el partido sigue', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  const m = rm.find('B', P('B'), '2v2');
  if (m.type !== 'matched') return assert.fail('no emparejó');
  rm.point('A', 0, true); // 1-0 para el equipo humano
  const hostToken = m.room.players[0].token;
  const out = rm.leave('A', 'abandon');
  assert.equal(out?.promoted, true);
  assert.equal(out?.continues, true);
  assert.equal(out?.opponent?.id, 'B');
  assert.equal(m.room.status, 'PLAYING');
  assert.equal(rm.roleOf(m.room, 'B'), 'host');
  assert.deepEqual(m.room.score.points, [1, 0]); // el marcador sigue igual
  const r = rm.point('B', 0, true); // ahora el juez es B
  assert.ok(r);
  assert.deepEqual(r!.room.score.points, [2, 0]);
  assert.equal(rm.point('A', 1, true), null); // el que se fue ya no juzga
  assert.equal(rm.rejoin(m.room.id, hostToken, 'A2'), null); // ni puede volver
  assert.equal(rm.roomOf('A'), undefined); // y queda libre
});

test('2v2 (19-11-2026): si se va el host con el compañero también fuera, el partido termina', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  const m = rm.find('B', P('B'), '2v2');
  if (m.type !== 'matched') return assert.fail('no emparejó');
  rm.leave('B', 'disconnect'); // compañero cortado (away)
  const end = rm.leave('A', 'disconnect');
  assert.equal(end?.promoted, undefined);
  assert.equal(m.room.status, 'FINISHED');
});

test('sala privada (duelo): solo se une quien trae la misma clave; espera 20 s', () => {
  const { rm, ft, timeouts } = setup();
  assert.equal(rm.find('A', P('A'), '1v1', 'abcd1234abcd1234').type, 'waiting');
  // un jugador público no entra a la privada (crea la suya)
  assert.equal(rm.find('C', P('C')).type, 'waiting');
  // otra clave tampoco
  assert.equal(rm.find('D', P('D'), '1v1', 'ffff0000ffff0000').type, 'waiting');
  ft.advance(6000); // las públicas vencen a los 5 s; la privada sigue
  assert.ok(timeouts.includes('C'));
  assert.ok(!timeouts.includes('A'));
  const b = rm.find('B', P('B'), '1v1', 'abcd1234abcd1234');
  assert.equal(b.type, 'matched');
  if (b.type === 'matched') assert.deepEqual(b.room.players.map((p) => p.id), ['A', 'B']);
  ft.advance(20000);
  assert.ok(timeouts.includes('D'));
});

// ---- (18-12-2026) 2v2: uno no carga el partido: se empieza sin él (lo mueve el host) y entra al cargar
test('2v2: el compañero no carga: se empieza sin él y entra al cargar (lateJoin)', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  rm.find('B', P('B'), '2v2');
  rm.ready('A');
  const r = rm.startWithoutLate(rm.roomOf('A')!.id)!;
  assert.equal(r.promoted, false);
  assert.deepEqual(r.late.map((p) => p.id), ['B']);
  assert.equal(r.room.players[1].away, true);
  assert.equal(rm.lateJoin('A'), null); // el que cargó no es tardío
  const j = rm.lateJoin('B')!;
  assert.equal(j.host.id, 'A');
  assert.equal(j.player.away, false);
  assert.equal(rm.lateJoin('B'), null); // una sola vez
});

test('2v2: el ANFITRIÓN no carga: el compañero pasa a anfitrión y el otro entra después como compañero', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  rm.find('B', P('B'), '2v2');
  rm.ready('B');
  const r = rm.startWithoutLate(rm.roomOf('B')!.id)!;
  assert.equal(r.promoted, true);
  assert.equal(r.room.players[0].id, 'B');
  assert.equal(rm.roleOf(r.room, 'A'), 'guest');
  // también puede volver con su clave tras un corte (sigue tardío hasta cargar)
  const token = r.room.players[1].token;
  const back = rm.rejoin(r.room.id, token, 'A2')!;
  assert.equal(back.player.late, true);
  assert.equal(rm.lateJoin('A2')!.host.id, 'B');
});

test('2v2: nadie cargó: no se empieza', () => {
  const { rm } = setup();
  rm.find('A', P('A'), '2v2');
  rm.find('B', P('B'), '2v2');
  assert.equal(rm.startWithoutLate(rm.roomOf('A')!.id), null);
});
