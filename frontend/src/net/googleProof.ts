/**
 * (cambio 815) COMPROBANTE DE GOOGLE: el ID TOKEN (JWT) de Google, que el SERVIDOR verifica (backend/src/auth/google.ts). La app nunca
 * decide sola que el jugador es de Google.
 *
 * - APK: el plugin de Capacitor 6 "SocialLogin" (@capgo/capacitor-social-login 6.0.1, Credential Manager de Android). Se llama por su
 *   nombre con registerPlugin (igual que Facebook). Se inicializa con el ID de cliente WEB (VITE_GOOGLE_CLIENT_ID) para que entregue un
 *   ID token que el servidor pueda comprobar con ese mismo cliente.
 * - WEB: Google Identity Services (https://accounts.google.com/gsi/client), que se carga SOLO al abrir INICIAR SESIÓN o VINCULAR CUENTA
 *   (preloadGoogle). Primero el aviso (One Tap) de Google; si el navegador no lo muestra, un recuadro con el botón oficial de Google.
 *   Pide en Google Cloud (cliente WEB) el dominio de Netlify en "Orígenes de JavaScript autorizados".
 * El ID de cliente NO es secreto: frontend/.env y netlify.toml (VITE_GOOGLE_CLIENT_ID). Sin él los botones dicen "próximamente".
 * Ver docs/BASE-DE-DATOS.md, "Google Login".
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface SocialLoginPlugin {
  initialize(o: { google: { webClientId: string } }): Promise<void>;
  login(o: { provider: 'google'; options: Record<string, unknown> }): Promise<{ provider: 'google'; result: { idToken?: string | null } }>;
  logout?(o: { provider: 'google' }): Promise<void>;
}
const PLUGIN = 'SocialLogin';
const SocialLogin = registerPlugin<SocialLoginPlugin>(PLUGIN);

const CLIENT_ID = String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim();
const hasClientId = () => /^\d{6,}-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(CLIENT_ID);

/** ¿hay Google Login aquí? APK con el plugin, o la web, y con el ID de cliente */
export const googleAvailable = () =>
  hasClientId() && (Capacitor.isNativePlatform() ? Capacitor.isPluginAvailable(PLUGIN) : typeof window !== 'undefined');

// ---------------------------------------------------------------- WEB: Google Identity Services
interface Moment {
  isNotDisplayed(): boolean;
  isSkippedMoment(): boolean;
  isDismissedMoment(): boolean;
}
interface GisId {
  initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; auto_select?: boolean; cancel_on_tap_outside?: boolean; use_fedcm_for_prompt?: boolean }): void;
  prompt(cb?: (m: Moment) => void): void;
  cancel(): void;
  renderButton(el: HTMLElement, o: Record<string, unknown>): void;
}
type GisWindow = Window & { google?: { accounts?: { id?: GisId } } };
const GIS_URL = 'https://accounts.google.com/gsi/client';
const GIS_TIMEOUT_MS = 10_000;
const SILENT_MS = 4000;
let gis: Promise<GisId | null> | null = null;
let ready: GisId | null = null;
/** quién espera el token del callback de GIS (se inicializa una sola vez) */
let waiting: ((token: string | null) => void) | null = null;

/** Carga Google Identity Services (web; una vez). Se llama al ABRIR las pantallas con el botón de Google. */
export function preloadGoogle(): Promise<GisId | null> {
  if (Capacitor.isNativePlatform() || !hasClientId() || typeof document === 'undefined') return Promise.resolve(null);
  gis ??= new Promise<GisId | null>((resolve) => {
    const finish = (id: GisId | null) => {
      ready = id;
      resolve(id);
    };
    const timer = setTimeout(() => finish(null), GIS_TIMEOUT_MS);
    const s = document.createElement('script');
    s.src = GIS_URL;
    s.async = true;
    s.defer = true;
    s.onload = () => {
      clearTimeout(timer);
      const id = (window as GisWindow).google?.accounts?.id;
      if (!id) return finish(null);
      try {
        id.initialize({
          client_id: CLIENT_ID,
          callback: (r) => waiting?.(r?.credential ?? null),
          auto_select: true,
          cancel_on_tap_outside: false,
        });
        finish(id);
      } catch {
        finish(null);
      }
    };
    s.onerror = () => {
      clearTimeout(timer);
      finish(null); // bloqueado (extensión, sin red): el juego sigue igual
    };
    document.head.appendChild(s);
  }).then((id) => {
    if (!id) gis = null; // falló: se reintenta la próxima vez que se abra la pantalla
    return id;
  });
  return gis;
}

