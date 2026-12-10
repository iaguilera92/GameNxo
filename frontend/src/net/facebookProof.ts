/**
 * (10-12-2026, usuario) COMPROBANTE DE FACEBOOK: el token de acceso del SDK nativo de Facebook Login, que el SERVIDOR verifica con Meta
 * (backend/src/auth/facebook.ts). La app nunca decide sola que el jugador es de Facebook.
 *
 * Usa el plugin nativo de Capacitor "FacebookLogin" (paquete @capacitor-community/facebook-login, versión para Capacitor 6). Se llama
 * por su nombre con registerPlugin, así que este archivo compila sin el paquete: mientras el plugin no esté instalado en el APK (o en la
 * web), devuelve null y AJUSTES / INICIAR SESIÓN dicen "próximamente".
 * (10-12-2026) Plugin instalado (6.1.2) y Android configurado: el App ID y el Client Token salen de frontend/.env
 * (VITE_FACEBOOK_APP_ID, VITE_FACEBOOK_CLIENT_TOKEN) vía android/app/build.gradle. Sin App ID los botones dicen "próximamente".
 * Ver docs/BASE-DE-DATOS.md, "Facebook Login".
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
/** permisos: el perfil público (id) y el email si el jugador lo da (el servidor no lo exige) */
const PERMISSIONS = ['public_profile', 'email'];

/**
 * ¿hay Facebook Login en este teléfono? APK con el plugin y con el App ID de Meta (VITE_FACEBOOK_APP_ID en frontend/.env; el mismo
 * que build.gradle pone en Android). (10-12-2026) PENDIENTE: el usuario crea la app en Meta y pasa el App ID y el Client Token.
 */
const APP_ID = String(import.meta.env.VITE_FACEBOOK_APP_ID ?? '').trim();
export const facebookAvailable = () => /^\d{5,}$/.test(APP_ID) && Capacitor.isNativePlatform() && Capacitor.isPluginAvailable(PLUGIN);

/**
 * Token de acceso de Facebook, o null (sin plugin, el jugador canceló o no hubo respuesta). `silent`: solo el que ya hay en el teléfono,
 * sin abrir la ventana de Facebook (para renovar la sesión al abrir el juego).
 */
export async function facebookProof(silent = false): Promise<string | null> {
  if (!facebookAvailable()) return null;
  try {
    const cur = await FacebookLogin.getCurrentAccessToken();
    if (cur?.accessToken?.token) return cur.accessToken.token;
    if (silent) return null;
    const r = await FacebookLogin.login({ permissions: PERMISSIONS });
    return r?.accessToken?.token ?? null;
  } catch {
    return null; // canceló o el SDK falló: el juego sigue igual
  }
}
