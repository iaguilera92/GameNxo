/**
 * (09-12-2026) PRUEBA DEL INICIO DE SESIÓN CONTRA LA BD REAL:  npm run auth:check   (desde backend/)
 * Crea una cuenta de invitado de prueba, vuelve a entrar con su secreto, vincula una llave falsa de Facebook, entra con ella, cierra
 * sesión y al final BORRA esa cuenta (con sus llaves y sesiones). No toca ninguna otra cuenta.
 */
import assert from 'node:assert/strict';
import { CONFIG } from '../src/config/env.js';
import { createDb } from '../src/db/supabase.js';
import { SupabaseAccountStore } from '../src/auth/accountStore.js';
import { AuthService } from '../src/auth/authService.js';

const db = createDb(CONFIG);
if (!db) throw new Error('Falta SUPABASE_URL / SUPABASE_SECRET_KEY en backend/.env');
const store = new SupabaseAccountStore(db);
const svc = new AuthService(store);
const fakeUid = `prueba-auth-check-${Date.now()}`;

const g = await svc.guest(undefined, 'auth-check');
console.log(`1. invitado creado: cuenta #${g.account.numero}`);
try {
  const again = await svc.guest(g.guestSecret, 'auth-check');
  assert.equal(again.account.id, g.account.id);
  console.log('2. vuelve a entrar con su secreto a la misma cuenta');
  const me = await svc.link(again.token, 'facebook', fakeUid);
  assert.deepEqual(me.keys.map((k) => k.proveedor), ['guest', 'facebook']);
  console.log('3. vinculó Facebook (llave de prueba) a su misma cuenta');
  const fb = await svc.login('facebook', fakeUid, null, 'auth-check');
  assert.equal(fb.account.id, g.account.id);
  console.log('4. entra con Facebook a la misma cuenta');
  await svc.logout(fb.token);
  await assert.rejects(svc.authenticate(fb.token), { message: 'sesion_invalida' });
  console.log('5. cerrar sesión la revoca');
  const rows = await db.select<{ token_hash: string }>('sesiones', `select=token_hash&usuario_id=eq.${g.account.id}`);
  assert.ok(rows.length === 3 && rows.every((r) => /^[0-9a-f]{64}$/.test(r.token_hash)) && !rows.some((r) => r.token_hash === fb.token));
  console.log('6. en la BD solo hay hashes de las sesiones');
} finally {
  await store.deleteAccount(g.account.id);
  const left = await db.select('usuarios_identidades', `select=id&usuario_id=eq.${g.account.id}`);
  console.log(left.length ? 'AVISO: quedaron llaves de la cuenta de prueba' : `7. cuenta de prueba #${g.account.numero} borrada (con sus llaves y sesiones)`);
}
console.log('\nInicio de sesión OK contra la BD real.');
