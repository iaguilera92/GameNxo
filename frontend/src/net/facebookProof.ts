/**
 * (10-12-2026, usuario) COMPROBANTE DE FACEBOOK: el token de acceso de Facebook Login, que el SERVIDOR verifica con Meta
 * (backend/src/auth/facebook.ts). La app nunca decide sola que el jugador es de Facebook.
 *
 * - APK: el plugin nativo de Capacitor "FacebookLogin" (@capacitor-community/facebook-login 6.1.2). Se llama por su nombre con
 *   registerPlugin. El App ID y el Client Token salen de frontend/.env (VITE_FACEBOOK_APP_ID, VITE_FACEBOOK_CLIENT_TOKEN) vía
 *   android/app/build.gradle.
 * - WEB (10-12-2026, usuario: "nos sirve para probar"): el SDK de JavaScript de Facebook (connect.facebook.net), que se carga SOLO al
 *   abrir INICIAR SESIÓN o VINCULAR CUENTA (preloadFacebook), no en cada visita. Pide en Meta la plataforma "Sitio web" con el dominio
 *   de Netlify y "Inicio de sesión con el SDK de JavaScript" activado con ese dominio. Netlify necesita VITE_FACEBOOK_APP_ID.
 * Sin App ID los botones dicen "próximamente". Ver docs/BASE-DE-DATOS.md, "Facebook Login".
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface FacebookAccessToken {
  token: string;
  userId?: string;
}
interface FacebookLoginPlugin {
  login(o: { permissions: string[] }): Promise<{ accessToken: FacebookAccessToken | null }>;
  getCurrentAccessToken(): Promise<{ accessToken: FacebookAccessToken | null }>;
  logout(): Promise<void>;
}

const PLUGIN = 'FacebookLogin';
const FacebookLogin = registerPlugin<FacebookLoginPlugin>(PLUGIN);
/** permisos: solo el perfil público (id). (10-12-2026, cambio 805) sin 'email': Meta respondía "Invalid Scopes: email" (el permiso
 *  no está agregado en el caso de uso) y el servidor no lo necesita */
const PERMISSIONS = ['public_profile'];

const APP_ID = String(import.meta.env.VITE_FACEBOOK_APP_ID ?? '').trim();
const hasAppId = () => /^\d{5,}$/.test(APP_ID);

/** ¿hay Facebook Login aquí? APK con el plugin, o la web, y con el App ID de Meta */
export const facebookAvailable = () =>
  hasAppId() && (Capacitor.isNativePlatform() ? Capacitor.isPluginAvailable(PLUGIN) : typeof window !== 'undefined');

// ---------------------------------------------------------------- WEB: SDK de JavaScript de Facebook
type FbAuth = { accessToken?: string } | null | undefined;
type FbStatus = { status?: string; authResponse?: FbAuth };
interface FbSdk {
  init(o: { appId: string; version: string; cookie?: boolean; xfbml?: boolean; status?: boolean }): void;
  login(cb: (r: FbStatus) => void, o: { scope: string }): void;
  getLoginStatus(cb: (r: FbStatus) => void): void;
  getAuthResponse(): FbAuth;
  logout?(cb: () => void): void;
}
type FbWindow = Window & { FB?: FbSdk; fbAsyncInit?: () => void };

const SDK_URL = 'https://connect.facebook.net/es_LA/sdk.js';
const SDK_TIMEOUT_MS = 10_000;
let sdk: Promise<FbSdk | null> | null = null;
let ready: FbSdk | null = null;

/**
 * Carga el SDK de JavaScript (web; una vez). Se llama al ABRIR las pantallas con el botón de Facebook, para que al tocarlo el SDK ya
 * esté listo: el navegador solo deja abrir la ventana de Facebook justo después del toque.
 */
export function preloadFacebook(): Promise<FbSdk | null> {
  if (Capacitor.isNativePlatform() || !hasAppId() || typeof document === 'undefined') return Promise.resolve(null);
  sdk ??= new Promise<FbSdk | null>((resolve) => {
    const w = window as FbWindow;
    const done = (fb: FbSdk | null) => {
      ready = fb;
      resolve(fb);
    };
    const timer = setTimeout(() => done(null), SDK_TIMEOUT_MS);
    w.fbAsyncInit = () => {
      clearTimeout(timer);
      try {
        w.FB!.init({ appId: APP_ID, version: 'v21.0', cookie: false, xfbml: false, status: true });
        done(w.FB!);
      } catch {
        done(null);
      }
    };
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.async = true;
    s.defer = true;
    s.crossOrigin = 'anonymous';
    s.onerror = () => {
      clearTimeout(timer);
      done(null); // bloqueado (extensión, sin red): el juego sigue igual
    };
    document.head.appendChild(s);
  }).then((fb) => {
    if (!fb) sdk = null; // falló: se reintenta la próxima vez que se abra la pantalla
    return fb;
  });
  return sdk;
}

async function webProof(silent: boolean): Promise<string | null> {
  // sin esperar nada antes de FB.login: la ventana de Facebook debe abrirse dentro del toque
  const fb = ready;
  if (!fb) {
    await preloadFacebook(); // no estaba listo: se carga ahora (el jugador vuelve a tocar el botón)
    return silent && ready ? webSilent(ready) : null;
  }
  const cached = fb.getAuthResponse()?.accessToken;
  if (cached) return cached;
  if (silent) return webSilent(fb);
  return new Promise((resolve) => {
    fb.login((r) => resolve(r?.authResponse?.accessToken ?? null), { scope: PERMISSIONS.join(',') });
  });
}

const webSilent = (fb: FbSdk) =>
  new Promise<string | null>((resolve) => fb.getLoginStatus((r) => resolve(r?.status === 'connected' ? r.authResponse?.accessToken ?? null : null)));

/**
 * Token de acceso de Facebook, o null (sin Facebook, el jugador canceló o no hubo respuesta). `silent`: solo el que ya hay, sin abrir
 * la ventana de Facebook (para renovar la sesión al abrir el juego).
 */
/** (cambio 825) CERRAR SESIÓN: borra el token de Facebook guardado, para poder entrar con otro (nunca lanza) */
export async function facebookSignOut(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      if (Capacitor.isPluginAvailable(PLUGIN)) await FacebookLogin.logout();
      return;
    }
    const fb = (window as FbWindow).FB;
    if (fb?.getAuthResponse()?.accessToken && fb.logout) await new Promise<void>((r) => { fb.logout!(() => r()); setTimeout(r, 3000); });
  } catch {
    /* sin sesión de Facebook: nada que cerrar */
  }
}

export async function facebookProof(silent = false): Promise<string | null> {
  if (!facebookAvailable()) return null;
  try {
    if (!Capacitor.isNativePlatform()) return await webProof(silent);
    const cur = await FacebookLogin.getCurrentAccessToken();
    if (cur?.accessToken?.token) return cur.accessToken.token;
    if (silent) return null;
    const r = await FacebookLogin.login({ permissions: PERMISSIONS });
    return r?.accessToken?.token ?? null;
  } catch {
    return null; // canceló o el SDK falló: el juego sigue igual
  }
}
