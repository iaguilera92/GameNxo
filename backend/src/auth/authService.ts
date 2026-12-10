/**
 * (09-12-2026, usuario) INICIO DE SESIÓN propio del servidor, sin contraseñas (docs/BASE-DE-DATOS.md, "Cómo se entra").
 *
 * - Una CUENTA (usuarios) con varias LLAVES (usuarios_identidades): guest, playgames, facebook, google, apple.
 * - INVITADO: el servidor crea la cuenta real al primer ingreso y le da al teléfono un SECRETO de invitado (256 bits al azar). En la BD
 *   queda solo su hash (proveedor_uid = sha256), así que leer la BD no permite entrar. Con el secreto el teléfono vuelve a entrar si su
 *   sesión vence.
 * - VINCULAR (usuario, imprescindible): un invitado, o cualquier cuenta, agrega otra llave (Facebook, Play Games…) a SU MISMA cuenta y
 *   conserva todo. Si esa llave ya es de OTRA cuenta no se mezclan: se devuelven las dos para que el jugador elija (paso 4 del plan).
 * - SESIÓN: token al azar de 256 bits; en la BD solo su hash. Vence a los 90 días sin uso y cada uso la extiende (se escribe a lo más
 *   una vez por hora, para no saturar la BD). Cerrar sesión la revoca.
 * La identidad de Facebook / Google / Apple / Play Games la comprueba el servidor con ese servicio ANTES de llamar a link/login (verifiers).
 */
import { createHash, randomBytes } from 'node:crypto';
import { DuplicateIdentity, type AccountStore, type AccountSummary, type Provider } from './accountStore.js';
import { accountOrigin, type OriginHints } from './origin.js';

export const SESSION_DAYS = 90;
const DAY = 86_400_000;
const TOUCH_EVERY_MS = 3_600_000;
/** formato de un token / secreto: 32 bytes en base64url */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const newSecret = () => randomBytes(32).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export type AuthErrorCode = 'sesion_invalida' | 'invitado_desconocido' | 'llave_de_otra_cuenta' | 'llave_ya_vinculada' | 'datos_invalidos';
export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode, readonly extra: Record<string, unknown> = {}) {
    super(code);
  }
}

export type LoginResult = { token: string; expiresAt: string; account: AccountSummary; guestSecret?: string; created: boolean };

/** texto del dispositivo ("Android 14 · Pixel 7"): corto y sin caracteres de control */
function cleanDevice(d: unknown): string | null {
  if (typeof d !== 'string') return null;
  const t = d.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 60);
  return t || null;
}

export class AuthService {
  constructor(private readonly store: AccountStore, private readonly now: () => number = Date.now) {}

  private iso(ms = this.now()) {
    return new Date(ms).toISOString();
  }

  private async openSession(account: AccountSummary, device: unknown): Promise<{ token: string; expiresAt: string }> {
    const token = newSecret();
    const expiresAt = this.iso(this.now() + SESSION_DAYS * DAY);
    await this.store.createSession(account.id, sha256(token), cleanDevice(device), expiresAt);
    await this.store.touchAccount(account.id, this.iso());
    return { token, expiresAt };
  }

  /** INVITADO: sin secreto crea una cuenta nueva (y devuelve su secreto, una sola vez); con secreto vuelve a entrar a la suya */
  async guest(guestSecret: unknown, device?: unknown, where?: OriginHints): Promise<LoginResult> {
    if (guestSecret !== undefined && guestSecret !== null) {
      if (typeof guestSecret !== 'string' || !TOKEN.test(guestSecret)) throw new AuthError('datos_invalidos');
      const id = await this.store.findIdentity('guest', sha256(guestSecret));
      const account = id && (await this.store.getAccount(id.usuario_id));
      if (!account) throw new AuthError('invitado_desconocido');
      return { ...(await this.openSession(account, device)), account, created: false };
    }
    const account = await this.store.createAccount(accountOrigin(device, where));
    const secret = newSecret();
    try {
      await this.store.addIdentity(account.id, 'guest', sha256(secret), null);
    } catch (e) {
      await this.store.deleteAccount(account.id).catch(() => undefined); // no deja una cuenta sin llave
      throw e;
    }
    return { ...(await this.openSession(account, device)), account, guestSecret: secret, created: true };
  }

