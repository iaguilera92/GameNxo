// Pruebas del INICIO DE SESIÓN (src/auth/authService.ts y src/api/authRoutes.ts) con una BD en memoria: no habla con Supabase. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { AuthService, SESSION_DAYS, sha256 } from '../src/auth/authService.js';
import { DuplicateIdentity, type AccountStore, type AccountSummary, type Identity, type Provider, type Session } from '../src/auth/accountStore.js';
import { authRouter } from '../src/api/authRoutes.js';
import { RateLimiter } from '../src/auth/rateLimit.js';
import { accountOrigin, type AccountOrigin } from '../src/auth/origin.js';

class MemoryStore implements AccountStore {
  accounts = new Map<string, AccountSummary>();
  identities: Identity[] = [];
  sessions = new Map<string, Session & { token_hash: string }>();
  writes = 0;
  private numero = 111;
  origins = new Map<string, AccountOrigin | undefined>();
  async createAccount(origin?: AccountOrigin) {
    const a = { id: randomUUID(), numero: this.numero++, nombre: '', nivel: 1, monedas: 0, dinero: 0 };
    this.accounts.set(a.id, a);
    this.origins.set(a.id, origin);
    return { ...a };
  }
  async deleteAccount(id: string) {
    this.accounts.delete(id);
    this.identities = this.identities.filter((i) => i.usuario_id !== id);
  }
  async getAccount(id: string) {
    const a = this.accounts.get(id);
    return a ? { ...a } : null;
  }
  async touchAccount() {
    this.writes++;
  }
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
    const s = { id: randomUUID(), usuario_id: usuarioId, token_hash: tokenHash, vence_en: venceEn, revocada_en: null, ultimo_uso: new Date(0).toISOString() };
    s.ultimo_uso = new Date(Date.parse(venceEn) - SESSION_DAYS * 86_400_000).toISOString();
    this.sessions.set(s.id, s);
    return { ...s };
  }
  async findSession(tokenHash: string) {
    return [...this.sessions.values()].find((s) => s.token_hash === tokenHash) ?? null;
  }
  async touchSession(id: string, at: string, venceEn: string) {
    this.writes++;
    Object.assign(this.sessions.get(id)!, { ultimo_uso: at, vence_en: venceEn });
  }
  async revokeSession(id: string, at: string) {
    this.sessions.get(id)!.revocada_en = at;
  }
}

const T0 = Date.UTC(2026, 11, 9, 15);
const H = 3_600_000;
function setup() {
  const clock = { t: T0 };
  const store = new MemoryStore();
  return { clock, store, svc: new AuthService(store, () => clock.t) };
}

test('invitado nuevo: cuenta real, secreto y sesión; en la BD solo los hashes', async () => {
  const { store, svc } = setup();
  const r = await svc.guest(undefined, 'Android 14 · Pixel');
  assert.ok(r.created && r.guestSecret && r.token);
  assert.equal(r.account.numero, 111);
  assert.equal(store.identities[0].proveedor, 'guest');
  assert.equal(store.identities[0].proveedor_uid, sha256(r.guestSecret!));
  const s = [...store.sessions.values()][0];
  assert.equal(s.token_hash, sha256(r.token));
  assert.ok(!JSON.stringify([...store.sessions.values(), ...store.identities]).includes(r.token), 'el token no se guarda');
  assert.ok(!JSON.stringify(store.identities).includes(r.guestSecret!), 'el secreto no se guarda');
  assert.equal(Date.parse(r.expiresAt), T0 + SESSION_DAYS * 24 * H);
});