/** recuadro con el botón OFICIAL de Google (cuando el navegador no muestra el aviso): el jugador lo toca y entrega el token */
function buttonModal(id: GisId): Promise<string | null> {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(2,6,15,.8);display:flex;align-items:center;justify-content:center;font-family:sans-serif';
    const card = document.createElement('div');
    card.style.cssText = 'background:#0a1638;border:3px solid #38e8ff;border-radius:20px;padding:24px 28px;text-align:center;color:#fff;max-width:90vw';
    const title = document.createElement('div');
    title.textContent = 'Continúa con Google';
    title.style.cssText = 'font-size:20px;font-weight:700;margin-bottom:16px';
    const slot = document.createElement('div');
    slot.style.cssText = 'display:flex;justify-content:center;min-height:44px';
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancelar';
    cancel.style.cssText = 'margin-top:18px;background:none;border:0;color:#9fb4e0;font-size:16px;cursor:pointer;text-decoration:underline';
    card.append(title, slot, cancel);
    back.append(card);
    const done = (t: string | null) => {
      waiting = null;
      back.remove();
      resolve(t);
    };
    waiting = done;
    cancel.onclick = () => done(null);
    back.onclick = (e) => {
      if (e.target === back) done(null);
    };
    document.body.appendChild(back);
    try {
      id.renderButton(slot, { type: 'standard', theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'pill', locale: 'es', width: 280 });
    } catch {
      done(null);
    }
  });
}

async function webProof(silent: boolean): Promise<string | null> {
  // sin esperar nada antes de prompt(): el navegador solo deja abrir el aviso justo después del toque
  const id = ready ?? (await preloadGoogle());
  if (!id) return null;
  return new Promise<string | null>((resolve) => {
    let settled = false;
    const done = (t: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (waiting === done) waiting = null;
      resolve(t);
    };
    const timer = setTimeout(() => {
      if (silent) {
        id.cancel();
        done(null);
      }
    }, SILENT_MS);
    waiting = done;
    try {
      id.prompt((m) => {
        if (settled) return;
        if (m.isNotDisplayed() || m.isSkippedMoment()) {
          // el navegador no muestra el aviso (cookies, bloqueo, ya lo cerró antes): silencioso = sin token; si no, el botón oficial
          if (silent) return done(null);
          waiting = null;
          clearTimeout(timer);
          settled = true;
          void buttonModal(id).then(resolve);
        } else if (m.isDismissedMoment()) {
          setTimeout(() => done(null), 400); // cerró el aviso; si entregó el token, el callback llega antes y gana
        }
      });
    } catch {
      done(null);
    }
  });
}

// ---------------------------------------------------------------- APK: Credential Manager
let nativeInit: Promise<boolean> | null = null;
const initNative = () =>
  (nativeInit ??= SocialLogin.initialize({ google: { webClientId: CLIENT_ID } }).then(
    () => true,
    () => {
      nativeInit = null;
      return false;
    },
  ));

/**
 * ID token de Google, o null (sin Google, el jugador canceló o no hubo respuesta). `silent`: solo con la cuenta ya autorizada, sin
 * preguntar (para renovar la sesión al abrir el juego).
 */
export async function googleProof(silent = false): Promise<string | null> {
  if (!googleAvailable()) return null;
  try {
    if (!Capacitor.isNativePlatform()) return await webProof(silent);
    if (!(await initNative())) return null;
    const r = await SocialLogin.login({
      provider: 'google',
      options: silent ? { style: 'bottom', filterByAuthorizedAccounts: true, autoSelectEnabled: true } : {},
    });
    return r?.result?.idToken ?? null;
  } catch {
    return null; // canceló o el plugin falló: el juego sigue igual
  }
}
