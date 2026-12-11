/**
 * Servidor NxoGames: HTTP (API REST base) + Socket.IO (multijugador 1v1).
 *   npm run dev         (desarrollo, se reinicia al guardar)
 *   npm start           (sin recarga, vía tsx)
 *   npm run build && npm run start:prod   (producción: node dist/server.js; ver deploy/)
 * Escucha en 0.0.0.0 para que los teléfonos de la misma WiFi se conecten con la IPv4 del PC.
 *
 * Producción: UN solo proceso (las salas viven en memoria). Se apaga con SIGTERM de forma ordenada: no admite
 * búsquedas nuevas y espera a que terminen los partidos en curso (hasta DRAIN_TIMEOUT_MS).
 */
import { sharedFriendsStore } from './friends/friendsStore.js';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import express from 'express';
import { Server } from 'socket.io';
import { CONFIG } from './config/env.js';
import { recordStats } from './stats/matchStats.js';
import { apiRouter } from './api/routes.js';
import { deployRouter } from './api/deploy.js';
import { registerSocketHandlers, setDraining } from './socket/handlers/index.js';
import type { RoomManager } from './socket/rooms/RoomManager.js';
import { createDb, type DbStatus, type SupabaseDb } from './db/supabase.js';
import { authRouter } from './api/authRoutes.js';
import { AuthService } from './auth/authService.js';
import { SupabaseAccountStore } from './auth/accountStore.js';
import { facebookConfigProblem, facebookVerifier } from './auth/facebook.js';
import { googleConfigProblem, googleVerifier } from './auth/google.js';
import type { Verifiers } from './api/authRoutes.js';
import { profileRouter } from './api/profileRoutes.js';
import { gameRouter } from './api/gameRoutes.js';
import { GameService } from './game/gameService.js';
import { rulesStale } from './game/rulesCheck.js';
import { ProfileService, type Perfil } from './profile/profile.js';
import { payOnlineMatch } from './stats/matchStats.js';
import { SERVER_AUTHORITY } from './game/rules.gen.js';
import { SupabaseProfileStore } from './profile/profileStore.js';

const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);

// (09-12-2026) BASE DE DATOS (Supabase): con SUPABASE_URL y SUPABASE_SECRET_KEY. Sin ellas, o mal puestas, el servidor sigue funcionando
// (multijugador igual) y lo dice en el log; /api/health muestra si está conectada.
let db: SupabaseDb | null = null;
let dbStatus: DbStatus = { configured: false };
try {
  db = createDb(CONFIG);
} catch (e) {
  dbStatus = { configured: true, ok: false, error: e instanceof Error ? e.message : String(e), at: new Date().toISOString() };
}
/** (09-12-2026) INICIO DE SESIÓN (invitado, sesiones, vincular llaves): solo con BD */
const auth = db ? new AuthService(new SupabaseAccountStore(db)) : null;
/** (10-12-2026) PERFIL de la cuenta (el progreso vive en el servidor): solo con BD */
const profileStore = db ? new SupabaseProfileStore(db) : null;
// (cambio 836) con el servidor a cargo de los premios, el PUT del perfil pasa por GameService.mergeAppPerfil
const profiles: ProfileService | null = profileStore && auth ? new ProfileService(profileStore, auth, Date.now, undefined, () => (game && SERVER_AUTHORITY ? (id: string, p: Perfil) => game!.mergeAppPerfil(id, p) : null)) : null;
/** (cambio 830) EL SERVIDOR ENTREGA LOS PREMIOS: operaciones con las reglas del juego (src/game/rules.gen.js) */
const game: GameService | null = profileStore && auth && profiles ? new GameService(profileStore, auth, () => profiles.catalog()) : null;
{
  const stale = rulesStale();
  if (stale) log(`OJO reglas del juego desactualizadas: ${stale}`);
}
async function checkDb() {
  if (!db) return;
  const prev = dbStatus;
  dbStatus = await db.ping();
  if (dbStatus.configured && dbStatus.ok) {
    if (!(prev.configured && prev.ok)) log(`Supabase: conectado (${dbStatus.ms} ms)`);
  } else if (dbStatus.configured && !(prev.configured && !prev.ok && prev.error === dbStatus.error)) log(`Supabase: SIN conexión: ${dbStatus.error}`);
}

