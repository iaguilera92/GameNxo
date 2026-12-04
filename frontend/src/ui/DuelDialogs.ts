import Phaser from 'phaser';
import { FONT } from './theme';
import { fitText } from './fitText';
import { arcadeButton } from './modeButtons';
import { sfx } from '../fx/sfx';
import { type DuelPoll, type FriendsRepository, friendsErrorText } from '../domain/friends';
import { DOUBLES_LEVEL } from '../domain/tutorial';
import { isDevMode } from '../domain/devMode';
import { getPlayer } from '../domain/playerStore';

/** (04-12-2026, usuario) el 2v2 se abre en el nivel 11 (DOUBLES_LEVEL): tampoco se juega antes por invitación */
const can2v2 = () => isDevMode() || getPlayer().level >= DOUBLES_LEVEL;

/**
 * (27-11-2026, usuario) DUELO ENTRE AMIGOS.
 *  - DUELO (ventana AMIGOS) reta al amigo: se cierra AMIGOS y sale "ESPERANDO A <NOMBRE>…" con 30 s y CANCELAR.
 *  - Al retado le aparece en el MEDIO de la pantalla "¡<NOMBRE> TE RETA A UN DUELO!" con ACEPTAR / RECHAZAR y la barra de 30 s.
 *  - ACEPTAR: los dos van a una sala PRIVADA del servidor (LanSearch con `duelKey`) y juegan 1 contra 1.
 *  - RECHAZAR: el que retó no puede volver a retarlo por 30 s; si lo vuelve a rechazar, 1 min, luego 2 min… (lo decide el servidor).
 *
 * (30-11-2026, usuario: "el regalo no llega al instante", "al retar me quedo en buscando") UN vigilante para TODO el juego (`live`):
 *  - consulta al servidor cada 3 s (1,5 s mientras esperas respuesta) con un reloj del navegador, no el de la escena: sigue igual aunque el
 *    menú se reinicie (al girar, al cambiar de tamaño, al volver de otra pantalla) y no se pierde la respuesta del reto;
 *  - solo mientras estás en los MENÚS (HOSTS) y la app está a la vista: así el servidor sabe quién puede responder un reto ahora (si no,
 *    "Tu amigo no está en el juego ahora" al instante, en vez de esperar 30 s);
 *  - el reto recibido sale en cualquiera de esos menús (antes solo en el principal) y el panel se vuelve a dibujar en la pantalla nueva;
 *  - la consulta trae cuántos regalos / solicitudes / amigos tienes: si cambia, se pide la lista y la card del regalo sale al momento
 *    (antes, hasta 1 minuto o al abrir AMIGOS).
 */

/** pantallas donde se consulta y se muestran los retos (en el partido, la búsqueda o el tutorial no) */
const HOSTS = ['Menu', 'Customize', 'Shop', 'BattlePass', 'Ranked'];
/** evento de la escena del menú: llegó la lista nueva (misma cadena que FriendsDialog.FRIEND_GIFT_EVENT; aquí sin importarlo: evita un ciclo) */
const GIFT_EVENT = 'friend-gift';
const DEPTH = 20000;

interface Live {
  game: Phaser.Game;
  repo: FriendsRepository;
  /** reto enviado esperando respuesta (`ui` = su panel en la pantalla actual) */
  waiting: { id: string; name: string; until: number; ttlMs: number; mode?: '2v2'; failed?: () => void; ui?: Phaser.GameObjects.Container } | null;
  /** reto recibido en pantalla */
  invite: { id: string; fromName: string; until: number; ttlMs: number; done: boolean; mode?: '2v2'; ui?: Phaser.GameObjects.Container } | null;
  busy: boolean;
  last: number;
  /** sin pantalla de menú desde (para retirar tu reto si te fuiste a jugar) */
  noHostSince: number;
  counts: { gifts?: number; requests?: number; friends?: number } | null;
  /** retos ya mostrados (no se repiten) */
  seen: Set<string>;
}
let live: Live | null = null;
/** el aviso propio de cada pantalla (el menú tiene el suyo); sin él, uno sencillo */
const toasts = new WeakMap<Phaser.Scene, (m: string) => void>();

/** Pantalla de menú visible ahora (la de arriba), o null (partido, búsqueda, app oculta…). */
function hostScene(game: Phaser.Game): Phaser.Scene | null {
  if (typeof document !== 'undefined' && document.hidden) return null;
  const act = game.scene.getScenes(true).filter((s) => HOSTS.includes(s.scene.key) && s.sys.settings.visible);
  return act.length ? act[act.length - 1] : null;
}

