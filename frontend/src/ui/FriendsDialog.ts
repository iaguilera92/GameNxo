import Phaser from 'phaser';
import { FONT } from './theme';
import { fitText } from './fitText';
import { arcadeButton } from './modeButtons';
import { RankBadge, preloadRankBadges } from './RankBadge';
import { type FrameSet, addProfileFrameArt } from './profileFrameArt';
import { drawProfileFrame } from './ProfileDialog';
import { FRAME_IDS, type FrameId, equippedFrame, equippedFrame2v2 } from '../domain/profileFrames';
import { type FriendEntry, type FriendRequest, type FriendSuggestion, type FriendsReply, type FriendsRepository, type FriendsSnapshot, friendsErrorText, giftCooldownMs, giftSentToday, offlineFriends, sampleFriends, sortFriends } from '../domain/friends';
import { serverFriendsRepo } from '../net/friendsApi';
import { getPlayer } from '../domain/playerStore';
import { myLeague } from '../logic/Ranked';
import { openAddFriend } from './AddFriendDialog';
import { challengeFriend } from './DuelDialogs';
import { gameClock } from '../domain/timeSource';
import { isDevMode } from '../domain/devMode';
import { tapHint } from './guideFocus';

const NAVY = 0x0b1733;
const NEON = 0x3a7bff;
const STATUS_COLOR: Record<FriendEntry['status'], number> = { online: 0x62ef89, match: 0xffc42e, offline: 0x56607a };
const ROW_H = 84;

let devRepo: FriendsRepository | null = null;
/**
 * Repositorio en uso: (27-11-2026) con servidor, el de verdad (invitados con código NOMBRE#111, net/friendsApi.ts); sin servidor, en modo
 * desarrollo los amigos de ejemplo para ver el diseño; si no, vacío.
 */
export function friendsRepository(): FriendsRepository {
  const srv = serverFriendsRepo(() => {
    const p = getPlayer();
    // (03-12-2026) su marco, para que sus amigos lo vean en su card
    const f2 = equippedFrame2v2(p);
    const f1 = equippedFrame(p);
    return { name: p.name, level: p.level, league: myLeague(), skin: p.equipped.skin, ...(f2 ? { frame: `2v2:${f2}` } : f1 ? { frame: f1 } : {}) };
  });
  if (srv) return srv;
  if (!isDevMode()) return offlineFriends;
  return (devRepo ??= sampleFriends());
}

/**
 * (03-12-2026, usuario) En MODO DESARROLLO, aunque haya servidor, 3 amigos de prueba en cada pestaña (con marcos y ligas distintas) para
 * ver cómo se ven las cards. Ids 'dev-…': sus botones solo avisan (no van al servidor).
 */
const DEV_FRIENDS: FriendEntry[] = [
  { id: 'dev-f1', name: 'Bot_Rayo', level: 24, skin: 'nxo', league: 'gold', frame: 'gold', status: 'online' },
  { id: 'dev-f2', name: 'Bot_Luna', level: 31, skin: 'mai', league: 'diamond', frame: '2v2:diamond', status: 'match' },
  { id: 'dev-f3', name: 'Bot_Tito', level: 8, skin: 'nxo', league: 'bronze', status: 'offline', lastSeenMin: 90 },
];
const DEV_REQUESTS: FriendRequest[] = [
  { id: 'dev-r1', name: 'Bot_Sol', level: 21, skin: 'mai', league: 'silver', frame: 'silver' },
  { id: 'dev-r2', name: 'Bot_Kai', level: 40, skin: 'nxo', league: 'challenger', frame: 'challenger' },
  { id: 'dev-r3', name: 'Bot_Mia', level: 12, skin: 'mai', league: 'bronze' },
];
const DEV_SUGGEST: FriendSuggestion[] = [
  { id: 'dev-s1', name: 'Bot_Leo', tag: '901', level: 26, skin: 'nxo', league: 'platinum', frame: 'platinum', status: 'online', met: 'rival' },
  { id: 'dev-s2', name: 'Bot_Ana', tag: '902', level: 22, skin: 'mai', league: 'gold', frame: '2v2:gold', status: 'offline', lastSeenMin: 30, met: 'mate' },
  { id: 'dev-s3', name: 'Bot_Pepe', tag: '903', level: 5, skin: 'nxo', league: 'bronze', status: 'online' },
];
const isDevFake = (id: string) => id.startsWith('dev-');

