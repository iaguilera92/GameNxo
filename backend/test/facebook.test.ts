// Pruebas de FACEBOOK LOGIN (src/auth/facebook.ts) y del flujo vincular / entrar desde otro teléfono / cuentas que chocan, con una BD en
// memoria y un Meta falso: no habla con Supabase ni con Facebook. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { AuthService } from '../src/auth/authService.js';
import { DuplicateIdentity, type AccountStore, type AccountSummary, type Identity, type Provider, type Session } from '../src/auth/accountStore.js';
import { authRouter, type Verifiers } from '../src/api/authRoutes.js';
import { ProviderUnavailable, facebookConfigProblem, facebookVerifier } from '../src/auth/facebook.js';

const APP_ID = '1234567890';
const SECRET = 'abcdef0123456789abcdef0123456789';
const NOW = Date.UTC(2026, 11, 10, 15);
const TOKEN_ANA = 'EAAtokenDeAna0000000000000000';
const TOKEN_BETO = 'EAAtokenDeBeto000000000000000';

/** Meta falso: tokens conocidos → su usuario; anota cada URL pedida */
function fakeMeta(over: Partial<Record<string, unknown>> = {}, status = 200) {
  const urls: string[] = [];
  const users: Record<string, { id: string; email?: string }> = { [TOKEN_ANA]: { id: '1001', email: 'ana@ejemplo.cl' }, [TOKEN_BETO]: { id: '1002' } };
  const fetchImpl = async (url: string) => {
    urls.push(url);
    const u = new URL(url);
    if (status >= 500) return { ok: false, status, json: async () => ({}) };
    if (u.pathname.endsWith('/debug_token')) {
      const who = users[u.searchParams.get('input_token') ?? ''];
      const ok = u.searchParams.get('access_token') === `${APP_ID}|${SECRET}`;
      const data = who && ok ? { is_valid: true, app_id: APP_ID, type: 'USER', user_id: who.id, expires_at: NOW / 1000 + 3600, ...over } : { is_valid: false };
      return { ok: true, status: 200, json: async () => ({ data }) };
    }
    const tok = u.searchParams.get('access_token') ?? '';
    const proofOk = u.searchParams.get('appsecret_proof') === createHmac('sha256', SECRET).update(tok).digest('hex');
    const who = users[tok];
    return { ok: !!who && proofOk, status: who && proofOk ? 200 : 400, json: async () => (who && proofOk ? who : {}) };
  };
  return { urls, verify: facebookVerifier({ appId: APP_ID, appSecret: SECRET, fetchImpl, now: () => NOW }) };
}

test('configuración: id numérico y secreto de 32 hex', () => {
  assert.equal(facebookConfigProblem(APP_ID, SECRET), null);
  assert.match(facebookConfigProblem('mi-app', SECRET) ?? '', /FACEBOOK_APP_ID/);
  assert.match(facebookConfigProblem(APP_ID, 'corto') ?? '', /FACEBOOK_APP_SECRET/);
  assert.throws(() => facebookVerifier({ appId: '', appSecret: '' }));
});

test('verificador: token válido de NUESTRA app → id fijo y email (con appsecret_proof)', async () => {
  const { verify, urls } = fakeMeta();
  assert.deepEqual(await verify(TOKEN_ANA), { uid: '1001', email: 'ana@ejemplo.cl' });
  assert.deepEqual(await verify(TOKEN_BETO), { uid: '1002', email: null });
  assert.ok(urls.every((u) => u.startsWith('https://graph.facebook.com/')));
});

test('verificador: rechaza token inválido, de otra app, vencido o que no es de usuario', async () => {
  await assert.rejects(fakeMeta().verify('EAAtokenQueNoExiste000000000'));
  await assert.rejects(fakeMeta({ app_id: '999' }).verify(TOKEN_ANA), /otra app/);
  await assert.rejects(fakeMeta({ expires_at: NOW / 1000 - 1 }).verify(TOKEN_ANA), /vencido/);
  await assert.rejects(fakeMeta({ type: 'PAGE' }).verify(TOKEN_ANA), /usuario/);
  await assert.rejects(fakeMeta().verify('con espacios y "comillas"'), /formato/);
});