function toast(scene: Phaser.Scene, m: string) {
  const own = toasts.get(scene);
  if (own) return own(m);
  const W = scene.scale.width;
  const t = scene.add
    .text(W / 2, scene.scale.height * 0.62, m, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6, align: 'center', wordWrap: { width: W - 60 } })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(DEPTH + 1);
  scene.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 400, onComplete: () => t.destroy() });
}

/** Al aceptar: los dos van a la sala privada (2v2: juntos, del mismo equipo, contra 2 bots). */
function goDuel(scene: Phaser.Scene, key: string, name: string, mode?: '2v2') {
  if (!scene.sys.isActive()) return;
  scene.cameras.main.fadeOut(200, 0, 0, 0);
  const fallback = mode === '2v2' ? { unranked: false, from: 'Menu', mode: '2v2' } : {};
  scene.cameras.main.once('camerafadeoutcomplete', () => scene.scene.start('LanSearch', { duelKey: key, duelName: name, fallback, ...(mode ? { mode } : {}) }));
}

/** Panel centrado (oscuro detrás, toques bloqueados). */
function panel(scene: Phaser.Scene, h: number) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const root = scene.add.container(0, 0).setDepth(DEPTH).setScrollFactor(0);
  const dim = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.75).setOrigin(0).setInteractive();
  const pw = Math.min(600, W - 40);
  const top = H / 2 - h / 2;
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 0.45).fillRoundedRect(W / 2 - pw / 2 + 4, top + 8, pw, h, 26);
  g.fillStyle(0x1a0b2e, 1).fillRoundedRect(W / 2 - pw / 2, top, pw, h, 26);
  g.lineStyle(4, 0xff5a3c, 1).strokeRoundedRect(W / 2 - pw / 2, top, pw, h, 26);
  root.add([dim, g]);
  root.setAlpha(0).setScale(0.9);
  scene.tweens.add({ targets: root, alpha: 1, scale: 1, duration: 220, ease: 'Back.easeOut' });
  // escalar desde el centro de la pantalla
  root.setPosition((W / 2) * 0.1, (H / 2) * 0.1);
  scene.tweens.add({ targets: root, x: 0, y: 0, duration: 220, ease: 'Back.easeOut' });
  return { root, W, H, pw, top };
}

/** barra de tiempo que se vacía en `ms` (desde `frac` llena) */
function timeBar(scene: Phaser.Scene, root: Phaser.GameObjects.Container, x: number, y: number, w: number, ms: number, frac = 1) {
  const bg = scene.add.graphics();
  bg.fillStyle(0x000000, 0.5).fillRoundedRect(x - w / 2, y - 7, w, 14, 7);
  const bar = scene.add.rectangle(x - w / 2, y, w, 10, 0xffd23f).setOrigin(0, 0.5).setScale(Math.max(0, Math.min(1, frac)), 1);
  root.add([bg, bar]);
  scene.tweens.add({ targets: bar, scaleX: 0, duration: Math.max(1, ms), ease: 'Linear' });
}

const closeUi = (ui: Phaser.GameObjects.Container | undefined) => {
  if (!ui?.active) return;
  ui.scene.tweens.add({ targets: ui, alpha: 0, duration: 160, onComplete: () => ui.destroy() });
};

/** DUELO desde la ventana AMIGOS. `closeFriends` cierra la ventana si el reto salió. */
export function challengeFriend(scene: Phaser.Scene, repo: FriendsRepository, friend: { id: string; name: string; level?: number }, onToast: (m: string) => void, closeFriends: () => void, mode?: '2v2', onFail?: () => void) {
  // (04-12-2026, usuario) 2v2: ni invitar antes del nivel 11 ni invitar a un amigo que no llega
  if (mode === '2v2' && !can2v2()) return onToast(`2v2 desde el nivel ${DOUBLES_LEVEL}`);
  if (mode === '2v2' && !isDevMode() && friend.level !== undefined && friend.level < DOUBLES_LEVEL) return onToast(`${friend.name} necesita nivel ${DOUBLES_LEVEL} para 2v2`);
  if (!repo.duel) return onToast(mode ? 'Invitar necesita el modo en línea' : 'El duelo necesita el modo en línea');
  const L = startLive(scene, repo);
  if (L.waiting) return onToast(`Ya estás esperando a ${L.waiting.name}`);
  void repo.duel(friend.id, mode).then((r) => {
    if (!scene.sys.isActive()) return;
    if (!r.ok) {
      if (r.error === 'duel_wait' && r.waitS) return onToast(`Espera ${fmtWait(r.waitS)} para ${mode ? 'invitar' : 'retar'} otra vez a ${friend.name}`);
      return onToast(friendsErrorText(r.error));
    }
    closeFriends();
    L.waiting = { id: r.duelId, name: friend.name, until: Date.now() + r.ttlMs + 4000, ttlMs: r.ttlMs, ...(mode ? { mode } : {}), ...(onFail ? { failed: onFail } : {}) };
    drawWaiting(L, scene);
    L.last = 0; // la primera consulta enseguida
  });
}