const app = express();
app.disable('x-powered-by');
if (CONFIG.trustProxy) app.set('trust proxy', true);
// CORS para la API REST (Socket.IO tiene su propia opción abajo). Con lista de orígenes se responde SOLO el del
// pedido si está permitido (un header con varios orígenes no es válido).
/** (28-11-2026) el juego en desarrollo en el propio PC (Vite: http://localhost:5173): ver CONFIG.corsAllowDev */
const DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
const originAllowed = (origin: string | undefined) => !!origin && (CONFIG.corsOrigins === '*' || CONFIG.corsOrigins.includes(origin) || (CONFIG.corsAllowDev && DEV_ORIGIN.test(origin)));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (CONFIG.corsOrigins === '*') res.setHeader('Access-Control-Allow-Origin', '*');
  else if (origin && originAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); // Authorization: token de sesión (/api/auth)
  // (10-12-2026) PUT: /api/perfil. (cambio 848) DELETE: /api/auth/cuenta (BORRAR CUENTA); sin él el navegador cortaba la petición en el preflight
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return void res.sendStatus(204);
  next();
});
let rooms: RoomManager | null = null;
// (10-12-2026) verificadores de cada servicio (con su configuración); el que falta responde 501 proveedor_no_disponible
const verifiers: Verifiers = {};
if (CONFIG.facebookAppId || CONFIG.facebookAppSecret) {
  const problem = facebookConfigProblem(CONFIG.facebookAppId, CONFIG.facebookAppSecret);
  if (problem) log(`Facebook: configuración inválida: ${problem}`);
  else verifiers.facebook = facebookVerifier({ appId: CONFIG.facebookAppId, appSecret: CONFIG.facebookAppSecret });
}
if (CONFIG.googleClientId) {
  const problem = googleConfigProblem(CONFIG.googleClientId);
  if (problem) log(`Google: configuración inválida: ${problem}`);
  else verifiers.google = googleVerifier({ clientId: CONFIG.googleClientId });
}
app.use('/api/auth', authRouter(() => auth, verifiers, undefined, (id) => sharedFriendsStore().forget(id))); // (cambio 838) borrar cuenta
app.use('/api/perfil', profileRouter(() => profiles));
app.use('/api/juego', gameRouter(() => game));
app.use('/api', apiRouter(() => rooms, () => dbStatus, {
  db,
  auth,
  // (cambio 834) el regalo de un amigo lo suma el servidor al perfil
  gift: () => (game ? async (account, g) => (await game.grant(account, 'amigos.regalo', [g.kind, g.amount])).perfil : null),
})); // (cambio 823) amigos y modo riesgo por cuenta
// despliegue continuo desde GitHub (solo si hay WEBHOOK_SECRET; sin él la ruta no existe). Ver deploy/deploy.sh
if (CONFIG.webhookSecret) app.use('/webhook-deploy', deployRouter({ secret: CONFIG.webhookSecret, branch: CONFIG.deployBranch }));
app.get('/', (_req, res) => res.send('NxoGames backend OK'));

const http = createServer(app);
const io = new Server(http, {
  cors: { origin: CONFIG.corsOrigins === '*' ? true : (origin, cb) => cb(null, !origin || originAllowed(origin)), methods: ['GET', 'POST'] },
  // pings frecuentes: una desconexión (WiFi caída, app cerrada) se detecta en pocos segundos
  pingInterval: 5000,
  pingTimeout: 5000,
  // ningún mensaje legítimo pasa de ~1 KB: un mensaje enorme corta esa conexión
  maxHttpBufferSize: CONFIG.maxPayloadBytes,
});
// (10-12-2026) el socket manda su token de sesión al conectarse (handshake.auth.token): el servidor sabe qué cuenta juega
rooms = registerSocketHandlers(io, {
  identify: auth ? async (token) => (await auth.authenticate(token).catch(() => null))?.account ?? null : undefined,
  // (cambio 824) ESTADÍSTICAS de los partidos online, guardadas por el servidor
  onMatchOver: db
    ? (entries) => {
        void recordStats(db!, entries).catch((e) => log('estadísticas:', e instanceof Error ? e.message : e));
        // (cambio 839) el PAGO del partido online, con el resultado del servidor (la app no lo puede cambiar)
        if (game) for (const e of entries) void payOnlineMatch(game, e).catch((err) => log('pago del partido online:', err instanceof Error ? err.message : err));
      }
    : undefined,
});

http.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`\nNxoGames backend escuchando en ${CONFIG.host}:${CONFIG.port}`);
  console.log(`  CORS: ${CONFIG.corsOrigins === '*' ? '* (cualquiera: solo para pruebas)' : CONFIG.corsOrigins.join(', ')}  ·  trust proxy: ${CONFIG.trustProxy ? 'sí' : 'no'}`);
  console.log('Direcciones IPv4 de este PC (usa la de tu WiFi en Ajustes > Servidor LAN del juego):');
  for (const [name, list] of Object.entries(networkInterfaces()))
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`  ${name}: http://${a.address}:${CONFIG.port}`);
  console.log('También puedes verla con "ipconfig" (Dirección IPv4 del adaptador WiFi).\n');
  if (!db) log(dbStatus.configured ? `Supabase: configuración inválida: ${!dbStatus.ok ? dbStatus.error : ''}` : 'Supabase: sin configurar (SUPABASE_URL / SUPABASE_SECRET_KEY): el servidor funciona sin BD');
  log(`Facebook Login: ${verifiers.facebook ? 'activo' : 'sin configurar (FACEBOOK_APP_ID / FACEBOOK_APP_SECRET)'}`);
  log(`Google Login: ${verifiers.google ? 'activo' : 'sin configurar (GOOGLE_CLIENT_ID)'}`);
  void checkDb();
  // se revisa cada 10 minutos (y el log avisa solo cuando cambia de conectado a desconectado o al revés). (10-12-2026, usuario, cambio 816)
  // antes cada 5. También mantiene activo Supabase gratis (se pausa tras 7 días sin consultas)
  setInterval(() => void checkDb(), 10 * 60_000).unref();
});

// ------------------------------------------------------------------ apagado ordenado y errores
let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) {
    log(`${signal} otra vez: salida inmediata`);
    process.exit(0);
  }
  shuttingDown = true;
  setDraining(true);
  const t0 = Date.now();
  log(`${signal}: apagando; sin búsquedas nuevas, esperando partidos en curso (máx. ${CONFIG.drainTimeoutMs} ms)`);
  const timer = setInterval(() => {
    const left = rooms?.stats.rooms ?? 0;
    if (left === 0 || Date.now() - t0 > CONFIG.drainTimeoutMs) {
      clearInterval(timer);
      log(left === 0 ? 'sin partidos en curso: cerrando' : `se agotó la espera con ${left} salas: cerrando`);
      io.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    }
  }, 1000);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
// una promesa sin atrapar no justifica tumbar todos los partidos: se registra y se sigue
process.on('unhandledRejection', (e) => log('unhandledRejection:', e));
// una excepción sin atrapar deja el proceso en estado incierto: se registra y se sale para que systemd/pm2 lo reinicie
process.on('uncaughtException', (e) => {
  log('uncaughtException:', e);
  process.exit(1);
});