type Tab = 'friends' | 'requests' | 'suggest';
/** evento de la escena: llegó un regalo de un amigo (la card del menú se rehace) */
export const FRIEND_GIFT_EVENT = 'friend-gift';
/** evento de la escena: se cerró la ventana de amigos */
export const FRIENDS_CLOSED_EVENT = 'friends-closed';
let openCount = 0;
/** ¿está abierta la ventana de amigos? (la guía del nivel 5 espera a que se cierre) */
export function isFriendsDialogOpen() {
  return openCount > 0;
}
/** (08-12-2026, usuario) guía del nivel 5: la PRÓXIMA vez que se abra la ventana explica para qué sirve y lleva la mano a la X */
let teachNext = false;
export function teachFriendsDialog(on = true) {
  teachNext = on;
}

/**
 * VENTANA DE AMIGOS (21-11-2026), la que abre la card AMIGOS del menú. Dos pestañas: AMIGOS (en línea primero, estado, liga y nivel; INVITAR, DUELO y
 * REGALO (27-11-2026); quitar con doble toque) y SOLICITUDES (aceptar / rechazar). Abajo AÑADIR AMIGO y CERRAR.
 *
 * Todo sale de un `FriendsRepository` (domain/friends.ts). (27-11-2026) Con servidor: amigos reales entre invitados; abajo TU CÓDIGO (NOMBRE#111,
 * tocarlo lo copia) y AÑADIR AMIGO pide el código del otro. DUELO reta al amigo (ui/DuelDialogs.ts); INVITAR aún solo avisa.
 */
