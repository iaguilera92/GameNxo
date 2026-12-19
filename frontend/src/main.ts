import './platformStarter'; // primero: personaje inicial según plataforma (web = Mai, app = Nxo)
import { commit } from './domain/playerStore';
import type { InfernoPower } from './domain/infernoPowers';
import Phaser from 'phaser';
import '@fontsource/lilita-one';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { OnboardingScene } from './scenes/OnboardingScene';
import { LoginScene } from './scenes/LoginScene';
import { CustomizeScene } from './scenes/CustomizeScene';
import { ShopScene } from './scenes/ShopScene';
import { BattlePassScene } from './scenes/BattlePassScene';
import { MatchmakingScene } from './scenes/MatchmakingScene';
import { MatchScene } from './scenes/MatchScene';
import { ResultScene } from './scenes/ResultScene';
import { RankedScene } from './scenes/RankedScene';
import { LanSearchScene } from './scenes/LanSearchScene';
import { MasteryScene } from './scenes/MasteryScene';
import { EmoteLoadoutScene } from './scenes/EmoteLoadoutScene';
import { EventosScene } from './scenes/EventosScene';
import { VIEW } from './view/projection';
import { installWebPortrait } from './view/webPortrait';
import { installSettings } from './logic/Settings';
import { installBlackTransitions } from './fx/transitions';
import { installAdMob } from './ads/admobProvider';
import { installErrorGuard } from './debug/errorGuard';
import { installCrashWatch } from './debug/crashWatch';
import { installStreamMusic, pauseStreams, resumeStreams } from './fx/streamMusic';
import { backToLogin, loginChosen, sessionLost, startSession } from './net/session';
import { askPersistentStorage, backupSession, restoreSessionAsync, restoreSessionSync } from './net/sessionBackup';
import { startProfileSync } from './net/profileSync';
import { startGameOps } from './net/gameOps';
import { getPlayer } from './domain/playerStore';
import { needsOnboarding } from './domain/operations';
import { isDevMode } from './domain/devMode';

// (18-12-2026, usuario: "tiene que estar reconectando continuamente") si el navegador borró localStorage, la sesión vuelve de la copia (cookie / IndexedDB)
// ANTES de crear el juego, para que ya arranque con su cuenta; y se pide que el navegador no borre los datos (net/sessionBackup.ts)
if (!isDevMode()) {
  restoreSessionSync();
  askPersistentStorage();
}
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#000000', // negro: entre pantallas (y mientras una carga) no se ve azul
  scale: {
    // EXPAND: garantiza un área mínima de 720x1280 (vertical) y se extiende en pantallas más altas/anchas
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: VIEW.W,
    height: VIEW.H,
  },
  input: { activePointers: 4 },
  render: { antialias: true, powerPreference: 'high-performance', batchSize: 4096 },
  // (21-11-2026, usuario) tope de 60 fps: en pantallas de 90/120 Hz no dibuja de más (batería, calor, cuadros parejos y misma sensación en todos)
  // (21-11-2026, log online) NO usar limit: 60: Phaser (TimeStep.stepLimitFPS) exige delta >= 1000/limit y borra el sobrante, así que
  // en 60 Hz un cuadro de 16,6 ms (jitter) se salta -> 30 fps (invitado) y en 120 Hz ~45. Con 100 (10 ms): 60 Hz -> 60, 120 Hz -> 60
  // (8,3 ms no llega, 16,7 sí), 90 Hz -> 90, 144 Hz -> 72; margen de 1+ ms contra el jitter en todas.
  fps: { target: 60, limit: 100 },
  scene: [BootScene, LoginScene, OnboardingScene, MenuScene, CustomizeScene, ShopScene, BattlePassScene, MatchmakingScene, MatchScene, ResultScene, RankedScene, LanSearchScene, MasteryScene, EmoteLoadoutScene, EventosScene],
});
// (02-12-2026, log online) un error en un cuadro ya no congela el juego para siempre: se registra y sigue (debug/errorGuard.ts)
installErrorGuard(game);
// (cambio 959, usuario: "pantalla en negro al dar JUGAR") vigila cuelgues, pantalla negra y cargas pegadas: aviso en pantalla y reporte automático
installCrashWatch(game);
// (18-12-2026, log online: el iPhone se cerraba) la música suena en streaming, sin decodificarla entera en la RAM
installStreamMusic(game);

