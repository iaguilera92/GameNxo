// Pruebas de GOOGLE LOGIN (src/auth/google.ts): firma RS256, emisor, audiencia, vencimiento, email y caché de llaves, con llaves generadas
// aquí y un Google falso: sin red. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign, type KeyObject } from 'node:crypto';
import { ProviderUnavailable } from '../src/auth/facebook.js';
import { GOOGLE_CERTS_URL, googleConfigProblem, googleVerifier } from '../src/auth/google.js';

const CLIENT_ID = '123456789012-abcdefghijklmnop.apps.googleusercontent.com';
const NOW = Date.UTC(2026, 11, 12, 15);
const mk = () => generateKeyPairSync('rsa', { modulusLength: 2048 });
const good = mk();
const other = mk();
const jwk = (pub: KeyObject, kid: string) => ({ ...pub.export({ format: 'jwk' }), kid, alg: 'RS256', use: 'sig' });
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

/** JWT firmado con `priv`; `claims` pisa los de un token válido (undefined = quita el campo) */
function jwt(claims: Record<string, unknown> = {}, priv = good.privateKey, header: Record<string, unknown> = {}) {
  const body: Record<string, unknown> = {
    iss: 'https://accounts.google.com',
    aud: CLIENT_ID,
    sub: '110169484474386276334',
    email: 'ana@ejemplo.cl',
    email_verified: true,
    iat: NOW / 1000 - 10,
    exp: NOW / 1000 + 3600,
    ...claims,
  };
  const data = `${b64({ alg: 'RS256', kid: 'k1', typ: 'JWT', ...header })}.${b64(body)}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(priv).toString('base64url')}`;
}

/** Google falso: sirve las llaves con su Cache-Control y cuenta cuántas veces se pidieron */
function fakeGoogle(opts: { keys?: object[]; status?: number; cache?: string; fail?: boolean } = {}) {
  const calls: string[] = [];
  const state = { keys: opts.keys ?? [jwk(good.publicKey, 'k1')], now: NOW };
  const fetchImpl = async (url: string) => {
    calls.push(url);
    if (opts.fail) throw new Error('fallo en https://www.googleapis.com con el token eyJsecreto');
    return {
      ok: (opts.status ?? 200) < 400,
      status: opts.status ?? 200,
      headers: { get: (n: string) => (n.toLowerCase() === 'cache-control' ? opts.cache ?? 'public, max-age=600' : null) },
      json: async () => ({ keys: state.keys }),
    };
  };
  const verify = googleVerifier({ clientId: CLIENT_ID, fetchImpl, now: () => state.now });
  return { calls, state, verify };
}

test('configuración: el ID de cliente de Google tiene que verse como tal', () => {
  assert.equal(googleConfigProblem(CLIENT_ID), null);
  assert.match(googleConfigProblem('mi-cliente') ?? '', /GOOGLE_CLIENT_ID/);
  assert.match(googleConfigProblem('') ?? '', /GOOGLE_CLIENT_ID/);
  assert.throws(() => googleVerifier({ clientId: '' }));
});

test('token válido: devuelve sub y email, con las llaves de Google', async () => {
  const g = fakeGoogle();
  assert.deepEqual(await g.verify(jwt()), { uid: '110169484474386276334', email: 'ana@ejemplo.cl' });
  assert.deepEqual(g.calls, [GOOGLE_CERTS_URL]);
  // iss sin https también vale; sin email también vale
  assert.deepEqual(await g.verify(jwt({ iss: 'accounts.google.com', email: undefined, email_verified: undefined })), { uid: '110169484474386276334', email: null });
});

test('firma inválida: otra llave, token alterado o alg distinto', async () => {
  const g = fakeGoogle();
  await assert.rejects(g.verify(jwt({}, other.privateKey)), /firma/);
  const [h, p, s] = jwt().split('.');
  const forged = `${h}.${b64({ ...JSON.parse(Buffer.from(p, 'base64url').toString()), sub: '999' })}.${s}`;
  await assert.rejects(g.verify(forged), /firma/);
  await assert.rejects(g.verify(jwt({}, good.privateKey, { alg: 'none' })), /algoritmo/);
  await assert.rejects(g.verify(jwt({}, good.privateKey, { kid: 'otra' })), /llave desconocida/);
  await assert.rejects(g.verify('no-es-un-jwt'), /formato/);
});

test('emisor o audiencia ajenos', async () => {
  const g = fakeGoogle();
  await assert.rejects(g.verify(jwt({ iss: 'https://evil.example.com' })), /emisor/);
  await assert.rejects(g.verify(jwt({ aud: '999999999999-otra.apps.googleusercontent.com' })), /otra app/);
  await assert.rejects(g.verify(jwt({ aud: undefined })), /otra app/);
});

test('vencido, sin sub y email sin verificar', async () => {
  const g = fakeGoogle();
  await assert.rejects(g.verify(jwt({ exp: NOW / 1000 - 1 })), /vencido/);
  await assert.rejects(g.verify(jwt({ exp: undefined })), /vencido/);
  await assert.rejects(g.verify(jwt({ sub: undefined })), /id de usuario/);
  await assert.rejects(g.verify(jwt({ email_verified: false })), /email/);
});

test('las llaves quedan en memoria según Cache-Control y se releen al vencer o con un kid nuevo', async () => {
  const g = fakeGoogle({ cache: 'public, max-age=600' });
  await g.verify(jwt());
  await g.verify(jwt());
  assert.equal(g.calls.length, 1, 'segunda vez: de la memoria');
  g.state.now += 601_000;
  g.state.keys = [jwk(good.publicKey, 'k1')];
  await g.verify(jwt({ exp: g.state.now / 1000 + 3600 }));
  assert.equal(g.calls.length, 2, 'vencida la caché: se vuelve a pedir');
  // Google rotó la llave antes de vencer la caché: kid desconocido → relee (pasados 30 s)
  g.state.now += 31_000;
  g.state.keys = [jwk(other.publicKey, 'k2')];
  assert.equal((await g.verify(jwt({ exp: g.state.now / 1000 + 3600 }, other.privateKey, { kid: 'k2' }))).uid, '110169484474386276334');
  assert.equal(g.calls.length, 3);
});

test('Google no responde: ProviderUnavailable, sin filtrar el token ni la URL', async () => {
  for (const g of [fakeGoogle({ fail: true }), fakeGoogle({ status: 503 }), fakeGoogle({ keys: [] })]) {
    const token = jwt();
    const err = await g.verify(token).catch((e: unknown) => e);
    assert.ok(err instanceof ProviderUnavailable);
    assert.ok(!String((err as Error).message).includes(token) && !(err as Error).message.includes('eyJsecreto') && !(err as Error).message.includes('http'));
  }
});