test('verificador: Meta caído → ProviderUnavailable, sin el secreto ni el token en el error', async () => {
  const { verify } = fakeMeta({}, 503);
  await assert.rejects(verify(TOKEN_ANA), (e: unknown) => e instanceof ProviderUnavailable && !String(e).includes(SECRET) && !String(e).includes(TOKEN_ANA));
  const down = facebookVerifier({ appId: APP_ID, appSecret: SECRET, fetchImpl: async () => { throw new Error(`fallo en ...access_token=${APP_ID}|${SECRET}`); } });
  await assert.rejects(down(TOKEN_ANA), (e: unknown) => e instanceof ProviderUnavailable && !String(e).includes(SECRET));
});

// ------------------------------------------------------------------ flujo completo por las rutas (BD en memoria)
class MemoryStore implements AccountStore {
  accounts = new Map<string, AccountSummary>();
  identities: Identity[] = [];
  sessions = new Map<string, Session & { token_hash: string }>();
  private numero = 111;
  async createAccount() {
    const a = { id: randomUUID(), numero: this.numero++, nombre: '', nivel: 1, monedas: 0, dinero: 0 };
    this.accounts.set(a.id, a);
    return { ...a };
  }
  async deleteAccount(id: string) {
    this.accounts.delete(id);
  }
  async getAccount(id: string) {
    const a = this.accounts.get(id);
    return a ? { ...a } : null;
  }
  async touchAccount() {}
  async addIdentity(usuarioId: string, proveedor: Provider, uid: string, email: string | null) {
    if (this.identities.some((i) => i.proveedor === proveedor && i.proveedor_uid === uid)) throw new DuplicateIdentity(proveedor);
    this.identities.push({ usuario_id: usuarioId, proveedor, proveedor_uid: uid, email, vinculado_en: new Date().toISOString() });
  }
  async findIdentity(proveedor: Provider, uid: string) {
    return this.identities.find((i) => i.proveedor === proveedor && i.proveedor_uid === uid) ?? null;
  }
  async listIdentities(usuarioId: string) {
    return this.identities.filter((i) => i.usuario_id === usuarioId);
  }
  async createSession(usuarioId: string, tokenHash: string, _d: string | null, venceEn: string) {
    const s = { id: randomUUID(), usuario_id: usuarioId, token_hash: tokenHash, vence_en: venceEn, revocada_en: null, ultimo_uso: new Date().toISOString() };
    this.sessions.set(s.id, s);
    return { ...s };
  }
  async findSession(tokenHash: string) {
    return [...this.sessions.values()].find((s) => s.token_hash === tokenHash) ?? null;
  }
  async touchSession() {}
  async revokeSession(id: string, at: string) {
    this.sessions.get(id)!.revocada_en = at;
  }
}

