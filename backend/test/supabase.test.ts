// Pruebas de la conexión a Supabase (src/db/supabase.ts) con un fetch falso: no habla con internet. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseDb, configProblem, createDb } from '../src/db/supabase.js';

const URL = 'https://abcxyz.supabase.co';
const SECRET = 'sb_secret_PRUEBA1234567890';
const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.firma`;

type Call = { url: string; method: string; headers: Record<string, string> };
function fakeFetch(reply: (c: Call) => { status?: number; body?: unknown; range?: string }) {
  const calls: Call[] = [];
  const fn = async (url: string, init: { method: string; headers: Record<string, string> }) => {
    const c = { url, method: init.method, headers: init.headers };
    calls.push(c);
    const r = reply(c);
    const status = r.status ?? 200;
    return {
      ok: status < 300,
      status,
      headers: { get: (h: string) => (h.toLowerCase() === 'content-range' ? r.range ?? null : null) },
      json: async () => r.body,
      text: async () => (typeof r.body === 'string' ? r.body : JSON.stringify(r.body)),
    };
  };
  return { fn, calls };
}

test('acepta la clave secreta nueva y la service_role; rechaza las públicas y una URL con ruta', () => {
  assert.equal(configProblem(URL, SECRET), null);
  assert.equal(configProblem(URL, jwt('service_role')), null);
  assert.match(configProblem(URL, 'sb_publishable_abc') ?? '', /PÚBLICA/);
  assert.match(configProblem(URL, jwt('anon')) ?? '', /anon/);
  assert.match(configProblem(URL, 'cualquier-cosa') ?? '', /no parece/);
  assert.match(configProblem('http://abcxyz.supabase.co', SECRET) ?? '', /https/);
  assert.match(configProblem(`${URL}/rest/v1`, SECRET) ?? '', /sin ruta/);
});

test('sin URL ni clave no hay BD; con una sola, error claro', () => {
  assert.equal(createDb({ supabaseUrl: '', supabaseSecretKey: '' }), null);
  assert.throws(() => createDb({ supabaseUrl: URL, supabaseSecretKey: '' }), /SUPABASE_SECRET_KEY/);
});

test('la clave nueva va solo en apikey; la service_role también en Authorization', async () => {
  const a = fakeFetch(() => ({ body: [{ clave: 'tienda' }] }));
  await new SupabaseDb(URL, SECRET, a.fn).select('configuracion');
  assert.equal(a.calls[0].headers.apikey, SECRET);
  assert.equal(a.calls[0].headers.Authorization, undefined);
  const key = jwt('service_role');
  const b = fakeFetch(() => ({ body: [] }));
  await new SupabaseDb(URL, key, b.fn).select('items');
  assert.equal(b.calls[0].headers.Authorization, `Bearer ${key}`);
});

test('select arma la URL de PostgREST y devuelve las filas', async () => {
  const f = fakeFetch(() => ({ body: [{ id: 'inferno:fire', precio_clp: 1490 }] }));
  const rows = await new SupabaseDb(URL, SECRET, f.fn).select('items', 'select=id,precio_clp&id=eq.inferno:fire');
  assert.equal(f.calls[0].url, `${URL}/rest/v1/items?select=id,precio_clp&id=eq.inferno:fire`);
  assert.equal(f.calls[0].method, 'GET');
  assert.deepEqual(rows, [{ id: 'inferno:fire', precio_clp: 1490 }]);
  await assert.rejects(new SupabaseDb(URL, SECRET, f.fn).select('items; drop'), /tabla inválida/);
});

test('count lee el total de Content-Range sin traer filas', async () => {
  const f = fakeFetch(() => ({ range: '*/206' }));
  assert.equal(await new SupabaseDb(URL, SECRET, f.fn).count('items'), 206);
  assert.equal(f.calls[0].method, 'HEAD');
  assert.equal(f.calls[0].headers.Prefer, 'count=exact');
});

test('ping: conectado, BD vacía, error de Supabase sin mostrar la clave, y sin respuesta', async () => {
  const okDb = new SupabaseDb(URL, SECRET, fakeFetch(() => ({ body: [{ clave: 'tienda' }] })).fn);
  const ok = await okDb.ping();
  assert.ok(ok.configured && ok.ok);

  const empty = await new SupabaseDb(URL, SECRET, fakeFetch(() => ({ body: [] })).fn).ping();
  assert.ok(empty.configured && !empty.ok && /RacketsFuryBD/.test(empty.error));

  const denied = await new SupabaseDb(URL, SECRET, fakeFetch(() => ({ status: 401, body: `Invalid API key ${SECRET}` })).fn).ping();
  assert.ok(denied.configured && !denied.ok);
  assert.match(denied.error, /401/);
  assert.ok(!denied.error.includes(SECRET), 'la clave no debe quedar en el error');

  const hang = (_u: string, init: { signal: AbortSignal }) =>
    new Promise<never>((_r, reject) => init.signal.addEventListener('abort', () => reject(new Error('abortado'))));
  const slow = await new SupabaseDb(URL, SECRET, hang as never, 20).ping();
  assert.ok(slow.configured && !slow.ok && /no respondió/.test(slow.error));
});
