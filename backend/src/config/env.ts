/**
 * Configuración del servidor por variables de entorno (con valores por defecto para pruebas LAN).
 * En producción (AWS EC2, systemd/pm2) se definen en /etc/nxogames.env (ver .env.example): el código no cambia.
 * (09-12-2026) En el PC, si existe backend/.env se carga aquí (no pisa variables ya definidas). backend/.env NO va a git.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LOCAL_ENV = fileURLToPath(new URL('../../.env', import.meta.url)); // backend/.env (igual desde src/ o dist/)
if (existsSync(LOCAL_ENV)) process.loadEnvFile(LOCAL_ENV);

const num = (v: string | undefined, def: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : def;
};

/** 'CORS_ORIGIN' → '*' (cualquiera) o lista de orígenes exactos separados por coma */
const origins = (v: string | undefined): '*' | string[] => {
  const t = (v ?? '*').trim();
  if (t === '' || t === '*') return '*';
  return t.split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
};

export const CONFIG = {
  /** puerto de escucha (PORT) */
  port: num(process.env.PORT, 3001),
  /** 0.0.0.0 = acepta conexiones de la red local (no solo localhost) */
  host: process.env.HOST ?? '0.0.0.0',
  /**
   * orígenes permitidos (CORS), separados por coma. '*' = cualquiera (pruebas LAN).
   * En producción poner los del juego, p. ej. "https://localhost,capacitor://localhost,https://juego.midominio.com".
   */
  corsOrigins: origins(process.env.CORS_ORIGIN),
  /**
   * (28-11-2026) además de la lista, acepta el juego en DESARROLLO desde el propio PC (http://localhost:<puerto> y http://127.0.0.1:<puerto>,
   * p. ej. Vite en 5173). Solo lo abre quien tiene el juego corriendo en su máquina. CORS_ALLOW_DEV=0 lo apaga.
   */
  corsAllowDev: process.env.CORS_ALLOW_DEV !== '0',
  /** detrás de nginx / ALB: confía en X-Forwarded-For para la IP real del jugador (TRUST_PROXY=1) */
  trustProxy: process.env.TRUST_PROXY === '1',
  /** tiempo máximo de búsqueda de rival (lo controla el servidor) */
  searchTimeoutMs: num(process.env.SEARCH_TIMEOUT_MS, 5000),
  /** (19-12-2026, usuario) 2v2: la sala espera SOLO humanos 12 s (hasta 4: compañero y 2 rivales); después, bots en los puestos que falten */
  searchTimeout2v2Ms: num(process.env.SEARCH_TIMEOUT_2V2_MS, 12000),
  /** (27-11-2026) espera de la sala privada de un duelo entre amigos */
  searchTimeoutPrivateMs: num(process.env.SEARCH_TIMEOUT_PRIVATE_MS, 20000),
  /** espera máxima a que los dos clientes carguen el partido antes de empezar igualmente */
  // La pantalla VS puede cargar sprites/ambientes antes de entrar a MatchScene; no iniciar por timeout mientras un teléfono sigue cargando.
  readyTimeoutMs: num(process.env.READY_TIMEOUT_MS, 30_000),
  /** (18-12-2026, usuario) 2v2: espera a que el otro humano cargue el partido; después se empieza sin él (lo mueve el host) y entra al cargar */
  mateWaitMs: num(process.env.MATE_WAIT_MS, 5000),
  /** RECONEXIÓN: tiempo que se guarda el sitio de un jugador que se cortó en pleno partido (0 = pierde al instante) */
  reconnectGraceMs: num(process.env.RECONNECT_GRACE_MS, 15000),
  /** duración máxima de un partido en curso (después se cierra la sala por tiempo: gana quien vaya arriba) */
  maxMatchMs: num(process.env.MAX_MATCH_MS, 30 * 60_000),
  /** tamaño máximo de un mensaje de un cliente (bytes); más grande = se corta esa conexión */
  maxPayloadBytes: num(process.env.MAX_PAYLOAD_BYTES, 8 * 1024),
  /** al apagar (SIGTERM): tiempo máximo esperando a que terminen los partidos en curso */
  drainTimeoutMs: num(process.env.DRAIN_TIMEOUT_MS, 120_000),
  /** secreto del webhook de GitHub (Settings > Webhooks > Secret). Vacío = el webhook de despliegue está desactivado */
  webhookSecret: process.env.WEBHOOK_SECRET ?? '',
  /** clave para leer los logs de partidas por la API (/api/match-logs); vacía = API de logs apagada */
  logKey: process.env.LOG_KEY ?? '',
  /** rama que dispara el despliegue */
  deployBranch: process.env.DEPLOY_BRANCH ?? 'main',
  /** reglas del partido: las mismas que el modo BOT (frontend/src/config.ts: GAMES_TO_WIN, GOLDEN_POINT) */
  gamesToWin: num(process.env.GAMES_TO_WIN, 2),
  goldenPoint: process.env.GOLDEN_POINT === '1',
  /** (09-12-2026) BASE DE DATOS Supabase: URL del proyecto (https://<proyecto>.supabase.co). Vacía = el servidor funciona sin BD */
  supabaseUrl: (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
  /** clave SECRETA de Supabase (sb_secret_… o service_role). Solo en el servidor: nunca en la app, en git ni en un log */
  supabaseSecretKey: (process.env.SUPABASE_SECRET_KEY ?? '').trim(),
  /** (10-12-2026) FACEBOOK LOGIN: id de la app de Meta (Configuración > Básica). Vacío = Facebook no disponible (501) */
  facebookAppId: (process.env.FACEBOOK_APP_ID ?? '').trim(),
  /** clave SECRETA de la app de Meta. Solo en el servidor: nunca en la app, en git ni en un log */
  facebookAppSecret: (process.env.FACEBOOK_APP_SECRET ?? '').trim(),
  /** (cambio 815) GOOGLE LOGIN: ID de cliente WEB de Google (Cloud Console > Credenciales). NO es secreto. Vacío = Google no disponible (501) */
  googleClientId: (process.env.GOOGLE_CLIENT_ID ?? '').trim(),
};