test('país y plataforma: se guardan al CREAR la cuenta; la zona horaria manda sobre el idioma; lo inválido queda en null', async () => {
  // navegador en español de España jugando en Chile: manda la zona horaria
  assert.deepEqual(accountOrigin('web', { region: 'ES', timezone: 'America/Santiago' }), { plataforma: 'web', pais_codigo: 'CL', pais: 'Chile' });
  assert.equal(accountOrigin('android', { timezone: 'America/Buenos_Aires' }).pais, 'Argentina'); // alias viejo de algunos navegadores
  assert.equal(accountOrigin('android', { timezone: 'Chile/Continental' }).pais_codigo, 'CL');
  // sin zona horaria útil (UTC, inventada, muy larga): el país del idioma
  assert.deepEqual(accountOrigin('ios', { region: 'ar', timezone: 'UTC' }), { plataforma: 'ios', pais_codigo: 'AR', pais: 'Argentina' });
  assert.equal(accountOrigin('web', { region: 'PE', timezone: 'Marte/Base' }).pais, 'Perú');
  assert.equal(accountOrigin('web', { region: 'PE', timezone: 'x'.repeat(65) }).pais, 'Perú');
  assert.deepEqual(accountOrigin('Android 14', { region: 'XYZ' }), { plataforma: null, pais_codigo: null, pais: null });
  assert.deepEqual(accountOrigin('web', { region: 'ZZ' }), { plataforma: 'web', pais_codigo: null, pais: null });
  assert.deepEqual(accountOrigin(undefined, { region: 42, timezone: 7 }), { plataforma: null, pais_codigo: null, pais: null });
  const { store, svc } = setup();
  const g = await svc.guest(undefined, 'web', { region: 'MX' });
  assert.deepEqual(store.origins.get(g.account.id), { plataforma: 'web', pais_codigo: 'MX', pais: 'México' });
  const again = await svc.guest(g.guestSecret, 'android', { timezone: 'America/Santiago' }); // volver a entrar no cambia de dónde se creó
  assert.equal(again.account.id, g.account.id);
  assert.equal(store.origins.size, 1);
  const fb = await svc.login('facebook', 'fb-9', null, 'ios', { timezone: 'America/Lima' });
  assert.equal(store.origins.get(fb.account.id)?.pais, 'Perú');
});

test('el invitado vuelve a entrar con su secreto a la MISMA cuenta; un secreto ajeno o mal formado no entra', async () => {
  const { svc } = setup();
  const first = await svc.guest(undefined);
  const again = await svc.guest(first.guestSecret);
  assert.equal(again.account.id, first.account.id);
  assert.equal(again.created, false);
  assert.equal(again.guestSecret, undefined);
  assert.notEqual(again.token, first.token);
  await assert.rejects(svc.guest('x'.repeat(43)), { message: 'invitado_desconocido' });
  await assert.rejects(svc.guest('corto'), { message: 'datos_invalidos' });
});

test('sesión: válida, vence a los 90 días sin uso, se extiende al usarla (máx. una escritura por hora) y cerrar sesión la revoca', async () => {
  const { clock, store, svc } = setup();
  const { token, account } = await svc.guest(undefined);
  assert.equal((await svc.authenticate(token)).account.id, account.id);
  const w = store.writes;
  await svc.authenticate(token);
  assert.equal(store.writes, w, 'dentro de la hora no escribe');
  clock.t += 2 * H;
  await svc.authenticate(token);
  assert.ok(store.writes > w, 'pasada la hora extiende la sesión');
  clock.t += (SESSION_DAYS - 1) * 24 * H;
  await svc.authenticate(token); // aún vigente: se extendió
  clock.t += (SESSION_DAYS + 1) * 24 * H;
  await assert.rejects(svc.authenticate(token), { message: 'sesion_invalida' });

  const other = await svc.guest(undefined);
  await svc.logout(other.token);
  await assert.rejects(svc.authenticate(other.token), { message: 'sesion_invalida' });
  await assert.rejects(svc.authenticate('a'.repeat(43)), { message: 'sesion_invalida' });
  await assert.rejects(svc.authenticate(undefined), { message: 'sesion_invalida' });
});

test('VINCULAR: el invitado agrega Facebook a SU cuenta y después entra con Facebook a la misma, con todo', async () => {
  const { store, svc } = setup();
  const g = await svc.guest(undefined);
  store.accounts.get(g.account.id)!.monedas = 500;
  const me = await svc.link(g.token, 'facebook', 'fb-123', 'jugador@correo.cl');
  assert.deepEqual(me.keys.map((k) => k.proveedor), ['guest', 'facebook']);
  const fb = await svc.login('facebook', 'fb-123', null);
  assert.equal(fb.account.id, g.account.id);
  assert.equal(fb.account.monedas, 500);
  assert.equal(fb.created, false);
  // y puede sumar más llaves de respaldo
  await svc.link(fb.token, 'playgames', 'pg-9');
  assert.equal((await svc.me(fb.token)).keys.length, 3);
  await assert.rejects(svc.link(fb.token, 'playgames', 'pg-9'), { message: 'llave_ya_vinculada' });
});

test('VINCULAR una llave que ya es de OTRA cuenta: no se mezclan, devuelve las dos para elegir', async () => {
  const { svc } = setup();
  const conPlayGames = await svc.login('playgames', 'pg-1', null); // jugó con Play Games en otro celular
  const invitado = await svc.guest(undefined);
  await assert.rejects(svc.link(invitado.token, 'playgames', 'pg-1'), (e: { code: string; extra: { actual: AccountSummary; otra: AccountSummary } }) => {
    assert.equal(e.code, 'llave_de_otra_cuenta');
    assert.equal(e.extra.actual.id, invitado.account.id);
    assert.equal(e.extra.otra.id, conPlayGames.account.id);
    return true;
  });
  assert.equal((await svc.me(invitado.token)).keys.length, 1, 'el invitado sigue solo con su llave');
});