async function serve(verifiers: Verifiers) {
  const store = new MemoryStore();
  const app = express();
  app.use('/api/auth', authRouter(() => new AuthService(store), verifiers, { perMinute: 1000, newGuestsPerHour: 1000 }));
  const http = createServer(app);
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}/api/auth`;
  const call = async (method: string, path: string, body?: unknown, token?: string) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: res.status, body: (await res.json()) as Record<string, any> };
  };
  return { store, call, close: () => http.close() };
}

test('vincular Facebook al INVITADO: misma cuenta (id y número), entra desde otro teléfono y vuelve a la misma', async () => {
  const s = await serve({ facebook: fakeMeta().verify });
  try {
    const g = await s.call('POST', '/guest', { device: 'android' });
    const guest = g.body.account as AccountSummary;
    const link = await s.call('POST', '/link', { provider: 'facebook', proof: TOKEN_ANA }, g.body.token);
    assert.equal(link.status, 200);
    assert.equal(link.body.account.id, guest.id, 'la cuenta no cambia al vincular');
    assert.deepEqual(link.body.keys.map((k: { proveedor: string }) => k.proveedor).sort(), ['facebook', 'guest']);
    assert.equal(link.body.keys.find((k: { proveedor: string }) => k.proveedor === 'facebook').email, 'ana@ejemplo.cl');
    // otra vez la misma llave: ya vinculada
    assert.equal((await s.call('POST', '/link', { provider: 'facebook', proof: TOKEN_ANA }, g.body.token)).body.error, 'llave_ya_vinculada');
    // OTRO TELÉFONO: entra con Facebook → la misma cuenta, sesión nueva; el invitado del teléfono 1 sigue entrando también
    const other = await s.call('POST', '/login', { provider: 'facebook', proof: TOKEN_ANA, device: 'android' });
    assert.equal(other.status, 200);
    assert.equal(other.body.account.id, guest.id);
    assert.equal(other.body.created, false);
    assert.notEqual(other.body.token, g.body.token);
    assert.equal((await s.call('POST', '/guest', { guestSecret: g.body.guestSecret })).body.account.id, guest.id);
    assert.equal(s.store.accounts.size, 1, 'no se creó otra cuenta');
  } finally {
    s.close();
  }
});

test('cuentas que chocan: el Facebook ya es de otra cuenta → 409 con las dos y no se mezclan ni se borran', async () => {
  const s = await serve({ facebook: fakeMeta().verify });
  try {
    const a = await s.call('POST', '/guest', {});
    await s.call('POST', '/link', { provider: 'facebook', proof: TOKEN_ANA }, a.body.token);
    const b = await s.call('POST', '/guest', {}); // el mismo jugador, otro teléfono, como invitado
    const clash = await s.call('POST', '/link', { provider: 'facebook', proof: TOKEN_ANA }, b.body.token);
    assert.equal(clash.status, 409);
    assert.equal(clash.body.error, 'llave_de_otra_cuenta');
    assert.equal(clash.body.actual.id, b.body.account.id);
    assert.equal(clash.body.otra.id, a.body.account.id);
    assert.equal(s.store.accounts.size, 2, 'se conservan las dos');
    assert.equal(s.store.identities.filter((i) => i.proveedor === 'facebook').length, 1);
    // elegir la otra = entrar con Facebook: la cuenta A; la B sigue con su invitado
    assert.equal((await s.call('POST', '/login', { provider: 'facebook', proof: TOKEN_ANA })).body.account.id, a.body.account.id);
    assert.equal((await s.call('POST', '/guest', { guestSecret: b.body.guestSecret })).body.account.id, b.body.account.id);
  } finally {
    s.close();
  }
});

test('comprobante malo 401, Meta caído 503, sin configurar 501; nunca vincula sin verificar', async () => {
  const s = await serve({ facebook: fakeMeta().verify });
  const down = await serve({ facebook: fakeMeta({}, 502).verify });
  const off = await serve({});
  try {
    const g = await s.call('POST', '/guest', {});
    const bad = await s.call('POST', '/link', { provider: 'facebook', proof: 'EAAtokenFalso00000000000000000' }, g.body.token);
    assert.deepEqual([bad.status, bad.body.error], [401, 'prueba_invalida']);
    assert.equal(s.store.identities.length, 1, 'solo la llave de invitado');
    assert.equal((await s.call('POST', '/link', { provider: 'facebook', proof: TOKEN_ANA }, 'sin-sesion')).status, 401);
    const g2 = await down.call('POST', '/guest', {});
    const r503 = await down.call('POST', '/link', { provider: 'facebook', proof: TOKEN_ANA }, g2.body.token);
    assert.deepEqual([r503.status, r503.body.error], [503, 'proveedor_sin_respuesta']);
    const g3 = await off.call('POST', '/guest', {});
    const r501 = await off.call('POST', '/link', { provider: 'facebook', proof: TOKEN_ANA }, g3.body.token);
    assert.deepEqual([r501.status, r501.body.error], [501, 'proveedor_no_disponible']);
  } finally {
    s.close();
    down.close();
    off.close();
  }
});
