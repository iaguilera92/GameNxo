/**
 * (09-12-2026, usuario) CUENTAS, LLAVES Y SESIONES en la BD (tablas usuarios, usuarios_identidades y sesiones de RacketsFuryBD.sql).
 * AccountStore es lo único que el inicio de sesión necesita de la BD: SupabaseAccountStore la usa de verdad y las pruebas usan una en
 * memoria con la misma forma. Ver src/auth/authService.ts.
 */
import { DbError, eq, type SupabaseDb } from '../db/supabase.js';
import type { AccountOrigin } from './origin.js';

export type Provider = 'guest' | 'playgames' | 'facebook' | 'google' | 'apple';

/** lo que se muestra de una cuenta (también en la pantalla de "dos cuentas que chocan") */
export type AccountSummary = { id: string; numero: number; nombre: string; nivel: number; monedas: number; dinero: number };
export type Identity = { proveedor: Provider; proveedor_uid: string; usuario_id: string; email: string | null; vinculado_en: string };
export type Session = { id: string; usuario_id: string; vence_en: string; revocada_en: string | null; ultimo_uso: string };

/** la llave ya pertenece a una cuenta (la restricción única proveedor + proveedor_uid) */
export class DuplicateIdentity extends Error {}

export interface AccountStore {
  /** (10-12-2026) `origin`: país y plataforma donde se creó (src/auth/origin.ts) */
  createAccount(origin?: AccountOrigin): Promise<AccountSummary>;
  deleteAccount(id: string): Promise<void>;
  getAccount(id: string): Promise<AccountSummary | null>;
  touchAccount(id: string, at: string): Promise<void>;
  /** lanza DuplicateIdentity si esa llave ya es de una cuenta */
  addIdentity(usuarioId: string, proveedor: Provider, uid: string, email: string | null): Promise<void>;
  findIdentity(proveedor: Provider, uid: string): Promise<Identity | null>;
  listIdentities(usuarioId: string): Promise<Identity[]>;
  createSession(usuarioId: string, tokenHash: string, device: string | null, venceEn: string): Promise<Session>;
  findSession(tokenHash: string): Promise<Session | null>;
  touchSession(id: string, at: string, venceEn: string): Promise<void>;
  revokeSession(id: string, at: string): Promise<void>;
}

const SUMMARY = 'id,numero,nombre,nivel,monedas,dinero';
const IDENTITY = 'proveedor,proveedor_uid,usuario_id,email,vinculado_en';
const SESSION = 'id,usuario_id,vence_en,revocada_en,ultimo_uso';

export class SupabaseAccountStore implements AccountStore {
  constructor(private readonly db: SupabaseDb) {}

  async createAccount(origin?: AccountOrigin) {
    const [row] = await this.db.insert<AccountSummary>('usuarios', origin ?? {}, SUMMARY);
    return row;
  }
  async deleteAccount(id: string) {
    await this.db.remove('usuarios', eq('id', id));
  }
  async getAccount(id: string) {
    return (await this.db.select<AccountSummary>('usuarios', `select=${SUMMARY}&${eq('id', id)}`))[0] ?? null;
  }
  async touchAccount(id: string, at: string) {
    await this.db.update('usuarios', eq('id', id), { ultimo_acceso: at }, 'id');
  }
  async addIdentity(usuarioId: string, proveedor: Provider, uid: string, email: string | null) {
    try {
      await this.db.insert('usuarios_identidades', { usuario_id: usuarioId, proveedor, proveedor_uid: uid, email }, 'id');
    } catch (e) {
      if (e instanceof DbError && e.duplicate) throw new DuplicateIdentity(proveedor);
      throw e;
    }
  }
  async findIdentity(proveedor: Provider, uid: string) {
    return (await this.db.select<Identity>('usuarios_identidades', `select=${IDENTITY}&${eq('proveedor', proveedor)}&${eq('proveedor_uid', uid)}`))[0] ?? null;
  }
  async listIdentities(usuarioId: string) {
    return this.db.select<Identity>('usuarios_identidades', `select=${IDENTITY}&${eq('usuario_id', usuarioId)}&order=vinculado_en`);
  }
  async createSession(usuarioId: string, tokenHash: string, device: string | null, venceEn: string) {
    const [row] = await this.db.insert<Session>('sesiones', { usuario_id: usuarioId, token_hash: tokenHash, dispositivo: device, vence_en: venceEn }, SESSION);
    return row;
  }
  async findSession(tokenHash: string) {
    return (await this.db.select<Session>('sesiones', `select=${SESSION}&${eq('token_hash', tokenHash)}`))[0] ?? null;
  }
  async touchSession(id: string, at: string, venceEn: string) {
    await this.db.update('sesiones', eq('id', id), { ultimo_uso: at, vence_en: venceEn }, 'id');
  }
  async revokeSession(id: string, at: string) {
    await this.db.update('sesiones', eq('id', id), { revocada_en: at }, 'id');
  }
}