  /** la cuenta dueña de un token de sesión (o AuthError sesion_invalida). Extiende la sesión a lo más una vez por hora */
  async authenticate(token: unknown): Promise<{ account: AccountSummary; sessionId: string }> {
    if (typeof token !== 'string' || !TOKEN.test(token)) throw new AuthError('sesion_invalida');
    const s = await this.store.findSession(sha256(token));
    const now = this.now();
    if (!s || s.revocada_en || Date.parse(s.vence_en) <= now) throw new AuthError('sesion_invalida');
    const account = await this.store.getAccount(s.usuario_id);
    if (!account) throw new AuthError('sesion_invalida');
    if (now - Date.parse(s.ultimo_uso) >= TOUCH_EVERY_MS) {
      await this.store.touchSession(s.id, this.iso(now), this.iso(now + SESSION_DAYS * DAY));
      await this.store.touchAccount(account.id, this.iso(now));
    }
    return { account, sessionId: s.id };
  }

  /** la cuenta y sus llaves (sin los uid: el teléfono solo necesita saber qué tiene vinculado) */
  async me(token: unknown) {
    const { account } = await this.authenticate(token);
    const keys = (await this.store.listIdentities(account.id)).map((i) => ({ proveedor: i.proveedor, email: i.email, vinculado_en: i.vinculado_en }));
    return { account, keys };
  }

  /**
   * (10-12-2026, usuario, cambio 838) BORRAR LA CUENTA (lo exige Google Play): borra la fila de `usuarios` y, en cascada, TODO lo del
   * jugador (progreso, ítems, ligas, pase, amigos, sesiones, llaves de Google / Facebook). Las compras con dinero real (`transacciones`)
   * quedan sin dueño (usuario_id null) por contabilidad. Devuelve el id borrado.
   */
  async deleteMe(token: unknown): Promise<string> {
    const { account } = await this.authenticate(token);
    await this.store.deleteAccount(account.id);
    return account.id;
  }

  async logout(token: unknown): Promise<void> {
    const { sessionId } = await this.authenticate(token);
    await this.store.revokeSession(sessionId, this.iso());
  }

  /**
   * VINCULAR una llave YA COMPROBADA con su servicio a la cuenta de la sesión. Misma cuenta → ya estaba; otra cuenta → no se mezclan
   * (AuthError llave_de_otra_cuenta con las dos cuentas para que el jugador elija).
   */
  async link(token: unknown, proveedor: Exclude<Provider, 'guest'>, uid: string, email: string | null = null) {
    const { account } = await this.authenticate(token);
    const owner = await this.store.findIdentity(proveedor, uid);
    if (owner) {
      if (owner.usuario_id === account.id) throw new AuthError('llave_ya_vinculada');
      throw new AuthError('llave_de_otra_cuenta', { proveedor, actual: account, otra: await this.store.getAccount(owner.usuario_id) });
    }
    try {
      await this.store.addIdentity(account.id, proveedor, uid, email);
    } catch (e) {
      if (e instanceof DuplicateIdentity) throw new AuthError('llave_de_otra_cuenta', { proveedor, actual: account });
      throw e;
    }
    return this.me(token);
  }

  /** ENTRAR con una llave ya comprobada (Play Games, Facebook…): su cuenta, o una nueva con esa llave si nadie la tiene */
  async login(proveedor: Exclude<Provider, 'guest'>, uid: string, email: string | null, device?: unknown, where?: OriginHints): Promise<LoginResult> {
    const owner = await this.store.findIdentity(proveedor, uid);
    const existing = owner && (await this.store.getAccount(owner.usuario_id));
    if (existing) return { ...(await this.openSession(existing, device)), account: existing, created: false };
    const account = await this.store.createAccount(accountOrigin(device, where));
    try {
      await this.store.addIdentity(account.id, proveedor, uid, email);
    } catch (e) {
      await this.store.deleteAccount(account.id).catch(() => undefined);
      throw e;
    }
    return { ...(await this.openSession(account, device)), account, created: true };
  }
}