// Ajustes del jugador (sonido, vibración, temblor de pantalla) aplicados a todo el juego
installSettings(game);
// (26-11-2026, usuario) al MINIMIZAR la app (o cambiar de pestaña): silencio total y el juego en pausa; al volver, como estaba
{
  let muted = false;
  const ctx = () => (game.sound as Phaser.Sound.WebAudioSoundManager).context as AudioContext | undefined;
  const hide = () => {
    if (muted) return;
    muted = true;
    game.sound.pauseAll();
    pauseStreams(); // la música en streaming (fx/streamMusic.ts)
    void ctx()?.suspend?.().catch(() => undefined);
  };
  const show = () => {
    if (!muted) return;
    muted = false;
    void ctx()?.resume?.().catch(() => undefined);
    game.sound.resumeAll();
    resumeStreams();
  };
  game.events.on(Phaser.Core.Events.HIDDEN, hide);
  game.events.on(Phaser.Core.Events.VISIBLE, show);
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()));
  window.addEventListener('pagehide', hide);
}
// cambio de pantalla siempre con fundido a negro
installBlackTransitions();
// Anuncios (AdMob) solo en la app nativa y con VITE_ADS_ENABLED=true; no bloquea el arranque
void installAdMob();
// (10-12-2026, usuario) SESIÓN de la cuenta en el servidor (invitado; net/session.ts). En segundo plano: sin servidor el juego sigue igual
// (10-12-2026) el PROGRESO en el servidor (net/profileSync.ts): baja el perfil de la cuenta y sube cada cambio. Si al bajarlo cambia lo
// que se ve con el MENÚ abierto, se vuelve a abrir (o va a INICIAR SESIÓN si la cuenta parte de cero); en otras pantallas se ve al volver
startGameOps(); // (cambio 830) cola de operaciones con el servidor (apagada mientras SERVER_AUTHORITY sea false)
startProfileSync(() => {
  if (!game.scene.isActive('Menu')) return;
  // (18-12-2026) no cortar la BIENVENIDO del nivel 1 con un reinicio del menú (el perfil nuevo se ve al redibujar la guía)
  const menu = game.scene.getScene('Menu') as MenuScene;
  if (menu.isWelcoming()) {
    menu.refreshGuide(); // (espera sola a que termine la bienvenida)
    return;
  }
  game.scene.getScene('Menu').scene.start(needsOnboarding(getPlayer(), isDevMode()) ? (loginChosen() ? 'Onboarding' : 'Login') : 'Menu'); // (cambio 866)
});
void startSession().then(() => backupSession());
// si tampoco había cookie, la copia de IndexedDB (async): se restaura y el juego se reinicia UNA vez para leerla
if (!isDevMode()) {
  void restoreSessionAsync().then((restored) => {
    if (!restored) return;
    try {
      if (sessionStorage.getItem('gamenxo.restaurada')) return;
      sessionStorage.setItem('gamenxo.restaurada', '1');
    } catch {
      /* sin sessionStorage */
    }
    window.location.reload();
  });
}
// (cambio 844) si la sesión se pierde con el juego abierto (cuenta borrada en otro teléfono, BD recreada, Google / Facebook no se renovó),
// se vuelve a INICIAR SESIÓN apenas no haya un partido en curso (antes: "sin conexión" para siempre en la ruleta, la tienda…)
setInterval(() => {
  if (!sessionLost() || ['Boot', 'Login', 'Onboarding', 'Match'].some((k) => game.scene.isActive(k))) return;
  void backToLogin();
}, 3000);

// Intento de bloquear orientación vertical en navegador (en Android lo fuerza el Manifest)
const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
orientation?.lock?.('portrait').catch(() => undefined);
// (10-12-2026, cambio 803) web sin pantalla completa con el teléfono en horizontal: el juego se gira y se ve vertical igual
installWebPortrait(game);

// solo en desarrollo (npm run dev): el juego queda en window.__game para probar mecánicas desde la consola del navegador
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
// (02-12-2026) también en desarrollo: cambiar la ULTI equipada sin pasar por la Tienda (para medir las ULTIS en el navegador)
if (import.meta.env.DEV) {
  (window as unknown as { __dev: object }).__dev = {
    setInferno: (id: InfernoPower) => commit((s) => ({ ok: true as const, state: { ...s, equipped: { ...s.equipped, inferno: id } } })),
  };
}

export default game;