const fmtWait = (s: number) => (s < 60 ? `${s} s` : `${Math.ceil(s / 60)} min`);

function drawWaiting(L: Live, scene: Phaser.Scene) {
  const wt = L.waiting;
  if (!wt) return;
  const { root, W, H, pw } = panel(scene, 340);
  const cy = H / 2;
  const t = scene.add.text(W / 2, cy - 110, wt.mode ? '¡2v2!' : '¡DUELO!', { fontFamily: FONT, fontSize: '44px', color: '#ffd23f', stroke: '#2a0a00', strokeThickness: 8 }).setOrigin(0.5);
  const sub = scene.add.text(W / 2, cy - 44, `Esperando a ${wt.name}…`, { fontFamily: FONT, fontSize: '26px', color: '#ffffff' }).setOrigin(0.5);
  fitText(sub, pw - 60);
  root.add([t, sub]);
  scene.tweens.add({ targets: sub, alpha: { from: 1, to: 0.5 }, duration: 700, yoyo: true, repeat: -1 });
  const left = Math.max(0, wt.until - 4000 - Date.now());
  timeBar(scene, root, W / 2, cy + 10, pw - 100, left, left / wt.ttlMs);
  root.add(
    arcadeButton(scene, W / 2, cy + 90, 260, 64, 'CANCELAR', () => {
      if (L.waiting?.id !== wt.id) return;
      L.waiting = null;
      wt.failed?.();
      closeUi(root);
      void L.repo.duelCancel?.();
    }, { palette: 'grey' }),
  );
  wt.ui = root;
}

