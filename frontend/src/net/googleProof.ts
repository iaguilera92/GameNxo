/**
 * (cambio 815) COMPROBANTE DE GOOGLE: el ID TOKEN (JWT) de Google, que el SERVIDOR verifica (backend/src/auth/google.ts). La app nunca
 * decide sola que el jugador es de Google.
 *
 * - APK: el plugin de Capacitor 6 "SocialLogin" (@capgo/capacitor-social-login 6.0.1, Credential Manager de Android). Se llama por su
 *   nombre con registerPlugin (igual que Facebook). Se inicializa con el ID de cliente WEB (VITE_GOOGLE_CLIENT_ID) para que entregue un
 *   ID token que el servidor pueda comprobar con ese mismo cliente.
 * - WEB: Google Identity Services (https://accounts.google.com/gsi/client), que se carga SOLO al abrir INICIAR SESIÓN o VINCULAR CUENTA
 *   (preloadGoogle). Un recuadro con el botón oficial de Google (sin One Tap ni FedCM prompt).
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
interface GisId {
  initialize(o: { client_id: string; callback: (r: { credential?: string }) => void; auto_select?: boolean; cancel_on_tap_outside?: boolean }): void;
  renderButton(el: HTMLElement, o: Record<string, unknown>): void;
}
type GisWindow = Window & { google?: { accounts?: { id?: GisId } } };
const GIS_URL = 'https://accounts.google.com/gsi/client';
const GIS_TIMEOUT_MS = 10_000;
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
          auto_select: false,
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

/** recuadro con el botón OFICIAL de Google: el jugador lo toca y entrega el token */
function buttonModal(id: GisId): Promise<string | null> {
  return new Promise((resolve) => {
    const back = document.createElement('div');
    // (cambio 860, usuario) diseño del recuadro como los del juego: fondo oscurecido y desenfocado, tarjeta azul noche con franja de arriba y
    // borde neón, título con la letra del juego y CANCELAR como botón (el botón de Google con su círculo queda igual)
    back.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(2,6,15,.72);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;font-family:"Lilita One","Arial Black",sans-serif;opacity:0;transition:opacity .2s ease';
    const card = document.createElement('div');
    card.style.cssText = 'position:relative;overflow:hidden;background:linear-gradient(180deg,#16296b 0,#16296b 70px,#0a1638 70px);border:3px solid #38e8ff;border-radius:24px;padding:20px 18px 22px;text-align:center;color:#fff;max-width:90vw;box-shadow:0 10px 0 rgba(0,0,0,.35),0 0 24px rgba(56,232,255,.25);transform:scale(.88);transition:transform .22s cubic-bezier(.2,1.4,.4,1)'; // (cambio 855) más alta; (cambio 856) más angosta
    const title = document.createElement('div');
    title.textContent = 'Iniciar sesión'; // (cambio 857, usuario) 'Continúa con Google' ya lo dice el botón de abajo
    title.style.cssText = 'font-size:24px;letter-spacing:1px;color:#fff;text-shadow:0 2px 0 #0a1638,0 0 10px rgba(56,232,255,.3);margin:0 0 30px'; // (cambio 861) más chico
    const line = document.createElement('div');
    line.style.cssText = 'position:absolute;left:0;right:0;top:67px;height:3px;background:#38e8ff;opacity:.9';
    card.append(line);
    // (cambio 854, usuario) mientras Google busca la cuenta: un círculo blanco con la G que gira su aro; cuando el botón de Google ya cargó,
    // el círculo se va hacia la derecha y aparece el botón (con la cuenta que encontró)
    const stage = document.createElement('div');
    stage.style.cssText = 'position:relative;width:276px;max-width:80vw;height:68px;margin:22px auto 0'; // (cambio 862) un poco más abajo; (cambio 864) más separada del título
    /** (cambio 858) ancho del círculo de la G a la izquierda del botón de Google (botón 'large', 40 px de alto) */
    const G_HIDE = 40;
    /** (cambio 859) ancho visible de la píldora (el botón de Google la cubre entera: se puede tocar en cualquier parte, también en el círculo) */
    const BTN_W = 276;
    const slot = document.createElement('div');
    slot.style.cssText = `position:absolute;top:6px;height:56px;left:0;right:0;display:flex;align-items:center;overflow:hidden;border-radius:999px;background:#1a73e8;opacity:0;transition:opacity .35s ease .12s`; // (cambio 859) UNA sola píldora: el botón de Google a lo ancho y nuestro círculo dentro, a la derecha
    // (cambio 858, usuario) sin el círculo de la G que el botón de Google trae a la IZQUIERDA: el recuadro recorta esos G_HIDE px (la G
    // queda en nuestro círculo de la derecha)
    const inner = document.createElement('div');
    // (cambio 862, usuario) el botón de Google (texto incluido) un poco más grande: se escala BTN_SCALE (su tamaño máximo es 'large', 40 px)
    const BTN_SCALE = 1.15;
    const btnW = Math.round((BTN_W + G_HIDE * BTN_SCALE) / BTN_SCALE);
    inner.style.cssText = `margin-left:-${G_HIDE * BTN_SCALE}px;width:${btnW}px;transform:scale(${BTN_SCALE});transform-origin:left center`;
    slot.append(inner);
    const loader = document.createElement('div');
    loader.style.cssText = 'position:absolute;left:calc(50% - 24px);top:50%;width:48px;height:48px;margin:-24px 0 0 0;border-radius:50%;background:#fff;box-shadow:0 4px 14px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:2;pointer-events:none;transition:transform .45s cubic-bezier(.5,0,.3,1),box-shadow .3s ease'; // (cambio 859) sin tapar el toque: llega al botón de Google de abajo
    loader.innerHTML =
      '<svg width="30" height="30" viewBox="0 0 26 26" aria-hidden="true">' +
      '<path d="M13 4.5a8.5 8.5 0 0 1 5.9 2.4" fill="none" stroke="#ea4335" stroke-width="4"/>' +
      '<path d="M7.1 6.9A8.5 8.5 0 0 0 4.5 13" fill="none" stroke="#fbbc05" stroke-width="4"/>' +
      '<path d="M4.5 13a8.5 8.5 0 0 0 14.6 5.9" fill="none" stroke="#34a853" stroke-width="4"/>' +
      '<path d="M19.1 18.9A8.5 8.5 0 0 0 21.5 13H13" fill="none" stroke="#4285f4" stroke-width="4"/>' +
      '</svg>';
    const ring = document.createElement('div');
    ring.style.cssText = 'position:absolute;inset:-5px;border-radius:50%;border:3px solid rgba(255,255,255,.18);border-top-color:#fff;animation:rf-gspin .8s linear infinite';
    loader.append(ring);
    if (!document.getElementById('rf-gspin-style')) {
      const st = document.createElement('style');
      st.id = 'rf-gspin-style';
      st.textContent = '@keyframes rf-gspin{to{transform:rotate(360deg)}}';
      document.head.appendChild(st);
    }
    stage.append(slot, loader);
    let shown = false;
    const showButton = () => {
      if (shown) return;
      shown = true;
      ring.style.animation = 'none';
      ring.style.opacity = '0';
      // (cambio 855, usuario) el círculo se corre al lado DERECHO del botón y se queda ahí (ya no se va)
      const dx = stage.clientWidth - 6 - 23 - stage.clientWidth / 2; // (cambio 862) círculo de 46 px // (cambio 861) círculo de 40 px dentro de la píldora más alta // (cambio 859) DENTRO de la píldora, a la derecha (círculo de 36 px, 2 px de margen)
      loader.style.transform = `translateX(${dx}px) scale(.96)`;
      loader.style.boxShadow = 'none'; // dentro de la píldora, plano como el de Google
      slot.style.opacity = '1';
      slot.style.transform = 'translateX(0)';
    };
    // el botón de Google es un iframe: se muestra cuando terminó de cargar (o, si tarda, a los 4 s igual)
    const watch = new MutationObserver(() => {
      const f = slot.querySelector('iframe');
      if (!f) return;
      watch.disconnect();
      f.addEventListener('load', () => setTimeout(showButton, 150), { once: true });
    });
    watch.observe(slot, { childList: true, subtree: true });
    setTimeout(showButton, 4000);
    const cancel = document.createElement('button');
    cancel.textContent = 'CANCELAR';
    cancel.style.cssText = 'margin-top:18px;padding:11px 26px;border:0;border-radius:999px;background:#24356e;color:#c9d6ff;font-family:inherit;font-size:15px;letter-spacing:1px;cursor:pointer;box-shadow:0 4px 0 #0b1636;transition:transform .08s ease,background .15s ease';
    cancel.onpointerdown = () => (cancel.style.transform = 'translateY(2px)');
    cancel.onpointerup = cancel.onpointerleave = () => (cancel.style.transform = '');
    cancel.onpointerenter = () => (cancel.style.background = '#2d4286');
    cancel.onmouseleave = () => (cancel.style.background = '#24356e');
    card.append(title, stage, cancel);
    back.append(card);
    const done = (t: string | null) => {
      waiting = null;
      watch.disconnect();
      back.remove();
      resolve(t);
    };
    waiting = done;
    cancel.onclick = () => done(null);
    back.onclick = (e) => {
      if (e.target === back) done(null);
    };
    document.body.appendChild(back);
    requestAnimationFrame(() => {
      back.style.opacity = '1';
      card.style.transform = 'scale(1)';
    });
    try {
      id.renderButton(inner, { type: 'standard', theme: 'filled_blue', size: 'large', text: 'continue_with', shape: 'pill', locale: 'es', width: btnW });
    } catch {
      done(null);
    }
  });
}

/**
 * (cambio 819) Web: SOLO el botón oficial de Google (recuadro). Ya no se usa el aviso One Tap (prompt y sus métodos isNotDisplayed /
 * isSkippedMoment / isDismissedMoment): Google los retira con FedCM y llenaban la consola de avisos y de AbortError. Modo silencioso: no hay
 * renovación sin ventanas en la web (devuelve null; la sesión pide volver a entrar desde AJUSTES, como con Facebook cuando no hay token).
 */
async function webProof(silent: boolean): Promise<string | null> {
  if (silent) return null;
  const id = ready ?? (await preloadGoogle());
  return id ? buttonModal(id) : null;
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
/** (cambio 825) CERRAR SESIÓN: que Google no vuelva a elegir solo la misma cuenta (nunca lanza) */
export async function googleSignOut(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      if (Capacitor.isPluginAvailable(PLUGIN) && (await initNative())) await SocialLogin.logout?.({ provider: 'google' });
    } else (window as GisWindow & { google?: { accounts?: { id?: { disableAutoSelect?: () => void } } } }).google?.accounts?.id?.disableAutoSelect?.();
  } catch {
    /* sin sesión de Google: nada que cerrar */
  }
}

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