test('ENTRAR con una llave nueva crea su cuenta', async () => {
  const { svc } = setup();
  const r = await svc.login('google', 'g-1', 'a@b.cl', 'iPhone');
  assert.ok(r.created && !r.guestSecret);
  assert.deepEqual((await svc.me(r.token)).keys.map((k) => [k.proveedor, k.email]), [['google', 'a@b.cl']]);
});

test('límite de intentos por ventana', () => {
  const t = { now: 0 };
  const rl = new RateLimiter(2, 1000, () => t.now);
  assert.ok(rl.take('ip') && rl.take('ip'));
  assert.equal(rl.take('ip'), false);
  assert.ok(rl.take('otra-ip'));
  t.now = 1000;
  assert.ok(rl.take('ip'));
});

async function server(svc: AuthService | null, limits = { perMinute: 100, newGuestsPerHour: 100 }) {
  const app = express();
  app.use('/api/auth', authRouter(() => svc, { facebook: async (proof) => (proof === 'ok-fb' ? { uid: 'fb-77', email: null } : Promise.reject(new Error('no'))) }, limits));
  const http = createServer(app);
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(http.address() as AddressInfo).port}/api/auth`;
  const call = async (method: string, path: string, body?: unknown, token?: string) => {
    const res = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  };
  return { call, close: () => new Promise((r) => http.close(r)) };
}

test('rutas: invitado, me, vincular Facebook, entrar con Facebook, cerrar sesión', async () => {
  const { svc } = setup();
  const s = await server(svc);
  try {
    const g = await s.call('POST', '/guest', { device: 'Android' });
    assert.equal(g.status, 200);
    const token = g.body.token as string;
    assert.equal((await s.call('GET', '/me', undefined, token)).status, 200);
    assert.equal((await s.call('GET', '/me')).status, 401);
    assert.equal((await s.call('POST', '/link', { provider: 'facebook', proof: 'malo' }, token)).body.error, 'prueba_invalida');
    assert.equal((await s.call('POST', '/link', { provider: 'apple', proof: 'x' }, token)).status, 501, 'Apple aún sin verificador');
    assert.equal((await s.call('POST', '/link', { provider: 'otro', proof: 'x' }, token)).status, 400);
    assert.equal((await s.call('POST', '/link', { provider: 'facebook', proof: 'ok-fb' })).status, 401, 'sin sesión no vincula');
    const linked = await s.call('POST', '/link', { provider: 'facebook', proof: 'ok-fb' }, token);
    assert.equal(linked.status, 200);
    const fb = await s.call('POST', '/login', { provider: 'facebook', proof: 'ok-fb' });
    assert.equal((fb.body.account as AccountSummary).id, (g.body.account as AccountSummary).id);
    assert.equal((await s.call('POST', '/logout', undefined, token)).status, 200);
    assert.equal((await s.call('GET', '/me', undefined, token)).status, 401);
  } finally {
    await s.close();
  }
});

test('rutas: sin BD 503; límite de cuentas de invitado nuevas por IP', async () => {
  const none = await server(null);
  try {
    assert.equal((await none.call('POST', '/guest', {})).status, 503);
  } finally {
    await none.close();
  }
  const { svc } = setup();
  const s = await server(svc, { perMinute: 100, newGuestsPerHour: 2 });
  try {
    const a = await s.call('POST', '/guest', {});
    await s.call('POST', '/guest', {});
    assert.equal((await s.call('POST', '/guest', {})).status, 429);
    assert.equal((await s.call('POST', '/guest', { guestSecret: a.body.guestSecret })).status, 200, 'volver a entrar no cuenta como cuenta nueva');
  } finally {
    await s.close();
  }
});

test('(cambio 838) borrar cuenta: sin sesión no; con sesión la borra y la sesión deja de valer', async () => {
  const { svc } = setup();
  const s = await server(svc);
  try {
    const g = await s.call('POST', '/guest', { device: 'Android' });
    const token = g.body.token as string;
    assert.equal((await s.call('DELETE', '/cuenta')).status, 401);
    assert.equal((await s.call('DELETE', '/cuenta', undefined, token)).status, 200);
    assert.equal((await s.call('GET', '/me', undefined, token)).status, 401);
  } finally {
    await s.close();
  }
});
