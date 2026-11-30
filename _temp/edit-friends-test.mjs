import fs from 'node:fs';
const F = 'c:/Users/IAGUILERA/Documents/00 Trabajos/GameNxo/backend/test/friends.test.ts';
let src = fs.readFileSync(F, 'utf8');
const crlf = src.includes('\r\n');
src = src.replace(/\r\n/g, '\n');
const edits = [
  [
    "  const aPid = s.view(B)!.friends[0].id;\n  // B reta a A\n  const d1 = s.duel(B, aPid);\n",
    "  const aPid = s.view(B)!.friends[0].id;\n  // (30-11-2026) A no está en los menús (nunca consultó): no se le puede retar\n  assert.deepEqual(s.duel(B, aPid), { ok: false, error: 'away' });\n  s.duelPoll(A);\n  // B reta a A\n  const d1 = s.duel(B, aPid);\n",
  ],
  [
    "  t.now += 30_000;\n  s.sync(A, prof('Nacho'));\n  const d2 = s.duel(B, aPid);\n",
    "  t.now += 30_000;\n  s.duelPoll(A);\n  const d2 = s.duel(B, aPid);\n",
  ],
  [
    "  t.now += 60_000;\n  s.sync(A, prof('Nacho'));\n  assert.ok(s.duel(B, aPid).ok);\n",
    "  t.now += 60_000;\n  s.duelPoll(A);\n  assert.ok(s.duel(B, aPid).ok);\n",
  ],
  [
    "  const aPid = s.view(B)!.friends[0].id;\n  assert.ok(s.duel(B, aPid).ok);\n  const id = s.duelPoll(A)!.incoming[0].id;\n",
    "  const aPid = s.view(B)!.friends[0].id;\n  s.duelPoll(A);\n  assert.ok(s.duel(B, aPid).ok);\n  const id = s.duelPoll(A)!.incoming[0].id;\n",
  ],
  [
    "  assert.deepEqual(s.duel(B, aPid), { ok: false, error: 'offline' });\n});\n",
    "  assert.deepEqual(s.duel(B, aPid), { ok: false, error: 'offline' });\n});\n\ntest('consulta rápida: contadores de regalos, solicitudes y amigos (el juego pide la lista al cambiar)', () => {\n  const t = { now: Date.UTC(2026, 10, 27, 15) };\n  const s = mk(t);\n  const a = s.sync(A, prof('Nacho'));\n  s.sync(B, prof('Cata'));\n  assert.deepEqual({ ...s.duelPoll(A)!, incoming: undefined, out: undefined }, { incoming: undefined, out: undefined, gifts: 0, requests: 0, friends: 0 });\n  s.request(B, a.code);\n  assert.equal(s.duelPoll(A)!.requests, 1);\n  s.answer(A, s.view(A)!.requests[0].id, true);\n  assert.equal(s.duelPoll(B)!.friends, 1);\n  s.gift(B, s.view(B)!.friends[0].id);\n  assert.equal(s.duelPoll(A)!.gifts, 1);\n});\n",
  ],
];
for (const [a, b] of edits) {
  const n = src.split(a).length - 1;
  if (n !== 1) throw new Error(`match ${n}: ${a.slice(0, 80)}`);
  src = src.replace(a, b);
}
if (crlf) src = src.replace(/\n/g, '\r\n');
fs.writeFileSync(F, src);
console.log('ok');