export function openFriendsDialog(
  scene: Phaser.Scene,
  onToast: (m: string) => void,
  repo: FriendsRepository = friendsRepository(),
  onChoosePartner?: (friend: FriendEntry) => void,
) {
  const W = scene.scale.width;
  const H = scene.scale.height;
  const root = scene.add.container(0, 0).setDepth(9000);
  const dim = scene.add.rectangle(0, 0, W, H, 0x000000, 0.75).setOrigin(0).setInteractive();
  root.add(dim);
  const pw = Math.min(660, W - 28);
  const ph = Math.min(1040, H - 60);
  const left = W / 2 - pw / 2;
  const top = (H - ph) / 2;
  let tab: Tab = 'friends';
  let snap: FriendsSnapshot = repo.load();
  let scroll = 0;
  let maxScroll = 0;
  let armed: string | null = null; // amigo con el ✕ "¿QUITAR?" encendido
  let armTimer: Phaser.Time.TimerEvent | null = null;
  let giftTick: Phaser.Time.TimerEvent | undefined;
  let closed = false;
  let loading = !snap.available;
  /** aplica la respuesta de una acción del servidor (avisa el error) */
  const apply = (r: FriendsReply, okMsg?: string) => {
    if (closed) return;
    snap = r.snap;
    if (!r.ok) onToast(friendsErrorText(r.error));
    else if (okMsg) onToast(okMsg);
    render();
  };
  const noServer = () => onToast(snap.offline ? 'Sin conexión con el servidor' : 'AMIGOS necesita el modo en línea');

  // ---- marco fijo
  const panel = scene.add.graphics();
  panel.fillStyle(0x000000, 0.45).fillRoundedRect(left + 4, top + 8, pw, ph, 26);
  panel.fillStyle(NAVY, 0.98).fillRoundedRect(left, top, pw, ph, 26);
  panel.fillStyle(0x1b2d5c, 0.5).fillRoundedRect(left + 4, top + 4, pw - 8, 70, { tl: 22, tr: 22, bl: 0, br: 0 });
  panel.lineStyle(3, NEON, 1).strokeRoundedRect(left, top, pw, ph, 26);
  const block = scene.add.zone(W / 2, top + ph / 2, pw, ph).setInteractive(); // tocar el panel no cierra
  root.add([panel, block]);
  root.add(scene.add.text(W / 2, top + 40, 'AMIGOS', { fontFamily: FONT, fontSize: '34px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(3));
  const xg = scene.add.graphics({ x: left + pw - 40, y: top + 40 });
  xg.lineStyle(9, 0x06112b, 1).lineBetween(-11, -11, 11, 11).lineBetween(11, -11, -11, 11);
  xg.lineStyle(5, 0xffffff, 1).lineBetween(-11, -11, 11, 11).lineBetween(11, -11, -11, 11);
  const xHit = scene.add.zone(left + pw - 40, top + 40, 56, 56).setInteractive({ useHandCursor: true });
  root.add([xg, xHit]);

  // ---- zonas que se rehacen: pestañas, aviso y lista
  const dyn = scene.add.container(0, 0);
  root.add(dyn);
  const listTop = top + 168;
  const listBottom = top + ph - 140; // (27-11-2026) pie: TU CÓDIGO y AÑADIR AMIGO (sin CERRAR: queda la X)
  const list = scene.add.container(0, listTop);
  const maskG = scene.make.graphics({}, false);
  maskG.fillRect(left + 8, listTop, pw - 16, listBottom - listTop);
  list.setMask(maskG.createGeometryMask());
  root.add(list);

  const setScroll = (v: number) => {
    scroll = Phaser.Math.Clamp(v, 0, maxScroll);
    list.y = listTop - scroll;
  };

  /** (03-12-2026, usuario) en vez del muñeco, el ESCUDO de su liga (el mismo del perfil; bloqueado si aún no llega a la liga) */
  const leagueIcon = (x: number, y: number, e: { league: FriendEntry['league']; level: number }) => new RankBadge(scene, x, y, { rank: e.league, level: e.level, size: 62 });

  /**
   * Fondo de la card. (03-12-2026, usuario) Con el MARCO que tiene puesto el amigo (el de su liga, imagen de assets/marcos/ o marcos2v2/);
   * sin marco, solo el fondo (sin borde).
   */
  const rowBg = (y: number, hot: boolean, frame?: string) => {
    const c = scene.add.container(0, 0);
    const w = pw - 40;
    const h = ROW_H - 10;
    const g = scene.add.graphics();
    g.fillStyle(hot ? 0x14284f : 0x101c3e, 0.96).fillRoundedRect(left + 20, y, w, h, 16);
    c.add(g);
    const set: FrameSet = frame?.startsWith('2v2:') ? '2v2' : '1v1';
    const id = frame?.replace(/^2v2:/, '') as FrameId | undefined;
    if (id && (FRAME_IDS as readonly string[]).includes(id)) {
      const img = addProfileFrameArt(scene, w, h, id, set);
      if (img) c.add(scene.add.container(left + 20, y, [img]));
      else {
        const fg = scene.add.graphics({ x: left + 20, y });
        drawProfileFrame(fg, w, h, 16, id);
        c.add(fg);
      }
    }
    return c;
  };

  /** (03-12-2026, usuario) solo el NOMBRE (sin nivel, liga ni "en línea hace…"), centrado en la card */
  const nameBlock = (c: Phaser.GameObjects.Container, y: number, name: string, maxW: number) => {
    const nm = scene.add.text(left + 20 + 84, y + (ROW_H - 10) / 2, name, { fontFamily: FONT, fontSize: '24px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0, 0.5);
    fitText(nm, maxW);
    c.add(nm);
  };

  const cooldownText = (ms: number) => {
    const total = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(total / 3600)).padStart(2, '0')}:${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };

  /** (03-12-2026, usuario) el botón de REGALO lleva ícono; bloqueado muestra 24H y el contador restante */
  const giftIcon = (btn: Phaser.GameObjects.Container, dim: boolean, cooldownMs: number) => {
    const g = scene.add.graphics();
    const a = dim ? 0.45 : 1;
    g.fillStyle(0x0a1638, a).fillRect(-14, -6, 28, 20).fillRect(-16, -12, 32, 9);
    g.fillStyle(0xffc42e, a).fillRect(-12, -4, 24, 16).fillRect(-14, -10, 28, 5);
    g.fillStyle(0xb06bff, a).fillRect(-3, -10, 6, 22);
    g.fillStyle(0xb06bff, a).fillTriangle(0, -11, -11, -19, -9, -9).fillTriangle(0, -11, 11, -19, 9, -9);
    g.fillStyle(0xffffff, 0.35 * a).fillRect(-12, -4, 24, 3);
    (btn.list[0] as Phaser.GameObjects.Container).add(g);
    if (dim) {
      const inner = btn.list[0] as Phaser.GameObjects.Container;
      inner.add(scene.add.text(0, 12, '24H', { fontFamily: FONT, fontSize: '11px', color: '#dce5ff', stroke: '#0a1638', strokeThickness: 3 }).setOrigin(0.5));
      inner.add(scene.add.text(0, 25, cooldownText(cooldownMs), { fontFamily: FONT, fontSize: '9px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 2 }).setOrigin(0.5));
    }
    return btn;
  };

  const friendRow = (f: FriendEntry, i: number) => {
    const y = i * ROW_H;
    const c = scene.add.container(0, 0);
    c.add(rowBg(y, f.status !== 'offline', f.frame));
    c.add(leagueIcon(left + 20 + 40, y + (ROW_H - 10) / 2, f));
    // punto de estado sobre el escudo
    const dot = scene.add.graphics({ x: left + 20 + 56, y: y + (ROW_H - 10) / 2 + 17 });
    dot.fillStyle(0x0a1638, 1).fillCircle(0, 0, 9).fillStyle(STATUS_COLOR[f.status], 1).fillCircle(0, 0, 6);
    c.add(dot);
    // (27-11-2026, usuario) tres botones: INVITAR (a jugar juntos), DUELO (1 contra 1) y REGALO (uno por amigo cada 24 horas)
    const BW = 92;
    const BG = 6;
    nameBlock(c, y, f.name, pw - 40 - 84 - (BW * 3 + BG * 2 + 64));
    const by = y + (ROW_H - 10) / 2;
    const b3 = left + pw - 20 - 12 - 52 - 8 - BW / 2; // REGALO (el más a la derecha, junto al ✕)
    const b2 = b3 - BW - BG;
    const b1 = b2 - BW - BG;
    const online = f.status === 'online';
    if (onChoosePartner) {
      // (08-12-2026, usuario) abierta para INVITAR de compañero 2v2: sin DUELO e INVITAR más grande (ocupa los dos huecos)
      c.add(arcadeButton(scene, (b1 + b2) / 2, by, BW * 2 + BG, 48, 'INVITAR', () => { // (03-12-2026) 2v2: invitar de compañero
        if (closed || scene.time.now - openedAt < 700) return;
        close();
        onChoosePartner(f);
      }, { palette: 'blue', noShadow: true }));
    } else {
      // (03-12-2026, usuario) INVITAR = de compañero 2v2 (le llega la invitación como el DUELO)
      c.add(arcadeButton(scene, b1, by, BW, 44, 'INVITAR', () => {
        if (!snap.available) return noServer();
        challengeFriend(scene, repo, f, onToast, () => close(), '2v2');
      }, { palette: online ? 'blue' : 'grey', disabled: f.status === 'offline', noShadow: true }));
    }
    // (27-11-2026, usuario) DUELO: le llega el reto en el medio de la pantalla (ui/DuelDialogs.ts); no al invitar de compañero 2v2
    if (!onChoosePartner) c.add(arcadeButton(scene, b2, by, BW, 44, 'DUELO', () => {
      if (!snap.available) return noServer();
      challengeFriend(scene, repo, f, onToast, () => close());
    }, { palette: online ? 'yellow' : 'grey', disabled: f.status === 'offline', noShadow: true }));
    // REGALO: se puede enviar aunque esté desconectado (le llega al entrar)
    const cooldown = giftCooldownMs(snap, f.id, gameClock.now());
    const sent = cooldown > 0;
    c.add(giftIcon(arcadeButton(scene, b3, by, BW, 44, '', () => {
      if (!snap.available) return noServer();
      if (giftSentToday(snap, f.id, gameClock.now())) return onToast(`Ya le enviaste un regalo hoy a ${f.name}`);
      void repo.sendGift(f.id, gameClock.now()).then((r) => apply(r, `¡Regalo enviado a ${f.name}!`));
    }, { palette: sent ? 'grey' : 'purple', noShadow: true }), sent, cooldown));
    // quitar: doble toque (el primero pone ¿QUITAR?)
    const qx = left + pw - 20 - 30;
    const isArmed = armed === f.id;
    const qg = scene.add.graphics();
    qg.fillStyle(isArmed ? 0xc43a3a : 0x1b2a52, 1).fillRoundedRect(qx - 22, y + (ROW_H - 10) / 2 - 22, 44, 44, 12);
    qg.lineStyle(2, isArmed ? 0xff8a8a : 0x2c3d66, 1).strokeRoundedRect(qx - 22, y + (ROW_H - 10) / 2 - 22, 44, 44, 12);
    c.add(qg);
    c.add(scene.add.text(qx, y + (ROW_H - 10) / 2, isArmed ? '¿?' : '✕', { fontFamily: FONT, fontSize: isArmed ? '20px' : '22px', color: isArmed ? '#ffffff' : '#9fb4e0' }).setOrigin(0.5));
    const qh = scene.add.zone(qx, y + (ROW_H - 10) / 2, 52, 52).setInteractive({ useHandCursor: true });
    qh.on('pointerup', () => {
      if (!snap.available) return noServer();
      if (armed === f.id) {
        armed = null;
        armTimer?.remove(false);
        void repo.remove(f.id).then((r) => apply(r));
        return;
      }
      armed = f.id;
      armTimer?.remove(false);
      armTimer = scene.time.delayedCall(2500, () => {
        if (closed) return;
        armed = null;
        render();
      });
      onToast(`Toca otra vez para quitar a ${f.name}`);
      render();
    });
    c.add(qh);
    if (isDevFake(f.id)) {
      // amigo de prueba: tapa sus botones (solo avisa)
      const fz = scene.add.zone(left + pw - 20 - 170, y + (ROW_H - 10) / 2, 340, ROW_H - 10).setInteractive();
      fz.on('pointerup', () => onToast('Amigo de prueba (modo desarrollo)'));
      c.add(fz);
    }
    return c;
  };

  const requestRow = (r: FriendRequest, i: number) => {
    const y = i * ROW_H;
    const c = scene.add.container(0, 0);
    c.add(rowBg(y, true, r.frame));
    c.add(leagueIcon(left + 20 + 40, y + (ROW_H - 10) / 2, r));
    nameBlock(c, y, r.name, pw - 40 - 84 - 230);
    const cy = y + (ROW_H - 10) / 2;
    c.add(arcadeButton(scene, left + pw - 20 - 12 - 62 - 56, cy, 118, 44, 'ACEPTAR', () => {
      if (!snap.available) return noServer();
      void repo.answer(r.id, true).then((x) => apply(x, `${r.name} ya es tu amigo`));
    }, { palette: 'green', noShadow: true }));
    c.add(arcadeButton(scene, left + pw - 20 - 12 - 22, cy, 44, 44, '✕', () => {
      if (!snap.available) return noServer();
      void repo.answer(r.id, false).then((x) => apply(x));
    }, { palette: 'grey', noShadow: true }));
    if (isDevFake(r.id)) {
      // amigo de prueba: tapa sus botones (solo avisa)
      const fz = scene.add.zone(left + pw - 20 - 170, y + (ROW_H - 10) / 2, 340, ROW_H - 10).setInteractive();
      fz.on('pointerup', () => onToast('Amigo de prueba (modo desarrollo)'));
      c.add(fz);
    }
    return c;
  };

  // (27-11-2026, usuario) SUGERENCIAS: jugadores registrados (invitados) que aún no son tus amigos; se piden al abrir la pestaña
  let sugg: FriendSuggestion[] | null = null;
  let suggLoading = false;
  const loadSugg = () => {
    if (!repo.suggestions || suggLoading) return;
    suggLoading = true;
    void repo.suggestions().then((l) => {
      suggLoading = false;
      if (closed) return;
      sugg = l ?? [];
      if (tab === 'suggest') render();
    });
  };
  const suggestRow = (f: FriendSuggestion, i: number) => {
    const y = i * ROW_H;
    const c = scene.add.container(0, 0);
    c.add(rowBg(y, f.status !== 'offline', f.frame));
    c.add(leagueIcon(left + 20 + 40, y + (ROW_H - 10) / 2, f));
    const dot = scene.add.graphics({ x: left + 20 + 56, y: y + (ROW_H - 10) / 2 + 17 });
    dot.fillStyle(0x0a1638, 1).fillCircle(0, 0, 9).fillStyle(STATUS_COLOR[f.status], 1).fillCircle(0, 0, 6);
    c.add(dot);
    // (27-11-2026, usuario) los que jugaron contigo van primero y lo dicen
    nameBlock(c, y, f.name, pw - 40 - 84 - 170);
    c.add(arcadeButton(scene, left + pw - 20 - 12 - 70, y + (ROW_H - 10) / 2, 140, 44, 'AGREGAR', () => {
      if (!repo.addById) return;
      void repo.addById(f.id).then((r) => {
        if (r.ok) sugg = (sugg ?? []).filter((x) => x.id !== f.id);
        const now = r.ok && r.snap.friends.some((x) => x.id === f.id);
        apply(r, r.ok ? (now ? `${f.name} ya es tu amigo` : `Solicitud enviada a ${f.name}`) : undefined);
      });
    }, { palette: 'green', noShadow: true }));
    if (isDevFake(f.id)) {
      // amigo de prueba: tapa sus botones (solo avisa)
      const fz = scene.add.zone(left + pw - 20 - 170, y + (ROW_H - 10) / 2, 340, ROW_H - 10).setInteractive();
      fz.on('pointerup', () => onToast('Amigo de prueba (modo desarrollo)'));
      c.add(fz);
    }
    return c;
  };

  const tabButton = (x: number, w: number, id: Tab, label: string, count: number, badge: boolean) => {
    const on = tab === id;
    const g = scene.add.graphics();
    g.fillStyle(on ? NEON : 0x14224a, 1).fillRoundedRect(x, top + 92, w, 52, 16);
    if (on) g.fillStyle(0xffffff, 0.16).fillRoundedRect(x + 4, top + 96, w - 8, 20, { tl: 12, tr: 12, bl: 4, br: 4 });
    g.lineStyle(2, on ? 0x9cc2ff : 0x2c3d66, 1).strokeRoundedRect(x, top + 92, w, 52, 16);
    dyn.add(g);
    const t = scene.add.text(x + w / 2, top + 118, count > 0 ? `${label}  ${count}` : label, { fontFamily: FONT, fontSize: '20px', color: on ? '#ffffff' : '#8fa4d4' }).setOrigin(0.5).setLetterSpacing(1.5);
    fitText(t, w - 20, 0.6);
    dyn.add(t);
    if (badge) {
      const b = scene.add.graphics({ x: x + w - 16, y: top + 98 });
      b.fillStyle(0x0a1638, 1).fillCircle(0, 0, 12).fillStyle(0xff3b4f, 1).fillCircle(0, 0, 9);
      dyn.add(b);
    }
    const hit = scene.add.zone(x + w / 2, top + 118, w, 52).setInteractive({ useHandCursor: true });
    hit.on('pointerup', () => {
      if (tab === id) return;
      tab = id;
      scroll = 0;
      if (id === 'suggest') loadSugg(); // siempre al día al abrirla
      render();
    });
    dyn.add(hit);
  };

  /** (27-11-2026, usuario) botón RECTANGULAR amarillo con bordes poco redondeados (AÑADIR AMIGO) */
  const rectButton = (x: number, y: number, w: number, h: number, label: string, onClick: () => void) => {
    const c = scene.add.container(x, y);
    const g = scene.add.graphics();
    const r = 8;
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2 + 2, -h / 2 + 6, w, h, r); // sombra
    g.fillStyle(0xb8860b, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r); // borde de abajo (más oscuro)
    g.fillStyle(0xffc42e, 1).fillRoundedRect(-w / 2, -h / 2, w, h - 6, r);
    g.fillStyle(0xffffff, 0.25).fillRoundedRect(-w / 2 + 6, -h / 2 + 5, w - 12, h * 0.28, { tl: r - 2, tr: r - 2, bl: 3, br: 3 }); // brillo
    g.lineStyle(3, 0x0a1638, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    const t = scene.add.text(0, -3, label, { fontFamily: FONT, fontSize: '32px', color: '#ffffff', stroke: '#0a1638', strokeThickness: 6 }).setOrigin(0.5).setLetterSpacing(2);
    fitText(t, w - 40);
    c.add([g, t]);
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => c.setScale(0.97));
    c.on('pointerout', () => c.setScale(1));
    c.on('pointerup', () => {
      c.setScale(1);
      onClick();
    });
    return c;
  };

  const askedBadges = new Set<string>();
  const render = () => {
    if (closed) return;
    dyn.removeAll(true);
    list.removeAll(true);
    // (27-11-2026) tres pestañas: AMIGOS · SOLICITUDES · SUGERENCIAS
    const tw = (pw - 48 - 16) / 3;
    // (03-12-2026) modo desarrollo con servidor: se suman los amigos de prueba (sin servidor ya se ven los de ejemplo)
    const dev = isDevMode() && repo !== devRepo;
    const vFriends = dev ? [...snap.friends, ...DEV_FRIENDS] : snap.friends;
    const vRequests = dev ? [...snap.requests, ...DEV_REQUESTS] : snap.requests;
    const vSugg = dev ? [...(snap.available ? (sugg ?? []) : []), ...DEV_SUGGEST] : snap.available ? (sugg ?? []) : [];
    tabButton(left + 24, tw, 'friends', 'AMIGOS', vFriends.length, false);
    tabButton(left + 24 + tw + 8, tw, 'requests', 'SOLICITUDES', vRequests.length, vRequests.length > 0);
    tabButton(left + 24 + (tw + 8) * 2, tw, 'suggest', 'SUGERENCIAS', 0, false);
    // (03-12-2026) los escudos de liga de las cards: el menú solo carga el tuyo; los que falten se cargan y se repinta
    const need = [...new Set([...vFriends, ...vRequests, ...vSugg].map((e) => e.league))].filter((id) => !scene.textures.exists(`rank-${id}`) && !askedBadges.has(id));
    if (need.length) {
      need.forEach((id) => askedBadges.add(id));
      preloadRankBadges(scene.load, need);
      scene.load.once(Phaser.Loader.Events.COMPLETE, () => !closed && render());
      scene.load.start();
    }
    const rows = tab === 'friends' ? sortFriends(vFriends).map(friendRow) : tab === 'requests' ? vRequests.map(requestRow) : vSugg.map(suggestRow);
    rows.forEach((r) => list.add(r));
    maxScroll = Math.max(0, rows.length * ROW_H - (listBottom - listTop) + 6);
    setScroll(scroll);
    // aviso: sin cuentas, o lista vacía
    const empty = rows.length === 0;
    const note = !snap.available
      ? loading
        ? 'Cargando…'
        : snap.offline
          ? 'Sin conexión con el servidor. Prueba más tarde.'
          : 'Para tener amigos activa el modo en línea.'
      : empty
        ? tab === 'friends'
          ? 'Todavía no tienes amigos. ¡Agrega a alguien con su código!'
          : tab === 'requests'
            ? 'No tienes solicitudes pendientes.'
            : sugg === null
              ? 'Cargando…'
              : 'Por ahora no hay jugadores para sugerirte.'
        : '';
    if (note) {
      const cy = (listTop + listBottom) / 2;
      const ig = scene.add.graphics({ x: W / 2, y: cy - 70 });
      // dos siluetas
      ig.fillStyle(0x2c3d66, 1).fillCircle(14, -12, 14).fillRoundedRect(-2, 6, 32, 28, { tl: 16, tr: 16, bl: 5, br: 5 });
      ig.fillStyle(0x4a5d8c, 1).fillCircle(-12, -8, 17).fillRoundedRect(-34, 12, 38, 32, { tl: 19, tr: 19, bl: 5, br: 5 });
      dyn.add(ig);
      dyn.add(scene.add.text(W / 2, cy + 6, note, { fontFamily: FONT, fontSize: '17px', color: '#9fb4e0', align: 'center', wordWrap: { width: pw - 90 }, lineSpacing: 4 }).setOrigin(0.5, 0));
    }
    // pie: separador, AÑADIR AMIGO y CERRAR
    const sep = scene.add.graphics();
    sep.fillStyle(NEON, 0.35).fillRect(left + 24, listBottom + 8, pw - 48, 2);
    dyn.add(sep);
    // (27-11-2026, usuario) TU CÓDIGO (NOMBRE#111): tocarlo lo copia para pasárselo a un amigo
    if (snap.code) {
      const code = snap.code;
      const ct = scene.add.text(W / 2, top + ph - 110, `TU CÓDIGO: ${code}`, { fontFamily: FONT, fontSize: '22px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 4 }).setOrigin(0.5).setLetterSpacing(1);
      fitText(ct, pw - 60, 0.6);
      ct.setInteractive({ useHandCursor: true }).on('pointerup', () => {
        void navigator.clipboard?.writeText(code).then(() => onToast('Código copiado'), () => onToast(`Tu código: ${code}`));
      });
      dyn.add(ct);
    }
    dyn.add(rectButton(W / 2, top + ph - 52, pw - 60, 76, 'AÑADIR AMIGO', () => { // (27-11-2026, usuario) ancho, rectangular y amarillo
      if (!snap.available) return noServer();
      openAddFriend(scene, repo, (r) => {
        if (r.ok) {
          // si el otro ya te había enviado solicitud, quedan amigos al instante
          const now = r.snap.friends.some((f) => f.name === r.name);
          tab = now ? 'friends' : tab;
        }
        apply(r, r.ok ? (r.snap.friends.some((f) => f.name === r.name) ? `${r.name} ya es tu amigo` : `Solicitud enviada a ${r.name ?? 'tu amigo'}`) : undefined);
      });
    }));
    // (27-11-2026, usuario) sin CERRAR: se cierra con la X de arriba (o tocando fuera)
    // (27-11-2026, usuario) SOLO MODO DESARROLLO: TEST = te llega un regalo de un amigo de prueba; se cierra la ventana y sale su card en el menú
    if (isDevMode() && repo.devReceiveGift) {
      dyn.add(arcadeButton(scene, left + 24 + 50, top + 40, 100, 48, 'TEST', () => { // arriba a la izquierda (la X va a la derecha)
        snap = repo.devReceiveGift?.() ?? snap;
        onToast('¡Te llegó un regalo de Amigo_Test!');
        scene.events.emit(FRIEND_GIFT_EVENT);
        close();
      }, { palette: 'purple' }));
    }
  };

  // arrastrar la lista (y rueda)
  const dragZone = scene.add.zone(W / 2, (listTop + listBottom) / 2, pw - 16, listBottom - listTop).setInteractive();
  // la zona de arrastre va DEBAJO de los botones de las filas: solo recibe lo que ellos no toman
  root.addAt(dragZone, root.getIndex(list));
  let dragY: number | null = null;
  let start = 0;
  dragZone.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
    dragY = ptr.y;
    start = scroll;
  });
  const move = (ptr: Phaser.Input.Pointer) => {
    if (dragY != null && ptr.isDown && ptr.y >= listTop && ptr.y <= listBottom) setScroll(start - (ptr.y - dragY));
  };
  const up = () => (dragY = null);
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', up);
  dragZone.on('wheel', (_p: unknown, _dx: number, dy: number) => setScroll(scroll + dy));

  // (02-12-2026, usuario) un DOBLE toque en AMIGOS la cerraba al instante (el 2.º toque caía en el fondo oscuro): los primeros 700 ms no se cierra
  const openedAt = scene.time.now;
  const close = () => {
    if (closed) return;
    if (scene.time.now - openedAt < 700) return;
    closed = true;
    giftTick?.remove();
    openCount = Math.max(0, openCount - 1);
    armTimer?.remove(false);
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', up);
    maskG.destroy();
    scene.tweens.killTweensOf(xg);
    scene.tweens.add({ targets: root, alpha: 0, duration: 120, onComplete: () => { root.destroy(); scene.events.emit(FRIENDS_CLOSED_EVENT); scene.events.emit(FRIEND_GIFT_EVENT); } });
  };
  xHit.on('pointerup', close);
  dim.on('pointerup', close);
  scene.tweens.add({ targets: xg, angle: 360, delay: 120, duration: 600, ease: 'Cubic.easeOut' });
  openCount++;
  if (teachNext) {
    teachNext = false;
    // (08-12-2026, usuario) nivel 5: explicación (oscuro y texto, 3 s); luego la mano en la X para cerrar
    const tDim = scene.add.rectangle(0, 0, W, H, 0x02060f, 0.72).setOrigin(0).setInteractive();
    const tTxt = scene.add.text(W / 2, H * 0.42, 'AQUÍ PODRÁS INVITAR AMIGOS,\nENVIAR REGALOS Y RETARLOS A DUELOS', { fontFamily: FONT, fontSize: '32px', color: '#ffd23f', stroke: '#0a1638', strokeThickness: 7, align: 'center' }).setOrigin(0.5).setScale(0.4);
    if (tTxt.width > W - 40) tTxt.setScale(0.4 * (W - 40) / tTxt.width);
    const s1 = tTxt.width > W - 40 ? (W - 40) / tTxt.width : 1;
    root.add([tDim, tTxt]);
    scene.tweens.add({ targets: tTxt, scale: s1, duration: 300, ease: 'Back.easeOut' });
    scene.time.delayedCall(3000, () => {
      if (closed) return;
      scene.tweens.add({ targets: [tDim, tTxt], alpha: 0, duration: 250, onComplete: () => { tDim.destroy(); tTxt.destroy(); } });
      const hand = tapHint(scene, left + pw - 40, top + 40, 9200);
      root.once(Phaser.GameObjects.Events.DESTROY, () => hand.destroy());
    });
  }
  giftTick = scene.time.addEvent({ delay: 1000, loop: true, callback: () => { if (!closed && tab === 'friends') render(); } });
  // la escena se cierra con la ventana abierta: deja de contar
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { giftTick?.remove(); if (!closed) { closed = true; openCount = Math.max(0, openCount - 1); } });
  render();
  // (27-11-2026) lista al día desde el servidor
  void repo.refresh().then((s) => {
    loading = false;
    if (closed) return;
    snap = s;
    render();
  });
  root.setAlpha(0);
  scene.tweens.add({ targets: root, alpha: 1, duration: 180 });
  return root;
}