/** Reto recibido: en el medio de la pantalla, ACEPTAR / RECHAZAR. */
function drawInvite(L: Live, scene: Phaser.Scene) {
  const inv = L.invite;
  if (!inv) return;
  const { root, W, H, pw } = panel(scene, 380);
  const cy = H / 2;
  sfx(scene, 'equipar');
  const t = scene.add.text(W / 2, cy - 130, inv.mode ? '¡2v2!' : '¡DUELO!', { fontFamily: FONT, fontSize: '48px', color: '#ffd23f', stroke: '#2a0a00', strokeThickness: 8 }).setOrigin(0.5);
  scene.tweens.add({ targets: t, scale: { from: 1, to: 1.08 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const sub = scene.add.text(W / 2, cy - 58, inv.mode ? `${inv.fromName} te invita a jugar 2v2` : `${inv.fromName} te reta a un duelo`, { fontFamily: FONT, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5);
  fitText(sub, pw - 50);
  root.add([t, sub]);
  const left = Math.max(500, inv.until - Date.now());
  timeBar(scene, root, W / 2, cy - 4, pw - 100, left, left / inv.ttlMs);
  const answer = (accept: boolean) => {
    if (inv.done) return;
    // (04-12-2026, usuario) invitación 2v2 sin llegar al nivel: no se acepta (puede rechazarla o dejar que caduque)
    if (accept && inv.mode && !can2v2()) return toast(scene, `2v2 desde el nivel ${DOUBLES_LEVEL}`);
    inv.done = true;
    void L.repo.duelAnswer?.(inv.id, accept).then((r) => {
      if (L.invite?.id === inv.id) L.invite = null;
      closeUi(inv.ui);
      const host = hostScene(L.game);
      if (!r || !host) return;
      if (!r.ok) return toast(host, friendsErrorText(r.error));
      if (accept && r.key) goDuel(host, r.key, inv.fromName, r.mode ?? inv.mode);
    });
  };
  root.add(arcadeButton(scene, W / 2 - 125, cy + 90, 220, 70, 'ACEPTAR', () => answer(true), { palette: 'green', pulse: true }));
  root.add(arcadeButton(scene, W / 2 + 125, cy + 90, 220, 70, 'RECHAZAR', () => answer(false), { palette: 'red' }));
  inv.ui = root;
}

async function poll(L: Live) {
  if (L.busy || !L.repo.duelPoll) return;
  L.busy = true;
  const r = await L.repo.duelPoll();
  L.busy = false;
  const host = hostScene(L.game);
  if (!r || !host) return;
  const wt = L.waiting;
  if (wt && r.out?.id === wt.id && r.out.state !== 'pending') {
    L.waiting = null;
    closeUi(wt.ui);
    if (r.out.state === 'accepted' && r.out.key) {
      toast(host, wt.mode ? `¡${wt.name} aceptó jugar 2v2!` : `¡${wt.name} aceptó el duelo!`);
      goDuel(host, r.out.key, wt.name, r.out.mode ?? wt.mode);
      return;
    }
    wt.failed?.();
    toast(host, r.out.state === 'rejected' ? `${wt.name} rechazó ${wt.mode ? 'jugar 2v2' : 'el duelo'}` : `${wt.name} no respondió`);
  } else if (wt && Date.now() > wt.until) {
    L.waiting = null;
    wt.failed?.();
    closeUi(wt.ui);
    toast(host, `${wt.name} no respondió`);
  }
  // un reto nuevo (si no estás esperando el tuyo ni viendo otro)
  if (!L.waiting && !L.invite) {
    const inv = r.incoming.find((x) => !L.seen.has(x.id) && x.msLeft > 1500);
    if (inv) {
      L.seen.add(inv.id);
      L.invite = { id: inv.id, fromName: inv.fromName, until: Date.now() + inv.msLeft, ttlMs: 30_000, done: false, ...(inv.mode === '2v2' ? { mode: '2v2' as const } : {}) };
      drawInvite(L, host);
    }
  }
  checkCounts(L, r);
}

/** Regalos / solicitudes / amigos nuevos: se pide la lista y la card del regalo del menú (y el punto de AMIGOS) se rehacen ya. */
function checkCounts(L: Live, r: DuelPoll) {
  if (r.gifts === undefined) return; // servidor sin los contadores: queda el sondeo de cada minuto
  const now = { gifts: r.gifts, requests: r.requests, friends: r.friends };
  const prev = L.counts;
  L.counts = now;
  if (!prev || (prev.gifts === now.gifts && prev.requests === now.requests && prev.friends === now.friends)) return;
  void L.repo.refresh().then(() => {
    for (const s of L.game.scene.getScenes(true)) if (s.scene.key === 'Menu') s.events.emit(GIFT_EVENT);
  });
}

function tick(L: Live) {
  const host = hostScene(L.game);
  const now = Date.now();
  if (!host) {
    // te fuiste a jugar (o la app quedó oculta) esperando respuesta: tras 3 s tu reto se retira (el panel ya no existe)
    if (!L.noHostSince) L.noHostSince = now;
    if (L.waiting && now - L.noHostSince > 3000 && !document.hidden) {
      L.waiting = null;
      void L.repo.duelCancel?.();
    }
    return;
  }
  L.noHostSince = 0;
  // el panel abierto se vuelve a dibujar si cambió la pantalla (o el menú se reinició)
  if (L.waiting && !(L.waiting.ui?.active && L.waiting.ui.scene === host)) drawWaiting(L, host);
  if (L.invite && !L.invite.done && !(L.invite.ui?.active && L.invite.ui.scene === host)) {
    if (now >= L.invite.until) L.invite = null;
    else drawInvite(L, host);
  }
  // el reto recibido vence: se cierra solo (sin castigo para nadie)
  if (L.invite && !L.invite.done && now >= L.invite.until) {
    L.invite.done = true;
    closeUi(L.invite.ui);
    L.invite = null;
  }
  if (now - L.last < (L.waiting ? 1500 : 3000)) return;
  L.last = now;
  void poll(L);
}

function startLive(scene: Phaser.Scene, repo: FriendsRepository): Live {
  if (live) {
    live.repo = repo; // (cambió el modo en línea o el perfil de pruebas)
    return live;
  }
  const L: Live = { game: scene.game, repo, waiting: null, invite: null, busy: false, last: 0, noHostSince: 0, counts: null, seen: new Set() };
  live = L;
  setInterval(() => {
    try {
      tick(L);
    } catch (e) {
      console.warn('[amigos] vigilante:', e);
    }
  }, 500);
  // al volver a la app: consulta enseguida (el reto o el regalo que llegó mientras estaba oculta)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) L.last = 0;
  });
  return L;
}

/**
 * Vigilante de AMIGOS (retos y regalos al instante). Lo llama el menú al crearse; el vigilante es UNO para todo el juego y sobrevive a los
 * reinicios del menú. `onToast` = el aviso del menú (las otras pantallas usan uno sencillo).
 */
export function duelWatch(scene: Phaser.Scene, repo: FriendsRepository, onToast: (m: string) => void) {
  toasts.set(scene, onToast);
  const L = startLive(scene, repo);
  L.last = 0; // al entrar al menú, consulta enseguida
  return L;
}
